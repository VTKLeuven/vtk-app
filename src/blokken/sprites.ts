import type { AppStudyVisitorKey } from '../api/contract';
import plansData from './plans.json';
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

export type Raw = { w: number; h: number; head: string; colors: number[]; tail: string };
/** Een beeld van de straat, met zijn maat in blokjes: `x` naar rechtsonder, `y` naar linksonder. */
export type StreetRaw = Raw & { x: number; y: number };
/** Waar iets naartoe kijkt. Wie rijdt, kan ook schuin. */
export type Heading = 'x+' | 'x-' | 'y+' | 'y-';
export type CarHeading = Heading | 'x+y+' | 'x-y+' | 'x-y-' | 'x+y-';
type Data = {
  stages: number[];
  bigStages: number[];
  palettes: Record<string, string>;
  crane: Raw;
  bigCrane: Raw;
  buildings: Record<string, Raw[]>;
  landmarks: Record<string, Raw[]>;
  street: {
    walkers: Record<Heading, StreetRaw>[];
    cars: Record<CarHeading, StreetRaw>[];
    visitors: Record<AppStudyVisitorKey, StreetRaw>;
    /** Angela, de camionette van VTK. */
    van: Record<CarHeading, StreetRaw>;
    /** De kerstman in zijn slee: vier beelden (de rendieren galopperen, hij zwaait), elk in vier richtingen. */
    slee: Record<Heading, StreetRaw>[];
    /** De cadeautjes die hij laat vallen. */
    cadeaus: StreetRaw[];
    /** De vogels (haan, uil, specht, zwaluw), en wat een groepsgenoot achterlaat (`scripts/blokken/bezoek.py`). */
    bezoek: Record<FigureKey, StreetRaw>;
    /** De zestien bloemen om op bezoek achter te laten (`BLOEMEN` in `bezoek.py`); de eerste is `bloem`. */
    bloemen: StreetRaw[];
  };
  /** Per gebouw en per beeld (de vier werven en dan af): waar een vogel op het dak staat. */
  roofs: Record<string, number[][]>;
  /** Op welke hoogte van de werf elke ruïne instortte (`RUINE_STAGES` in `ruine.py`). */
  ruinStages: number[];
  /** Een werf die niet af raakte, als ruïne: per gebouw een per hoogte in `ruinStages`. */
  ruins: Record<string, Raw[]>;
  /** Waar een vogel op die ruïne staat, zoals `roofs`. */
  ruinRoofs: Record<string, number[][]>;
};
const { stages, bigStages, palettes, crane, bigCrane, buildings, landmarks, street, roofs, ruinStages, ruins, ruinRoofs } = data as Data;

/** Wat er op een eiland van een groep of van een vriend kan staan. */
export type FigureKey = 'haan' | 'uil' | 'specht' | 'zwaluw' | 'bloem' | 'briefje' | 'tekening';

/** Een beeld in blokjes: `w` bij `h`, onderaan staat altijd de voorste hoek van het perceel. */
export type Sprite = { uri: string; w: number; h: number };
export type StreetSprite = Sprite & { x: number; y: number };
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
  return paintWith(id, raw, palettes[`${look.theme}-${night}`] ?? palettes[`gewoon-${night}`], `${look.theme}:${night}`);
}

/**
 * Een beeld met een eigen kleurentabel, zoals `feest.json` (`src/blokken/feest.ts`). `variant`
 * hoort bij de sleutel van de cache: hetzelfde beeld in een ander palet is een ander beeld.
 */
