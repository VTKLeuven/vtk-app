import { useSyncExternalStore } from 'react';

import type { AppPlanningExam } from '../api/contract';
import { clearPref, getPref, setPref } from '../storage';

/**
 * Wat je over een examen wil onthouden (december 2026): het lokaal, en wat je mee mag of
 * moet nemen. Burgieclan bewaart enkel het vak, de dag en het uur, dus dit staat **op het
 * toestel** en gaat weg bij het uitloggen. Het staat bij het vak en de dag en niet bij de
 * id van het examen: een nieuw examen heeft die nog niet op het moment dat je het invult.
 */
export type ExamNote = { room: string; note: string };

/** Zo lang mag het zijn: het moet in een melding passen. */
export const ROOM_LENGTH = 60;
export const NOTE_LENGTH = 200;

const KEY = 'examen-notities';
type Notes = Record<string, ExamNote>;
const EMPTY: Notes = {};

const listeners = new Set<() => void>();
let current: Notes | null = null;

const keyOf = (subject: string, date: string) => `${date}|${subject}`;
const text = (value: unknown) => (typeof value === 'string' ? value : '');

function read(): Notes {
  if (current) return current;
  try {
    const stored = JSON.parse(getPref(KEY) ?? 'null') as Record<string, { room?: unknown; note?: unknown }> | null;
    current = stored
      ? Object.fromEntries(Object.entries(stored).map(([key, value]) => [key, { room: text(value?.room), note: text(value?.note) }]))
      : EMPTY;
  } catch {
    current = EMPTY;
  }
  return current;
}

function write(next: Notes): void {
  current = next;
  setPref(KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

type ExamKey = Pick<AppPlanningExam, 'subject' | 'date'>;

/**
 * Onder welke sleutel de notitie van dit examen staat. Verplaatste iemand het op Burgieclan,
 * dan staat ze nog bij de oude dag: die vinden we op het vak, maar enkel als daar geen ander
 * examen meer staat. Anders kreeg een tweede examen het lokaal van het eerste.
 */
function findKey(exam: ExamKey, notes: Notes, exams: readonly ExamKey[]): string | null {
  const exact = keyOf(exam.subject, exam.date);
  if (notes[exact]) return exact;
  const lost = Object.keys(notes).filter((key) => {
    const cut = key.indexOf('|');
    if (key.slice(cut + 1) !== exam.subject) return false;
    return !exams.some((other) => other.subject === exam.subject && other.date === key.slice(0, cut));
  });
  return lost.length === 1 ? lost[0] : null;
}

/** Wat je bij dit examen schreef; `exams` zijn alle examens uit je blokkalender. */
export function examNoteOf(exam: ExamKey, exams: readonly ExamKey[], notes: Notes = read()): ExamNote | null {
  const key = findKey(exam, notes, exams);
  return key ? notes[key] : null;
}

export function useExamNotes(): Notes {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    read,
  );
}

/** Bewaart wat je schreef; `before` is het examen zoals het was, `exams` alles van voor de wijziging. */
export function saveExamNote(exam: ExamKey, note: ExamNote, exams: readonly ExamKey[], before?: ExamKey): void {
  const next = { ...read() };
  for (const old of before ? [before, exam] : [exam]) {
    const key = findKey(old, next, exams);
    if (key) delete next[key];
  }
  const clean = { room: note.room.trim().slice(0, ROOM_LENGTH), note: note.note.trim().slice(0, NOTE_LENGTH) };
  if (clean.room || clean.note) next[keyOf(exam.subject, exam.date)] = clean;
  write(next);
}

export function forgetExamNote(exam: ExamKey, exams: readonly ExamKey[]): void {
  const next = { ...read() };
  const key = findKey(exam, next, exams);
  if (!key) return;
  delete next[key];
  write(next);
}

export function clearExamNotes(): void {
  current = EMPTY;
  clearPref(KEY);
  listeners.forEach((listener) => listener());
}
