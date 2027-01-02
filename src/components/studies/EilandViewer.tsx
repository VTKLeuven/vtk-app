import { X } from 'lucide-react-native';
import { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { skyColor } from '../../blokken/daylight';
import { useNewYear as useMidnight } from '../../blokken/middernacht';
import { useNewYear } from '../../blokken/nieuwjaar';
import { t } from '../../i18n';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { IslandViewerContext } from './BlokEiland';

/**
 * Je eiland over het hele scherm (december 2026): knijpen om in te zoomen, slepen om
 * rond te kijken, en tikken op een gebouw (`onPlot` van `Island`). Wie hier de zaal van
 * een VTK-dag aantikt, sluit eerst dit scherm (`IslandViewerContext`).
 *
 * Het eiland wordt `RENDER` keer zo breed getekend als het scherm en verkleind getoond,
 * zodat de pixels bij het inzoomen scherp blijven en niet uitvloeien.
 */
const RENDER = 2.5;
/** Op ware grootte past het eiland in de breedte; zover kan je inzoomen. */
const MAX_ZOOM = 5;
/**
 * Op een heel grote stad (Heel Leuven) is een gebouw in het begin maar een paar punten groot: dan kan je
 * verder inzoomen, en wordt ze groter getekend zodat de pixels ook dan scherp blijven.
 */
const HUGE_RENDER = 6;
const HUGE_ZOOM = 9;
const SPRING = { damping: 22, stiffness: 220 };
/** Vanaf hier is de lucht paars genoeg voor lichte tekst. */
const LIGHT_TEXT_FROM = 0.6;

export function EilandViewer({
  title,
  dusk,
  island,
  footer,
  tappable = true,
  huge = false,
  onClose,
}: {
  title: string;
  /** Hoe donker het is, van 0 tot 1 (`useDarkness`): de lucht volgt de zon. */
  dusk: number;
  /** Het eiland op de gegeven breedte. */
  island: (width: number) => React.ReactNode;
  /** Wat onderaan over het eiland ligt, zoals het gebouw dat je aantikte. */
  footer?: React.ReactNode;
  /** Of een tik op een gebouw iets doet; anders zegt de uitleg bovenaan dat niet. */
  tappable?: boolean;
  /** Een stad van honderden gebouwen: verder inzoomen. */
  huge?: boolean;
  onClose: () => void;
}) {
  const render = huge ? HUGE_RENDER : RENDER;
  const viewer = useMemo(() => ({ close: onClose, fit: 1 / render }), [onClose, render]);
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* Een modal is een eigen venster: zonder een eigen root komen de gebaren er niet aan (`PhotoViewer.tsx`). */}
      <GestureHandlerRootView style={[styles.root, { backgroundColor: skyColor(PIXEL.tiles.sky, COLORS.band, dusk, true) }]}>
        <IslandViewerContext.Provider value={viewer}>
          <Stage island={island} render={render} maxZoom={huge ? HUGE_ZOOM : MAX_ZOOM} />
        </IslandViewerContext.Provider>
        <Chrome title={title} night={dusk >= LIGHT_TEXT_FROM} footer={footer} tappable={tappable} onClose={onClose} />
      </GestureHandlerRootView>
    </Modal>
  );
}

