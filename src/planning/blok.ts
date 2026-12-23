import type { AppPlanning, AppPlanningExam, AppPlanningItem, AppPlanningTask } from '../api/contract';
import { addDays, daysBetween, mondayOf } from './grid';
import { t } from '../i18n';

/**
 * De blokkalender, zoals het tabblad Blok in de planner van Burgieclan
 * (`frontend/src/components/study-planner/block/model.ts`): een kleur per vak,
 * wat er op elke dag staat (examens, taken, een vrije dag), hoe ver elk vak
 * staat, en het volgende examen. Er wordt niets voor iemand gepland; hij vult
 * het zelf in.
 */

/** Zoveel dagen voor een examen begint de blok: de kaart op Home en de ochtendmelding. */
export const EXAM_NEAR = 35;

export type BlokCourse = {
  /** "course:<id>" of "name:<naam>". */
  key: string;
  label: string;
  /** Index in `COURSE_COLORS`. */
  colour: number;
  /** Het eerste examen vanaf vandaag, anders het laatste. */
  exam: AppPlanningExam | null;
  tasks: number;
  done: number;
  /** Voorbij en niet afgevinkt, zolang het examen nog moet komen. */
  missed: number;
};

export type BlokDay = { date: string; exams: AppPlanningExam[]; tasks: AppPlanningTask[]; free: boolean };

export type BlokView = {
  today: string;
  /** Vakken met een examen of een taak; die met een examen eerst, op datum. */
  courses: BlokCourse[];
  course: (key: string | null) => BlokCourse | null;
  /** Wat je kan kiezen bij een vak: eerst de eigen vakken, dan die uit het lessenrooster. */
  options: { key: string; label: string }[];
  day: (date: string) => BlokDay;
  exams: AppPlanningExam[];
  /** Wat er voor een vak nog open staat, op datum; ook wat je nog moet inhalen. */
  openTasks: (key: string) => AppPlanningTask[];
  /** Hoe alle taken van een vak heten, ook wat af is. */
  titles: (key: string) => string[];
  /** De vrije dagen en de dagen met een examen in een periode: daar plannen we niets op. */
  closedDays: (from: string, until: string) => string[];
  /** De vakken uit je lessenrooster waar nog geen examen en geen taak bij staat. */
  unplanned: { key: string; label: string }[];
  /** Voorbij en niet afgevinkt, en het examen moet nog komen. */
  isMissed: (task: AppPlanningTask) => boolean;
  /** Morgen, of de eerste dag daarna die je niet vrij zette. */
  nextWorkday: string;
  /** Taken die je nog moet inhalen, oudste eerst. */
  missed: AppPlanningTask[];
  next: { exam: AppPlanningExam; days: number } | null;
  empty: boolean;
};

/**
 * Een vak waarvan het laatste examen voorbij is: wat daar nog open staat, hoef je niet meer in te
 * halen. Komt er een nieuw examen bij (een herkansing), dan telt het weer.
 */
export function examsOver(exams: AppPlanningExam[], today: string): (subject: string | null) => boolean {
  const last = new Map<string, string>();
  for (const exam of exams) if (exam.date > (last.get(exam.subject) ?? '')) last.set(exam.subject, exam.date);
  return (subject) => subject !== null && (last.get(subject) ?? today) < today;
}

/** De eerste dag na vandaag die geen vrije dag is: daar gaat "Naar morgen" heen. */
export function nextWorkday(freeDays: readonly string[], today: string): string {
  let date = addDays(today, 1);
  for (let i = 0; i < 60 && freeDays.includes(date); i++) date = addDays(date, 1);
  return date;
}

const EMPTY_BLOCK = { exams: [], tasks: [], freeDays: [] };

