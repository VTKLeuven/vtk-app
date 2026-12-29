import * as Notifications from 'expo-notifications';
import { useEffect, useState, useSyncExternalStore } from 'react';

import type { AppBusAddress, AppBusRide } from './api/contract';
import { fetchBusRides } from './api/endpoints';
import { t } from './i18n';
import { allowLocalNotifications, cancelLocalNotifications, scheduleLocalNotification } from './localNotifications';
import { getPref, setPref } from './storage';
import { brusselsMoment, fetchStations, nearestStation, type Station, type Train, type Trip } from './trains';

/**
 * De bus naar en van het station bij Naar huis (december 2026, voorstel B en C uit
 * https://claude.ai/artifact/RiqScNhdzRXnvRvCNFG3eg): bij elke trein de bus die erop
 * aansluit, in Leuven en thuis, deur tot deur.
 *
 * - **Je adressen** staan op het toestel: van waar je op vrijdag vertrekt (campus of
 *   je kot), waar je op zondag naartoe gaat, en thuis. Geen halte: rond een kot liggen
 *   er vaak zes die allemaal kunnen. Elke halte tot twintig minuten stappen telt mee
 *   (`WALK_REACH`), en elke bus draagt hoelang je naar zijn halte stapt. Geen
 *   instelling voor hoever je wil stappen: dat hangt af van het uur (december 2026).
 * - **De aanbevolen bus** is in Leuven die waarmee je het laatst weg moet en toch nog
 *   met je overstaptijd (standaard 4 min, instelbaar) aan het station bent, en thuis
 *   die waarmee je het vroegst aankomt, met die marge na de trein. Een minuut stappen
 *   telt daarbij dubbel (`WALK_WEIGHT`): overdag wint zo de halte om de hoek, 's avonds,
 *   met minder bussen, een verdere halte waar de bus veel later rijdt.
 *   Tik je op een bus, dan zie je ook de krappere; wat je kiest, blijft bewaard tot
 *   die trein voorbij is.
 * - **De melding** is een lokale melding vijf minuten voor je weg moet. Kies je een
 *   andere bus of schuift de bus op, dan schuift het mee.
 *
 * De bussen komen van De Lijn, via vtk.be (`/api/app/v1/bus/ritten`): de sleutel van
 * De Lijn hoort niet in de app. De treinen blijven van iRail, zoals in `trains.ts`.
 */

/** Een adres: "Naamsestraat 80, 3000 Leuven", met zijn coördinaten. */
export type BusPlace = AppBusAddress;

export type BusPrefs = {
  /** De bus bij de treinkaart. Zonder adres verandert er niets aan de kaart. */
  on: boolean;
  /** Naar huis: van dit adres (in Leuven) naar het station. */
  leave: BusPlace | null;
  /** Terug: van het station naar dit adres (in Leuven). */
  arrive: BusPlace | null;
  /** Per station (id van iRail) je adres thuis; `null` is geen bus aan die kant. */
  home: Record<string, BusPlace | null>;
  /** Minuten die je minstens wil tussen bus en trein. */
  transfer: number;
  /**
   * Naar huis vanaf waar je op dat moment bent, in plaats van vanaf `leave` (december
   * 2026). Zonder locatie, of verder dan `HERE_RANGE` van Leuven, telt `leave` weer.
   */
  fromHere: boolean;
  /**
   * Nooit de bus aan die kant (december 2026): in Leuven tussen je kot en het station,
   * thuis tussen het station en thuis. Het adres blijft, voor de wandeltijd en voor als
   * je de bus later weer aanzet. Even zonder bus is `offUntil`.
   */
  skip: { leuven: boolean; home: boolean };
  /**
   * De bus even uit, met het busje in de kop van de kaart (december 2026): tot dit
   * moment (ms), het einde van het venster van die rit. `null` is de bus aan.
   */
  offUntil: number | null;
};

export const DEFAULT_BUS: BusPrefs = {
  on: true,
  leave: null,
  arrive: null,
  home: {},
  transfer: 4,
  fromHere: false,
  skip: { leuven: false, home: false },
  offUntil: null,
};
export const TRANSFER_MIN = 0;
export const TRANSFER_MAX = 20;
/**
 * Zo ver zoeken we haltes: zoveel laat de site toe (`WALK_LIMIT` in `lib/delijn`).
 * 's Avonds rijden er minder bussen en is een verdere halte vaak de enige die past;
 * de site laat een verre halte enkel meetellen als er een eigen lijn stopt.
 */
