import { useSyncExternalStore } from 'react';

import type { AppPlanningExam } from '../api/contract';
import { clearPref, getPref, setPref } from '../storage';

/**
 * Meerdere vakken uit je lessenrooster in één examen (24 december 2026): Mechanical Drive Systems
 * heeft één examen, maar je lessen heten Combustion Engines en Pneumatics. Zo'n deelvak telt dan mee
 * bij dat examen: het staat niet meer als vak zonder examen, zijn taken horen bij dat examen, en je
 * studietijd zie je per deel en samen. Studeren en plannen doe je nog altijd per deelvak, als je wil.
 *
 * Burgieclan kent enkel een examen met één vak, dus dit staat **op het toestel** en gaat weg bij het
 * uitloggen. Het hoort bij het vak van het examen en niet bij het examen zelf: een herkansing heeft
 * dezelfde delen.
 */
export type Course = { key: string; label: string };
export type ExamParts = Record<string, { label: string; parts: Course[] }>;

const KEY = 'examen-deelvakken';
const EMPTY: ExamParts = {};

const listeners = new Set<() => void>();
let current: ExamParts | null = null;

/** De studietimer bewaart enkel de naam van een vak, hoogstens zestig tekens. */
export const courseName = (name: string) => name.trim().toLowerCase().slice(0, 60).trim();

const isCourse = (value: unknown): value is Course =>
  typeof (value as Course | null)?.key === 'string' && typeof (value as Course | null)?.label === 'string';

export function readExamParts(): ExamParts {
  if (current) return current;
  try {
    const stored = JSON.parse(getPref(KEY) ?? 'null') as Record<string, { label?: unknown; parts?: unknown }> | null;
    const entries = Object.entries(stored ?? {}).flatMap(([key, value]) => {
      const parts = Array.isArray(value?.parts) ? value.parts.filter(isCourse) : [];
      return typeof value?.label === 'string' && parts.length > 0 ? [[key, { label: value.label, parts }] as const] : [];
    });
    current = entries.length > 0 ? Object.fromEntries(entries) : EMPTY;
  } catch {
    current = EMPTY;
  }
  return current;
}

function write(next: ExamParts): void {
  current = next;
  setPref(KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

export function useExamParts(): ExamParts {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    readExamParts,
    readExamParts,
  );
}

/** De delen van dit examen; een lege lijst maakt het weer een gewoon examen. Een deel zit in één examen. */
export function setExamParts(exam: Course, parts: Course[]): void {
  const taken = new Set(parts.map((part) => part.key));
  const next: ExamParts = {};
  for (const [key, group] of Object.entries(readExamParts())) {
    if (key === exam.key) continue;
    const left = group.parts.filter((part) => !taken.has(part.key));
    if (left.length > 0) next[key] = { ...group, parts: left };
  }
  const own = parts.filter((part) => part.key !== exam.key);
  if (own.length > 0) next[exam.key] = { label: exam.label, parts: own };
  write(next);
}

export function clearExamParts(): void {
  current = EMPTY;
  clearPref(KEY);
  listeners.forEach((listener) => listener());
}

/** Enkel wat nog bij een examen hoort, en zonder een deel dat intussen zijn eigen examen kreeg. */
export function activeParts(groups: ExamParts, exams: readonly Pick<AppPlanningExam, 'subject' | 'subjectLabel'>[]): ExamParts {
  const subjects = new Set(exams.map((exam) => exam.subject));
  return Object.fromEntries(
    Object.entries(groups).flatMap(([key, group]) => {
      // Op de naam als de sleutel weg is: Burgieclan geeft een ingetikt vak later soms die van de catalogus.
      const home = subjects.has(key) ? key : exams.find((exam) => courseName(exam.subjectLabel) === courseName(group.label))?.subject;
      const parts = group.parts.filter((part) => !subjects.has(part.key));
      return home && parts.length > 0 ? [[home, { ...group, parts }] as const] : [];
    }),
  );
}

/**
 * Of twee vakken op naam samen horen: hetzelfde vak, of een deel en zijn examen. Twee delen van
 * hetzelfde examen niet: een taak van Pneumatics is geen taak van Combustion Engines.
 */
export function belongTogether(groups: ExamParts, a: string, b: string): boolean {
  const [one, two] = [courseName(a), courseName(b)];
  if (one === two) return true;
  return Object.values(groups).some((group) => {
    const exam = courseName(group.label);
    const parts = group.parts.map((part) => courseName(part.label));
    return (exam === one && parts.includes(two)) || (exam === two && parts.includes(one));
  });
}

/** Je studietijd voor een vak: samen, en per deel als er meer dan één is. */
export type CourseTime = { total: number; parts: { label: string; seconds: number }[] };

export function courseTime(subjects: readonly { name: string | null; seconds: number }[], course: { label: string; parts: Course[] }): CourseTime {
  const secondsOf = (label: string) =>
    subjects.reduce((sum, entry) => (entry.name && courseName(entry.name) === courseName(label) ? sum + entry.seconds : sum), 0);
  const own = secondsOf(course.label);
  if (course.parts.length === 0) return { total: own, parts: [] };
  const parts = course.parts.map((part) => ({ label: part.label, seconds: secondsOf(part.label) }));
  // Wat je op het hele examen zette: enkel erbij als dat zo is, anders staat er een nul die niets zegt.
  const all = own > 0 ? [...parts, { label: course.label, seconds: own }] : parts;
  return { total: all.reduce((sum, part) => sum + part.seconds, 0), parts: all };
}
