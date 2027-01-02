import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { PixelRatio, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import type { AppStudyFestivity, AppStudyLandmark, AppStudyLook, AppStudyVisitorKey } from '../../api/contract';
import { useMiniWalker } from '../../avatar/render';
import { guestSprites, placeVenue, runnerSprites, RUNNER_KINDS } from '../../blokken/feest';
import { flightOf, isChristmas, skyFor, sleighPixel } from '../../blokken/kerst';
import { islandLayout, placedAt } from '../../blokken/layout';
import { useNewYear as useMidnight } from '../../blokken/middernacht';
import { onWall, placeWall, type IslandWall } from '../../blokken/muur';
import { useNewYear } from '../../blokken/nieuwjaar';
import {
  carSprite,
  CITY_MAX_PLOTS,
  figureSprite,
  flowerSprite,
  lookAt,
  vanSprite,
  visitorSprite,
  walkerSprite,
  type CarHeading,
  type FigureKey,
  type GroundTile,
  type Heading,
  type Lane,
  type Look,
  duskOf,
  type StreetSprite,
} from '../../blokken/sprites';
import { AVATARS } from '../../blokken/avatars';
import { buildingName } from '../../blokken/buildings';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { PIXEL } from '../../theme/tokens';
import type { Placed, Plot } from '../../blokken/layout';
import { BlokFeest } from './BlokFeest';
import { BUBBLE_ROOM, Kerstman, SleighShadow, type Sky } from './Kerstman';
import { useShowClock, Vuurwerk as Middernacht, VuurwerkRuimte, Weerschijn } from './Middernacht';
import { FIREWORK_SKY, Vuurwerk } from './Vuurwerk';

/**
 * Het eiland: een stad zoals Leuven, met een ring, kromme straten en de Dijle (december
 * 2026). De stadsplannen zelf komen uit `scripts/blokken/kaart.py`; hier komen enkel de
 * gebouwen op hun perceel en het verkeer op zijn baan.
 *
 * Alles staat in blokjes: `x` loopt naar rechtsonder, `y` naar linksonder, en één blokje is
 * één stap opzij op het beeld. Een gebouw ligt op laag `2 * volgorde`, en wie voorbijkomt
 * op de oneven laag erboven, zodat hij achter het volgende gebouw verdwijnt.
 */
/** Meer verkeer maakt het op een groot eiland enkel druk en traag. */
const CARS = 8;
const WALKERS = 7;
/** Op de dag van de 24 urenloop lopen er zoveel lopers op elke ring, in plaats van de auto's. */
const RUNNERS = 4;
/** Figuren die meewandelen (jij, je groep, je vrienden): meer maakt het eiland zwaar. */
const PEOPLE = 5;
/** Hoe hoog de straat en de stoep liggen (`LAND` in `kaart.py`). */
const ROAD = 3;
const PAVEMENT = 4;
/** Zo donker (van 0 tot 1) moet het zijn voor vuurwerk. */
const FIREWORKS_FROM = 0.7;
/** Een easter egg is klein; zoveel punten is hij minstens om aan te tikken. */
const TOUCH = 48;
/** Telkens even ver gedraaid, te beginnen bij `x+`. */
const HEADINGS: Heading[] = ['x+', 'y+', 'x-', 'y-'];
const CAR_HEADINGS: CarHeading[] = ['x+', 'x+y+', 'y+', 'x-y+', 'x-', 'x-y-', 'y-', 'x+y-'];

/** Elke keer hetzelfde getal tussen 0 en 1, zodat het verkeer niet verspringt bij een render. */
const chance = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

type Move = {
  key: string;
  lane: Lane;
  /** Eén beeld per richting (`HEADINGS` of `CAR_HEADINGS`), of één voor alle richtingen. */
  sprites: StreetSprite[];
  /** Blokjes per seconde. */
  speed: number;
  /** Waar hij begint, van 0 tot 1. */
  start: number;
  ground: number;
  walks: boolean;
  /** Twee beelden per richting, om beurten: eerst de ene `HEADINGS`, dan de andere. Voor wie loopt. */
  steps?: boolean;
  /** Een avatar als vlaggetje boven het hoofd, in de parade. */
  badge?: number;
};

/** Zoveel avatars lopen er hoogstens mee in de parade; meer wordt een file. */
const PARADE_AVATARS = 12;
/** Zoveel blokjes buiten het perceel loopt de parade, op de stoep eromheen. */
const PARADE_MARGIN = 4;
/** Boven alles, zoals de slee van de kerstman. */
const FIREWORKS = 100000;
/** Zoveel lucht komt er op oudejaarsnacht boven de stad bij, als deel van haar breedte. */
const FIREWORKS_ROOM = 0.32;
/** Groter dan dit staat een pixel van het vuurwerk nooit op je scherm, in punten. */
const FIREWORKS_PIXEL = 4;
/** Tot zoveel gebouwen licht de stad op bij een knal. */
const LIT_BUILDINGS = 60;

/**
 * Een rondje rond een groot bouwwerk. Achter het gebouw (langs de kanten met `x` of `y` op
 * hun kleinst) loopt de stoet op een laag onder het gebouw, ervoor op een laag erboven.
 */
function paradeLane(building: Placed): Lane {
  const m = PARADE_MARGIN;
  const { x, y, w, d, order } = building;
  const back = order - 1;
  const front = order + 0.5;
  return {
    loop: true,
    points: [x - m, y - m, back, x + w + m, y - m, front, x + w + m, y + d + m, front, x - m, y + d + m, back],
  };
}

/**
 * Iets dat bij een gebouw staat (december 2026): de haan of de uil op het dak, of wat een
 * groepsgenoot achterliet voor de deur. `plot` is de sleutel van het perceel; staat dat er
 * niet (meer), dan valt het weg. `slot` zet er een paar naast elkaar op de stoep.
 */
/** `flower`: welke van de zestien bloemen, enkel bij `figure: 'bloem'`. */
export type IslandFigure = { key: string; plot: string; figure: FigureKey; spot: 'roof' | 'front'; slot?: number; flower?: number | null };

/** Waar op de stoep voor een perceel van 60 bij 36: een deel van de rand van de voorste hoek naar de linkse. */
const FRONT_SLOTS = [0.22, 0.42, 0.62, 0.8];
/** De muur van de groep op een vrij perceel (`src/blokken/muur.ts`); `onPress` opent ze. */
export type IslandMural = { image: IslandWall; onPress?: () => void };

const EMPTY_LANDMARKS: AppStudyLandmark[] = [];
const EMPTY_VISITORS: AppStudyVisitorKey[] = [];
const EMPTY_FIGURES: IslandFigure[] = [];
const EMPTY_PEOPLE: (IslandPerson | null)[] = [];

/** Iemand die met zijn figuur over het eiland wandelt (`FigureWalker`). */
export type IslandPerson = { key: string; look: AppStudyLook };

/**
 * Gezet door het grote scherm (`EilandViewer`), dat een modal is: wie daar de zaal van een
 * VTK-dag aantikt, sluit het eerst, anders opende het evenement onzichtbaar eronder.
 */
export const IslandViewerContext = createContext<{ close: () => void; /** Zoveel keer verkleind staat het eiland daar. */ fit: number } | null>(null);

/** Zoveel gebouwen komen er per beeld bij op een grote stad; een gewone stad staat er meteen. */
const BATCH = 200;
/** Zoveel pixels telt de bodem hoogstens op het toestel (50 MB); een grotere stad wordt wat grover ingeladen. */
const FLOOR_PIXELS = 12_500_000;

/**
 * De bodem. Die van een heel grote stad staat in stukken, en is te zwaar om op ware grootte in te laden.
 * Het systeem laadt een beeld op de maat van zijn vlak: daarom staat ze dan kleiner en wordt ze uitvergroot.
 */
const Floor = memo(function Floor({ tiles, w, h, scale, top }: { tiles: GroundTile[]; w: number; h: number; scale: number; top: number }) {
  if (tiles.length === 1) {
    return <Image source={{ uri: tiles[0].uri }} contentFit="fill" style={[styles.still, { left: 0, top, width: w * scale, height: h * scale }]} />;
  }
  const detail = Math.min(1, Math.sqrt(FLOOR_PIXELS / (w * h)));
  const shrink = Math.max(1, (scale * PixelRatio.get()) / detail);
  const unit = scale / shrink;
  return (
    <View style={[styles.still, { left: 0, top, width: w * unit, height: h * unit, transformOrigin: 'top left', transform: [{ scale: shrink }] }]}>
      {tiles.map((tile) => (
        <Image
          key={`${tile.x}:${tile.y}`}
          source={{ uri: tile.uri }}
          contentFit="fill"
          style={[styles.still, { left: tile.x * unit, top: tile.y * unit, width: tile.w * unit, height: tile.h * unit }]}
        />
      ))}
    </View>
  );
});

const Batch = memo(function Batch({ buildings, scale, headroom }: { buildings: Placed[]; scale: number; headroom: number }) {
  return buildings.map(({ key, sprite, order, left, top }) => (
    <Image
      key={key}
      source={{ uri: sprite.uri }}
      contentFit="fill"
      style={[
        styles.still,
        {
          left: left * scale,
          top: (top + headroom) * scale,
          width: sprite.w * scale,
          height: sprite.h * scale,
          zIndex: order * 2,
        },
      ]}
    />
  ));
});

/**
 * De gebouwen. Honderden tegelijk laten het scherm even stilvallen, dus een grote stad groeit in een paar
 * beelden vanuit het midden. `zIndex` bepaalt wie voor wie staat, niet de volgorde hier.
 */
function Houses({ buildings, scale, headroom }: { buildings: Placed[]; scale: number; headroom: number }) {
  const [shown, setShown] = useState(1);
  const batches = useMemo(() => {
    const out: Placed[][] = [];
    for (let start = 0; start < buildings.length; start += BATCH) out.push(buildings.slice(start, start + BATCH));
    return out;
  }, [buildings]);
  useEffect(() => {
    if (shown >= batches.length) return;
    const frame = requestAnimationFrame(() => setShown((value) => value + 1));
    return () => cancelAnimationFrame(frame);
  }, [shown, batches.length]);
  // Tot de grootste gewone stad zoals altijd: alles in een keer.
  const count = buildings.length <= CITY_MAX_PLOTS ? batches.length : shown;
  return batches.slice(0, count).map((batch, index) => <Batch key={index} buildings={batch} scale={scale} headroom={headroom} />);
}

/**
 * Elk gebouw op zijn perceel, het oudste in het midden. `alive` zet er verkeer op, en `visitors` wie je kan aantikken.
 * `festivity` zet de zaal van een VTK-dag op het voorste vrije perceel (`src/blokken/feest.ts`), met wie erbij hoort op straat.
 * `people` zijn figuren die meewandelen: jij, en telkens een paar uit je groep of van je vrienden
 * (hoogstens vijf, zie `src/blokken/stroll.ts`). Elke plaats in de lijst is een vaste straat, dus
 * `null` laat die straat leeg in plaats van iedereen te doen verspringen.
 */
export const Island = memo(function Island({
  plots,
  landmarks = EMPTY_LANDMARKS,
  look,
  width,
  label,
  size = 0,
  alive = false,
  visitors = EMPTY_VISITORS,
  onVisitor,
  figures = EMPTY_FIGURES,
  festivity = null,
  onPlot,
  parade = null,
  people = EMPTY_PEOPLE,
  mural = null,
  huge = false,
}: {
  plots: Plot[];
  landmarks?: AppStudyLandmark[];
  look: Look;
  width: number;
  label: string;
  /** Minstens zoveel gewone percelen, ook als er minder gebouwen zijn. */
  size?: number;
  alive?: boolean;
  visitors?: AppStudyVisitorKey[];
  onVisitor?: (key: AppStudyVisitorKey) => void;
  figures?: IslandFigure[];
  festivity?: AppStudyFestivity | null;
  /** Een tik op een gebouw, met de sleutel van zijn perceel (het id van de bouw, of het grote bouwwerk). */
  onPlot?: (key: string) => void;
  /** Een groot bouwwerk dat net af is: je avatars en bezoekers lopen er een dag rond (`AppStudyCity.parade`). */
  parade?: { landmark: string; avatars: string[]; visitors: AppStudyVisitorKey[] } | null;
  /** Figuren die meewandelen (`FigureWalker`), met twee passen op de stoep; `null` is een lege plaats. */
  people?: (IslandPerson | null)[];
  mural?: IslandMural | null;
  /** Eén eiland tot 1600 gebouwen (Heel Leuven), in plaats van hoogstens 400. */
  huge?: boolean;
}) {
  const router = useTabRouter();
  const viewer = useContext(IslandViewerContext);
  const clock = useSharedValue(0);
  const still = useReducedMotion();
  const { setActive } = useFrameCallback((frame) => {
    clock.value += Math.min(100, frame.timeSincePreviousFrame ?? 0) / 1000;
  }, false);
  // Enkel zolang het scherm open staat en het eiland leeft.
  useFocusEffect(
    useCallback(() => {
      if (!alive || still) {
        setActive(false);
        return;
      }
      setActive(true);
      return () => setActive(false);
    }, [alive, still, setActive]),
  );

  const stableLook = useMemo<Look>(() => ({ theme: look.theme, night: look.night, dusk: look.dusk }), [look.theme, look.night, look.dusk]);
  const hasFestivity = Boolean(festivity);
  const hasMural = Boolean(mural);
  // De zaal van een VTK-dag en de muur van een groep krijgen elk een perceel; zijn er geen vrij, dan
  // wordt de stad groter.
  const layout = useMemo(() => {
    const base = islandLayout(plots, landmarks, stableLook, size, huge);
    const extra = Number(hasFestivity) + Number(hasMural);
    if (extra > 0 && base.plan.plots < plots.length + extra) return islandLayout(plots, landmarks, stableLook, plots.length + extra, huge);
    return base;
  }, [plots, landmarks, stableLook, size, huge, hasFestivity, hasMural]);
  const { plan, ground, floor, buildings, headroom: room } = layout;
  const festivityScene = festivity?.scene ?? null;
  const venue = useMemo(
    () => (festivityScene ? placeVenue(layout, plots.length, festivityScene, stableLook) : null),
    [festivityScene, layout, plots.length, stableLook],
  );
  const scene = venue?.scene ?? null;
  const muralImage = mural?.image ?? null;
  const wall = useMemo(
    () => (muralImage ? placeWall(layout, plots.length, venue ? 1 : 0, muralImage) : null),
    [muralImage, layout, plots.length, venue],
  );
  const scale = width / ground.w;
  // Op kerstdag vliegt de kerstman over elke stad waar verkeer is (`Kerstman.tsx`), en krijgt ze wat meer lucht.
  const christmas = alive && isChristmas();
  const flight = useMemo(() => (christmas ? flightOf(plan) : null), [christmas, plan]);
  // Op oudejaarsnacht en nieuwjaarsdag gaat er vuurwerk af boven elke stad, zodra het donker is (`Vuurwerk.tsx`).
  // De lucht ervoor staat er ook als het eiland even stilligt, anders verspringt het scherm eronder.
  const newYear = useNewYear();
  const fireworks = duskOf(stableLook) >= FIREWORKS_FROM ? newYear : null;
  const grow = Math.min(1.5, Math.max(1, 1 / scale));
  const placed = useMemo(() => placeFigures(figures, buildings, stableLook, grow), [figures, buildings, stableLook, grow]);
  const headroom = useMemo(
    () =>
      Math.max(
        room,
        ...placed.map((figure) => -figure.top),
        venue ? -venue.top : 0,
        wall ? -wall.top : 0,
        flight ? skyFor(flight, plan, sleighPixel(scale, grow) / scale) + BUBBLE_ROOM / scale : 0,
        fireworks ? FIREWORK_SKY * ground.w : 0,
      ),
    [room, placed, venue, wall, flight, plan, scale, grow, fireworks, ground.w],
  );

  const { moves, guests, plaza } = useMemo(() => {
    const nextMoves: Move[] = [];
    const nextGuests: (Move & { visitor: AppStudyVisitorKey })[] = [];
    if (alive) {
      // De 24 urenloop loopt op de ring: daar rijden die dag geen auto's, maar lopers.
      const race = scene === 'urenloop' ? plan.drives.slice(0, 2).filter((lane) => lane.loop) : [];
      race.forEach((lane, ring) => {
        for (let index = 0; index < RUNNERS; index += 1) {
          const seed = ring * 31 + index * 13 + 101;
          nextMoves.push({
            key: `loper-${ring}-${index}`,
            lane,
            // De eerste op elke ring is van VTK, in het fluogeel.
            sprites: runnerSprites(index === 0 ? 0 : (1 + Math.floor(chance(seed) * (RUNNER_KINDS - 1))) / RUNNER_KINDS, stableLook),
            speed: 9 + chance(seed + 1) * 4,
            start: (index / RUNNERS + chance(seed + 2) * 0.1) % 1,
            ground: ROAD,
            walks: true,
            steps: true,
          });
        }
      });
      plan.drives.slice(0, CARS).forEach((lane, index) => {
        if (race.includes(lane)) return;
        const pick = chance(index * 7 + 4);
        nextMoves.push({
          key: `wagen-${index}`,
          lane,
          sprites: CAR_HEADINGS.map((heading) => carSprite(pick, heading, stableLook)),
          speed: 16 + chance(index * 7 + 5) * 8,
          start: chance(index * 7 + 6),
          ground: ROAD,
          walks: false,
        });
      });
      // Angela, de camionette van VTK, rijdt even snel als de eerste auto en een halve baan erachter: zo haalt ze hem nooit in.
      const lead = nextMoves.find((move) => move.key.startsWith('wagen-'));
      if (lead) {
        nextMoves.push({
          ...lead,
          key: 'angela',
          sprites: CAR_HEADINGS.map((heading) => vanSprite(heading, stableLook)),
          start: (lead.start + 0.5) % 1,
        });
      }
      plan.walks.slice(0, WALKERS).forEach((lane, index) => {
        const pick = chance(index * 11 + 51);
        // Op een VTK-dag is de helft van wie wandelt er voor het evenement: supporters, pakken of gala.
        const festive = scene !== null && index % 2 === 0;
        nextMoves.push({
          key: `mens-${index}`,
          lane,
          sprites: festive ? guestSprites(scene, pick, stableLook) : HEADINGS.map((heading) => walkerSprite(pick, heading, stableLook)),
          speed: 4 + chance(index * 11 + 52) * 2,
          start: chance(index * 11 + 53),
          ground: PAVEMENT,
          walks: true,
        });
      });
      visitors.forEach((visitor, index) => {
        if (plan.guests.length === 0) return;
        nextGuests.push({
          key: `gast-${visitor}`,
          visitor,
          lane: plan.guests[index % plan.guests.length],
          sprites: [visitorSprite(visitor, stableLook)],
          speed: 4,
          start: (0.35 + index / visitors.length) % 1,
          ground: PAVEMENT,
          walks: visitor !== 'frietkot' && visitor !== 'merckx',
        });
      });
    }
    // De parade: wie meeloopt, op gelijke afstand en even snel, zodat niemand elkaar inhaalt.
    const nextPlaza = alive && parade ? buildings.find((building) => building.key === parade.landmark) : undefined;
    if (nextPlaza && parade) {
      const lane = paradeLane(nextPlaza);
      const marchers = [
        ...parade.visitors.filter((visitor) => !visitors.includes(visitor)).map((visitor) => ({ visitor, avatar: null })),
        ...parade.avatars
          .filter((avatar) => AVATARS[avatar])
          .slice(0, PARADE_AVATARS)
          .map((avatar) => ({ visitor: null, avatar })),
      ];
      marchers.forEach(({ visitor, avatar }, index) => {
        const pick = chance(index * 13 + 71);
        nextMoves.push({
          key: `parade-${visitor ?? avatar}`,
          lane,
          sprites: visitor ? [visitorSprite(visitor, stableLook)] : HEADINGS.map((heading) => walkerSprite(pick, heading, stableLook)),
          speed: 3.5,
          start: index / marchers.length,
          ground: PAVEMENT,
          walks: visitor !== 'frietkot' && visitor !== 'merckx',
          badge: avatar ? AVATARS[avatar].image : undefined,
        });
      });
    }
    return { moves: nextMoves, guests: nextGuests, plaza: nextPlaza };
  }, [alive, scene, plan, stableLook, visitors, parade, buildings]);

  const stage = useMemo<Stage>(
    () => ({ clock, scale, left: plan.left, top: plan.top + headroom }),
    [clock, scale, plan.left, plan.top, headroom],
  );
  const sky = useMemo<Sky | null>(
    () =>
      flight
        ? { clock, scale, grow, left: plan.left, top: plan.top + headroom, width, height: (headroom + ground.h) * scale }
        : null,
    [flight, clock, scale, grow, plan.left, plan.top, headroom, width, ground.h],
  );

  // Oudejaarsnacht: vuurwerk boven elke stad waar leven is, ook als dit scherm al open stond (`Middernacht.tsx`).
  // Van een minuut voor tot een halfuur na middernacht komt het in de plaats van het vuurwerk hierboven, in
  // dezelfde lucht: dan verspringt er niets wanneer het ene in het andere overgaat.
  const midnight = useMidnight();
  const atMidnight = alive && midnight.phase !== 'off';
  const showClock = useShowClock(midnight, atMidnight && !still);
  // De lucht en de pixels volgen ook de hoogte: op een breed scherm paste het anders niet in beeld en werden
  // de vonken grove blokken. In het groot past `EilandViewer` stad en lucht samen op het scherm.
  const screen = useWindowDimensions().height;
  const extra = atMidnight && !fireworks ? Math.min(width * FIREWORKS_ROOM, viewer ? Infinity : screen * 0.3) : 0;
  const shown = viewer ? Math.min(viewer.fit, screen / (extra + (headroom + ground.h) * scale)) : 1;
  // Het licht van een knal: dezelfde stad bij dag, die even doorschijnt. Niet op een grote stad: haar bodem
  // is een beeld van tientallen MB, en die zou er dan twee keer zijn.
  const lit = useMemo(() => {
    if (!atMidnight || still || plots.length > LIT_BUILDINGS) return null;
    const { ground: floor, buildings: houses } = islandLayout(plots, landmarks, lookAt(stableLook.theme, 0), plan.plots);
    return { floor, houses };
  }, [atMidnight, still, plots, landmarks, stableLook.theme, plan.plots]);

  const city = (
    <View style={{ width, height: (headroom + ground.h) * scale }}>
      <View
        style={StyleSheet.absoluteFill}
        accessible
        accessibilityRole="image"
        accessibilityLabel={[
          label,
          plaza ? t(`Er loopt een parade rond ${buildingName(plaza.key)}.`, `There is a parade around ${buildingName(plaza.key)}.`) : null,
          flight ? t('De kerstman vliegt erover.', 'Santa is flying over it.') : null,
          fireworks || (atMidnight && midnight.phase === 'show') ? t('Er is vuurwerk boven de stad.', 'There are fireworks above the city.') : null,
          festivity && venue ? t(`Vandaag staat ${festivity.title} in de stad.`, `${festivity.title} is in town today.`) : null,
        ]
          .filter(Boolean)
          // Het opschrift is geen zin; een schermlezer pauzeert enkel bij een punt.
          .join('. ')
          .replaceAll('.. ', '. ')}
      >
        <Floor tiles={floor} w={ground.w} h={ground.h} scale={scale} top={headroom * scale} />
        {lit ? (
          <Weerschijn clock={showClock} zIndex={0} strength={0.45}>
            <Image
              source={{ uri: lit.floor.uri }}
              contentFit="fill"
              style={[styles.still, { left: 0, top: headroom * scale, width, height: ground.h * scale }]}
            />
          </Weerschijn>
        ) : null}
        {flight && sky ? <SleighShadow flight={flight} sky={sky} /> : null}
        <Houses buildings={buildings} scale={scale} headroom={headroom} />
        {venue ? (
          <Image
            source={{ uri: venue.sprite.uri }}
            contentFit="fill"
            style={[
              styles.still,
              {
                left: venue.left * scale,
                top: (venue.top + headroom) * scale,
                width: venue.sprite.w * scale,
                height: venue.sprite.h * scale,
                zIndex: venue.order * 2,
              },
            ]}
          />
        ) : null}
        {wall ? (
          <Image
            source={{ uri: wall.uri }}
            contentFit="fill"
            style={[
              styles.still,
              {
                left: wall.left * scale,
                top: (wall.top + headroom) * scale,
                width: wall.w * scale,
                height: wall.h * scale,
                zIndex: wall.order * 2,
              },
            ]}
          />
        ) : null}
        {venue && alive ? (
          <BlokFeest venue={venue} stage={{ clock, scale, headroom }} night={stableLook.night} still={still} />
        ) : null}
        {placed.map((figure) => (
          <Image
            key={figure.key}
            source={{ uri: figure.sprite.uri }}
            contentFit="fill"
            style={[
              styles.still,
              {
                left: figure.left * scale,
                top: (figure.top + headroom) * scale,
                width: figure.sprite.w * scale * grow,
                height: figure.sprite.h * scale * grow,
                zIndex: figure.order * 2 + 1,
              },
            ]}
          />
        ))}
        {moves.map((move) => (
          <Mover key={move.key} move={move} stage={stage} />
        ))}
        {guests.map((move) => (
          <Mover key={move.key} move={move} stage={stage} />
        ))}
        {alive && plan.walks.length > 0
          ? people.slice(0, PEOPLE).map((person, index) =>
              person ? (
                <FigureWalker
                  key={`figuur-${person.key}`}
                  look={person.look}
                  dusk={duskOf(stableLook)}
                  lane={plan.walks[(WALKERS + index) % plan.walks.length]}
                  start={chance(index * 17 + 97)}
                  stage={stage}
                />
              ) : null,
            )
          : null}
        {flight && sky ? <Kerstman flight={flight} sky={sky} look={stableLook} still={still} /> : null}
        {lit && lit.houses.length > 0 ? (
          <Weerschijn clock={showClock} zIndex={FIREWORKS - 1} strength={0.5}>
            {lit.houses.map(({ key, sprite, order, left, top }) => (
              <Image
                key={key}
                source={{ uri: sprite.uri }}
                contentFit="fill"
                style={[
                  styles.still,
                  { left: left * scale, top: (top + headroom) * scale, width: sprite.w * scale, height: sprite.h * scale, zIndex: order },
                ]}
              />
            ))}
          </Weerschijn>
        ) : null}
        {/* De losse pijlen van de avond gaan door tot het aftellen, ook in de laatste minuut. */}
        {fireworks && alive && (!atMidnight || fireworks.phase === 'avond') ? (
          <Vuurwerk newYear={fireworks} clock={clock} still={still} width={width} height={(headroom + ground.h) * scale} />
        ) : null}
      </View>
      {onPlot ? (
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={(event) => {
            // In de browser is dit een gewone muisklik: die kent `locationX` niet, wel `offsetX`.
            const at = event.nativeEvent as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
            const x = at.locationX ?? at.offsetX ?? 0;
            const y = at.locationY ?? at.offsetY ?? 0;
            const hit = placedAt(buildings, x / scale, y / scale - headroom);
            if (wall && mural?.onPress && onWall(wall, x / scale, y / scale - headroom) && (!hit || hit.order <= wall.order)) {
              viewer?.close();
              mural.onPress();
              return;
            }
            if (hit) onPlot(hit.key);
          }}
        />
      ) : null}
      {/* Bovenop alles, want een gebouw ervoor zou de tik opvangen. Een tik op de zaal opent het evenement. */}
      {festivity && venue && alive ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(`${festivity.title} openen`, `Open ${festivity.title}`)}
          onPress={() => {
            viewer?.close();
            router.push(`/evenement/${festivity.eventId}`);
          }}
          style={[
            styles.still,
            {
              left: (venue.left + 6) * scale,
              top: (venue.top + headroom + venue.sprite.h * 0.25) * scale,
              width: (venue.sprite.w - 12) * scale,
              height: venue.sprite.h * 0.7 * scale,
            },
          ]}
        />
      ) : null}
      {/* Bovenop alles, want een gebouw ervoor zou de tik opvangen. */}
      {onVisitor
        ? guests.map((move) => <Mover key={move.key} move={move} stage={stage} visitor={move.visitor} onVisitor={onVisitor} />)
        : null}
    </View>
  );
  if (!alive) return city;
  return (
    <View>
      <VuurwerkRuimte height={extra} />
      {city}
      {atMidnight ? (
        <Middernacht
          moment={midnight}
          clock={showClock}
          width={width}
          sky={extra + headroom * scale + width * 0.1}
          floor={extra + (headroom + ground.h * 0.45) * scale}
          pixel={Math.min(width / 170, FIREWORKS_PIXEL / shown)}
          zIndex={FIREWORKS}
        />
      ) : null}
    </View>
  );
});

