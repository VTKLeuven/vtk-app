import * as Notifications from 'expo-notifications';
import { useSyncExternalStore } from 'react';

import type { AppPlanning, AppPlanningItem, AppPlanningSession } from './api/contract';
import { cachedResource } from './api/useResource';
import { addDays, brusselsInstant } from './brussels';
import { LANG, t } from './i18n';
import { cancelLocalNotifications, isGranted, oneAtATime, scheduleLocalNotification } from './localNotifications';
import { lessonsOf } from './planning/grid';
import { nowInLeuven } from './planning/now';
import { getPref, setPref } from './storage';

/**
 * Meldingen uit je planning tijdens het semester, allemaal standaard uit (december 2026):
 *
 * - **Je eerste les morgen**: de avond ervoor om 20:00, met het uur, het lokaal en tot hoe
 *   laat je bezig bent.
 * - **Een deadline morgen**: ook om 20:00, met wat je zelf invulde. Staan ze allebei aan,
 *   dan is het één melding.
 * - **Vlak voor een les**: een kwartier ervoor, niet als je dan nog in een andere les zit.
 *
 * Lokale meldingen, zoals die van de blokkalender (`blokReminders.ts`) en opnieuw gepland op
 * dezelfde momenten: telkens de planning binnenkomt of wijzigt. Verplaatst KU Leuven een les
 * terwijl de app dicht is, dan weet het toestel dat niet; vandaar maar enkele dagen vooruit.
 */

export type LessonReminderSettings = { first: boolean; deadline: boolean; before: boolean };

const KEYS: Record<keyof LessonReminderSettings, string> = {
  first: 'les-melding-morgen',
  deadline: 'les-melding-deadline',
  before: 'les-melding-kwartier',
};
/** Of er meldingen klaarstaan die nog weg moeten als je ze uitzet. */
const PLANNED_KEY = 'les-melding-gepland';
const ID_PREFIX = 'lessenrooster-';
export const EVENING_AT = 20 * 60;
const BEFORE_MINUTES = 15;
/** iOS houdt hoogstens 64 meldingen bij; de bib, de Alma en de blokkalender willen er ook. */
const MAX_EVENINGS = 6;
/** Deadlines tellen apart en kijken niet maar enkele dagen vooruit: anders namen je lessen hun plaats in. */
const MAX_DEADLINES = 8;
const MAX_LESSONS = 10;

const listeners = new Set<() => void>();
const read = (): LessonReminderSettings => ({
  first: getPref(KEYS.first) === '1',
  deadline: getPref(KEYS.deadline) === '1',
  before: getPref(KEYS.before) === '1',
});
let snapshot = read();

export function useLessonReminders(): LessonReminderSettings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
  );
}

export function updateLessonReminders(change: Partial<LessonReminderSettings>): void {
  for (const key of Object.keys(change) as (keyof LessonReminderSettings)[]) setPref(KEYS[key], change[key] ? '1' : '0');
  snapshot = read();
  listeners.forEach((listener) => listener());
  syncLessonReminders();
}

let lastPlanning: AppPlanning | null = null;
const queue = oneAtATime(schedule);

/** Plant de meldingen opnieuw. Mag bij elke wijziging van de planning geroepen worden. */
export function syncLessonReminders(planning?: AppPlanning): void {
  if (planning) lastPlanning = planning;
  queue.run();
}

/** Bij het uitloggen: de lessen van wie weg is, horen niet meer op dit toestel. */
export async function clearLessonReminders(): Promise<void> {
  lastPlanning = null;
  try {
    await queue.settled();
    await cancelLocalNotifications(ID_PREFIX);
  } catch {
    // Uitloggen mag hier nooit op vastlopen.
  }
}

export type LessonMessage = { id: string; at: Date; title: string; body: string; path: string };

/** Een tik opent de planning in de week, met meteen die les of die deadline open. */
const pathFor = (id: string, open: { les?: string; deadline?: string } = {}) =>
  `/kalender?tab=planning&week=1&n=melding-${id}&les=${encodeURIComponent(open.les ?? '')}&deadline=${encodeURIComponent(open.deadline ?? '')}`;

/** Eén deadline of verplichte sessie: "Laboverslag indienen (Thermodynamica), om 23:59". */
function itemLine(item: AppPlanningItem): string {
  const subject = item.subjectLabel && item.subjectLabel !== item.title ? ` (${item.subjectLabel})` : '';
  return `${item.title}${subject}${item.time ? t(`, om ${item.time}`, `, at ${item.time}`) : ''}`;
}

