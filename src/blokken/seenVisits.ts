import { useMemo, useSyncExternalStore } from 'react';

import type { AppStudyNote } from '../api/contract';
import { getPref, setPref } from '../storage';

/**
 * Welke bezoekjes op je eiland je al zag (29 december 2026), zodat de knop op Mijn Leuven opvalt zolang er een
 * nieuw is. Op het toestel: de site weet enkel dat iets er ligt. Een bezoekje staat er hoogstens een week, dus een
 * korte lijst volstaat.
 */
const PREF = 'blokken.visits.seen';
const KEEP = 200;
const listeners = new Set<() => void>();

const read = () => getPref(PREF) ?? '';
const idsOf = (stored: string) => stored.split(',').filter(Boolean);

export function markVisitsSeen(notes: AppStudyNote[]): void {
  const seen = idsOf(read());
  const added = notes.map((note) => note.id).filter((id) => !seen.includes(id));
  if (added.length === 0) return;
  setPref(PREF, [...seen, ...added].slice(-KEEP).join(','));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** De bezoekjes die je nog niet zag. */
export function useNewVisits(notes: AppStudyNote[] | undefined): AppStudyNote[] {
  const stored = useSyncExternalStore(subscribe, read, read);
  return useMemo(() => {
    const seen = new Set(idsOf(stored));
    return (notes ?? []).filter((note) => !seen.has(note.id));
  }, [notes, stored]);
}
