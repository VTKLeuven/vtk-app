import { makeRng } from './random';

/**
 * Breng het blok (Robotdokter, december 2026): een arm met twee gewrichten, en jij
 * sleept de grijper. De arm rekent zelf uit hoe hij zijn gewrichten moet zetten
 * (inverse kinematica), maar daar zijn altijd twee antwoorden voor: de elleboog
 * boven of onder. Onder een plank door kan maar met de ene, over een muur maar met
 * de andere. Omklappen kan alleen waar er plaats is.
 *
 * Alles staat in het vak van de scènes (320 op 180, y naar beneden). Hoeken zijn in
 * radialen, met y naar boven zoals in de wiskunde: `a` is de schouder vanaf de
 * horizontale, `b` de elleboog ten opzichte van de bovenarm.
 */

export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Pose = { a: number; b: number };

export type ReachLevel = {
  block: Point;
  /** De krat tussen de arm en het blok. */
  crate: Rect;
  /** De muur voor de bak. */
  wall: Rect;
  bin: { x: number; w: number; rim: number };
  /** Alles waar de arm niet door mag, met de tafel en het plafond erbij. */
  obstacles: Rect[];
  start: Pose;
};

export const ARM = {
  base: { x: 160, y: 84 },
  upper: 72,
  fore: 64,
  /** Het blok is een vierkant met deze zijde. */
  block: 14,
  /** Zo dicht moet de grijper bij het blok om het te pakken. */
  grasp: 9,
  table: 164,
  /** Hoe dik een lid is, als marge rond elk obstakel. */
  thick: 4,
  /** De elleboog plooit niet verder dan dit, en nooit helemaal gestrekt. */
  maxB: (166 * Math.PI) / 180,
  minB: (2 * Math.PI) / 180,
};

const RAD = Math.PI / 180;

export function elbowOf(pose: Pose): Point {
  return { x: ARM.base.x + ARM.upper * Math.cos(pose.a), y: ARM.base.y - ARM.upper * Math.sin(pose.a) };
}

export function tipOf(pose: Pose): Point {
  const elbow = elbowOf(pose);
  return { x: elbow.x + ARM.fore * Math.cos(pose.a + pose.b), y: elbow.y - ARM.fore * Math.sin(pose.a + pose.b) };
}

/** Hoe ver de grijper kan: de ring tussen het verschil en de som van de leden. */
/**
 * De ring die de grijper haalt. Binnenaan beslist de elleboog: hij plooit hoogstens
 * tot `maxB`, en dan staat de grijper nog 18 eenheden van de schouder.
 */
export const REACH = { min: 20, max: ARM.upper + ARM.fore - 1 };

/** Trekt een punt binnen de ring die de arm kan halen. */
export function clampToReach(point: Point): Point {
  const dx = point.x - ARM.base.x;
  const dy = point.y - ARM.base.y;
  const distance = Math.hypot(dx, dy) || 1;
  const wanted = Math.min(REACH.max, Math.max(REACH.min, distance));
  return { x: ARM.base.x + (dx / distance) * wanted, y: ARM.base.y + (dy / distance) * wanted };
}

/** De gewrichten voor een plaats van de grijper, met de elleboog aan kant `side` (het teken van `b`). */
export function solveIk(point: Point, side: 1 | -1): Pose | null {
  const x = point.x - ARM.base.x;
  const y = ARM.base.y - point.y;
  const cos = (x * x + y * y - ARM.upper ** 2 - ARM.fore ** 2) / (2 * ARM.upper * ARM.fore);
  if (cos < -1 || cos > 1) return null;
  const b = side * Math.max(ARM.minB, Math.acos(cos));
  const a = unwrap(Math.atan2(y, x) - Math.atan2(ARM.fore * Math.sin(b), ARM.upper + ARM.fore * Math.cos(b)));
  return withinLimits({ a, b }) ? { a, b } : null;
}

/** De schouder draait helemaal rond: een hoek tussen -180° en 180°. */
function unwrap(a: number): number {
  return a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
}

/** Hoe ver de schouder moet draaien, langs de korte kant. */
export function turn(from: number, to: number): number {
  return unwrap(to - from);
}

