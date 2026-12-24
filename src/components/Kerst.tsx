import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import { inpakpapier, slinger, sneeuwlaag, vast, type Vlak } from '../kerst';
import { COLORS, HEAD, KERST } from '../theme/tokens';

/**
 * De onderdelen van de kerstversie van Home (`src/kerst.ts` zegt wanneer ze er staat). Alles is
 * versiering: niets vangt een tik of wordt voorgelezen. Wat beweegt, valt stil zodra je Home
 * verlaat, en beweegt niet voor wie op het toestel minder beweging vraagt.
 */

/** Loopt van -1 naar 1 en terug, in `duration` milliseconden per kant; 0 zonder beweging. */
export function useWieg(duration: number, on = true): SharedValue<number> {
  const still = useReducedMotion() || !on;
  const value = useSharedValue(still ? 0 : -1);
  useFocusEffect(
    useCallback(() => {
      if (still) return undefined;
      value.set(-1);
      value.set(withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true));
      return () => cancelAnimation(value);
    }, [duration, still, value]),
  );
  return value;
}

/** Vallende sneeuw over een vlak: twee lagen die elk als één geheel zakken, de voorste sneller. */
export function Sneeuwval({
  width,
  height,
  count,
  color,
  opacity = 0.9,
  offset = 0,
}: {
  width: number;
  height: number;
  count: number;
  color: string;
  opacity?: number;
  /** Toont de sneeuw vanaf hier: zo valt ze door van het ene vlak op het volgende. `height` is dan die van het hele veld. */
  offset?: number;
}) {
  if (width <= 0 || height <= 0) return null;
  return (
    <View pointerEvents="none" style={[styles.fall, { top: -offset, width, height, opacity }]}>
      <Laag width={width} height={height} count={Math.ceil(count * 0.6)} color={color} size={3} seconds={height / 26} seed={3} />
      <Laag width={width} height={height} count={Math.floor(count * 0.4)} color={color} size={5} seconds={height / 40} seed={71} />
    </View>
  );
}

function Laag({
  width,
  height,
  count,
  color,
  size,
  seconds,
  seed,
}: {
  width: number;
  height: number;
  count: number;
  color: string;
  size: number;
  seconds: number;
  seed: number;
}) {
  const still = useReducedMotion();
  const fall = useSharedValue(0);
  useFocusEffect(
    useCallback(() => {
      if (still) return undefined;
      fall.set(0);
      fall.set(withRepeat(withTiming(1, { duration: seconds * 1000, easing: Easing.linear }), -1, false));
      return () => cancelAnimation(fall);
    }, [fall, seconds, still]),
  );
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (fall.get() - 1) * height }] }));
  // Elke vlok twee keer, een hoogte uit elkaar: zo sluit het einde van de lus aan op het begin.
  return (
    <Animated.View style={[styles.layer, { width, height: height * 2 }, style]}>
      {Array.from({ length: count * 2 }, (_, i) => {
        const at = i % count;
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: vast(seed + at * 7) * width,
              top: vast(seed + at * 7 + 3) * height + (i < count ? 0 : height),
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: color,
            }}
          />
        );
      })}
    </Animated.View>
  );
}

/** Hoe hoog de duinen onderaan de kop zijn; een kop met enkel je naam krijgt lagere. */
const DUIN = 84;
const DUIN_LAAG = 44;

/**
 * De grond van de kop: inpakpapier met sneeuw ervoor en twee duinen onderaan. Zet dit als eerste
 * in de kop; `clear` zijn de vlakken met tekst, waar geen figuurtjes komen.
 */
