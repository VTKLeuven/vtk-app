import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { venuePoint, type PlacedVenue } from '../../blokken/feest';
import { FEEST } from '../../theme/tokens';

/**
 * Wat er op een VTK-dag bij de zaal beweegt (december 2026): lasers en goud confetti bij het
 * galabal, de lampen van de tribune bij de 24 urenloop in de nacht. Het ligt net boven de zaal,
 * dus een gebouw ervoor verbergt het, zoals bij de gebouwen zelf. Bij minder beweging blijft
 * enkel het licht, zonder lasers die zwaaien en zonder confetti.
 *
 * De plekken zijn blokjes uit het model in `scripts/blokken/feest.py`.
 */
type Stage = { clock: SharedValue<number>; scale: number; headroom: number };

/** De grond van de zalen ligt op 2 blokjes, zoals `G` in `vox.py`. */
const G = 2;
/** De drie trussringen boven de dansvloer: midden en straal. */
const RINGS: [number, number, number][] = [
  [13, 21, 6],
  [46, 21, 6],
  [30, 26, 6],
];
const CONFETTI = 28;
/** Om de negen seconden valt er confetti, en dat duurt de helft daarvan. */
const BURST = 9;

const chance = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

export function BlokFeest({ venue, stage, night, still }: { venue: PlacedVenue; stage: Stage; night: boolean; still: boolean }) {
  const { scale, headroom } = stage;
  const at = (x: number, y: number, z: number) => {
    const point = venuePoint(venue, x, y, z);
    return { x: point.x * scale, y: (point.y + headroom) * scale };
  };
  const layer = { zIndex: venue.order * 2 + 1 };

  if (venue.scene === 'urenloop') {
    if (!night) return null;
    const lamps = Array.from({ length: 14 }, (_, index) => at(4 + index * 4, 18, 37));
    const string = Array.from({ length: 19 }, (_, index) => at(3 + index * 3, 31, G + 9));
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, layer]}>
        <Glows id="tribune" spots={lamps.map((spot) => ({ ...spot, r: 9 * scale, y: spot.y + 2 * scale }))} color={FEEST.lamp} strength={0.45} />
        <Twinkle stage={stage} still={still} phase={0}>
          <Glows id="slinger-a" spots={string.filter((_, index) => index % 2 === 0).map((spot) => ({ ...spot, r: 3.5 * scale }))} color={FEEST.slinger} strength={0.7} />
        </Twinkle>
        <Twinkle stage={stage} still={still} phase={Math.PI}>
          <Glows id="slinger-b" spots={string.filter((_, index) => index % 2 === 1).map((spot) => ({ ...spot, r: 3.5 * scale }))} color={FEEST.slinger} strength={0.7} />
        </Twinkle>
      </View>
    );
  }

  if (venue.scene === 'galabal') {
    const lamps = RINGS.flatMap(([cx, cy, r]) =>
      Array.from({ length: 8 }, (_, index) => {
        const angle = (index * Math.PI) / 4;
        return { ...at(Math.round(cx + r * Math.cos(angle)), Math.round(cy + r * 0.9 * Math.sin(angle)), G + 25), r: 5 * scale };
      }),
    );
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, layer]}>
        {night ? (
          <>
            <Glows id="shuttle" spots={[{ ...at(30, 6, G + 22), r: 26 * scale }]} color={FEEST.spot} strength={0.28} />
            <Glows id="ringen" spots={lamps} color={FEEST.ring} strength={0.4} />
            {RINGS.flatMap(([cx, cy], ring) => {
              const origin = at(cx, cy, G + 26);
              return [0, 1, 2].map((beam) => (
                <Laser
                  key={`${ring}-${beam}`}
                  stage={stage}
                  still={still}
                  origin={origin}
                  color={FEEST.lasers[(ring + beam) % FEEST.lasers.length]}
                  speed={0.6 + 0.15 * beam}
                  phase={ring * 1.7 + beam * 2.1}
                />
              ));
            })}
          </>
        ) : null}
        {still
          ? null
          : Array.from({ length: CONFETTI }, (_, index) => (
              <Confetto key={index} index={index} stage={stage} at={at} />
            ))}
      </View>
    );
  }
  return null;
}

/** Zachte lichtvlekken, zoals een lamp in de nacht. */
function Glows({ id, spots, color, strength }: { id: string; spots: { x: number; y: number; r: number }[]; color: string; strength: number }) {
  return (
    <Svg style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id}>
          <Stop offset="0" stopColor={`rgb(${color})`} stopOpacity={strength} />
          <Stop offset="1" stopColor={`rgb(${color})`} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {spots.map((spot, index) => (
        <Circle key={index} cx={spot.x} cy={spot.y} r={spot.r} fill={`url(#${id})`} />
      ))}
    </Svg>
  );
}

/** Lampjes die om beurten feller branden. */
function Twinkle({ stage, still, phase, children }: { stage: Stage; still: boolean; phase: number; children: React.ReactNode }) {
  const { clock } = stage;
  const style = useAnimatedStyle(() => ({ opacity: still ? 0.8 : 0.5 + 0.5 * Math.max(0, Math.sin(clock.value * 3 + phase)) }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

/** Een laser uit een trussring, die heen en weer door de lucht zwaait. */
function Laser({
  stage,
  still,
  origin,
  color,
  speed,
  phase,
}: {
  stage: Stage;
  still: boolean;
  origin: { x: number; y: number };
  color: string;
  speed: number;
  phase: number;
}) {
  const { clock, scale } = stage;
  const length = 210 * scale;
  // Een vlak zonder maat draait om zijn midden, en dat is hier de ring.
  const swing = useAnimatedStyle(() => ({
    transform: [{ rotate: `${Math.sin((still ? 0 : clock.value) * speed + phase) * 0.85}rad` }],
  }));
  return (
    <Animated.View style={[styles.point, { left: origin.x, top: origin.y }, swing]}>
      <View style={[styles.beam, { height: length, top: -length, left: -1.5 * scale, width: 3 * scale, backgroundColor: `rgba(${color},0.16)` }]} />
      <View style={[styles.beam, { height: length, top: -length, left: -0.4 * scale, width: 0.8 * scale, backgroundColor: `rgba(${color},0.75)` }]} />
    </Animated.View>
  );
}

/** Een snipper goud: hij valt van boven de zaal tot op de dansvloer, telkens in het begin van een ronde. */
function Confetto({ index, stage, at }: { index: number; stage: Stage; at: (x: number, y: number, z: number) => { x: number; y: number } }) {
  const { clock, scale } = stage;
  const top = at(4 + chance(index * 3.1) * 52, 12 + chance(index * 5.7) * 22, G + 30);
  const fall = (6 + chance(index) * 4) * scale;
  const size = Math.max(1.5, scale);
  const style = useAnimatedStyle(() => {
    const burst = clock.value % BURST;
    const drop = (burst * fall) % (30 * scale);
    return {
      opacity: burst < BURST / 2 ? 1 : 0,
      transform: [{ translateY: drop }, { rotate: `${burst * 4 + index}rad` }],
    };
  });
  return (
    <Animated.View
      style={[
        styles.point,
        { left: top.x, top: top.y, width: size, height: size * 0.6, backgroundColor: FEEST.confetti[index % 3 ? 0 : 1] },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  point: { position: 'absolute', width: 0, height: 0 },
  beam: { position: 'absolute' },
});
