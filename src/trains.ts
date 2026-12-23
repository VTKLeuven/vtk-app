import { useSyncExternalStore } from 'react';

import type { AppPlanning } from './api/contract';
import { addDays, daysBetween, lessonsOf, mondayOf, weekdayOf } from './planning/grid';
import { examNoteOf } from './planning/examNotes';
import { nowInLeuven } from './planning/now';
import { getPref, readCache, setPref, writeCache } from './storage';
import { fetchTrainConnections } from './api/endpoints';
import { IS_EN, LANG, t } from './i18n';

/**
 * Naar huis met de trein (december 2026, voorstel A uit
 * https://claude.ai/artifact/XfeHPrGnrnwffTkWG4wf5V): onder "Voor jou" op Home
 * de volgende vier treinen van Leuven naar huis, en in het weekend terug.
 *
 * Alles staat op het toestel: of je de kaart wil, je station (of twee, week om
 * week), wanneer ze verschijnt, en een ander station voor één weekend. De
 * dienstregeling komt van iRail (api.irail.be), de open API op de gegevens van
 * de NMBS, met de vertragingen erin.
 */

/** Een station van de NMBS; `lat` en `lon` zoeken de bushaltes ernaast (zie `src/bus.ts`). */
export type Station = { id: string; name: string; lat?: number; lon?: number };

export const LEUVEN: Station = { id: 'BE.NMBS.008833001', name: 'Leuven', lat: 50.88228, lon: 4.715866 };
/** Heverlee, aan de rand van campus Arenberg: voor veel studenten dichter dan Leuven. */
export const HEVERLEE: Station = { id: 'BE.NMBS.008833126', name: 'Heverlee', lat: 50.86253, lon: 4.6952 };

/** Je station in Leuven (december 2026): Leuven, of Heverlee als je dat verkiest. */
export function leuvenOf(prefs: TrainPrefs): Station {
  return prefs.leuven === 'heverlee' ? HEVERLEE : LEUVEN;
}

/** Leuven of Heverlee: aan deze kant van de rit ben je in Leuven. */
export function isLeuvenStation(station: Station | null | undefined): boolean {
  return station?.id === LEUVEN.id || station?.id === HEVERLEE.id;
}

/** Een venster in de week: van een dag en een uur tot een dag en een uur. Dag 0 is maandag. */
export type TripWindow = { on: boolean; fromDay: number; fromHour: number; toDay: number; toHour: number };

/**
 * Op kot of pendel (december 2026, https://claude.ai/artifact/WRUVYzonqwye8j4moQ8iG5).
 *
 * Op kot is zoals het altijd was: de vensters `out` en `back`, vrijdag naar huis en in
 * het weekend terug. Wie pendelt, ziet elke lesdag van `fromHour` tot het omslagmoment
 * de rit van thuis naar Leuven (`back`), en daarna tot `untilHour` die van Leuven naar
 * thuis (`out`). Het omslagmoment is `switchHour`, of met `byLessons` het begin van je
 * eerste les van die dag uit de planning; zonder les die dag weer `switchHour`.
 */
export type Commute = {
  /** `null`: nog niet gekozen, en dan geldt op kot. */
  kind: 'kot' | 'pendel' | null;
  /** Je lesdagen, 0 is maandag. */
  days: number[];
  fromHour: number;
  switchHour: number;
  untilHour: number;
  byLessons: boolean;
  /**
   * De richting omgedraaid tot dit moment (ms), met de pijlen op de kaart: voor wie
   * vroeger naar huis gaat. Het loopt af bij het volgende omslagmoment.
   */
  flipUntil: number | null;
};

export const DEFAULT_COMMUTE: Commute = {
  kind: null,
  days: [0, 1, 2, 3, 4],
  fromHour: 6,
  switchHour: 12,
  untilHour: 22,
  byLessons: true,
  flipUntil: null,
};
/** Het omslaguur kies je hiertussen. */
export const SWITCH_HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];

export type TrainPrefs = {
  /** De kaart op Home. */
  show: boolean;
  /** Eén station, of twee om de week (bijvoorbeeld bij gescheiden ouders). */
  mode: 'one' | 'alternate';
  /** Je station; bij week om week het eerste. */
  home: Station | null;
  /** Het tweede station bij week om week. */
  second: Station | null;
  /** Hoe je die tweede thuis noemt ("Papa", "Mama"); zonder naam "Tweede thuis". */
  secondName: string | null;
  /**
   * Andere plekken die je bewaarde ("Kot van Lies", "Oma"): een pil in Treinen en
   * een keuze bij "Dit weekend". Een plek die om de week je thuis is, staat niet
   * hier maar in `second`.
   */
  places: SavedPlace[];
  /** Week om week: de maandag van een week waarin je naar `home` gaat. */
  anchor: string | null;
  /** Leuven naar huis. */
  out: TripWindow;
  /** Van huis terug naar Leuven. */
  back: TripWindow;
  /** Een ander station voor één weekend, tot `until` (ms). */
  once: { station: Station; until: number } | null;
  /** Je station in Leuven: Leuven of Heverlee. */
  leuven: 'leuven' | 'heverlee';
  /**
   * Of je de twee vragen van de kaart op Home al afrondde (Klaar of Niet tonen).
   * Tot dan opent een tik op de kaart die vragen, ook buiten je vensters.
   */
  asked: boolean;
  /** Op kot of pendel. */
  commute: Commute;
};

export const DEFAULT_PREFS: TrainPrefs = {
  show: true,
  mode: 'one',
  home: null,
  second: null,
  secondName: null,
  places: [],
  anchor: null,
  out: { on: true, fromDay: 4, fromHour: 6, toDay: 4, toHour: 22 },
  back: { on: true, fromDay: 5, fromHour: 6, toDay: 6, toHour: 22 },
  once: null,
  leuven: 'leuven',
  asked: false,
  commute: DEFAULT_COMMUTE,
};

const KEY = 'naar-huis';
const WEEK = 7 * 1440;

const listeners = new Set<() => void>();
let cached: { raw: string | null; value: TrainPrefs } | null = null;