/** Wat de gewrichten echt kunnen. Gestrekt mag (omklappen gaat erdoor), enkel niet als eindstand van IK. */
function withinLimits(pose: Pose): boolean {
  return Math.abs(pose.b) <= ARM.maxB;
}

/** Aan welke kant de elleboog staat: het teken van de elleboog. */
export const sideOf = (pose: Pose): 1 | -1 => (pose.b >= 0 ? 1 : -1);

// ── Botsen ──────────────────────────────────────────────────────────────────────

function segmentHitsRect(p: Point, q: Point, rect: Rect, margin: number): boolean {
  const minX = rect.x - margin;
  const maxX = rect.x + rect.w + margin;
  const minY = rect.y - margin;
  const maxY = rect.y + rect.h + margin;
  // Liang-Barsky: knip het lijnstuk af tegen de rechthoek.
  let t0 = 0;
  let t1 = 1;
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const edges: [number, number][] = [
    [-dx, p.x - minX],
    [dx, maxX - p.x],
    [-dy, p.y - minY],
    [dy, maxY - p.y],
  ];
  for (const [pp, qq] of edges) {
    if (pp === 0) {
      if (qq < 0) return false;
    } else {
      const r = qq / pp;
      if (pp < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return true;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Het blok als het in de grijper hangt. */
export function carriedBlock(tip: Point): Rect {
  const half = ARM.block / 2;
  return { x: tip.x - half, y: tip.y - half + 2, w: ARM.block, h: ARM.block };
}

/** Het eerste obstakel waar de arm (en het blok, als hij het draagt) tegen zit, of -1. */
export function collision(level: ReachLevel, pose: Pose, carrying: boolean, margin = ARM.thick): number {
  if (!withinLimits(pose)) return -2;
  const elbow = elbowOf(pose);
  const tip = tipOf(pose);
  const block = carrying ? carriedBlock(tip) : null;
  for (let index = 0; index < level.obstacles.length; index += 1) {
    const rect = level.obstacles[index];
    if (segmentHitsRect(ARM.base, elbow, rect, margin) || segmentHitsRect(elbow, tip, rect, margin)) return index;
    if (block && rectsOverlap(block, rect)) return index;
  }
  return -1;
}

/**
 * Van `from` naar `to` in kleine stapjes van de gewrichten; botst het onderweg, dan
 * blijft de arm staan waar het nog vrij was. Zo gaat hij nooit door een plank.
 */
export function moveToward(level: ReachLevel, from: Pose, to: Pose, carrying: boolean): { pose: Pose; hit: number } {
  const da = turn(from.a, to.a);
  const span = Math.max(Math.abs(da), Math.abs(to.b - from.b));
  const count = Math.max(1, Math.ceil(span / (1.5 * RAD)));
  let pose = from;
  for (let step = 1; step <= count; step += 1) {
    const f = step / count;
    const next = { a: unwrap(from.a + da * f), b: from.b + (to.b - from.b) * f };
    const hit = collision(level, next, carrying);
    if (hit !== -1) return { pose, hit };
    pose = next;
  }
  return { pose, hit: -1 };
}

/** Omklappen: dezelfde plaats van de grijper, de elleboog aan de andere kant. */
export function flipTarget(pose: Pose): Pose | null {
  return solveIk(tipOf(pose), sideOf(pose) === 1 ? -1 : 1);
}

/** Of het blok in de bak hangt, laag genoeg om het los te laten. */
export function inBin(level: ReachLevel, tip: Point): boolean {
  const block = carriedBlock(tip);
  const inner = { left: level.bin.x + 3, right: level.bin.x + level.bin.w - 3 };
  return block.x >= inner.left && block.x + block.w <= inner.right && block.y + block.h >= level.bin.rim + 6;
}

export function canGrasp(level: ReachLevel, tip: Point): boolean {
  return Math.hypot(tip.x - level.block.x, tip.y - level.block.y) <= ARM.grasp;
}

// ── Een opgave maken, en nagaan dat ze kan ──────────────────────────────────────

/**
 * Het raster van gewrichtsstanden waarin gezocht wordt: om de 2°, en de elleboog
 * nooit helemaal gestrekt (daar wisselt hij van kant, en dat kan enkel met omklappen).
 */
const STEP = 2 * RAD;
const A_COUNT = 180;
const B_VALUES: number[] = [];
for (let deg = 166; deg >= 2; deg -= 2) B_VALUES.push(-deg * RAD);
for (let deg = 2; deg <= 166; deg += 2) B_VALUES.push(deg * RAD);
const B_COUNT = B_VALUES.length;
const HALF = B_COUNT / 2;

const poseAt = (ai: number, bi: number): Pose => ({ a: -Math.PI + ai * STEP, b: B_VALUES[bi] });

function nearestCell(pose: Pose): [number, number] {
  const ai = ((Math.round((unwrap(pose.a) + Math.PI) / STEP) % A_COUNT) + A_COUNT) % A_COUNT;
  // De elleboog: eerst de negatieve standen (-166° tot -2°), dan de positieve (2° tot 166°).
  const degrees = Math.min(166, Math.max(2, Math.abs(pose.b) / RAD));
  const steps = Math.round((degrees - 2) / 2);
  const bi = pose.b < 0 ? HALF - 1 - steps : HALF + steps;
  return [ai, bi];
}

/** Zoekt een weg in het raster, met omklappen als extra stap. Ruimere marge dan het spel. */
function search(level: ReachLevel, from: Pose, goal: (tip: Point) => boolean, carrying: boolean, flips: boolean): Pose[] | null {
  const margin = ARM.thick + 1.5;
  const total = A_COUNT * B_COUNT;
  const free = new Uint8Array(total);
  for (let ai = 0; ai < A_COUNT; ai += 1) {
    for (let bi = 0; bi < B_COUNT; bi += 1) free[ai * B_COUNT + bi] = collision(level, poseAt(ai, bi), carrying, margin) === -1 ? 1 : 0;
  }
  const [sa, sb] = nearestCell(from);
  const startId = sa * B_COUNT + sb;
  if (!free[startId]) return null;
  const previous = new Int32Array(total).fill(-1);
  previous[startId] = startId;
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  queue[tail++] = startId;
  const lookup = (pose: Pose) => {
    const [ai, bi] = nearestCell(pose);
    return ai * B_COUNT + bi;
  };
  while (head < tail) {
    const id = queue[head++];
    const ai = Math.floor(id / B_COUNT);
    const bi = id % B_COUNT;
    const pose = poseAt(ai, bi);
    if (goal(tipOf(pose))) {
      const path: Pose[] = [];
      let at = id;
      while (at !== startId) {
        path.push(poseAt(Math.floor(at / B_COUNT), at % B_COUNT));
        at = previous[at];
      }
      path.push(poseAt(sa, sb));
      return path.reverse();
    }
    const visit = (next: number) => {
      if (next >= 0 && next < total && free[next] && previous[next] === -1) {
        previous[next] = id;
        queue[tail++] = next;
      }
    };
    for (let da = -1; da <= 1; da += 1) {
      for (let db = -1; db <= 1; db += 1) {
        if (!da && !db) continue;
        // De schouder draait rond: na de laatste stand komt de eerste.
        const na = (ai + da + A_COUNT) % A_COUNT;
        const nb = bi + db;
        // Over gestrekt heen kan niet: dan zou de elleboog van kant wisselen.
        if (nb < 0 || nb >= B_COUNT || (nb < HALF) !== (bi < HALF)) continue;
        visit(na * B_COUNT + nb);
      }
    }
    if (flips) {
      const target = flipTarget(pose);
      if (target) {
        // Het omklappen zelf moet ook vrij zijn, langs de hele weg.
        const da = turn(pose.a, target.a);
        const span = Math.max(Math.abs(da), Math.abs(target.b - pose.b));
        const count = Math.ceil(span / STEP);
        let clear = true;
        for (let step = 1; step < count && clear; step += 1) {
          const f = step / count;
          const mid = { a: unwrap(pose.a + da * f), b: pose.b + (target.b - pose.b) * f };
          if (Math.abs(mid.b) < ARM.minB) {
            if (collision(level, mid, carrying, margin) !== -1) clear = false;
          } else if (!free[lookup(mid)]) {
            clear = false;
          }
        }
        if (clear) visit(lookup(target));
      }
    }
  }
  return null;
}

/** De hele oplossing: naar het blok, en daarna met het blok naar de bak. */
export function solve(level: ReachLevel, flips = true): { pick: Pose[]; place: Pose[] } | null {
  const pick = search(level, level.start, (tip) => canGrasp(level, tip), false, flips);
  if (!pick) return null;
  const place = search(level, pick[pick.length - 1], (tip) => inBin(level, tip), true, flips);
  if (!place) return null;
  return { pick, place };
}

function build(parts: Omit<ReachLevel, 'obstacles'>): ReachLevel {
  const obstacles: Rect[] = [
    // De tafel en het plafond: de arm blijft in beeld.
    { x: -40, y: ARM.table, w: 400, h: 60 },
    { x: -40, y: -60, w: 400, h: 60 },
    // De zuil onder de schouder staat erachter: de arm hangt ervoor.
    // De wanden van de bak.
    { x: parts.bin.x, y: parts.bin.rim, w: 3, h: ARM.table - parts.bin.rim },
    { x: parts.bin.x + parts.bin.w - 3, y: parts.bin.rim, w: 3, h: ARM.table - parts.bin.rim },
  ];
  obstacles.push(parts.crate, parts.wall);
  return { ...parts, obstacles };
}

/** Een ruwe opgave uit een zaadje, nog niet nagekeken. */
function draft(seed: number): ReachLevel {
  const rng = makeRng(seed);
  // Links het blok op tafel, met een krat ervoor. Met de elleboog laag ligt de onderarm
  // vlak over de tafel en raakt hij de krat; met de elleboog hoog komt hij er steil
  // boven langs. Rechts een muur met de bak erachter: daar moet de elleboog ook hoog,
  // maar aan de andere kant van de arm. Wie het blok heeft, moet dus omklappen.
  const blockX = rng.int(66, 80);
  const block = { x: blockX, y: ARM.table - ARM.block / 2 };
  const crateHeight = rng.int(24, 34);
  const crate: Rect = { x: blockX + rng.int(14, 20), y: ARM.table - crateHeight, w: rng.int(26, 34), h: crateHeight };
  const wallX = rng.int(204, 212);
  const wallTop = rng.int(94, 108);
  const wall: Rect = { x: wallX, y: wallTop, w: 8, h: ARM.table - wallTop };
  const binX = wallX + rng.int(14, 20);
  const bin = { x: binX, w: rng.int(36, 40), rim: ARM.table - rng.int(24, 30) };
  const start = solveIk({ x: 200, y: 44 }, -1)!;
  return build({ block, crate, wall, bin, start });
}

/**
 * Zoveel opgaven zijn er; `npm run spel:check` kijkt ze alle na: ze kunnen, en niet
 * zonder om te klappen. Zoeken kost op een telefoon te veel tijd om het bij elke ronde
 * te doen; het spel zoekt enkel als je opgeeft, om te tonen hoe het kan.
 */
export const REACH_LEVELS = 64;

export function makeReach(index: number): ReachLevel {
  return draft(1 + (((index % REACH_LEVELS) + REACH_LEVELS) % REACH_LEVELS));
}

/** De weg die het spel toont na opgeven: naar het blok, en met het blok naar de bak. */
export function solutionPath(index: number): { pick: Pose[]; place: Pose[] } | null {
  const level = makeReach(index);
  const found = solve(level);
  if (!found) return null;
  return { pick: smooth(level, found.pick, false), place: smooth(level, found.place, true) };
}

/** Maakt een gevonden weg glad: rechte stukken waar dat vrij is, binnen dezelfde kant. */
export function smooth(level: ReachLevel, path: Pose[], carrying: boolean): Pose[] {
  if (path.length < 3) return path;
  const out: Pose[] = [path[0]];
  let anchor = 0;
  for (let index = 2; index < path.length; index += 1) {
    const from = path[anchor];
    const to = path[index];
    const sameSide = sideOf(from) === sideOf(to) && sideOf(path[index - 1]) === sideOf(from);
    const { hit } = sameSide ? moveToward(level, from, to, carrying) : { hit: 0 };
    if (hit !== -1) {
      out.push(path[index - 1]);
      anchor = index - 1;
    }
  }
  out.push(path[path.length - 1]);
  return out;
}

