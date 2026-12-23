import * as Notifications from 'expo-notifications';
import { useSyncExternalStore } from 'react';

import { shortTime } from './exams';
import type { AppPlanning, AppPlanningBlock } from './api/contract';
import { cachedResource } from './api/useResource';
import { addDays, brusselsInstant } from './brussels';
import { LANG, t } from './i18n';
import { cancelLocalNotifications, isGranted, scheduleLocalNotification } from './localNotifications';
import { examNoteOf } from './planning/examNotes';
import { nowInLeuven } from './planning/now';
import { getPref, setPref } from './storage';

/**
 * Twee meldingen uit je blokkalender, allebei standaard uit (december 2026):
 *
 * - **Morgen examen**: de avond ervoor om 20:00, met het vak en het uur.
 * - **Je dag**: 's ochtends om 8:30 wat je die dag wil doen, enkel als er iets staat.
 *
 * Lokale meldingen, zoals die van de bib (`libraryReminders.ts`): Burgieclan en de site
 * hoeven er niets van te weten. Ze worden opnieuw gepland telkens de planning binnenkomt
 * of wijzigt (`usePlanning`, Home), dus een verplaatst examen verhuist mee.
 */

export type BlokReminderSettings = { exam: boolean; day: boolean };

const EXAM_KEY = 'blok-melding-examen';
const DAY_KEY = 'blok-melding-dag';
/** Of er meldingen klaarstaan die nog weg moeten als je ze uitzet. */
const PLANNED_KEY = 'blok-melding-gepland';
const ID_PREFIX = 'blokkalender-';
const EXAM_AT = 20 * 60;
const DAY_AT = 8 * 60 + 30;
/** iOS houdt hoogstens 64 meldingen bij, en de bib en de Alma willen er ook. */
const MAX_EXAMS = 12;
const MAX_DAYS = 10;
/** Zoveel taken noemt de ochtendmelding; de rest is "en nog 2". */
const MAX_NAMED = 3;

const listeners = new Set<() => void>();
const read = (): BlokReminderSettings => ({ exam: getPref(EXAM_KEY) === '1', day: getPref(DAY_KEY) === '1' });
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
  snapshot = read();
  listeners.forEach((listener) => listener());
  syncBlokReminders();
}

let lastBlock: AppPlanningBlock | null = null;
let running: Promise<void> | null = null;
let again = false;

/**
 * Plant de meldingen opnieuw. Mag bij elke wijziging geroepen worden: er loopt er nooit
 * meer dan één, en wat er ondertussen bijkwam, gaat in één keer mee. Anders kon een
 * trage oude ronde een examen terugzetten dat je net verplaatste.
 */
export function syncBlokReminders(block?: AppPlanningBlock): void {
  if (block) lastBlock = block;
  if (running) {
    again = true;
    return;
  }
  running = (async () => {
    do {
      again = false;
      await schedule();
    } while (again);
    running = null;
  })();
}

/** Bij het uitloggen: de examens van wie weg is, horen niet meer op dit toestel. */
export async function clearBlokReminders(): Promise<void> {
  lastBlock = null;
  try {
    // Een ronde die nog bezig is, zou anders na het wissen verder plannen.
    await running;
    await cancelLocalNotifications(ID_PREFIX);
  } catch {
    // Uitloggen mag hier nooit op vastlopen.
  }
}

/** Een tik opent de blokkalender; het volgnummer maakt van elke melding een nieuwe opdracht (`PlanningView`). */
const pathFor = (kind: 'examen' | 'dag', date: string) => `/kalender?tab=planning&blok=1&n=melding-${kind}-${date}`;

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
      for (let offset = 0; offset < MAX_DAYS; offset++) {
        const date = addDays(today, offset);
        const at = brusselsInstant(date, DAY_AT);
        const tasks = block.tasks.filter((task) => task.date === date && !task.done);
        if (tasks.length === 0 || at.getTime() <= now) continue;
        const named = tasks
          .slice(0, MAX_NAMED)
          .map((task) => (task.subjectLabel && task.title !== task.subjectLabel ? `${task.subjectLabel}: ${task.title}` : task.title));
        const more = tasks.length - named.length;
        await scheduleLocalNotification(
          `${ID_PREFIX}dag-${date}`,
          at,
          {
            title: tasks.length === 1 ? t('1 ding op je planning vandaag', '1 thing on your plan today') : t(`${tasks.length} dingen op je planning vandaag`, `${tasks.length} things on your plan today`),
            body: `${named.join(', ')}${more > 0 ? t(` en nog ${more}`, ` and ${more} more`) : ''}`,
          },
          { path: pathFor('dag', date) },
        );
      }
    }
  } catch (error) {
    // Plannen mag het scherm nooit meenemen; de volgende keer probeert het opnieuw.
    console.warn('Meldingen van de blokkalender plannen mislukte', error);
  }
}