function read(): TrainPrefs {
  const raw = getPref(KEY);
  if (cached && cached.raw === raw) return cached.value;
  let value = DEFAULT_PREFS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<TrainPrefs>;
      value = {
        ...DEFAULT_PREFS,
        ...parsed,
        out: { ...DEFAULT_PREFS.out, ...parsed.out },
        back: { ...DEFAULT_PREFS.back, ...parsed.back },
        commute: { ...DEFAULT_COMMUTE, ...parsed.commute },
      };
    } catch {
      value = DEFAULT_PREFS;
    }
  }
  cached = { raw, value };
  return value;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTrainPrefs(): TrainPrefs {
  return useSyncExternalStore(subscribe, read);
}

export function updateTrainPrefs(change: Partial<TrainPrefs>): void {
  setPref(KEY, JSON.stringify({ ...read(), ...change }));
  listeners.forEach((listener) => listener());
}

export function updateCommute(change: Partial<Commute>): void {
  updateTrainPrefs({ commute: { ...read().commute, ...change } });
}

export function isPendel(prefs: TrainPrefs): boolean {
  return prefs.commute.kind === 'pendel';
}

/** Het moment in de week, in minuten sinds maandag 00:00 in Brussel. */
type Moment = { date: string; minutes: number; ms: number };

export function momentNow(): Moment {
  const { date, minutes } = nowInLeuven();
  return { date, minutes, ms: Date.now() };
}

const weekMinute = (m: Moment) => weekdayOf(m.date) * 1440 + m.minutes;
const startOf = (w: TripWindow) => w.fromDay * 1440 + w.fromHour * 60;
const endOf = (w: TripWindow) => w.toDay * 1440 + w.toHour * 60;

/** Of `now` in het venster valt. Een venster mag over het weekend heen lopen (zo 18:00 tot ma 9:00). */
function inWindow(w: TripWindow, now: Moment): boolean {
  const from = startOf(w);
  const to = endOf(w);
  const at = weekMinute(now);
  if (from === to) return false;
  return from < to ? at >= from && at < to : at >= from || at < to;
}

/** De dag waarop het venster het laatst begon, op of voor `now`. */
function lastStartDate(w: TripWindow, now: Moment): string {
  const since = (weekMinute(now) - startOf(w) + WEEK) % WEEK;
  return addDays(now.date, Math.floor((now.minutes - since) / 1440));
}

/** De dag waarop het venster het eerst begint, na `now`. */
function nextStartDate(w: TripWindow, now: Moment): string {
  const until = (startOf(w) - weekMinute(now) + WEEK) % WEEK || WEEK;
  return addDays(now.date, Math.floor((now.minutes + until) / 1440));
}

/** Minuten tot het venster weer sluit. */
function minutesUntilEnd(w: TripWindow, now: Moment): number {
  return (endOf(w) - weekMinute(now) + WEEK) % WEEK || WEEK;
}

/* ---------- Pendel ---------- */

/** De eerste les of het eerste examen van een dag, voor het omslagmoment en de lijn tussen de treinen. */
export type FirstLesson = { startMin: number; course: string; location: string | null; exam: boolean };

/**
 * Je eerste examen op `date` uit je blokkalender, met het lokaal dat je er zelf bij schreef. Tot
 * eind december 2026 telden enkel lessen, en net in de blok keerde de kaart dus om op een vast uur.
 */
function firstExamOn(date: string, planning: AppPlanning | undefined): FirstLesson | null {
  const exams = planning?.available ? (planning.block?.exams ?? []) : [];
  const first = exams
    .filter((exam) => exam.date === date && exam.time)
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))[0];
  if (!first?.time) return null;
  const [hour, minute] = first.time.split(':').map(Number);
  return { startMin: hour * 60 + minute, course: first.subjectLabel, location: examNoteOf(first, exams)?.room || null, exam: true };
}

/** Een dag waarop je naar Leuven komt: een van je lesdagen, of een dag met een examen (ook een zaterdag). */
function isCommuteDay(prefs: TrainPrefs, date: string): boolean {
  const { days, byLessons } = prefs.commute;
  return days.includes(weekdayOf(date)) || (byLessons && hasExamOn(date));
}

/** Ook een examen waarvan je het uur nog niet invulde: dan keert de kaart om op het vaste uur. */
function hasExamOn(date: string): boolean {
  const planning = cachedPlanning();
  return planning?.available === true && (planning.block?.exams ?? []).some((exam) => exam.date === date);
}

const cachedPlanning = () => readCache<AppPlanning>(`planning:${LANG}`)?.value;

/**
 * Je eerste les of examen op `date`, uit de planning in de leescache (dezelfde sleutel als
 * `usePlanning`, `planning:<taal>`): dezelfde lessen als op Home, zonder wat je verborg.
 * Er wordt niets opgehaald; zonder planning op het toestel is er geen les.
 */
export function firstLessonOn(date: string): FirstLesson | null {
  const planning = cachedPlanning();
  let first = firstExamOn(date, planning);
  if (!planning?.available || !planning.subscribed) return first;
  for (const session of lessonsOf(planning)) {
    if (session.date !== date || (first && first.startMin <= session.startMin)) continue;
    first = { startMin: session.startMin, course: session.course, location: session.location, exam: false };
  }
  return first;
}

/** Het omslagmoment op `date`, in minuten: je eerste les, of het vaste uur. */
export function pendelSwitch(prefs: TrainPrefs, date: string): number {
  const c = prefs.commute;
  if (c.byLessons) {
    const lesson = firstLessonOn(date);
    if (lesson && lesson.startMin > c.fromHour * 60 && lesson.startMin < c.untilHour * 60) return lesson.startMin;
  }
  return c.switchHour * 60;
}

/** De richting volgens de klok (zonder omdraaien), of `null` buiten een lesdag. */
function pendelBase(prefs: TrainPrefs, now: Moment): 'out' | 'back' | null {
  const c = prefs.commute;
  if (!isCommuteDay(prefs, now.date)) return null;
  if (now.minutes < c.fromHour * 60 || now.minutes >= c.untilHour * 60) return null;
  return now.minutes < pendelSwitch(prefs, now.date) ? 'back' : 'out';
}

