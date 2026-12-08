import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import type { AppStudyLandmark, AppStudyVisitorKey } from '../../api/contract';
import { flightOf, isChristmas, skyFor, sleighPixel } from '../../blokken/kerst';
import { islandLayout } from '../../blokken/layout';
import {
  carSprite,
  figureSprite,
  vanSprite,
  visitorSprite,
  walkerSprite,
  type CarHeading,
  type FigureKey,
  type Heading,
  type Lane,
  type Look,
  type StreetSprite,
} from '../../blokken/sprites';
import { t } from '../../i18n';
import type { Placed, Plot } from '../../blokken/layout';
import { BUBBLE_ROOM, Kerstman, SleighShadow, type Sky } from './Kerstman';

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
/** Hoe hoog de straat en de stoep liggen (`LAND` in `kaart.py`). */
const ROAD = 3;
const PAVEMENT = 4;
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
};

/**
 * Iets dat bij een gebouw staat (december 2026): de haan of de uil op het dak, of wat een
 * groepsgenoot achterliet voor de deur. `plot` is de sleutel van het perceel; staat dat er
 * niet (meer), dan valt het weg. `slot` zet er een paar naast elkaar op de stoep.
 */
export type IslandFigure = { key: string; plot: string; figure: FigureKey; spot: 'roof' | 'front'; slot?: number };

/** Waar op de stoep voor een perceel van 60 bij 36: een deel van de rand van de voorste hoek naar de linkse. */
const FRONT_SLOTS = [0.22, 0.42, 0.62, 0.8];

/** Elk gebouw op zijn perceel, het oudste in het midden. `alive` zet er verkeer op, en `visitors` wie je kan aantikken. */
export function Island({
  plots,
  landmarks = [],
  look,
  width,
  label,
  size = 0,
  alive = false,
  visitors = [],
  onVisitor,
  figures = [],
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
}) {
  const clock = useSharedValue(0);
  const still = useReducedMotion();
  const { setActive } = useFrameCallback((frame) => {
    clock.value += Math.min(100, frame.timeSincePreviousFrame ?? 0) / 1000;
  }, false);
  // Enkel zolang het scherm open staat.
  useFocusEffect(
    useCallback(() => {
      if (!alive || still) return;
      setActive(true);
      return () => setActive(false);
    }, [alive, still, setActive]),
  );

  const { plan, ground, buildings, headroom: room } = islandLayout(plots, landmarks, look, size);
  const scale = width / ground.w;
  // Op kerstdag vliegt de kerstman over elke stad waar verkeer is (`Kerstman.tsx`), en krijgt ze wat meer lucht.
  const christmas = alive && isChristmas();
  const flight = christmas ? flightOf(plan) : null;
  const grow = Math.min(1.5, Math.max(1, 1 / scale));
  const placed = placeFigures(figures, buildings, look, grow);
  const headroom = Math.max(
    room,
    ...placed.map((figure) => -figure.top),
    flight ? skyFor(flight, plan, sleighPixel(scale, grow) / scale) + BUBBLE_ROOM / scale : 0,
  );

  const moves: Move[] = [];
  const guests: (Move & { visitor: AppStudyVisitorKey })[] = [];
  if (alive) {
    plan.drives.slice(0, CARS).forEach((lane, index) => {
      const pick = chance(index * 7 + 4);
      moves.push({
        key: `wagen-${index}`,
        lane,
        sprites: CAR_HEADINGS.map((heading) => carSprite(pick, heading, look)),
        speed: 16 + chance(index * 7 + 5) * 8,
        start: chance(index * 7 + 6),
        ground: ROAD,
        walks: false,
      });
    });
    // Angela, de camionette van VTK, rijdt even snel als de eerste auto en een halve baan erachter: zo haalt ze hem nooit in.
    const lead = moves.find((move) => move.key === 'wagen-0');
    if (lead) {
      moves.push({
        ...lead,
        key: 'angela',
        sprites: CAR_HEADINGS.map((heading) => vanSprite(heading, look)),
        start: (lead.start + 0.5) % 1,
      });
    }
    plan.walks.slice(0, WALKERS).forEach((lane, index) => {
      const pick = chance(index * 11 + 51);
      moves.push({
        key: `mens-${index}`,
        lane,
        sprites: HEADINGS.map((heading) => walkerSprite(pick, heading, look)),
        speed: 4 + chance(index * 11 + 52) * 2,
        start: chance(index * 11 + 53),
        ground: PAVEMENT,
        walks: true,
      });
    });
    visitors.forEach((visitor, index) => {
      if (plan.guests.length === 0) return;
      guests.push({
        key: `gast-${visitor}`,
        visitor,
        lane: plan.guests[index % plan.guests.length],
        sprites: [visitorSprite(visitor, look)],
        speed: 4,
        start: (0.35 + index / visitors.length) % 1,
        ground: PAVEMENT,
        walks: visitor !== 'frietkot' && visitor !== 'merckx',
      });
    });
  }
  const stage: Stage = { clock, scale, left: plan.left, top: plan.top + headroom };
  const sky: Sky | null = flight
    ? { clock, scale, grow, left: plan.left, top: plan.top + headroom, width, height: (headroom + ground.h) * scale }
    : null;

  return (
    <View style={{ width, height: (headroom + ground.h) * scale }}>
      <View
        style={StyleSheet.absoluteFill}
        accessible
        accessibilityRole="image"
        accessibilityLabel={flight ? `${label} ${t('De kerstman vliegt erover.', 'Santa is flying over it.')}` : label}
      >
        <Image
          source={{ uri: ground.uri }}
          contentFit="fill"
          style={[styles.still, { left: 0, top: headroom * scale, width, height: ground.h * scale }]}
        />
        {flight && sky ? <SleighShadow flight={flight} sky={sky} /> : null}
        {buildings.map(({ key, sprite, order, left, top }) => (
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
        ))}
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
        {[...moves, ...guests].map((move) => (
          <Mover key={move.key} move={move} stage={stage} />
        ))}
        {flight && sky ? <Kerstman flight={flight} sky={sky} look={look} still={still} /> : null}
      </View>
      {/* Bovenop alles, want een gebouw ervoor zou de tik opvangen. */}
      {onVisitor
        ? guests.map((move) => <Mover key={move.key} move={move} stage={stage} onPress={() => onVisitor(move.visitor)} />)
        : null}
    </View>
  );
}

