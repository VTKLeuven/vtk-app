import * as Notifications from 'expo-notifications';
import { useSyncExternalStore } from 'react';

import type { AppAlma, AppAlmaDish, AppAlmaRestaurant, AppLocale } from './api/contract';
import { fetchAlma } from './api/endpoints';
import { almaRotates, isExtra } from './alma';
import { brusselsInstant } from './brussels';
import { IS_EN, LANG, t } from './i18n';
import { cancelLocalNotifications, scheduleLocalNotification } from './localNotifications';
import { getPref, setPref } from './storage';

/**
 * Je favoriete gerechten in de Alma (december 2026). Sinds 10 december 2026 is het
 * een bel en geen ster meer: de ster is nu een score (`src/almaRatings.ts`). In de
 * code heet het nog een ster. Een ster naast een warm
 * gerecht of een soep op het Alma-scherm, en staat dat gerecht later weer op het
 * menu, dan krijg je die ochtend een melding (onder Meldingen › Alma, standaard aan).
 *
 * Enkel wat wisselt, krijgt een ster: de warme maaltijden en de soep. De broodjes,
 * de drank en het ontbijt staan er elke dag; een ster daarop gaf elke dag een
 * melding.
 *
 * Alles staat op het toestel, zoals de bibmeldingen: de site kent je favorieten
 * niet. Een gerecht herkennen we aan zijn naam, want de id van alma.be geldt maar
 * voor één menu op één dag. De naam is die in je taal: wie van taal wisselt,
 * zet zijn sterren opnieuw.
 *
 * Plannen gebeurt bij het openen van Home en na elke ster, voor de komende
 * dagen met een menu. Daarvoor vraagt de app die menu's op, hoogstens om de zes
 * uur. Een tik op de melding opent de Alma op die dag (`data.path`, zoals een
 * pushbericht; zie `app/_layout.tsx`).
 */

export type AlmaFavorite = {
  key: string;
  /** De naam zoals hij op het menu stond, zonder het puntje of de maat erachter. */
  name: string;
  /** Alma zet de vegan versie van een gerecht er met een punt achter. */
  vegan: boolean;
};

export type AlmaFavorites = { favorites: AlmaFavorite[]; notify: boolean };

const FAVORITES_KEY = 'alma-favorieten';
const NOTIFY_KEY = 'alma-melding';
const SYNCED_KEY = 'alma-melding-gepland';
const WARNED_KEY = 'alma-melding-gevraagd';
const ID_PREFIX = 'alma-favoriet-';

/** De melding komt om 10:30, voor de middag. */
const NOTIFY_AT = 10 * 60 + 30;
/** Zoveel dagen met een menu vooruit. Alma zet ongeveer twee weken online. */
const DAYS = 8;
/** Zo lang blijven de opgevraagde menu's goed, en zo vaak vraagt Home ze opnieuw. */
const FRESH_MS = 6 * 60 * 60 * 1000;

/** Een gerecht los van de schrijfwijze: geen hoofdletters, geen maat zoals "(G)". */
function baseName(name: string): string {
  return name
    .trim()
    .replace(/[.\s]+$/, '')
    .replace(/\s*\([A-Za-z]{1,2}\)$/, '')
    .replace(/[.\s]+$/, '');
}

function isVegan(name: string): boolean {
  return /\.\s*$/.test(name);
}

/** Dezelfde sleutel voor "Romige tomatensoep (G)" en "Romige tomatensoep (K)", niet voor de vegan versie. */
export function dishKey(name: string): string {
  const key = baseName(name).replace(/\s+/g, ' ').toLowerCase();
  return isVegan(name) ? `${key} .` : key;
}

/** Of dit gerecht een ster kan krijgen: wat wisselt, en geen gratis extra. */
export function canFavorite(sectionTitle: string, dish: AppAlmaDish): boolean {
  return almaRotates(sectionTitle) && !isExtra(dish);
}

