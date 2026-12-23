import { useSyncExternalStore } from 'react';

import { clearPref, getPref, setPref } from './storage';

/**
 * De documenten van Burgieclan die je het laatst opende, enkel op dit toestel (december 2026).
 * In de blok is dat telkens dezelfde samenvatting: de laatste drie staan boven "Jouw vakken",
 * en het bestand van elk document in deze lijst blijft bewaard (`documentFiles.ts`). Weg bij
 * het uitloggen, zoals de laatste zoektermen.
 */
export type RecentDocument = { id: number; name: string; course: string };

const KEY = 'recent_documents';
/** Zoveel onthouden we er; het scherm toont er drie. */
const MAX = 12;
export const RECENT_SHOWN = 3;

const listeners = new Set<() => void>();
let current: RecentDocument[] | null = null;

const isDocument = (value: unknown): value is RecentDocument => {
  const item = value as RecentDocument | null;
  return typeof item?.id === 'number' && typeof item.name === 'string' && typeof item.course === 'string';
};

export function recentDocuments(): RecentDocument[] {
  if (current) return current;
  try {
    const stored: unknown = JSON.parse(getPref(KEY) ?? '[]');
    current = Array.isArray(stored) ? stored.filter(isDocument) : [];
  } catch {
    current = [];
  }
  return current;
}

function changed(next: RecentDocument[]): void {
  current = next;
  listeners.forEach((listener) => listener());
}

export function rememberDocument(document: RecentDocument): void {
  const next = [document, ...recentDocuments().filter((item) => item.id !== document.id)].slice(0, MAX);
  setPref(KEY, JSON.stringify(next));
  changed(next);
}

export function clearRecentDocuments(): void {
  clearPref(KEY);
  changed([]);
}

export function useRecentDocuments(): RecentDocument[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    recentDocuments,
    recentDocuments,
  );
}
