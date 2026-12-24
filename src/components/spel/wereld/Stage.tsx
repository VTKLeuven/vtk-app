import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useScreenSize } from '../../../layout';
import { FONTS, PLAY, type GameWorld } from '../../../theme/tokens';
import { useHideTabBar } from './immersive';

/** Zo breed wordt een spel hoogstens, op een tablet of in de browser. */
const COLUMN = 560;

/**
 * Het toneel van een spel: het hele scherm in de kleur van zijn wereld, de speelbalk bovenaan,
 * het voorwerp in het midden en de knoppen onderaan, waar je duim zit. Het voorwerp krijgt de
 * hoogte die overblijft en schaalt mee, zodat alles ook op een iPhone SE op één scherm past;
 * de knoppen blijven altijd even groot en altijd bereikbaar.
 */
export function Stage({
  world,
  hud,
  backdrop,
  children,
  panel,
  flash = null,
  bleed = false,
}: {
  world: GameWorld;
  hud: ReactNode;
  /** Een tekening achter alles, over het hele scherm (de bakstenen, de printplaat). */
  backdrop?: ReactNode;
  children: ReactNode;
  panel?: ReactNode;
  flash?: 'good' | 'bad' | null;
  /** Het voorwerp loopt door tot de onderkant van het scherm. */
  bleed?: boolean;
}) {
  const insets = useSafeAreaInsets();
  useHideTabBar();
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(world.bar);
    }, [world.bar]),
  );
  return (
    <View style={[styles.root, { backgroundColor: world.bg }]}>
      {backdrop ? (
        <View pointerEvents="none" style={styles.backdrop}>
          {backdrop}
        </View>
      ) : null}
      <View style={[styles.hud, { paddingTop: insets.top + 8 }]}>{hud}</View>
      <View style={styles.scene}>{children}</View>
      {panel ? (
        <View
          style={[
            { backgroundColor: world.floor === world.bg ? undefined : world.floor, paddingBottom: Math.max(insets.bottom, 10) + 6 },
            world.ledge ? { borderTopWidth: 8, borderTopColor: world.ledge } : null,
          ]}
        >
          <View style={styles.panel}>{panel}</View>
        </View>
      ) : bleed ? null : (
        <View style={{ height: Math.max(insets.bottom, 10) + 6 }} />
      )}
      {flash ? <View pointerEvents="none" style={[styles.flash, { borderColor: flash === 'good' ? PLAY.good : PLAY.bad }]} /> : null}
    </View>
  );
}

/** Geeft wat erin staat de maat van de plaats die er is, in punten. */
export function Measure({ style, children }: { style?: StyleProp<ViewStyle>; children: (w: number, h: number) => ReactNode }) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setSize((current) => (current && Math.abs(current.w - w) < 0.5 && Math.abs(current.h - h) < 0.5 ? current : { w, h }));
  };
  return (
    <View style={[styles.measure, style]} onLayout={onLayout}>
      {size && size.w > 0 && size.h > 0 ? children(size.w, size.h) : null}
    </View>
  );
}

/** De vraag boven de knoppen; wat tussen haken staat (g = 10 N/kg), blijft op een regel. */
export function Prompt({ world, children }: { world: GameWorld; children: string }) {
  const { height } = useScreenSize();
  return <Text style={[styles.prompt, height < 720 && styles.promptSmall, { color: world.ink }]}>{children.replace(/\([^)]*\)/, (part) => part.replaceAll(' ', '\u00a0'))}</Text>;
}

/** Hoe hoog een toets is: groot waar er plaats is, kleiner op een klein scherm. */
export function useKeyHeight(big = 90, small = 70): number {
  const { height } = useScreenSize();
  if (height >= 800) return big;
  if (height <= 660) return small;
  return Math.round(small + ((height - 660) / 140) * (big - small));
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  backdrop: { ...StyleSheet.absoluteFill },
  hud: { width: '100%', maxWidth: COLUMN, alignSelf: 'center', paddingHorizontal: 14 },
  scene: { flex: 1, minHeight: 0, width: '100%', maxWidth: 640, alignSelf: 'center' },
  measure: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center' },
  panel: { width: '100%', maxWidth: COLUMN, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  prompt: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  promptSmall: { fontSize: 18, lineHeight: 23 },
  flash: { ...StyleSheet.absoluteFill, borderWidth: 7 },
});