const listeners = new Set<() => void>();
let snapshot: AlmaFavorites = read();

function readFavorites(): AlmaFavorite[] {
  try {
    const parsed: unknown = JSON.parse(getPref(FAVORITES_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AlmaFavorite =>
        typeof item?.key === 'string' && typeof item?.name === 'string' && typeof item?.vegan === 'boolean',
    );
  } catch {
    return [];
  }
}

function read(): AlmaFavorites {
  return { favorites: readFavorites(), notify: getPref(NOTIFY_KEY) !== '0' };
}

function emit(): void {
  snapshot = read();
  listeners.forEach((listener) => listener());
}

export function useAlmaFavorites(): AlmaFavorites {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
  );
}

/** Zet de ster op een gerecht of haalt ze eraf. Geeft terug of ze er nu op staat. */
export function toggleAlmaFavorite(dish: Pick<AppAlmaDish, 'name'>): boolean {
  const key = dishKey(dish.name);
  const current = snapshot.favorites;
  const starred = current.some((item) => item.key === key);
  const next = starred
    ? current.filter((item) => item.key !== key)
    : [...current, { key, name: baseName(dish.name), vegan: isVegan(dish.name) }];
  setPref(FAVORITES_KEY, JSON.stringify(next));
  emit();
  syncSoon();
  return !starred;
}

export function removeAlmaFavorite(key: string): void {
  setPref(FAVORITES_KEY, JSON.stringify(snapshot.favorites.filter((item) => item.key !== key)));
  emit();
  syncSoon();
}

export function setAlmaNotify(notify: boolean): void {
  setPref(NOTIFY_KEY, notify ? '1' : '0');
  emit();
  syncSoon();
}

/**
 * Of we iemand al eens zeiden dat meldingen uit staan. Op iOS vraagt het systeem
 * maar één keer; daarna zou elke ster dezelfde uitleg opnieuw tonen.
 */
export function warnedOnce(): boolean {
  if (getPref(WARNED_KEY) === '1') return true;
  setPref(WARNED_KEY, '1');
  return false;
}

/** De menu's van de laatste keer, zodat een ster geen nieuwe vragen stuurt. */
let menus: { locale: AppLocale; at: number; days: AppAlma[] } | null = null;
let queue: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | null = null;

/** Na een ster even wachten: wie er drie na elkaar zet, plant maar één keer. */
function syncSoon(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncAlmaReminders({ changed: true });
  }, 1500);
}

/**
 * Plant de meldingen voor de komende dagen met een menu, en haalt de oude weg.
 * Bij het openen van Home gebeurt dat hoogstens om de zes uur; na een ster of een
 * andere keuze altijd (`changed`), met de menu's die er al zijn.
 */
export function syncAlmaReminders(options: { changed?: boolean } = {}): Promise<void> {
  queue = queue.then(() => sync(options.changed ?? false)).catch((error) => {
    // Plannen mag Home nooit meenemen; de volgende keer probeert opnieuw.
    console.warn('Alma-meldingen plannen mislukte', error);
  });
  return queue;
}

async function sync(changed: boolean): Promise<void> {
  const locale: AppLocale = LANG;
  const { favorites, notify } = snapshot;
  if (favorites.length === 0 || !notify || !(await Notifications.getPermissionsAsync()).granted) {
    // Enkel opruimen als er iets gepland stond: zonder favorieten kost Home dan niets.
    if (getPref(SYNCED_KEY)) {
      await cancelLocalNotifications(ID_PREFIX);
      setPref(SYNCED_KEY, '');
    }
    return;
  }

  const fresh = menus !== null && menus.locale === locale && Date.now() - menus.at < FRESH_MS;
  if (!changed) {
    // Wat de vorige keer gepland werd, ook voor een nieuwe start van de app, staat er nog.
    const [syncedLocale, syncedAt] = (getPref(SYNCED_KEY) ?? '').split(':');
    if (syncedLocale === locale && Date.now() - Number(syncedAt) < FRESH_MS) return;
  }
  const days = fresh && menus ? menus.days : await loadMenus(locale);
  if (days.length === 0) return;

  await cancelLocalNotifications(ID_PREFIX);
  const byKey = new Map(favorites.map((favorite) => [favorite.key, favorite]));
  const now = Date.now();
  for (const day of days) {
    const at = brusselsInstant(day.date, NOTIFY_AT);
    if (at.getTime() <= now) continue;
    const found = matches(day, byKey);
    if (found.length === 0) continue;
    await scheduleLocalNotification(`${ID_PREFIX}${day.date}`, at, message(found), {
      kind: 'alma-favoriet',
      path: `/alma?restaurant=${found[0].restaurants[0].slug}&dag=${day.date}`,
    });
  }
  setPref(SYNCED_KEY, `${locale}:${now}`);
}