/**
 * Elke figuur met haar linkerbovenhoek in blokjes, zoals de gebouwen. Het midden van haar voeten
 * (het midden van haar grondvlak, `x` bij `y` blokjes) komt op het dak of op de stoep, en ze
 * wordt even veel groter als wie op straat loopt.
 */
/** Waar de tweede, derde en vierde vogel op een dak staan, in blokjes naast de eerste. */
const ROOF_SLOTS: [number, number][] = [
  [0, 0],
  [10, -2],
  [-10, -2],
  [0, -6],
];

function placeFigures(figures: IslandFigure[], buildings: Placed[], look: Look, grow: number) {
  return figures.flatMap((figure) => {
    const building = buildings.find((entry) => entry.key === figure.plot);
    if (!building) return [];
    let anchor: { x: number; y: number };
    if (figure.spot === 'roof') {
      if (!building.roof) return [];
      // Wie meer dan een vogel heeft, krijgt ze naast elkaar op hetzelfde dak.
      const [dx, dy] = ROOF_SLOTS[(figure.slot ?? 0) % ROOF_SLOTS.length];
      anchor = { x: building.left + building.roof.x + dx, y: building.top + building.roof.y + dy };
    } else {
      // De voorste hoek staat 60 blokjes rechts van de linkerkant, onderaan; de linkse hoek 30 hoger, helemaal links.
      const along = FRONT_SLOTS[(figure.slot ?? 0) % FRONT_SLOTS.length];
      const bottom = building.top + building.sprite.h;
      anchor = { x: building.left + 60 * (1 - along), y: bottom - 30 * along - 3 };
    }
    const sprite = figure.figure === 'bloem' && figure.flower ? flowerSprite(figure.flower, look) : figureSprite(figure.figure, look);
    const foot = (sprite.x + sprite.y) / 2;
    return [
      {
        key: figure.key,
        sprite,
        order: building.order,
        left: anchor.x - foot * grow,
        top: anchor.y - (sprite.h - foot / 2) * grow,
      },
    ];
  });
}