export const WALK_REACH = 20;
/**
 * Hoeveel zwaarder een minuut stappen weegt dan een minuut later vertrekken of
 * vroeger thuis zijn. Twee is wat reisplanners gewoonlijk nemen.
 */
export const WALK_WEIGHT = 2;
/** Zoveel minuten voor je weg moet, komt de melding. */
export const ALARM_LEAD = 5;

/* ---------- Bewaren op het toestel ---------- */

function store<T>(key: string, fallback: T, parse: (raw: string) => T) {
  const listeners = new Set<() => void>();
  let cached: { raw: string | null; value: T } | null = null;
  const read = (): T => {
    const raw = getPref(key);
    if (cached && cached.raw === raw) return cached.value;
    let value = fallback;
    if (raw) {
      try {
        value = parse(raw);
      } catch {
        value = fallback;
      }
    }
    cached = { raw, value };
    return value;
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return {
    read,
    use: () => useSyncExternalStore(subscribe, read),
    write(value: T) {
      setPref(key, JSON.stringify(value));
      listeners.forEach((listener) => listener());
    },
  };
}

// `-2`: tot 9 december 2026 waren het haltes, nu adressen; die oude keuze valt weg.
const prefsStore = store<BusPrefs>('naar-huis-bus-2', DEFAULT_BUS, (raw) => {
  const parsed = JSON.parse(raw) as Partial<BusPrefs>;
  return { ...DEFAULT_BUS, ...parsed, skip: { ...DEFAULT_BUS.skip, ...parsed.skip } };
});

export const useBusPrefs = prefsStore.use;

export function updateBusPrefs(change: Partial<BusPrefs>): void {
  prefsStore.write({ ...prefsStore.read(), ...change });
}

/** Of de bus nu uit staat met het busje op de kaart. */
export function busOff(prefs: BusPrefs, now: number = Date.now()): boolean {
  return prefs.offUntil !== null && prefs.offUntil > now;
}

/** Het busje op de kaart: de bus uit tot `until`, of weer aan (`null`). */
export function setBusOff(until: number | null): void {
  updateBusPrefs({ offUntil: until });
}

/** Je adres thuis bij een station, of `null`. */
export function homePlaceFor(prefs: BusPrefs, station: Station | null): BusPlace | null {
  return station ? (prefs.home[station.id] ?? null) : null;
}

export function setHomePlace(station: Station, place: BusPlace | null): void {
  const prefs = prefsStore.read();
  updateBusPrefs({ home: { ...prefs.home, [station.id]: place } });
}

/**
 * Waar de meeste ingenieursstudenten in Leuven vertrekken: een pil bij "Van waar
 * vertrek je in Leuven?". Het kasteel; elke halte tot twintig minuten stappen telt mee.
 */
export const CAMPUS_ARENBERG: BusPlace = { name: 'Campus Arenberg, 3001 Heverlee', lat: 50.8637, lon: 4.6787 };
/** Campus Gasthuisberg, de onderwijsgebouwen: een pil bij "Waar heb je meestal les?" voor wie pendelt. */
export const CAMPUS_GASTHUISBERG: BusPlace = { name: 'Campus Gasthuisberg, 3000 Leuven', lat: 50.8776, lon: 4.6731 };

/**
 * Je plek in Leuven: daar vertrek je naar huis en daar ga je terug naartoe
 * (december 2026: één plek in plaats van twee). `null` is stappen naar het station.
 */
export function setLeuvenPlace(place: BusPlace | null): void {
  updateBusPrefs({ on: true, leave: place, arrive: place, fromHere: false });
}

/** Naar huis vanaf waar je dan bent; je plek in Leuven blijft voor de terugweg en als terugval. */
export function setFromHere(fromHere: boolean): void {
  updateBusPrefs({ on: true, fromHere });
}

/** Je adres thuis verhuist mee wanneer je een ander station kiest voor die thuis. */
export function moveHomePlace(from: Station | null, to: Station): void {
  if (!from || from.id === to.id) return;
  const prefs = prefsStore.read();
  const place = prefs.home[from.id];
  if (place === undefined) return;
  const home = { ...prefs.home, [to.id]: place };
  delete home[from.id];
  updateBusPrefs({ home });
}

/** Het station het dichtst bij een adres, of `null` wanneer de stations niet te laden zijn. */
export async function stationNear(place: BusPlace): Promise<Station | null> {
  const stations = await fetchStations();
  return nearestStation(stations, place.lat, place.lon);
}

/** "Naamsestraat 80" uit "Naamsestraat 80, 3000 Leuven". */
export function shortPlace(place: BusPlace): string {
  return place.name.split(',')[0].trim() || place.name;
}

/** Je keuze per trein en per kant: `${train.key}|first` naar de id van een rit. */
type Choices = Record<string, { ride: string; at: number }>;
const choiceStore = store<Choices>('naar-huis-bus-keuze', {}, (raw) => JSON.parse(raw) as Choices);

export const useBusChoices = choiceStore.use;

/** Een bus voor deze trein, of `null` voor de aanbevolen. */
export function chooseBus(train: Train, side: Side, ride: AppBusRide | null): void {
  const now = Date.now();
  const next: Choices = {};
  // Wat ouder is dan twee dagen, is voorbij; zo groeit dit niet.
  for (const [key, value] of Object.entries(choiceStore.read())) {
    if (now - value.at < 2 * 24 * 3600 * 1000) next[key] = value;
  }
  const key = `${train.key}|${side}`;
  if (ride) next[key] = { ride: ride.id, at: now };
  else delete next[key];
  choiceStore.write(next);
}

/* ---------- Welke bussen bij een rit horen ---------- */

export type Side = 'first' | 'last';

/** Een stuk met de bus: van waar naar waar, als parameters voor `/bus/ritten`. */
export type BusLegSpec = {
  side: Side;
  van: string;
  naar: string;
  /** Het adres van de gebruiker. */
  place: BusPlace;
  /** Het station aan de andere kant. */
  station: Station;
  /** Aan welke kant van de rit: in Leuven of thuis. */
  where: 'leuven' | 'home';
  /**
   * Zonder bus aan deze kant: `always` met de schakelaar in de instellingen
   * (`BusPrefs.skip`), `trip` met het busje op de kaart (`offUntil`). De bussen
   * worden dan niet opgehaald.
   */
  skip: 'always' | 'trip' | null;
  /** Minuten stappen tussen het adres en het station, in vogelvlucht; `null` als dat te ver is. */
  walk: number | null;
};

/** Zoveel minuten stappen tonen we zonder bus nog; verder fiets je of word je opgehaald. */
export const WALK_WITHOUT_BUS = 40;

/** Stappen tussen twee punten, zoals de site het rekent (`walkMinutes` in `lib/delijn`). */
function walkBetween(a: { lat: number; lon: number }, b: Station): number | null {
  if (b.lat === undefined || b.lon === undefined) return null;
  const cos = Math.cos((a.lat * Math.PI) / 180);
  const meters = Math.hypot((b.lat - a.lat) * 111_320, (b.lon - a.lon) * 111_320 * cos);
  const minutes = Math.max(1, Math.round((meters * 1.25) / 75));
  return minutes <= WALK_WITHOUT_BUS ? minutes : null;
}

export const stationParam = (station: Station) =>
  station.lat !== undefined && station.lon !== undefined ? `station:${station.lat.toFixed(5)},${station.lon.toFixed(5)}` : null;
export const placeParam = (place: BusPlace) => `adres:${place.lat.toFixed(5)},${place.lon.toFixed(5)}`;

/**
 * De bus voor en na de trein van een rit. Naar huis: je adres in Leuven naar het
 * station, en thuis van het station naar je adres daar. Terug omgekeerd.
 */
export function busLegs(
  trip: Trip,
  prefs: BusPrefs,
  home: Station,
  /** Waar je nu bent, als je vanaf daar vertrekt (`useHere`). */
  here: BusPlace | null = null,
): { first: BusLegSpec | null; last: BusLegSpec | null } {
  if (!prefs.on) return { first: null, last: null };
  const off = busOff(prefs);
  const homePlace = homePlaceFor(prefs, trip.home);
  // Het station in Leuven is dat van de rit: Leuven of Heverlee (`leuvenOf`).
  const inLeuven = trip.direction === 'out' ? trip.from : trip.to;
  const leuven = stationParam(inLeuven);
  const there = stationParam(home);
  const leg = (side: Side, place: BusPlace | null, station: Station, param: string | null, toStation: boolean): BusLegSpec | null => {
    if (!place || !param) return null;
    const own = placeParam(place);
    const where = station.id === inLeuven.id ? 'leuven' : 'home';
    return {
      side,
      place,
      station,
      van: toStation ? own : param,
      naar: toStation ? param : own,
      where,
      skip: prefs.skip[where] ? 'always' : off ? 'trip' : null,
      walk: walkBetween(place, station),
    };
  };
  return trip.direction === 'out'
    ? { first: leg('first', (prefs.fromHere && here) || prefs.leave, inLeuven, leuven, true), last: leg('last', homePlace, home, there, false) }
    : { first: leg('first', homePlace, home, there, true), last: leg('last', prefs.arrive, inLeuven, leuven, false) };
}

/** Het station met zijn coördinaten; een station dat vóór december 2026 bewaard werd, heeft ze niet. */
export function useStationWithCoords(station: Station | null): Station | null {
  const [found, setFound] = useState<Station | null>(null);
  const missing = station && (station.lat === undefined || station.lon === undefined) ? station.id : null;
  useEffect(() => {
    if (!missing) return;
    let live = true;
    fetchStations().then(
      (list) => live && setFound(list.find((item) => item.id === missing) ?? null),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [missing]);
  if (!station) return null;
  if (!missing) return station;
  return found?.id === station.id ? found : null;
}

export type BusRides = { rides: AppBusRide[] | null; failed: boolean; unavailable: boolean };

/** De bussen van een stuk, opnieuw bij elke `tick` (de site houdt de realtime dertig seconden bij). */
export function useBusRides(spec: BusLegSpec | null, tick: number, date?: string): BusRides {
  const key = spec ? `${spec.van}>${spec.naar}@${date ?? ''}` : '';
  const [state, setState] = useState<BusRides & { key: string }>({ key: '', rides: null, failed: false, unavailable: false });
  const van = spec?.van;
  const naar = spec?.naar;
  useEffect(() => {
    if (!van || !naar) return;
    let live = true;
    const at = `${van}>${naar}@${date ?? ''}`;
    fetchBusRides(van, naar, WALK_REACH, date).then(
      (body) => live && setState({ key: at, rides: body.rides, failed: false, unavailable: body.unavailable }),
      () => live && setState((s) => ({ ...s, key: at, failed: true })),
    );
    return () => {
      live = false;
    };
    // `tick` vraagt elke minuut opnieuw.
  }, [van, naar, tick, date]);
  return state.key === key ? state : { rides: null, failed: false, unavailable: false };
}

/* ---------- Een rit deur tot deur ---------- */

export type LegPlan = {
  spec: BusLegSpec;
  /** De bussen die je kan nemen, ook de krappe, van vroeg naar laat. */
  options: AppBusRide[];
  /** De bus van deze rit: je eigen keuze, of anders de aanbevolen. */
  chosen: AppBusRide | null;
  recommended: AppBusRide | null;
  /** Of `chosen` je eigen keuze is. */
  picked: boolean;
  /**
   * Zonder bus: altijd, of deze rit (`spec.skip`). `chosen` is dan `null`, en je stapt
   * (`spec.walk`) of je rit begint en eindigt aan het station.
   */
  skipped: 'always' | 'trip' | null;
};

export type TripPlan = {
  train: Train;
  first: LegPlan | null;
  last: LegPlan | null;
  /** Wanneer je weg moet: de eerste bus min het stappen naar zijn halte, of anders de trein. */
  leaveAt: number;
  /** Wanneer je aankomt: na de laatste bus en het stappen, of anders met de trein. */
  endAt: number;
  /** Of je deze rit nog haalt. */
  reachable: boolean;
};

const at = (iso: string) => Date.parse(iso);

/**
 * Het uur waarop de kaart rekent. Ze tekent opnieuw bij elke tik van de minuut
 * (`useMinuteTick` in `TrainCard.tsx`), en dan hoort ook "over 11 min" mee te lopen.
 */
export function currentTime(): number {
  return Date.now();
}
/** Weg van je adres voor deze bus, en thuis na deze bus. */
export const leaveFor = (ride: AppBusRide) => at(ride.departs) - (ride.walk ?? 0) * 60_000;
export const homeAfter = (ride: AppBusRide) => at(ride.arrives) + (ride.walk ?? 0) * 60_000;

export const trainDeparts = (train: Train) => train.departs + train.delay * 1000;
export const trainArrives = (train: Train) => train.arrives + train.arrivalDelay * 1000;

/** Minuten tussen bus en trein, aan het station. */
export function transferMinutes(plan: TripPlan, side: Side, ride: AppBusRide): number {
  return side === 'first'
    ? Math.floor((trainDeparts(plan.train) - at(ride.arrives)) / 60_000)
    : Math.floor((at(ride.departs) - trainArrives(plan.train)) / 60_000);
}

function legPlan(
  spec: BusLegSpec | null,
  rides: AppBusRide[] | null,
  train: Train,
  prefs: BusPrefs,
  choices: Choices,
  now: number,
): LegPlan | null {
  if (!spec) return null;
  const margin = prefs.transfer * 60_000;
  const dep = trainDeparts(train);
  const arr = trainArrives(train);
  const all = (rides ?? []).filter((ride) =>
    spec.side === 'first'
      ? at(ride.arrives) <= dep && at(ride.arrives) >= dep - 75 * 60_000
      : at(ride.departs) >= arr && at(ride.departs) <= arr + 90 * 60_000,
  );
  const fits = all.filter((ride) =>
    !ride.cancelled && (spec.side === 'first' ? at(ride.arrives) + margin <= dep : at(ride.departs) >= arr + margin),
  );
  // In Leuven het laatst weg, thuis het vroegst binnen, met een minuut stappen dubbel
  // geteld; bij gelijkstand de kortste wandeling.
  const extra = (ride: AppBusRide) => (WALK_WEIGHT - 1) * (ride.walk ?? 0) * 60_000;
  const cost = (ride: AppBusRide) => (spec.side === 'first' ? extra(ride) - leaveFor(ride) : homeAfter(ride) + extra(ride));
  const better = (a: AppBusRide, b: AppBusRide) => cost(a) < cost(b) || (cost(a) === cost(b) && a.walk < b.walk);
  const recommended = fits.reduce<AppBusRide | null>((best, ride) => (!best || better(ride, best) ? ride : best), null);
  const own = choices[`${train.key}|${spec.side}`]?.ride;
  const mine = own ? all.find((ride) => ride.id === own && !ride.cancelled) ?? null : null;
  const options = all.filter((ride) => at(ride.departs) >= now - 60_000 || ride === recommended || ride === mine);
  if (spec.skip) return { spec, options, chosen: null, recommended, picked: false, skipped: spec.skip };
  return { spec, options, chosen: mine ?? recommended, recommended, picked: mine !== null && mine !== recommended, skipped: null };
}

export function planTrip(
  train: Train,
  first: { spec: BusLegSpec | null; rides: AppBusRide[] | null },
  last: { spec: BusLegSpec | null; rides: AppBusRide[] | null },
  prefs: BusPrefs,
  choices: Choices,
  now: number = Date.now(),
): TripPlan {
  const firstPlan = legPlan(first.spec, first.rides, train, prefs, choices, now);
  const lastPlan = legPlan(last.spec, last.rides, train, prefs, choices, now);
  // Zonder bus stap je, met je overstaptijd als marge aan het station.
  const walkFirst = firstPlan?.skipped && firstPlan.spec.walk !== null ? (firstPlan.spec.walk + prefs.transfer) * 60_000 : 0;
  const walkLast = lastPlan?.skipped && lastPlan.spec.walk !== null ? lastPlan.spec.walk * 60_000 : 0;
  const leaveAt = firstPlan?.chosen ? leaveFor(firstPlan.chosen) : trainDeparts(train) - walkFirst;
  const endAt = lastPlan?.chosen ? homeAfter(lastPlan.chosen) : trainArrives(train) + walkLast;
  return {
    train,
    first: firstPlan,
    last: lastPlan,
    leaveAt,
    endAt,
    reachable: !train.canceled && leaveAt >= now - 60_000,
  };
}

/* ---------- De trein die je neemt ---------- */

/**
 * "Ik neem deze": de rit staat dan vast bovenaan Voor jou, ook buiten je vensters
 * en ook nadat de trein vertrokken is, tot een kwartier na aankomst of tot je hem
 * losmaakt (december 2026). Zolang de trein nog in de lijst van de kaart staat,
 * komen de vertragingen en je buskeuze erin mee; daarna blijft wat het laatst gold.
 */
export type PinnedTrip = { plan: TripPlan; trip: Trip; title: string; until: number };

const PIN_AFTER = 15 * 60_000;
const pinStore = store<PinnedTrip | null>('naar-huis-vast', null, (raw) => JSON.parse(raw) as PinnedTrip | null);

export function pinTrip(plan: TripPlan, trip: Trip, title: string): void {
  pinStore.write({ plan, trip, title, until: plan.endAt + PIN_AFTER });
}

export function unpinTrip(): void {
  pinStore.write(null);
}

/** De rit die vaststaat, of `null` wanneer er geen is of ze voorbij is. */
export function usePinnedTrip(now: number): PinnedTrip | null {
  const pinned = pinStore.use();
  return pinned && pinned.until > now ? pinned : null;
}

/* ---------- De melding ---------- */

export type BusAlarm = {
  /** De trein (`Train.key`). */
  key: string;
  /** Wanneer je weg moet, en dus vijf minuten erna de melding. */
  leaveAt: number;
  body: string;
};

const ALARM_ID = 'naar-huis-seintje';
const alarmStore = store<BusAlarm | null>('naar-huis-seintje', null, (raw) => JSON.parse(raw) as BusAlarm | null);

/** De melding die nu klaarstaat; een melding van een rit die voorbij is, telt niet. */
export function useBusAlarm(): BusAlarm | null {
  const alarm = alarmStore.use();
  return alarm && alarm.leaveAt > Date.now() - 60_000 ? alarm : null;
}

const clock = (ms: number) => {
  const { minutes } = brusselsMoment(ms);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

/** Wanneer de melding van een rit komt. */
export const alarmAt = (plan: TripPlan) => plan.leaveAt - ALARM_LEAD * 60_000;

function alarmBody(plan: TripPlan): string {
  const bus = plan.first?.chosen;
  const train = clock(trainDeparts(plan.train));
  if (bus) {
    return t(
      `Bus ${bus.line} om ${clock(at(bus.departs))} aan ${bus.from}, voor de trein van ${train}.`,
      `Bus ${bus.line} at ${clock(at(bus.departs))} from ${bus.from}, for the ${train} train.`,
    );
  }
  if (plan.leaveAt < trainDeparts(plan.train) - 60_000) {
    return t(
      `Om ${clock(plan.leaveAt)} naar het station stappen, voor de trein van ${train}.`,
      `Walk to the station at ${clock(plan.leaveAt)}, for the ${train} train.`,
    );
  }
  return t(`De trein van ${train} vertrekt over ${ALARM_LEAD + 1} minuten.`, `The ${train} train leaves in ${ALARM_LEAD + 1} minutes.`);
}

async function schedule(plan: TripPlan): Promise<void> {
  const when = alarmAt(plan);
  if (when <= Date.now()) {
    await cancelLocalNotifications(ALARM_ID);
    return;
  }
  await scheduleLocalNotification(
    ALARM_ID,
    new Date(when),
    { title: t(`Om ${clock(plan.leaveAt)} vertrekken`, `Leave at ${clock(plan.leaveAt)}`), body: alarmBody(plan) },
    { path: '/?naar=voorjou' },
  );
}

/**
 * Zet de melding voor een rit, of haalt het weg (`null`). Geeft `false` wanneer
 * meldingen niet mogen.
 */
export async function setBusAlarm(plan: TripPlan | null): Promise<boolean> {
  if (!plan) {
    alarmStore.write(null);
    await cancelLocalNotifications(ALARM_ID);
    return true;
  }
  if (!(await allowLocalNotifications())) return false;
  alarmStore.write({ key: plan.train.key, leaveAt: plan.leaveAt, body: alarmBody(plan) });
  await schedule(plan);
  return true;
}

/**
 * Houdt de melding gelijk met de rit: een andere bus gekozen, of de bus rijdt
 * later. Mag elke minuut geroepen worden; enkel een verschil plant opnieuw.
 */
export async function syncBusAlarm(plans: TripPlan[]): Promise<void> {
  const alarm = alarmStore.read();
  if (!alarm) return;
  const plan = plans.find((item) => item.train.key === alarm.key);
  if (!plan) return;
  const body = alarmBody(plan);
  if (plan.leaveAt === alarm.leaveAt && body === alarm.body) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  alarmStore.write({ key: alarm.key, leaveAt: plan.leaveAt, body });
  await schedule(plan);
}