/** Wanneer de richting van nu ophoudt (ms): het omslagmoment, of het einde van de dag. */
export function pendelSegmentEnd(prefs: TrainPrefs, now: Moment = momentNow()): number {
  const turn = pendelSwitch(prefs, now.date);
  return brusselsMs(now.date, now.minutes < turn ? turn : prefs.commute.untilHour * 60);
}

/** Of je de richting met de pijlen omdraaide. */
export function isFlipped(prefs: TrainPrefs, now: Moment = momentNow()): boolean {
  return prefs.commute.flipUntil !== null && prefs.commute.flipUntil > now.ms;
}

/** De richting van pendel nu, omdraaien inbegrepen; `null` buiten een lesdag. */
function pendelDirection(prefs: TrainPrefs, now: Moment): 'out' | 'back' | null {
  const base = pendelBase(prefs, now);
  if (!base) return null;
  if (!isFlipped(prefs, now)) return base;
  return base === 'out' ? 'back' : 'out';
}

/** De pijlen op de kaart: de andere richting tot het volgende omslagmoment, of weer terug. */
export function toggleFlip(now: Moment = momentNow()): void {
  const prefs = read();
  updateCommute({ flipUntil: isFlipped(prefs, now) ? null : pendelSegmentEnd(prefs, now) });
}

/**
 * De richting van vandaag voor wie pendelt, ook buiten de uren: voor het omslagmoment
 * naar Leuven, daarna naar huis. Voor Treinen, dat er altijd een kiest.
 */
export function pendelDirectionToday(prefs: TrainPrefs, now: Moment = momentNow()): 'out' | 'back' {
  return pendelDirection(prefs, now) ?? (now.minutes < pendelSwitch(prefs, now.date) ? 'back' : 'out');
}

/** Wanneer de kaart van wie pendelt weer verschijnt: vandaag nog, morgen, of een dag verder. */
export function nextCommuteDay(prefs: TrainPrefs, now: Moment = momentNow()): { inDays: number; day: number } | null {
  const c = prefs.commute;
  for (let i = 0; i < 8; i += 1) {
    const date = addDays(now.date, i);
    const day = weekdayOf(date);
    if (!isCommuteDay(prefs, date)) continue;
    if (i === 0 && now.minutes >= c.fromHour * 60) continue;
    return { inDays: i, day };
  }
  return null;
}

/** Hoe je plek in Leuven heet: je kot, of voor wie pendelt de campus. */
export function leuvenPlaceName(prefs: TrainPrefs): string {
  return isPendel(prefs) ? t('Je campus', 'Your campus') : t('Je kot', 'Your room');
}

/** De titel van een rit: naar huis, of (terug) naar Leuven. */
export function tripTitle(prefs: TrainPrefs, direction: 'out' | 'back'): string {
  if (direction === 'out') return t('Naar huis', 'Going home');
  return isPendel(prefs) ? t('Naar Leuven', 'To Leuven') : t('Terug naar Leuven', 'Back to Leuven');
}

/**
 * Bij welk weekend dit hoort, als de maandag van die week: dat van de rit naar
 * huis. Een terugrit op maandagochtend hoort zo nog bij het weekend ervoor, en
 * niet bij de week waarin hij valt.
 */
function weekendOf(prefs: TrainPrefs, now: Moment, direction: 'out' | 'back' | null): string {
  if (direction === 'out') return mondayOf(lastStartDate(prefs.out, now));
  if (direction === 'back') {
    const backStart = lastStartDate(prefs.back, now);
    const at: Moment = { date: backStart, minutes: prefs.back.fromHour * 60, ms: now.ms };
    return mondayOf(lastStartDate(prefs.out, at));
  }
  return mondayOf(nextStartDate(prefs.out, now));
}

/** Het station van het weekend `monday`, volgens je regeling (zonder "enkel deze keer"). */
export function stationForWeek(prefs: TrainPrefs, monday: string): Station | null {
  if (prefs.mode !== 'alternate' || !prefs.second || !prefs.home) return prefs.home;
  const anchor = prefs.anchor ?? monday;
  const weeks = Math.round(daysBetween(mondayOf(anchor), monday) / 7);
  return Math.abs(weeks) % 2 === 0 ? prefs.home : prefs.second;
}

/**
 * Het weekend waar het nu om gaat: dat van het venster waarin je zit, en
 * anders het volgende. Voor de instellingen ("dit weekend naar Hasselt").
 */
export function currentWeekend(prefs: TrainPrefs, now: Moment = momentNow()): string {
  // Wie pendelt, wisselt een tweede thuis per week, van maandag tot zondag.
  if (isPendel(prefs)) return mondayOf(now.date);
  if (prefs.out.on && inWindow(prefs.out, now)) return weekendOf(prefs, now, 'out');
  if (prefs.back.on && inWindow(prefs.back, now)) return weekendOf(prefs, now, 'back');
  return weekendOf(prefs, now, null);
}

/** Zet de regeling zo dat je in het weekend `monday` naar `station` gaat. */
export function anchorFor(monday: string, station: 'home' | 'second'): string {
  return station === 'home' ? monday : addDays(monday, 7);
}

export type Trip = {
  direction: 'out' | 'back';
  from: Station;
  to: Station;
  /** Je station dit weekend. */
  home: Station;
  /** Of `home` enkel voor dit weekend gekozen is. */
  once: boolean;
};

/**
 * De rit die de kaart nu toont, of `null` buiten de vensters. Zonder station
 * geeft dit een rit zonder `home`: dan vraagt de kaart er een.
 */
export function currentTrip(prefs: TrainPrefs, now: Moment = momentNow()): Trip | { direction: 'out' | 'back'; home: null } | null {
  const pendel = isPendel(prefs);
  const direction = pendel
    ? pendelDirection(prefs, now)
    : prefs.out.on && inWindow(prefs.out, now)
      ? 'out'
      : prefs.back.on && inWindow(prefs.back, now)
        ? 'back'
        : null;
  if (!direction) return null;
  const once = activeOnce(prefs, now)?.station ?? null;
  const home = once ?? stationForWeek(prefs, pendel ? mondayOf(now.date) : weekendOf(prefs, now, direction));
  if (!home) return { direction, home: null };
  return {
    direction,
    home,
    once: once !== null,
    from: direction === 'out' ? leuvenOf(prefs) : home,
    to: direction === 'out' ? home : leuvenOf(prefs),
  };
}