type Stage = { clock: SharedValue<number>; scale: number; left: number; top: number };

/**
 * Een figuur als wandelaar (`useMiniWalker`): op een eigen stoep na die van de wandelaars,
 * met twee passen in plaats van een huppel. Getekend in de wachtrij van `render.ts`, dus
 * hij komt pas tevoorschijn wanneer hij klaar is.
 */
const FigureWalker = memo(function FigureWalker({
  look,
  dusk,
  lane,
  start,
  stage,
}: {
  look: AppStudyLook;
  dusk: number;
  lane: Lane;
  start: number;
  stage: Stage;
}) {
  const sprites = useMiniWalker(look, dusk);
  const move = useMemo<Move | null>(
    () => (sprites ? { key: 'figuur', lane, sprites, steps: true, speed: 4.5, start, ground: PAVEMENT, walks: false } : null),
    [sprites, lane, start],
  );
  return move ? <Mover move={move} stage={stage} /> : null;
});

/** De lengte van een baan, en per stuk naar welke van de `directions` richtingen je dan kijkt. */
function measure({ points, loop }: Lane, directions: number) {
  const count = points.length / 3;
  const parts = loop ? count : count - 1;
  let length = 0;
  const facing: number[] = [];
  const at = (index: number) => (loop ? (index + count) % count : Math.min(count - 1, Math.max(0, index))) * 3;
  for (let part = 0; part < parts; part += 1) {
    const a = at(part);
    const b = at(part + 1);
    length += Math.hypot(points[b] - points[a], points[b + 1] - points[a + 1]);
    const angle = Math.atan2(points[at(part + 2) + 1] - points[at(part - 1) + 1], points[at(part + 2)] - points[at(part - 1)]);
    const turn = (angle / (2 * Math.PI)) * directions;
    // Pas draaien als het duidelijk is: anders wiebelt hij waar de weg tussen twee richtingen ligt.
    const before = facing[part - 1];
    const off = before === undefined ? 1 : Math.abs(((turn - before + directions * 1.5) % directions) - directions / 2);
    facing.push(off < 0.62 ? before : (Math.round(turn) + directions) % directions);
  }
  return { count, parts, length: Math.max(1, length), facing };
}

