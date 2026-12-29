import type { AppGameKey } from '../api/contract';

/** Hoogstens één antwoord per halve seconde: zo snel leest niemand een opgave, en blijven tikken op één hoek loont niet. */
export const ANSWER_GAP_MS = 500;

/**
 * Hoeveel seconden een fout antwoord kost, per spel van een minuut (29 december 2026). Tot dan
 * was dat overal drie, en dan haalde wie bij Logica blind tikte (twee knoppen, dus de helft
 * juist) er vijftien, ongeveer dubbel zoveel als wie de schakeling echt volgde.
 *
 * Twee dingen tellen: hoe lang je over een opgave nadenkt, en hoe vaak een gok juist is.
 * - **Vier knoppen**: ongeveer zoveel als een opgave je aan tijd kost, en nooit minder dan drie.
 * - **Twee knoppen**: bijna drie keer zoveel, want de helft van de gokken is juist.
 * Hoe lang een opgave duurt, komt uit de scores van die week (de mediaan per spel).
 *
 * `npm run spel:check` speelt elk spel blind en faalt als dat te veel oplevert. Een nieuw snel
 * spel heeft hier dus een regel nodig, en in dat script hoe lang een opgave ongeveer duurt.
 */
const PENALTY_SECONDS: Partial<Record<AppGameKey, number>> = {
  elementen: 3,
  grafiek: 3,
  rekenen: 4,
  binair: 5,
  hefboom: 5,
  katrol: 5,
  draaien: 5,
  eenheden: 6,
  afgeleiden: 6,
  reeksen: 6,
  tandwielen: 7,
  matrix: 8,
  netwerk: 8,
  complex: 9,
  reacties: 10,
  poorten: 20,
};

export function penaltySeconds(game: AppGameKey): number {
  return PENALTY_SECONDS[game] ?? 5;
}