/**
 * Vandaag en de volgende dagen met een menu, van alle Alma's, één na één: zo vraagt
 * dit nooit een hele reeks tegelijk aan de site. Een dag die niet lukt, valt weg.
 */
async function loadMenus(locale: AppLocale): Promise<AppAlma[]> {
  let first: AppAlma;
  try {
    first = await fetchAlma(locale, undefined, true);
  } catch {
    return [];
  }
  const dates = [...new Set(first.dates)].filter((date) => date > first.date).sort().slice(0, DAYS - 1);
  const days: AppAlma[] = [first];
  for (const date of dates) {
    try {
      days.push(await fetchAlma(locale, date, true));
    } catch {
      // Een volgende keer opnieuw.
    }
  }
  menus = { locale, at: Date.now(), days };
  return days;
}

type Found = { favorite: AlmaFavorite; restaurants: Pick<AppAlmaRestaurant, 'slug' | 'shortName'>[] };

/** Welke favorieten die dag op het menu staan, en waar. */
function matches(day: AppAlma, byKey: Map<string, AlmaFavorite>): Found[] {
  const found = new Map<string, Found>();
  for (const restaurant of day.restaurants) {
    if (restaurant.unavailable || restaurant.menuDate !== day.date) continue;
    for (const section of restaurant.menu) {
      for (const group of section.groups) {
        for (const dish of group.dishes) {
          if (!canFavorite(section.title, dish)) continue;
          const favorite = byKey.get(dishKey(dish.name));
          if (!favorite) continue;
          const entry = found.get(favorite.key) ?? { favorite, restaurants: [] };
          if (!entry.restaurants.some((item) => item.slug === restaurant.slug)) {
            entry.restaurants.push({ slug: restaurant.slug, shortName: restaurant.shortName });
          }
          found.set(favorite.key, entry);
        }
      }
    }
  }
  return [...found.values()];
}

/** "Alma 1, Alma 2 en Alma 3" */
function list(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} ${IS_EN ? 'and' : 'en'} ${names[names.length - 1]}`;
}

export function favoriteLabel(favorite: AlmaFavorite): string {
  return favorite.vegan ? `${favorite.name} (vegan)` : favorite.name;
}

function message(found: Found[]): { title: string; body: string } {
  const where = (entry: Found) => list(entry.restaurants.map((item) => item.shortName));
  if (found.length === 1) {
    const [entry] = found;
    return {
      title: t('Je favoriet staat op het menu', 'Your favourite is on the menu'),
      body: t(
        `${favoriteLabel(entry.favorite)}, vandaag in ${where(entry)}.`,
        `${favoriteLabel(entry.favorite)}, today at ${where(entry)}.`,
      ),
    };
  }
  const lines = found.map((entry) =>
    t(`${favoriteLabel(entry.favorite)} in ${where(entry)}`, `${favoriteLabel(entry.favorite)} at ${where(entry)}`),
  );
  return {
    title: t('Je favorieten staan op het menu', 'Your favourites are on the menu'),
    body: `${t('Vandaag', 'Today')}: ${lines.join('; ')}.`,
  };
}