/** Wanneer het venster van deze richting sluit (ms); daarna staat de kaart weer zoals gewoonlijk. */
export function windowEndsAt(prefs: TrainPrefs, direction: 'out' | 'back', now: Moment = momentNow()): number {
  if (isPendel(prefs)) return pendelSegmentEnd(prefs, now);
  return now.ms + minutesUntilEnd(prefs[direction], now) * 60_000;
}

/** Het station dat je voor dit weekend koos, zolang dat weekend loopt. */
export function activeOnce(prefs: TrainPrefs, now: Moment = momentNow()): TrainPrefs['once'] {
  return prefs.once && prefs.once.until > now.ms ? prefs.once : null;
}

/**
 * Een ander station voor dit ene weekend: tot het terugvenster dicht is (zit je
 * nog in het venster naar huis, dan het eerstvolgende).
 */
export function chooseOnce(station: Station | null, now: Moment = momentNow()): void {
  const prefs = read();
  if (!station) {
    updateTrainPrefs({ once: null });
    return;
  }
  if (isPendel(prefs)) {
    // Wie pendelt, kiest een ander station voor vandaag: tot de kaart vanavond verdwijnt.
    const end = prefs.commute.untilHour * 60;
    const date = now.minutes < end ? now.date : addDays(now.date, 1);
    updateTrainPrefs({ once: { station, until: brusselsMs(date, end) } });
    return;
  }
  const minutes = prefs.back.on || !prefs.out.on ? minutesUntilEnd(prefs.back, now) : minutesUntilEnd(prefs.out, now);
  updateTrainPrefs({ once: { station, until: now.ms + minutes * 60_000 } });
}

/* ---------- iRail ---------- */

const IRAIL = 'https://api.irail.be/v1';
// iRail vraagt een User-Agent met wie er vraagt; niets over de gebruiker zelf.
const HEADERS = { Accept: 'application/json', 'User-Agent': 'VTK Leuven app (https://vtk.be)' };

/** Een halte van een rit: waar, wanneer gepland, en hoeveel later. */
export type TrainStop = {
  station: string;
  /** Gepland, in ms. */
  time: number;
  /** Vertraging in seconden. */
  delay: number;
  platform: string | null;
  platformChanged: boolean;
  canceled: boolean;
};

/** Een stuk van een rit in één trein, van instappen tot uitstappen. */
export type TrainLeg = {
  /** Het nummer zoals iRail het voor de samenstelling vraagt: `IC4136`. */
  vehicle: string;
  /** Zoals op het bord: `IC 4136`. */
  name: string;
  /** De eindbestemming van die trein. */
  direction: string;
  from: TrainStop;
  to: TrainStop;
  /** De tussenstops, zonder het in- en uitstappen. */
  stops: TrainStop[];
  /** Hoe vol de NMBS de trein verwacht. */
  occupancy: 'low' | 'medium' | 'high' | null;
};

export type Train = {
  key: string;
  /** Het geplande vertrek, in ms. */
  departs: number;
  /** Vertraging in seconden. */
  delay: number;
  arrives: number;
  arrivalDelay: number;
  /** "IC", "L", "S"... */
  kind: string;
  platform: string | null;
  /** Of het spoor anders is dan gepland. */
  platformChanged: boolean;
  canceled: boolean;
  transfers: number;
  /** Reistijd in seconden. */
  duration: number;
  /** De rit in stukken, één per trein; tussen twee stukken stap je over. */
  legs: TrainLeg[];
};

type IRailStation = { station: string; stationinfo?: { name?: string } };
type IRailStop = IRailStation & {
  time: string;
  delay: string;
  platform?: string;
  platforminfo?: { name: string; normal: string };
  canceled?: string;
  vehicle?: string;
  vehicleinfo?: { type?: string; shortname?: string; name?: string };
  direction?: { name?: string };
  occupancy?: { name?: string };
  stops?: { stop?: IRailIntermediate[] };
};
type IRailIntermediate = IRailStation & {
  scheduledArrivalTime?: string;
  scheduledDepartureTime?: string;
  arrivalDelay?: string;
  departureDelay?: string;
  arrivalCanceled?: string;
  platform?: string;
  platforminfo?: { normal?: string };
};
type IRailVia = IRailStation & { arrival: IRailStop; departure: IRailStop };
type IRailConnection = {
  id: string;
  departure: IRailStop;
  arrival: IRailStop;
  duration: string;
  vias?: { number: string; via?: IRailVia[] };
};

const platformOf = (value?: string) => (value && value !== '?' ? value : null);

function stopOf(stop: IRailStop): TrainStop {
  return {
    station: stop.station,
    time: Number(stop.time) * 1000,
    delay: Number(stop.delay) || 0,
    platform: platformOf(stop.platform),
    platformChanged: stop.platforminfo?.normal === '0',
    canceled: stop.canceled === '1',
  };
}

function intermediateOf(stop: IRailIntermediate): TrainStop {
  return {
    station: stop.station,
    time: Number(stop.scheduledArrivalTime ?? stop.scheduledDepartureTime ?? 0) * 1000,
    delay: Number(stop.arrivalDelay ?? stop.departureDelay ?? 0) || 0,
    platform: platformOf(stop.platform),
    platformChanged: stop.platforminfo?.normal === '0',
    canceled: stop.arrivalCanceled === '1',
  };
}

function legOf(start: IRailStop, end: IRailStop): TrainLeg {
  const id = start.vehicle ?? start.vehicleinfo?.name ?? '';
  const occupancy = start.occupancy?.name;
  return {
    vehicle: id.replace(/^BE\.NMBS\./, ''),
    name: start.vehicleinfo?.shortname ?? id,
    direction: start.direction?.name ?? '',
    from: stopOf(start),
    to: stopOf(end),
    stops: (start.stops?.stop ?? []).map(intermediateOf),
    occupancy: occupancy === 'low' || occupancy === 'medium' || occupancy === 'high' ? occupancy : null,
  };
}

