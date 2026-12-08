import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../../i18n';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';

/**
 * Je eiland over het hele scherm (december 2026): knijpen om in te zoomen, slepen om
 * rond te kijken, en tikken op een gebouw (`onPlot` van `Island`).
 *
 * Het eiland wordt `RENDER` keer zo breed getekend als het scherm en verkleind getoond,
 * zodat de pixels bij het inzoomen scherp blijven en niet uitvloeien.
 */
const RENDER = 2.5;
/** Op ware grootte past het eiland in de breedte; zover kan je inzoomen. */
const MAX_ZOOM = 5;
const SPRING = { damping: 22, stiffness: 220 };

export function EilandViewer({
  title,
  night,
  island,
  footer,
  onClose,
}: {
  title: string;
  night: boolean;
  /** Het eiland op de gegeven breedte. */
  island: (width: number) => React.ReactNode;
  /** Wat onderaan over het eiland ligt, zoals het gebouw dat je aantikte. */
  footer?: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* Een modal is een eigen venster: zonder een eigen root komen de gebaren er niet aan (`PhotoViewer.tsx`). */}
      <GestureHandlerRootView style={[styles.root, night && styles.rootNight]}>
        <Stage island={island} />
        <Chrome title={title} night={night} footer={footer} onClose={onClose} />
      </GestureHandlerRootView>
    </Modal>
  );
}

function Stage({ island }: { island: (width: number) => React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const fit = 1 / RENDER;
  const big = width * RENDER;
  const [content, setContent] = useState(0);

  const scale = useSharedValue(fit);
  const savedScale = useSharedValue(fit);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const focusX = useSharedValue(0);
  const focusY = useSharedValue(0);

  /** Hoever het eiland bij deze schaal mag schuiven: tot zijn rand, met wat lucht. */
  const limit = (s: number, size: number, screen: number) => {
    'worklet';
    return Math.max(0, (size * s - screen) / 2) + screen * 0.15;
  };
  const clamp = (value: number, max: number) => {
    'worklet';
    return Math.min(max, Math.max(-max, value));
  };
  const settle = () => {
    'worklet';
    const s = Math.min(fit * MAX_ZOOM, Math.max(fit, scale.value));
    const nx = clamp(x.value, limit(s, big, width));
    const ny = clamp(y.value, limit(s, content, height));
    scale.value = withSpring(s, SPRING);
    x.value = withSpring(nx, SPRING);
    y.value = withSpring(ny, SPRING);
    savedScale.value = s;
    savedX.value = nx;
    savedY.value = ny;
  };

  const pinch = Gesture.Pinch()
    .onStart((event) => {
      focusX.value = event.focalX - width / 2;
      focusY.value = event.focalY - height / 2;
    })
    .onUpdate((event) => {
      const next = Math.min(fit * MAX_ZOOM * 1.3, Math.max(fit * 0.7, savedScale.value * event.scale));
      const ratio = next / savedScale.value;
      // Het punt tussen je vingers blijft waar het was.
      scale.value = next;
      x.value = focusX.value - (focusX.value - savedX.value) * ratio;
      y.value = focusY.value - (focusY.value - savedY.value) * ratio;
    })
    .onEnd(() => {
      savedX.value = x.value;
      savedY.value = y.value;
      settle();
    });
  const pan = Gesture.Pan()
    .averageTouches(true)
    .onUpdate((event) => {
      x.value = savedX.value + event.translationX;
      y.value = savedY.value + event.translationY;
    })
    .onEnd(() => {
      savedX.value = x.value;
      savedY.value = y.value;
      settle();
    });

  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan)}>
      <View style={styles.stage} collapsable={false}>
        <Animated.View
          style={[styles.content, { width: big, left: (width - big) / 2, top: (height - content) / 2 }, moved]}
          onLayout={(event) => setContent(event.nativeEvent.layout.height)}
        >
          {island(big)}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

function Chrome({ title, night, footer, onClose }: { title: string; night: boolean; footer?: React.ReactNode; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <>
      <View style={[styles.bar, { top: insets.top + SPACING.sm }]} pointerEvents="box-none">
        <View style={styles.titles} pointerEvents="none">
          <Text style={[styles.title, night && styles.light]}>{title}</Text>
          <Text style={[styles.hint, night && styles.light]}>{t('Knijp om te zoomen, tik op een gebouw.', 'Pinch to zoom, tap a building.')}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Sluiten', 'Close')} onPress={onClose} hitSlop={10} style={styles.close}>
          <X color={COLORS.strong} size={22} />
        </Pressable>
      </View>
      {footer ? <View style={[styles.footer, { bottom: insets.bottom + SPACING.lg }]}>{footer}</View> : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PIXEL.tiles.sky },
  rootNight: { backgroundColor: COLORS.band },
  stage: { flex: 1, overflow: 'hidden' },
  content: { position: 'absolute', alignItems: 'center' },
  bar: { position: 'absolute', left: SPACING.lg, right: SPACING.lg, flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md },
  titles: { flex: 1, gap: 2 },
  // Op de pastel lucht altijd donker, ook in het donkere thema.
  title: { fontFamily: FONTS.bold, fontSize: 24, letterSpacing: -0.6, color: COLORS.onYellow },
  hint: { ...TYPE.small, color: COLORS.onYellow },
  light: { color: COLORS.onDark },
  close: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  footer: { position: 'absolute', left: SPACING.lg, right: SPACING.lg },
});
