import { useSyncExternalStore } from 'react';

/**
 * Wat je wil gaan studeren, doorgegeven aan Studies › Blokken (december 2026): een tik
 * op de timer bij een taak in de blokkalender of op Home zet daar het vak en de taak
 * al klaar. Enkel in het geheugen; het vervalt zodra je begint.
 */
export type NextStudy = { subject: string; task: string | null };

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
