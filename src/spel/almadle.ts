import { useSyncExternalStore } from 'react';

import { IS_EN, t } from '../i18n';
import { getPref, setPref } from '../storage';
import { externalOrigin } from '../layout';

/**
 * Almadle (december 2026): raad het Alma-gerecht van vandaag in zes beurten, zoals op
 * almadle.be (repo d1ff1cult0/Almadle, van Witse Panneels). Elke dag één gerecht,
 * hetzelfde als op de site, naast de quiz van de dag onder Spelen.
 *
 * Het gerecht en de lijst om uit te kiezen komen van almadle.be
 * (`/api/app/daily?date=`), de korrelige foto per beurt ook (`/api/image`). Je beurten
 * van vandaag staan op het toestel; een uitslag gaat naar de telling van Almadle
 * (`/api/track`), zonder iets over jou. Geen login nodig.
 *
 * De regels zijn die van de site (`lib/Almadle.tsx` daar): per gok vijf vakjes. Dieet en
 * koolhydraten juist of fout, de prijs juist of fout, de allergenen juist, deels of fout,
 * en de lengte van de naam juist, tot drie letters ernaast, of fout, met een pijl.
 */

const ORIGIN = 'https://almadle.be';
/** Voor `fetch`: op het web via app.vtk.be (`externalOrigin`); de foto blijft rechtstreeks. */
const API = externalOrigin(ORIGIN, 'almadle');

export type AlmadleDish = {
  id: number;
  name: string;
  diet: string;
  carb_source: string;
  price_student: number;
  allergens: string[];
};

export type AlmadleDay = { date: string; targetId: number; maxAttempts: number; dishes: AlmadleDish[] };

export async function fetchAlmadle(date: string): Promise<AlmadleDay> {
  // Geen technische melding op het scherm: een storingspagina in plaats van JSON, of geen netwerk.
  const failed = () => new Error(t('Almadle antwoordt niet. Probeer het straks opnieuw.', 'Almadle is not responding. Try again later.'));
  const body = await fetch(`${API}/api/app/daily?date=${encodeURIComponent(date)}`, { headers: { Accept: 'application/json' } })
    .then((response) => (response.ok ? (response.json() as Promise<AlmadleDay>) : null))
    .catch(() => null);
  if (!body || !Array.isArray(body.dishes) || !body.dishes.some((dish) => dish.id === body.targetId)) throw failed();
  return body;
}

/** De foto van vandaag, korreliger bij minder beurten; 10 is scherp. */
export function almadleImage(date: string, stage: number): string {
  return `${ORIGIN}/api/image?date=${encodeURIComponent(date)}&stage=${stage}`;
}

/** Een uitslag voor de telling van Almadle. Mag mislukken. */
export function trackAlmadle(result: 'started' | 'won' | 'lost', guesses: number, targetId: number, date: string): void {
  void fetch(`${API}/api/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'daily', result, guesses, targetId, seed: date }),
  }).catch(() => undefined);
}

/* ---------- Je beurten van vandaag ---------- */

type Progress = { date: string; guesses: number[]; result?: 'won' | 'lost' };

const KEY = 'almadle';
const listeners = new Set<() => void>();
let cached: { raw: string | null; value: Progress | null } | null = null;

function read(): Progress | null {
  const raw = getPref(KEY);
  if (cached && cached.raw === raw) return cached.value;
  let value: Progress | null = null;
  try {
    value = raw ? (JSON.parse(raw) as Progress) : null;
  } catch {
    value = null;
  }
  cached = { raw, value };
  return value;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Je gokken (id's) van `date`; leeg voor een andere dag. */
export function useAlmadleGuesses(date: string): number[] {
  const progress = useSyncExternalStore(subscribe, read);
  return progress?.date === date ? progress.guesses : EMPTY;
}

const EMPTY: number[] = [];

/** Of je vandaag al won of verloor; `null` zolang je speelt. */
export function useAlmadleDone(date: string): 'won' | 'lost' | null {
  const progress = useSyncExternalStore(subscribe, read);
  return progress?.date === date ? (progress.result ?? null) : null;
}

export function saveAlmadleGuesses(date: string, guesses: number[], result?: 'won' | 'lost'): void {
  const progress: Progress = { date, guesses, ...(result ? { result } : {}) };
  setPref(KEY, JSON.stringify(progress));
  listeners.forEach((listener) => listener());
}

/* ---------- De vakjes ---------- */

export type Verdict = 'correct' | 'close' | 'wrong';

export type AlmadleRow = {
  dish: AlmadleDish;
  diet: Verdict;
  carbs: Verdict;
  price: Verdict;
  allergens: Verdict;
  name: Verdict;
  /** Positief: je gok heeft een langere naam dan het gerecht. */
  nameDiff: number;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function compareDish(guess: AlmadleDish, target: AlmadleDish): AlmadleRow {
  const targetSet = new Set(target.allergens);
  const guessSet = new Set(guess.allergens);
  const matches = [...guessSet].filter((allergen) => targetSet.has(allergen)).length;
  const nameDiff = guess.name.length - target.name.length;
  return {
    dish: guess,
    diet: same(guess.diet, target.diet) ? 'correct' : 'wrong',
    carbs: same(guess.carb_source, target.carb_source) ? 'correct' : 'wrong',
    price: Math.abs(guess.price_student - target.price_student) < 0.005 ? 'correct' : 'wrong',
    allergens: matches === targetSet.size && matches === guessSet.size ? 'correct' : matches > 0 ? 'close' : 'wrong',
    name: nameDiff === 0 ? 'correct' : Math.abs(nameDiff) <= 3 ? 'close' : 'wrong',
    nameDiff,
  };
}

/** Zonder hoofdletters en accenten, voor het zoeken. */
export function searchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/* ---------- In het Engels ---------- */

/** Wat Almadle in het Nederlands schrijft; de naam van een gerecht blijft zoals in de Alma. */
const WORDS: Record<string, string> = {
  kip: 'Chicken',
  vegan: 'Vegan',
  vegetarisch: 'Vegetarian',
  vis: 'Fish',
  vlees: 'Meat',
  aardappel: 'Potato',
  brood: 'Bread',
  geen: 'None',
  granen: 'Grains',
  nacho: 'Nachos',
  pasta: 'Pasta',
  wrap: 'Wrap',
  ei: 'Egg',
  gluten: 'Gluten',
  melk: 'Milk',
  mosterd: 'Mustard',
  noten: 'Nuts',
  pindanoten: 'Peanuts',
  schaaldieren: 'Shellfish',
  selderij: 'Celery',
  sesam: 'Sesame',
  soya: 'Soy',
  sulfiet: 'Sulphite',
};

export function word(value: string): string {
  const trimmed = value.trim();
  if (!IS_EN) return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return WORDS[trimmed.toLowerCase()] ?? trimmed;
}
