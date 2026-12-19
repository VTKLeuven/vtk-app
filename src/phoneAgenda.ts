import * as Calendar from 'expo-calendar/legacy';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { getPref, setPref } from './storage';

/**
 * De agenda's van je toestel in de planning (december 2026, op vraag van twee
 * studenten: "zoals in Quiver"). Je kiest zelf welke agenda's meedoen, en hun
 * afspraken staan dan in de week naast je lessen.
 *
 * **Alles blijft op het toestel.** De afspraken worden gelezen wanneer de planning
 * ze toont en gaan nergens naartoe: niet naar vtk.be, niet naar Burgieclan, niet
 * naar je vrienden. Welke agenda's je koos, staat in de voorkeuren
 * (`planning-agendas`); zonder keuze wordt er niets gelezen, en de toestemming
 * wordt pas gevraagd wanneer je zelf op "Agenda's van je toestel" tikt.
 */

const KEY = 'planning-agendas';

export type PhoneCalendar = {
  id: string;
  title: string;
  /** Het account: iCloud, een Gmail-adres, "Op mijn iPhone". */
  source: string;
  /** De kleur die je zelf in je agenda-app koos. */
  color: string | null;
};

export type PhoneEvent = {
  key: string;
  id: string;
  calendar: string;
  color: string | null;
  title: string;
  location: string | null;
  notes: string | null;
  allDay: boolean;
  /** Wandkloktijd in Leuven, zoals de rest van de planning. */
  date: string;
  startMin: number;
  /** De laatste dag; bij een afspraak tot middernacht de dag ervoor. */
  endDate: string;
  endMin: number;
  start: string;
  end: string;
};

const NONE: PhoneEvent[] = [];

export type Access = 'granted' | 'ask' | 'denied';

