import { useEffect, useState } from 'react';

import type { AppStudyLook } from '../api/contract';
import { pngUri } from './png';
import { blank, buildFigure, crop, fillRect, front, noise, paste, renderFigure, type FigurePart, type Picture } from './voxel';

/**
 * Figuren tekenen zonder dat de app hapert (december 2026).
 *
 * Eén figuur tekenen kost op een telefoon enkele tientallen milliseconden, en een groep
 * van tachtig is dan seconden werk. Daarom gaat alles door één wachtrij die per beeld
 * werkt en tussendoor de app laat ademen, en wordt elk beeld bewaard: een figuur die je
 * één keer zag, staat er de volgende keer meteen.
 */

export type FigureImage = { uri: string; w: number; h: number };

/** Een vaste sleutel voor een figuur, onafhankelijk van de volgorde van de velden. */
export function lookKey(look: AppStudyLook): string {
  return [
    look.body,
    look.height,
    look.build,
    look.muscles,
    look.skin,
    look.brows,
    look.nose,
    look.mouth,
    look.jaw,
    look.freckles,
    look.eyes,
    look.hair,
    look.hairColor,
    look.beard ?? '',
    look.glasses ?? '',
    look.top,
    look.bottom,
    look.shoes,
    look.head ?? '',
    [...(look.extras ?? [])].sort().join('+'),
  ].join('|');
}

const images = new Map<string, FigureImage>();
const fronts = new Map<string, Picture>();
const MAX_IMAGES = 400;

function remember(key: string, image: FigureImage) {
  if (images.size >= MAX_IMAGES) images.delete(images.keys().next().value as string);
  images.set(key, image);
}

type Job = { key: string; run: () => void; waiting: (() => void)[] };
const queue: Job[] = [];
const byKey = new Map<string, Job>();
let pumping = false;

/** Werkt de wachtrij af, telkens zo'n twaalf milliseconden en dan even niet. */
function pump() {
  const start = Date.now();
  while (queue.length > 0 && Date.now() - start < 12) {
    const job = queue.shift()!;
    byKey.delete(job.key);
    try {
      job.run();
    } catch {
      // Een figuur die niet lukt, blijft leeg; de rest van de rij gaat door.
    }
    for (const done of job.waiting) done();
  }
  if (queue.length > 0) setTimeout(pump, 0);
  else pumping = false;
}

function schedule(key: string, run: () => void, done: () => void, urgent = false) {
  const known = byKey.get(key);
  if (known) {
    known.waiting.push(done);
    return;
  }
  const job = { key, run, waiting: [done] };
  byKey.set(key, job);
  if (urgent) queue.unshift(job);
  else queue.push(job);
  if (!pumping) {
    pumping = true;
    setTimeout(pump, 0);
  }
}

const imageKey = (look: AppStudyLook, part: FigurePart, scale: number, turns: number) => `${part}:${scale}:${turns}:${lookKey(look)}`;

/** Een figuur of een stuk ervan als beeld, al getekend of `null`. */
export function figureImageNow(look: AppStudyLook, part: FigurePart, scale: number, turns = 0): FigureImage | null {
  return images.get(imageKey(look, part, scale, turns)) ?? null;
}

/**
 * Een figuur als beeld, zodra het getekend is. `urgent` gaat voor in de rij: de figuur
 * die je nu aanpast, wacht niet op de tegels eronder.
 */
