import { useSyncExternalStore } from 'react';

import type { AppLibrary } from './api/contract';
import { clearPref, getPref, setPref } from './storage';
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

/** Je favoriete bib, buiten React (de meldingen). */
export function favoriteLibrary(): string {
  return read();
}

/** De afkorting van je favoriete bib ("cba"); Home tekent opnieuw wanneer ze wijzigt. */
export function useFavoriteLibrary(): string {
  return useSyncExternalStore(subscribe, read);
}

export function setFavoriteLibrary(id: string): void {
  setPref(KEY, id);
  listeners.forEach((listener) => listener());
}

/** De locatie van elke bib in KURT, voor wanneer de lijst van de site nog niet binnen is. */
const KURT_LOCATIONS: Record<string, number> = {
  cba: 1,
  agora: 10,
  mgas: 2,
  lbib: 3,
  fbib: 9,
  rbib: 26,
  gbib: 11,
  ebib: 7,
  pbib: 16,
  sbib: 12,
};

export type LibraryZone = { id: number; name: string };

/**
 * De zalen van elke bib in KURT (`/zone/<nr>`), met de namen zoals KURT ze
 * gebruikt. De bibliotheek Wijsbegeerte (FBIB) heeft geen aparte zalen; Maurits
 * Sabbe (GBIB) heeft er één, en die opent dan altijd. Wijzigt KU Leuven iets aan
 * KURT, dan moet deze lijst mee.
 */
export const LIBRARY_ZONES: Record<string, LibraryZone[]> = {
  cba: [
    { id: 11, name: 'Boekenzaal' },
    { id: 8, name: 'Kelder' },
    { id: 13, name: 'Le Ville-zaal' },
    { id: 10, name: 'Leeszaal' },
    { id: 14, name: 'Zolder' },
    { id: 9, name: 'Tulp 0' },
    { id: 12, name: 'Tulp 1' },
  ],
  mgas: [
    { id: 35, name: 'Back' },
    { id: 36, name: 'Flex' },
    { id: 33, name: 'Inkom' },
    { id: 34, name: 'Leeszaal' },
  ],
  agora: [
    { id: 1, name: 'Silent Study 1' },
    { id: 2, name: 'Silent Study 2' },
  ],
  lbib: [
    { id: 15, name: 'Floor 0' },
    { id: 16, name: 'Floor 2' },
    { id: 17, name: 'Floor 3' },
    { id: 18, name: 'Floor 4' },
    { id: 19, name: 'Floor 5' },
    { id: 20, name: 'Floor 6' },
    { id: 21, name: 'Floor 7' },
  ],
  fbib: [],
  rbib: [
    { id: 24, name: 'Zaal 1A' },
    { id: 25, name: 'Zaal 1B' },
    { id: 27, name: 'Zaal 2A' },
    { id: 28, name: 'Zaal 2B' },
    { id: 29, name: 'Zaal 2C' },
  ],
  gbib: [{ id: 79, name: 'Leeszaal' }],
  ebib: [
    { id: 38, name: 'Deloitte' },
    { id: 37, name: 'Flexispace' },
    { id: 41, name: 'Kelder' },
    { id: 40, name: 'Quiet Study' },
    { id: 39, name: 'Reslab' },
  ],
  pbib: [
    { id: 22, name: 'Ground floor' },
    { id: 23, name: 'Kelder' },
  ],
  sbib: [
    { id: 49, name: 'Anthropology room' },
    { id: 48, name: 'Communication room' },
    { id: 50, name: 'Economics room' },
    { id: 52, name: 'Political Science' },
    { id: 51, name: 'Psychology room' },
  ],
};

const ZONE_KEY = (library: string) => `bib-zaal:${library}`;

function readZone(library: string): number | null {
  const zones = LIBRARY_ZONES[library] ?? [];
  // Eén zaal: die is het altijd.
  if (zones.length === 1) return zones[0].id;
  const stored = Number(getPref(ZONE_KEY(library)));
  return zones.some((zone) => zone.id === stored) ? stored : null;
}

/** Je favoriete zaal in een bib, of `null` als je er geen koos. */
export function useFavoriteZone(library: string): number | null {
  return useSyncExternalStore(subscribe, () => readZone(library));
}

export function favoriteZone(library: string): LibraryZone | null {
  const id = readZone(library);
  return LIBRARY_ZONES[library]?.find((zone) => zone.id === id) ?? null;
}

/** Kiest een zaal; `null` zet ze weer op de bib zelf. */
export function setFavoriteZone(library: string, zone: number | null): void {
  if (zone === null) clearPref(ZONE_KEY(library));
  else setPref(ZONE_KEY(library), String(zone));
  listeners.forEach((listener) => listener());
}

/**
 * Waar KURT opent voor een bib: je favoriete zaal als je er een koos, anders de
 * bib zelf (van de site, of uit de lijst hierboven).
 */
export function kurtLinkFor(library: string, kurtUrl?: string): string {
  const zone = readZone(library);
  if (zone !== null) return `${KURT_URL}zone/${zone}`;
  if (kurtUrl) return kurtUrl;
  const location = KURT_LOCATIONS[library];
  return location ? `${KURT_URL}locations/${location}` : KURT_URL;
}

/** KURT voor een bib en eventueel een zaal, zonder naar je favorieten te kijken. */
export function kurtPlaceUrl(library: string, zone: number | null): string {
  if (zone !== null) return `${KURT_URL}zone/${zone}`;
  const location = KURT_LOCATIONS[library];
  return location ? `${KURT_URL}locations/${location}` : KURT_URL;
}

/** Luistert naar een andere favoriete bib of zaal, buiten React (de meldingen). */
export function onLibraryPrefsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Hoe vol, als breuk van 0 tot 1; `null` wanneer niet bekend of gesloten. */
export function fillOf(library: AppLibrary): number | null {
  if (!library.openNow || library.occupancy === null || !library.capacity) return null;
  return Math.min(1, library.occupancy / library.capacity);
}

/** Ouder dan dit zegt een bezetting niets meer: dan toont de app ze niet, ook niet even. */
const OCCUPANCY_MAX_AGE_MS = 10 * 60_000;

export function occupancyIsRecent(savedAt: number | null): boolean {
  return savedAt !== null && Date.now() - savedAt < OCCUPANCY_MAX_AGE_MS;
}

/** De bibs, zonder bezetting als die niet recent is, en zonder de dagen die voorbij zijn. */
export function currentLibraries(libraries: AppLibrary[], recent: boolean, today: string): AppLibrary[] {
  return libraries.map((library) => ({
    ...library,
    occupancy: recent ? library.occupancy : null,
    days: library.days?.filter((day) => day.date >= today),
  }));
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

/**
 * Een eigen foto voor een bib, in de plaats van die van bib.kuleuven.be. De
 * foto van de CBA daar is de leeszaal, die op een kleine kaart niet als "de bib
 * op Arenberg" leest; de gevel wel. Enkel het beeld: alles wat iets beslist,
 * blijft van de server.
 */
const LOCAL_PHOTOS: Record<string, number> = {
  cba: require('../assets/bib/cba.jpg'),
};

/** De foto bij een bib: een eigen foto, anders die van de server, anders `null`. */
export function libraryPhoto(library: AppLibrary): number | { uri: string } | null {
  const local = LOCAL_PHOTOS[library.id];
  if (local) return local;
  return library.imageUrl ? { uri: library.imageUrl } : null;
}