export function buildBlok(planning: AppPlanning): BlokView {
  const { exams, tasks, freeDays } = planning.block ?? EMPTY_BLOCK;
  const today = planning.today;

  const over = examsOver(exams, today);
  const isMissed = (task: AppPlanningTask) => !task.done && task.date < today && !over(task.subject);

  const byKey = new Map<string, BlokCourse>();
  const add = (key: string, label: string) => {
    let course = byKey.get(key);
    if (!course) {
      course = { key, label, colour: 0, exam: null, tasks: 0, done: 0, missed: 0 };
      byKey.set(key, course);
    }
    return course;
  };
  for (const exam of exams) {
    const c = add(exam.subject, exam.subjectLabel);
    if (!c.exam || (c.exam.date < today && exam.date >= today)) c.exam = exam;
  }
  for (const task of tasks) {
    if (!task.subject) continue;
    const c = add(task.subject, task.subjectLabel ?? task.subject);
    c.tasks++;
    if (task.done) c.done++;
    else if (isMissed(task)) c.missed++;
  }
  const courses = [...byKey.values()].sort((a, b) => {
    if (a.exam && b.exam) return a.exam.date.localeCompare(b.exam.date) || a.label.localeCompare(b.label);
    if (a.exam || b.exam) return a.exam ? -1 : 1;
    return a.label.localeCompare(b.label);
  });
  courses.forEach((c, i) => (c.colour = i));

  // Een examen op een ingetikte naam is hetzelfde vak als dat uit het lessenrooster.
  const names = new Set(courses.map((c) => c.label.trim().toLowerCase()));
  const unplanned = planning.subjects
    .filter((s) => !byKey.has(s.key) && !names.has(s.label.trim().toLowerCase()))
    .map((s) => ({ key: s.key, label: s.label }));
  // Ook in de keuzelijst: stond het er twee keer, dan koos je soms het vak zonder examen.
  const options = [...courses.map((c) => ({ key: c.key, label: c.label })), ...unplanned];

  const free = new Set(freeDays);
  const group = <T extends { date: string }>(list: T[]) => {
    const map = new Map<string, T[]>();
    for (const x of list) map.set(x.date, [...(map.get(x.date) ?? []), x]);
    return map;
  };
  const examsOn = group(exams);
  const tasksOn = group(tasks);
  const upcoming = exams.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));

  return {
    today,
    courses,
    course: (key) => (key ? (byKey.get(key) ?? null) : null),
    options,
    day: (date) => ({ date, exams: examsOn.get(date) ?? [], tasks: tasksOn.get(date) ?? [], free: free.has(date) }),
    exams,
    openTasks: (key) => tasks.filter((task) => task.subject === key && !task.done).sort((a, b) => a.date.localeCompare(b.date)),
    titles: (key) => tasks.filter((task) => task.subject === key).map((task) => task.title),
    closedDays: (from, until) => [...new Set([...freeDays, ...exams.map((exam) => exam.date)])].filter((date) => date >= from && date <= until),
    unplanned,
    isMissed,
    nextWorkday: nextWorkday(freeDays, today),
    missed: tasks.filter(isMissed).sort((a, b) => a.date.localeCompare(b.date)),
    next: upcoming.length > 0 ? { exam: upcoming[0], days: daysBetween(today, upcoming[0].date) } : null,
    empty: exams.length === 0 && tasks.length === 0 && freeDays.length === 0,
  };
}

/** De weken van een maand, maandag tot zondag; `month` is "YYYY-MM". */
export function monthWeeks(month: string): string[][] {
  const weeks: string[][] = [];
  for (let monday = mondayOf(`${month}-01`); monday.slice(0, 7) <= month; monday = addDays(monday, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
  }
  return weeks;
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** "vandaag", "morgen", "over 12 dagen". */
export function dayDistance(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return t('vandaag', 'today');
  if (days === 1) return t('morgen', 'tomorrow');
  if (days > 1) return t(`over ${days} dagen`, `in ${days} days`);
  if (days === -1) return t('gisteren', 'yesterday');
  return t(`${-days} dagen geleden`, `${-days} days ago`);
}

/** Wat nog open staat, het vroegste eerst; ook wat al voorbij is, zoals op Burgieclan. */
export function openItems(planning: AppPlanning): AppPlanningItem[] {
  return planning.items
    .filter((item) => !item.done)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '24:00').localeCompare(b.time ?? '24:00'));
}
