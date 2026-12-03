import data from './sprites.json';

/**
 * De tekeningen van de gebouwen, als PNG in een data-URI.
 *
 * `sprites.json` komt uit `scripts/blokken/maak.py` en bewaart elk beeld één keer.
 * Een PNG met een palet draagt zijn kleuren in een eigen blok (`PLTE`), dus een
 * thema of de nacht is hetzelfde beeld met een ander blok ertussen. `head` en `PLTE`
 * zijn allebei een veelvoud van drie bytes, en dan is base64 gewoon achter elkaar
 * te plakken.
 */

type Raw = { w: number; h: number; head: string; colors: number[]; tail: string };
type Data = { stages: number[]; palettes: Record<string, string>; crane: Raw; buildings: Record<string, Raw[]> };
const { stages, palettes, crane, buildings } = data as Data;

/** Een beeld in blokjes: `w` bij `h`, onderaan staat altijd de voorste hoek van het perceel. */
export type Sprite = { uri: string; w: number; h: number };
export type Look = { theme: string; night: boolean };

const CRC = Array.from({ length: 256 }, (_, start) => {
  let value = start;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(bytes: number[]): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const uint32 = (value: number) => [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255];

const cache = new Map<string, Sprite>();

function paint(id: string, raw: Raw, look: Look): Sprite {
  const night = look.night ? 'nacht' : 'dag';
  const palette = palettes[`${look.theme}-${night}`] ?? palettes[`gewoon-${night}`];
  const key = `${id}:${look.theme}:${night}`;
  const known = cache.get(key);
  if (known) return known;

  // Kleur 0 is doorzichtig; daarna de kleuren van dit beeld, in hun eigen volgorde.
  const body = [0x50, 0x4c, 0x54, 0x45, 0, 0, 0];
  for (const color of raw.colors) {
    for (let part = 0; part < 3; part += 1) body.push(parseInt(palette.substr(color * 6 + part * 2, 2), 16));
  }
  const bytes = [...uint32(body.length - 4), ...body, ...uint32(crc32(body))];
  const sprite = {
    uri: `data:image/png;base64,${raw.head}${btoa(String.fromCharCode(...bytes))}${raw.tail}`,
    w: raw.w,
    h: raw.h,
  };
  cache.set(key, sprite);
  return sprite;
}

/**
 * Een gebouw, of de werf ervan. `progress` is van 0 tot 1; pas op 1 is het af. Een
 * sleutel die deze app niet kent (een nieuwer gebouw), is een werf van het park.
 */
export function buildingSprite(key: string, progress: number, look: Look): Sprite {
  const known = buildings[key];
  const images = known ?? buildings.bos;
  let stage = known && progress >= 1 ? images.length - 1 : 0;
  if (progress < 1) {
    stages.forEach((from, index) => {
      if (index > 0 && progress >= (stages[index - 1] + from) / 2) stage = index;
    });
  }
  return paint(`${key}:${stage}`, images[stage], look);
}

/** Een perceel op het eiland waar nog niets staat. */
export function emptySprite(look: Look): Sprite {
  return paint('leeg', buildings.leeg[0], look);
}

/** De kraan staat achteraan het perceel en hoort dus onder het gebouw getekend te worden. */
export function craneSprite(look: Look): Sprite {
  return paint('kraan', crane, look);
}
