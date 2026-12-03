import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, type DerivedValue, type SharedValue } from 'react-native-reanimated';

import { BOB, SLEIGH_HEADINGS, chance, flyAt, sleighPixel, type Flight } from '../../blokken/kerst';
import { SLEIGH_SIZE, presentSprite, sleighSprite, type Look, type StreetSprite } from '../../blokken/sprites';
import { t } from '../../i18n';
import { FONTS, PIXEL } from '../../theme/tokens';

/**
 * De kerstman die op kerstdag over de stad vliegt (december 2026): de slee met galopperende
 * rendieren die op en neer deint, een spoor van sterretjes, cadeautjes die hij laat vallen en
 * die met een glinstering in de stad verdwijnen, sneeuw over alles, en af en toe "Ho ho ho!".
 * Hij is groter dan het verkeer (`sleighPixel`), en altijd verlicht: 's nachts gloeit er een
 * licht rond de slee dat op hem en zijn cadeautjes schijnt, dus die tekenen we in daglicht.
 *
 * Alles volgt de klok van het eiland (`BlokEiland.tsx`), die stilvalt zodra je het scherm
 * verlaat. Wie minder beweging vraagt, ziet hem stil in de lucht hangen, zonder sterretjes
 * en zonder cadeautjes.
 */

/** Wat de onderdelen nodig hebben om hun plaats op het eiland te kennen, in punten. */
export type Sky = {
  clock: SharedValue<number>;
  scale: number;
  /** Zoals bij het verkeer: op een groot eiland iets groter, anders is hij een stipje. */
  grow: number;
  left: number;
  /** De bovenkant van de bodem, met de lucht erboven al meegeteld. */
  top: number;
  width: number;
  height: number;
};

const FRAMES = 4;
/** Boven alles: hij vliegt hoger dan elk gebouw. */
const SKY = 100000;
const TRAIL = 14;
const TRAIL_LIFE = 0.9;
/** Hoever achter het midden van de figuur de slee zelf zit, in pixels van zijn tekening. */
const BACK = 12;
const PRESENTS = 3;
const PRESENT_EVERY = 1.7;
const GRAVITY = 90;
/** Op die hoogte verdwijnt een cadeautje in de stad, met een glinstering. */
const LAND = 14;
const POOF = 0.45;
const SNOW = 36;
const BUBBLE_EVERY = 9;
const BUBBLE_FOR = 2.4;
const BUBBLE = { width: 74, height: 22 };
/** Het puntje onder de ballon. */
const TAIL = 8;
/** Zoveel punten boven de slee heeft de ballon nodig. */
export const BUBBLE_ROOM = BUBBLE.height + 10;

/** De slee zelf: waar hij is, waar hij naartoe kijkt en welk beeld er getoond wordt. */
function useSleigh(flight: Flight, clock: SharedValue<number>) {
  return useDerivedValue(() => {
    const at = flyAt(flight, flight.speed * clock.value);
    return {
      x: at.x,
      y: at.y,
      z: at.z + BOB * Math.sin(clock.value * 2.6),
      heading: flight.facing[at.part],
      frame: Math.floor(clock.value * 7) % FRAMES,
    };
  });
}

/** Zijn schaduw op de grond, onder de gebouwen: teken ze meteen na de bodem. */
export function SleighShadow({ flight, sky }: { flight: Flight; sky: Sky }) {
  const { clock, scale, grow, left, top } = sky;
  const sleigh = useSleigh(flight, clock);
  const width = SLEIGH_SIZE.w * 0.6 * sleighPixel(scale, grow);
  const height = width * 0.3;
  const style = useAnimatedStyle(() => {
    const { x, y, z } = sleigh.value;
    return {
      opacity: Math.max(0.06, 0.22 - z * 0.0018),
      transform: [{ translateX: (left + x - y) * scale - width / 2 }, { translateY: (top + 1 + (x + y) / 2) * scale - height / 2 }],
    };
  });
  return <Animated.View pointerEvents="none" style={[styles.anchor, styles.shadow, { width, height, borderRadius: height / 2 }, style]} />;
}