function Stage({ island, render, maxZoom }: { island: (width: number) => React.ReactNode; render: number; maxZoom: number }) {
  const { width, height } = useWindowDimensions();
  const fit = 1 / render;
  const big = width * render;
  // Enkel voor hoever je mag schuiven; het eiland zelf staat met flex in het midden, zodat
  // het niet verspringt wanneer de hoogte binnenkomt.
  const content = useSharedValue(height * render);

  const scale = useSharedValue(fit);
  // Op oudejaarsnacht staat er lucht boven de stad: dan is ze op een breed scherm wat kleiner, zodat het
  // aftellen en het vuurwerk in beeld zijn. Zoomde je al in, dan blijft ze staan.
  const midnight = useMidnight().phase !== 'off';
  const fireworks = useNewYear() !== null || midnight;
  const rest = useSharedValue(fit);
  const settleRest = (contentHeight: number) => {
    const next = fireworks ? Math.min(fit, height / contentHeight) : fit;
    if (scale.get() <= rest.get() + 0.001) scale.set(next);
    rest.set(next);
  };
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  // Waar een gebaar begon. Knijpen en slepen schrijven nooit tegelijk: wie de vingers
  // heeft, beslist, en wie overneemt, begint van waar het eiland nu staat.
  const startScale = useSharedValue(fit);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const focusX = useSharedValue(0);
  const focusY = useSharedValue(0);
  const pointers = useSharedValue(0);
  const pinching = useSharedValue(false);
  const rebase = useSharedValue(false);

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
    const s = Math.min(fit * maxZoom, Math.max(rest.value, scale.value));
    scale.value = withSpring(s, SPRING);
    x.value = withSpring(clamp(x.value, limit(s, big, width)), SPRING);
    y.value = withSpring(clamp(y.value, limit(s, content.value, height)), SPRING);
  };

  const pinch = Gesture.Pinch()
    .onStart((event) => {
      pinching.value = true;
      pointers.value = event.numberOfPointers;
      startScale.value = scale.value;
      startX.value = x.value;
      startY.value = y.value;
      focusX.value = event.focalX - width / 2;
      focusY.value = event.focalY - height / 2;
    })
    .onUpdate((event) => {
      const fx = event.focalX - width / 2;
      const fy = event.focalY - height / 2;
      // Een vinger erbij of eraf verplaatst het midden tussen je vingers in één keer:
      // dan van hier opnieuw beginnen in plaats van mee te springen.
      if (event.numberOfPointers !== pointers.value) {
        pointers.value = event.numberOfPointers;
        startScale.value = scale.value / event.scale;
        startX.value = x.value;
        startY.value = y.value;
        focusX.value = fx;
        focusY.value = fy;
        return;
      }
      const next = Math.min(fit * maxZoom * 1.3, Math.max(rest.value * 0.7, startScale.value * event.scale));
      const ratio = next / startScale.value;
      // Het punt onder je vingers blijft onder je vingers, ook als je ze verschuift.
      scale.value = next;
      x.value = fx - (focusX.value - startX.value) * ratio;
      y.value = fy - (focusY.value - startY.value) * ratio;
    })
    .onEnd(() => {
      pinching.value = false;
      rebase.value = true;
      settle();
    });

  const pan = Gesture.Pan()
    .maxPointers(1)
    .onStart((event) => {
      // De verschuiving telt vanaf de eerste aanraking, niet vanaf nu. Begint het slepen pas
      // na het knijpen (een vinger bleef liggen), dan zit daar de hele weg van die vinger al
      // in, en schoot het eiland bij de eerste keer inzoomen uit beeld en veerde het terug.
      startX.value = x.value - event.translationX;
      startY.value = y.value - event.translationY;
      rebase.value = false;
    })
    .onUpdate((event) => {
      if (pinching.value) return;
      if (rebase.value) {
        // Na het knijpen bleef er een vinger liggen: verder vanaf waar het eiland nu staat.
        rebase.value = false;
        startX.value = x.value - event.translationX;
        startY.value = y.value - event.translationY;
        return;
      }
      x.value = startX.value + event.translationX;
      y.value = startY.value + event.translationY;
    })
    .onEnd(() => {
      if (!pinching.value) settle();
    });

  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pinch, pan)}>
      <View style={styles.stage} collapsable={false}>
        <Animated.View
          style={[styles.content, { width: big }, moved]}
          onLayout={(event) => {
            content.value = event.nativeEvent.layout.height;
            settleRest(event.nativeEvent.layout.height);
          }}
        >
          {island(big)}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

function Chrome({
  title,
  night,
  footer,
  tappable,
  onClose,
}: {
  title: string;
  night: boolean;
  footer?: React.ReactNode;
  tappable: boolean;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const phase = useNewYear()?.phase;
  const wish = phase === 'middernacht' || phase === 'nieuwjaar' ? t('Gelukkig nieuwjaar!', 'Happy New Year!') : null;
  return (
    <>
      <View style={[styles.bar, { top: insets.top + SPACING.sm }]} pointerEvents="box-none">
        <View style={styles.titles} pointerEvents="none">
          <Text style={[styles.title, night && styles.light]}>{title}</Text>
          <Text style={[styles.hint, night && styles.light]}>{wish ? wish : tappable ? t('Knijp om te zoomen, tik op een gebouw.', 'Pinch to zoom, tap a building.') : t('Knijp om te zoomen, sleep om rond te kijken.', 'Pinch to zoom, drag to look around.')}</Text>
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
  root: { flex: 1 },
  stage: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center' },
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
