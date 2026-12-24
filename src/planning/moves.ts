import type { AppPlanningTask, AppPlanningTaskInput } from '../api/contract';
import type { BlokView } from './blok';
import { addDays } from './grid';

/** De dagen van `from` tot en met `until` die niet overgeslagen worden. */
export function openDays(from: string, until: string, skip: ReadonlySet<string>): string[] {
  const days: string[] = [];
  for (let day = from; day <= until; day = addDays(day, 1)) {
    if (!skip.has(day)) days.push(day);
  }
  return days;
}

/** Wat er net in één tik verhuisde (inhalen, opschuiven), om dat terug te draaien. */
export type BlokStep = { kind: 'caughtUp' | 'moved'; moves: { id: string; from: string; to: string }[] };

/** Wat er van die stap nog staat zoals hij het zette; wat je intussen verzette of weggooide, blijft van jou. */
export function stepTasks(step: BlokStep, tasks: AppPlanningTask[]): { task: AppPlanningTask; from: string }[] {
  return step.moves.flatMap((move) => {
    const task = tasks.find((item) => item.id === move.id && item.date === move.to);
    return task ? [{ task, from: move.from }] : [];
  });
}

/** Na hoeveel dagen je iets herhaalt: telkens wat later, want wat je net zag, vergeet je het snelst. */
const REPEAT_AFTER = [1, 3, 7, 14];

/**
 * De dagen waarop je iets kan herhalen, geteld vanaf `from`. Een gesloten dag (vrij, of een examen)
 * schuift door naar de volgende open dag; na `until` (de dag voor je examen) komt er niets meer, en
 * een dag waarop de herhaling al staat, valt weg.
 */
export function repeatDays(from: string, until: string | null, closed: ReadonlySet<string>, planned: ReadonlySet<string>): string[] {
  const days: string[] = [];
  for (const gap of REPEAT_AFTER) {
    let day = addDays(from, gap);
    for (let tries = 0; tries < 14 && (closed.has(day) || days.includes(day)); tries += 1) day = addDays(day, 1);
    if (closed.has(day) || days.includes(day) || planned.has(day) || (until !== null && day > until)) continue;
    days.push(day);
  }
  return days;
}

/** Een bestaande taak als invoer, voor een andere dag. Zonder eigen titel blijft de naam van het vak staan. */
export function taskOn(task: AppPlanningTask, date: string): AppPlanningTaskInput {
  return { date, subject: task.subject, title: task.subject && task.title === task.subjectLabel ? '' : task.title };
}

/** Zo ver kijken we vooruit naar een open dag. */
const PUSH_AHEAD = 60;

/**
 * Een dag valt weg: de open taken van die dag gaan naar de volgende open dag, en wat daar stond schuift mee,
 * tot er een dag zonder open taken is. Een taak gaat nooit naar of voorbij het examen van haar vak; `stuck` zijn
 * die van de dag zelf waarvoor er dus geen plaats meer is.
 */
export function pushBack(view: BlokView, date: string): { moves: { task: AppPlanningTask; date: string }[]; stuck: AppPlanningTask[] } {
  const openOn = (day: string) => view.day(day).tasks.filter((task) => !task.done);
  const closed = new Set(view.closedDays(date, addDays(date, PUSH_AHEAD)));
  const days = openDays(addDays(date, 1), addDays(date, PUSH_AHEAD), closed);
  const examOf = (task: AppPlanningTask) => view.exams.filter((exam) => exam.subject === view.examCourse(task.subject)?.key && exam.date >= task.date).map((exam) => exam.date).sort()[0];
  const moves: { task: AppPlanningTask; date: string }[] = [];
  let wave = openOn(date);
  for (const target of days) {
    const fits = wave.filter((task) => {
      const exam = examOf(task);
      return exam === undefined || target < exam;
    });
    moves.push(...fits.map((task) => ({ task, date: target })));
    wave = fits.length > 0 ? openOn(target) : [];
    if (wave.length === 0) break;
  }
  const moved = new Set(moves.map(({ task }) => task.id));
  return { moves, stuck: openOn(date).filter((task) => !moved.has(task.id)) };
}
