import type { Sprite } from './PixelSprite';

/**
 * De rijtuigen van een trein als pixeltekening (december 2026), in de stijl van de
 * pixelstad: een zijaanzicht zoals in de app van de NMBS, per rijtuig getekend uit wat
 * iRail erover weet. De reeks (AM08, M7, I11, HLE18...) bepaalt de vorm, de kop, de
 * ramen en of er een stroomafnemer op staat; de rest volgt uit het rijtuig zelf
 * (eerste klas is de gele lijn boven de ramen, zoals op de echte treinen).
 *
 * Alles in het huidige kleed van de NMBS: wit, blauwe ramen, rode deuren en een
 * donkere lijn onderaan. Een reeks die we niet kennen, wordt een gewoon rijtuig.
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
  R: '#919BAE',
  b: '#F4F5F7',
  B: '#D9DDE6',
  y: '#FFD23F',
  w: '#4F7FD0',
  W: '#2B3B62',
  d: '#C8372D',
  n: '#1D2742',
  k: '#22262F',
  o: '#5A6378',
  f: '#2B3B62',
  h: '#FFF4C2',
  g: '#7E879B',
  L: '#7C8AA3',
  M: '#5F6C85',
};

/** Hoe een reeks eruitziet. */
type Family = {
  deck: 1 | 2;
  /** De vorm van de kop: schuin of recht. */
  nose: 'round' | 'flat';
  /** `ends`: deuren bij de uiteinden; `inner`: een stuk naar binnen. */
  doors: 'ends' | 'inner';
  /** Eén doorlopende strook glas in plaats van losse ramen. */
  band: boolean;
  loco: boolean;
  diesel: boolean;
};

const BASE: Family = { deck: 1, nose: 'flat', doors: 'ends', band: false, loco: false, diesel: false };

/** De reeksen die we kennen; de rest is een gewoon rijtuig. */
export function familyOf(type: string): Family {
  const t = type.toUpperCase();
  if (/^HL[ED]/.test(t)) return { ...BASE, loco: true, diesel: t.startsWith('HLD') };
  if (/^M[567]/.test(t)) return { ...BASE, deck: 2, doors: 'inner', band: t.startsWith('M7'), nose: t.startsWith('M7') ? 'round' : 'flat' };
  if (t.startsWith('AM08') || t.startsWith('AM96') || t.startsWith('AM20'))
    return { ...BASE, nose: 'round', doors: t.startsWith('AM08') ? 'inner' : 'ends', band: t.startsWith('AM08') };
  if (t.startsWith('AR')) return { ...BASE, diesel: true };
  return BASE;
}

/** Op welke hoogte het lijf begint, en hoe hoog alles is: elk rijtuig even hoog, zodat ze op één lijn staan. */
const HEIGHT = 26;

const cache = new Map<string, Sprite>();

