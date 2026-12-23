import type { AppPlanning, AppPlanningTask, AppStudyTask } from '../api/contract';
import { examsOver, openItems } from '../planning/blok';
import { daysBetween } from '../planning/grid';

/**
 * De blokkalender en Samen blokken aan elkaar (december 2026): wat je voor vandaag plande,
 * kies je in één tik als taak van je sessie, en vink je ze daar af, dan is ze ook in je
 * blokkalender af. Een taak in een sessie heeft geen id van de kalender, enkel haar tekst;
 * daarom herkennen we ze aan de naam en het vak.
 */

/** Zo lang mag een taak van een sessie zijn (`BlokTaken`), en zo lang een vak. */
export const TASK_LENGTH = 80;
export const SUBJECT_LENGTH = 60;

const same = (text: string) => text.trim().toLowerCase();
const subjectOf = (task: AppPlanningTask) => (task.subjectLabel ?? '').slice(0, SUBJECT_LENGTH);

/**
 * De naam van een taak in een sessie waar er al een zo heet van een ander vak: "Hoofdstuk 1" van
 * twee vakken, want zo noemt Leerstof verdelen ze. Zonder het vak erbij ging je vinkje naar het
 * vak waar je eerst aan zat.
 */
export const taskOfSubject = (subject: string, text: string) => `${subject}: ${text}`.slice(0, TASK_LENGTH);

export type Planned = {
  id: string;
  subject: string;
  /** `null`: enkel het vak staat op je planning, zonder wat precies. */
  task: string | null;
};

const plannedOf = (task: AppPlanningTask): Planned => ({
  id: task.id,
  subject: subjectOf(task),
  task: task.title === task.subjectLabel ? null : task.title.slice(0, TASK_LENGTH),
});

/** Wat er vandaag nog open staat. */
export function plannedFor(planning: AppPlanning | null, today: string): Planned[] {
  return (planning?.block?.tasks ?? [])
    .filter((task) => task.date === today && !task.done)
    .map(plannedOf);
}

/**
 * Je taken voor deze sessie nadat je een ander vak koos: wat er al stond toen je nog aan het vorige
 * zat, hoort er niet meer bij, en een taak uit je planning van een ander vak ook niet. Zo bleef
 * "H4 oefeningen" van Lineaire Algebra staan bij een sessie Thermodynamica (23 december 2026).
 * Wat je intussen zelf intikte, blijft.
 */
export function tasksAfterSwitch(
  planning: AppPlanning | null,
  today: string,
  tasks: string[],
  subject: string,
  before: { subject: string; tasks: string[] },
): string[] {
  const switched = before.subject.trim() !== '' && same(before.subject) !== same(subject);
  const items = [...plannedFor(planning, today), ...overdueFor(planning, today), ...deadlinesFor(planning, today)];
  const kept = tasks.filter((text) => {
    if (switched && before.tasks.includes(text) && text.trim() !== '') {
      return items.some((item) => item.subject !== '' && item.task === text && same(item.subject) === same(subject));
    }
    const owners = items.filter((item) => item.task === text);
    return owners.length === 0 || owners.some((item) => item.subject === '' || same(item.subject) === same(subject));
  });
  return kept.length === tasks.length ? tasks : kept;
}

/** Hoogstens zoveel gemiste taken bij "Waaraan werk je?"; de rest staat in de blokkalender. */
const MAX_OVERDUE = 4;

/** Wat je eerder plande en nog moet inhalen, het recentste eerst. */
export function overdueFor(planning: AppPlanning | null, today: string): (Planned & { date: string })[] {
  const over = examsOver(planning?.block?.exams ?? [], today);
  return (planning?.block?.tasks ?? [])
    .filter((task) => task.date < today && !task.done && !over(task.subject))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, MAX_OVERDUE)
    .map((task) => ({ ...plannedOf(task), date: task.date }));
}

/** Zoveel dagen vooruit staat een deadline bij "Waaraan werk je?", en hoogstens zoveel. */
const DEADLINE_DAYS = 14;
const MAX_DEADLINES = 4;

/**
 * De deadlines waar je nu aan kan werken: binnen twee weken, of net gemist. Vink je er zo een af
 * in een sessie, dan blijft ze in je planning open staan: eraan gewerkt is niet ingediend.
 */
