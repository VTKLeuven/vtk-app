import { useSyncExternalStore } from 'react';
import { Alert, Platform } from 'react-native';

import { t } from './i18n';
import { addDays } from './planning/grid';
import { nowInLeuven } from './planning/now';
import { useApp } from './state/app';
import { clearPref, getPref, setPref, watchPrefs } from './storage';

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
  /** Oefenen van antwoord naar vraag: je ziet de uitleg en geeft de term. */
  reverse: boolean;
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
      reverse: raw.reverse === true,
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

/**
 * Wat er nu echt bewaard staat, voor je iets wijzigt. In de browser kan een ander tabblad er intussen
 * kaarten bij gezet hebben; schrijven vanuit een oude lijst gooide die weg.
 */
function latest(): Deck[] {
  if (Platform.OS === 'web') current = null;
  return read();
}
watchPrefs(INDEX_KEY, () => {
  current = null;
  listeners.forEach((listener) => listener());
});

function publish(next: Deck[]): void {
  current = next;
  listeners.forEach((listener) => listener());
}

let warned = false;
/** Bewaart enkel die ene stapel: na elke kaart alles opnieuw wegschrijven is te traag. `false` als dat niet lukte. */
function write(deck: Deck, answering = false): boolean {
  const decks = read();
  const known = decks.some((other) => other.id === deck.id);
  const next = known ? decks.map((other) => (other.id === deck.id ? deck : other)) : [...decks, deck];
  const saved =
    setPref(deckKey(deck.id), JSON.stringify({ owner: deck.owner, name: deck.name, subject: deck.subject, reverse: deck.reverse, cards: deck.cards })) &&
    (known || setPref(INDEX_KEY, JSON.stringify(next.map((other) => other.id))));
  if (saved) {
    warned = false;
    publish(next);
    return true;
  }
  // Tijdens het oefenen één keer zeggen, niet bij elke kaart opnieuw; wat je zelf wijzigt of toevoegt altijd.
  if (!answering || !warned) {
    Alert.alert(
      t('Niet bewaard', 'Not saved'),
      Platform.OS === 'web'
        ? t('De opslag van je browser is vol of staat uit, dus deze wijziging aan je flashcards ging niet door.', 'Your browser storage is full or turned off, so this change to your flashcards was not kept.')
        : t('Je toestel kon deze wijziging aan je flashcards niet bewaren. Is er nog plaats vrij?', 'Your device could not save this change to your flashcards. Is there any space left?'),
    );
  }
  warned = true;
  return false;
}

let made = 0;
const newId = () => `${Date.now().toString(36)}${(++made).toString(36)}`;

/** `false` enkel als bewaren mislukte. */
const update = (id: string, change: (deck: Deck) => Deck, answering = false): boolean => {
  const deck = latest().find((other) => other.id === id);
  return deck ? write(change(deck), answering) : true;
};

export type CardText = { question: string; answer: string };
const clean = ({ question, answer }: CardText): CardText => ({
  question: question.trim().slice(0, QUESTION_LENGTH),
  answer: answer.trim().slice(0, ANSWER_LENGTH),
});

/** De id van de nieuwe stapel, of `null` als bewaren mislukte. */
export function createDeck(owner: string | null, name: string, subject: string): string | null {
  const id = newId();
  latest();
  return write({ id, owner, name: name.trim().slice(0, NAME_LENGTH), subject: subject.trim(), reverse: false, cards: [] }) ? id : null;
}

export function editDeck(id: string, name: string, subject: string): void {
  update(id, (deck) => ({ ...deck, name: name.trim().slice(0, NAME_LENGTH), subject: subject.trim() }));
}

export function setReverse(id: string, reverse: boolean): void {
  update(id, (deck) => ({ ...deck, reverse }));
}

export function deleteDeck(id: string): void {
  const next = latest().filter((deck) => deck.id !== id);
  setPref(INDEX_KEY, JSON.stringify(next.map((deck) => deck.id)));
  clearPref(deckKey(id));
  publish(next);
}

/** Alles van één gebruiker, na het verwijderen van zijn account. */
export function deleteDecksOf(owner: string): void {
  for (const deck of read()) if (deck.owner === owner) deleteDeck(deck.id);
}

