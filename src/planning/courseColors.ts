import { useSyncExternalStore } from 'react';

import { getPref, setPref } from '../storage';
import { LESSON_COLORS, PLANNING, type LessonLook } from '../theme/tokens';
import type { Tone } from './grid';

/**
 * Een eigen kleur per vak in je lessenrooster (intake #50, 21 december 2026: "zoals bij
 * Quivr"). Zonder keuze krijgt een les de kleur van haar soort (hoorcollege, practicum of
 * oefenzitting, de rest), zoals op Burgieclan. Kies je een kleur, dan krijgt elke les van dat
 * vak ze, in de week, bij je lessen op Home en in het blad van de les.
 *
 * Alles staat op het toestel, zoals je favorieten in de Alma: de site en Burgieclan kennen je
 * kleuren niet. Een vak herkennen we aan zijn sleutel uit de planning (`session.subject`).
 */

const KEY = 'planning.vakkleuren';

type Colours = Record<string, number>;

let current: Colours = read();
const listeners = new Set<() => void>();

function read(): Colours {
  try {
    const raw = getPref(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Colours = {};
    for (const [subject, index] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof index === 'number' && index >= 0 && index < LESSON_COLORS.length) out[subject] = index;
    }
    return out;
  } catch {
    return {};
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** De gekozen kleuren, en een nieuwe waarde zodra er een verandert. */
export function useCourseColours(): Colours {
  return useSyncExternalStore(subscribe, () => current);
}

/** `null` zet het vak terug op de kleur van de soort. */
export function setCourseColour(subject: string, index: number | null): void {
  const next = { ...current };
  if (index === null) delete next[subject];
  else next[subject] = index;
  current = next;
  setPref(KEY, JSON.stringify(next));
  for (const listener of listeners) listener();
}

/** De kleur van een les: die van haar vak als je er een koos, anders die van haar soort. */
export function lessonLook(colours: Colours, subject: string | null | undefined, tone: Tone): LessonLook {
  const index = subject ? colours[subject] : undefined;
  if (index !== undefined) return LESSON_COLORS[index];
  return TONE_LOOK[tone];
}

export const TONE_LOOK: Record<Tone, LessonLook> = {
  lecture: { bg: PLANNING.lectureBg, border: PLANNING.lectureBorder, text: PLANNING.lectureText, title: PLANNING.lectureTitle, fill: PLANNING.lectureFill },
  practice: { bg: PLANNING.practiceBg, border: PLANNING.practiceBorder, text: PLANNING.practiceText, title: PLANNING.practiceTitle, fill: PLANNING.practiceFill },
  other: { bg: PLANNING.otherBg, border: PLANNING.otherBorder, text: PLANNING.otherText, title: PLANNING.otherTitle, fill: PLANNING.otherFill },
};
