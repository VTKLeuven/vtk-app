import type { Sprite } from './PixelSprite';

/**
 * De rijtuigen van een trein als pixeltekening (december 2026), in de stijl van de
 * pixelstad: een zijaanzicht zoals in de app van de NMBS, per rijtuig getekend uit wat
 * iRail erover weet. Elke reeks is naar foto's getekend, en vooral haar kop maakt ze
 * herkenbaar:
 *
 * - AM08 (Desiro): een gele kop met een zwarte voorruit en een grijze boog, grote donkere
 *   ramen, rode dubbele deuren, een brede donkerblauwe band onderaan.
 * - AM96: een zwarte, ronde kop (de balg van de doorloop) met een geel paneel vooraan.
 * - AM80 (Break): een gele neus met een schuine voorruit, kleine ramen.
 * - AM86 (Duikbril): een gele kop rondom met één grote voorruit, ramen in een donkere strook.
 * - AM62 tot AM75 (Klassiekers): een rechte kop, grijs boven en geel onder, lichtgrijs lijf.
 * - AR41: een gele kop met een grote schuine ruit, zilvergrijs, op diesel.
 * - M6 en M7: dubbeldekkers met een verlaagd midden; de M7 met blauw glas en een ronde
 *   gele kop, de M6 met donker glas en een rechte.
 * - I10 en I11: rijtuigen; de I10 met een rode en een blauwe lijn onderaan, de I11 met
 *   brede ramen.
 * - HLE18 en HLE13: grijze locomotieven met een gele kop; de 18 schuin met een blauwe
 *   band, de 13 recht met roosters.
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
  p: '#DCE0E7',
  B: '#C9CFDA',
  y: '#FFD23F',
  W: '#2B3B62',
  x: '#2B2F3B',
  u: '#33507E',
  d: '#C8372D',
  n: '#1D2742',
  G: '#6F788C',
  q: '#B7BECB',
  k: '#22262F',
  o: '#5A6378',
  f: '#2B3B62',
  m: '#22262F',
  h: '#FFF4C2',
  g: '#7E879B',
  Y: '#F2C200',
  L: '#A3ACBD',
  M: '#5F6C85',
};

/** De naam van een reeks zoals reizigers ze kennen, voor onder het rijtuig. */
export function seriesName(type: string): string {
  const t = type.toUpperCase();
  const base = /^(AM\d\d|AR\d\d|M\d|I\d\d|HL[ED]\d\d)/.exec(t)?.[1] ?? t;
  const nick: Record<string, string> = { AM08: 'Desiro', AM80: 'Break', AM86: 'Duikbril' };
  return nick[base] ? `${base} ${nick[base]}` : base;
}

/** Elk rijtuig even hoog, met de wielen op dezelfde rij, zodat een trein op één lijn staat. */
const HEIGHT = 27;
/** Waar de draaistellen beginnen; daaronder de wielen. */
const BOGIE = 22;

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
  const t = unit.type.toUpperCase();
  const loco = /^HL[ED]/.test(t);
  const meters = unit.length > 0 ? unit.length : loco ? 19 : 26;
  const W = Math.max(30, Math.min(56, Math.round(meters * 2)));
  if (loco) return drawLoco(unit, W, t);
  if (t.startsWith('AM08')) return drawDesiro(unit, W);
  if (t.startsWith('M7')) return drawDouble(unit, W, true);
  if (/^M[56]/.test(t)) return drawDouble(unit, W, false);
  return drawSingle(unit, W, specOf(t));
}

/* ---------- Het doek ---------- */

type Canvas = {
  W: number;
  put: (x: number, y: number, c: string) => void;
  span: (x0: number, x1: number, y: number, c: string) => void;
  sprite: () => Sprite;
};

function canvas(W: number): Canvas {
  const grid: string[][] = Array.from({ length: HEIGHT }, () => Array<string>(W).fill('.'));
  const put = (x: number, y: number, c: string) => {
    if (x >= 0 && x < W && y >= 0 && y < HEIGHT) grid[y][x] = c;
  };
  const span = (x0: number, x1: number, y: number, c: string) => {
    for (let x = x0; x < x1; x += 1) put(x, y, c);
  };
  return { W, put, span, sprite: () => ({ rows: grid.map((row) => row.join('')), colors: COLORS }) };
}