export function KerstKop({ clear, radius }: { clear: (width: number) => Vlak[]; radius: object }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (Math.abs(width - size.width) > 1 || Math.abs(height - size.height) > 1) setSize({ width, height });
  };
  const { width, height } = size;
  const dune = height > 200 ? DUIN : DUIN_LAAG;
  const key = JSON.stringify(width > 0 ? clear(width) : []);
  const paper = useMemo(() => inpakpapier(width, height, JSON.parse(key) as Vlak[]), [width, height, key]);
  return (
    <View
      pointerEvents="none"
      onLayout={measure}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.ground, radius]}
    >
      {width > 0 ? (
        <>
          <Svg width={width} height={height} style={styles.layer}>
            <Path d={paper.trees} fill={KERST.paperTree} />
            <Path d={paper.stars} fill={KERST.paper} />
            <Path d={paper.flakes} stroke={KERST.paper} strokeWidth={1.7} strokeLinecap="round" fill="none" />
          </Svg>
          <Sneeuwval width={width} height={height} count={34} color={KERST.flake} opacity={0.85} />
          <Svg width={width} height={dune} viewBox={`0 0 390 ${DUIN}`} preserveAspectRatio="none" style={styles.dunes}>
            <Path d={`M0 34C60 10 120 18 190 32S330 48 390 18V${DUIN}H0Z`} fill={KERST.duneBack} />
            <Path d={`M0 54C50 34 110 41 170 52S300 66 390 38V${DUIN}H0Z`} fill={KERST.dune} />
          </Svg>
        </>
      ) : null}
    </View>
  );
}

/** Een laagje sneeuw op de bovenrand van een knop of kaart. Zet het als laatste kind in dat vak. */
export function Sneeuwlaag({ radius, seed, inset = 0 }: { radius: number; seed: number; inset?: number }) {
  const [width, setWidth] = useState(0);
  const path = useMemo(() => (width > 0 ? sneeuwlaag(width, radius, seed) : ''), [width, radius, seed]);
  return (
    <View pointerEvents="none" style={[styles.cap, { left: inset, right: inset }]} onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
      {path ? (
        <Svg width={width} height={CAP} viewBox={`0 ${-CAP_UP} ${width} ${CAP}`}>
          <Path d={path} fill={KERST.snowShade} transform="translate(0 2.6)" />
          <Path d={path} fill={KERST.snow} />
        </Svg>
      ) : null}
    </View>
  );
}

const CAP_UP = 12;
const CAP = 34;

const STRIK_WIDTH = 42;
const STRIK_HEIGHT = 16;
/** Zoveel plaats neemt het lint rechts in de tegel; de inhoud schuift dat opzij. */
export const LINT_ROOM = 16;

/** Het lint met een strik rechts op een tegel, zoals rond een pakje. De `index` kiest de kleur. */
export function Lint({ index }: { index: number }) {
  const [main, shade, light] = KERST.ribbons[index % KERST.ribbons.length];
  return (
    <View pointerEvents="none" style={styles.ribbon}>
      <View style={[styles.band, { backgroundColor: main }]}>
        <View style={[styles.bandLight, { backgroundColor: light }]} />
      </View>
      <Svg width={STRIK_WIDTH} height={STRIK_HEIGHT} viewBox="-62 -36 124 47" style={styles.bow}>
        <Path d="M0 0C-14-28-48-36-58-20-66-4-34 14 0 4Z" fill={main} />
        <Path d="M0 0C14-28 48-36 58-20 66-4 34 14 0 4Z" fill={main} />
        <Path d="M-4 0C-18-14-36-20-46-14-46-4-24 4-4 3Z" fill={shade} />
        <Path d="M4 0C18-14 36-20 46-14 46-4 24 4 4 3Z" fill={shade} />
        <Path d="M-54-22C-42-32-22-24-10-12M54-22C42-32 22-24 10-12" stroke={light} strokeWidth={2.5} fill="none" strokeLinecap="round" />
        <Rect x={-10} y={-11} width={20} height={20} rx={6} fill={main} />
      </Svg>
    </View>
  );
}

const MUTS = require('../../assets/kerst/muts.png');

/** Een kerstmutsje op een avatar van `size`, een beetje scheef. */
export function Kerstmuts({ size }: { size: number }) {
  const width = size * 0.6;
  return (
    <Image
      source={MUTS}
      accessible={false}
      style={[styles.hat, { width, height: (width * 7) / 12, top: -size * 0.2, left: size * 0.22 }]}
    />
  );
}

/** Zo hoog hangt het touw van de slinger onder de bovenrand van haar tekening. */
export const TOUW = 14;
const SLINGER_HEIGHT = 54;
/** Zoveel loopt de slinger links en rechts door, zodat ze bij het doorveren niet ophoudt. */
const OVER = 160;

