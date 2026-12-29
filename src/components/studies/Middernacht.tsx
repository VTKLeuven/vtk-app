import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import type { NewYearMoment } from '../../blokken/middernacht';
import {
  BURST,
  BURST_KINDS,
  DIGIT,
  RISE_SECONDS,
  SLOTS,
  STILL_SHOTS,
  countdownAt,
  countdownFrame,
  flashAt,
  shotAt,
  yearFrame,
  type BurstKind,
} from '../../blokken/vuurwerk';
import { PIXEL } from '../../theme/tokens';

/**
 * Het vuurwerk van oudejaarsnacht, in de lucht boven elk eiland (`BlokEiland.tsx`) en boven de werf
 * (`BlokBezig.tsx`): de laatste tien seconden tellen af, op middernacht gaan er drie pijlen samen open,
 * en dan staat het nieuwe jaar er in vonken. Een halfuur lang, in golven, met een slotstuk.
 *
 * Wat er wanneer hangt, zegt `src/blokken/vuurwerk.ts`. Een knal is een blad met beelden dat achter een
 * venster schuift (`scripts/blokken/middernacht.py`), dus de hele show zijn een dertigtal views, op een
 * eiland van twintig gebouwen even goed als op een van vierhonderd. Alles beweegt op de UI-thread en
 * staat stil zodra je het scherm verlaat. Wie minder beweging vraagt, krijgt een stil beeld zonder
 * aftellen.
 */

const SHEETS: Record<BurstKind, number> = {
  goud: require('../../../assets/blokken/middernacht-goud.png'),
  blauw: require('../../../assets/blokken/middernacht-blauw.png'),
  rood: require('../../../assets/blokken/middernacht-rood.png'),
  wilg: require('../../../assets/blokken/middernacht-wilg.png'),
  ring: require('../../../assets/blokken/middernacht-ring.png'),
  groen: require('../../../assets/blokken/middernacht-groen.png'),
};
const DIGITS: number = require('../../../assets/blokken/middernacht-cijfers.png');
const ROWS = Math.ceil(BURST.frames / BURST.columns);

/** De seconden sinds middernacht, op de UI-thread; loopt enkel zolang het scherm open staat. */
export function useShowClock(moment: NewYearMoment, running: boolean): SharedValue<number> {
  const { at, offset } = moment;
  const seconds = useSharedValue((Date.now() + offset - at) / 1000);
  const { setActive } = useFrameCallback(() => {
    seconds.value = (Date.now() + offset - at) / 1000;
  }, false);
  useFocusEffect(
    useCallback(() => {
      seconds.set((Date.now() + offset - at) / 1000);
      setActive(running);
      return () => setActive(false);
    }, [running, setActive, seconds, offset, at]),
  );
  return seconds;
}

/** De plaats die boven de stad openschuift, een minuut voor middernacht, en na het vuurwerk weer dicht. */
export function VuurwerkRuimte({ height }: { height: number }) {
  const room = useSharedValue(height);
  useEffect(() => {
    room.set(withTiming(height, { duration: 1500, easing: Easing.inOut(Easing.cubic) }));
  }, [height, room]);
  const style = useAnimatedStyle(() => ({ height: room.value }));
  return <Animated.View style={style} />;
}

export const Vuurwerk = memo(function Vuurwerk({
  moment,
  clock,
  width,
  sky,
  floor,
  pixel,
  text = true,
  textAt = sky * TEXT_AT,
  zIndex,
}: {
  moment: NewYearMoment;
  /** Van `useShowClock`. */
  clock: SharedValue<number>;
  width: number;
  /** Zo hoog is de lucht waarin de knallen opengaan; hun vonken vallen er wel uit. */
  sky: number;
  /** Waar de pijlen vertrekken. */
  floor: number;
  /** Punten per pixel van de tekening. */
  pixel: number;
  /** Het aftellen en het jaar. */
  text?: boolean;
  /** Waar het midden van de cijfers staat, in punten van boven. */
  textAt?: number;
  zIndex?: number;
}) {
  const still = useReducedMotion();
  // De laatste minuut hangt er nog niets: een stil beeld telt niet af.
  if (still && moment.phase !== 'show') return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.root, { width, height: floor, zIndex }]}
    >
      {still
        ? STILL_SHOTS.map((shot) => <StillShot key={`${shot.kind}:${shot.x}`} shot={shot} width={width} sky={sky} pixel={pixel} />)
        : SLOTS.map((slot, index) => (
            <Shot key={`${slot.kind}:${slot.from}`} index={index} clock={clock} width={width} sky={sky} floor={floor} pixel={pixel} />
          ))}
      {text ? <Year year={moment.year} clock={clock} width={width} textAt={textAt} pixel={pixel} still={still} /> : null}
      {text && !still ? <Countdown clock={clock} width={width} textAt={textAt} pixel={pixel} /> : null}
    </View>
  );
});