/** Van vertrek over elke overstap naar aankomst: in, uit, in, uit. */
function legsOf(c: IRailConnection): TrainLeg[] {
  const vias = c.vias?.via ?? [];
  const starts = [c.departure, ...vias.map((via) => via.departure)];
  const ends = [...vias.map((via) => via.arrival), c.arrival];
  return starts.map((start, index) => legOf(start, ends[index]));
}

const brussels = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Brussels',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Een tijdstip (ms) als dag en minuten in Brussel. */
export function brusselsMoment(ms: number): { date: string; minutes: number } {
  const parts = brussels.formatToParts(new Date(ms));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return { date: `${part('year')}-${part('month')}-${part('day')}`, minutes: Number(part('hour')) * 60 + Number(part('minute')) };
}

/** Het omgekeerde: een dag (`YYYY-MM-DD`) en minuten in Brussel als tijdstip (ms). */
export function brusselsMs(date: string, minutes: number): number {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  const seen = brusselsMoment(guess);
  const [sy, sm, sd] = seen.date.split('-').map(Number);
  const drift = Date.UTC(sy, sm - 1, sd, Math.floor(seen.minutes / 60), seen.minutes % 60) - guess;
  return guess - drift;
}

const LAST_KEY = 'treinen-rit';

/** De laatste rit in de planner, om er de volgende keer mee te openen. */
export function lastJourney(): { from: Station; to: Station | null } | null {
  const raw = getPref(LAST_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as { from: Station; to: Station | null };
  } catch {
    return null;
  }
}

const RECENT_KEY = 'treinen-recent';
const RECENT_MAX = 6;

/** Waar je onlangs naartoe plande, het laatst eerst: de pillen onder Van en Naar in Treinen. */
export function recentStations(): Station[] {
  const raw = getPref(RECENT_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as Station[];
  } catch {
    return [];
  }
}

export function rememberJourney(from: Station, to: Station | null): void {
  setPref(LAST_KEY, JSON.stringify({ from, to }));
  if (!to) return;
  const recent = [to, ...recentStations().filter((station) => station.id !== to.id)].slice(0, RECENT_MAX);
  setPref(RECENT_KEY, JSON.stringify(recent));
}

/**
 * Hoe een station van je heet: "Thuis", de naam van je tweede thuis, of anders
 * gewoon de naam van het station (een ander station voor één weekend).
 */
export function placeLabel(prefs: TrainPrefs, station: Station): string {
  if (prefs.home?.id === station.id) return IS_EN ? 'Home' : 'Thuis';
  if (prefs.mode === 'alternate' && prefs.second?.id === station.id) return secondLabel(prefs);
  return savedPlaceOf(prefs, station)?.name || station.name;
}

/** Een bewaarde plek: een naam en een station. Het adres staat bij de bus (`home` per station). */
export type SavedPlace = { id: string; name: string; station: Station };

export function savedPlaceOf(prefs: TrainPrefs, station: Station): SavedPlace | null {
  return prefs.places.find((place) => place.station.id === station.id) ?? null;
}

/** De stations van je plekken, Thuis eerst: voor de pillen en het weekendblad. */
export function placeStations(prefs: TrainPrefs): Station[] {
  const list = [prefs.home, prefs.mode === 'alternate' ? prefs.second : null, ...prefs.places.map((place) => place.station)].filter(
    (station): station is Station => station !== null,
  );
  return list.filter((station, index) => list.findIndex((other) => other.id === station.id) === index);
}

/** Een plek bewaren; met `alternate` wordt ze om de week je thuis. */
export function addPlace(name: string, station: Station, alternate: boolean, weekend: string): void {
  const prefs = read();
  const place: SavedPlace = { id: Date.now().toString(36), name: name.trim() || station.name, station };
  updateTrainPrefs({ places: [...prefs.places.filter((p) => p.station.id !== station.id), place] });
  if (alternate) makeAlternate(place.id, weekend);
}

export function updatePlace(id: string, change: Partial<Omit<SavedPlace, 'id'>>): void {
  const prefs = read();
  updateTrainPrefs({ places: prefs.places.map((place) => (place.id === id ? { ...place, ...change } : place)) });
}

export function removePlace(id: string): void {
  updateTrainPrefs({ places: read().places.filter((place) => place.id !== id) });
}

/**
 * Een bewaarde plek wordt om de week je thuis. Wie al een tweede thuis had, houdt
 * die als gewone plek. Het eerste weekend gaat standaard nog naar Thuis.
 */
export function makeAlternate(id: string, weekend: string): void {
  const prefs = read();
  const place = prefs.places.find((p) => p.id === id);
  if (!place) return;
  const rest = prefs.places.filter((p) => p.id !== id);
  const previous: SavedPlace[] =
    prefs.mode === 'alternate' && prefs.second && prefs.second.id !== place.station.id
      ? [{ id: `${id}-oud`, name: secondLabel(prefs), station: prefs.second }]
      : [];
  updateTrainPrefs({
    places: [...rest, ...previous],
    second: place.station,
    secondName: place.name,
    mode: 'alternate',
    anchor: prefs.anchor ?? weekend,
  });
}

/** Je tweede thuis is niet langer om de week: ze blijft als gewone plek. Geeft haar id. */
export function unmakeAlternate(): string | null {
  const prefs = read();
  if (!prefs.second) return null;
  const place: SavedPlace = { id: Date.now().toString(36), name: secondLabel(prefs), station: prefs.second };
  updateTrainPrefs({ places: [...prefs.places, place], second: null, secondName: null, mode: 'one' });
  return place.id;
}

export function secondLabel(prefs: TrainPrefs): string {
  return prefs.secondName?.trim() || (IS_EN ? 'Second home' : 'Tweede thuis');
}

/** Het station het dichtst bij een plek, in vogelvlucht. */
export function nearestStation(stations: Station[], lat: number, lon: number): Station | null {
  const cos = Math.cos((lat * Math.PI) / 180);
  let best: Station | null = null;
  let bestDistance = Infinity;
  for (const station of stations) {
    if (station.lat === undefined || station.lon === undefined) continue;
    const dy = station.lat - lat;
    const dx = (station.lon - lon) * cos;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      best = station;
      bestDistance = distance;
    }
  }
  return best;
}

