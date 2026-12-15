import { useEffect, useState } from 'react';

import { isStudyDrawing } from '../api/contract';
import { PALETTE as DRAWING_PALETTE, colorAt } from '../avatar/drawing';
import { pngUri } from '../avatar/png';
import { queueDrawing } from '../avatar/render';
import data from './status.json';

/**
 * Hoe lang je vandaag al studeerde, rond je avatar (december 2026, richting A "Vuur" uit
 * https://claude.ai/artifact/Wf2gjZaw2Gki7APkcq11Y9). Zes treden: een vonkje (2u),
 * concentratielijnen (4u), opstijgende vonken (6u), navy met vlammetjes langs de kant (8u),
 * vlammen erboven (10u) en de tegel in brand (12u).
 *
 * `scripts/blokken/status.py` tekent wat voor elke avatar gelijk is (`status.json`): de
 * randen, het vuur en de vonken rond de tegel, en het masker van de concentratielijnen. Hier
 * komt de avatar zelf erbij: wat achtergrond is en wat figuur, lees je uit zijn pixels (de
 * hoekpixel is de achtergrond). Rond een figuur of een foto is er geen tegel om te kleuren;
 * dan komt enkel de buitenkant erover.
 *
 * Het beeld is `W` bij `H` pixels met de tegel van 20 op (`X`, `Y`): het steekt dus links,
 * rechts, onder en vooral boven de avatar uit. Het vuur blijft binnen `Y` pixels erboven,
 * wat in de ranglijst binnen de ruimte tussen twee rijen valt.
 */

/** De beelden in `status.json`, genoemd naar het uur waarop ze tot 15 december 2026 kwamen. */
export const STUDY_STATUS_TIERS = [2, 4, 6, 8, 10, 12] as const;
export type StudyTier = 0 | (typeof STUDY_STATUS_TIERS)[number];

/**
 * Vanaf hoeveel uur vandaag welk beeld. Tot 15 december 2026 was dat elk beeld om de twee uur
 * tot 12 uur; de gebruiker vond dat te ver om te halen. Nu schuift elk beeld twee uur op (dat
 * van 4 uur komt op 2 uur, ..., de tegel in brand op 10 uur) en valt het vonkje van 2 uur weg.
 */
const STUDY_STATUS_STEPS: readonly (readonly [hours: number, tier: StudyTier])[] = [
  [2, 4],
  [4, 6],
  [6, 8],
  [8, 10],
  [10, 12],
];

/** De trede bij zoveel seconden vandaag: 0 tot 2 uur niets, daarna om de twee uur een trede. */
export function studyTier(seconds: number): StudyTier {
  let tier: StudyTier = 0;
  for (const [hours, step] of STUDY_STATUS_STEPS) if (seconds >= hours * 3600) tier = step;
  return tier;
}

/** Het uur waarop een trede begint, voor wat je erover zegt ("vandaag al meer dan 10 uur"). */
export function studyTierHours(tier: StudyTier): number {
  return STUDY_STATUS_STEPS.find(([, step]) => step === tier)?.[0] ?? tier;
}

export const STATUS_W: number = data.w;
export const STATUS_H: number = data.h;
export const STATUS_X: number = data.x;
export const STATUS_Y: number = data.y;
export const STATUS_FRAMES: number = data.frames;
/** Lege kolommen tussen twee beelden, zodat een halve pixel naast niet het volgende toont. */
export const STATUS_GAP = 2;
const T = data.tile;

/** Hoe snel het beweegt: de vonken rustig, het vuur sneller. */
export const statusFrameMs = (tier: StudyTier) => (tier >= 8 ? 100 : 200);

/** De pixels van een tegel: rgb, 20 bij 20, rij na rij. */
type Tile = Uint8Array;

const hex = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));
const PALETTE = data.palette.map(hex);
const AVATARS = data.avatars as Record<string, { p: string[]; d: string }>;
const OUTER = data.outer as Record<string, string[]>;
const FOCUS = data.focus.map((mask) => mask.split('').map((bit) => bit === '1'));

const tiles = new Map<string, Tile>();

/** De tegel van een avatar uit de winkel of een tekening; `null` voor een figuur of foto. */
export function statusTile(avatar: string | null | undefined, drawing: string | null | undefined): { key: string; tile: Tile } | null {
  const key = avatar && AVATARS[avatar] ? `a:${avatar}` : isStudyDrawing(drawing) ? `d:${drawing}` : null;
  if (!key) return null;
  let tile = tiles.get(key);
  if (!tile) {
    tile = new Uint8Array(T * T * 3);
    if (key.startsWith('a:')) {
      const { p, d } = AVATARS[avatar!];
      const colors = p.map(hex);
      for (let i = 0; i < T * T; i++) tile.set(colors[parseInt(d[i], 36)], i * 3);
    } else {
      const colors = DRAWING_PALETTE.map(hex);
      for (let i = 0; i < T * T; i++) tile.set(colors[colorAt(drawing!, i)], i * 3);
    }
    if (tiles.size > 120) tiles.clear();
    tiles.set(key, tile);
  }
  return { key, tile };
}

// Dezelfde kleuren als `status.py`.
const NAVY = [14, 26, 54];
const NAVY2 = [36, 53, 95];
const LIFT = [52, 70, 118];
const LIFT2 = [78, 98, 152];
const YELLOW = [255, 210, 63];
const HOT = [255, 244, 190];
const ORANGE = [240, 122, 34];

