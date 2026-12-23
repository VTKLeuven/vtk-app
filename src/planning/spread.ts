import type { AppPlanningTask, AppPlanningTaskInput } from '../api/contract';
import { addDays } from './grid';

/**
 * Leerstof over dagen verdelen (december 2026). Jij zegt hoeveel hoofdstukken het
 * zijn, van wanneer tot wanneer, en ziet eerst wat dat per dag geeft; pas daarna
 * komt het in je blokkalender. Er wordt dus nog altijd niets voor je gepland: dit
 * is de rekensom die je anders op papier maakt.
 */

/** Meer dan dit is geen plan meer, en elke dag is een aanvraag aan Burgieclan. */
export const SPREAD_MAX_DAYS = 60;

export type SpreadPart = { date: string; from: number; to: number } | { date: string; repeat: true };

/** De dagen van `from` tot en met `until` die niet overgeslagen worden. */
export function openDays(from: string, until: string, skip: ReadonlySet<string>): string[] {
  const days: string[] = [];
  for (let day = from; day <= until && days.length < SPREAD_MAX_DAYS; day = addDays(day, 1)) {
    if (!skip.has(day)) days.push(day);
  }
  return days;
}

/**
 * Verdeelt `count` stukken over `days`, en houdt de laatste `repeat` dagen vrij om te
 * herhalen. Meer stukken dan dagen: elke dag evenveel, met de langste dagen eerst.
 * Minder: ze staan zo gelijk mogelijk uit elkaar. Er blijft altijd minstens één dag
 * over om de leerstof zelf te doen.
 */
export function spread(count: number, days: string[], repeat: number): SpreadPart[] {
  if (count < 1 || days.length === 0) return [];
  const last = Math.min(repeat, days.length - 1);
  const study = days.slice(0, days.length - last);
  const parts: SpreadPart[] = [];
  if (count >= study.length) {
    let next = 1;
    study.forEach((date, index) => {
      const size = Math.floor(count / study.length) + (index < count % study.length ? 1 : 0);
      parts.push({ date, from: next, to: next + size - 1 });
      next += size;
    });
  } else {
    for (let i = 0; i < count; i++) parts.push({ date: study[Math.floor((i * study.length) / count)], from: i + 1, to: i + 1 });
  }
  for (const date of days.slice(days.length - last)) parts.push({ date, repeat: true });
  return parts;
}

/** Een bestaande taak als invoer, voor een andere dag. Zonder eigen titel blijft de naam van het vak staan. */
export function taskOn(task: AppPlanningTask, date: string): AppPlanningTaskInput {
  return { date, subject: task.subject, title: task.subject && task.title === task.subjectLabel ? '' : task.title };
}
