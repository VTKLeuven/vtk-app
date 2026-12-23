import * as Notifications from 'expo-notifications';
import { useSyncExternalStore } from 'react';

import { shortTime } from './exams';
import type { AppPlanning, AppPlanningBlock } from './api/contract';
import { cachedResource } from './api/useResource';
import { addDays, brusselsInstant } from './brussels';
import { LANG, t } from './i18n';
import { cancelLocalNotifications, isGranted, oneAtATime, scheduleLocalNotification } from './localNotifications';
import { dayDistance, EXAM_NEAR } from './planning/blok';
import { examNoteOf } from './planning/examNotes';
import { daysBetween } from './planning/grid';
import { nowInLeuven } from './planning/now';
import { getPref, setPref } from './storage';

/**
 * Twee meldingen uit je blokkalender, allebei standaard uit (december 2026):
 *
 * - **Morgen examen**: de avond ervoor om 20:00, met het vak en het uur.
 * - **Je dag**: 's ochtends (8:30, of het uur dat je koos) wat je die dag wil doen. Staat er niets,
 *   dan komt er niets, tenzij je "Ook zonder planning" aanzette: dan elke dag in de weken voor een
 *   examen, behalve op je vrije dagen, op een examendag en als je die dag al aan het studeren ging.
 *
 * Lokale meldingen, zoals die van de bib (`libraryReminders.ts`): Burgieclan en de site
 * hoeven er niets van te weten. Ze worden opnieuw gepland telkens de planning binnenkomt
 * of wijzigt (`usePlanning`, Home), dus een verplaatst examen verhuist mee.
 */

export type BlokReminderSettings = {
  exam: boolean;
  day: boolean;
  /** Het uur van de ochtendmelding, in minuten na middernacht. */
  dayAt: number;
  /** Ook op een dag waarvoor er niets gepland staat. */
  always: boolean;
};

const EXAM_KEY = 'blok-melding-examen';
const DAY_KEY = 'blok-melding-dag';
/** Of er meldingen klaarstaan die nog weg moeten als je ze uitzet. */
const PLANNED_KEY = 'blok-melding-gepland';
const ID_PREFIX = 'blokkalender-';
const EXAM_AT = 20 * 60;
const DAY_AT = 8 * 60 + 30;
const DAY_AT_KEY = 'blok-melding-dag-uur';
const ALWAYS_KEY = 'blok-melding-elke-dag';
/** De laatste dag waarop dit toestel een sessie zag lopen. */
const STUDIED_KEY = 'blok-melding-begonnen';
export const DAY_AT_MIN = 6 * 60;
export const DAY_AT_MAX = 14 * 60;
/** iOS houdt hoogstens 64 meldingen bij, en de bib en de Alma willen er ook. */
const MAX_EXAMS = 12;
const MAX_DAYS = 10;
/** Zoveel taken noemt de ochtendmelding; de rest is "en nog 2". */
const MAX_NAMED = 3;

const listeners = new Set<() => void>();
const read = (): BlokReminderSettings => {
  const at = Number(getPref(DAY_AT_KEY) ?? NaN);
  return {
    exam: getPref(EXAM_KEY) === '1',
    day: getPref(DAY_KEY) === '1',
    dayAt: at >= DAY_AT_MIN && at <= DAY_AT_MAX ? at : DAY_AT,
    always: getPref(ALWAYS_KEY) === '1',
  };
};
let snapshot = read();

export function useBlokReminders(): BlokReminderSettings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
  );
}

export function updateBlokReminders(change: Partial<BlokReminderSettings>): void {
  if (change.exam !== undefined) setPref(EXAM_KEY, change.exam ? '1' : '0');
  if (change.day !== undefined) setPref(DAY_KEY, change.day ? '1' : '0');
  if (change.dayAt !== undefined) setPref(DAY_AT_KEY, String(change.dayAt));
  if (change.always !== undefined) setPref(ALWAYS_KEY, change.always ? '1' : '0');
  snapshot = read();
  listeners.forEach((listener) => listener());
  syncBlokReminders();
}

let lastBlock: AppPlanningBlock | null = null;
const queue = oneAtATime(schedule);

/** Plant de meldingen opnieuw. Mag bij elke wijziging geroepen worden (`oneAtATime`). */
export function syncBlokReminders(block?: AppPlanningBlock): void {
  if (block) lastBlock = block;
  queue.run();
}

/** Er loopt een sessie: vandaag hoeft niemand je nog te vragen of je begint. */
export function noteStudying(): void {
  const today = nowInLeuven().date;
  if (!snapshot.day || !snapshot.always || getPref(STUDIED_KEY) === today) return;
  setPref(STUDIED_KEY, today);
  syncBlokReminders();
}

/** Bij het uitloggen: de examens van wie weg is, horen niet meer op dit toestel. */
export async function clearBlokReminders(): Promise<void> {
  lastBlock = null;
  try {
    // Een ronde die nog bezig is, zou anders na het wissen verder plannen.
    await queue.settled();
    await cancelLocalNotifications(ID_PREFIX);
  } catch {
    // Uitloggen mag hier nooit op vastlopen.
  }
}