/**
 * Een kop als tekening, voor de linkerkant (rechts wordt gespiegeld). `.` is lucht, `_`
 * laat staan wat er al was, elk ander teken is een kleur uit `COLORS`.
 */
function stamp(c: Canvas, template: string[], top: number, side: 'left' | 'right') {
  template.forEach((row, dy) => {
    [...row].forEach((char, dx) => {
      if (char === '_') return;
      c.put(side === 'left' ? dx : c.W - 1 - dx, top + dy, char);
    });
  });
}

/** Twee draaistellen, onder elk uiteinde, en een koppeling waar een kop is. */
function bogies(c: Canvas, cabLeft = false, cabRight = false) {
  for (const x0 of [2, c.W - 10]) {
    c.span(x0, x0 + 8, BOGIE, 'k');
    c.span(x0 + 1, x0 + 7, BOGIE + 1, 'k');
    for (const wx of [x0 + 1, x0 + 5]) c.span(wx, wx + 2, BOGIE + 2, 'o');
  }
  if (cabLeft) c.span(0, 2, BOGIE, 'k');
  if (cabRight) c.span(c.W - 2, c.W, BOGIE, 'k');
}

function pantograph(c: Canvas, cx: number, roof: number) {
  c.span(cx - 3, cx + 3, roof - 1, 'k');
  c.put(cx - 2, roof - 2, 'k');
  c.put(cx - 1, roof - 3, 'k');
  c.put(cx, roof - 4, 'k');
  c.put(cx + 1, roof - 4, 'k');
  c.span(cx - 2, cx + 4, roof - 5, 'k');
}

function cabsOf(unit: TrainUnitShape) {
  return { cabLeft: unit.cab === 'left' || unit.cab === 'both', cabRight: unit.cab === 'right' || unit.cab === 'both' };
}

/** Een dubbele rode deur met twee smalle ramen. */
function doubleDoor(c: Canvas, x: number, top: number, bottom: number) {
  for (let y = top; y < bottom; y += 1) c.span(x, x + 5, y, 'd');
  for (let y = top + 1; y < top + 5; y += 1) {
    c.put(x + 1, y, 'x');
    c.put(x + 3, y, 'x');
  }
}

/** Een enkele rode deur met één raam. */
function singleDoor(c: Canvas, x: number, top: number, bottom: number) {
  for (let y = top; y < bottom; y += 1) c.span(x, x + 4, y, 'd');
  for (let y = top + 1; y < top + 5; y += 1) c.span(x + 1, x + 3, y, 'x');
}

type WindowSpec = { w: number; h: number; top: number; gap: number; glass: string; round: boolean };

/** Ramen in de stukken tussen `from` en `to`, gelijk verdeeld en gecentreerd. */
function windowRow(c: Canvas, from: number, to: number, win: WindowSpec) {
  const step = win.w + win.gap;
  const count = Math.floor((to - from + win.gap) / step);
  if (count < 1) return;
  const left = from + Math.floor((to - from - (count * step - win.gap)) / 2);
  for (let i = 0; i < count; i += 1) {
    const x = left + i * step;
    for (let y = win.top; y < win.top + win.h; y += 1) {
      const corner = win.round && (y === win.top || y === win.top + win.h - 1);
      c.span(corner ? x + 1 : x, corner ? x + win.w - 1 : x + win.w, y, win.glass);
    }
  }
}

/** Ramen tussen de deuren door. */
function windowsAround(c: Canvas, x0: number, x1: number, doors: { x: number; w: number }[], win: WindowSpec) {
  const sorted = [...doors].sort((a, b) => a.x - b.x);
  let from = x0;
  for (const d of sorted) {
    windowRow(c, from, d.x - 1, win);
    from = d.x + d.w + 1;
  }
  windowRow(c, from, x1, win);
}

/* ---------- Enkeldeks treinstellen en rijtuigen ---------- */

/** Rijen van een enkeldekker: dak, lijf, band, draaistellen. */
const ROOF = 10;
const BODY = 12;
const BAND = 20;