type Place = { clock: SharedValue<number>; width: number; sky: number; pixel: number };

/** Het midden van een knal, in punten: met plaats voor zijn halve breedte links, rechts en boven. */
function centre(x: number, y: number, size: number, width: number, sky: number, pixel: number) {
  'worklet';
  const reach = Math.min(BURST.middle * size * pixel, width * 0.3);
  const side = Math.min(reach * 0.8, width * 0.24);
  const top = Math.min(reach, sky * 0.6);
  return { cx: side + x * (width - 2 * side), cy: top + y * Math.max(0, sky - top) };
}

/** Eén plaats in de show: de pijl die stijgt, en de knal. */
function Shot({ index, clock, width, sky, floor, pixel }: Place & { index: number; floor: number }) {
  const w = BURST.w * pixel;
  const h = BURST.h * pixel;
  const rocket = useAnimatedStyle(() => {
    const shot = shotAt(index, clock.value);
    if (!shot.on || shot.age >= 0) return { opacity: 0 };
    const { cx, cy } = centre(shot.x, shot.y, shot.size, width, sky, pixel);
    const left = -shot.age / RISE_SECONDS;
    // Snel weg en traag aan de top, met een kleine slingering.
    const x = cx + shot.from * width * left + Math.sin(shot.age * 19) * pixel * left;
    const y = cy + (floor - cy) * left * left;
    return {
      opacity: Math.min(1, (1 - left) * 8),
      transform: [{ translateX: Math.round(x / pixel) * pixel }, { translateY: Math.round(y / pixel) * pixel }],
    };
  });
  const place = useAnimatedStyle(() => {
    const shot = shotAt(index, clock.value);
    if (!shot.on || shot.age < 0) return { opacity: 0 };
    const { cx, cy } = centre(shot.x, shot.y, shot.size, width, sky, pixel);
    return {
      opacity: 1,
      transform: [
        { translateX: cx - w / 2 },
        { translateY: cy - BURST.middle * pixel - (h / 2 - BURST.middle * pixel) * (1 - shot.size) },
        { scale: shot.size },
      ],
    };
  });
  const film = useAnimatedStyle(() => {
    const { age } = shotAt(index, clock.value);
    const frame = Math.min(BURST.frames - 1, Math.max(0, Math.floor(age * BURST.fps)));
    return { transform: [{ translateX: -(frame % BURST.columns) * w }, { translateY: -Math.floor(frame / BURST.columns) * h }] };
  });
  return (
    <>
      <Animated.View style={[styles.anchor, rocket]}>
        {TAIL.map(({ color, opacity, long }, at) => (
          <View key={at} style={[styles.anchor, { top: TAIL_AT[at] * pixel, width: pixel, height: long * pixel, backgroundColor: color, opacity }]} />
        ))}
      </Animated.View>
      <Animated.View style={[styles.window, { width: w, height: h }, place]}>
        <Animated.View style={[styles.anchor, { width: w * BURST.columns, height: h * ROWS }, film]}>
          <Image source={SHEETS[BURST_KINDS[SLOTS[index].kind]]} contentFit="fill" style={styles.fill} />
        </Animated.View>
      </Animated.View>
    </>
  );
}

/** De pijl: een witte kop met een staart die uitdooft, elk zoveel pixels lang. */
const TAIL = [
  { color: PIXEL.white, opacity: 1, long: 2 },
  { color: PIXEL.yellow, opacity: 1, long: 3 },
  { color: PIXEL.gold, opacity: 0.8, long: 4 },
  { color: PIXEL.orange, opacity: 0.55, long: 5 },
  { color: PIXEL.brick2, opacity: 0.35, long: 6 },
];
const TAIL_AT = TAIL.map((_, at) => TAIL.slice(0, at).reduce((total, part) => total + part.long, 0));

