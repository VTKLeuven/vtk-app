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

/** Wat je bij dit examen schreef. Verplaatst iemand het op Burgieclan, dan vinden we het nog op het vak. */
export function examNoteOf(exam: Pick<AppPlanningExam, 'subject' | 'date'>, notes: Notes = read()): ExamNote | null {
  const exact = notes[keyOf(exam.subject, exam.date)];
  if (exact) return exact;
  const same = Object.entries(notes).filter(([key]) => key.slice(key.indexOf('|') + 1) === exam.subject);
  return same.length === 1 ? same[0][1] : null;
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

/** Bewaart wat je schreef; `before` is het examen zoals het was, als je het verplaatste. */
export function saveExamNote(exam: { subject: string; date: string }, note: ExamNote, before?: { subject: string; date: string }): void {
  const next = { ...read() };
  if (before) delete next[keyOf(before.subject, before.date)];
  const clean = { room: note.room.trim().slice(0, ROOM_LENGTH), note: note.note.trim().slice(0, NOTE_LENGTH) };
  if (clean.room || clean.note) next[keyOf(exam.subject, exam.date)] = clean;
  else delete next[keyOf(exam.subject, exam.date)];
  write(next);
}

export function forgetExamNote(exam: { subject: string; date: string }): void {
  const next = { ...read() };
  delete next[keyOf(exam.subject, exam.date)];
  write(next);
}

export function clearExamNotes(): void {
  current = EMPTY;
  clearPref(KEY);
  listeners.forEach((listener) => listener());
}
