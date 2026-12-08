import data from './podium.json';
import { paintWith, type Raw, type Sprite } from './sprites';

/**
 * Het podium en de vijftien emblemen van de praesidiumposten (december 2026),
 * getekend in `scripts/blokken/podium.py`. Elk blok (`1`, `2`, `3`) heeft een anker
 * `(ax, ay)` op zijn bovenvlak, en elk embleem een anker op zijn voet, zodat ze
 * precies op elkaar passen.
 */

export type AnchoredRaw = Raw & { ax: number; ay: number };
export type AnchoredSprite = Sprite & { ax: number; ay: number };

type PodiumData = {
  palette: string;
  places: Record<'1' | '2' | '3', AnchoredRaw>;
  emblems: Record<string, AnchoredRaw>;
};

const { palette, places, emblems } = data as PodiumData;

function anchored(id: string, raw: AnchoredRaw): AnchoredSprite {
  return { ...paintWith(id, raw, palette, 'podium'), ax: raw.ax, ay: raw.ay };
}

/** Eén blok van het podium (1, 2 of 3). */
export function podiumPlaceSprite(place: 1 | 2 | 3): AnchoredSprite {
  return anchored(`podium-place-${place}`, places[String(place) as '1' | '2' | '3']);
}

/** Het pixel-embleem van een post (op haar slug). Valt terug op Groep 5 bij een nieuwe post. */
export function postEmblemSprite(slug: string): AnchoredSprite {
  const key = emblems[slug] ? slug : 'groep-5';
  return anchored(`podium-emblem-${key}`, emblems[key]);
}