type SingleSpec = {
  cab: string[] | null;
  body: string;
  win: WindowSpec;
  doors: 'ends' | 'inner';
  /** De band onderaan: donkerblauw, rood met blauw (I10) of grijs (AR41). */
  band: 'navy' | 'red' | 'grey';
  diesel: boolean;
};

// Kop van de Break (AM80): een gele neus met een schuine voorruit en een zijraam.
const BREAK_CAB = [
  '....rrrrrr___',
  '..ffffrrrrrr_',
  '.fffffbbWWbb_',
  'ffffffbbWWbb_',
  'YYYYYYYbWWbb_',
  'YYYYYYYbbbbb_',
  'YYYYYYYbbbbb_',
  'hhYYYYYbbbbb_',
  'YYYYYYYYbbbb_',
  'YYYYYYYYbbbb_',
  'nnnnnnnnnnnn_',
  'nnnnnnnnnnnn_',
];

// Kop van de AM96: de zwarte balg van de doorloop, met het gele paneel vooraan.
const AM96_CAB = [
  '...kkkkk_____',
  '.kkkkkkkk____',
  'Ykkkkkkkk____',
  'YkkffffWkk___',
  'YkkffffWkk___',
  'Ykkkkkkkk____',
  'Ykkkkkkkk____',
  'hkkkkkkkk____',
  'Ykkkkkkkk____',
  'Ykkkkkkkk____',
  'kkkkkkkkk____',
  '.kkkkkkk_____',
];

// Kop van de Duikbril (AM86): geel rondom, één grote voorruit die om de hoek loopt.
const AM86_CAB = [
  '..YYYYYYYY___',
  '.YYYYYYYYYY__',
  'YffffffffYY__',
  'YffffffffYY__',
  'YffffffffYY__',
  'YYYYYYYYYYY__',
  'YYYYYYYYYYY__',
  'hhYYYYYYYYY__',
  'YYYYYYYYYYY__',
  'nnnnnnnnnnn__',
  'nnnnnnnnnnn__',
  'nnnnnnnnnnn__',
];

// Kop van een Klassieker (AM62 tot AM75): recht, grijs boven met de ruit, geel onder.
const CLASSIC_CAB = [
  '.rrrrrrrrr___',
  'rrrrrrrrrrr__',
  'mpppppppppp__',
  'mffppWWWppp__',
  'mffppWWWppp__',
  'mffppWWWppp__',
  'YYYYYYYYYpp__',
  'hYYYYYYYYpp__',
  'YYYYYYYYYpp__',
  'YYYYYYYYYpp__',
  'nnnnnnnnnnn__',
  'nnnnnnnnnnn__',
];

// Kop van de AR41: geel, met een grote schuine ruit en een grijze schort.
const AR41_CAB = [
  '...YYYYYYY___',
  '..fffYYYYYY__',
  '.ffffYYYYYY__',
  'fffffYYYYYY__',
  'YYYYYYYYYYY__',
  'YYYYYYYYYYY__',
  'hhYYYYYYYYY__',
  'YYYYYYYYYYY__',
  'YYYYYYYYYYY__',
  'YYYYYYYYYYY__',
  'GGGGGGGGGGG__',
  'GGGGGGGGGGG__',
];

function specOf(t: string): SingleSpec {
  const win = (w: number, h: number, gap: number, glass = 'x', round = false): WindowSpec => ({
    w,
    h,
    top: 14,
    gap,
    glass,
    round,
  });
  if (t.startsWith('AM80')) return { cab: BREAK_CAB, body: 'b', win: win(3, 3, 2, 'W'), doors: 'ends', band: 'navy', diesel: false };
  if (t.startsWith('AM96')) return { cab: AM96_CAB, body: 'b', win: win(6, 4, 1), doors: 'ends', band: 'navy', diesel: false };
  if (t.startsWith('AM86')) return { cab: AM86_CAB, body: 'p', win: win(4, 4, 1), doors: 'ends', band: 'navy', diesel: false };
  if (/^AM[67]/.test(t)) return { cab: CLASSIC_CAB, body: 'p', win: win(4, 4, 2, 'W'), doors: 'ends', band: 'navy', diesel: false };
  if (t.startsWith('AR')) return { cab: AR41_CAB, body: 'p', win: win(5, 4, 2, 'x', true), doors: 'inner', band: 'grey', diesel: true };
  if (t.startsWith('I10')) return { cab: null, body: 'b', win: win(4, 4, 2, 'W'), doors: 'ends', band: 'red', diesel: false };
  if (t.startsWith('I11')) return { cab: CLASSIC_CAB, body: 'b', win: win(6, 4, 1), doors: 'ends', band: 'navy', diesel: false };
  return { cab: CLASSIC_CAB, body: 'b', win: win(5, 4, 2), doors: 'ends', band: 'navy', diesel: false };
}