/** Een tik opent de blokkalender; het volgnummer maakt van elke melding een nieuwe opdracht (`PlanningView`). */
const pathFor = (kind: 'examen' | 'dag', date: string) => `/kalender?tab=planning&blok=1&n=melding-${kind}-${date}`;

type DayMessage = { date: string; at: Date; title: string; body: string; path: string };

/** De ochtendmeldingen vanaf `now`. Puur: geen meldingen, geen klok. */
export function dayMessages(
  block: AppPlanningBlock,
  settings: Pick<BlokReminderSettings, 'dayAt' | 'always'>,
  today: string,
  now: number,
  studied: string | null,
): DayMessage[] {
  const out: DayMessage[] = [];
  for (let offset = 0; offset < MAX_DAYS; offset++) {
    const date = addDays(today, offset);
    const at = brusselsInstant(date, settings.dayAt);
    if (at.getTime() <= now) continue;
    const tasks = block.tasks.filter((task) => task.date === date && !task.done);
    if (tasks.length > 0) {
      const named = tasks
        .slice(0, MAX_NAMED)
        .map((task) => (task.subjectLabel && task.title !== task.subjectLabel ? `${task.subjectLabel}: ${task.title}` : task.title));
      const more = tasks.length - named.length;
      out.push({
        date,
        at,
        title: tasks.length === 1 ? t('1 ding op je planning vandaag', '1 thing on your plan today') : t(`${tasks.length} dingen op je planning vandaag`, `${tasks.length} things on your plan today`),
        body: `${named.join(', ')}${more > 0 ? t(` en nog ${more}`, ` and ${more} more`) : ''}`,
        path: pathFor('dag', date),
      });
      continue;
    }
    if (!settings.always || date === studied || block.freeDays.includes(date) || block.exams.some((exam) => exam.date === date)) continue;
    const next = block.exams.filter((exam) => exam.date > date).sort((a, b) => a.date.localeCompare(b.date))[0];
    if (!next || daysBetween(date, next.date) > EXAM_NEAR) continue;
    // De afstand geldt op de dag van de melding zelf, niet op de dag dat ze klaargezet werd.
    out.push({
      date,
      at,
      title: t('Tijd om te beginnen', 'Time to start'),
      body: t(`Examen ${next.subjectLabel} ${dayDistance(next.date, date)}. Begin met een eerste sessie.`, `Exam ${next.subjectLabel} ${dayDistance(next.date, date)}. Start with a first session.`),
      path: `/studies?tab=blokken&n=melding-${date}`,
    });
  }
  return out;
}

async function schedule(): Promise<void> {
  try {
    if (!snapshot.exam && !snapshot.day) {
      // Enkel opruimen als er iets gepland stond: wie dit niet gebruikt, betaalt er niets voor.
      if (getPref(PLANNED_KEY) !== '1') return;
      await cancelLocalNotifications(ID_PREFIX);
      setPref(PLANNED_KEY, '0');
      return;
    }
    await cancelLocalNotifications(ID_PREFIX);
    setPref(PLANNED_KEY, '1');
    if (!isGranted(await Notifications.getPermissionsAsync())) return;
    const block = lastBlock ?? cachedResource<AppPlanning>('planning', LANG)?.block;
    if (!block) return;
    const now = Date.now();
    const today = nowInLeuven().date;

    if (snapshot.exam) {
      const evenings = [...new Set(block.exams.filter((exam) => exam.date > today).map((exam) => exam.date))].sort().slice(0, MAX_EXAMS);
      for (const date of evenings) {
        const at = brusselsInstant(addDays(date, -1), EXAM_AT);
        if (at.getTime() <= now) continue;
        const exams = block.exams.filter((exam) => exam.date === date).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
        await scheduleLocalNotification(
          `${ID_PREFIX}examen-${date}`,
          at,
          {
            title: t(`Morgen examen ${exams[0].subjectLabel}`, `Exam ${exams[0].subjectLabel} tomorrow`),
            body: [
              ...exams.map((exam) =>
                exam.time ? t(`${exam.subjectLabel} om ${shortTime(exam.time)}.`, `${exam.subjectLabel} at ${shortTime(exam.time)}.`) : `${exam.subjectLabel}.`,
              ),
              // Wat je er zelf bij schreef: het lokaal en wat je meeneemt.
              ...exams.flatMap((exam) => {
                const own = examNoteOf(exam, block.exams);
                return own ? [own.room, own.note].filter(Boolean).map((line) => (/[.!?]$/.test(line) ? line : `${line}.`)) : [];
              }),
              t('Leg je studentenkaart klaar, en succes.', 'Get your student card ready, and good luck.'),
            ].join(' '),
          },
          { path: pathFor('examen', date) },
        );
      }
    }

    if (snapshot.day) {
      for (const message of dayMessages(block, snapshot, today, now, getPref(STUDIED_KEY))) {
        await scheduleLocalNotification(`${ID_PREFIX}dag-${message.date}`, message.at, { title: message.title, body: message.body }, { path: message.path });
      }
    }
  } catch (error) {
    // Plannen mag het scherm nooit meenemen; de volgende keer probeert het opnieuw.
    console.warn('Meldingen van de blokkalender plannen mislukte', error);
  }
}
