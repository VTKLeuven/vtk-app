import type { Sprite } from './PixelSprite';

/**
 * De rijtuigen van een trein als pixeltekening (december 2026), in de stijl van de
 * pixelstad: een zijaanzicht zoals in de app van de NMBS, per rijtuig getekend uit wat
 * iRail erover weet. De reeks bepaalt het silhouet, en daar herken je ze aan:
 *
 * - AM08 (Desiro): een lange schuine neus met een zwart masker, een strook glas, laag.
 * - AM96: een ronde kop, grote ramen.
 * - AM80 (Break): een rechte, hoekige kop met een voorruit in twee delen, kleine ramen.
 * - AM86 (Duikbril): één grote voorruit, een kop die naar voren helt, kleine ramen.
 * - AM62 tot AM75 (Klassiekers) en AR41: rechte kop, kleine ramen; de AR41 rijdt op diesel.
 * - M6 en M7: dubbeldekkers met een verlaagd midden tussen de draaistellen; de M7 met
 *   stroken glas en een ronde kop, de M6 met losse ramen en een rechte.
 * - I10 en I11: enkeldeks, grote ramen.
 * - HLE13 en HLE18: locomotieven, grijs, met een kop aan elke kant.
 *
 * Eerste klas is de gele lijn boven de ramen, zoals op de echte treinen. Een reeks die we
 * niet kennen, wordt een gewoon rijtuig.
 */

export type TrainUnitShape = {
  /** De reeks zoals de NMBS ze noemt: `AM08P`, `M7`, `HLE18`. */
  type: string;
  /** Hoe lang, in meter; 0 als iRail het niet weet. */
  length: number;
  first: boolean;
  /** Aan welke kant een stuurpost zit. */
  cab: 'left' | 'right' | 'both' | null;
  panto: boolean;
};

const COLORS: Record<string, string> = {
  r: '#AEB7C6',
  b: '#F4F5F7',
  B: '#D9DDE6',
  y: '#FFD23F',
  w: '#4F7FD0',
  W: '#2B3B62',
  d: '#C8372D',
  D: '#4A5368',
  n: '#1D2742',
  G: '#6F788C',
  k: '#22262F',
  o: '#5A6378',
  f: '#2B3B62',
  h: '#FFF4C2',
  g: '#7E879B',
  L: '#8E99AE',
  M: '#5F6C85',
  m: '#22262F',
};

type Nose = 'slope' | 'round' | 'flat' | 'goggle' | 'loco';
type Windows = 'band' | 'big' | 'medium' | 'small';

/** Hoe een reeks eruitziet. */
type Family = {
  deck: 1 | 2;
  nose: Nose;
  windows: Windows;
  /** `ends`: deuren bij de uiteinden; `inner`: een stuk naar binnen. */
  doors: 'ends' | 'inner';
  /** De kleur van de deuren en van de lijn onderaan. */
  door: string;
  skirt: string;
  /** Lager dan een gewoon rijtuig, zoals een Desiro met zijn lage vloer. */
  low: boolean;
  loco: boolean;
  diesel: boolean;
};

const BASE: Family = {
  deck: 1,
  nose: 'flat',
  windows: 'medium',
  doors: 'ends',
  door: 'd',
  skirt: 'n',
  low: false,
  loco: false,
  diesel: false,
};

/** De reeksen die we kennen; de rest is een gewoon rijtuig. */
export function familyOf(type: string): Family {
  const t = type.toUpperCase();
  if (/^HL[ED]/.test(t)) return { ...BASE, loco: true, nose: 'loco', diesel: t.startsWith('HLD') };
  if (t.startsWith('M7')) return { ...BASE, deck: 2, nose: 'round', windows: 'band', doors: 'inner', skirt: 'G' };
  if (/^M[56]/.test(t)) return { ...BASE, deck: 2, nose: 'flat', windows: 'medium', doors: 'inner' };
  if (t.startsWith('AM08')) return { ...BASE, nose: 'slope', windows: 'band', doors: 'inner', door: 'D', skirt: 'G', low: true };
  if (t.startsWith('AM96')) return { ...BASE, nose: 'round', windows: 'big' };
  if (t.startsWith('AM86')) return { ...BASE, nose: 'goggle', windows: 'small', doors: 'inner' };
  if (t.startsWith('AM80')) return { ...BASE, nose: 'flat', windows: 'small' };
  if (/^AM[67]/.test(t)) return { ...BASE, nose: 'flat', windows: 'small', door: 'D' };
  if (t.startsWith('AR')) return { ...BASE, nose: 'flat', windows: 'small', doors: 'inner', diesel: true };
  if (/^I1/.test(t)) return { ...BASE, windows: 'big' };
  return BASE;
}