function drawSingle(unit: TrainUnitShape, W: number, spec: SingleSpec): Sprite {
  const c = canvas(W);
  const { cabLeft, cabRight } = cabsOf(unit);
  c.span(2, W - 2, ROOF, 'r');
  c.span(1, W - 1, ROOF + 1, 'r');
  for (let y = BODY; y < BAND; y += 1) c.span(0, W, y, y === BAND - 1 ? 'B' : spec.body);
  if (spec.band === 'red') {
    c.span(0, W, BAND - 1, 'd');
    c.span(0, W, BAND, 'n');
    c.span(0, W, BAND + 1, 'n');
  } else {
    const band = spec.band === 'grey' ? 'G' : 'n';
    c.span(0, W, BAND, band);
    c.span(0, W, BAND + 1, band);
  }
  c.span(10, W - 10, BOGIE, 'k');
  bogies(c, cabLeft && !!spec.cab, cabRight && !!spec.cab);

  const x0 = cabLeft && spec.cab ? 14 : 2;
  const x1 = cabRight && spec.cab ? W - 14 : W - 2;
  const doorXs =
    spec.doors === 'ends'
      ? [x0 + 1, x1 - 5]
      : [Math.max(x0 + 1, Math.round(W * 0.26) - 2), Math.min(x1 - 5, Math.round(W * 0.74) - 2)];
  const doors = doorXs.map((x) => ({ x, w: 4 }));
  windowsAround(c, x0, x1, doors, spec.win);
  if (unit.first) c.span(x0, x1, BODY + 1, 'y');
  for (const d of doors) singleDoor(c, d.x, BODY + 1, BAND);

  if (spec.cab && cabLeft) stamp(c, spec.cab, ROOF, 'left');
  if (spec.cab && cabRight) stamp(c, spec.cab, ROOF, 'right');

  const cx = Math.round(W / 2);
  if (spec.diesel) {
    if (unit.cab) {
      c.span(cx - 2, cx + 2, ROOF - 1, 'k');
      c.span(cx - 1, cx + 1, ROOF - 2, 'k');
    }
  } else if (unit.panto) pantograph(c, cx, ROOF);
  return c.sprite();
}

/* ---------- De Desiro (AM08) ---------- */

const DESIRO_CAB = [
  '....kkkkkGG__',
  '..kkkkkkkYGG_',
  '.mmmmmmmYYGG_',
  'mmmmmmmmYYGG_',
  'mmmmmmmmYYYGG',
  'YmmmmmmYYYYGG',
  'YYYYYYYYYYYGG',
  'YYYYYYYYYYYYG',
  'hGGGGGGGGGGG_',
  'GGGGGGGGGGGG_',
  'nnnnnnnnnnnnn',
  '.nnnnnnnnnnnn',
];

/**
 * De Desiro (AM08): wit, grote donker getinte ramen, rode dubbele deuren, een brede
 * donkerblauwe band onderaan, en een gele kop met een zwarte voorruit en een grijze boog.
 */