function eveningMessage(date: string, at: Date, lessons: AppPlanningSession[], items: AppPlanningItem[]): LessonMessage {
  const id = `avond-${date}`;
  const deadlines = items.filter((item) => item.kind === 'deadline');
  const mandatory = items.filter((item) => item.kind === 'mandatory');
  const lines: string[] = [];
  let title: string;
  const first = lessons[0];
  if (first) {
    title = t(`Morgen om ${first.start}: ${first.course}`, `Tomorrow at ${first.start}: ${first.course}`);
    if (first.location) lines.push(`${first.location}.`);
    // Twee reeksen op hetzelfde uur tellen als één: je zit er maar in één.
    const more = new Set(lessons.map((session) => session.startMin)).size - 1;
    // De les die het laatst stopt, en niet de laatste die begint.
    const last = lessons.reduce((a, b) => (b.endMin > a.endMin ? b : a));
    const until = last.end ?? last.start;
    if (more > 0) {
      lines.push(
        more === 1
          ? t(`Daarna nog 1 les, tot ${until}.`, `Then 1 more class, until ${until}.`)
          : t(`Daarna nog ${more} lessen, tot ${until}.`, `Then ${more} more classes, until ${until}.`),
      );
    } else if (last.end) lines.push(t(`Je enige les, tot ${until}.`, `Your only class, until ${until}.`));
  } else if (items.length === 1) {
    title = deadlines.length === 1 ? t('Morgen een deadline', 'A deadline tomorrow') : t('Morgen een verplichte sessie', 'A mandatory session tomorrow');
  } else if (mandatory.length === 0) {
    title = t(`Morgen ${items.length} deadlines`, `${items.length} deadlines tomorrow`);
  } else {
    title = t(`Morgen ${items.length} dingen om niet te vergeten`, `${items.length} things not to forget tomorrow`);
  }
  // Staat het soort al in de titel, dan niet nog eens in elke zin.
  const named = first !== undefined || (deadlines.length > 0 && mandatory.length > 0);
  for (const item of deadlines) lines.push(`${named ? 'Deadline: ' : ''}${itemLine(item)}.`);
  for (const item of mandatory) lines.push(`${named ? t('Verplicht: ', 'Mandatory: ') : ''}${itemLine(item)}.`);
  return { id, at, title, body: lines.join(' '), path: pathFor(id, first ? { les: first.uid } : items.length === 1 ? { deadline: items[0].id } : {}) };
}

/** Alles wat er vanaf `now` klaar moet staan. Puur: geen meldingen, geen klok. */
export function lessonMessages(planning: AppPlanning, settings: LessonReminderSettings, today: string, now: number): LessonMessage[] {
  const out: LessonMessage[] = [];
  const lessons = planning.subscribed
    ? lessonsOf(planning)
        .filter((session) => session.date >= today && session.endMin > session.startMin)
        .sort((a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin || a.endMin - b.endMin)
    : [];

  if (settings.first || settings.deadline) {
    const eveningOf = (date: string) => brusselsInstant(addDays(date, -1), EVENING_AT);
    const coming = (all: string[], max: number) =>
      [...new Set(all)].filter((date) => date > today && eveningOf(date).getTime() > now).sort().slice(0, max);
    const dates = new Set([
      ...(settings.first ? coming(lessons.map((session) => session.date), MAX_EVENINGS) : []),
      ...(settings.deadline ? coming(planning.items.filter((item) => !item.done).map((item) => item.date), MAX_DEADLINES) : []),
    ]);
    for (const date of [...dates].sort()) {
      const at = eveningOf(date);
      const ofDay = settings.first ? lessons.filter((session) => session.date === date) : [];
      const items = settings.deadline
        ? planning.items.filter((item) => item.date === date && !item.done).sort((a, b) => (a.time ?? '24:00').localeCompare(b.time ?? '24:00'))
        : [];
      out.push(eveningMessage(date, at, ofDay, items));
    }
  }

  if (settings.before) {
    let planned = 0;
    for (const [index, session] of lessons.entries()) {
      if (planned >= MAX_LESSONS) break;
      const remindMin = session.startMin - BEFORE_MINUTES;
      const at = brusselsInstant(session.date, remindMin);
      if (at.getTime() <= now) continue;
      const others = lessons.filter((other, i) => i !== index && other.date === session.date);
      // Nog in een les: dan gaat je telefoon niet af.
      if (others.some((other) => other.startMin <= remindMin && other.endMin > remindMin)) continue;
      const together = lessons.filter((other) => other.date === session.date && other.startMin === session.startMin);
      // Twee lessen op hetzelfde uur: één melding, bij de eerste van de twee.
      if (together[0] !== session) continue;
      const id = `les-${session.date}-${session.startMin}`;
      const names = [...new Set(together.map((other) => other.course))].join(', ');
      out.push({
        id,
        at,
        title: t(`Om ${session.start}: ${names}`, `At ${session.start}: ${names}`),
        body:
          together.map((other) => other.location).filter((place, i, all) => place && all.indexOf(place) === i).join(', ') ||
          t('Je les begint over een kwartier.', 'Your class starts in fifteen minutes.'),
        path: pathFor(id, { les: session.uid }),
      });
      planned += 1;
    }
  }
  return out;
}

async function schedule(): Promise<void> {
  try {
    if (!snapshot.first && !snapshot.deadline && !snapshot.before) {
      // Enkel opruimen als er iets gepland stond: wie dit niet gebruikt, betaalt er niets voor.
      if (getPref(PLANNED_KEY) !== '1') return;
      await cancelLocalNotifications(ID_PREFIX);
      setPref(PLANNED_KEY, '0');
      return;
    }
    const planning = lastPlanning ?? cachedResource<AppPlanning>('planning', LANG);
    // Nog niets gekend: laat staan wat er stond.
    if (!planning?.available) return;
    await cancelLocalNotifications(ID_PREFIX);
    setPref(PLANNED_KEY, '1');
    if (!isGranted(await Notifications.getPermissionsAsync())) return;
    for (const message of lessonMessages(planning, snapshot, nowInLeuven().date, Date.now())) {
      await scheduleLocalNotification(`${ID_PREFIX}${message.id}`, message.at, { title: message.title, body: message.body }, { path: message.path });
    }
  } catch (error) {
    // Plannen mag het scherm nooit meenemen; de volgende keer probeert het opnieuw.
    console.warn('Meldingen van je lessen plannen mislukte', error);
  }
}
