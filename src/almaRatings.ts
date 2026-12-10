import { useSyncExternalStore } from 'react';
import { Alert } from 'react-native';

import type { AppAlmaDish, AppAlmaRating, AppAlmaRestaurant } from './api/contract';
import { rateAlmaDish } from './api/endpoints';
import { messageFor } from './api/useResource';
import { t } from './i18n';
import { getPref, setPref } from './storage';

/**
 * Scores voor Alma-gerechten (december 2026): 1 tot 5 sterren in het blad onder
 * de foto, en het gemiddelde in het menu. Wat te scoren valt, tot wanneer en wat
 * het gemiddelde is, beslist de server (`lib/alma/ratings.ts` op de site); hier
 * staat enkel wat je net gaf, tot het menu opnieuw binnenkomt.
 *
 * Een score staat meteen op het scherm en gaat dan naar de server. Lukt dat niet,
 * dan valt ze terug op wat er stond en zegt de app waarom.
 */

/** Wat je in deze sessie scoorde, per gerecht (`rating.key`): het antwoord van de server, of je keuze tot dat er is. */
const overrides = new Map<string, AppAlmaRating>();
const listeners = new Set<() => void>();
let version = 0;

function emit() {
  version += 1;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Hertekent wie scores toont zodra er een verandert. */
export function useAlmaRatingsVersion(): number {
  return useSyncExternalStore(subscribe, () => version);
}

/** De stand van een gerecht: wat je net gaf, anders wat de server bij het menu zette. */
export function ratingOf(dish: AppAlmaDish): AppAlmaRating | null {
  if (!dish.rating) return null;
  return overrides.get(dish.rating.key) ?? dish.rating;
}

/** Een woord bij elk aantal sterren. */
export const RATING_WORDS = [
  '',
  t('Niet lekker', 'Not good'),
  t('Matig', 'So-so'),
  t('Oké', 'Okay'),
  t('Lekker', 'Tasty'),
  t('Topgerecht', 'Excellent'),
];

/** "4,6" of "4.6", zoals een gemiddelde in de taal van de app staat. */
export function formatRating(value: number): string {
  return t(value.toFixed(1).replace('.', ','), value.toFixed(1));
}

/** Een score geven (1 tot 5) of wissen (0) voor het menu van `date` in `restaurant`. */
export async function rateDish(
  restaurant: AppAlmaRestaurant['slug'],
  date: string,
  dish: AppAlmaDish,
  score: number,
): Promise<void> {
  const before = ratingOf(dish);
  if (!before) return;
  overrides.set(before.key, { ...before, mine: score === 0 ? null : score });
  emit();
  try {
    const next = await rateAlmaDish({ restaurant, date, dishId: dish.id, score });
    overrides.set(before.key, next);
    emit();
  } catch (error) {
    overrides.set(before.key, before);
    emit();
    Alert.alert(t('Je score is niet bewaard', 'Your rating was not saved'), messageFor(error instanceof Error ? error : null));
  }
}

/**
 * De uitleg boven het menu (10 december 2026, optie 4 uit
 * https://claude.ai/artifact/1jAHLUrBLUCguraZLeWuen): dat een tik op een gerecht de
 * foto opent en dat je daar scoort. Eén keer: weg na "Begrepen" of na de eerste tik
 * op een gerecht, en dat op alle dagen tegelijk, want de pager tekent er meer dan één.
 */
const HINT_PREF = 'alma.scoreHintSeen';
let hintSeen: boolean | null = null;

function isHintSeen(): boolean {
  if (hintSeen === null) hintSeen = getPref(HINT_PREF) !== null;
  return hintSeen;
}

/** Of de uitleg over scoren nog moet komen. */
export function useScoreHint(): boolean {
  return !useSyncExternalStore(subscribe, isHintSeen);
}

export function dismissScoreHint(): void {
  if (isHintSeen()) return;
  hintSeen = true;
  setPref(HINT_PREF, '1');
  listeners.forEach((listener) => listener());
}