export function Kerstman({ flight, sky, look, still }: { flight: Flight; sky: Sky; look: Look; still: boolean }) {
  return (
    <>
      {Array.from({ length: SNOW }, (_, index) => (
        <Flake key={`sneeuw-${index}`} index={index} sky={sky} />
      ))}
      {still
        ? null
        : Array.from({ length: TRAIL }, (_, index) => <Sparkle key={`ster-${index}`} index={index} flight={flight} sky={sky} />)}
      {still
        ? null
        : Array.from({ length: PRESENTS }, (_, index) => <Present key={`cadeau-${index}`} index={index} flight={flight} sky={sky} look={look} />)}
      <Sleigh flight={flight} sky={sky} look={look} />
      {still ? null : <Bubble flight={flight} sky={sky} />}
    </>
  );
}

function Sleigh({ flight, sky, look }: { flight: Flight; sky: Sky; look: Look }) {
  const { clock, scale, grow, left, top } = sky;
  const sleigh = useSleigh(flight, clock);
  const size = sleighPixel(scale, grow);
  const lit: Look = { theme: look.theme, night: false };
  const place = useAnimatedStyle(() => {
    const { x, y, z } = sleigh.value;
    return { transform: [{ translateX: (left + x - y) * scale }, { translateY: (top + 1 + (x + y) / 2 - z) * scale }] };
  });
  const views: { sprite: StreetSprite; frame: number; heading: number }[] = [];
  for (let frame = 0; frame < FRAMES; frame += 1) {
    SLEIGH_HEADINGS.forEach((heading, index) => views.push({ sprite: sleighSprite(frame, heading, lit), frame, heading: index }));
  }
  const glow = SLEIGH_SIZE.w * size * 1.3;
  return (
    <Animated.View pointerEvents="none" style={[styles.anchor, { zIndex: SKY + 2 }, place]}>
      {look.night ? <Halo clock={clock} size={glow} middle={(SLEIGH_SIZE.depth / 4 - SLEIGH_SIZE.h / 2) * size} /> : null}
      {views.map(({ sprite, frame, heading }) => (
        <SleighFrame key={`${frame}:${heading}`} sprite={sprite} frame={frame} heading={heading} sleigh={sleigh} size={size} />
      ))}
    </Animated.View>
  );
}

type SleighState = DerivedValue<{ x: number; y: number; z: number; heading: number; frame: number }>;

/** Eén beeld van de slee; enkel dat van dit moment en deze richting is te zien. */
function SleighFrame({ sprite, frame, heading, sleigh, size }: { sprite: StreetSprite; frame: number; heading: number; sleigh: SleighState; size: number }) {
  const shown = useAnimatedStyle(() => ({ opacity: sleigh.value.heading === heading && sleigh.value.frame === frame ? 1 : 0 }));
  const width = sprite.w * size;
  const height = sprite.h * size;
  return (
    <Animated.View style={[styles.still, { left: -width / 2, top: ((sprite.x + sprite.y) / 4) * size - height, width, height }, shown]}>
      <Image source={{ uri: sprite.uri }} contentFit="fill" style={styles.fill} />
    </Animated.View>
  );
}

/** Drie ringen over elkaar: een gloed in trapjes, zoals in pixelart, zonder verloop. */
const RINGS = [1, 0.72, 0.46];

/** 's Nachts: een licht rond de slee, dat zacht klopt. */
function Halo({ clock, size, middle }: { clock: SharedValue<number>; size: number; middle: number }) {
  const pulse = useAnimatedStyle(() => ({
    opacity: 0.85 + 0.15 * Math.sin(clock.value * 3),
    transform: [{ scale: 1 + 0.06 * Math.sin(clock.value * 3) }],
  }));
  return (
    <Animated.View style={[styles.still, { left: -size / 2, top: middle - size / 2, width: size, height: size }, pulse]}>
      {RINGS.map((part) => {
        const ring = size * part;
        return (
          <View
            key={part}
            style={[styles.still, styles.halo, { left: (size - ring) / 2, top: (size - ring) / 2, width: ring, height: ring, borderRadius: ring / 2 }]}
          />
        );
      })}
    </Animated.View>
  );
}

