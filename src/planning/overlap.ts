import type { AppPlanning, AppPlanningSession } from '../api/contract';
import { brusselsInstant } from '../brussels';
import { LANG } from '../i18n';
import { readCache } from '../storage';
import { lessonsOf } from './grid';

/**
 * Je lessen uit de planning in de leescache (dezelfde sleutel als `usePlanning`), zonder wat je
 * verborg. Er wordt niets opgehaald; zonder planning op het toestel is de lijst leeg.
 */
export function cachedLessons(): AppPlanningSession[] {
  const planning = readCache<AppPlanning>(`planning:${LANG}`)?.value;
  return planning?.available && planning.subscribed ? lessonsOf(planning) : [];
}

/** De eerste les die (deels) tussen `start` en `end` valt. Aansluitend telt niet als samenvallen. */
export function lessonDuring(lessons: AppPlanningSession[], start: string, end: string): AppPlanningSession | null {
  const from = Date.parse(start);
  const to = Date.parse(end);
  let first: { lesson: AppPlanningSession; at: number } | null = null;
  for (const lesson of lessons) {
    const at = brusselsInstant(lesson.date, lesson.startMin).getTime();
    if (at >= to || brusselsInstant(lesson.date, lesson.endMin).getTime() <= from) continue;
    if (!first || at < first.at) first = { lesson, at };
  }
  return first?.lesson ?? null;
}
