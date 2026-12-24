import type { AppPlanning, AppPlanningTask } from '../api/contract';
import { t } from '../i18n';
import { buildBlok, dayDistance, openItems } from '../planning/blok';
import { activeParts, belongTogether, readExamParts } from '../planning/examParts';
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
 * twee vakken. Zonder het vak erbij ging je vinkje naar het
 * vak waar je eerst aan zat.
 */
export const taskOfSubject = (subject: string, text: string) => `${subject}: ${text}`.slice(0, TASK_LENGTH);

/**
 * Of een taak van dit vak bij het vak van je sessie hoort. Zit je vak met andere in één examen
 * (`examParts.ts`), dan hoort een taak van dat examen er ook bij.
 */
function fitsIn(planning: AppPlanning | null): (task: string, session: string) => boolean {
  const groups = activeParts(readExamParts(), planning?.block?.exams ?? []);
  return (task, session) => belongTogether(groups, task, session);
}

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
  const fits = fitsIn(planning);
  const kept = tasks.filter((text) => {
    if (switched && before.tasks.includes(text) && text.trim() !== '') {
      return items.some((item) => item.subject !== '' && item.task === text && fits(item.subject, subject));
    }
    const owners = items.filter((item) => item.task === text);
    return owners.length === 0 || owners.some((item) => item.subject === '' || fits(item.subject, subject));
  });
  return kept.length === tasks.length ? tasks : kept;
}

/** Wat je eerder plande en nog moet inhalen, het recentste eerst. */
function overdueFor(planning: AppPlanning | null, today: string): (Planned & { date: string })[] {
  if (!planning) return [];
  return buildBlok({ ...planning, today }, readExamParts())
    .missed.map((task) => ({ ...plannedOf(task), date: task.date }))
    .reverse();
}

/** Zoveel dagen vooruit staat een deadline bij "Waaraan werk je?". */
const DEADLINE_DAYS = 14;

/**
 * De deadlines waar je nu aan kan werken: binnen twee weken, of net gemist. Vink je er zo een af
 * in een sessie, dan blijft ze in je planning open staan: eraan gewerkt is niet ingediend.
 */
function deadlinesFor(planning: AppPlanning | null, today: string): (Planned & { date: string })[] {
  if (!planning) return [];
  return openItems(planning)
    .filter((item) => item.kind === 'deadline' && daysBetween(today, item.date) <= DEADLINE_DAYS && daysBetween(item.date, today) <= DEADLINE_DAYS)
    .map((item) => ({ id: item.id, subject: item.subjectLabel.slice(0, SUBJECT_LENGTH), task: item.title.slice(0, TASK_LENGTH), date: item.date }));
}

/** Iets dat je in een sessie kan afwerken, met waar het vandaan komt. */
export type Work = { id: string; task: string; when: string; late: boolean };

/** Hoogstens zoveel gemiste taken en zoveel deadlines bij een vak; de rest staat in je planning. */
const MAX_EACH = 4;

/**
 * Wat er voor dit vak op je planning staat: vandaag, wat je nog moet inhalen, en de deadlines van de
 * komende twee weken. Zonder vak enkel wat je zonder vak plande. Dezelfde naam staat er één keer.
 */
export function workFor(planning: AppPlanning | null, today: string, subject: string): Work[] {
  const fits = fitsIn(planning);
  const mine = (item: Planned) => (subject.trim() && item.subject ? fits(item.subject, subject) : !item.subject);
  const pick = <T extends Planned>(items: T[], describe: (item: T) => { when: string; late: boolean }): Work[] =>
    items.flatMap((item) => (item.task && mine(item) ? [{ id: item.id, task: item.task, ...describe(item) }] : []));
  const seen = new Set<string>();
  return [
    ...pick(plannedFor(planning, today), () => ({ when: t('vandaag', 'today'), late: false })),
    ...pick(overdueFor(planning, today), (item) => ({ when: dayDistance(item.date, today), late: true })).slice(0, MAX_EACH),
    ...pick(deadlinesFor(planning, today), (item) => ({ when: t(`deadline ${dayDistance(item.date, today)}`, `deadline ${dayDistance(item.date, today)}`), late: item.date < today })).slice(0, MAX_EACH),
  ].filter((item) => !seen.has(same(item.task)) && seen.add(same(item.task)));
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
  const fits = fitsIn(planning);
  const matches = (planning?.block?.tasks ?? []).filter(
    (task) =>
      task.date <= today &&
      named(task.title) &&
      (!task.subjectLabel || fits(subjectOf(task), subject ?? '')),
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
