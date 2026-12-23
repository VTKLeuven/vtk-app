import { useSyncExternalStore } from 'react';

import { IS_EN } from './i18n';
import { clearPref, getPref, setPref } from './storage';

/**
 * De puntenrekenaar (december 2026): je gemiddelde gewogen op studiepunten, wat je op
 * een examen nog moet halen, en wat de rest moet zijn voor het gemiddelde dat je wil.
 *
 * **Alles blijft op het toestel**: er gaat geen punt naar vtk.be, en bij het uitloggen is
 * het weg. Het is een rekenmachine en geen puntenlijst: de app kent je echte punten niet,
 * en zegt niets over slagen, tolereren of een graad. Dat beslist KU Leuven, met regels die
 * per opleiding verschillen.
 */
export type GradeCourse = {
  id: string;
  name: string;
  /** Studiepunten; `null` zolang je ze niet invulde, en dan telt het vak niet mee. */
  credits: number | null;
  /** Wat je tijdens het semester al haalde (project, labo, tussentijdse toets) en hoeveel procent dat telt. */
  during: { score: number; weight: number } | null;
  /** Je punt op het examen, of wat je verwacht. */
  exam: number | null;
};

export type Grades = { goal: number; courses: GradeCourse[] };

export const MAX_SCORE = 20;
export const PASS = 10;

const KEY = 'grades';
const EMPTY: Grades = { goal: 12, courses: [] };

const listeners = new Set<() => void>();
let current: Grades | null = null;

const inRange = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

function readCourse(raw: unknown): GradeCourse | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { id, name, credits, during, exam } = raw as Record<string, unknown>;
  if (typeof id !== 'string' || typeof name !== 'string') return null;
  const part = typeof during === 'object' && during !== null ? (during as Record<string, unknown>) : null;
  return {
    id,
    name,
    credits: inRange(credits, 0.5, 60) ? credits : null,
    during: part && inRange(part.score, 0, MAX_SCORE) && inRange(part.weight, 1, 99) ? { score: part.score, weight: part.weight } : null,
    exam: inRange(exam, 0, MAX_SCORE) ? exam : null,
  };
}

function read(): Grades {
  if (current) return current;
  try {
    const stored = JSON.parse(getPref(KEY) ?? 'null') as { goal?: unknown; courses?: unknown } | null;
    current = stored
      ? {
          goal: inRange(stored.goal, PASS, MAX_SCORE) ? stored.goal : EMPTY.goal,
          courses: Array.isArray(stored.courses) ? stored.courses.map(readCourse).filter((c): c is GradeCourse => c !== null) : [],
        }
      : EMPTY;
  } catch {
    current = EMPTY;
  }
  return current;
}

function write(next: Grades): void {
  current = next;
  setPref(KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useGrades(): Grades {
  return useSyncExternalStore(subscribe, read, read);
}

export function setGoal(goal: number): void {
  write({ ...read(), goal });
}

/** Een nieuw vak achteraan, een bestaand op zijn plaats. */
export function saveCourse(course: GradeCourse): void {
  const { goal, courses } = read();
  const known = courses.some((item) => item.id === course.id);
  write({ goal, courses: known ? courses.map((item) => (item.id === course.id ? course : item)) : [...courses, course] });
}

export function addCourses(added: GradeCourse[]): void {
  const { goal, courses } = read();
  write({ goal, courses: [...courses, ...added.filter((course) => !courses.some((item) => sameCourse(item, course)))] });
}

export function removeCourse(id: string): void {
  const { goal, courses } = read();
  write({ goal, courses: courses.filter((course) => course.id !== id) });
}

export function clearGrades(): void {
  clearPref(KEY);
  current = null;
  listeners.forEach((listener) => listener());
}

export const sameCourse = (a: { id: string; name: string }, b: { id: string; name: string }) =>
  a.id === b.id || a.name.trim().toLowerCase() === b.name.trim().toLowerCase();

/** "13,4" in het Nederlands, "13.4" in het Engels; een rond getal zonder komma. */
export function gradeText(value: number, digits = 1): string {
  const text = String(Number(value.toFixed(digits)));
  return IS_EN ? text : text.replace('.', ',');
}

// ── Rekenen ─────────────────────────────────────────────────────────────────

/** Het punt van een vak op twintig, onafgerond, of `null` zolang het examen niet ingevuld is. */
export function finalScore({ during, exam }: Pick<GradeCourse, 'during' | 'exam'>): number | null {
  if (exam === null) return null;
  if (!during) return exam;
  return (during.score * during.weight + exam * (100 - during.weight)) / 100;
}

/** Wat je op het examen moet halen om op `target` uit te komen: onder nul is het al binnen, boven twintig kan het niet meer. */
export function neededOnExam(during: GradeCourse['during'], target: number): number {
  if (!during) return target;
  return (target * 100 - during.score * during.weight) / (100 - during.weight);
}

/** Of `score` op `target` uitkomt; 11,999999999999998 is door het rekenen met kommagetallen gewoon 12. */
export const reaches = (score: number, target: number): boolean => score >= target - 1e-9;

export type Summary = {
  /** Gewogen gemiddelde op twintig van wat ingevuld is, of `null`. */
  average: number | null;
  /** Studiepunten met een punt, en alle studiepunten samen. */
  graded: number;
  total: number;
  /** Gemiddeld nodig op de rest voor je doel; `null` als er niets meer openstaat. */
  needed: number | null;
  /** Vakken zonder studiepunten: die tellen niet mee. */
  uncounted: number;
};

export function summarise({ goal, courses }: Grades): Summary {
  let graded = 0;
  let total = 0;
  let points = 0;
  let uncounted = 0;
  for (const course of courses) {
    if (course.credits === null) {
      uncounted += 1;
      continue;
    }
    total += course.credits;
    const score = finalScore(course);
    if (score === null) continue;
    graded += course.credits;
    points += score * course.credits;
  }
  const open = total - graded;
  return {
    average: graded > 0 ? points / graded : null,
    graded,
    total,
    needed: open > 0 ? (goal * total - points) / open : null,
    uncounted,
  };
}
