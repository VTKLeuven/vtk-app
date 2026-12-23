import type { AppPlanningTask, AppPlanningTaskInput } from '../api/contract';
import type { BlokView } from './blok';
import { addDays } from './grid';

/**
 * Leerstof over dagen verdelen (december 2026). Jij zegt hoeveel hoofdstukken het
 * zijn, van wanneer tot wanneer, en ziet eerst wat dat per dag geeft; pas daarna
 * komt het in je blokkalender. Er wordt dus nog altijd niets voor je gepland: dit
 * is de rekensom die je anders op papier maakt.
 */

export type SpreadPart = { date: string; from: number; to: number } | { date: string; repeat: true };

/** De dagen van `from` tot en met `until` die niet overgeslagen worden. */
export function openDays(from: string, until: string, skip: ReadonlySet<string>): string[] {
  const days: string[] = [];
  for (let day = from; day <= until; day = addDays(day, 1)) {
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

/** Zoveel regels van je eigen lijst worden taken, en zo lang mag een taak zijn op Burgieclan. */
export const LIST_LINES = 60;
const LINE_LENGTH = 200;

/**
 * Een getypte of geplakte inhoudstafel als losse titels: lege regels, opsommingstekens en de puntjes met een
 * bladzijde achteraan ("2.1 Matrices ........ 34") vallen weg. Een getal na een tab is meestal ook de bladzijde,
 * tenzij de regels zonder dat getal hetzelfde heten ("Les" en "1", geplakt uit twee kolommen).
 */
export function listTitles(input: string): string[] {
  const pageAfterTab = /\t+\s*\d+\s*$/;
  const raw = input.split(/\r\n?|\n/).map((line) => line.replace(/^\s*(?:[-*]\s+|[•‣▪◦]\s*)/, ''));
  const tabbed = raw.filter((line) => pageAfterTab.test(line)).map((line) => line.replace(pageAfterTab, '').trim());
  const pages = new Set(tabbed).size === tabbed.length;
  return raw
    .map((line) =>
      (pages ? line.replace(pageAfterTab, '') : line)
        .replace(/(?:\s*[.·_]){3,}\s*\d*\s*$|(?:\s*…)+\s*\d*\s*$/, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, LINE_LENGTH)
        .trim(),
    )
    .filter((line) => /[\p{L}\p{N}]/u.test(line));
}

/**
 * Wat er van een reeks nieuwe taken nog niet in je kalender staat. Na een weggevallen verbinding weet je niet of
 * de laatste toch aankwam; twee gelijke regels tellen als twee.
 */
export function missingRows<T extends { date: string; title: string }>(rows: T[], subject: string, tasks: AppPlanningTask[], known: ReadonlySet<string>): T[] {
  const left = tasks.filter((task) => !known.has(task.id) && task.subject === subject);
  return rows.filter((row) => {
    const at = left.findIndex((task) => task.date === row.date && task.title === row.title);
    if (at < 0) return true;
    left.splice(at, 1);
    return false;
  });
}

/**
 * Bestaande taken opnieuw over de dagen, in dezelfde volgorde en zo gelijk mogelijk. Geeft
 * enkel terug wat van dag verandert.
 */
export function rearrange(tasks: AppPlanningTask[], days: string[]): { task: AppPlanningTask; date: string }[] {
  if (days.length === 0) return [];
  return tasks
    .map((task, index) => ({ task, date: days[Math.floor((index * days.length) / tasks.length)] }))
    .filter(({ task, date }) => task.date !== date);
}

/** De open taken van een vak gelijk over de open dagen van vandaag tot de dag voor zijn examen. */
export function movesBefore(view: BlokView, subject: string, examDate: string): { task: AppPlanningTask; date: string }[] {
  const last = addDays(examDate, -1);
  return last < view.today ? [] : rearrange(view.openTasks(subject), openDays(view.today, last, new Set(view.closedDays(view.today, last))));
}

/**
 * Wat er net in één tik veranderde, om dat terug te draaien: taken die van dag veranderden, of taken
 * die erbij kwamen. Bij die laatste kennen we geen id (het antwoord is de hele planning), dus onthoudt
 * de stap wat er voordien al stond.
 */
export type BlokStep =
  | { kind: 'caughtUp' | 'moved'; moves: { id: string; from: string; to: string }[] }
  // `low`: gestart met de knop onderaan, dus daar staat ook "Ongedaan maken".
  | { kind: 'added'; known: ReadonlySet<string>; subject: string; parts: { date: string; title: string }[]; low: boolean };

/** Wat er van die stap nog staat zoals hij het zette; wat je intussen verzette, hernoemde of weggooide, blijft van jou. */
export function stepTasks(step: BlokStep, tasks: AppPlanningTask[]): { task: AppPlanningTask; from: string | null }[] {
  if (step.kind === 'added') {
    return tasks
      .filter((task) => !task.done && !step.known.has(task.id) && task.subject === step.subject && step.parts.some((part) => part.date === task.date && part.title === task.title))
      .map((task) => ({ task, from: null }));
  }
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

/** Hoe iemand een hoofdstuk, een les of een oefenzitting schrijft: "H4", "Hoofdstuk 3 - 5", "Les 2". */
const NUMBERED = {
  chapter: /\b(?:hoofdstuk(?:ken)?|hfst\.?|hst\.?|h|chapters?|ch\.?)\s*(\d{1,2})(?:\s*(?:-|tot|to)\s*(?:h|ch\.?)?\s*(\d{1,2}))?/gi,
  lecture: /\b(?:les(?:sen)?|hoorcolleges?|hc|lectures?)\s*(\d{1,2})(?:\s*(?:-|tot|to)\s*(\d{1,2}))?/gi,
  exercise: /\b(?:oefenzitting(?:en)?|oz|exercise sessions?)\s*(\d{1,2})(?:\s*(?:-|tot|to)\s*(\d{1,2}))?/gi,
} as const;

/** Vanaf welk nummer er nog niets gepland staat: na "H3 samenvatten" en "H4" is dat 5. */
export function nextNumber(titles: string[], unit: keyof typeof NUMBERED): number {
  let highest = 0;
  for (const title of titles) {
    for (const match of title.matchAll(NUMBERED[unit])) highest = Math.max(highest, Number(match[1]), Number(match[2] ?? 0));
  }
  return highest + 1;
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
  const examOf = (task: AppPlanningTask) => view.exams.filter((exam) => exam.subject === task.subject && exam.date >= task.date).map((exam) => exam.date).sort()[0];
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