/* ---------- Wanneer, als dagen ---------- */

/** De dagen die je kiest voor de rit naar huis en voor terug, in hun volgorde. */
export const OUT_DAYS = [3, 4, 5];
export const BACK_DAYS = [5, 6, 0];

/** De dagen die een venster raakt, van de eerste tot de laatste; leeg als het uit staat. */
export function windowDays(w: TripWindow): number[] {
  if (!w.on) return [];
  const days = [w.fromDay];
  for (let day = w.fromDay; day !== w.toDay && days.length < 7; ) {
    day = (day + 1) % 7;
    days.push(day);
  }
  return days;
}

/**
 * Een dag aan- of uittikken in een rij dagen (`OUT_DAYS`, `BACK_DAYS`). De dagen
 * blijven aaneensluitend: een dag ernaast komt erbij, een dag verder begint
 * opnieuw, een dag aan de rand valt weg. Geen dag meer is het venster uit. De
 * uren blijven wat ze waren (die stel je onder Fijn afstellen).
 */
export function toggleWindowDay(w: TripWindow, day: number, options: number[]): TripWindow {
  const chosen = windowDays(w);
  const fits = chosen.length > 0 && chosen.every((d) => options.includes(d));
  const range = (days: number[]): TripWindow => ({ ...w, on: true, fromDay: days[0], toDay: days[days.length - 1] });
  if (!fits) return range([day]);
  const index = options.indexOf(day);
  const first = options.indexOf(chosen[0]);
  const last = options.indexOf(chosen[chosen.length - 1]);
  if (chosen.includes(day)) {
    if (chosen.length === 1) return { ...w, on: false };
    if (index === first) return range(options.slice(first + 1, last + 1));
    if (index === last) return range(options.slice(first, last));
    return range([day]);
  }
  if (index === first - 1) return range(options.slice(index, last + 1));
  if (index === last + 1) return range(options.slice(first, index + 1));
  return range([day]);
}

/** Een moment om te plannen: een dag (`YYYY-MM-DD`) en minuten sinds middernacht, in Brussel. */
export type TrainWhen = { date: string; minutes: number; by: 'departure' | 'arrival' };

/** De parameters van iRail voor een moment om te plannen. */
function whenParams(when?: TrainWhen): { date?: string; time?: string } {
  if (!when) return {};
  const [y, m, d] = when.date.split('-');
  return {
    date: `${d}${m}${y.slice(2)}`,
    time: `${String(Math.floor(when.minutes / 60)).padStart(2, '0')}${String(when.minutes % 60).padStart(2, '0')}`,
  };
}

/** Rechtstreeks aan iRail, als de site niet antwoordt (of een oudere site de route nog niet kent). */
async function irailConnections(from: Station, to: Station, results: number, when?: TrainWhen): Promise<IRailConnection[]> {
  // Met de hand en niet met `URLSearchParams`: dat is in React Native maar half gebouwd.
  const params = Object.entries({
    from: from.id,
    to: to.id,
    format: 'json',
    lang: IS_EN ? 'en' : 'nl',
    timesel: when?.by ?? 'departure',
    results: String(results),
    alerts: 'false',
    ...whenParams(when),
  })
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  const response = await fetch(`${IRAIL}/connections/?${params}`, { headers: HEADERS });
  if (!response.ok) throw new Error(`iRail ${response.status}`);
  const body = (await response.json()) as { connection?: IRailConnection[] };
  return body.connection ?? [];
}

/**
 * Eerst via vtk.be (`/api/app/v1/treinen`, december 2026): de site houdt ze even
 * bij, zodat honderd telefoons op vrijdag iRail maar één keer vragen, en ze geeft
 * het laatste goede antwoord als iRail hapert. Lukt dat niet, dan iRail zelf.
 */
async function connections(from: Station, to: Station, results: number, when?: TrainWhen): Promise<IRailConnection[]> {
  try {
    const { date, time } = whenParams(when);
    const body = await fetchTrainConnections({
      van: from.id,
      naar: to.id,
      datum: date,
      tijd: time,
      op: when?.by === 'arrival' ? 'aankomst' : undefined,
      aantal: String(results),
      taal: IS_EN ? 'en' : 'nl',
    });
    return body.connection as IRailConnection[];
  } catch {
    return irailConnections(from, to, results, when);
  }
}

function trainOf(c: IRailConnection): Train {
  const dep = c.departure;
  return {
    key: `${dep.time}-${dep.vehicleinfo?.shortname ?? c.id}`,
    departs: Number(dep.time) * 1000,
    delay: Number(dep.delay) || 0,
    arrives: Number(c.arrival.time) * 1000,
    arrivalDelay: Number(c.arrival.delay) || 0,
    kind: dep.vehicleinfo?.type ?? '',
    platform: dep.platform && dep.platform !== '?' ? dep.platform : null,
    platformChanged: dep.platforminfo?.normal === '0',
    canceled: dep.canceled === '1',
    transfers: Number(c.vias?.number ?? 0) || 0,
    duration: Number(c.duration) || 0,
    legs: legsOf(c),
  };
}

/** Of een trein nog niet weg is, vertraging inbegrepen. */
const notGone = (train: Train, now: number) => train.departs + train.delay * 1000 > now - 60_000;

const cacheKey = (from: Station, to: Station) => `treinen:${from.id}>${to.id}`;

/**
 * De volgende treinen van `from` naar `to`, vanaf nu of vanaf `when`. iRail geeft
 * ritten met overstap ook. Zonder `when` valt een trein die al vertrokken is
 * (vertraging inbegrepen) weg, en blijft de lijst op het toestel bewaard
 * (`cachedTrains`), voor als er straks geen netwerk is.
 */
export async function fetchTrains(from: Station, to: Station, count = 4, when?: TrainWhen): Promise<Train[]> {
  const raw = await connections(from, to, count + 2, when);
  const now = Date.now();
  const all = raw.map(trainOf);
  const list = when ? all : all.filter((train) => notGone(train, now));
  if (!when) writeCache(cacheKey(from, to), all);
  // Op aankomst geeft iRail de ritten van vroeg naar laat; de laatste komen het dichtst bij je uur.
  return when?.by === 'arrival' ? list.slice(-count) : list.slice(0, count);
}