/** Zet kaarten achteraan; wat er al letterlijk staat of niet meer past, valt weg. Geeft hoeveel erbij kwamen, of `null` als bewaren mislukte. */
export function addCards(id: string, cards: CardText[]): number | null {
  const deck = latest().find((other) => other.id === id);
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
  if (added.length > 0 && !write({ ...deck, cards: [...deck.cards, ...added] })) return null;
  return added.length;
}

/** `false` als bewaren mislukte: laat het blad dan open, met wat er getypt staat. */
export function editCard(id: string, cardId: string, text: CardText): boolean {
  return update(id, (deck) => ({ ...deck, cards: deck.cards.map((card) => (card.id === cardId ? { ...card, ...clean(text) } : card)) }));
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
  update(id, (deck) => ({ ...deck, cards: deck.cards.map((card) => (card.id === cardId ? afterAnswer(card, knew, today) : card)) }), true);
}

/** Een kaart terugzetten zoals ze was, na een verkeerde tik bij het oefenen. */
export function restoreCard(id: string, before: Flashcard): void {
  update(id, (deck) => ({ ...deck, cards: deck.cards.map((card) => (card.id === before.id ? { ...card, step: before.step, due: before.due } : card)) }), true);
}

export const dueCards = (deck: Deck, today: string): Flashcard[] => deck.cards.filter((card) => card.due <= today);
export const knownCards = (deck: Deck): number => deck.cards.filter((card) => card.step >= KNOWN).length;
/** Wat je nog niet drie keer na elkaar wist, ook als het vandaag niet terugkomt. */
export const unknownCards = (deck: Deck): Flashcard[] => deck.cards.filter((card) => card.step < KNOWN);
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Kaarten waarin elk woord van je zoekterm staat, in de vraag of het antwoord. */
export function findCards(cards: Flashcard[], term: string): Flashcard[] {
  const words = plain(term).split(/\s+/).filter(Boolean);
  if (words.length === 0) return cards;
  return cards.filter((card) => {
    const text = plain(`${card.question} ${card.answer}`);
    return words.every((word) => text.includes(word));
  });
}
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
const manyLines = (text: string) => text.replace(/\s*⏎\s*/g, '\n').trim();
/** Achter de naam van de stapel, op de eerste regel van wat je deelt. */
const TITLE = ' (flashcards)';

export const deckAsText = (deck: Deck): string =>
  [
    `${oneLine(deck.name)}${TITLE}`,
    // Een ` :: ` in de vraag zelf zou bij het inplakken als de scheiding gelezen worden.
    ...deck.cards.map((card) => `${oneLine(card.question).replaceAll(DIVIDER, ' : ')}${DIVIDER}${oneLine(card.answer)}`),
  ].join('\n');

