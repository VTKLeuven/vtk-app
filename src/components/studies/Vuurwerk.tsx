import { Image } from 'expo-image';
import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, type DerivedValue, type SharedValue } from 'react-native-reanimated';

import { secondsLeft, type NewYear } from '../../blokken/nieuwjaar';
import { PIXEL } from '../../theme/tokens';

/**
 * Het vuurwerk boven een eiland op oudejaarsnacht en nieuwjaarsdag (december 2026,
 * `src/blokken/nieuwjaar.ts`). Elke ontploffing is een vel met beelden uit
 * `scripts/blokken/vuurwerk.py`: per pijl schuift er één afbeelding achter een raampje, op de klok
 * van het eiland, dus ook een oudere telefoon houdt het vol. Het jaartal staat er cijfer per cijfer.
 *
 * Wie minder beweging vraagt, ziet het vuurwerk stil in de lucht hangen.
 */

/** De indeling van de vellen, dezelfde als in `vuurwerk.py`. */
const FRAMES = 24;
const COLS = 6;
const ROWS = FRAMES / COLS;
const EASE = 1.5;
const CELL = { w: 80, h: 100, x: 40, y: 40 };
const DIGIT = { w: 28, h: 44, x: 14, y: 19 };

const SHEETS = {
  rood: { image: require('../../../assets/blokken/vuurwerk-rood.png'), life: 2.2 },
  blauw: { image: require('../../../assets/blokken/vuurwerk-blauw.png'), life: 2.2 },
  groen: { image: require('../../../assets/blokken/vuurwerk-groen.png'), life: 2.2 },
  paars: { image: require('../../../assets/blokken/vuurwerk-paars.png'), life: 2.2 },
  goud: { image: require('../../../assets/blokken/vuurwerk-goud.png'), life: 3.2 },
  hart: { image: require('../../../assets/blokken/vuurwerk-hart.png'), life: 2.4 },
} as const;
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
const DIGIT_LIFE = 4.6;
/** Op dit beeld staat een cijfer er helemaal, en een ontploffing op haar mooist. */
const DIGIT_FULL = 9;
const BURST_FULL = 10;

/** Zo lang stijgt een pijl voor hij openbarst, in seconden. */
const RISE = 0.9;
/** Boven alles, zoals de kerstman. */
const SKY = 100000;
/** Zoveel lucht komt er boven de stad, als deel van haar breedte. */
export const FIREWORK_SKY = 0.72;
/** Hoe breed een beeld is tegenover het eiland. */
const BURST_WIDTH = 0.44;
const DIGIT_WIDTH = 0.21;

type Kind = keyof typeof SHEETS;
/** Wanneer hij openbarst, waar (als deel van de breedte en van de lucht), welke, en hoe groot. */
type Shot = [at: number, x: number, y: number, kind: Kind, size?: number];

/** Elke voorstelling loopt rond: de laatste vonk is gedoofd voor ze opnieuw begint. */
const SHOWS: Record<'avond' | 'middernacht' | 'nieuwjaar', { loop: number; year: number | null; shots: Shot[] }> = {
  // Af en toe een pijl.
  avond: {
    loop: 17,
    year: null,
    shots: [
      [1.4, 0.3, 0.42, 'rood'],
      [6.8, 0.7, 0.34, 'goud'],
      [12.6, 0.48, 0.5, 'blauw'],
    ],
  },
  middernacht: {
    loop: 16,
    year: 1,
    shots: [
      [2.1, 0.22, 0.82, 'rood'],
      [2.7, 0.78, 0.8, 'groen'],
      [3.9, 0.5, 0.84, 'blauw'],
      [5.9, 0.26, 0.36, 'goud', 1.15],
      [6.6, 0.74, 0.42, 'paars'],
      [7.8, 0.48, 0.3, 'rood', 1.2],
      [8.9, 0.2, 0.66, 'groen'],
      [9.4, 0.8, 0.62, 'goud'],
      [10.6, 0.5, 0.48, 'hart', 1.1],
      [11.6, 0.24, 0.34, 'blauw'],
      [12.1, 0.76, 0.36, 'rood'],
      [12.7, 0.5, 0.62, 'paars', 1.2],
    ],
  },
  nieuwjaar: {
    loop: 18,
    year: 1,
    shots: [
      [2.6, 0.24, 0.82, 'rood'],
      [3.6, 0.76, 0.82, 'blauw'],
      [7.2, 0.3, 0.4, 'goud', 1.1],
      [9.4, 0.72, 0.46, 'groen'],
      [11.6, 0.44, 0.36, 'paars', 1.15],
      [13.8, 0.68, 0.6, 'rood'],
    ],
  },
};

type Area = { width: number; sky: number; ground: number };

export const Vuurwerk = memo(function Vuurwerk({
  newYear,
  clock,
  still,
  width,
  height,
}: {
  newYear: NewYear;
  /** De klok van het eiland, in seconden. */
  clock: SharedValue<number>;
  still: boolean;
  width: number;
  /** De hoogte van de lucht en de stad samen, in punten. */
  height: number;
}) {
  const { phase, year } = newYear;
  const area = useMemo<Area>(() => ({ width, sky: width * FIREWORK_SKY, ground: height * 0.8 }), [width, height]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.sky]}>
      {phase === 'aftellen' ? (
        <Countdown area={area} />
      ) : (
        // Een andere voorstelling begint bij haar begin: om middernacht staat het jaartal er meteen.
        <Show key={phase} show={SHOWS[phase]} year={year} clock={clock} still={still} area={area} />
      )}
    </View>
  );
});

