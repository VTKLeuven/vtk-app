/**
 * Toeval met een zaadje (mulberry32): hetzelfde zaadje geeft altijd dezelfde
 * reeks. Daarmee speelt een vriend bij een uitdaging exact hetzelfde spel als jij:
 * dezelfde opgaven, in dezelfde volgorde.
 */
export type Rng = {
  /** Tussen 0 en 1. */
  next: () => number;
  /** Een geheel getal van `min` tot en met `max`. */
  int: (min: number, max: number) => number;
  pick: <T>(list: readonly T[]) => T;
  shuffle: <T>(list: readonly T[]) => T[];
};

export function makeRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    next,
    int,
    pick: (list) => list[Math.floor(next() * list.length)],
    shuffle: (list) => {
      const out = [...list];
      for (let index = out.length - 1; index > 0; index -= 1) {
        const other = Math.floor(next() * (index + 1));
        [out[index], out[other]] = [out[other], out[index]];
      }
      return out;
    },
  };
}

/** Een nieuw zaadje, tussen 0 en 2³¹ (zoals de server het aanvaardt). */
export function newSeed(): number {
  return Math.floor(Math.random() * 2_147_483_647);
}