/** De dennenslinger met lampjes, van rand tot rand; `anchors` zijn de punten waar ze ophangt. */
export function Slinger({ width, anchors }: { width: number; anchors: readonly number[] }) {
  const key = anchors.join(' ');
  const drawn = useMemo(() => {
    const inner = key.split(' ').map(Number);
    const all = [-OVER, -OVER / 2, ...inner.filter((x) => x > 0 && x < width), width + OVER / 2, width + OVER];
    return slinger(all.map((x) => x + OVER), TOUW);
  }, [key, width]);
  const glow = useWieg(1700);
  const even = useAnimatedStyle(() => ({ opacity: 0.24 + 0.14 * glow.get() }));
  const odd = useAnimatedStyle(() => ({ opacity: 0.24 - 0.14 * glow.get() }));
  const halo = (rest: number) =>
    drawn.bulbs.map((bulb, i) =>
      i % 2 === rest ? (
        <View
          key={i}
          style={[styles.halo, { left: bulb.x - 12, top: bulb.y - 5, backgroundColor: KERST.bulbs[i % KERST.bulbs.length] }]}
        />
      ) : null,
    );
  return (
    <View pointerEvents="none" style={[styles.garland, { width: width + OVER * 2 }]}>
      <Animated.View style={[StyleSheet.absoluteFill, even]}>{halo(0)}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, odd]}>{halo(1)}</Animated.View>
      <Svg width={width + OVER * 2} height={SLINGER_HEIGHT}>
        {drawn.needles.map((d, i) => (
          <Path key={i} d={d} stroke={KERST.needles[i]} strokeWidth={2} strokeLinecap="round" fill="none" />
        ))}
        <Path d={drawn.snow} fill={KERST.snow} />
        {drawn.bulbs.map((bulb, i) => (
          <G key={i} transform={`translate(${bulb.x} ${bulb.y}) scale(0.9)`}>
            <Rect x={-2.2} y={-1} width={4.4} height={4.5} rx={1} fill={KERST.bulbCap} />
            <Path d="M0 15C-5 12-5 4-2.4 3h4.8C5 4 5 12 0 15Z" fill={KERST.bulbs[i % KERST.bulbs.length]} />
          </G>
        ))}
      </Svg>
    </View>
  );
}

/** De slinger los onder een titel, voor een kop zonder examens. */
export function SlingerRij({ width, side }: { width: number; side: number }) {
  const parts = Math.max(3, Math.round(width / 100));
  const anchors = Array.from({ length: parts - 1 }, (_, i) => Math.round(((i + 1) * width) / parts));
  return (
    <View style={{ height: SLINGER_HEIGHT, marginHorizontal: -side, marginTop: -8, marginBottom: -10, overflow: 'hidden' }}>
      <Slinger width={width} anchors={anchors} />
    </View>
  );
}

/** Het midden van een bal, onder het touw. */
export const BAL_MIDDEN = 37;
const BAL_WIDTH = 40;
const BAL_HEIGHT = 58;