function Show({ show, year, clock, still, area }: { show: (typeof SHOWS)['avond']; year: number; clock: SharedValue<number>; still: boolean; area: Area }) {
  const begin = useSharedValue(-1);
  const { loop } = show;
  const now = useDerivedValue(() => (begin.value < 0 ? 0 : (clock.value - begin.value) % loop));
  useEffect(() => {
    begin.value = clock.value;
  }, [begin, clock]);
  const digits = show.year === null ? [] : [...String(year)].map(Number);
  return (
    <>
      {show.shots.slice(0, still ? 3 : undefined).map(([at, x, y, kind, size = 1], index) => (
        <Burst
          key={index}
          image={SHEETS[kind].image}
          life={SHEETS[kind].life}
          cell={CELL}
          full={BURST_FULL}
          at={at}
          x={x * area.width}
          y={y * area.sky}
          width={BURST_WIDTH * size * area.width}
          rocket={area}
          now={now}
          still={still}
        />
      ))}
      {digits.map((digit, index) => (
        <Burst
          key={`jaar-${index}`}
          image={DIGITS[digit]}
          life={DIGIT_LIFE}
          cell={DIGIT}
          full={DIGIT_FULL}
          at={(show.year ?? 0) + index * 0.14}
          x={(0.5 + (index - (digits.length - 1) / 2) * 0.225) * area.width}
          y={0.42 * area.sky}
          width={DIGIT_WIDTH * area.width}
          rocket={area}
          now={now}
          still={still}
        />
      ))}
    </>
  );
}

/** Eén pijl: hij stijgt met een staartje, en barst dan open. */
function Burst({
  image,
  life,
  cell,
  full,
  at,
  x,
  y,
  width,
  rocket,
  now,
  still,
}: {
  image: number;
  life: number;
  cell: typeof CELL;
  full: number;
  at: number;
  x: number;
  y: number;
  width: number;
  rocket: Area;
  now: DerivedValue<number>;
  still: boolean;
}) {
  const pixel = width / cell.w;
  const height = cell.h * pixel;
  const frame = useDerivedValue(() => {
    if (still) return full;
    const age = now.value - at;
    if (age < 0 || age >= life) return -1;
    return Math.min(FRAMES - 1, Math.floor(FRAMES * Math.pow(age / life, 1 / EASE)));
  });
  const shown = useAnimatedStyle(() => ({ opacity: frame.value < 0 ? 0 : 1 }));
  const slide = useAnimatedStyle(() => {
    const at = Math.max(0, frame.value);
    return { transform: [{ translateX: -(at % COLS) * width }, { translateY: -Math.floor(at / COLS) * height }] };
  });
  return (
    <>
      <Animated.View style={[styles.window, { left: x - cell.x * pixel, top: y - cell.y * pixel, width, height }, shown]}>
        <Animated.View style={[{ width: width * COLS, height: height * ROWS }, slide]}>
          <Image source={image} contentFit="fill" style={styles.fill} />
        </Animated.View>
      </Animated.View>
      {still ? null : <Rocket at={at} x={x} y={y} from={rocket} now={now} />}
    </>
  );
}

const TAIL = 5;

function Rocket({ at, x, y, from, now }: { at: number; x: number; y: number; from: Area; now: DerivedValue<number> }) {
  const size = Math.max(1.5, from.width / 180);
  const start = x + (from.width / 2 - x) * 0.4;
  const style = useAnimatedStyle(() => {
    const share = (now.value - (at - RISE)) / RISE;
    if (share < 0 || share >= 1) return { opacity: 0 };
    const up = 1 - (1 - share) * (1 - share);
    return {
      opacity: 1,
      transform: [{ translateX: start + (x - start) * up }, { translateY: from.ground + (y - from.ground) * up }],
    };
  });
  return (
    <Animated.View style={[styles.rocket, style]}>
      {Array.from({ length: TAIL }, (_, index) => (
        <View
          key={index}
          style={[
            styles.spark,
            { left: -size / 2, top: index * size * 2, width: size, height: size, opacity: 1 - index / TAIL },
            index > 0 && styles.tail,
          ]}
        />
      ))}
    </Animated.View>
  );
}

/** De laatste tien seconden van het jaar, in grote cijfers boven de stad. */
function Countdown({ area }: { area: Area }) {
  const [left, setLeft] = useState(secondsLeft);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      setLeft(secondsLeft());
      timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    timer = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    return () => clearTimeout(timer);
  }, []);
  const width = area.width * 0.3;
  const height = (width * DIGIT.h) / DIGIT.w;
  return (
    <View style={[styles.count, { top: 0.42 * area.sky - (height * DIGIT.y) / DIGIT.h, height }]}>
      {[...String(left)].map((digit, index) => (
        <View key={index} style={[styles.digit, { width, height }]}>
          <Image
            source={DIGITS[Number(digit)]}
            contentFit="fill"
            style={{
              width: width * COLS,
              height: height * ROWS,
              transform: [{ translateX: -(DIGIT_FULL % COLS) * width }, { translateY: -Math.floor(DIGIT_FULL / COLS) * height }],
            }}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sky: { zIndex: SKY },
  window: { position: 'absolute', overflow: 'hidden' },
  fill: { flex: 1 },
  rocket: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  spark: { position: 'absolute', backgroundColor: PIXEL.white },
  tail: { backgroundColor: PIXEL.yellow },
  count: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center' },
  digit: { overflow: 'hidden' },
});
