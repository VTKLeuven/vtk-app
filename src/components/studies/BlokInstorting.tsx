import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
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

import { PIXEL } from '../../theme/tokens';

/**
 * De werf stort in (december 2026): wie een timer stopt voor het gebouw af is, ziet de
 * werf schudden en de bovenste stukken naar beneden vallen, met wat stof en een hoopje
 * puin. Het is enkel een beeld: je tijd en je bakstenen blijven wat de server zegt. Daarna
 * wordt de werf de ruïne die op je eiland komt (`after`, `ruinSprite`), want afmaken kan
 * niet meer.
 *
 * Vast bepaald, zodat het elke keer hetzelfde valt; met "verminder beweging" aan ligt
 * het puin er meteen.
 */

/** De kleuren van de blokjes: baksteen, steen, leien en hout, zoals de gebouwen in `vox.py`. */
const RUBBLE = [PIXEL.brick, PIXEL.brick2, PIXEL.stone, PIXEL.cream, PIXEL.slate, PIXEL.wood, PIXEL.orange];
const PIECES = 16;
const DUST = 7;

/** Elke keer hetzelfde getal tussen 0 en 1. */
const chance = (seed: number) => {
  const value = Math.sin(seed * 78.233 + 1.7) * 43758.5453;
  return value - Math.floor(value);
};

type Piece = { left: number; top: number; size: number; color: string; fall: number; drift: number; turn: number; delay: number };

function piecesFor(width: number, height: number, progress: number): Piece[] {
  // Wat er staat, begint onderaan; de stukken komen van de bovenkant van wat er staat.
  const roof = height * (1 - Math.max(0.25, Math.min(1, progress)) * 0.85);
  return Array.from({ length: PIECES }, (_, index) => {
    const size = Math.round(width * (0.035 + chance(index * 3) * 0.04));
    const top = roof + chance(index * 5 + 1) * height * 0.18;
    return {
      left: width * (0.28 + chance(index * 7 + 2) * 0.44),
      top,
      size,
      color: RUBBLE[index % RUBBLE.length],
      fall: height - top - size * (1 + chance(index * 11 + 3) * 1.2),
      drift: (chance(index * 13 + 4) - 0.5) * width * 0.5,
      turn: (chance(index * 17 + 5) - 0.5) * 540,
      delay: 220 + index * 55 + chance(index * 19 + 6) * 160,
    };
  });
}

/** Wanneer de stukken liggen en de werf in de ruïne overgaat, in milliseconden. */
const SETTLED = 1900;

/**
 * `children` is de werf (`BuildingImage` met de kraan), even breed als `width`. `after`, de
 * ruïne, komt in haar plaats zodra de stukken liggen; onderaan, zoals elk gebouw op zijn perceel.
 */
export function Instorting({
  width,
  progress,
  children,
  after,
}: {
  width: number;
  progress: number;
  children: React.ReactNode;
  after?: React.ReactNode;
}) {
  const still = useReducedMotion();
  const shake = useSharedValue(0);
  const ruined = Boolean(after);
  const swap = useSharedValue(still && ruined ? 1 : 0);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (still) return;
    shake.value = withSequence(...[5, -5, 4, -4, 3, -2, 0].map((x) => withTiming(x, { duration: 55 })));
    if (ruined) swap.value = withDelay(SETTLED, withTiming(1, { duration: 600, easing: Easing.inOut(Easing.quad) }));
    const bump = setTimeout(() => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}), 650);
    return () => clearTimeout(bump);
  }, [still, shake, swap, ruined]);

  const shaking = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }], opacity: 1 - swap.value }));
  const settling = useAnimatedStyle(() => ({ opacity: 1 - swap.value }));
  const ruin = useAnimatedStyle(() => ({ opacity: swap.value }));

  return (
    <View style={{ width }}>
      <Animated.View style={shaking} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
        {children}
      </Animated.View>
      {after ? (
        <Animated.View style={[styles.after, ruin]} pointerEvents="none">
          {after}
        </Animated.View>
      ) : null}
      {height > 0 ? (
        <Animated.View style={[StyleSheet.absoluteFill, settling]} pointerEvents="none">
          {Array.from({ length: DUST }, (_, index) => (
            <Dust key={`stof-${index}`} index={index} width={width} height={height} still={still} />
          ))}
          {piecesFor(width, height, progress).map((piece, index) => (
            <Falling key={index} piece={piece} still={still} />
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Eén stuk: valt met versnelling, draait, stuitert een keer en blijft liggen. */
function Falling({ piece, still }: { piece: Piece; still: boolean }) {
  const drop = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    drop.value = withDelay(
      piece.delay,
      withSequence(
        withTiming(1, { duration: 520 + piece.fall * 1.2, easing: Easing.in(Easing.quad) }),
        withTiming(0.94, { duration: 110, easing: Easing.out(Easing.quad) }),
        withSpring(1, { damping: 14, stiffness: 220 }),
      ),
    );
  }, [still, drop, piece]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: piece.drift * Math.min(1, drop.value) },
      { translateY: piece.fall * drop.value },
      { rotate: `${piece.turn * Math.min(1, drop.value)}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[
        styles.piece,
        { left: piece.left, top: piece.top, width: piece.size, height: piece.size, backgroundColor: piece.color },
        style,
      ]}
    />
  );
}

/** Stof aan de voet: een paar lichte blokjes die opwaaien en verdwijnen. */
function Dust({ index, width, height, still }: { index: number; width: number; height: number; still: boolean }) {
  const puff = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    puff.value = withDelay(700 + index * 70, withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }));
  }, [still, puff, index]);
  const size = width * (0.05 + chance(index * 23) * 0.04);
  const side = (chance(index * 29 + 1) - 0.5) * width * 0.7;
  const style = useAnimatedStyle(() => ({
    opacity: puff.value === 0 ? 0 : 0.55 * (1 - puff.value),
    transform: [{ translateX: side * puff.value }, { translateY: -height * 0.12 * puff.value }, { scale: 0.6 + puff.value }],
  }));
  return <Animated.View style={[styles.dust, { left: width / 2 - size / 2, top: height - size * 1.4, width: size, height: size }, style]} />;
}

const styles = StyleSheet.create({
  piece: { position: 'absolute', borderRadius: 1 },
  dust: { position: 'absolute', backgroundColor: PIXEL.white2, borderRadius: 2 },
  after: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