/** Een examen als kerstbal: het volgende groot en rood, wat gedaan is met een vinkje. */
export function Kerstbal({
  x,
  sway,
  index,
  big = false,
  done = false,
  colors = KERST,
}: {
  x: number;
  sway: SharedValue<number>;
  index: number;
  big?: boolean;
  done?: boolean;
  /** Andere kleuren voor een bal op een vlak dat donker is terwijl het thema licht is (`KERST.night`). */
  colors?: { ball: string; ballShade: string; string: string };
}) {
  const r = big ? 15 : 11;
  const [fill, shade] = big ? [KERST.red, KERST.redShade] : [colors.ball, colors.ballShade];
  const turn = index % 2 ? -2.6 : 2.6;
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${sway.get() * turn}deg` }] }));
  const c = BAL_WIDTH / 2;
  const top = BAL_MIDDEN - r;
  return (
    <Animated.View style={[styles.ball, { left: x - c }, style]}>
      <Svg width={BAL_WIDTH} height={BAL_HEIGHT}>
        <Path d={`M${c} 0V${top}`} stroke={colors.string} strokeWidth={1.4} />
        <Rect x={c - 3.5} y={top - 4} width={7} height={5} rx={1.5} fill={colors.string} />
        <Circle cx={c} cy={BAL_MIDDEN} r={r} fill={fill} />
        <Path d={`M${c} ${top}a${r} ${r} 0 0 1 0 ${2 * r}a${r * 1.25} ${r * 1.25} 0 0 0 0 ${-2 * r}Z`} fill={shade} />
        <Path
          d={`M${c - r * 0.8} ${BAL_MIDDEN - r * 0.6}Q${c - r * 0.4} ${top - 1} ${c} ${top - 1}T${c + r * 0.8} ${BAL_MIDDEN - r * 0.6}q${-r * 0.3} 3 ${-r * 0.5} 0q${-r * 0.3} 4 ${-r * 0.6} 0q${-r * 0.2} 3 ${-r * 0.5} 0Z`}
          fill={KERST.gloss}
        />
      </Svg>
      {done ? (
        <View style={styles.done}>
          <Check color={HEAD.onSelectedAccent} size={12} strokeWidth={3.5} />
        </View>
      ) : null}
    </Animated.View>
  );
}

/** Het draadje waaraan JIJ en de eindhalte hangen. */
export function Draad({ x, length }: { x: number; length: number }) {
  return <View pointerEvents="none" style={[styles.string, { left: x - 0.7, height: length }]} />;
}

/**
 * De kaart van je volgende examen als een cadeaukaartje, met stiksels en een touwtje. De inhoud
 * komt als `children`; het vlak erachter meet zichzelf.
 */
export function KaartjeGrond() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width: w, height: h } = size;
  const r = 18;
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(event) => setSize({ width: Math.round(event.nativeEvent.layout.width), height: Math.round(event.nativeEvent.layout.height) })}
    >
      {w > 0 ? (
        <Svg width={w + 40} height={h + 4} viewBox={`-40 0 ${w + 40} ${h + 4}`} style={styles.tag}>
          <Path d={vorm(w, h, r)} fill={COLORS.navy} opacity={0.1} transform="translate(0 3)" />
          <Path d={vorm(w, h, r)} fill={KERST.tag} />
          <Path
            d={`M18 5H${w - 20}Q${w - 5} 5 ${w - 5} 20V${h - 20}Q${w - 5} ${h - 5} ${w - 20} ${h - 5}H20L5 ${h - 21}V21Z`}
            fill="none"
            stroke={KERST.thread}
            strokeWidth={1.2}
            strokeDasharray="4 4"
          />
          <Circle cx={16} cy={h / 2} r={6} fill={COLORS.yellow} stroke={KERST.thread} strokeWidth={2.5} />
          <Path d={`M16 ${h / 2}C2 ${h / 2 - 10}-10 ${h / 2 - 10}-26 ${h / 2 - 2}`} stroke={KERST.thread} strokeWidth={2} fill="none" />
        </Svg>
      ) : null}
    </View>
  );
}

function vorm(w: number, h: number, r: number): string {
  return `M18 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H18L0 ${h - 19}V19Z`;
}

const styles = StyleSheet.create({
  // Het vlak zit hier en niet in de kop zelf, anders piept er een randje naast de duinen uit.
  ground: { ...StyleSheet.absoluteFill, overflow: 'hidden', backgroundColor: HEAD.bg },
  layer: { position: 'absolute', top: 0, left: 0 },
  fall: { position: 'absolute', top: 0, left: 0, overflow: 'hidden' },
  dunes: { position: 'absolute', left: 0, bottom: 0 },
  cap: { position: 'absolute', top: -CAP_UP, height: CAP },
  ribbon: { ...StyleSheet.absoluteFill },
  band: { position: 'absolute', top: 0, bottom: 0, right: 10, width: 12 },
  bandLight: { position: 'absolute', top: 0, bottom: 0, left: 2, width: 1.5 },
  bow: { position: 'absolute', right: 16 - STRIK_WIDTH / 2, top: -11 },
  garland: { position: 'absolute', left: -OVER, top: 0, height: SLINGER_HEIGHT },
  halo: { position: 'absolute', width: 24, height: 24, borderRadius: 12 },
  ball: { position: 'absolute', top: TOUW - 2, width: BAL_WIDTH, height: BAL_HEIGHT, transformOrigin: 'top' },
  done: { position: 'absolute', left: 0, right: 0, top: BAL_MIDDEN - 5, alignItems: 'center' },
  string: { position: 'absolute', top: TOUW, width: 1.4, backgroundColor: KERST.string },
  hat: { position: 'absolute' },
  tag: { position: 'absolute', left: -40, top: 0 },
});
