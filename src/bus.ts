import * as Notifications from 'expo-notifications';
import { useEffect, useState, useSyncExternalStore } from 'react';

import type { AppBusRide } from './api/contract';
import { fetchBusRides } from './api/endpoints';
import { t } from './i18n';
import { allowLocalNotifications, cancelLocalNotifications, scheduleLocalNotification } from './localNotifications';
import { getPref, setPref } from './storage';
import { brusselsMoment, fetchStations, LEUVEN, type Station, type Train, type Trip } from './trains';

/**
 * De bus naar en van het station bij Naar huis (december 2026, voorstel B en C uit
 * https://claude.ai/artifact/RiqScNhdzRXnvRvCNFG3eg): bij elke trein de bus die erop
 * aansluit, in Leuven en thuis, deur tot deur.
 *
 * - **Je haltes** staan op het toestel: van waar je op vrijdag vertrekt (meestal
 *   campus), waar je op zondag naartoe gaat (je kot), en per station thuis een halte
 *   of geen bus.
 * - **De aanbevolen bus** is de laatste die nog met je overstaptijd (standaard 4 min,
 *   instelbaar) aan het station is, en thuis de eerste die met die marge vertrekt.
 *   Tik je op een bus, dan zie je ook de krappere; wat je kiest, blijft bewaard tot
 *   die trein voorbij is.
 * - **Het seintje** is een lokale melding vijf minuten voor je weg moet. Kies je een
 *   andere bus of schuift de bus op, dan schuift het mee.
 *
 * De bussen komen van De Lijn, via vtk.be (`/api/app/v1/bus/ritten`): de sleutel van
 * De Lijn hoort niet in de app. De treinen blijven van iRail, zoals in `trains.ts`.
 */

export type BusStop = { name: string; keys: string[] };

export type BusPrefs = {
  /** De bus bij de treinkaart. Zonder halte verandert er niets aan de kaart. */
  on: boolean;
  /** Naar huis: van deze halte (in Leuven) naar het station. */
  leave: BusStop | null;
  /** Terug: van het station naar deze halte (in Leuven). */
  arrive: BusStop | null;
  /** Per station (id van iRail) de halte thuis; `null` is geen bus aan die kant. */
  home: Record<string, BusStop | null>;
  /** Minuten die je minstens wil tussen bus en trein. */
  transfer: number;
  /** Minuten van waar je bent tot aan de eerste halte. */
  walk: number;
};

export const DEFAULT_BUS: BusPrefs = { on: true, leave: null, arrive: null, home: {}, transfer: 4, walk: 5 };
export const TRANSFER_MIN = 0;
export const TRANSFER_MAX = 20;
export const WALK_MAX = 30;
/** Zoveel minuten voor je weg moet, komt het seintje. */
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

const prefsStore = store<BusPrefs>('naar-huis-bus', DEFAULT_BUS, (raw) => ({ ...DEFAULT_BUS, ...(JSON.parse(raw) as Partial<BusPrefs>) }));

export const useBusPrefs = prefsStore.use;

export function updateBusPrefs(change: Partial<BusPrefs>): void {
  prefsStore.write({ ...prefsStore.read(), ...change });
}

/** De halte thuis voor een station, of `null`. */
export function homeStopFor(prefs: BusPrefs, station: Station | null): BusStop | null {
  return station ? (prefs.home[station.id] ?? null) : null;
}

export function setHomeStop(station: Station, stop: BusStop | null): void {
  const prefs = prefsStore.read();
  updateBusPrefs({ home: { ...prefs.home, [station.id]: stop } });
}

/** Je keuze per trein en per kant: `${train.key}|first` naar de id van een rit. */
type Choices = Record<string, { ride: string; at: number }>;
const choiceStore = store<Choices>('naar-huis-bus-keuze', {}, (raw) => JSON.parse(raw) as Choices);

export const useBusChoices = choiceStore.use;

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
  /** De halte van de gebruiker, voor de kop: "Heverlee Kantineplein". */
  stop: BusStop;
  /** Het station aan de andere kant. */
  station: Station;
};

const stationParam = (station: Station) =>
  station.lat !== undefined && station.lon !== undefined ? `station:${station.lat.toFixed(5)},${station.lon.toFixed(5)}` : null;

