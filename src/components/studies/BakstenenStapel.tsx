import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Polygon } from 'react-native-svg';

import type { AppStudyMemberState } from '../../api/contract';
import { COIN } from '../../blokken/avatars';
import { t } from '../../i18n';
import { COLORS, FONTS, PIXEL } from '../../theme/tokens';
import { MemberAvatar } from './blokArt';

/**
 * Het ene mooie moment van "Wat vroegen ze?" (december 2026): de bakstenen die je kreeg, vallen
 * een voor een uit de lucht en worden een muurtje, de teller telt mee, en op het einde springt je
 * avatar erop. Dezelfde baksteen als overal in Blokken (`COIN`), in hetzelfde schuine beeld als
 * de stad. Met "verminder beweging" aan staat het muurtje er meteen.
 */

/** De tekening van een baksteen is 28 bij 22 pixels; dit is hoeveel ze naar de volgende verspringt. */
const BRICK = { width: 28, height: 22 };
const ALONG = { x: 18, y: 9 };
const COURSE = 8;
const FALL_MS = 300;
const STAGGER_MS = 95;
const START_MS = 250;

/** Hoogstens drie rijen, telkens een steen korter: twaalf wordt vijf, vier en drie. */
export function brickRows(count: number): number[] {
  let base = 1;
  while (3 * base - 3 < count) base += 1;
  const rows: number[] = [];
  let left = count;
  for (let row = base; left > 0 && row > 0; row -= 1) {
    rows.push(Math.min(row, left));
    left -= Math.min(row, left);
  }
  return rows;
}

type Spot = { x: number; y: number };

/** Waar elke steen ligt, in pixels van de tekening, van onder naar boven en van achter naar voren. */
function layout(count: number): { spots: Spot[]; width: number; height: number; top: Spot; base: number } {
  const rows = brickRows(count);
  const base = rows[0] ?? 0;
  const lift = (rows.length - 1) * COURSE;
  const spots = rows.flatMap((length, row) =>
    Array.from({ length }, (_, index) => ({
      x: (index + row / 2) * ALONG.x,
      y: lift + (index + row / 2) * ALONG.y - row * COURSE,
    })),
  );
  const last = rows.length - 1;
  const middle = ((rows[last] ?? 1) - 1) / 2 + last / 2;
  return {
    spots,
    base,
    width: Math.max(0, base - 1) * ALONG.x + BRICK.width,
    height: lift + Math.max(0, base - 1) * ALONG.y + BRICK.height,
    top: { x: middle * ALONG.x + BRICK.width / 2 - 1, y: lift + middle * ALONG.y - last * COURSE + 6 },
  };
}

export function BakstenenStapel({ amount, you, width }: { amount: number; you: AppStudyMemberState | null; width: number }) {
  const still = useReducedMotion();
  const plan = useMemo(() => layout(amount), [amount]);
  const [landed, setLanded] = useState(still ? amount : 0);
  const avatar = 46;
  // Boven het muurtje is er lucht voor je avatar en voor het vallen.
  const scale = Math.min(3, width / plan.width);
  const sky = avatar + 26;

  useEffect(() => {
    if (still) return;
    const timers = Array.from({ length: amount }, (_, index) =>
      setTimeout(
        () => {
          setLanded(index + 1);
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        },
        START_MS + index * STAGGER_MS + FALL_MS,
      ),
    );
    timers.push(
      setTimeout(
        () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
        START_MS + amount * STAGGER_MS + FALL_MS + 350,
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [amount, still]);

  const floor = { x: 0, y: plan.height - BRICK.height };
  const ground = [
    [floor.x - 5, 13 + (plan.height - BRICK.height - (plan.base - 1) * ALONG.y)],
    [floor.x + 9, 6 + (plan.height - BRICK.height - (plan.base - 1) * ALONG.y)],
    [plan.width + 5, plan.height - 9],
    [plan.width - 9, plan.height + 2],
  ]
    .map(([x, y]) => `${(x + 5) * scale},${y * scale}`)
    .join(' ');

  return (
    <View style={styles.root}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t(`Een muurtje van ${amount} bakstenen`, `A small wall of ${amount} bricks`)}
        style={{ width: plan.width * scale, height: plan.height * scale + sky }}
      >
        <Svg
          width={(plan.width + 10) * scale}
          height={(plan.height + 4) * scale}
          style={{ position: 'absolute', left: -5 * scale, top: sky }}
        >
          <Polygon points={ground} fill={COLORS.wash} />
        </Svg>
        {plan.spots.map((spot, index) => (
          <Brick key={index} left={spot.x * scale} top={sky + spot.y * scale} scale={scale} index={index} still={still} />
        ))}
        <Confetti left={plan.top.x * scale} top={sky + plan.top.y * scale} delay={START_MS + amount * STAGGER_MS + FALL_MS + 330} still={still} />
        {you ? (
          <Jumper left={plan.top.x * scale - avatar / 2} top={sky + plan.top.y * scale - avatar} delay={START_MS + amount * STAGGER_MS + FALL_MS} still={still}>
            <MemberAvatar member={you} size={avatar} ring={false} />
          </Jumper>
        ) : null}
      </View>
      <Text
        style={styles.count}
        accessibilityLabel={t(`Je kreeg ${amount} bakstenen`, `You got ${amount} bricks`)}
      >
        {`+${landed}`}
        <Text style={styles.unit}>{` ${t('bakstenen', 'bricks')}`}</Text>
      </Text>
    </View>
  );
}

function Brick({ left, top, scale, index, still }: { left: number; top: number; scale: number; index: number; still: boolean }) {
  const y = useSharedValue(still ? 0 : -260);
  const shown = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    const delay = START_MS + index * STAGGER_MS;
    shown.value = withDelay(delay, withTiming(1, { duration: 90 }));
    y.value = withDelay(
      delay,
      withSequence(
        withTiming(0, { duration: FALL_MS, easing: Easing.in(Easing.quad) }),
        withTiming(-7, { duration: 80, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 90, easing: Easing.in(Easing.quad) }),
      ),
    );
  }, [index, shown, still, y]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateY: y.value }] }));
  return (
    <Animated.View style={[styles.piece, { left, top }, style]}>
      <Image source={COIN} style={{ width: BRICK.width * scale, height: BRICK.height * scale }} />
    </Animated.View>
  );
}

