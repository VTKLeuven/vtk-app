import type { AppPlanning, AppPlanningExam, AppPlanningItem, AppPlanningTask } from '../api/contract';
import { addDays, daysBetween, mondayOf } from './grid';
import { t } from '../i18n';
import { activeParts, courseName, type Course, type ExamParts } from './examParts';
import { laterCourses } from './semester';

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
  /** De vakken uit je lessenrooster die in dit examen zitten (`examParts.ts`); meestal geen. */
  parts: Course[];
};

export type BlokDay = { date: string; exams: AppPlanningExam[]; tasks: AppPlanningTask[]; free: boolean };

export type BlokView = {
  today: string;
  /** Vakken met een examen of een taak; die met een examen eerst, op datum. */
  courses: BlokCourse[];
  /** Van een deelvak: zijn eigen naam, met de kleur en het examen van het geheel. */
  course: (key: string | null) => BlokCourse | null;
  /** Het vak van het examen waar dit bij hoort: van een deelvak het geheel, anders het vak zelf. */
  examCourse: (key: string | null) => BlokCourse | null;
  /** Zoals `course`, op naam: Samen blokken kent geen sleutels. */
  courseNamed: (label: string) => BlokCourse | null;
  /** Wat je kan kiezen bij een vak: eerst de eigen vakken, dan die uit het lessenrooster. */
  options: Course[];
  day: (date: string) => BlokDay;
  exams: AppPlanningExam[];
  /** Wat er voor een vak en zijn deelvakken nog open staat, op datum; ook wat je nog moet inhalen. */
  openTasks: (key: string) => AppPlanningTask[];
  /** De vrije dagen en de dagen met een examen in een periode: daar plannen we niets op. */
  closedDays: (from: string, until: string) => string[];
  /** De vakken van dit semester uit je lessenrooster waar nog geen examen en geen taak bij staat. */
  unplanned: Course[];
  /** Al je vakken van dit semester uit je lessenrooster, ook met een examen. */
  timetable: Course[];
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

export function buildBlok(planning: AppPlanning, groups: ExamParts): BlokView {
  const { exams, tasks, freeDays } = planning.block ?? EMPTY_BLOCK;
  const today = planning.today;

  const merged = activeParts(groups, exams);
  // Op sleutel en op naam: een taak op een ingetikte naam is hetzelfde vak als dat uit het lessenrooster.
  const wholeOf = new Map<string, string>();
  for (const [key, group] of Object.entries(merged)) {
    for (const part of group.parts) {
      wholeOf.set(part.key, key);
      wholeOf.set(`naam ${courseName(part.label)}`, key);
    }
  }
  const examSubjects = new Set(exams.map((exam) => exam.subject));
  /** Waar een taak bij telt: het examen waar haar vak een deel van is, en anders haar vak. */
  const homeOf = (task: AppPlanningTask) =>
    !task.subject || examSubjects.has(task.subject)
      ? task.subject
      : (wholeOf.get(task.subject) ?? wholeOf.get(`naam ${courseName(task.subjectLabel ?? '')}`) ?? task.subject);

  const over = examsOver(exams, today);
  const isMissed = (task: AppPlanningTask) => !task.done && task.date < today && !over(homeOf(task));

  const byKey = new Map<string, BlokCourse>();
  const add = (key: string, label: string) => {
    let course = byKey.get(key);
    if (!course) {
      course = { key, label, colour: 0, exam: null, tasks: 0, done: 0, missed: 0, parts: merged[key]?.parts ?? [] };
      byKey.set(key, course);
    }
    return course;
  };
  for (const exam of exams) {
    const c = add(exam.subject, exam.subjectLabel);
    if (!c.exam || (c.exam.date < today && exam.date >= today)) c.exam = exam;
  }
  for (const task of tasks) {
    const home = homeOf(task);
    if (!home || !task.subject) continue;
    const c = add(home, task.subjectLabel ?? task.subject);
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

  // Een deelvak houdt zijn naam, met de kleur en het examen van het geheel.
  const partCourses = new Map<string, BlokCourse>();
  for (const c of courses) for (const part of c.parts) partCourses.set(part.key, { ...c, ...part, parts: [] });
  for (const task of tasks) {
    const home = homeOf(task);
    if (!task.subject || !home || home === task.subject || partCourses.has(task.subject)) continue;
    wholeOf.set(task.subject, home);
    partCourses.set(task.subject, { ...byKey.get(home)!, key: task.subject, label: task.subjectLabel ?? task.subject, parts: [] });
  }

  // Een examen op een ingetikte naam is hetzelfde vak als dat uit het lessenrooster.
  const names = new Set([...courses, ...partCourses.values()].map((c) => courseName(c.label)));
  const later = laterCourses(planning, today);
  const timetable = planning.subjects.filter((s) => !later.has(s.key)).map((s) => ({ key: s.key, label: s.label }));
  const loose = (s: Course) => !byKey.has(s.key) && !partCourses.has(s.key) && !names.has(courseName(s.label));
  const unplanned = timetable.filter(loose);
  // Ook in de keuzelijst: stond het er twee keer, dan koos je soms het vak zonder examen. Het andere semester achteraan.
  const options: Course[] = [
    ...courses.flatMap((c) => [{ key: c.key, label: c.label }, ...c.parts]),
    ...unplanned,
    ...planning.subjects.filter((s) => later.has(s.key) && loose(s)).map((s) => ({ key: s.key, label: s.label })),
  ];
  const all = [...courses, ...partCourses.values()];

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
    course: (key) => (key ? (byKey.get(key) ?? partCourses.get(key) ?? null) : null),
    examCourse: (key) => (key ? (byKey.get(key) ?? byKey.get(wholeOf.get(key) ?? '') ?? null) : null),
    courseNamed: (label) => all.find((c) => courseName(c.label) === courseName(label)) ?? null,
    options,
    day: (date) => ({ date, exams: examsOn.get(date) ?? [], tasks: tasksOn.get(date) ?? [], free: free.has(date) }),
    exams,
    openTasks: (key) => tasks.filter((task) => homeOf(task) === key && !task.done).sort((a, b) => a.date.localeCompare(b.date)),
    closedDays: (from, until) => [...new Set([...freeDays, ...exams.map((exam) => exam.date)])].filter((date) => date >= from && date <= until),
    unplanned,
    timetable,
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
