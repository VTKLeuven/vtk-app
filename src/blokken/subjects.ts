import type { AppPlanning } from '../api/contract';
import { buildBlok, dayDistance, type BlokView } from '../planning/blok';
import { courseName, type ExamParts } from '../planning/examParts';
import { laterCourses } from '../planning/semester';
import { t } from '../i18n';
import { plannedFor } from './planned';

/** Een vak onder "Waaraan werk je?". */
export type SubjectChoice = {
  label: string;
  /** Index in `COURSE_COLORS`, zoals in je blokkalender; `null` als het daar niet in staat. */
  colour: number | null;
  /** Wanneer het examen is, en van welk vak als dit er een deel van is. */
  exam: string | null;
  /** Hoeveel er vandaag voor op je planning staat. */
  today: number;
};

export type SubjectChoices = {
  /** Dit semester, met je examens die nog komen en wat je zelf toevoegde. */
  now: SubjectChoice[];
  /** Het andere semester en vorige jaren: achter één regel. */
  later: SubjectChoice[];
};

/** Wanneer het examen van een vak is, en van welk vak als het maar een deel is. */
export function examLineOf(view: BlokView, label: string): string | null {
  const course = view.courseNamed(label);
  if (!course?.exam || course.exam.date < view.today) return null;
  const when = dayDistance(course.exam.date, view.today);
  const whole = view.examCourse(course.key);
  return whole && courseName(whole.label) !== courseName(label)
    ? t(`Examen ${when}, ${whole.label}`, `Exam ${when}, ${whole.label}`)
    : t(`Examen ${when}`, `Exam ${when}`);
}

/**
 * De vakken om uit te kiezen (24 december 2026, de gebruiker vond de vorige lijst heel
 * onoverzichtelijk): enkel dit semester vooraan, je favorieten eerst, dan wat vandaag op je planning
 * staat, dan het vroegste examen. De rest staat achter "Andere vakken".
 */
export function subjectChoices(planning: AppPlanning | null, own: string[], today: string, groups: ExamParts, isFavorite: (label: string) => boolean): SubjectChoices {
  const view = planning ? buildBlok({ ...planning, today }, groups) : null;
  const hidden = planning ? laterCourses(planning, today) : new Set<string>();
  const planned = plannedFor(planning, today);
  const known = new Set<string>();
  const now: (SubjectChoice & { date: string })[] = [];
  const later: SubjectChoice[] = [];
  const add = (label: string, isLater: boolean) => {
    const short = label.trim().slice(0, 60);
    if (!short || known.has(courseName(short))) return;
    known.add(courseName(short));
    const course = view?.courseNamed(short) ?? null;
    const coming = course?.exam && course.exam.date >= today ? course.exam.date : null;
    const choice = {
      label: short,
      colour: course?.colour ?? null,
      exam: view ? examLineOf(view, short) : null,
      today: planned.filter((item) => item.subject !== '' && courseName(item.subject) === courseName(short)).length,
    };
    // Een examen dat nog komt of een favoriet staat altijd vooraan, uit welk semester het ook is.
    if (isLater && !coming && !isFavorite(short) && choice.today === 0) later.push(choice);
    else now.push({ ...choice, date: coming ?? (course?.exam ? '9999-99' : '9999') });
  };
  for (const subject of planning?.subjects ?? []) add(subject.label, hidden.has(subject.key));
  for (const course of view?.courses ?? []) if (course.exam && course.exam.date >= today) add(course.label, false);
  for (const label of own) add(label, false);

  now.sort(
    (a, b) =>
      Number(isFavorite(b.label)) - Number(isFavorite(a.label)) ||
      Number(b.today > 0) - Number(a.today > 0) ||
      a.date.localeCompare(b.date) ||
      a.label.localeCompare(b.label),
  );
  later.sort((a, b) => a.label.localeCompare(b.label));
  return { now, later };
}