/** De naam van een reeks zoals reizigers ze kennen, voor onder het rijtuig. */
export function seriesName(type: string): string {
  const t = type.toUpperCase();
  const base = /^(AM\d\d|AR\d\d|M\d|I\d\d|HL[ED]\d\d)/.exec(t)?.[1] ?? t;
  const nick: Record<string, string> = { AM08: 'Desiro', AM80: 'Break', AM86: 'Duikbril' };
  return nick[base] ? `${base} ${nick[base]}` : base;
}

/** Elk rijtuig even hoog, zodat ze op één lijn staan. */
const HEIGHT = 27;

const cache = new Map<string, Sprite>();

export function unitSprite(unit: TrainUnitShape): Sprite {
  const key = `${unit.type}|${unit.length}|${unit.first}|${unit.cab}|${unit.panto}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const sprite = draw(unit);
  cache.set(key, sprite);
  return sprite;
}

/** Hoeveel pixels de kop van boven naar onder wegsnijdt, rij per rij vanaf het dak. */
function profileOf(nose: Nose, rows: number): number[] {
  const fill = (head: number[], tail: number[] = []) => [
    ...head,
    ...Array<number>(Math.max(0, rows - head.length - tail.length)).fill(0),
    ...tail,
  ];
  switch (nose) {
    case 'slope':
      return fill([12, 10, 8, 7, 6, 5, 4, 3, 2, 2, 1, 1], [1]);
    case 'round':
      return fill([6, 4, 3, 2, 1, 1], [1]);
    case 'goggle':
      // De Duikbril: de kop helt naar voren, dus onderaan wijkt hij terug.
      return fill([3, 1], [1, 2, 3]);
    case 'loco':
      return fill([4, 2, 1]);
    default:
      return fill([1]);
  }
}

function draw(unit: TrainUnitShape): Sprite {
  const fam = familyOf(unit.type);
  const meters = unit.length > 0 ? unit.length : fam.loco ? 19 : 26;
  const W = Math.max(30, Math.min(56, Math.round(meters * 2)));
  const grid: string[][] = Array.from({ length: HEIGHT }, () => Array<string>(W).fill('.'));
  const put = (x: number, y: number, c: string) => {
    if (x >= 0 && x < W && y >= 0 && y < HEIGHT) grid[y][x] = c;
  };
  const span = (x0: number, x1: number, y: number, c: string) => {
    for (let x = x0; x < x1; x += 1) put(x, y, c);
  };

  // Rijen: dak, lijf en onderstel. Een dubbeldekker is hoger, een Desiro lager.
  const stripe = HEIGHT - 6;
  const roof = fam.deck === 2 ? 5 : fam.low ? 12 : 10;
  const bodyTop = roof + 2;
  // Een dubbeldekker zakt tussen de draaistellen een stuk dieper.
  const well = fam.deck === 2 ? { from: 11, to: W - 11 } : null;
  const bottomAt = (x: number) => (well && x >= well.from && x < well.to ? stripe + 2 : stripe);

  span(2, W - 2, roof, 'r');
  span(1, W - 1, roof + 1, 'r');
  for (let x = 0; x < W; x += 1) {
    const bottom = bottomAt(x);
    for (let y = bodyTop; y < bottom; y += 1) put(x, y, y >= bottom - 2 ? 'B' : fam.loco ? 'L' : 'b');
    put(x, bottom, fam.skirt);
  }

  // Onder de vloer: de draaistellen, en bij een enkeldekker de bakken ertussen.
  if (!well) span(10, W - 10, stripe + 1, 'k');
  for (const x0 of [2, W - 10]) {
    span(x0, x0 + 8, stripe + 1, 'k');
    span(x0 + 1, x0 + 7, stripe + 2, 'k');
    for (const wx of [x0 + 1, x0 + 5]) span(wx, wx + 2, stripe + 3, 'o');
  }

  const cabLeft = unit.cab === 'left' || unit.cab === 'both';
  const cabRight = unit.cab === 'right' || unit.cab === 'both';
  const profile = profileOf(fam.nose, stripe - roof + 1);
  const frontDepth = profile[2] ?? 0;
  // Waar ramen en deuren mogen: niet in de kop.
  const cabRoom = fam.nose === 'slope' ? 10 : 7;
  const inner0 = cabLeft ? frontDepth + cabRoom : 3;
  const inner1 = cabRight ? W - frontDepth - cabRoom : W - 3;

  if (fam.loco) {
    // Roosters in het midden, een donkere band onderaan.
    for (let x = 0; x < W; x += 1) for (let y = stripe - 3; y < stripe; y += 1) put(x, y, 'M');
    for (let x = inner0 + 1; x < inner1 - 1; x += 3) {
      for (let y = bodyTop + 2; y < bodyTop + 7; y += 1) put(x, y, 'g');
    }
  } else {
    // Ramen, per dek.
    const decks = fam.deck === 2 ? [bodyTop + 1, bodyTop + 7] : [bodyTop + 1];
    const rows = fam.deck === 2 ? 4 : 5;
    for (const wy of decks) {
      if (fam.windows === 'band') {
        span(inner0, inner1, wy, 'W');
        for (let y = wy + 1; y < wy + rows; y += 1) span(inner0, inner1, y, 'w');
      } else {
        const size = fam.windows === 'big' ? 7 : fam.windows === 'medium' ? 4 : 3;
        const tall = fam.windows === 'small' ? rows - 1 : rows;
        for (let x = inner0; x + size <= inner1; x += size + 2) {
          span(x, x + size, wy, 'W');
          for (let y = wy + 1; y < wy + tall; y += 1) span(x, x + size, y, 'w');
        }
      }
    }
    // De gele lijn van eerste klas, boven de ramen.
    if (unit.first) span(inner0 - 1, inner1 + 1, bodyTop, 'y');
    // Deuren, met een raampje, tot op de lijn onderaan.
    const doorXs =
      fam.doors === 'ends'
        ? [inner0 + 1, inner1 - 5]
        : [Math.max(inner0 + 1, Math.round(W * 0.24) - 2), Math.min(inner1 - 5, Math.round(W * 0.76) - 2)];
    for (const dx of doorXs) {
      const bottom = bottomAt(dx + 1);
      for (let y = bodyTop + 1; y < bottom; y += 1) span(dx, dx + 4, y, fam.door);
      for (let y = bodyTop + 2; y < bodyTop + 6; y += 1) span(dx + 1, dx + 3, y, 'w');
    }
  }

  // De kop: het uiteinde afwerken, met voorruit en lampen.
  for (const side of [cabLeft ? 'left' : null, cabRight ? 'right' : null]) {
    if (!side) continue;
    const at = (offset: number) => (side === 'left' ? offset : W - 1 - offset);
    profile.forEach((cut, row) => {
      for (let i = 0; i < cut; i += 1) put(at(i), roof + row, '.');
    });
    const edgeOf = (y: number) => profile[Math.max(0, y - roof)] ?? 0;
    const glassTop = fam.deck === 2 ? bodyTop + 4 : bodyTop;
    if (fam.nose === 'slope') {
      // Desiro: een zwart masker over de hele neus, met de voorruit erin.
      for (let y = roof; y < stripe - 2; y += 1) {
        const e = edgeOf(y);
        for (let i = 0; i < 9; i += 1) put(at(e + i), y, y < bodyTop + 6 ? 'f' : 'm');
      }
    } else if (fam.nose === 'goggle') {
      // Duikbril: één grote ruit, bijna over de hele kop.
      for (let y = glassTop; y < glassTop + 6; y += 1) {
        const e = edgeOf(y);
        for (let i = 0; i < 6; i += 1) put(at(e + i), y, 'f');
      }
    } else if (fam.nose === 'flat') {
      // Recht: een voorruit in twee delen met een stijl ertussen, en een zwarte rand.
      for (let y = glassTop; y < glassTop + 4; y += 1) {
        const e = edgeOf(y);
        put(at(e), y, 'm');
        for (let i = 1; i < 6; i += 1) put(at(e + i), y, i === 3 ? 'b' : 'f');
      }
    } else {
      for (let y = glassTop; y < glassTop + 4; y += 1) {
        const e = edgeOf(y);
        for (let i = 0; i < 5; i += 1) put(at(e + i), y, 'f');
      }
    }
    // Lampen onderaan de kop.
    const lampY = stripe - 2;
    put(at(edgeOf(lampY)), lampY, 'h');
    put(at(edgeOf(lampY) + 1), lampY, 'h');
  }

  // Een stroomafnemer: een schaar op het dak. Een diesel heeft een uitlaat.
  const cx = Math.round(W / 2);
  if (unit.panto && !fam.diesel) {
    span(cx - 3, cx + 3, roof - 1, 'k');
    put(cx - 2, roof - 2, 'k');
    put(cx - 1, roof - 3, 'k');
    put(cx, roof - 4, 'k');
    put(cx + 1, roof - 4, 'k');
    span(cx - 2, cx + 4, roof - 5, 'k');
  } else if (fam.diesel && (unit.cab || fam.loco)) {
    span(cx - 2, cx + 2, roof - 1, 'k');
    span(cx - 1, cx + 1, roof - 2, 'k');
  }

  return { rows: grid.map((row) => row.join('')), colors: COLORS };
}
