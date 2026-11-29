import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { t } from '../i18n';

/**
 * Openen is een veer zonder doorschieten, zoals een blad op iOS: ze vertrekt
 * zacht, versnelt en remt af. Tot eind november 2026 was dat een tijdlijn van
 * 320 ms met een sterke ease-out; die legde in de eerste twee frames bijna de
 * hele weg af, en dat oogde als haperen.
 */
const OPEN_SPRING = { stiffness: 260, damping: 30, mass: 1 } as const;
const CLOSE_MS = 220;
/** Dicht vertrekt traag en versnelt naar onder. */
const EASE_IN = Easing.bezier(0.4, 0, 1, 1);
const SCRIM_IN_MS = 220;

/**
 * Een blad dat van onder opkomt, met een donkere waas over de rest.
 *
 * Tot eind november 2026 was dat een `Modal` met `animationType="slide"`. Die
 * schuift de hele modal omhoog, de waas mee, zodat er een donkere rand van onder
 * over het scherm kroop; dat leek een glitch. Nu (voorstel A) vervaagt de waas ter
 * plaatse en schuift enkel het blad erover. Sluiten speelt eerst af en verbergt
 * de modal pas daarna.
 *
 * Het blad schuift in pixels en niet via een interpolatie op zijn gemeten
 * hoogte: die hoogte staat in een ref, en het schuiven start meteen in
 * `onLayout`. Zo zit er geen render tussen meten en vertrekken, en wordt de
 * animatie niet halverwege vervangen als het blad nog eens van hoogte verandert.
 * Alles loopt op de native driver.
 *
 * **Laat de inhoud staan tot het blad dicht is.** Verdwijnt ze zodra `visible`
 * onwaar wordt, dan krimpt het blad terwijl het wegschuift en verspringt het.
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
  const { height: screenHeight } = useWindowDimensions();
  // Blijft staan tot het sluiten afgespeeld is.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  // Tot het blad gemeten is, staat het onder het scherm.
  const [translateY] = useState(() => new Animated.Value(screenHeight));
  const [scrim] = useState(() => new Animated.Value(0));
  /** De hoogte van het blad, zodra het één keer gemeten is. */
  const sheetHeight = useRef(0);
  /** Of het blad al aan het opkomen is (of open staat) voor deze keer openen. */
  const opening = useRef(false);

  const open = () => {
    opening.current = true;
    translateY.stopAnimation();
    scrim.stopAnimation();
    Animated.parallel([
      Animated.spring(translateY, { toValue: 0, ...OPEN_SPRING, useNativeDriver: true }),
      Animated.timing(scrim, { toValue: 1, duration: SCRIM_IN_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  };

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      // Opnieuw open terwijl het nog dichtging: de hoogte is al bekend.
      if (!opening.current && sheetHeight.current > 0) open();
      return;
    }
    opening.current = false;
    translateY.stopAnimation();
    scrim.stopAnimation();
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: sheetHeight.current || screenHeight,
        duration: CLOSE_MS,
        easing: EASE_IN,
        useNativeDriver: true,
      }),
      Animated.timing(scrim, { toValue: 0, duration: CLOSE_MS, easing: EASE_IN, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (!finished) return;
      sheetHeight.current = 0;
      setMounted(false);
    });
    // `open` hangt enkel aan de twee waarden en de refs hierboven.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, mounted]);

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    const first = sheetHeight.current === 0;
    sheetHeight.current = next;
    if (!first || !visible || opening.current) return;
    // Net onder de rand vertrekken, en meteen: geen render ertussen.
    translateY.setValue(next);
    open();
  };

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: scrim }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: scrimColor }]}
          onPress={onClose}
          accessibilityLabel={t('Sluiten', 'Close')}
        />
      </Animated.View>
      <View pointerEvents="box-none" style={styles.root}>
        <Animated.View
          onLayout={onLayout}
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
