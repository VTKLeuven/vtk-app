import { useSyncExternalStore } from 'react';

import { addDays } from './planning/grid';
import { nowInLeuven } from './planning/now';
import { useApp } from './state/app';
import { clearPref, getPref, setPref } from './storage';

/**
 * Flashcards (december 2026): stapels kaarten per vak, om jezelf te overhoren. Alles staat op
 * het toestel, dus het werkt zonder netwerk en vtk.be weet er niets van.
 *
 * **Herhalen gebeurt met tussenpozen** (Leitner): wist je het, dan komt de kaart terug na 1, 3,
 * 7 en 14 dagen, dezelfde stappen als "Later herhalen" in de blokkalender. Wist je het niet, dan
 * begint ze opnieuw.
 *
 * Een stapel hoort bij wie ze maakte. **Uitloggen wist ze niet**, anders dan je punten of je
 * zoektermen: het is werk dat nergens anders staat. Ze is dan enkel niet te zien tot je weer
 * inlogt. Zonder login gemaakt, is ze van iedereen op dit toestel.
 */
export type Flashcard = {
  id: string;
  question: string;
  answer: string;
  /** Hoe vaak na elkaar je ze wist, van 0 tot 4. */
  step: number;
  /** Vanaf welke dag ze terugkomt, "YYYY-MM-DD". */
  due: string;
};

export type Deck = {
  id: string;
  /** Van wie ze is; `null` als er niemand ingelogd was. */
  owner: string | null;
  name: string;
  /** De naam van het vak, zoals in Samen blokken, of leeg. */
  subject: string;
  cards: Flashcard[];
};

/** Zoveel dagen later komt een kaart terug, per stap. */
const WAIT = [0, 1, 3, 7, 14];
/** Vanaf deze stap ken je ze: je wist ze drie keer na elkaar, met dagen ertussen. */
const KNOWN = 3;

export const NAME_LENGTH = 60;
export const QUESTION_LENGTH = 300;
export const ANSWER_LENGTH = 800;
export const MAX_CARDS = 500;

const INDEX_KEY = 'flashcards';
const deckKey = (id: string) => `flashcards:${id}`;

const listeners = new Set<() => void>();
let current: Deck[] | null = null;

const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

function readCard(raw: unknown): Flashcard | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { id, question, answer, step, due } = raw as Record<string, unknown>;
  if (typeof id !== 'string' || typeof question !== 'string' || typeof answer !== 'string') return null;
  return {
    id,
    question,
    answer,
    step: typeof step === 'number' && Number.isInteger(step) && step >= 0 && step < WAIT.length ? step : 0,
    due: isDay(due) ? due : '2000-01-01',
  };
}

function readDeck(id: string): Deck | null {
  try {
    const raw = JSON.parse(getPref(deckKey(id)) ?? 'null') as Record<string, unknown> | null;
    if (!raw || typeof raw.name !== 'string') return null;
    return {
      id,
      owner: typeof raw.owner === 'string' ? raw.owner : null,
      name: raw.name,
      subject: typeof raw.subject === 'string' ? raw.subject : '',
      cards: Array.isArray(raw.cards) ? raw.cards.map(readCard).filter((card): card is Flashcard => card !== null) : [],
    };
  } catch {
    return null;
  }
}

function read(): Deck[] {
  if (current) return current;
  try {
    const ids: unknown = JSON.parse(getPref(INDEX_KEY) ?? '[]');
    current = (Array.isArray(ids) ? ids : [])
      .filter((id): id is string => typeof id === 'string')
      .map(readDeck)
      .filter((deck): deck is Deck => deck !== null);
  } catch {
    current = [];
  }
  return current;
}

function publish(next: Deck[]): void {
  current = next;
  listeners.forEach((listener) => listener());
}

/** Bewaart enkel die ene stapel: na elke kaart alles opnieuw wegschrijven is te traag. */
function write(deck: Deck): void {
  const decks = read();
  const known = decks.some((other) => other.id === deck.id);
  setPref(deckKey(deck.id), JSON.stringify({ owner: deck.owner, name: deck.name, subject: deck.subject, cards: deck.cards }));
  const next = known ? decks.map((other) => (other.id === deck.id ? deck : other)) : [...decks, deck];
  if (!known) setPref(INDEX_KEY, JSON.stringify(next.map((other) => other.id)));
  publish(next);
}

let made = 0;
const newId = () => `${Date.now().toString(36)}${(++made).toString(36)}`;

const update = (id: string, change: (deck: Deck) => Deck): void => {
  const deck = read().find((other) => other.id === id);
  if (deck) write(change(deck));
};

export type CardText = { question: string; answer: string };
const clean = ({ question, answer }: CardText): CardText => ({
  question: question.trim().slice(0, QUESTION_LENGTH),
  answer: answer.trim().slice(0, ANSWER_LENGTH),
});

export function createDeck(owner: string | null, name: string, subject: string): string {
  const id = newId();
  write({ id, owner, name: name.trim().slice(0, NAME_LENGTH), subject: subject.trim(), cards: [] });
  return id;
}

export function editDeck(id: string, name: string, subject: string): void {
  update(id, (deck) => ({ ...deck, name: name.trim().slice(0, NAME_LENGTH), subject: subject.trim() }));
}

export function deleteDeck(id: string): void {
  const next = read().filter((deck) => deck.id !== id);
  setPref(INDEX_KEY, JSON.stringify(next.map((deck) => deck.id)));
  clearPref(deckKey(id));
  publish(next);
}

