import { useSyncExternalStore } from 'react';

import { getPref, setPref } from './storage';

/**
 * Developer mode (21 december 2026), op vraag van wie aan de app werkt: tijdens het studeren
 * verbergt Blokken alles behalve je werf (de instellingen, Mijn Leuven, de winkel, de
 * verzameling), en dan kon je niets nakijken terwijl je zelf zat te blokken. Met developer mode
 * blijft dat onder je werf staan.
 *
 * Aan en uit door zeven keer op de versie onderaan Meer › Profiel te tikken. Het staat op het
 * toestel en beslist niets: het toont enkel wat je zonder lopende teller ook ziet, en de server
 * blijft elke regel zelf nakijken.
 */
const PREF = 'dev.mode';
const listeners = new Set<() => void>();

export function isDevMode(): boolean {
  return getPref(PREF) === '1';
}

export function setDevMode(on: boolean): void {
  setPref(PREF, on ? '1' : '0');
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useDevMode(): boolean {
  return useSyncExternalStore(subscribe, isDevMode, isDevMode);
}
