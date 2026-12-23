import { useSyncExternalStore } from 'react';

import { t } from './i18n';
import { allowLocalNotifications, cancelLocalNotifications, scheduleLocalNotification } from './localNotifications';
import { nowInLeuven } from './planning/now';
import { clearPref, getPref, setPref } from './storage';

/**
 * Een proefexamen (december 2026): een oud examen maken onder tijd. Je kiest de duur en hoeveel vragen
 * er zijn, en ziet aan welke vraag je best zit; halverwege, een kwartier voor het einde en op het einde
 * komt er een melding, want je gsm ligt dan weg. De app geeft geen vragen en geen punten: wat je jezelf
 * gaf, schrijf je er zelf bij.
 *
 * Alles staat op het toestel, zoals je punten (`grades.ts`), en gaat weg bij het uitloggen. Het staat los
 * van Samen blokken: wie wil dat de tijd meetelt, start daar ook de teller.
 */
export type MockExam = {
  /** De naam van het vak, of leeg. */
  subject: string;
  minutes: number;
  questions: number;
  startedAt: number;
};

export type MockResult = {
  id: string;
  subject: string;
  date: string;
  /** Hoelang je eraan zat en hoelang je had, in minuten. */
  used: number;
  of: number;
  /** Op twintig, of `null` zolang je niets invulde. */
  score: number | null;
};

export const MOCK_MIN = 15;
export const MOCK_MAX = 300;
export const MOCK_STEP = 15;
export const MOCK_QUESTIONS = 40;
const KEPT = 50;
/** Zo lang na het einde rekenen we het niet meer als bezig: dan vergat je te stoppen. */
const FORGOTTEN = 6 * 3600_000;
/** Een kwartier voor het einde; bij een kort examen valt die melding weg. */
const LAST_CALL = 15;

const RUNNING_KEY = 'mock-exam';
const DONE_KEY = 'mock-exams';
/** Ook in `src/push.ts`, voor het geluid. */
const ID = 'proefexamen-';

type State = { running: MockExam | null; done: MockResult[] };
const listeners = new Set<() => void>();
let current: State | null = null;

const inRange = (value: unknown, min: number, max: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

function readRunning(raw: unknown): MockExam | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { subject, minutes, questions, startedAt } = raw as Record<string, unknown>;
  if (typeof subject !== 'string' || !inRange(minutes, 1, MOCK_MAX) || !inRange(questions, 1, MOCK_QUESTIONS) || !inRange(startedAt, 1, Number.MAX_SAFE_INTEGER)) return null;
  return { subject, minutes, questions, startedAt };
}

function readResult(raw: unknown): MockResult | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { id, subject, date, used, of, score } = raw as Record<string, unknown>;
  if (typeof id !== 'string' || typeof subject !== 'string' || typeof date !== 'string' || !inRange(used, 0, 10_000) || !inRange(of, 1, MOCK_MAX)) return null;
  return { id, subject, date, used, of, score: inRange(score, 0, 20) ? score : null };
}

const parse = (key: string): unknown => {
  try {
    return JSON.parse(getPref(key) ?? 'null');
  } catch {
    return null;
  }
};

function read(): State {
  if (current) return current;
  const done = parse(DONE_KEY);
  const running = readRunning(parse(RUNNING_KEY));
  current = {
    running: running && Date.now() - running.startedAt < running.minutes * 60_000 + FORGOTTEN ? running : null,
    done: (Array.isArray(done) ? done : []).map(readResult).filter((item): item is MockResult => item !== null),
  };
  return current;
}

function write(next: State): void {
  current = next;
  if (next.running) setPref(RUNNING_KEY, JSON.stringify(next.running));
  else clearPref(RUNNING_KEY);
  setPref(DONE_KEY, JSON.stringify(next.done));
  listeners.forEach((listener) => listener());
}

export function useMockExams(): State {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    read,
  );
}

// Zoals bij een studiesessie telt van de naam van een vak hoogstens zestig tekens.
const same = (name: string) => name.trim().toLowerCase().slice(0, 60).trim();
export const mocksFor = (done: MockResult[], subject: string): MockResult[] => done.filter((item) => same(item.subject) === same(subject));

/** Aan welke vraag je best zit als elke vraag evenveel tijd krijgt, van 1 tot het aantal. */
export const questionAt = (exam: MockExam, now: number): number =>
  Math.min(exam.questions, Math.max(1, Math.floor(((now - exam.startedAt) / (exam.minutes * 60_000)) * exam.questions) + 1));

/** Plannen en annuleren na elkaar, zoals in `blokken/breather.ts`. */
let queue: Promise<unknown> = Promise.resolve();
function inTurn(work: () => Promise<void>): Promise<void> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

/** Begint. `false`: het toestel laat geen meldingen toe, dus kijk zelf op de klok. */
export async function startMock(input: Omit<MockExam, 'startedAt'>): Promise<boolean> {
  const exam: MockExam = { ...input, startedAt: Date.now() };
  write({ ...read(), running: exam });
  const name = exam.subject || t('Proefexamen', 'Practice exam');
  const calls = [
    { id: 'half', at: exam.minutes / 2, title: t('Je bent halfweg', 'You are halfway'), show: exam.minutes >= 30 },
    { id: 'kwartier', at: exam.minutes - LAST_CALL, title: t('Nog een kwartier', 'Fifteen minutes left'), show: exam.minutes > LAST_CALL * 2 },
    { id: 'einde', at: exam.minutes, title: t('De tijd is om', 'Time is up'), show: true },
  ].filter((call) => call.show);
  try {
    if (!(await allowLocalNotifications())) return false;
    await inTurn(async () => {
      await cancelLocalNotifications(ID);
      for (const call of calls) {
        // Intussen gestopt of opnieuw begonnen: dan niet meer.
        if (read().running !== exam) return;
        await scheduleLocalNotification(
          `${ID}${call.id}`,
          new Date(exam.startedAt + call.at * 60_000),
          { title: call.title, body: name, sound: 'default' },
          { path: '/proefexamen' },
        );
      }
    });
    return true;
  } catch {
    return false;
  }
}

/** Stopt en zet het bij wat je al maakte. Geeft de id, om er een score bij te zetten. */
export function stopMock(): string | null {
  const { running, done } = read();
  if (!running) return null;
  const id = `${running.startedAt}`;
  const used = Math.max(0, Math.round((Date.now() - running.startedAt) / 60_000));
  write({ running: null, done: [{ id, subject: running.subject, date: nowInLeuven().date, used, of: running.minutes, score: null }, ...done].slice(0, KEPT) });
  void inTurn(() => cancelLocalNotifications(ID)).catch(() => undefined);
  return id;
}

export function scoreMock(id: string, score: number | null): void {
  const state = read();
  write({ ...state, done: state.done.map((item) => (item.id === id ? { ...item, score } : item)) });
}

export function deleteMock(id: string): void {
  const state = read();
  write({ ...state, done: state.done.filter((item) => item.id !== id) });
}

/** Bij het uitloggen. */
export function clearMocks(): void {
  clearPref(RUNNING_KEY);
  clearPref(DONE_KEY);
  current = null;
  listeners.forEach((listener) => listener());
  void inTurn(() => cancelLocalNotifications(ID)).catch(() => undefined);
}
