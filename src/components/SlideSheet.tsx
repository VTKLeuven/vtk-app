import { useEffect, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { t } from '../i18n';

const OPEN_MS = 320;
const CLOSE_MS = 240;
/** Zoals een blad op iOS: snel vertrekken en zacht afremmen. */
const EASE_OUT = Easing.bezier(0.2, 0.8, 0.2, 1);
/** Dicht vertrekt traag en versnelt naar onder. */
const EASE_IN = Easing.bezier(0.4, 0, 1, 1);

/**
 * Een blad dat van onder opkomt, met een donkere waas over de rest.
 *
 * Tot eind november 2026 was dat een `Modal` met `animationType="slide"`. Die
 * schuift de hele modal omhoog, de waas mee, zodat er een donkere rand van onder
 * over het scherm kroop; dat leek een glitch. Nu (voorstel A) vervaagt de waas ter
 * plaatse en schuift enkel het blad erover. Sluiten speelt eerst af en verbergt
 * de modal pas daarna.
 *
 * `style` is het blad zelf (achtergrond, afgeronde bovenhoeken, `maxHeight`); de
 * inhoud kiest de aanroeper. `scrimColor` is de waas.
 */
export function SlideSheet({
  visible,
  onClose,
  style,
  scrimColor = 'rgba(10, 15, 31, 0.45)',
  children,
}: {
  visible: boolean;
  onClose: () => void;
  style?: StyleProp<ViewStyle>;
  scrimColor?: string;
  children: React.ReactNode;
}) {
  // Blijft staan tot het sluiten afgespeeld is.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const [progress] = useState(() => new Animated.Value(0));
  // De hoogte van het blad, om precies zo ver onder het scherm te vertrekken.
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      // Pas schuiven als we weten hoe hoog het blad is; tot dan staat het onder het scherm.
      if (height === 0) return;
      Animated.timing(progress, { toValue: 1, duration: OPEN_MS, easing: EASE_OUT, useNativeDriver: true }).start();
    } else {
      Animated.timing(progress, { toValue: 0, duration: CLOSE_MS, easing: EASE_IN, useNativeDriver: true }).start(
        ({ finished }) => {
          if (finished) setMounted(false);
        },
      );
    }
  }, [visible, mounted, height, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [height || 2000, 0] });
  const opacity = progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 0.9, 1] });

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: scrimColor }]}
          onPress={onClose}
          accessibilityLabel={t('Sluiten', 'Close')}
        />
      </Animated.View>
      <View pointerEvents="box-none" style={styles.root}>
        <Animated.View
          onLayout={(event) => {
            const next = Math.round(event.nativeEvent.layout.height);
            if (next !== height) setHeight(next);
          }}
          style={[style, { transform: [{ translateY }] }]}
        >
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
});