export function paintWith(id: string, raw: Raw, palette: string, variant: string): Sprite {
  const key = `${id}:${variant}`;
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

/** Welk beeld bij deze voortgang hoort: de werf waar ze het dichtst bij zit, of het laatste als het af is. */
function stageAt(progress: number, from: number[]): number {
  if (progress >= 1) return from.length;
  let stage = 0;
  from.forEach((start, index) => {
    if (index > 0 && progress >= (from[index - 1] + start) / 2) stage = index;
  });
  return stage;
}

/**
 * Vanaf welke voortgang elk beeld van een gewoon gebouw te zien is: de vier werven, en op 1
 * het gebouw dat af is. Zo weet de widget wanneer het volgende beeld komt (`widget.ts`).
 */
export const BUILDING_STEPS = [0, ...stages.slice(1).map((start, index) => (stages[index] + start) / 2), 1];

/**
 * Een gebouw, of de werf ervan. `progress` is van 0 tot 1; pas op 1 is het af. Een
 * sleutel die deze app niet kent (een nieuwer gebouw), is een werf van het park.
 */
export function buildingSprite(key: string, progress: number, look: Look): Sprite {
  const known = buildings[key];
  const images = known ?? buildings.bos;
  const stage = known || progress < 1 ? stageAt(progress, stages) : 0;
  return paint(`${key}:${stage}`, images[stage], look);
}

/**
 * Waar een vogel op dit gebouw staat, in de blokjes van zijn beeld (`dak` in `maak.py`): het
 * midden van het hoogste platte stuk dak, van het beeld dat `buildingSprite` kiest.
 */
export function roofOf(key: string, progress: number): { x: number; y: number } {
  const known = roofs[key];
  const stage = known || progress < 1 ? stageAt(progress, stages) : 0;
  const [x, y] = (known ?? roofs.bos)[stage];
  return { x, y };
}

/** Welke ruïne bij een werf op deze voortgang hoort: die waarvan de hoogte het dichtst ligt. */
function ruinAt(progress: number): number {
  let best = 0;
  ruinStages.forEach((stage, index) => {
    if (Math.abs(stage - progress) < Math.abs(ruinStages[best] - progress)) best = index;
  });
  return best;
}

/**
 * Een werf die niet af raakte en dus nooit meer af raakt (december 2026): ze is ingestort
 * (`scripts/blokken/ruine.py`). Hoe hoger ze stond, hoe meer muur er overblijft. Een sleutel
 * die deze app niet kent, blijft de werf die `buildingSprite` ervan maakt.
 */
export function ruinSprite(key: string, progress: number, look: Look): Sprite {
  const images = ruins[key];
  if (!images) return buildingSprite(key, Math.min(progress, 0.99), look);
  const stage = ruinAt(progress);
  return paint(`ruine:${key}:${stage}`, images[stage], look);
}

/** Waar een vogel op een ruïne staat, zoals `roofOf`. */
export function ruinRoofOf(key: string, progress: number): { x: number; y: number } {
  const known = ruinRoofs[key];
  if (!known) return roofOf(key, Math.min(progress, 0.99));
  const [x, y] = known[ruinAt(progress)];
  return { x, y };
}

/** Een groot bouwwerk, op twee bij twee percelen. `null` voor een sleutel die deze app niet kent. */
export function landmarkSprite(key: string, progress: number, look: Look): Sprite | null {
  const images = landmarks[key];
  if (!images) return null;
  const stage = stageAt(progress, bigStages);
  return paint(`groot:${key}:${stage}`, images[stage], look);
}

/** De kraan staat achteraan het perceel en hoort dus onder het gebouw getekend te worden. */
export function craneSprite(look: Look, big = false): Sprite {
  return big ? paint('kraan-groot', bigCrane, look) : paint('kraan', crane, look);
}

// ── Wie er op straat is ──────────────────────────────────────────────────────────────

const onStreet = (id: string, raw: StreetRaw, look: Look): StreetSprite => ({ ...paint(id, raw, look), x: raw.x, y: raw.y });

/** `pick` is van 0 tot 1. */
export function walkerSprite(pick: number, heading: Heading, look: Look): StreetSprite {
  const index = Math.floor(pick * street.walkers.length);
  return onStreet(`mens:${index}:${heading}`, street.walkers[index][heading], look);
}

/** Een auto, de bus of een fietser. `pick` is van 0 tot 1. */
export function carSprite(pick: number, heading: CarHeading, look: Look): StreetSprite {
  const index = Math.floor(pick * street.cars.length);
  return onStreet(`wagen:${index}:${heading}`, street.cars[index][heading], look);
}

/** Angela, de camionette van VTK. Apart van de auto's, zodat die op hun baan blijven wat ze waren. */
export function vanSprite(heading: CarHeading, look: Look): StreetSprite {
  return onStreet(`angela:${heading}`, street.van[heading], look);
}

/** De kerstman in zijn slee, beeld `frame` van 0 tot 3. Enkel op kerstdag (`src/blokken/kerst.ts`). */
export function sleighSprite(frame: number, heading: Heading, look: Look): StreetSprite {
  return onStreet(`slee:${frame}:${heading}`, street.slee[frame % street.slee.length][heading], look);
}

/** Hoe groot de slee is, in elke richting even breed; voor de lucht die hij nodig heeft. */
export const SLEIGH_SIZE = {
  w: street.slee[0]['x+'].w,
  h: Math.max(...street.slee.flatMap((frame) => Object.values(frame).map((raw) => raw.h))),
  depth: street.slee[0]['x+'].x + street.slee[0]['x+'].y,
};

/** Een cadeautje dat uit de slee valt. */
export function presentSprite(index: number, look: Look): StreetSprite {
  const at = index % street.cadeaus.length;
  return onStreet(`cadeau:${at}`, street.cadeaus[at], look);
}

/** De haan, de uil, een bloem, een briefje of een tekening; kijkt naar `x+`. */
export function figureSprite(key: FigureKey, look: Look): StreetSprite {
  return onStreet(`figuur:${key}`, street.bezoek[key], look);
}

/** Een van de zestien bloemen (`STUDY_NOTE_FLOWERS`); een onbekende wordt de eerste. */
export function flowerSprite(index: number, look: Look): StreetSprite {
  const at = Number.isInteger(index) && index >= 0 && index < street.bloemen.length ? index : 0;
  return onStreet(`bloem:${at}`, street.bloemen[at], look);
}

/** Een easter egg; die kijkt altijd naar `x+`. */
export function visitorSprite(key: AppStudyVisitorKey, look: Look): StreetSprite {
  return onStreet(`gast:${key}`, street.visitors[key], look);
}

// ── De stadsplannen ─────────────────────────────────────────────────────────

/**
 * Een baan: telkens `x`, `y` en het nummer van het laatste gebouw dat erachter staat,
 * met ongeveer evenveel blokjes tussen twee punten.
 */
export type Lane = { loop: boolean; points: number[] };

/** Een stad uit `scripts/blokken/kaart.py`. Alles in blokjes. */
export type Plan = {
  /** Zoveel gewone percelen, en zoveel grote. */
  plots: number;
  big: number;
  /** Waar het blokje (0, 0) in het beeld van de bodem ligt. */
  left: number;
  top: number;
  /** `x`, `y` en de volgorde van achter naar voren; eerst de grote percelen, dan de gewone vanuit het midden. */
  slots: number[][];
  drives: Lane[];
  walks: Lane[];
  /** Stukken stoep waar geen gebouw voor staat, voor de easter eggs. */
  guests: Lane[];
};
const plans = plansData as (Plan & Raw)[];

/** De kleinste stad waar alles op past, of de grootste. */
export function cityPlan(plots: number, big: number): Plan {
  return plans.find((plan) => plan.plots >= plots && plan.big >= big) ?? plans[plans.length - 1];
}

/** De bodem van een stad: straten, water, gras en bomen. */
export function groundSprite(plan: Plan, look: Look): Sprite {
  return paint(`bodem:${plan.plots}:${plan.big}`, plan as Plan & Raw, look);
}