function drawDesiro(unit: TrainUnitShape, W: number): Sprite {
  const c = canvas(W);
  const { cabLeft, cabRight } = cabsOf(unit);
  c.span(2, W - 2, ROOF, 'r');
  c.span(1, W - 1, ROOF + 1, 'r');
  for (let y = BODY; y < BAND; y += 1) c.span(0, W, y, y === BAND - 1 ? 'B' : 'b');
  c.span(0, W, BAND, 'n');
  c.span(0, W, BAND + 1, 'n');
  c.span(10, W - 10, BOGIE, 'k');
  bogies(c);

  const x0 = cabLeft ? 15 : 3;
  const x1 = cabRight ? W - 15 : W - 3;
  const doorXs = [Math.max(x0, Math.round(W * 0.24) - 2), Math.min(x1 - 5, Math.round(W * 0.76) - 3)];
  windowsAround(
    c,
    x0,
    x1,
    doorXs.map((x) => ({ x, w: 5 })),
    { w: 6, h: 5, top: 13, gap: 2, glass: 'x', round: true },
  );
  if (unit.first) c.span(x0 - 1, x1 + 1, 12, 'y');
  for (const dx of doorXs) doubleDoor(c, dx, 13, BAND);

  if (cabLeft) stamp(c, DESIRO_CAB, ROOF, 'left');
  if (cabRight) stamp(c, DESIRO_CAB, ROOF, 'right');
  if (unit.panto) pantograph(c, Math.round(W / 2), ROOF);
  return c.sprite();
}

/* ---------- De dubbeldekkers M6 en M7 ---------- */

const M7_CAB = [
  '....kkkkkk___',
  '..kkkkkkkkk__',
  '.kkkkkkkkkYG_',
  '.YYYYYYYYYYG_',
  'YmmmmmYYYYYG_',
  'YmmmmmmYYYYG_',
  'YmmmmmmYYYYG_',
  'YmmmmmmYYYYG_',
  'YYYYYYYYYYYG_',
  'YYYYYYYYYYYG_',
  'YYYYYYYYYYGG_',
  'hhYYYYYYYGG__',
  'GGGGGGGGGG___',
  'GGGGGGGGG____',
  'GGGGGGGG_____',
  'GGGGGGG______',
  'GGGGGG_______',
];

const M6_CAB = [
  '.kkkkkkkk____',
  'kkkkkkkkkk___',
  'YYYYYYYYYG___',
  'YYYYYYYYYG___',
  'YmmmmmmYYG___',
  'YmmmmmmYYG___',
  'YmmmmmmYYG___',
  'YmmmmmmYYG___',
  'YYYYYYYYYG___',
  'YYYYYYYYYG___',
  'YYYYYYYYYG___',
  'hhYYYYYYYG___',
  'GGGGGGGGGG___',
  'GGGGGGGGGG___',
  'GGGGGGGGG____',
  'GGGGGGGG_____',
  'GGGGGGG______',
];

/**
 * De dubbeldekkers M6 en M7: hoge uiteinden boven de draaistellen met de deuren, een
 * verlaagd midden met boven grote ramen en onder een grijze band met kleinere. De M7
 * heeft blauw getint glas en een ronde gele kop; de M6 donker glas en een rechte.
 */
function drawDouble(unit: TrainUnitShape, W: number, m7: boolean): Sprite {
  const c = canvas(W);
  const roof = 5;
  const { cabLeft, cabRight } = cabsOf(unit);
  // De uiteinden: gewoon 11 breed, met een stuurpost erin 20.
  const wellFrom = cabLeft ? 20 : 11;
  const wellTo = W - (cabRight ? 20 : 11);

  c.span(2, W - 2, roof, 'r');
  c.span(1, W - 1, roof + 1, 'r');
  for (let x = 0; x < W; x += 1) {
    const inWell = x >= wellFrom && x < wellTo;
    const bottom = inWell ? BOGIE + 2 : BOGIE;
    for (let y = roof + 2; y < bottom; y += 1) c.put(x, y, inWell && y >= BOGIE ? 'n' : y === bottom - 1 ? 'B' : 'b');
  }
  bogies(c, cabLeft, cabRight);

  // Boven: grote ramen over het verlaagde midden.
  const glass = m7 ? 'u' : 'x';
  for (let x = wellFrom + 1; x + 5 <= wellTo - 1; x += 7) {
    c.span(x + 1, x + 4, 8, glass);
    for (let y = 9; y < 12; y += 1) c.span(x, x + 5, y, glass);
  }
  // Onder: een grijze band met kleinere ramen erin.
  for (let y = 16; y < 21; y += 1) c.span(wellFrom, wellTo, y, 'q');
  for (let x = wellFrom + 1; x + 4 <= wellTo - 1; x += 6) {
    for (let y = 17; y < 20; y += 1) c.span(x, x + 4, y, 'x');
  }
  if (unit.first) c.span(wellFrom, wellTo, 7, 'y');

  // De uiteinden: een klein raam, de deur, en de airco op het dak.
  for (const end of [
    { side: 'left' as const, cab: cabLeft },
    { side: 'right' as const, cab: cabRight },
  ]) {
    const base = end.cab ? 13 : 3;
    const x = end.side === 'left' ? base : W - base - 5;
    doubleDoor(c, x, 13, BOGIE);
    if (end.cab) {
      stamp(c, m7 ? M7_CAB : M6_CAB, roof, end.side);
    } else {
      const wx = end.side === 'left' ? 4 : W - 7;
      c.span(wx, wx + 3, 9, 'x');
      c.span(wx, wx + 3, 10, 'x');
      const gx = end.side === 'left' ? 3 : W - 10;
      c.span(gx, gx + 7, roof, 'g');
      c.span(gx, gx + 7, roof + 1, 'g');
    }
  }
  if (unit.panto) pantograph(c, Math.round(W / 2), roof);
  return c.sprite();
}

