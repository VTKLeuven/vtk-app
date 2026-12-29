import ruw from '../data/spel/leuven.json';

/** Het echte stratenplan van Leuven (OpenStreetMap), in meter rond de Grote Markt; y naar beneden. */
type Ruw = { e: number[][]; s: (string | number)[][]; r: number[][] };
const { e, s, r } = ruw as unknown as Ruw;

export const STRATEN = e.map((f) => ({ a: f[0], b: f[1], m: f[2], klasse: f[3], lijn: f.slice(4) }));
export const RIVIER = r;
export type Cafe = { naam: string; knoop: number; x: number; y: number };
export const CAFES: Cafe[] = s.map((q) => ({ naam: q[0] as string, knoop: q[1] as number, x: q[2] as number, y: q[3] as number }));

const buren = new Map<number, { naar: number; m: number; i: number }[]>();
STRATEN.forEach((q, i) => {
  for (const [a, b] of [[q.a, q.b], [q.b, q.a]]) {
    if (!buren.has(a)) buren.set(a, []);
    buren.get(a)?.push({ naar: b, m: q.m, i });
  }
});

/** De kortste weg te voet vanuit een knoop: afstand en straat waarlangs je er komt, voor elke knoop. */
export function wandel(van: number) {
  const d = new Map([[van, 0]]);
  const via = new Map<number, { i: number; van: number }>();
  const klaar = new Set<number>();
  const hoop: [number, number][] = [[0, van]];
  while (hoop.length) {
    // Een kleine binaire hoop, want er zijn drieduizend kruispunten.
    const [afst, k] = hoop[0];
    const laatst = hoop.pop() as [number, number];
    if (hoop.length) {
      hoop[0] = laatst;
      for (let i = 0; ; ) {
        const l = 2 * i + 1;
        let m = i;
        if (l < hoop.length && hoop[l][0] < hoop[m][0]) m = l;
        if (l + 1 < hoop.length && hoop[l + 1][0] < hoop[m][0]) m = l + 1;
        if (m === i) break;
        [hoop[i], hoop[m]] = [hoop[m], hoop[i]];
        i = m;
      }
    }
    if (klaar.has(k)) continue;
    klaar.add(k);
    for (const b of buren.get(k) ?? []) {
      const n = afst + b.m;
      if (n >= (d.get(b.naar) ?? Infinity)) continue;
      d.set(b.naar, n);
      via.set(b.naar, { i: b.i, van: k });
      hoop.push([n, b.naar]);
      for (let i = hoop.length - 1; i > 0; ) {
        const o = (i - 1) >> 1;
        if (hoop[o][0] <= hoop[i][0]) break;
        [hoop[o], hoop[i]] = [hoop[i], hoop[o]];
        i = o;
      }
    }
  }
  return {
    m: (naar: number) => d.get(naar) ?? Infinity,
    /** De punten van de wandeling, van begin tot einde. */
    pad(naar: number): [number, number][] {
      const stukken: [number, number][][] = [];
      let k = naar;
      while (k !== van) {
        const v = via.get(k);
        if (!v) break;
        const q = STRATEN[v.i];
        const pts: [number, number][] = [];
        for (let i = 0; i < q.lijn.length; i += 2) pts.push([q.lijn[i], q.lijn[i + 1]]);
        stukken.push(q.b === k ? pts : pts.reverse());
        k = v.van;
      }
      return stukken.reverse().flat();
    },
  };
}

/** De kortste volgorde langs alle cafés, vertrekkend bij het eerste (Held-Karp). */
export function besteRoute(d: number[][]): { volgorde: number[]; m: number } {
  const n = d.length;
  const vol = 1 << (n - 1);
  const kost = Array.from({ length: vol }, () => new Array<number>(n - 1).fill(Infinity));
  const uit = Array.from({ length: vol }, () => new Array<number>(n - 1).fill(-1));
  for (let i = 0; i < n - 1; i += 1) kost[1 << i][i] = d[0][i + 1];
  for (let set = 1; set < vol; set += 1) for (let i = 0; i < n - 1; i += 1) {
    if (!(set & (1 << i)) || kost[set][i] === Infinity) continue;
    for (let j = 0; j < n - 1; j += 1) {
      if (set & (1 << j)) continue;
      const v = kost[set][i] + d[i + 1][j + 1];
      if (v < kost[set | (1 << j)][j]) {
        kost[set | (1 << j)][j] = v;
        uit[set | (1 << j)][j] = i;
      }
    }
  }
  let k = 0;
  for (let i = 1; i < n - 1; i += 1) if (kost[vol - 1][i] < kost[vol - 1][k]) k = i;
  const m = kost[vol - 1][k];
  const volgorde: number[] = [];
  for (let set = vol - 1; k >= 0; ) {
    volgorde.push(k + 1);
    const vorige = uit[set][k];
    set ^= 1 << k;
    k = vorige;
  }
  return { volgorde: [0, ...volgorde.reverse()], m };
}