/**
 * Elke figuur met haar linkerbovenhoek in blokjes, zoals de gebouwen. Het midden van haar voeten
 * (het midden van haar grondvlak, `x` bij `y` blokjes) komt op het dak of op de stoep, en ze
 * wordt even veel groter als wie op straat loopt.
 */
function placeFigures(figures: IslandFigure[], buildings: Placed[], look: Look, grow: number) {
  return figures.flatMap((figure) => {
    const building = buildings.find((entry) => entry.key === figure.plot);
    if (!building) return [];
    let anchor: { x: number; y: number };
    if (figure.spot === 'roof') {
      if (!building.roof) return [];
      anchor = { x: building.left + building.roof.x, y: building.top + building.roof.y };
    } else {
      // De voorste hoek staat 60 blokjes rechts van de linkerkant, onderaan; de linkse hoek 30 hoger, helemaal links.
      const along = FRONT_SLOTS[(figure.slot ?? 0) % FRONT_SLOTS.length];
      const bottom = building.top + building.sprite.h;
      anchor = { x: building.left + 60 * (1 - along), y: bottom - 30 * along - 3 };
    }
    const sprite = figureSprite(figure.figure, look);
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

/** Iets dat over straat gaat, of (met `onPress`) het onzichtbare raakvlak dat het volgt. */
function Mover({ move, stage, onPress }: { move: Move; stage: Stage; onPress?: () => void }) {
  const { lane, sprites, speed, start, walks } = move;
  const { clock, scale } = stage;
  const { points, loop } = lane;
  const { count, parts, length, facing } = useMemo(() => measure(lane, sprites.length), [lane, sprites.length]);
  // Op een groot eiland is een mens anders maar een paar punten hoog. Een wagen moet op zijn rijstrook blijven.
  const grow = Math.min(sprites.length > 4 ? 1.2 : 1.5, Math.max(1, 1 / scale));
  // Het midden van de voeten staat in de oorsprong; de rest is de verschuiving hieronder.
  const tall = Math.max(...sprites.map((sprite) => sprite.h)) * scale * grow;
  const left = stage.left * scale;
  const top = (stage.top + 1 - move.ground) * scale;

  const part = useDerivedValue(() => Math.floor((((start * length + speed * clock.value) % length) / length) * parts) % parts);
  const heading = useDerivedValue(() => facing[part.value]);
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

  if (onPress) {
    return (
      <Animated.View
        style={[styles.still, { left: left - TOUCH / 2, top: top - tall / 2 - TOUCH / 2, width: TOUCH, height: TOUCH }, place]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Iemand bijzonders op straat', 'Someone special in the street')}
          onPress={onPress}
          style={styles.fill}
        />
      </Animated.View>
    );
  }
  return (
    <Animated.View style={[styles.still, { left, top, width: 0, height: 0 }, place, layer]}>
      {sprites.map((sprite, index) => (
        <Facing key={index} sprite={sprite} scale={scale * grow} heading={heading} index={sprites.length > 1 ? index : null} />
      ))}
    </Animated.View>
  );
}

/** Eén kant van een figuur; enkel die waar hij naartoe gaat, is te zien. */
function Facing({ sprite, scale, heading, index }: { sprite: StreetSprite; scale: number; heading: SharedValue<number>; index: number | null }) {
  const shown = useAnimatedStyle(() => ({ opacity: index === null || heading.value === index ? 1 : 0 }));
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
});
