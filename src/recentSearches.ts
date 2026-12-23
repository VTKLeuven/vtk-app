import { useSyncExternalStore } from 'react';

import { clearPref, getPref, setPref } from './storage';

/**
 * De laatste zoektermen, enkel op dit toestel. Een term komt erbij wanneer je er ook
 * echt iets mee opent, niet bij elke letter: "gal" is geen zoekopdracht. Weg bij het
 * uitloggen (`signOut`) en met Wissen op het zoekscherm.
 */
const KEY = 'recent_searches';
const MAX = 5;

const listeners = new Set<() => void>();
let current: string[] | null = null;

function read(): string[] {
  if (current) return current;
  try {
    const stored: unknown = JSON.parse(getPref(KEY) ?? '[]');
    current = Array.isArray(stored) ? stored.filter((term): term is string => typeof term === 'string') : [];
  } catch {
    current = [];
  }
  return current;
}

function changed(next: string[]): void {
  current = next;
  listeners.forEach((listener) => listener());
}

export function rememberSearch(term: string): void {
  const clean = term.trim();
  if (clean.length < 2) return;
  const next = [clean, ...read().filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, MAX);
  setPref(KEY, JSON.stringify(next));
  changed(next);
}

export function clearSearches(): void {
  clearPref(KEY);
  changed([]);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRecentSearches(): string[] {
  return useSyncExternalStore(subscribe, read, read);
}
