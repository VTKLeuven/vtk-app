import { useSyncExternalStore } from 'react';

import type { AppLibrary } from './api/contract';
import { getPref, setPref } from './storage';
import { t } from './i18n';

/**
 * Je favoriete bibliotheek: die staat op Home onder "Voor jou", met hoe vol ze
 * nu zit, en een tik opent ze rechtstreeks in KURT.
 *
 * Bewaard op het toestel, zoals de knop in de kop van Home. Standaard de
 * Campusbibliotheek Arenberg: daar zitten de meeste ingenieurs. Kiezen gebeurt
 * op het scherm Bibliotheken (`src/screens/bib.tsx`), met de ster.
 *
 * De bezetting zelf komt van de site (`/api/app/v1/bib`), die ze bij KU Leuven
 * Bibliotheken leest; de app praat nooit zelf met bib.kuleuven.be.
 */

const KEY = 'bib-favoriet';
export const DEFAULT_LIBRARY = 'cba';

/** Algemeen KURT, voor wanneer de lijst nog niet binnen is. */
export const KURT_URL = 'https://kurt3.ghum.kuleuven.be/';

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function read(): string {
  return getPref(KEY) ?? DEFAULT_LIBRARY;
}

/** De afkorting van je favoriete bib ("cba"); Home tekent opnieuw wanneer ze wijzigt. */
export function useFavoriteLibrary(): string {
  return useSyncExternalStore(subscribe, read);
}

export function setFavoriteLibrary(id: string): void {
  setPref(KEY, id);
  listeners.forEach((listener) => listener());
}

/** Hoe vol, als breuk van 0 tot 1; `null` wanneer niet bekend of gesloten. */
export function fillOf(library: AppLibrary): number | null {
  if (!library.openNow || library.occupancy === null || !library.capacity) return null;
  return Math.min(1, library.occupancy / library.capacity);
}

/** "312 van 700 plaatsen bezet", of `null` wanneer dat niet te zeggen is. */
export function occupancyLine(library: AppLibrary): string | null {
  if (fillOf(library) === null) return null;
  return t(
    `${library.occupancy} van ${library.capacity} plaatsen bezet`,
    `${library.occupancy} of ${library.capacity} seats taken`,
  );
}

/** "Open, tot 22:00" of "Gesloten, morgen 08:30". */
export function libraryStatusLine(library: AppLibrary): string {
  if (library.unavailable) return t('Bezetting niet beschikbaar', 'Occupancy unavailable');
  const { detail } = library;
  if (library.openNow) return t(`Open, ${detail}`, `Open, ${detail}`);
  // De hele week dicht: de server zegt dan enkel "gesloten".
  if (detail === 'gesloten' || detail === 'closed') return t('Gesloten', 'Closed');
  // "Uren niet bekend" is al een zin.
  if (/^\p{Lu}/u.test(detail)) return detail;
  return t(`Gesloten, ${detail}`, `Closed, ${detail}`);
}
