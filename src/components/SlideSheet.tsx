import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { t } from '../i18n';
import { useWide } from '../layout';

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
/** Hoe lang een blad na het dichtgaan hoogstens wacht op `onDismiss` voor het een ander laat opkomen. */
const DISMISS_FALLBACK_MS = 300;

/**
 * Hoeveel bladen nu dichtgaan of nog niet helemaal weg zijn (18 december 2026, feedback 35).
 *
 * Een knop in een blad die dat blad sluit en meteen een ander opent (Instellingen van de
 * planning naar "Ander lessenrooster koppelen", Exporteren naar "Agenda's van je gsm"),
 * vroeg iOS om een tweede modal te tonen terwijl de eerste nog dichtschoof. Dat lukt niet,
 * en de tab bleef daarna onbruikbaar terwijl de andere tabs gewoon werkten. Nu wacht een
 * blad met opkomen tot elk ander blad helemaal weg is.
 */
let leaving = 0;
const leavingListeners = new Set<() => void>();
function changeLeaving(delta: number) {
  leaving = Math.max(0, leaving + delta);
  for (const listener of leavingListeners) listener();
}
function subscribeLeaving(listener: () => void) {
  leavingListeners.add(listener);
  return () => {
    leavingListeners.delete(listener);
  };
}
const leavingNow = () => leaving > 0;

/** Hoeveel bladen er nu in beeld zijn, voor een venster dat vanzelf opengaat (`BlokNieuwjaar.tsx`). */
let shown = 0;
const shownNow = () => shown > 0 || leaving > 0;
export const useSheetOpen = () => useSyncExternalStore(subscribeLeaving, shownNow, shownNow);
/** Waar het toetsenbord nu staat, in de browser; elders en bovenaan de pagina `null`. */
function focusedNow(): HTMLElement | null {
  if (Platform.OS !== 'web') return null;
  const active = document.activeElement;
  return active instanceof HTMLElement && active !== document.body ? active : null;
}
/**
 * Geeft de focus terug aan de knop die het blad opende. De modal van react-native-web doet dat
 * zelf, maar onthoudt bij een veld met `autoFocus` dat veld, en dat is dan weg.
 */
function giveBackFocus(opener: HTMLElement | null) {
  if (!opener) return;
  setTimeout(() => {
    if (document.activeElement === document.body && document.contains(opener)) opener.focus({ preventScroll: true });
  }, 0);
}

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
  // Breed (app.vtk.be, een tablet liggend) is een blad een venster in het midden.
  const wide = useWide();
  // Een ander blad dat nog weggaat: dan komt dit pas daarna op (zie `leaving`).
  const othersLeaving = useSyncExternalStore(subscribeLeaving, leavingNow, leavingNow);
  // Blijft staan tot het sluiten afgespeeld is.
  const [mounted, setMounted] = useState(() => visible && !leavingNow());
  // De knop die dit blad opende, gelezen voor het eerste veld de focus krijgt.
  const [firstOpener] = useState(focusedNow);
  const opener = useRef(firstOpener);
  useEffect(() => {
    if (!mounted) return;
    return () => giveBackFocus(opener.current);
  }, [mounted]);
  /** Of dit blad meetelt in `leaving`: van het begin van het dichtgaan tot de modal weg is. */
  const counted = useRef(false);
  const release = () => {
    if (!counted.current) return;
    counted.current = false;
    changeLeaving(-1);
  };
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
      release();
      // Opnieuw open terwijl het nog dichtging: de hoogte is al bekend.
      if (!opening.current && sheetHeight.current > 0) open();
      return;
    }
    if (!counted.current) {
      counted.current = true;
      changeLeaving(1);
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

  // Opkomen gebeurt een frame na `visible`, en niet in dezelfde render: sluit dezelfde tik
  // een ander blad, dan meldt dat zich pas in zijn effect, en dan wacht dit tot het weg is.
  useEffect(() => {
    if (!visible || mounted || othersLeaving) return;
    const frame = requestAnimationFrame(() => {
      if (leavingNow()) return;
      opener.current = focusedNow();
      setMounted(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [visible, mounted, othersLeaving]);

  useEffect(() => {
    if (!mounted) return;
    shown += 1;
    changeLeaving(0);
    return () => {
      shown -= 1;
      changeLeaving(0);
    };
  }, [mounted]);

  // De modal is weg: `onDismiss` zegt het, en anders na een korte tijd.
  useEffect(() => {
    if (mounted || !counted.current) return;
    const timer = setTimeout(release, DISMISS_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [mounted]);
  // Verdwijnt het blad helemaal terwijl het dichtging, dan houdt het niemand meer op.
  useEffect(() => () => release(), []);

  // Op het web sluit Escape het blad, zoals elk venster in een browser.
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, onClose]);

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
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose} onDismiss={release}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: scrim }]}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: scrimColor }]}
          onPress={onClose}
          accessibilityLabel={t('Sluiten', 'Close')}
        />
      </Animated.View>
      <View pointerEvents="box-none" style={[styles.root, wide ? styles.rootWide : null]}>
        <Animated.View
          onLayout={onLayout}
          style={[style, wide ? styles.sheetWide : null, { transform: [{ translateY }] }]}
        >
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  rootWide: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  sheetWide: { width: '100%', maxWidth: 560, maxHeight: '88%', borderRadius: 24, overflow: 'hidden' },
});