export function unitSprite(unit: TrainUnitShape): Sprite {
  const key = `${unit.type}|${unit.length}|${unit.first}|${unit.cab}|${unit.panto}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const sprite = draw(unit);
  cache.set(key, sprite);
  return sprite;
}

function draw(unit: TrainUnitShape): Sprite {
  const fam = familyOf(unit.type);
  const meters = unit.length > 0 ? unit.length : fam.loco ? 19 : 26;
  const W = Math.max(28, Math.min(56, Math.round(meters * 2)));
  const grid: string[][] = Array.from({ length: HEIGHT }, () => Array(W).fill('.'));
  const put = (x: number, y: number, c: string) => {
    if (x >= 0 && x < W && y >= 0 && y < HEIGHT) grid[y][x] = c;
  };
  const span = (x0: number, x1: number, y: number, c: string) => {
    for (let x = x0; x < x1; x += 1) put(x, y, c);
  };

  // Rijen: dak, lijf en onderstel. Een dubbeldekker begint hoger.
  const top = fam.deck === 2 ? 5 : 10;
  const stripe = HEIGHT - 5;
  const roof = [top, top + 1];
  const bodyTop = top + 2;

  span(2, W - 2, roof[0], 'r');
  span(1, W - 1, roof[1], 'r');
  put(1, roof[0] + 1, 'R');
  put(W - 2, roof[0] + 1, 'R');
  for (let y = bodyTop; y < stripe; y += 1) span(0, W, y, y >= stripe - 2 ? 'B' : 'b');
  span(0, W, stripe, 'n');
  // Onder de vloer: de bakken tussen de draaistellen, en de draaistellen zelf.
  span(9, W - 9, stripe + 1, 'k');
  for (const x0 of [2, W - 10]) {
    span(x0, x0 + 8, stripe + 1, 'k');
    span(x0 + 1, x0 + 7, stripe + 2, 'k');
    for (const wx of [x0 + 1, x0 + 5]) {
      span(wx, wx + 2, stripe + 3, 'o');
    }
  }

  const loco = fam.loco;
  if (loco) {
    // Een locomotief: grijs lijf, roosters in plaats van ramen, en een kop aan elke kant.
    for (let y = bodyTop; y < stripe; y += 1) span(0, W, y, y >= stripe - 3 ? 'M' : 'L');
    for (let x = 8; x < W - 8; x += 3) {
      for (let y = bodyTop + 2; y < bodyTop + 6; y += 1) put(x, y, 'g');
    }
  } else {
    // Ramen, per dek.
    const decks = fam.deck === 2 ? [bodyTop + 1, bodyTop + 7] : [bodyTop + 1];
    for (const wy of decks) {
      if (fam.band) {
        span(3, W - 3, wy, 'W');
        for (let y = wy + 1; y < wy + 4; y += 1) span(3, W - 3, y, 'w');
      } else {
        for (let x = 3; x + 4 <= W - 3; x += 6) {
          span(x, x + 4, wy, 'W');
          for (let y = wy + 1; y < wy + 4; y += 1) span(x, x + 4, y, 'w');
        }
      }
    }
    // De gele lijn van eerste klas, boven de ramen van het bovenste dek.
    if (unit.first) span(1, W - 1, bodyTop, 'y');
    // Deuren: rood, met een raampje, tot op de lijn onderaan.
    // Bij een stuurpost schuift de deur naar binnen, achter de voorruit.
    const cabLeft = unit.cab === 'left' || unit.cab === 'both';
    const cabRight = unit.cab === 'right' || unit.cab === 'both';
    const doorXs =
      fam.doors === 'ends'
        ? [cabLeft ? 9 : 4, cabRight ? W - 13 : W - 8]
        : [Math.round(W * 0.22), Math.round(W * 0.78) - 4];
    for (const dx of doorXs) {
      for (let y = bodyTop; y <= stripe; y += 1) span(dx, dx + 4, y, 'd');
      for (let y = bodyTop + 1; y < bodyTop + 5; y += 1) span(dx + 1, dx + 3, y, 'w');
    }
  }

  // De kop: het uiteinde schuin of recht afwerken, met een voorruit en een lamp.
  const profile = loco ? [3, 1] : fam.nose === 'round' ? [8, 6, 4, 3, 2, 2, 1, 1] : [2, 1];
  const cabs = unit.cab === 'both' ? ['left', 'right'] : unit.cab ? [unit.cab] : [];
  for (const side of cabs) {
    const edge = (offset: number) => (side === 'left' ? offset : W - 1 - offset);
    profile.forEach((cut, row) => {
      for (let i = 0; i < cut; i += 1) put(edge(i), roof[0] + row, '.');
    });
    const glass = fam.deck === 2 ? bodyTop + 3 : bodyTop;
    const depth = profile[Math.min(profile.length - 1, glass - roof[0])] ?? 0;
    for (let y = glass; y < glass + 4; y += 1) {
      for (let i = 0; i < 4; i += 1) put(edge(depth + i), y, 'f');
    }
    put(edge(0), stripe - 3, 'h');
    put(edge(1), stripe - 3, 'h');
  }

  // Een stroomafnemer: een schaar op het dak. Een diesel heeft een uitlaat.
  const cx = Math.round(W / 2);
  if (unit.panto && !fam.diesel) {
    span(cx - 3, cx + 3, roof[0] - 1, 'k');
    put(cx - 2, roof[0] - 2, 'k');
    put(cx - 1, roof[0] - 3, 'k');
    put(cx, roof[0] - 4, 'k');
    put(cx + 1, roof[0] - 4, 'k');
    span(cx - 2, cx + 4, roof[0] - 5, 'k');
  } else if (fam.diesel && (unit.cab || loco)) {
    span(cx - 1, cx + 1, roof[0] - 1, 'k');
  }

  return { rows: grid.map((row) => row.join('')), colors: COLORS };
}