const mix = (a: number[], b: number[], t: number) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));

/** De hoek van de tegel, zoals `borderRadius: size * 0.28`: een straal van 5 op 20. */
const R = 5;
const MASK = Array.from({ length: T * T }, (_, i) => {
  const x = i % T;
  const y = Math.floor(i / T);
  const corners: [number, number, boolean, boolean][] = [
    [R, R, x < R, y < R],
    [T - R, R, x >= T - R, y < R],
    [R, T - R, x < R, y >= T - R],
    [T - R, T - R, x >= T - R, y >= T - R],
  ];
  for (const [cx, cy, qx, qy] of corners) if (qx && qy) return (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= R * R + 0.5;
  return true;
});

/** De tegel in deze trede: de achtergrond gekleurd, de figuur zoals ze is. */
function tileFrame(tile: Tile, tier: StudyTier, frame: number): (number[] | null)[] {
  const bg = [tile[0], tile[1], tile[2]];
  const isFig = (i: number) => tile[i * 3] !== bg[0] || tile[i * 3 + 1] !== bg[1] || tile[i * 3 + 2] !== bg[2];
  const fig = Array.from({ length: T * T }, (_, i) => isFig(i));
  const near = (i: number) => {
    const x = i % T;
    return (x > 0 && fig[i - 1]) || (x < T - 1 && fig[i + 1]) || (i >= T && fig[i - T]) || (i < T * (T - 1) && fig[i + T]);
  };
  // Een figuur die zelf navy is, verdwijnt in navy: die krijgt een lichter vlak.
  let figCount = 0;
  let darkCount = 0;
  for (let i = 0; i < T * T; i++) {
    if (!fig[i]) continue;
    figCount++;
    const d = (tile[i * 3] - NAVY[0]) ** 2 + (tile[i * 3 + 1] - NAVY[1]) ** 2 + (tile[i * 3 + 2] - NAVY[2]) ** 2;
    if (d < 70 * 70) darkCount++;
  }
  const dark = darkCount > 0.3 * Math.max(1, figCount);
  const [base, line] = dark ? [LIFT, LIFT2] : [NAVY, NAVY2];
  const focus = FOCUS[frame % FOCUS.length];
  const out: (number[] | null)[] = new Array(T * T).fill(null);
  for (let i = 0; i < T * T; i++) {
    if (!MASK[i]) continue;
    let c = [tile[i * 3], tile[i * 3 + 1], tile[i * 3 + 2]];
    if (!fig[i]) {
      const on = focus[i];
      if (tier === 4 && on) c = mix(c, NAVY, 0.2);
      else if (tier === 6 && on) c = mix(c, ORANGE, 0.45);
      else if (tier >= 8) c = near(i) ? (tier === 8 ? YELLOW : HOT) : on ? line : base;
    }
    out[i] = c;
  }
  return out;
}

/**
 * De beelden naast elkaar, met `STATUS_GAP` lege kolommen ertussen. Zonder tegel blijft
 * het midden leeg, zodat de figuur of foto eronder doorschijnt.
 */
function composeStrip(tile: Tile | null, tier: StudyTier, frames: number) {
  const step = STATUS_W + STATUS_GAP;
  const w = step * frames;
  const h = STATUS_H;
  const d = new Uint8ClampedArray(w * h * 4);
  const layers = OUTER[String(tier)];
  for (let f = 0; f < frames; f++) {
    const layer = layers[f];
    const inner = tile ? tileFrame(tile, tier, f) : null;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < STATUS_W; x++) {
        let c: number[] | null = null;
        const tx = x - STATUS_X;
        const ty = y - STATUS_Y;
        if (inner && tx >= 0 && ty >= 0 && tx < T && ty < T && MASK[ty * T + tx]) c = inner[ty * T + tx];
        else {
          const char = layer[y * STATUS_W + x];
          if (char !== '.') c = PALETTE[parseInt(char, 36)];
        }
        if (!c) continue;
        const at = (y * w + f * step + x) * 4;
        d[at] = c[0];
        d[at + 1] = c[1];
        d[at + 2] = c[2];
        d[at + 3] = 255;
      }
    }
  }
  return { w, h, d };
}

const strips = new Map<string, string>();

/**
 * De status als PNG (alle beelden naast elkaar, of enkel het eerste wie stilstaat), zodra
 * hij getekend is. `scale`: zoveel schermpixels per pixel, zodat het niet wazig vergroot.
 */
export function useStatusStrip(
  source: { key: string; tile: Tile } | null,
  tier: StudyTier,
  frames: number,
  scale: number,
): string | null {
  const key = tier ? `${source?.key ?? '-'}:${tier}:${frames}:${scale}` : '';
  const [, setTick] = useState(0);
  const ready = key ? (strips.get(key) ?? null) : null;
  const hit = ready !== null;
  useEffect(() => {
    if (!key || hit) return;
    let alive = true;
    const stop = queueDrawing(
      `status:${key}`,
      () => {
        if (strips.has(key)) return;
        if (strips.size > 150) strips.delete(strips.keys().next().value as string);
        strips.set(key, pngUri(composeStrip(source?.tile ?? null, tier, frames), scale));
      },
      () => {
        if (alive) setTick((n) => n + 1);
      },
    );
    return () => {
      alive = false;
      stop();
    };
    // `key` zegt alles over de tegel, de trede, de beelden en de schaal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, hit]);
  return ready;
}