/** iRail geeft er per vraag hoogstens zoveel. */
const PAGE = 6;
const byKey = (list: Train[]) => list.filter((train, index) => list.findIndex((other) => other.key === train.key) === index);

/**
 * `count` treinen die vertrekken vanaf `startMs` (december 2026, Treinen). iRail geeft er
 * hoogstens zes per vraag, dus wordt er verder gevraagd vanaf de laatste.
 *
 * `now`: de eerste vraag gaat zonder tijdstip, zoals de kaart op Home. Dan deelt vtk.be
 * het antwoord met iedereen die dezelfde rit vraagt, en blijft de lijst op het toestel
 * bewaard (`cachedTrains`). Mislukt een latere vraag, dan blijft wat al binnen was:
 * enkel als de eerste mislukt, gooit dit.
 */
export async function fetchTrainsFrom(from: Station, to: Station, startMs: number, count: number, now = false): Promise<Train[]> {
  let list: Train[] = [];
  let at = startMs;
  for (let page = 0; page < Math.ceil(count / (PAGE - 1)) + 1 && list.length < count; page += 1) {
    let raw: IRailConnection[];
    try {
      raw = page === 0 && now ? await connections(from, to, PAGE) : await connections(from, to, PAGE, { ...brusselsMoment(at), by: 'departure' });
    } catch (error) {
      if (list.length === 0) throw error;
      break;
    }
    if (page === 0 && now) writeCache(cacheKey(from, to), raw.map(trainOf));
    const fresh = raw
      .map(trainOf)
      .filter((train) => train.departs >= startMs - 60_000 && (!now || notGone(train, startMs)));
    const before = list.length;
    list = byKey([...list, ...fresh]).sort((a, b) => a.departs - b.departs);
    if (list.length === before || fresh.length === 0) break;
    at = list[list.length - 1].departs + 60_000;
  }
  return list.slice(0, count);
}

/** Tot `count` treinen die vertrekken vóór `beforeMs`, de laatste eerst gezocht. */
export async function fetchTrainsBefore(from: Station, to: Station, beforeMs: number, count: number): Promise<Train[]> {
  for (const hours of [1, 2, 4]) {
    const list = (await fetchTrainsFrom(from, to, beforeMs - hours * 3_600_000, count * 2)).filter((train) => train.departs < beforeMs);
    if (list.length >= count || hours === 4) return list.slice(-count);
  }
  return [];
}

/**
 * De treinen die het laatst voor deze rit opgehaald werden en nog niet weg zijn,
 * met wanneer dat was. `null` als er geen meer zijn. De vertragingen zijn die van toen.
 */
export function cachedTrains(from: Station, to: Station, count = 4): { trains: Train[]; savedAt: number } | null {
  const stored = readCache<Train[]>(cacheKey(from, to));
  if (!stored) return null;
  const trains = stored.value.filter((train) => notGone(train, Date.now())).slice(0, count);
  return trains.length > 0 ? { trains, savedAt: stored.savedAt } : null;
}

/** Eén rijtuig of locomotief, zoals de pixeltekening het nodig heeft (`src/pixel/trains.ts`). */
export type TrainUnit = {
  /** De reeks: `AM08P`, `M7`, `HLE18`. */
  type: string;
  /** Het soort rijtuig binnen de reeks: `a`, `BUH`, `BXCT`. */
  sub: string;
  length: number;
  first: boolean;
  bikes: boolean;
  toilet: boolean;
  accessible: boolean;
  /** Een locomotief: geen zitplaatsen, geen nummer. */
  loco: boolean;
  cab: 'left' | 'right' | 'both' | null;
  panto: boolean;
};

/** Wat iRail weet over de rijtuigen van een trein, samengevat voor één blik. */
export type TrainComposition = {
  /** De rijtuigen en locomotieven in volgorde. */
  units: TrainUnit[];
  /** Het materieel, zoals `AM80M` of `M6`. */
  materials: string[];
  seats: number;
  toilets: boolean;
  bikes: boolean;
  airco: boolean;
  outlets: boolean;
  accessible: boolean;
};

type IRailUnit = {
  materialType?: { parent_type?: string; sub_type?: string; orientation?: string };
  hasToilets?: string;
  hasPrmToilets?: string;
  hasBikeSection?: string;
  hasAirco?: string;
  hasSecondClassOutlets?: string;
  hasFirstClassOutlets?: string;
  hasPrmSection?: string;
  seatsFirstClass?: string;
  seatsSecondClass?: string;
  lengthInMeter?: string;
  tractionType?: string;
};

/** Een treinstel (AM, AR, MS): de rijtuigen horen bij elkaar van `a` tot het volgende `a`. */
const isSet = (type: string) => /^(AM|AR|MS)/i.test(type);