/** Alles van één gebruiker, na het verwijderen van zijn account. */
export function deleteDecksOf(owner: string): void {
  for (const deck of read()) if (deck.owner === owner) deleteDeck(deck.id);
}

/** Zet kaarten achteraan; wat er al letterlijk staat of niet meer past, valt weg. Geeft hoeveel erbij kwamen. */
export function addCards(id: string, cards: CardText[]): number {
  const deck = read().find((other) => other.id === id);
  if (!deck) return 0;
  const today = nowInLeuven().date;
  const seen = new Set(deck.cards.map((card) => `${card.question}\n${card.answer}`));
  const added: Flashcard[] = [];
  for (const raw of cards) {
    const card = clean(raw);
    const key = `${card.question}\n${card.answer}`;
    if (!card.question || !card.answer || seen.has(key) || deck.cards.length + added.length >= MAX_CARDS) continue;
    seen.add(key);
    added.push({ id: newId(), ...card, step: 0, due: today });
  }
  if (added.length > 0) write({ ...deck, cards: [...deck.cards, ...added] });
  return added.length;
}

export function editCard(id: string, cardId: string, text: CardText): void {
  update(id, (deck) => ({ ...deck, cards: deck.cards.map((card) => (card.id === cardId ? { ...card, ...clean(text) } : card)) }));
}

export function deleteCard(id: string, cardId: string): void {
  update(id, (deck) => ({ ...deck, cards: deck.cards.filter((card) => card.id !== cardId) }));
}

/**
 * Wat er met een kaart gebeurt na je antwoord. Oefende je ze voor ze terug moest komen, dan
 * verandert een juist antwoord niets: anders stond alles na één avond op veertien dagen.
 */
export function afterAnswer(card: Flashcard, knew: boolean, today: string): Flashcard {
  if (!knew) return { ...card, step: 0, due: today };
  if (card.due > today) return card;
  const step = Math.min(card.step + 1, WAIT.length - 1);
  return { ...card, step, due: addDays(today, WAIT[step]) };
}

export function answerCard(id: string, cardId: string, knew: boolean): void {
  const today = nowInLeuven().date;
  update(id, (deck) => ({ ...deck, cards: deck.cards.map((card) => (card.id === cardId ? afterAnswer(card, knew, today) : card)) }));
}

/** Een kaart terugzetten zoals ze was, na een verkeerde tik bij het oefenen. */
export function restoreCard(id: string, before: Flashcard): void {
  update(id, (deck) => ({ ...deck, cards: deck.cards.map((card) => (card.id === before.id ? { ...card, step: before.step, due: before.due } : card)) }));
}

export const dueCards = (deck: Deck, today: string): Flashcard[] => deck.cards.filter((card) => card.due <= today);
export const knownCards = (deck: Deck): number => deck.cards.filter((card) => card.step >= KNOWN).length;
/** Van 0 tot 1 hoe ver je met de hele stapel bent; elke keer dat je een kaart wist, telt mee. */
export const deckProgress = (deck: Deck): number =>
  deck.cards.length === 0 ? 0 : deck.cards.reduce((sum, card) => sum + Math.min(card.step, KNOWN), 0) / (deck.cards.length * KNOWN);

// Een sessie van Samen blokken bewaart hoogstens zestig tekens van de naam van een vak.
const same = (name: string) => name.trim().toLowerCase().slice(0, 60).trim();
export const decksFor = (decks: Deck[], subject: string): Deck[] => (subject.trim() ? decks.filter((deck) => same(deck.subject) === same(subject)) : []);

/** Je stapels op dit toestel; `hidden` zijn er van iemand die nu niet ingelogd is. */
export function useDecks(): { decks: Deck[]; hidden: boolean } {
  const viewer = useApp().viewer?.id ?? null;
  const all = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    read,
  );
  const decks = all.filter((deck) => deck.owner === null || deck.owner === viewer);
  return { decks, hidden: viewer === null && decks.length < all.length };
}

/** Tussen vraag en antwoord in wat je deelt; een nieuwe regel in een kaart wordt `BREAK`. */
const DIVIDER = ' :: ';
const BREAK = ' ⏎ ';
const oneLine = (text: string) => text.replace(/\s*\n\s*/g, BREAK);
const manyLines = (text: string) => text.replace(/\s*⏎\s*/g, '\n');

export const deckAsText = (deck: Deck): string =>
  deck.cards.map((card) => `${oneLine(card.question)}${DIVIDER}${oneLine(card.answer)}`).join('\n');

const unquote = (text: string) => {
  const plain = text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(?:div|p|b|i|u|span|strong|em)(?:\s[^>]*)?>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .trim();
  return /^".*"$/s.test(plain) ? plain.slice(1, -1).replace(/""/g, '"').trim() : plain;
};

/**
 * Een lijst inplakken: één kaart per regel, met een tab (Quizlet, Anki, Excel), `::` (wat de app
 * deelt), `;` of ` = ` tussen vraag en antwoord. Een regel zonder een van die vier telt als
 * overgeslagen, behalve de kop van Anki (`#separator:tab`).
 */
export function parseCards(text: string): { cards: CardText[]; skipped: number } {
  const cards: CardText[] = [];
  let skipped = 0;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || /^#[a-z ]+:/i.test(line)) continue;
    const divider = ['\t', '::', ';', ' = '].find((sign) => line.includes(sign));
    const at = divider ? line.indexOf(divider) : -1;
    const question = divider ? manyLines(unquote(line.slice(0, at))) : '';
    const answer = divider ? manyLines(unquote(line.slice(at + divider.length))) : '';
    if (question && answer) cards.push({ question, answer });
    else skipped += 1;
  }
  return { cards, skipped };
}