export function deadlinesFor(planning: AppPlanning | null, today: string): (Planned & { date: string })[] {
  if (!planning) return [];
  return openItems(planning)
    .filter((item) => item.kind === 'deadline' && daysBetween(today, item.date) <= DEADLINE_DAYS && daysBetween(item.date, today) <= DEADLINE_DAYS)
    .slice(0, MAX_DEADLINES)
    .map((item) => ({ id: item.id, subject: item.subjectLabel.slice(0, SUBJECT_LENGTH), task: item.title.slice(0, TASK_LENGTH), date: item.date }));
}

/**
 * Tijdens een sessie: wat je vandaag nog plande voor het vak waar je aan zit en wat er nog niet
 * bij je taken staat. Een taak van een ander vak hoort daar niet bij: die zou bij het afvinken
 * niet herkend worden (`plannedMatch`).
 */
export function plannedLeft(planning: AppPlanning | null, subject: string | null, tasks: AppStudyTask[], today: string): string[] {
  const taken = new Set(tasks.map((task) => same(task.text)));
  const left = plannedFor(planning, today).flatMap((item) =>
    item.task && (!item.subject || same(item.subject) === same(subject ?? '')) && !taken.has(same(item.task)) && !taken.has(same(taskOfSubject(subject ?? '', item.task)))
      ? [item.task] : [],
  );
  return [...new Set(left)];
}

/**
 * De taak in de blokkalender die bij deze taak van de sessie hoort: van vandaag, of een
 * eerdere die je nog moest inhalen. Een taak van volgende week blijft staan, ook als ze
 * toevallig hetzelfde heet. Staan er twee met dezelfde naam, dan eerst die waar het vinkje
 * (`done`) nog iets aan verandert: anders bleef de tweede altijd open.
 */
export function plannedMatch(
  planning: AppPlanning | null,
  subject: string | null,
  text: string,
  today: string,
  done: boolean,
): AppPlanningTask | null {
  const named = (title: string) =>
    same(title.slice(0, TASK_LENGTH)) === same(text) || (subject !== null && same(taskOfSubject(subject, title)) === same(text));
  const matches = (planning?.block?.tasks ?? []).filter(
    (task) =>
      task.date <= today &&
      named(task.title) &&
      (!task.subjectLabel || same(subjectOf(task)) === same(subject ?? '')),
  );
  const best = (list: AppPlanningTask[]) => list.find((task) => task.date === today) ?? list.at(-1);
  return best(matches.filter((task) => task.done !== done)) ?? best(matches) ?? null;
}

/**
 * De sleutel van een vak in je planning, op zijn naam; `null` als het daar niet staat. Je examens
 * eerst: het lessenrooster kent hetzelfde vak soms onder een andere sleutel, en dan stond een
 * nieuwe taak in de blokkalender in een andere kleur.
 */
export function planningKeyOf(planning: AppPlanning, subject: string | null): string | null {
  if (!subject) return null;
  const known = [
    ...[...(planning.block?.exams ?? []), ...(planning.block?.tasks ?? [])].map((entry) => ({ key: entry.subject ?? '', label: entry.subjectLabel ?? '' })),
    ...planning.subjects.map((entry) => ({ key: entry.key, label: entry.label })),
  ];
  return known.find((entry) => entry.key !== '' && same(entry.label.slice(0, SUBJECT_LENGTH)) === same(subject))?.key ?? null;
}

/** Het vak op Burgieclan waar je nu aan zit, voor zijn documenten; `null` als het geen vak van daar is. */
export function burgieclanCourseOf(planning: AppPlanning | null, subject: string | null): string | null {
  if (!planning || !subject) return null;
  const known = [
    ...planning.subjects.map((entry) => ({ key: entry.key, label: entry.label })),
    ...[...(planning.block?.exams ?? []), ...(planning.block?.tasks ?? [])].map((entry) => ({ key: entry.subject ?? '', label: entry.subjectLabel ?? '' })),
  ];
  const hit = known.find((entry) => entry.key.startsWith('course:') && same(entry.label.slice(0, SUBJECT_LENGTH)) === same(subject));
  return hit ? hit.key.slice('course:'.length) : null;
}