/** Je avatar springt op het muurtje zodra de laatste steen ligt. */
function Jumper({ left, top, delay, still, children }: { left: number; top: number; delay: number; still: boolean; children: React.ReactNode }) {
  const y = useSharedValue(still ? 0 : 70);
  const size = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    size.value = withDelay(delay, withSpring(1, { damping: 13, stiffness: 190 }));
    y.value = withDelay(
      delay,
      withSequence(
        withTiming(-26, { duration: 230, easing: Easing.out(Easing.quad) }),
        withSpring(0, { damping: 11, stiffness: 210 }),
      ),
    );
  }, [delay, size, still, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: size.value }] }));
  return <Animated.View style={[styles.piece, { left, top }, style]}>{children}</Animated.View>;
}

const PAPERS = [PIXEL.yellow, PIXEL.brick, PIXEL.green, PIXEL.blue, PIXEL.orange, PIXEL.gold];
const PAPER_COUNT = 26;

/** Een handvol vierkante snippers, een keer, bij de sprong. Elke keer dezelfde. */
function Confetti({ left, top, delay, still }: { left: number; top: number; delay: number; still: boolean }) {
  if (still) return null;
  return (
    <>
      {Array.from({ length: PAPER_COUNT }, (_, index) => (
        <Snipper key={index} index={index} left={left} top={top} delay={delay} />
      ))}
    </>
  );
}

function Snipper({ index, left, top, delay }: { index: number; left: number; top: number; delay: number }) {
  const at = useSharedValue(0);
  useEffect(() => {
    at.value = withDelay(delay, withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }));
  }, [at, delay]);
  // Een waaier naar boven, om en om wat verder.
  const angle = Math.PI * (1.08 + (index / (PAPER_COUNT - 1)) * 0.84);
  const reach = 85 + ((index * 37) % 75);
  const dx = Math.cos(angle) * reach;
  const dy = Math.sin(angle) * reach * 0.75;
  const size = index % 3 === 0 ? 9 : 7;
  const style = useAnimatedStyle(() => ({
    opacity: at.value === 0 ? 0 : 1 - Math.max(0, (at.value - 0.6) / 0.4),
    transform: [
      { translateX: dx * at.value },
      { translateY: dy * at.value + 60 * at.value * at.value },
      { rotate: `${(index % 2 ? 1 : -1) * 200 * at.value}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[styles.piece, { left, top: top - 20, width: size, height: size, backgroundColor: PAPERS[index % PAPERS.length] }, style]}
    />
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: 14 },
  piece: { position: 'absolute' },
  count: { fontFamily: FONTS.semibold, fontSize: 38, lineHeight: 44, letterSpacing: -1, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  unit: { fontFamily: FONTS.semibold, fontSize: 20, letterSpacing: -0.3, color: COLORS.muted },
});