/** Iets dat over straat gaat, of (met `onVisitor`) het onzichtbare raakvlak dat het volgt. */
const Mover = memo(function Mover({
  move,
  stage,
  visitor,
  onVisitor,
}: {
  move: Move;
  stage: Stage;
  visitor?: AppStudyVisitorKey;
  onVisitor?: (key: AppStudyVisitorKey) => void;
}) {
  const { lane, sprites, speed, start, walks, steps = false } = move;
  const { clock, scale } = stage;
  const { points, loop } = lane;
  const directions = steps ? sprites.length / 2 : sprites.length;
  const { count, parts, length, facing } = useMemo(() => measure(lane, directions), [lane, directions]);
  // Op een groot eiland is een mens anders maar een paar punten hoog. Een wagen moet op zijn rijstrook blijven.
  const grow = Math.min(directions > 4 ? 1.2 : 1.5, Math.max(1, 1 / scale));
  // Het midden van de voeten staat in de oorsprong; de rest is de verschuiving hieronder.
  const tall = Math.max(...sprites.map((sprite) => sprite.h)) * scale * grow;
  const left = stage.left * scale;
  const top = (stage.top + 1 - move.ground) * scale;

  const part = useDerivedValue(() => Math.floor((((start * length + speed * clock.value) % length) / length) * parts) % parts);
  const heading = useDerivedValue(() => facing[part.value]);
  // Welk been voor staat, bij wie loopt.
  const step = useDerivedValue(() => (steps ? Math.floor(clock.value * 8 + start * 10) % 2 : 0));
  const order = useDerivedValue(() => points[part.value * 3 + 2] * 2 + 1);

  const place = useAnimatedStyle(() => {
    const run = (start * length + speed * clock.value) % length;
    const along = (run / length) * parts;
    const from = Math.floor(along) % parts;
    const next = (from + 1) % count;
    const rest = along - Math.floor(along);
    const x = points[from * 3] + (points[next * 3] - points[from * 3]) * rest;
    const y = points[from * 3 + 1] + (points[next * 3 + 1] - points[from * 3 + 1]) * rest;
    const hop = walks ? Math.abs(Math.sin(clock.value * 6 + start * 6)) : 0;
    return {
      opacity: loop ? 1 : Math.min(1, Math.min(run, length - run) / 5),
      transform: [{ translateX: (x - y) * scale }, { translateY: ((x + y) / 2 - hop) * scale }],
    };
  });
  // Apart, want dit verandert maar af en toe.
  const layer = useAnimatedStyle(() => ({ zIndex: order.value }));

  if (onVisitor && visitor) {
    return (
      <Animated.View
        style={[styles.still, { left: left - TOUCH / 2, top: top - tall / 2 - TOUCH / 2, width: TOUCH, height: TOUCH }, place]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Iemand bijzonders op straat', 'Someone special in the street')}
          onPress={() => onVisitor(visitor)}
          style={styles.fill}
        />
      </Animated.View>
    );
  }
  return (
    <Animated.View style={[styles.still, { left, top, width: 0, height: 0 }, place, layer]}>
      {sprites.map((sprite, index) => (
        <Facing
          key={index}
          sprite={sprite}
          scale={scale * grow}
          heading={heading}
          step={step}
          index={sprites.length > 1 ? index % directions : null}
          frame={Math.floor(index / directions)}
        />
      ))}
      {move.badge !== undefined ? <Badge image={move.badge} sprite={sprites[0]} scale={scale * grow} /> : null}
    </Animated.View>
  );
});

/** Een avatar op een stokje boven wie in de parade loopt. */
function Badge({ image, sprite, scale }: { image: number; sprite: StreetSprite; scale: number }) {
  const size = 9 * scale;
  const head = ((sprite.x + sprite.y) / 4) * scale - sprite.h * scale;
  const stick = 3 * scale;
  return (
    <>
      <View style={[styles.still, styles.stick, { left: -scale / 4, top: head - stick, width: Math.max(1, scale / 2), height: stick }]} />
      <Image
        source={image}
        contentFit="fill"
        style={[styles.still, styles.badge, { left: -size / 2, top: head - stick - size, width: size, height: size, borderRadius: size * 0.22 }]}
      />
    </>
  );
}

/** Eén kant van een figuur; enkel die waar hij naartoe gaat, is te zien. */
function Facing({
  sprite,
  scale,
  heading,
  step,
  index,
  frame,
}: {
  sprite: StreetSprite;
  scale: number;
  heading: SharedValue<number>;
  step: SharedValue<number>;
  index: number | null;
  frame: number;
}) {
  const shown = useAnimatedStyle(() => ({ opacity: (index === null || heading.value === index) && step.value === frame ? 1 : 0 }));
  const width = sprite.w * scale;
  const height = sprite.h * scale;
  return (
    <Animated.View
      style={[styles.still, { left: -width / 2, top: ((sprite.x + sprite.y) / 4) * scale - height, width, height }, shown]}
    >
      <Image source={{ uri: sprite.uri }} contentFit="fill" style={styles.fill} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  still: { position: 'absolute' },
  fill: { flex: 1 },
  // Het stokje en de rand van het vlaggetje zijn hout, zoals een paaltje in `bezoek.py`.
  stick: { backgroundColor: PIXEL.wood },
  badge: { borderWidth: 1, borderColor: PIXEL.wood },
});
