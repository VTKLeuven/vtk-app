import { useSyncExternalStore } from 'react';

import { getPref, setPref } from './storage';

/**
 * Hoe Home bij jou staat (december 2026): de volgorde van "Voor jou" en welke
 * tegels er onder "Snel naar" staan, in welke volgorde. Op het toestel, zoals de
 * snelknop in de kop.
 */

/**
 * De blokken van "Voor jou". `examens` (december 2026): wie van je groepen vandaag of morgen
 * examen heeft. `blok` is je dag uit de blokkalender (enkel in de blok), `taken` alles wat de
 * server als taak stuurt (tickets, shiften, ...).
 */
export const FOR_YOU_KEYS = ['examens', 'blok', 'trein', 'broodjes', 'taken', 'bakske', 'bib'] as const;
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
/** Wat je onder "Voor jou" verborg. Apart van de volgorde, zodat een blok dat later bijkomt gewoon verschijnt. */
const FOR_YOU_HIDDEN_PREF = 'home-voor-jou-verborgen';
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
        // Een blok dat er later bijkwam, valt niet weg: het staat op zijn plaats uit de
        // standaardvolgorde (de examens bovenaan), na wat daar al voor stond.
        if (complete) {
          for (const key of allowed) {
            if (value.includes(key)) continue;
            const before = allowed.slice(0, allowed.indexOf(key)).filter((other) => value.includes(other));
            const at = before.length === 0 ? 0 : value.indexOf(before[before.length - 1]) + 1;
            value.splice(at, 0, key);
          }
        }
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
const readForYouHidden = () => readList(FOR_YOU_HIDDEN_PREF, FOR_YOU_KEYS, [], false);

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

/** De blokken die je onder "Voor jou" verborg. */
export function useForYouHidden(): ForYouKey[] {
  return useSyncExternalStore(subscribe, readForYouHidden);
}

/** Wat er onder "Voor jou" staat en wat je er weghaalde, allebei in volgorde. */
export function useForYouShown(): { shown: ForYouKey[]; hidden: ForYouKey[] } {
  const order = useForYouOrder();
  const gone = useForYouHidden();
  return { shown: order.filter((key) => !gone.includes(key)), hidden: order.filter((key) => gone.includes(key)) };
}

/**
 * Wat er onder "Voor jou" staat, in volgorde (`shown`); de rest wordt verborgen en
 * schuift achteraan in de volgorde, zodat het daar terugkomt als je het weer toevoegt.
 */
export function setForYouShown(shown: ForYouKey[]): void {
  const hidden = FOR_YOU_KEYS.filter((key) => !shown.includes(key));
  setPref(FOR_YOU_HIDDEN_PREF, JSON.stringify(hidden));
  write(FOR_YOU_PREF, [...shown, ...hidden]);
}

/** De tegels die je onder "Snel naar" zet, in hun volgorde. */
export function useQuickLinks(): QuickKey[] {
  return useSyncExternalStore(subscribe, readQuick);
}

export function setQuickLinks(keys: QuickKey[]): void {
  write(QUICK_PREF, keys);
}

// ── De ronde knop in de kop ─────────────────────────────────────────────────

const SHORTCUT_PREF = 'home-snelknop';
/** Gezet zodra je één keer gekozen hebt: dan weet je het, en gaat het potloodje weg. */
const SHORTCUT_SEEN_PREF = 'home-snelknop-gezien';

/** Wat de ronde knop in de kop van Home opent; `null` zolang je niets koos. */
export function useHomeShortcut(): string | null {
  return useSyncExternalStore(subscribe, () => getPref(SHORTCUT_PREF));
}

export function useHomeShortcutSeen(): boolean {
  return useSyncExternalStore(subscribe, () => getPref(SHORTCUT_SEEN_PREF) === '1');
}

export function setHomeShortcut(key: string): void {
  setPref(SHORTCUT_PREF, key);
  markHomeShortcutSeen();
}

export function markHomeShortcutSeen(): void {
  setPref(SHORTCUT_SEEN_PREF, '1');
  listeners.forEach((listener) => listener());
}
