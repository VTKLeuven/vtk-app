import { useSyncExternalStore } from 'react';

import { getPref, setPref } from './storage';

/**
 * Hoe Home bij jou staat (december 2026): de volgorde van "Voor jou" en welke
 * tegels er onder "Snel naar" staan, in welke volgorde. Op het toestel, zoals de
 * snelknop in de kop.
 */

/** De blokken van "Voor jou". `taken` is alles wat de server als taak stuurt (tickets, shiften, ...). */
export const FOR_YOU_KEYS = ['trein', 'broodjes', 'taken', 'bakske', 'bib'] as const;
export type ForYouKey = (typeof FOR_YOU_KEYS)[number];

/** De tegels die onder "Snel naar" kunnen staan; de eerste zes staan er standaard. */
export const QUICK_KEYS = [
  'shiften',
  'fotos',
  'media',
  'cursusdienst',
  'theokot',
  'treinen',
  'alma',
  'lokalen',
  'bib',
  'piano',
  'spelen',
] as const;
export type QuickKey = (typeof QUICK_KEYS)[number];
export const QUICK_DEFAULT: QuickKey[] = ['shiften', 'fotos', 'media', 'cursusdienst', 'theokot', 'treinen'];

const FOR_YOU_PREF = 'home-voor-jou';
const QUICK_PREF = 'home-snel-naar';

const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; value: string[] }>();

function readList<T extends string>(pref: string, allowed: readonly T[], fallback: readonly T[], complete: boolean): T[] {
  const raw = getPref(pref);
  const hit = cache.get(pref);
  if (hit && hit.raw === raw) return hit.value as T[];
  let value: T[] = [...fallback];
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const known = parsed.filter((key): key is T => (allowed as readonly string[]).includes(key as string));
        value = [...new Set(known)];
        // Een blok dat er later bijkwam, staat onderaan en valt niet weg.
        if (complete) for (const key of allowed) if (!value.includes(key)) value.push(key);
      }
    } catch {
      value = [...fallback];
    }
  }
  cache.set(pref, { raw, value });
  return value;
}

const readForYou = () => readList(FOR_YOU_PREF, FOR_YOU_KEYS, FOR_YOU_KEYS, true);
const readQuick = () => readList(QUICK_PREF, QUICK_KEYS, QUICK_DEFAULT, false);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function write(pref: string, value: string[]) {
  setPref(pref, JSON.stringify(value));
  listeners.forEach((listener) => listener());
}

export function useForYouOrder(): ForYouKey[] {
  return useSyncExternalStore(subscribe, readForYou);
}

export function setForYouOrder(order: ForYouKey[]): void {
  write(FOR_YOU_PREF, order);
}

/** De tegels die je onder "Snel naar" zet, in hun volgorde. */
export function useQuickLinks(): QuickKey[] {
  return useSyncExternalStore(subscribe, readQuick);
}

export function setQuickLinks(keys: QuickKey[]): void {
  write(QUICK_PREF, keys);
}
