import { useState } from 'react';

import { STUDY_ISLAND_SCENES, type AppStudyFestivity, type AppStudyIslandScene } from '../api/contract';
import { fetchFestivity } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { LANG } from '../i18n';
import { todayKey } from '../monthGrid';
import data from './feest.json';
import type { IslandLayout } from './layout';
import { duskOf, duskPalette, paintWith, passingStore, type Heading, type Look, type Raw, type Sprite, type StreetRaw, type StreetSprite } from './sprites';

/**
 * VTK-dagen op het eiland (december 2026): op de dag van de jobfair, de 24 urenloop of het
 * galabal staat dat evenement in elke stad, op het voorste vrije perceel, en loopt er wie
 * erbij hoort over straat. Welk evenement het is en wanneer, zegt de server
 * (`/studeren/feest`, aangeduid in de admin); de tekeningen maakt `scripts/blokken/feest.py`.
 *
 * Een eigen bestand met een eigen kleurentabel, zodat `sprites.json` niet meer weegt op de
 * dagen dat er niets is.
 */
type ByHeading = Record<Heading, StreetRaw>;
type Feest = {
  palettes: Record<string, string>;
  venues: Record<AppStudyIslandScene, Raw>;
  street: { lopers: ByHeading[][]; supporters: ByHeading[]; pakken: ByHeading[]; gala: ByHeading[] };
};
const feest = data as unknown as Feest;

/** Zoals in `BlokEiland.tsx`: telkens even ver gedraaid, te beginnen bij `x+`. */
const HEADINGS: Heading[] = ['x+', 'y+', 'x-', 'y-'];
const PLOT = { w: 60, d: 36 };

/**
 * Het palet voor `look`. Binnen in de zaal van het galabal blijft het licht aan: `binnen` is
 * de nacht, maar met het podium, de shuttle en de gasten in het licht van de spots.
 */
function palette(look: Look, inside = false): [string, string, Map<string, Sprite>?] {
  const dusk = duskOf(look);
  const theme = feest.palettes[`${look.theme}-dag`] ? look.theme : 'gewoon';
  const dark = inside ? 'binnen' : 'nacht';
  if (dusk > 0 && dusk < 1) {
    // Bij zonsondergang en zonsopgang tussen dag en nacht, zoals de rest van de stad (`duskPalette`).
    const blend = duskPalette(`feest:${theme}:${dark}`, feest.palettes[`${theme}-dag`], feest.palettes[`${theme}-${dark}`], dusk);
    return [blend, `feest:${theme}:${dark}:${dusk}`, passingStore(dusk)];
  }
  const when = dusk >= 1 ? dark : 'dag';
  const own = feest.palettes[`${look.theme}-${when}`];
  return own ? [own, `feest:${look.theme}:${when}`] : [feest.palettes[`gewoon-${when}`], `feest:gewoon:${when}`];
}

const onStreet = (id: string, raw: StreetRaw, look: Look): StreetSprite => ({ ...paintWith(id, raw, ...palette(look)), x: raw.x, y: raw.y });
const turned = (id: string, raws: ByHeading, look: Look) => HEADINGS.map((heading) => onStreet(`${id}:${heading}`, raws[heading], look));

export function venueSprite(scene: AppStudyIslandScene, look: Look): Sprite {
  return paintWith(`feest:${scene}`, feest.venues[scene], ...palette(look, scene === 'galabal'));
}

/** Een loper in de kleuren van een kring: vier richtingen en dan dezelfde vier met het andere been voor. */
export function runnerSprites(pick: number, look: Look): StreetSprite[] {
  const index = Math.floor(pick * feest.street.lopers.length) % feest.street.lopers.length;
  return feest.street.lopers[index].flatMap((frame, step) => turned(`loper-${index}-${step}`, frame, look));
}
/** Hoeveel kleuren lopers er zijn; de eerste is VTK, in het fluogeel. */
export const RUNNER_KINDS = feest.street.lopers.length;

/** Wie die dag over de stoep wandelt: supporters, mensen in pak met een draagtas, of gasten in gala. */
export function guestSprites(scene: AppStudyIslandScene, pick: number, look: Look): StreetSprite[] {
  const list = scene === 'urenloop' ? feest.street.supporters : scene === 'jobfair' ? feest.street.pakken : feest.street.gala;
  const index = Math.floor(pick * list.length) % list.length;
  return turned(`${scene}-${index}`, list[index], look);
}

/** De zaal op haar perceel, met haar linkerbovenhoek in blokjes, zoals een gebouw in `islandLayout`. */
export type PlacedVenue = { scene: AppStudyIslandScene; sprite: Sprite; order: number; left: number; top: number };

/**
 * Het voorste vrije perceel. `used` is hoeveel gewone percelen er bezet zijn. Is er geen vrij
 * perceel meer, dan staat de zaal er niet; vraag het eiland dan een perceel groter.
 */
export function placeVenue(layout: IslandLayout, used: number, scene: AppStudyIslandScene, look: Look): PlacedVenue | null {
  const { plan } = layout;
  const free = plan.slots.slice(plan.big + Math.min(used, plan.plots), plan.big + plan.plots);
  if (free.length === 0) return null;
  const [x, y, order] = free.reduce((best, slot) => (slot[0] + slot[1] > best[0] + best[1] ? slot : best));
  const sprite = venueSprite(scene, look);
  return {
    scene,
    sprite,
    order,
    left: x - y - PLOT.d + plan.left,
    top: plan.top - 1 + (x + y + PLOT.w + PLOT.d) / 2 - sprite.h,
  };
}

/**
 * Een blokje van het model van de zaal (`x`, `y`, `z` zoals in `feest.py`) op het eiland, in
 * blokjes vanaf de bovenkant van de bodem. Gerekend vanaf de onderkant van het beeld, die
 * voor elk perceel van 60 bij 36 even ver onder de grond ligt.
 */
export function venuePoint(venue: PlacedVenue, x: number, y: number, z: number) {
  return { x: venue.left + x - y + PLOT.d + 0.5, y: venue.top + venue.sprite.h - 49 + (x + y) / 2 - z };
}

/**
 * Wat er vandaag op het eiland staat, of `null`. Eén keer per dag gevraagd; de app haalt het
 * zelf weg wanneer het evenement voorbij is, en slaat een scène over die ze niet kent.
 */
export function useFestivity(enabled = true): AppStudyFestivity | null {
  // Het uur waarop het scherm openging; een eiland staat zelden uren open.
  const [now] = useState(Date.now);
  const { data: answer } = useResource('studeren-feest', () => fetchFestivity(LANG), `${todayKey()}:${LANG}`, enabled);
  const festivity = answer?.festivity;
  if (!festivity || !(STUDY_ISLAND_SCENES as readonly string[]).includes(festivity.scene)) return null;
  return now >= Date.parse(festivity.from) && now < Date.parse(festivity.until) ? festivity : null;
}