/**
 * De bus voor en na de trein van een rit. Naar huis: je halte in Leuven naar het
 * station, en thuis van het station naar je halte daar. Terug omgekeerd.
 */
export function busLegs(trip: Trip, prefs: BusPrefs, home: Station): { first: BusLegSpec | null; last: BusLegSpec | null } {
  if (!prefs.on) return { first: null, last: null };
  const homeStop = homeStopFor(prefs, trip.home);
  const leuven = stationParam(LEUVEN);
  const there = stationParam(home);
  const leg = (side: Side, stop: BusStop | null, station: Station, param: string | null, toStation: boolean): BusLegSpec | null => {
    if (!stop || !param) return null;
    const keys = stop.keys.join(',');
    return { side, stop, station, van: toStation ? keys : param, naar: toStation ? param : keys };
  };
  return trip.direction === 'out'
    ? { first: leg('first', prefs.leave, LEUVEN, leuven, true), last: leg('last', homeStop, home, there, false) }
    : { first: leg('first', homeStop, home, there, true), last: leg('last', prefs.arrive, LEUVEN, leuven, false) };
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
export function useBusRides(spec: BusLegSpec | null, tick: number): BusRides {
  const key = spec ? `${spec.van}>${spec.naar}` : '';
  const [state, setState] = useState<BusRides & { key: string }>({ key: '', rides: null, failed: false, unavailable: false });
  const van = spec?.van;
  const naar = spec?.naar;
  useEffect(() => {
    if (!van || !naar) return;
    let live = true;
    const at = `${van}>${naar}`;
    fetchBusRides(van, naar).then(
      (body) => live && setState({ key: at, rides: body.rides, failed: false, unavailable: body.unavailable }),
      () => live && setState((s) => ({ ...s, key: at, failed: true })),
    );
    return () => {
      live = false;
    };
    // `tick` vraagt elke minuut opnieuw.
  }, [van, naar, tick]);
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
};

export type TripPlan = {
  train: Train;
  first: LegPlan | null;
  last: LegPlan | null;
  /** Wanneer je weg moet: de eerste bus min het stappen, of anders de trein. */
  leaveAt: number;
  /** Wanneer je aankomt: na de laatste bus, of anders met de trein. */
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
  const recommended = spec.side === 'first' ? (fits[fits.length - 1] ?? null) : (fits[0] ?? null);
  const own = choices[`${train.key}|${spec.side}`]?.ride;
  const mine = own ? all.find((ride) => ride.id === own && !ride.cancelled) ?? null : null;
  const options = all.filter((ride) => at(ride.departs) >= now - 60_000 || ride === recommended || ride === mine);
  return { spec, options, chosen: mine ?? recommended, recommended, picked: mine !== null && mine !== recommended };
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
  const leaveAt = firstPlan?.chosen ? at(firstPlan.chosen.departs) - prefs.walk * 60_000 : trainDeparts(train);
  const endAt = lastPlan?.chosen ? at(lastPlan.chosen.arrives) : trainArrives(train);
  return {
    train,
    first: firstPlan,
    last: lastPlan,
    leaveAt,
    endAt,
    reachable: !train.canceled && leaveAt >= now - 60_000,
  };
}

/* ---------- Het seintje ---------- */

export type BusAlarm = {
  /** De trein (`Train.key`). */
  key: string;
  /** Wanneer je weg moet, en dus vijf minuten erna de melding. */
  leaveAt: number;
  body: string;
};

const ALARM_ID = 'naar-huis-seintje';
const alarmStore = store<BusAlarm | null>('naar-huis-seintje', null, (raw) => JSON.parse(raw) as BusAlarm | null);

/** Het seintje dat nu klaarstaat; een seintje van een rit die voorbij is, telt niet. */
export function useBusAlarm(): BusAlarm | null {
  const alarm = alarmStore.use();
  return alarm && alarm.leaveAt > Date.now() - 60_000 ? alarm : null;
}

const clock = (ms: number) => {
  const { minutes } = brusselsMoment(ms);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
};

/** Wanneer het seintje van een rit komt. */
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
    { path: '/' },
  );
}

/**
 * Zet het seintje voor een rit, of haalt het weg (`null`). Geeft `false` wanneer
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
 * Houdt het seintje gelijk met de rit: een andere bus gekozen, of de bus rijdt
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
