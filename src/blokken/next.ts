import { useSyncExternalStore } from 'react';

import { getPref, setPref } from '../storage';

/** Wat je op Blokken laatst koos, op het toestel. */
export const MODE_PREF = 'blok.mode';
export const BUILDING_PREF = 'blok.building';

/**
 * Wat je wil gaan studeren, doorgegeven aan Studies › Blokken (december 2026): een tik
 * op de timer bij een taak in de blokkalender of op Home zet daar het vak en de taak
 * al klaar. Enkel in het geheugen; het vervalt zodra je begint.
 */
export type NextStudy = { subject: string; task: string | null };

export const sameSubject = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Het vak waar een wens naar overschakelt, of `null`: hetzelfde vak, of een taak zonder vak. */
export const switchesTo = (wish: NextStudy, subject: string): string | null =>
  !wish.subject.trim() || sameSubject(wish.subject, subject) ? null : wish.subject;

/** Valt er bij een lopende teller iets te vragen? Niet voor hetzelfde vak met een taak die er al staat. */
export const asksSwitch = (wish: NextStudy, subject: string, tasks: { text: string }[]): boolean =>
  switchesTo(wish, subject) !== null || (Boolean(wish.task) && !tasks.some((task) => task.text === wish.task));

let next: NextStudy | null = null;
const listeners = new Set<() => void>();

export function setNextStudy(value: NextStudy | null): void {
  next = value;
  listeners.forEach((listener) => listener());
}

export function useNextStudy(): NextStudy | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => next,
  );
}

/**
 * Een gebouw klaarzetten vanuit de verzameling: Blokken opent er dan mee. Bij een stopwatch
 * kies je pas achteraf een gebouw, dus dan wordt het een timer.
 */
let wanted: { building: string } | null = null;

export function setNextBuilding(building: string): void {
  setPref(BUILDING_PREF, building);
  if (getPref(MODE_PREF) === 'stopwatch') setPref(MODE_PREF, 'timer');
  wanted = { building };
  listeners.forEach((listener) => listener());
}

/** Telkens een nieuw object, zodat hetzelfde gebouw een tweede keer kiezen ook telt. */
export function useNextBuilding(): { building: string } | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => wanted,
  );
}