export function chosenCalendars(): string[] {
  try {
    const value = JSON.parse(getPref(KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

const listeners = new Set<() => void>();

export function setChosenCalendars(ids: string[]): void {
  setPref(KEY, JSON.stringify(ids));
  for (const listener of listeners) listener();
}

export async function calendarAccess(): Promise<Access> {
  // In de browser (app.vtk.be) is er geen agenda van het toestel.
  if (Platform.OS === 'web') return 'denied';
  const permission = await Calendar.getCalendarPermissionsAsync().catch(() => null);
  if (permission?.status === 'granted') return 'granted';
  return permission?.canAskAgain === false ? 'denied' : 'ask';
}

export async function askCalendarAccess(): Promise<Access> {
  if (Platform.OS === 'web') return 'denied';
  const permission = await Calendar.requestCalendarPermissionsAsync().catch(() => null);
  if (permission?.status === 'granted') return 'granted';
  return permission?.canAskAgain === false ? 'denied' : 'ask';
}

export async function phoneCalendars(): Promise<PhoneCalendar[]> {
  const calendars = await Calendar.getCalendarsAsync(Calendar.EntityTypes.EVENT);
  return calendars
    .map((calendar) => ({
      id: calendar.id,
      title: calendar.title,
      source: calendar.source?.name || calendar.source?.type || '',
      color: calendar.color || null,
    }))
    .sort((a, b) => a.source.localeCompare(b.source) || a.title.localeCompare(b.title));
}

const leuven = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Brussels',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const pad = (n: number) => String(n).padStart(2, '0');

/** Een moment als dag en minuut in Leuven. */
function inLeuven(moment: Date): { date: string; minutes: number } {
  const parts = leuven.formatToParts(moment);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    minutes: Number(part('hour')) * 60 + Number(part('minute')),
  };
}

/**
 * De dag van een afspraak die de hele dag duurt. Android geeft die als middernacht
 * in UTC, iOS als middernacht op het toestel; omrekenen naar Leuven zou in het
 * eerste geval een dag te vroeg kunnen uitkomen.
 */
function allDayDate(moment: Date): string {
  if (Platform.OS === 'android') {
    return `${moment.getUTCFullYear()}-${pad(moment.getUTCMonth() + 1)}-${pad(moment.getUTCDate())}`;
  }
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
}

const clock = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** Van `from` tot en met `to` ("YYYY-MM-DD"), uit de gekozen agenda's. */
export async function phoneEvents(ids: string[], from: string, to: string): Promise<PhoneEvent[]> {
  if (ids.length === 0) return [];
  const calendars = new Map((await phoneCalendars()).map((calendar) => [calendar.id, calendar]));
  // Een agenda die intussen weg is (een account afgemeld), vragen we niet meer op.
  const known = ids.filter((id) => calendars.has(id));
  if (known.length === 0) return [];
  // Een dag marge aan elke kant: de grenzen zijn in Leuven, het toestel kan elders zijn.
  const start = new Date(`${from}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 1);
  const end = new Date(`${to}T23:59:59Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  const events = await Calendar.getEventsAsync(known, start, end);

  const out: PhoneEvent[] = [];
  for (const event of events) {
    if (event.status === Calendar.EventStatus.CANCELED) continue;
    const begin = new Date(event.startDate);
    const finish = new Date(event.endDate);
    if (Number.isNaN(begin.getTime()) || Number.isNaN(finish.getTime())) continue;
    const calendar = calendars.get(event.calendarId);
    const base = {
      // Een herhaalde afspraak heeft één id voor elke keer.
      key: `${event.id}@${begin.getTime()}`,
      id: event.id,
      calendar: calendar?.title ?? '',
      color: calendar?.color ?? null,
      title: event.title?.trim() || '',
      location: event.location?.trim() || null,
      notes: event.notes?.trim() || null,
    };
    if (event.allDay) {
      const date = allDayDate(begin);
      // Het einde is exclusief (Android) of 23:59:59 (iOS): een milliseconde terug valt
      // in beide gevallen op de laatste dag.
      const last = allDayDate(new Date(Math.max(begin.getTime(), finish.getTime() - 1)));
      out.push({ ...base, allDay: true, date, endDate: last < date ? date : last, startMin: 0, endMin: 1440, start: '', end: '' });
      continue;
    }
    const a = inLeuven(begin);
    let b = inLeuven(finish);
    // Tot middernacht is tot het einde van de dag ervoor, geen stukje van nul minuten.
    if (b.minutes === 0 && b.date > a.date) {
      const before = inLeuven(new Date(finish.getTime() - 60_000));
      b = { date: before.date, minutes: 1440 };
    }
    out.push({
      ...base,
      allDay: false,
      date: a.date,
      startMin: a.minutes,
      endDate: b.date < a.date ? a.date : b.date,
      endMin: b.date < a.date ? a.minutes : b.minutes,
      start: clock(a.minutes),
      end: clock(b.minutes % 1440),
    });
  }
  return out;
}

/**
 * De afspraken uit de gekozen agenda's voor de dagen van de planning. Leest opnieuw
 * wanneer de keuze verandert, wanneer de app terugkomt (je zette net iets in je
 * agenda) en met `reload` (terug op het scherm).
 */
export function usePhoneEvents(from: string | null, to: string | null): { events: PhoneEvent[]; reload: () => void } {
  const [ids, setIds] = useState(chosenCalendars);
  const [events, setEvents] = useState<PhoneEvent[]>([]);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  const latest = useRef(0);

  useEffect(() => {
    const listener = () => setIds(chosenCalendars());
    listeners.add(listener);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => {
      listeners.delete(listener);
      subscription.remove();
    };
  }, [reload]);

  useEffect(() => {
    const run = ++latest.current;
    if (!from || !to || ids.length === 0) return;
    void (async () => {
      // Nooit zelf om toestemming vragen: dat doet enkel het blad, op jouw tik.
      if ((await calendarAccess()) !== 'granted') {
        if (run === latest.current) setEvents([]);
        return;
      }
      const next = await phoneEvents(ids, from, to).catch(() => null);
      if (run === latest.current && next) setEvents(next);
    })();
  }, [from, to, ids, tick]);

  // Zonder keuze niets, ook niet wat er van een vorige keuze bleef staan.
  const active = from !== null && to !== null && ids.length > 0;
  return { events: active ? events : NONE, reload };
}