/** Een sterretje achter de slee: het blijft hangen waar hij voorbijkwam, zakt en dooft. */
function Sparkle({ index, flight, sky }: { index: number; flight: Flight; sky: Sky }) {
  const { clock, scale, grow, left, top } = sky;
  const pixel = sleighPixel(scale, grow);
  const size = (index % 3 === 0 ? 8 : 6) * Math.max(1, pixel * 0.8);
  // Achter de slee, in blokjes van de stad: hij is groter getekend dan de stad zelf.
  const back = (BACK * pixel) / scale;
  const color = [PIXEL.yellow, PIXEL.white, PIXEL.gold][index % 3];
  const driftX = (chance(index * 5 + 1) - 0.5) * 16;
  const driftY = (chance(index * 5 + 2) - 0.5) * 8;
  const style = useAnimatedStyle(() => {
    const phase = (index / TRAIL) * TRAIL_LIFE;
    const born = Math.floor((clock.value - phase) / TRAIL_LIFE) * TRAIL_LIFE + phase;
    const age = (clock.value - born) / TRAIL_LIFE;
    const at = flyAt(flight, flight.speed * born);
    const heading = flight.facing[at.part];
    // `x+`, `y+`, `x-`, `y-`: een stukje terug tegen die richting in.
    const x = at.x - (heading === 0 ? back : heading === 2 ? -back : 0);
    const y = at.y - (heading === 1 ? back : heading === 3 ? -back : 0);
    const z = at.z + BOB * Math.sin(born * 2.6) + 7 - age * 8;
    const twinkle = 0.55 + 0.45 * Math.abs(Math.sin(clock.value * 9 + index * 1.7));
    return {
      opacity: (1 - age) * 0.95,
      transform: [
        { translateX: (left + x - y) * scale + driftX * age - size / 2 },
        { translateY: (top + 1 + (x + y) / 2 - z) * scale + driftY * age - size / 2 },
        { scale: twinkle * (1 - age * 0.4) },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.anchor, { width: size, height: size, zIndex: SKY + 1 }, style]}>
      <Star size={size} color={color} />
    </Animated.View>
  );
}

/** Een sterretje in pixels: een plusteken. */
function Star({ size, color }: { size: number; color: string }) {
  const bar = Math.max(1, Math.round(size / 3));
  return (
    <>
      <View style={[styles.still, { left: 0, top: (size - bar) / 2, width: size, height: bar, backgroundColor: color }]} />
      <View style={[styles.still, { left: (size - bar) / 2, top: 0, width: bar, height: size, backgroundColor: color }]} />
    </>
  );
}

type Fall = DerivedValue<{ x: number; y: number; z: number; drop: number; poof: number; on: boolean }>;

/**
 * Een cadeautje: het valt uit de slee, drijft nog even mee, en verdwijnt met een glinstering in de
 * stad. Het begint zo groot als in de slee en wordt kleiner naarmate het van je wegvalt.
 */
function Present({ index, flight, sky, look }: { index: number; flight: Flight; sky: Sky; look: Look }) {
  const { clock, scale, grow, left, top } = sky;
  const sprite = presentSprite(index, { theme: look.theme, night: false });
  const width = sprite.w * scale * grow;
  const height = sprite.h * scale * grow;
  const near = sleighPixel(scale, grow) / (scale * grow);
  const fall: Fall = useDerivedValue(() => {
    const cycle = PRESENTS * PRESENT_EVERY;
    const phase = index * PRESENT_EVERY;
    const born = Math.floor((clock.value - phase) / cycle) * cycle + phase;
    const age = clock.value - born;
    const from = flyAt(flight, flight.speed * born);
    const start = from.z + BOB * Math.sin(born * 2.6) + 4;
    const falls = Math.sqrt((2 * Math.max(1, start - LAND)) / GRAVITY);
    const drift = flyAt(flight, flight.speed * (born + Math.min(age, falls) * 0.4));
    const down = Math.min(age, falls);
    return {
      x: drift.x,
      y: drift.y,
      z: start - 0.5 * GRAVITY * down * down,
      drop: down / falls,
      poof: Math.max(0, (age - falls) / POOF),
      on: age < falls + POOF,
    };
  });
  const style = useAnimatedStyle(() => {
    const { x, y, z, drop, poof, on } = fall.value;
    return {
      opacity: on ? 1 - poof : 0,
      transform: [
        { translateX: (left + x - y) * scale - width / 2 },
        { translateY: (top + 1 + (x + y) / 2 - z) * scale - height },
        { scale: (near - (near - 1) * drop) * (1 + poof * 0.5) },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.anchor, { width, height, zIndex: SKY + 1 }, style]}>
      <Image source={{ uri: sprite.uri }} contentFit="fill" style={styles.fill} />
      {[0, 1, 2, 3].map((corner) => (
        <Glint key={corner} corner={corner} fall={fall} size={Math.max(4, 5 * scale * grow)} middle={{ x: width / 2, y: height / 2 }} />
      ))}
    </Animated.View>
  );
}

/** De glinstering waarmee een cadeautje verdwijnt: vier sterretjes die uit elkaar vliegen. */
function Glint({ corner, fall, size, middle }: { corner: number; fall: Fall; size: number; middle: { x: number; y: number } }) {
  const angle = Math.PI / 4 + (corner * Math.PI) / 2;
  const style = useAnimatedStyle(() => {
    const { poof } = fall.value;
    const away = 4 + poof * 22;
    return {
      opacity: poof > 0 ? 1 : 0,
      transform: [{ translateX: Math.cos(angle) * away }, { translateY: Math.sin(angle) * away }],
    };
  });
  return (
    <Animated.View style={[styles.still, { left: middle.x - size / 2, top: middle.y - size / 2, width: size, height: size }, style]}>
      <Star size={size} color={corner % 2 ? PIXEL.white : PIXEL.yellow} />
    </Animated.View>
  );
}

/** Een sneeuwvlok, over het hele eiland. */
function Flake({ index, sky }: { index: number; sky: Sky }) {
  const { clock, width, height } = sky;
  const size = chance(index * 13 + 4) < 0.25 ? 4 : chance(index * 13 + 7) < 0.5 ? 3 : 2;
  const startX = chance(index * 13 + 1) * width;
  const startY = chance(index * 13 + 2) * height;
  const speed = 12 + chance(index * 13 + 3) * 16;
  const sway = 3 + chance(index * 13 + 5) * 6;
  const phase = chance(index * 13 + 6) * Math.PI * 2;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: startX + Math.sin(clock.value * 0.9 + phase) * sway },
      { translateY: ((startY + speed * clock.value) % (height + 6)) - 3 },
    ],
  }));
  return <Animated.View pointerEvents="none" style={[styles.anchor, styles.flake, { width: size, height: size, zIndex: SKY + 3 }, style]} />;
}

