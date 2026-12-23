import { useSyncExternalStore } from 'react';

import { clearPref, getPref, setPref, watchPrefs } from '../storage';

/**
 * Waar je gebleven was, per vak (december 2026): één regel die je na een sessie schrijft
 * ("H4, oefening 12"), en die er weer staat als je aan dat vak verdergaat. Enkel op het
 * toestel, herkend aan de naam van het vak, en weg bij het uitloggen.
 */
const KEY = 'blok.gebleven';
export const LEFT_OFF_LENGTH = 120;
/** Zoveel vakken onthoudt het toestel; het oudste valt weg. */
const MAX = 40;

type Notes = Record<string, { text: string; at: number }>;
const EMPTY: Notes = {};

const listeners = new Set<() => void>();
let current: Notes | null = null;

// Een sessie bewaart hoogstens zestig tekens van een vak; de blokkalender kent de volle naam.
const keyOf = (subject: string) => subject.trim().toLowerCase().slice(0, 60).trim();

function read(): Notes {
  if (current) return current;
  try {
    const stored = JSON.parse(getPref(KEY) ?? 'null') as Record<string, { text?: unknown; at?: unknown }> | null;
    current = Object.fromEntries(
      Object.entries(stored ?? {}).flatMap(([key, value]) =>
        typeof value?.text === 'string' && typeof value.at === 'number' ? [[key, { text: value.text, at: value.at }]] : [],
      ),
    );
  } catch {
    current = EMPTY;
  }
  return current;
}

// In de browser kan een ander tabblad intussen iets bewaard hebben.
watchPrefs(KEY, () => {
  current = null;
  listeners.forEach((listener) => listener());
});

/** Zoals `useLeftOff`, buiten het tekenen. */
export const leftOffOf = (subject: string): string | null => read()[keyOf(subject)]?.text ?? null;

/** Een lege regel haalt ze weg. */
export function saveLeftOff(subject: string, text: string): void {
  const key = keyOf(subject);
  if (!key) return;
  const clean = text.trim().slice(0, LEFT_OFF_LENGTH);
  const { [key]: old, ...rest } = read();
  if ((old?.text ?? '') === clean) return;
  const next = clean ? { ...rest, [key]: { text: clean, at: Date.now() } } : rest;
  current = Object.fromEntries(
    Object.entries(next)
      .sort(([, a], [, b]) => b.at - a.at)
      .slice(0, MAX),
  );
  setPref(KEY, JSON.stringify(current));
  listeners.forEach((listener) => listener());
}

/** Waar je bij elk vak bleef; geef de naam van het vak aan de functie die je krijgt. */
export function useLeftOff(): (subject: string) => string | null {
  const notes = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    read,
  );
  return (subject) => notes[keyOf(subject)]?.text ?? null;
}

export function clearLeftOff(): void {
  current = EMPTY;
  clearPref(KEY);
  listeners.forEach((listener) => listener());
}