/** Opmaak uit Anki: een nieuwe regel blijft, de rest valt weg. */
const ENTITIES: Record<string, string> = { nbsp: ' ', lt: '<', gt: '>', quot: '"', '#39': "'", amp: '&' };
const withoutHtml = (text: string) =>
  text
    .replace(/<(?:br|div|p|li|ul|ol)(?:\s[^>]*)?\/?>/gi, '\n')
    .replace(/<\/?(?:div|p|li|ul|ol|b|i|u|span|strong|em|sub|sup)(?:\s[^>]*)?>/gi, '')
    .replace(/&(nbsp|lt|gt|quot|#39|amp);/g, (_, name: string) => ENTITIES[name])
    .replace(/[ \t]*\n\s*/g, '\n')
    .trim();

/**
 * Een cel tussen aanhalingstekens, zoals een rekenblad en Anki ze schrijven als er een nieuwe regel, een tab
 * of een aanhalingsteken in staat: `""` is er één. Staat er na het sluiten nog tekst, dan waren het gewone
 * aanhalingstekens en is dit `null`.
 */
function quoted(text: string, from: number): { value: string; end: number } | null {
  if (text[from] !== '"') return null;
  for (let at = from + 1; at < text.length; at++) {
    if (text[at] !== '"') continue;
    if (text[at + 1] === '"') at += 1;
    else return at + 1 === text.length || '\t;\n'.includes(text[at + 1]) ? { value: text.slice(from + 1, at).replaceAll('""', '"').trim(), end: at + 1 } : null;
  }
  return null;
}

/**
 * Een lijst inplakken: één kaart per regel, met een tab (Quizlet, Anki, Excel), ` :: ` (wat de app
 * deelt), `;` of ` = ` tussen vraag en antwoord. Een cel tussen aanhalingstekens mag over meer regels lopen.
 * Een regel zonder een van die vier telt als overgeslagen, behalve de kop van Anki (`#separator:tab`) en die
 * van een gedeelde stapel. `long` zijn de kaarten die `addCards` moet inkorten.
 */
export function parseCards(input: string): { cards: CardText[]; skipped: number; long: number } {
  const text = input.replace(/\r\n?/g, '\n');
  const cards: CardText[] = [];
  let skipped = 0;
  const add = (question: string, answer: string) => {
    if (question && answer) cards.push({ question, answer });
    else skipped += 1;
  };
  const html = /^#html:true/im.test(text) || /<br\s*\/?>|<div[\s>]|&nbsp;/i.test(text);
  const tidy = (cell: string) => (html ? withoutHtml(cell) : cell.trim());
  // Anki zegt in zijn kop in welke kolommen de tags en de stapel staan: die horen niet op een kaart.
  const extra = new Set([...text.matchAll(/^#(?:tags|notetype|deck|guid) column:(\d+)/gim)].map((match) => Number(match[1]) - 1));

  let first = true;
  for (let at = 0; at < text.length; ) {
    const newline = text.indexOf('\n', at);
    const stop = newline < 0 ? text.length : newline;
    const line = text.slice(at, stop);
    const start = quoted(text, at);
    const tabs = start ? text[start.end] === '\t' : line.includes('\t');
    if (!line.trim() || /^#(?:separator|html|tags|columns|notetype|deck|guid)\b[^:]*:/i.test(line) || (first && line.trim().endsWith(TITLE) && !line.includes(DIVIDER))) {
      if (line.trim() && !line.startsWith('#')) first = false;
      at = stop + 1;
      continue;
    }
    first = false;
    if (tabs) {
      const cells: string[] = [];
      for (;;) {
        const cell = quoted(text, at);
        const end = cell && text[cell.end] !== ';' ? cell.end : Math.min(...['\t', '\n'].map((sign) => text.indexOf(sign, at)).map((found) => (found < 0 ? text.length : found)));
        cells.push(tidy(cell && end === cell.end ? cell.value : text.slice(at, end)));
        at = end + 1;
        if (text[end] !== '\t') break;
      }
      const [question = '', ...rest] = cells.filter((_, index) => !extra.has(index));
      add(manyLines(question), manyLines(rest.filter(Boolean).join('\n')));
      continue;
    }
    // Een puntkomma met een cel tussen aanhalingstekens ervoor: een csv uit een rekenblad.
    const sign = start && text[start.end] === ';' ? ';' : [DIVIDER, '::', ';', ' = '].find((item) => line.includes(item));
    if (!sign) {
      skipped += 1;
      at = stop + 1;
      continue;
    }
    const cut = start && sign === ';' && text[start.end] === ';' ? start.end : at + line.indexOf(sign);
    const question = start && cut === start.end ? start.value : text.slice(at, cut);
    const after = cut + sign.length;
    const cell = sign === ';' ? quoted(text, after) : null;
    if (sign === ';' && (cell || (start && cut === start.end))) {
      // Een csv: elke cel na de vraag, ook een lege derde kolom, zoals hierboven bij tabs.
      const cells: string[] = [];
      for (at = after; ; ) {
        const next = quoted(text, at);
        const end = next && text[next.end] !== '\t' ? next.end : Math.min(...[';', '\n'].map((mark) => text.indexOf(mark, at)).map((found) => (found < 0 ? text.length : found)));
        cells.push(next && end === next.end ? next.value : text.slice(at, end).trim());
        at = end + 1;
        if (text[end] !== ';') break;
      }
      add(manyLines(question), manyLines(cells.filter(Boolean).join('\n')));
    } else {
      const lineEnd = text.indexOf('\n', after);
      const end = lineEnd < 0 ? text.length : lineEnd;
      add(manyLines(question), manyLines(text.slice(after, end)));
      at = end + 1;
    }
  }
  return { cards, skipped, long: cards.filter((card) => card.question.length > QUESTION_LENGTH || card.answer.length > ANSWER_LENGTH).length };
}