/** Waar de stuurposten zitten en welk rijtuig een stroomafnemer draagt. */
function unitsOf(raw: IRailUnit[]): TrainUnit[] {
  const yes = (value?: string) => value === '1';
  const typeOf = (unit?: IRailUnit) => unit?.materialType?.parent_type ?? '';
  const subOf = (unit?: IRailUnit) => (unit?.materialType?.sub_type ?? '').trim();
  // De treinstellen eerst afbakenen: van een `a` (of een andere reeks) tot vlak voor de volgende.
  const setStart: number[] = [];
  raw.forEach((unit, index) => {
    const type = typeOf(unit);
    const startsNew = index === 0 || typeOf(raw[index - 1]) !== type || subOf(unit).toLowerCase() === 'a';
    setStart.push(startsNew ? index : setStart[index - 1]);
  });
  return raw.map((unit, index) => {
    const type = typeOf(unit);
    const sub = subOf(unit);
    const loco = /^HL[ED]/i.test(type) || unit.tractionType === 'HLE' || unit.tractionType === 'HLD';
    const seats1 = Number(unit.seatsFirstClass ?? 0);
    let cab: TrainUnit['cab'] = null;
    let panto = false;
    if (loco) {
      cab = 'both';
      panto = !/^HLD/i.test(type);
    } else if (isSet(type)) {
      const start = setStart[index];
      let end = index;
      while (end + 1 < raw.length && setStart[end + 1] === start) end += 1;
      const first = index === start;
      const last = index === end;
      cab = first && last ? 'both' : first ? 'left' : last ? 'right' : null;
      // Een stroomafnemer op het middelste rijtuig, of op het tweede van een stel van twee.
      panto = index === start + Math.floor((end - start + 1) / 2);
    } else if (/X/.test(sub)) {
      // Een stuurstand (BX, BDX, BMX): de kop zit aan de kant van zijn oriëntatie.
      cab = unit.materialType?.orientation === 'RIGHT' ? 'right' : 'left';
      panto = /^M7/i.test(type) && /M/.test(sub);
    }
    return {
      type,
      sub,
      length: Number(unit.lengthInMeter ?? 0) || 0,
      first: seats1 > 0,
      bikes: yes(unit.hasBikeSection),
      toilet: yes(unit.hasToilets),
      accessible: yes(unit.hasPrmSection),
      loco,
      cab,
      panto,
    };
  });
}

/**
 * De samenstelling van een trein (`IC4136`), of `null` wanneer de NMBS ze niet kent: dat
 * is vaak zo voor een trein die nog niet vertrok of een L-trein op een kleine lijn.
 */
export async function fetchComposition(vehicle: string, from: string): Promise<TrainComposition | null> {
  const response = await fetch(`${IRAIL}/composition/?format=json&id=${encodeURIComponent(vehicle)}&lang=${IS_EN ? 'en' : 'nl'}`, {
    headers: HEADERS,
  });
  if (!response.ok) return null;
  const body = (await response.json()) as {
    composition?: { segments?: { segment?: { origin?: { name?: string }; composition?: { units?: { unit?: IRailUnit[] } } }[] } };
  };
  const segments = body.composition?.segments?.segment ?? [];
  // Een trein die onderweg splitst, heeft meer stukken; neem dat van waar je instapt.
  const segment = segments.find((entry) => entry.origin?.name === from) ?? segments[0];
  const raw = segment?.composition?.units?.unit ?? [];
  const units = unitsOf(raw);
  const coaches = raw.filter((unit) => Number(unit.seatsFirstClass ?? 0) + Number(unit.seatsSecondClass ?? 0) > 0);
  if (coaches.length === 0) return null;
  const yes = (value?: string) => value === '1';
  return {
    units,
    materials: [...new Set(units.map((unit) => unit.type).filter(Boolean))],
    seats: coaches.reduce((total, unit) => total + Number(unit.seatsFirstClass ?? 0) + Number(unit.seatsSecondClass ?? 0), 0),
    toilets: coaches.some((unit) => yes(unit.hasToilets)),
    bikes: coaches.some((unit) => yes(unit.hasBikeSection)),
    airco: coaches.some((unit) => yes(unit.hasAirco)),
    outlets: coaches.some((unit) => yes(unit.hasSecondClassOutlets) || yes(unit.hasFirstClassOutlets)),
    accessible: coaches.some((unit) => yes(unit.hasPrmSection)),
  };
}

// `-2`: sinds december 2026 met coördinaten, voor de bus naar het station.
const STATIONS_KEY = 'irail-stations-2';
/** De stations veranderen bijna nooit; een maand is ruim. */
const STATIONS_MAX_AGE = 30 * 24 * 3600 * 1000;

/**
 * De Belgische stations (id's die met 0088 beginnen), alfabetisch. Eén keer
 * opgehaald en een maand bewaard.
 */
export async function fetchStations(): Promise<Station[]> {
  const stored = readCache<{ at: number; stations: Station[] }>(STATIONS_KEY);
  if (stored && Date.now() - stored.value.at < STATIONS_MAX_AGE && stored.value.stations.length > 0) {
    return stored.value.stations;
  }
  try {
    const response = await fetch(`${IRAIL}/stations/?format=json&lang=${IS_EN ? 'en' : 'nl'}`, { headers: HEADERS });
    if (!response.ok) throw new Error(`iRail ${response.status}`);
    const body = (await response.json()) as { station?: { id: string; name: string; locationX?: string; locationY?: string }[] };
    const stations = (body.station ?? [])
      .filter((s) => s.id.startsWith('BE.NMBS.0088'))
      .map((s): Station => {
        const lat = Number(s.locationY);
        const lon = Number(s.locationX);
        return Number.isFinite(lat) && Number.isFinite(lon) && lat !== 0 ? { id: s.id, name: s.name, lat, lon } : { id: s.id, name: s.name };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'nl'));
    writeCache(STATIONS_KEY, { at: Date.now(), stations });
    return stations;
  } catch (error) {
    if (stored) return stored.value.stations;
    throw error;
  }
}

/** Zonder hoofdletters en accenten, voor het zoeken: "liege" vindt Liège. */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** De dagen in twee letters, maandag eerst. */
export const DAY_NAMES = IS_EN
  ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  : ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

export const DAY_NAMES_LONG = IS_EN
  ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  : ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];

/** "vr 6:00 tot vr 22:00", of "vrijdag van 6:00 tot 22:00" op één dag. */
export function windowLabel(w: TripWindow): string {
  const clock = (hour: number) => `${hour}:00`;
  if (w.fromDay === w.toDay && w.fromHour < w.toHour) {
    return IS_EN
      ? `${DAY_NAMES_LONG[w.fromDay]} from ${clock(w.fromHour)} to ${clock(w.toHour)}`
      : `${DAY_NAMES_LONG[w.fromDay]} van ${clock(w.fromHour)} tot ${clock(w.toHour)}`;
  }
  return IS_EN
    ? `${DAY_NAMES[w.fromDay]} ${clock(w.fromHour)} to ${DAY_NAMES[w.toDay]} ${clock(w.toHour)}`
    : `${DAY_NAMES[w.fromDay]} ${clock(w.fromHour)} tot ${DAY_NAMES[w.toDay]} ${clock(w.toHour)}`;
}
