import { makeRng } from './random';

/**
 * Waar is de robot? (Robotdokter, december 2026): een robot staat ergens in een gang
 * en weet niet waar. Zijn enige sensor ziet of er naast hem een deur is of een muur.
 * Jij laat hem een vak opschuiven, hij meet opnieuw, en wat hij gelooft over waar hij
 * staat, wordt na elke stap scherper: een Bayesfilter op een histogram, zoals echte
 * robots zichzelf terugvinden. Daarna tik je aan waar hij staat.
 *
 * De sensor meet in het spel altijd juist, maar de robot weet dat niet zeker en
 * rekent met negen kansen op tien (`HIT`). Zo blijft het eerlijk, en zie je toch hoe
 * een twijfelende robot denkt.
 */

export const CELLS = 12;
/** Hoeveel de robot zijn sensor vertrouwt. */
export const HIT = 0.9;
/** Zoveel stappen mag je zetten voor je moet kiezen. */
export const MAX_MOVES = 6;

export type LocalizeLevel = {
  /** Per vak: staat er een deur? */
  doors: boolean[];
  /** Waar de robot echt begint; het spel toont het pas na je keuze. */
  start: number;
  /** Zo weinig stappen volstaan, als je goed kiest, om zeker te zijn. */
  best: number;
};

export type Move = -1 | 1;

/** Waar de robot na een stap staat: tegen de muur aan het einde blijft hij staan. */
export const stepTo = (cell: number, move: Move) => Math.max(0, Math.min(CELLS - 1, cell + move));

/** Wat hij gelooft voor hij iets weet: overal even veel. */
export const uniform = (): number[] => Array.from({ length: CELLS }, () => 1 / CELLS);

/** Wat de sensor ziet: verandert het geloof zoals Bayes het wil, en telt weer op tot 1. */
export function sense(belief: number[], doors: boolean[], door: boolean): number[] {
  const next = belief.map((p, cell) => p * (doors[cell] === door ? HIT : 1 - HIT));
  const total = next.reduce((sum, p) => sum + p, 0);
  return next.map((p) => p / total);
}

/** Een stap: het hele geloof schuift mee; wat tegen de muur zat, blijft daar liggen. */
export function move(belief: number[], step: Move): number[] {
  const next = Array.from({ length: CELLS }, () => 0);
  belief.forEach((p, cell) => {
    next[stepTo(cell, step)] += p;
  });
  return next;
}

/** De vakken die nog kunnen, na deze stappen en wat er telkens gezien werd. */
function candidates(doors: boolean[], moves: Move[], seen: boolean[]): Set<number> {
  let set = new Set(Array.from({ length: CELLS }, (_, cell) => cell).filter((cell) => doors[cell] === seen[0]));
  moves.forEach((step, index) => {
    const next = new Set<number>();
    for (const cell of set) {
      const to = stepTo(cell, step);
      if (doors[to] === seen[index + 1]) next.add(to);
    }
    set = next;
  });
  return set;
}

/** Hoeveel stappen het minstens kost om zeker te zijn, vanaf de echte plaats. */
function fewestMoves(doors: boolean[], start: number, limit: number): number {
  let frontier: { moves: Move[]; at: number; seen: boolean[] }[] = [{ moves: [], at: start, seen: [doors[start]] }];
  for (let depth = 0; depth <= limit; depth += 1) {
    for (const node of frontier) if (candidates(doors, node.moves, node.seen).size === 1) return depth;
    const next: typeof frontier = [];
    for (const node of frontier) {
      for (const step of [-1, 1] as Move[]) {
        const at = stepTo(node.at, step);
        next.push({ moves: [...node.moves, step], at, seen: [...node.seen, doors[at]] });
      }
    }
    frontier = next;
  }
  return Infinity;
}

/**
 * Een gang uit een zaadje: niet zo dat de eerste meting alles verraadt, en niet zo dat
 * je er niet uit raakt. Na hoogstens vier goed gekozen stappen weet je het zeker.
 */
export function makeLocalize(seed: number): LocalizeLevel {
  const rng = makeRng(seed);
  for (;;) {
    const doors = Array.from({ length: CELLS }, () => rng.next() < 0.38);
    const count = doors.filter(Boolean).length;
    if (count < 3 || count > 6) continue;
    const start = rng.int(0, CELLS - 1);
    if (candidates(doors, [], [doors[start]]).size < 4) continue;
    const best = fewestMoves(doors, start, 4);
    if (best < 2 || best > 4) continue;
    return { doors, start, best };
  }
}

/** Wat een goede keuze opbrengt: 100, en tot 50 voor wie zo weinig stappen zette als nodig. */
export function localizePoints(level: LocalizeLevel, moves: number, correct: boolean): number {
  if (!correct) return 0;
  const extra = Math.max(0, moves - level.best);
  return 100 + Math.round(50 * Math.max(0, 1 - extra / 4));
}

/** Of je na deze stappen zeker kon zijn (voor het nakijken en de uitleg). */
export function certainAfter(level: LocalizeLevel, moves: Move[]): boolean {
  const seen: boolean[] = [level.doors[level.start]];
  let at = level.start;
  for (const step of moves) {
    at = stepTo(at, step);
    seen.push(level.doors[at]);
  }
  return candidates(level.doors, moves, seen).size === 1;
}