function StillShot({ shot, width, sky, pixel }: Omit<Place, 'clock'> & { shot: (typeof STILL_SHOTS)[number] }) {
  const w = BURST.w * pixel * shot.size;
  const h = BURST.h * pixel * shot.size;
  const { cx, cy } = centre(shot.x, shot.y, shot.size, width, sky, pixel);
  return (
    <View style={[styles.window, { left: cx - w / 2, top: cy - BURST.middle * pixel * shot.size, width: w, height: h }]}>
      <Image
        source={SHEETS[BURST_KINDS[shot.kind]]}
        contentFit="fill"
        style={[
          styles.anchor,
          {
            width: w * BURST.columns,
            height: h * ROWS,
            left: -(shot.frame % BURST.columns) * w,
            top: -Math.floor(shot.frame / BURST.columns) * h,
          },
        ]}
      />
    </View>
  );
}

/** Zo hoog staan de cijfers in de lucht, als deel ervan. */
const TEXT_AT = 0.38;
type Text = { clock: SharedValue<number>; width: number; textAt: number; pixel: number };

function Year({ year, clock, width, textAt, pixel, still }: Text & { year: number; still: boolean }) {
  const size = pixel * 1.5;
  const digits = String(year).split('');
  const total = (DIGIT.step * (digits.length - 1) + DIGIT.w) * size;
  return (
    <View style={[styles.anchor, { left: Math.round((width - total) / 2), top: textAt - (DIGIT.h * size) / 2 }]}>
      {digits.map((digit, at) => (
        <YearDigit key={at} digit={Number(digit)} at={at} clock={clock} size={size} still={still} />
      ))}
    </View>
  );
}

function YearDigit({ digit, at, clock, size, still }: { digit: number; at: number; clock: SharedValue<number>; size: number; still: boolean }) {
  // Van links naar rechts, telkens een fractie later.
  const frame = useAnimatedStyle(() => {
    const now = still ? DIGIT.hold : yearFrame(clock.value - at * 0.12);
    return { opacity: now < 0 ? 0 : 1, transform: [{ translateX: -Math.max(0, now) * DIGIT.w * size }] };
  });
  return (
    <View style={[styles.window, { left: at * DIGIT.step * size, width: DIGIT.w * size, height: DIGIT.h * size }]}>
      <Animated.View style={[styles.anchor, { top: -digit * DIGIT.h * size, width: DIGIT.w * DIGIT.frames * size, height: DIGIT.h * 10 * size }, frame]}>
        <Image source={DIGITS} contentFit="fill" style={styles.fill} />
      </Animated.View>
    </View>
  );
}

function Countdown({ clock, width, textAt, pixel }: Text) {
  const size = pixel * 2;
  return (
    <View style={[styles.anchor, { left: Math.round((width - DIGIT.w * size) / 2), top: textAt - (DIGIT.h * size) / 2 }]}>
      <CountDigit tens clock={clock} size={size} />
      <CountDigit clock={clock} size={size} />
    </View>
  );
}

function CountDigit({ tens = false, clock, size }: { tens?: boolean; clock: SharedValue<number>; size: number }) {
  const place = useAnimatedStyle(() => {
    const count = countdownAt(clock.value);
    // Enkel bij 10 staan er twee cijfers, en dan schuiven ze elk een halve plaats opzij.
    const shift = count >= 10 ? (tens ? -0.5 : 0.5) : 0;
    return { opacity: count === 0 || (tens && count < 10) ? 0 : 1, transform: [{ translateX: shift * DIGIT.step * size }] };
  });
  const film = useAnimatedStyle(() => {
    const count = countdownAt(clock.value);
    return {
      transform: [
        { translateX: -countdownFrame(clock.value) * DIGIT.w * size },
        { translateY: -(tens ? Math.floor(count / 10) : count % 10) * DIGIT.h * size },
      ],
    };
  });
  return (
    <Animated.View style={[styles.window, { width: DIGIT.w * size, height: DIGIT.h * size }, place]}>
      <Animated.View style={[styles.anchor, { width: DIGIT.w * DIGIT.frames * size, height: DIGIT.h * 10 * size }, film]}>
        <Image source={DIGITS} contentFit="fill" style={styles.fill} />
      </Animated.View>
    </Animated.View>
  );
}

/** Het licht van een verse knal op wat eronder staat: `children` is hetzelfde beeld bij dag. */
export function Weerschijn({
  clock,
  zIndex,
  strength,
  children,
}: {
  clock: SharedValue<number>;
  zIndex: number;
  /** Hoeveel er hoogstens doorschijnt, van 0 tot 1. */
  strength: number;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => ({ opacity: flashAt(clock.value) * strength }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { zIndex }, style]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, top: 0 },
  anchor: { position: 'absolute', left: 0, top: 0 },
  window: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  fill: { flex: 1 },
});