export function useFigureImage(look: AppStudyLook | null, part: FigurePart = 'portret', scale = 4, turns = 0, urgent = false): FigureImage | null {
  const key = look ? imageKey(look, part, scale, turns) : '';
  const [, setTick] = useState(0);
  const ready = key ? (images.get(key) ?? null) : null;
  useEffect(() => {
    if (!look || !key || images.has(key)) return;
    let alive = true;
    schedule(
      key,
      () => {
        if (images.has(key)) return;
        const picture = renderFigure(look, part, turns);
        remember(key, { uri: pngUri(picture, scale), w: picture.w, h: picture.h });
      },
      () => {
        if (alive) setTick((n) => n + 1);
      },
      urgent,
    );
    return () => {
      alive = false;
    };
    // `key` zegt alles over `look`, `part`, `scale` en `turns`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, urgent]);
  return ready;
}

// ── De groepsfoto ─────────────────────────────────────────────────────────

/** Iedereen recht van voren, bijgesneden: hetzelfde beeld als het portret, maar helemaal. */
function frontOf(look: AppStudyLook): Picture {
  const key = lookKey(look);
  const known = fronts.get(key);
  if (known) return known;
  const picture = crop(front(buildFigure(look)), 0);
  if (fronts.size >= MAX_IMAGES) fronts.delete(fronts.keys().next().value as string);
  fronts.set(key, picture);
  return picture;
}

/** Hoever twee mensen naast elkaar staan, en hoeveel hoger een rij erachter staat. */
const STEP = 22;
const ROW_UP = 13;
const MAX_PER_ROW = 9;

export type GroupPhoto = FigureImage & {
  /** Waar elk lid staat, in pixels van het beeld (voor een tik op iemand). */
  people: { id: string; x: number; y: number; w: number; h: number }[];
};

type Member = { id: string; look: AppStudyLook };

/** Hoe de groep staat: vooraan de eerste, en per rij erachter wat hoger en een halve stap opzij. */
function arrange(count: number): { row: number; col: number; perRow: number }[] {
  const rows = Math.max(1, Math.ceil(count / MAX_PER_ROW));
  const perRow = Math.ceil(count / rows);
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / perRow);
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    return { row, col: index - row * perRow, perRow: inRow };
  });
}

/** Het kasteel van Arenberg achter de groep, zoals op elke groepsfoto van het praesidium. */
function castle(im: Picture, cx: number, ground: number, width: number, wallH: number) {
  const brick = (x: number, y: number) => (noise(x, y, 3) % 7 === 0 ? '#A85A46' : y % 3 === 0 ? '#B86A55' : '#C0735C');
  const slate = (x: number, y: number) => (noise(x, y, 4) % 5 === 0 ? '#5E6678' : '#6B7385');
  const stone = (x: number, y: number) => (noise(x, y, 7) % 6 === 0 ? '#CFC3AC' : '#DDD3BF');
  const window = (x: number, y: number, h = 6) => {
    fillRect(im, x, y, 5, h, '#E6DCC8');
    fillRect(im, x + 1, y + 1, 3, h - 2, '#4F5A72');
    fillRect(im, x + 2, y + 1, 1, h - 2, '#E6DCC8');
  };
  const x0 = Math.round(cx - width / 2);
  const top = ground - wallH;
  fillRect(im, x0, top, width, wallH, brick);
  // Een steil leien dak met dakkapellen.
  const roof = 12;
  for (let k = 0; k < roof; k++) fillRect(im, x0 + k, top - roof + k, width - k * 2, 1, slate);
  for (let x = x0 + 14; x < x0 + width - 18; x += 16) {
    fillRect(im, x, top - 7, 6, 7, stone);
    for (let k = 0; k < 3; k++) fillRect(im, x + k, top - 8 - k, 6 - k * 2, 1, stone);
    fillRect(im, x + 2, top - 5, 2, 4, '#4F5A72');
  }
  for (let x = x0 + 6; x < x0 + width - 8; x += 10) for (let y = top + 4; y < ground - 8; y += 11) window(x, y);
  // In het midden de gotische travee in zandsteen, met een spits.
  const mx = Math.round(cx) - 9;
  fillRect(im, mx, top - 6, 18, wallH + 6, stone);
  for (let k = 0; k < 14; k++) fillRect(im, mx + Math.floor(k * 0.65), top - 6 - k, 18 - Math.floor(k * 0.65) * 2, 1, k > 10 ? slate : stone);
  for (let y = top - 2; y < ground - 8; y += 11) window(mx + 6, y, 8);
  // Twee hoektorens met een uivormige spits.
  for (const tx of [x0 - 8, x0 + width - 8]) {
    fillRect(im, tx, top - 14, 16, wallH + 14, brick);
    for (let y = top - 10; y < ground - 8; y += 11) window(tx + 5, y);
    for (let k = 0; k < 8; k++) fillRect(im, tx - 1 + k, top - 15 - k, 18 - k * 2, 1, slate);
    const by = top - 23;
    for (let k = -4; k <= 4; k++) {
      const half = Math.round(Math.sqrt(Math.max(0, 1 - (k / 4.6) ** 2)) * 4);
      fillRect(im, tx + 8 - half, by - 4 + k, half * 2, 1, '#4F576A');
    }
    fillRect(im, tx + 7, by - 12, 2, 4, '#4F576A');
    fillRect(im, tx + 7, by - 15, 2, 2, '#EDBD22');
  }
}