/* ---------- Locomotieven ---------- */

// HLE18 (Eurosprinter): een schuine gele neus met een grote ruit.
const HLE18_CAB = [
  '....LLLLLL___',
  '..ffffLLLLL__',
  '.fffffLLLLL__',
  'YYYYYYYYLLL__',
  'YYYYYYYYLLL__',
  'hYYYYYYYLLL__',
  'YYYYYYYYLLL__',
  'YYYYYYYYLLL__',
  'LLLLLLLLLLL__',
  'LLLLLLLLLLL__',
  'MMMMMMMMMMM__',
  'MMMMMMMMMMM__',
];

// HLE13: rechter, met de ruit hoog en het geel eronder.
const HLE13_CAB = [
  '..LLLLLLL____',
  '.LLLLLLLLL___',
  'ffffffLLLL___',
  'ffffffLLLL___',
  'YYYYYYYLLL___',
  'hYYYYYYLLL___',
  'YYYYYYYLLL___',
  'YYYYYYYLLL___',
  'YYYYYYYLLL___',
  'LLLLLLLLLL___',
  'MMMMMMMMMM___',
  'MMMMMMMMMM___',
];

function drawLoco(unit: TrainUnitShape, W: number, t: string): Sprite {
  const c = canvas(W);
  const hle18 = t.startsWith('HLE18') || t.startsWith('HLE19');
  const diesel = t.startsWith('HLD');
  c.span(2, W - 2, ROOF, 'r');
  c.span(1, W - 1, ROOF + 1, 'r');
  for (let y = BODY; y < BAND; y += 1) c.span(0, W, y, 'L');
  c.span(0, W, BAND, 'M');
  c.span(0, W, BAND + 1, 'M');
  c.span(10, W - 10, BOGIE, 'k');
  bogies(c, true, true);

  const x0 = 12;
  const x1 = W - 12;
  if (hle18) {
    // Een donkerblauwe band over de hele flank.
    for (let y = 14; y < 17; y += 1) c.span(x0 - 1, x1 + 1, y, 'n');
  } else {
    // Roosters en een raampje in het midden.
    for (let x = x0 + 1; x < x1 - 1; x += 3) for (let y = 13; y < 18; y += 1) c.put(x, y, 'g');
  }
  const cab = hle18 ? HLE18_CAB : HLE13_CAB;
  stamp(c, cab, ROOF, 'left');
  stamp(c, cab, ROOF, 'right');

  if (diesel) {
    const cx = Math.round(W / 2);
    c.span(cx - 2, cx + 2, ROOF - 1, 'k');
    c.span(cx - 1, cx + 1, ROOF - 2, 'k');
  } else if (unit.panto) {
    pantograph(c, Math.round(W * 0.3), ROOF);
    pantograph(c, Math.round(W * 0.7), ROOF);
  }
  return c.sprite();
}
