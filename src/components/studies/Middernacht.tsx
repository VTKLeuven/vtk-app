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
  BURST_KINDS,
  BURST_SHEETS,
  DIGIT,
  DIGIT_FULL,
  RISE_SECONDS,
  SLOTS,
  STILL_SHOTS,
  countdownAt,
  burstFrame,
  digitFrame,
  flashAt,
  shotAt,
  yearAge,
  type BurstKind,
} from '../../blokken/vuurwerk';
import { PIXEL } from '../../theme/tokens';

/**
 * Het vuurwerk van oudejaarsnacht, in de lucht boven elk eiland (`BlokEiland.tsx`) en boven de werf
 * (`BlokBezig.tsx`): de laatste tien seconden tellen af, op middernacht gaan er drie pijlen samen open,
 * en dan staat het nieuwe jaar er in vonken. Het aftellen en het jaar zijn de cijfers van de avond (`Vuurwerk.tsx`). Een halfuur lang, in golven, met een slotstuk.
 *
 * Wat er wanneer hangt, zegt `src/blokken/vuurwerk.ts`. Een knal is een blad met beelden dat achter een
 * venster schuift (`scripts/blokken/middernacht.py` en `vuurwerk.py`), dus de hele show zijn een dertigtal views, op een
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
  paars: require('../../../assets/blokken/vuurwerk-paars.png'),
  hart: require('../../../assets/blokken/vuurwerk-hart.png'),
};
const DIGITS: number[] = [
  require('../../../assets/blokken/vuurwerk-0.png'),
  require('../../../assets/blokken/vuurwerk-1.png'),
  require('../../../assets/blokken/vuurwerk-2.png'),
  require('../../../assets/blokken/vuurwerk-3.png'),
  require('../../../assets/blokken/vuurwerk-4.png'),
  require('../../../assets/blokken/vuurwerk-5.png'),
  require('../../../assets/blokken/vuurwerk-6.png'),
  require('../../../assets/blokken/vuurwerk-7.png'),
  require('../../../assets/blokken/vuurwerk-8.png'),
  require('../../../assets/blokken/vuurwerk-9.png'),
];
const DIGIT_ROWS = DIGIT.frames / DIGIT.columns;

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
  const reach = Math.min(BURST_SHEETS[0].middle * size * pixel, width * 0.3);
  const side = Math.min(reach * 0.8, width * 0.24);
  const top = Math.min(reach, sky * 0.6);
  return { cx: side + x * (width - 2 * side), cy: top + y * Math.max(0, sky - top) };
}

/** Eén plaats in de show: de pijl die stijgt, en de knal. */
function Shot({ index, clock, width, sky, floor, pixel }: Place & { index: number; floor: number }) {
  const sheet = BURST_SHEETS[SLOTS[index].kind];
  const dot = pixel * sheet.scale;
  const w = sheet.w * dot;
  const h = sheet.h * dot;
  const rows = sheet.frames / sheet.columns;
  const rocket = useAnimatedStyle(() => {
    const shot = shotAt(index, clock.value);
    if (!shot.on || shot.age >= 0) return { opacity: 0 };
    const { cx, cy } = centre(shot.x, shot.y, shot.size * sheet.scale, width, sky, pixel);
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
    const { cx, cy } = centre(shot.x, shot.y, shot.size * sheet.scale, width, sky, pixel);
    return {
      opacity: 1,
      transform: [
        { translateX: cx - w / 2 },
        { translateY: cy - sheet.middle * dot - (h / 2 - sheet.middle * dot) * (1 - shot.size) },
        { scale: shot.size },
      ],
    };
  });
  const film = useAnimatedStyle(() => {
    const { age } = shotAt(index, clock.value);
    const frame = burstFrame(sheet, age);
    return { transform: [{ translateX: -(frame % sheet.columns) * w }, { translateY: -Math.floor(frame / sheet.columns) * h }] };
  });
  return (
    <>
      <Animated.View style={[styles.anchor, rocket]}>
        {TAIL.map(({ color, opacity, long }, at) => (
          <View key={at} style={[styles.anchor, { top: TAIL_AT[at] * pixel, width: pixel, height: long * pixel, backgroundColor: color, opacity }]} />
        ))}
      </Animated.View>
      <Animated.View style={[styles.window, { width: w, height: h }, place]}>
        <Animated.View style={[styles.anchor, { width: w * sheet.columns, height: h * rows }, film]}>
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
  const sheet = BURST_SHEETS[shot.kind];
  const dot = pixel * sheet.scale * shot.size;
  const w = sheet.w * dot;
  const h = sheet.h * dot;
  const { cx, cy } = centre(shot.x, shot.y, shot.size, width, sky, pixel);
  return (
    <View style={[styles.window, { left: cx - w / 2, top: cy - sheet.middle * dot, width: w, height: h }]}>
      <Image
        source={SHEETS[BURST_KINDS[shot.kind]]}
        contentFit="fill"
        style={[
          styles.anchor,
          {
            width: w * sheet.columns,
            height: (h * sheet.frames) / sheet.columns,
            left: -(shot.frame % sheet.columns) * w,
            top: -Math.floor(shot.frame / sheet.columns) * h,
          },
        ]}
      />
    </View>
  );
}

/** Zo hoog staan de cijfers in de lucht, als deel ervan. */
const TEXT_AT = 0.38;
type Text = { clock: SharedValue<number>; width: number; textAt: number; pixel: number };

/** Zo breed is een beeld van een cijfer: een deel van de lucht, en nooit zo groot dat het er boven uitvalt. */
const digitWidth = (share: number, width: number, pixel: number, textAt: number) =>
  Math.min(width * share, pixel * 170 * share, textAt * 1.3);

/** Een cijfer uit vonken; `top` en `left` zijn waar zijn midden staat. */
function Digit({ digit, width, left, top, style }: { digit: number; width: number; left: number; top: number; style: object }) {
  const height = (width * DIGIT.h) / DIGIT.w;
  const pixel = width / DIGIT.w;
  return (
    <View style={[styles.window, { left: left - DIGIT.x * pixel, top: top - DIGIT.y * pixel, width, height }]}>
      <Animated.View style={[styles.anchor, { width: width * DIGIT.columns, height: height * DIGIT_ROWS }, style]}>
        <Image source={DIGITS[digit]} contentFit="fill" style={styles.fill} />
      </Animated.View>
    </View>
  );
}

/** Het blad van een cijfer op beeld `frame`, en niets bij -1. */
function onFrame(frame: number, width: number) {
  'worklet';
  const at = Math.max(0, frame);
  return {
    opacity: frame < 0 ? 0 : 1,
    transform: [{ translateX: -(at % DIGIT.columns) * width }, { translateY: (-Math.floor(at / DIGIT.columns) * width * DIGIT.h) / DIGIT.w }],
  };
}

function Year({ year, clock, width, textAt, pixel, still }: Text & { year: number; still: boolean }) {
  const size = digitWidth(0.21, width, pixel, textAt);
  const digits = String(year).split('');
  return (
    <>
      {digits.map((digit, at) => (
        <YearDigit
          key={at}
          digit={Number(digit)}
          at={at}
          clock={clock}
          width={size}
          left={width / 2 + (at - (digits.length - 1) / 2) * size * 1.07}
          top={textAt}
          still={still}
        />
      ))}
    </>
  );
}

function YearDigit({ digit, at, clock, width, left, top, still }: { digit: number; at: number; clock: SharedValue<number>; width: number; left: number; top: number; still: boolean }) {
  // Van links naar rechts, telkens een fractie later.
  const style = useAnimatedStyle(() => {
    const age = yearAge(clock.value - at * 0.14);
    return onFrame(still ? DIGIT_FULL : digitFrame(age), width);
  });
  return <Digit digit={digit} width={width} left={left} top={top} style={style} />;
}

/** De laatste tien seconden in grote cijfers. Alle cijfers staan klaar; enkel dat van nu is te zien. */
function Countdown({ clock, width, textAt, pixel }: Text) {
  const size = digitWidth(0.3, width, pixel, textAt);
  return (
    <>
      <CountDigit digit={1} clock={clock} width={size} left={width / 2 - size / 2} top={textAt} tens />
      {DIGITS.map((_, digit) => (
        <CountDigit key={digit} digit={digit} clock={clock} width={size} left={width / 2} top={textAt} />
      ))}
    </>
  );
}

function CountDigit({ digit, clock, width, left, top, tens = false }: { digit: number; clock: SharedValue<number>; width: number; left: number; top: number; tens?: boolean }) {
  const style = useAnimatedStyle(() => {
    const count = countdownAt(clock.value);
    const on = count > 0 && (tens ? count >= 10 : count % 10 === digit);
    return onFrame(on ? DIGIT_FULL : -1, width);
  });
  // Enkel bij 10 staan er twee cijfers: de 1 links, en de 0 schuift een halve plaats naar rechts.
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: !tens && countdownAt(clock.value) >= 10 ? width / 2 : 0 }] }));
  return (
    <Animated.View style={[styles.anchor, place]}>
      <Digit digit={digit} width={width} left={left} top={top} style={style} />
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
