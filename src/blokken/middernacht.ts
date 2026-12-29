import { useSyncExternalStore } from 'react';
import { AppState, type NativeEventSubscription } from 'react-native';

import { isDevMode } from '../devMode';
import { nearestNewYear, phaseAt, type NewYearPhase } from './vuurwerk';

/**
 * Of het oudejaarsnacht is, voor elk scherm met een eiland of de werf (28 december 2026). Wat er te
 * zien is, staat in `vuurwerk.ts`, en `Middernacht.tsx` tekent het.
 *
 * **Een scherm dat al open stond, begint vanzelf**: de fase wisselt op haar eigen tijdklok, en opnieuw
 * wanneer je terug in de app komt, want een slapende telefoon laat een tijdklok liggen.
 *
 * **Een toestel waarvan de klok fout staat, volgt die van de server** (`noteServerTime`): elk antwoord
 * draagt de tijd waarop het vertrok. Tot het zeker is, en bij een verschil van hoogstens twee seconden,
 * geldt de klok van het toestel zelf.
 *
 * **Naspelen kan in developer mode** (zeven tikken op de versie onder Meer › Profiel): met "Vuurwerk
 * naspelen" daar, dan is het `REHEARSAL_SECONDS` later middernacht; of met de klok van het toestel op
 * 31 december, want in developer mode volgt de app die, zoals bij kerst.
 */
export type NewYearMoment = {
  phase: NewYearPhase;
  /** Middernacht, in milliseconden op de klok van de server. */
  at: number;
  /** Het jaar dat dan begint. */
  year: number;
  /** Zoveel loopt de server voor op dit toestel, in milliseconden. */
  offset: number;
  /** Nagespeeld in developer mode. */
  rehearsal: boolean;
};

export const REHEARSAL_SECONDS = 30;

const QUIET: NewYearMoment = { phase: 'off', at: 0, year: 0, offset: 0, rehearsal: false };
/** Een tijdklok van een dag is op Android niet betrouwbaar; hoogstens zo lang vooruit. */
const LONGEST_TIMER = 60_000;
const SAME_CLOCK = 2_000;
/** Twee metingen die zo dicht bij elkaar liggen, spreken elkaar niet tegen. */
const AGREES = 3_000;
const SLOW_ANSWER = 5_000;

let moment = QUIET;
let offset = 0;
let measured: number | null = null;
let rehearsal: { at: number; year: number } | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let appState: NativeEventSubscription | null = null;
const listeners = new Set<() => void>();

function read(): { next: NewYearMoment; wait: number } {
  const correction = isDevMode() ? 0 : offset;
  const now = Date.now() + correction;
  if (rehearsal && phaseAt(now, rehearsal.at).phase === 'off') rehearsal = null;
  const { at, year } = rehearsal ?? nearestNewYear(now);
  const { phase, next: wait } = phaseAt(now, at);
  return { next: phase === 'off' ? QUIET : { phase, at, year, offset: correction, rehearsal: rehearsal !== null }, wait };
}

function update() {
  const { next, wait } = read();
  const same = next.phase === moment.phase && next.at === moment.at && next.offset === moment.offset;
  if (!same) moment = next;
  if (timer) clearTimeout(timer);
  // Een paar milliseconden erbij: een tijdklok die net te vroeg afgaat, zou anders nog eens moeten.
  timer = listeners.size > 0 ? setTimeout(update, Math.min(LONGEST_TIMER, wait + 5)) : null;
  if (!same) listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    appState = AppState.addEventListener('change', (state) => state === 'active' && update());
    update();
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    if (timer) clearTimeout(timer);
    timer = null;
    appState?.remove();
    appState = null;
  };
}

/** Bij het eerste beeld al juist, ook voor iemand luistert: wie om 0:05 opent, valt er meteen in. */
function snapshot(): NewYearMoment {
  if (listeners.size === 0) {
    const { next } = read();
    if (next.phase !== moment.phase || next.at !== moment.at || next.offset !== moment.offset) moment = next;
  }
  return moment;
}

export function useNewYear(): NewYearMoment {
  return useSyncExternalStore(subscribe, snapshot, () => QUIET);
}

/** Developer mode: over `REHEARSAL_SECONDS` is het middernacht. Nog eens begint opnieuw. */
export function rehearseNewYear(): void {
  const { year } = nearestNewYear(Date.now());
  rehearsal = { at: Date.now() + REHEARSAL_SECONDS * 1000, year };
  update();
}

/**
 * De tijd uit een antwoord van de site (`src/api/client.ts`): de kop `Date`, op de seconde. Pas na twee
 * metingen die hetzelfde zeggen, geldt ze: een antwoord uit een cache draagt een oude tijd.
 */
export function noteServerTime(date: string | null | undefined, sentAt: number, receivedAt: number): void {
  const at = date ? Date.parse(date) : NaN;
  if (!Number.isFinite(at) || receivedAt < sentAt || receivedAt - sentAt > SLOW_ANSWER) return;
  const found = at + 500 - (sentAt + receivedAt) / 2;
  const before = measured;
  measured = found;
  if (before === null || Math.abs(found - before) > AGREES) return;
  // Klein geschommel verzet de show niet terwijl ze loopt.
  if (Math.abs(found - offset) <= SAME_CLOCK) return;
  const next = Math.abs(found) <= SAME_CLOCK ? 0 : Math.round(found);
  offset = next;
  update();
}