/** "Ho ho ho!", om de zoveel seconden even boven de slee. */
function Bubble({ flight, sky }: { flight: Flight; sky: Sky }) {
  const { clock, scale, grow, left, top, width } = sky;
  const sleigh = useSleigh(flight, clock);
  const lift = (SLEIGH_SIZE.h - SLEIGH_SIZE.depth / 4) * sleighPixel(scale, grow);
  // Aan de rand van het eiland schuift de ballon opzij, en wijst het puntje nog altijd naar de slee.
  const place = useDerivedValue(() => {
    const middle = (left + sleigh.value.x - sleigh.value.y) * scale;
    const from = Math.min(Math.max(middle - BUBBLE.width / 2, 0), width - BUBBLE.width);
    return { from, tail: Math.min(Math.max(middle - from, 10), BUBBLE.width - 10) };
  });
  const style = useAnimatedStyle(() => {
    const moment = (clock.value + 3) % BUBBLE_EVERY;
    const open = moment < BUBBLE_FOR ? Math.min(1, moment / 0.2, (BUBBLE_FOR - moment) / 0.25) : 0;
    const { x, y, z } = sleigh.value;
    return {
      opacity: open,
      transform: [
        { translateX: place.value.from },
        { translateY: (top + 1 + (x + y) / 2 - z) * scale - lift - BUBBLE.height - 6 },
        { scale: 0.5 + 0.5 * open },
      ],
    };
  });
  const tail = useAnimatedStyle(() => ({ transform: [{ translateX: place.value.tail - TAIL / 2 }, { rotate: '45deg' }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.anchor, styles.bubble, { zIndex: SKY + 4 }, style]}>
      <Text style={styles.bubbleText} numberOfLines={1}>
        {t('Ho ho ho!', 'Ho ho ho!')}
      </Text>
      <Animated.View style={[styles.tail, tail]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  anchor: { position: 'absolute', left: 0, top: 0 },
  still: { position: 'absolute' },
  fill: { flex: 1 },
  shadow: { backgroundColor: PIXEL.navy },
  halo: { backgroundColor: PIXEL.tiles.yellow, opacity: 0.09 },
  flake: { backgroundColor: PIXEL.white, opacity: 0.92 },
  bubble: {
    width: BUBBLE.width,
    height: BUBBLE.height,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: PIXEL.navy,
    backgroundColor: PIXEL.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleText: { fontFamily: FONTS.bold, fontSize: 11, color: PIXEL.navy },
  tail: {
    position: 'absolute',
    bottom: -4.5,
    left: 0,
    width: TAIL,
    height: TAIL,
    backgroundColor: PIXEL.white,
    borderRightWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: PIXEL.navy,
  },
});