/**
 * De groepsfoto: iedereen met een figuur, recht van voren, in rijen op het gras voor het
 * kasteel van Arenberg. Wie achteraan staat, staat hoger en een halve stap opzij, zodat
 * elk hoofd te zien is.
 */
export function composeGroupPhoto(members: Member[], scale: number): GroupPhoto {
  const pictures = members.map((member) => frontOf(member.look));
  const spots = arrange(members.length);
  const rows = spots.reduce((max, spot) => Math.max(max, spot.row + 1), 1);
  const widest = spots.reduce((max, spot) => Math.max(max, spot.perRow), 1);
  const tallest = pictures.reduce((max, picture) => Math.max(max, picture.h), 60);
  const margin = 12;
  const w = Math.max(160, (widest - 1) * STEP + 40 + margin * 2 + STEP / 2);
  // Van boven: de spitsen van het kasteel, de hoofden van de achterste rij, en de voeten vooraan.
  const heads = margin + 52;
  const ground = heads + (rows - 1) * ROW_UP + tallest;
  const h = ground + 10;
  const grass = Math.round(ground - tallest * 0.45);
  const im = blank(w, h, '#DDE8F1');
  // Bomen achter het kasteel, het kasteel, en het gras.
  for (let x = 0; x < w; x++) {
    const crown = Math.round(Math.sin(x / 7) * 3 + Math.sin(x / 3.3) * 2);
    const from = heads + 4 + crown;
    fillRect(im, x, from, 1, grass - from, (xx, yy) => (noise(xx, yy, 5) % 4 === 0 ? '#4E8A3E' : '#5C9A48'));
  }
  castle(im, w / 2, grass, Math.min(w - 50, 260), grass - (heads - 4));
  fillRect(im, 0, grass, w, h - grass, (x, y) => (noise(x, y, 6) % 7 === 0 ? '#6FA44E' : '#7DB35A'));

  const people: GroupPhoto['people'] = [];
  // Achteraan eerst, zodat wie vooraan staat ervoor komt.
  const order = spots.map((spot, index) => ({ spot, index })).sort((a, b) => b.spot.row - a.spot.row || a.spot.col - b.spot.col);
  for (const { spot, index } of order) {
    const picture = pictures[index];
    const rowWidth = (spot.perRow - 1) * STEP;
    const cx = w / 2 - rowWidth / 2 + spot.col * STEP + (spot.row % 2 ? STEP / 2 : 0);
    const feet = ground - spot.row * ROW_UP;
    const x = Math.round(cx - picture.w / 2);
    const y = feet - picture.h;
    paste(im, picture, x, y);
    people.push({ id: members[index].id, x, y, w: picture.w, h: picture.h });
  }
  return { uri: pngUri(im, scale), w, h, people };
}

const photos = new Map<string, GroupPhoto>();

/** De groepsfoto, zodra ze klaar is. Elke figuur is een eigen stap in de wachtrij. */
export function useGroupPhoto(members: Member[], scale: number): GroupPhoto | null {
  const key = `${scale}:${members.map((member) => `${member.id}=${lookKey(member.look)}`).join(',')}`;
  const [, setTick] = useState(0);
  const ready = members.length > 0 ? (photos.get(key) ?? null) : null;
  useEffect(() => {
    if (members.length === 0 || photos.has(key)) return;
    let alive = true;
    let left = members.length;
    const compose = () =>
      schedule(
        `foto:${key}`,
        () => {
          if (photos.size > 20) photos.delete(photos.keys().next().value as string);
          photos.set(key, composeGroupPhoto(members, scale));
        },
        () => {
          if (alive) setTick((n) => n + 1);
        },
      );
    for (const member of members) {
      schedule(
        `front:${lookKey(member.look)}`,
        () => void frontOf(member.look),
        () => {
          left -= 1;
          if (left === 0) compose();
        },
      );
    }
    return () => {
      alive = false;
    };
    // `key` zegt alles over de leden en hun figuur.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return ready;
}
