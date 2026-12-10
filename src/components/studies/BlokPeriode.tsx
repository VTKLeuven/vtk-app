import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { AppStudyCityPeriod } from '../../api/contract';
import { IS_EN, t } from '../../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { YellowRoundButton } from '../YellowHead';

/** Een dag, week, maand of academiejaar, en terugbladeren: Mijn Leuven en Statistieken. */

export const PERIODS: { value: AppStudyCityPeriod; label: string }[] = [
  { value: 'dag', label: t('Dag', 'Day') },
  { value: 'week', label: t('Week', 'Week') },
  { value: 'maand', label: t('Maand', 'Month') },
  { value: 'jaar', label: t('Jaar', 'Year') },
];

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', ...options });
const LONG_DAY = formatter({ weekday: 'long', day: 'numeric', month: 'long' });
const SHORT_DAY = formatter({ day: 'numeric', month: 'short' });
const MONTH = formatter({ month: 'long', year: 'numeric' });

export function rangeText(range: { period: AppStudyCityPeriod; from: string; to: string }): string {
  const from = new Date(`${range.from}T12:00:00Z`);
  const to = new Date(`${range.to}T12:00:00Z`);
  if (range.period === 'dag') return LONG_DAY.format(from);
  if (range.period === 'week') return `${SHORT_DAY.format(from)} ${t('tot', 'to')} ${SHORT_DAY.format(to)}`;
  if (range.period === 'maand') return MONTH.format(from);
  return t(
    `Academiejaar ${range.from.slice(0, 4)}-${range.to.slice(2, 4)}`,
    `Academic year ${range.from.slice(0, 4)}-${range.to.slice(2, 4)}`,
  );
}

/** Een groot getal met de periode eronder, en een pijl terug en een vooruit. */
export function PeriodStepper({
  title,
  line,
  hasOlder,
  back,
  onBack,
}: {
  title: string;
  line: string;
  hasOlder: boolean;
  /** 0 is de lopende periode. */
  back: number;
  onBack: (next: number) => void;
}) {
  return (
    <View style={styles.root}>
      <YellowRoundButton label={t('Vroeger', 'Earlier')} disabled={!hasOlder} onPress={() => onBack(back + 1)}>
        <ChevronLeft color={COLORS.strong} size={18} />
      </YellowRoundButton>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.line}>{line}</Text>
      </View>
      <YellowRoundButton label={t('Later', 'Later')} disabled={back === 0} onPress={() => onBack(back - 1)}>
        <ChevronRight color={COLORS.strong} size={18} />
      </YellowRoundButton>
    </View>
  );
}

/** Zoveel pixels opzij (of een snelle veeg), en een periode verder of terug. */
const SWIPE = 64;
const FLICK = 650;
/** Hoever de inhoud wegglijdt bij het wisselen, als deel van de breedte. */
const SLIDE = 0.28;

/**
 * Opzij vegen over de cijfers bladert door de periodes, zoals de pijlen van
 * `PeriodStepper` (december 2026): naar rechts is vroeger, naar links later.
 *
 * Met react-native-gesture-handler en niet met een PanResponder: de eerste versie greep
 * ook een schuine scroll en gaf hem niet meer terug, zodat de inhoud bij gewoon op en
 * neer scrollen opzij schoof en van dag wisselde. Nu wordt de veeg pas actief na 24
 * punten opzij en faalt ze zodra je 12 punten op of neer gaat: dan scrollt het scherm.
 * Bij een geldige veeg glijdt de inhoud weg en komt de nieuwe periode van de andere kant
 * binnen; laat het scherm intussen de vorige cijfers gedimd staan (`stale`), anders
 * springt alles bij het laden. Zet er geen horizontale lijst in: die hoort zelf te scrollen.
 */
export function PeriodSwipe({
  back,
  hasOlder,
  onBack,
  style,
  children,
}: {
  back: number;
  hasOlder: boolean;
  onBack: (next: number) => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const fade = useSharedValue(1);
  const canOlder = useSharedValue(hasOlder);
  const canNewer = useSharedValue(back > 0);
  useEffect(() => {
    canOlder.value = hasOlder;
    canNewer.value = back > 0;
  }, [canOlder, canNewer, hasOlder, back]);
  // Sinds iOS 26 veegt een stack over het hele scherm terug, en die native veeg won van
  // deze: je stond dan een scherm terug in plaats van een dag eerder. Vanaf de rand blijft
  // terugvegen werken.
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({ fullScreenGestureEnabled: false });
    return () => navigation.setOptions({ fullScreenGestureEnabled: undefined });
  }, [navigation]);
  // De veeg leest de laatste waarden uit deze houder, op de JS-kant.
  const [latest] = useState(() => ({ current: { back, onBack } }));
  useEffect(() => {
    latest.current = { back, onBack };
  }, [latest, back, onBack]);
  const [step] = useState(() => (direction: number) => latest.current.onBack(latest.current.back + direction));

  const distance = width * SLIDE;
  const pan = Gesture.Pan()
    .activeOffsetX([-24, 24])
    .failOffsetY([-12, 12])
    .onUpdate((event) => {
      const allowed = event.translationX > 0 ? canOlder.value : canNewer.value;
      // Waar niets meer is, geeft de inhoud nauwelijks mee.
      x.value = event.translationX * (allowed ? 0.55 : 0.12);
    })
    .onEnd((event) => {
      const direction = event.translationX > 0 ? 1 : -1;
      const allowed = direction > 0 ? canOlder.value : canNewer.value;
      const far = Math.abs(event.translationX) > SWIPE || Math.abs(event.velocityX) > FLICK;
      if (!allowed || !far) {
        x.value = withTiming(0, { duration: 180, easing: Easing.out(Easing.cubic) });
        return;
      }
      fade.value = withTiming(0, { duration: 130 });
      x.value = withTiming(direction * distance, { duration: 130, easing: Easing.in(Easing.quad) }, (done) => {
        if (!done) return;
        runOnJS(step)(direction);
        x.value = -direction * distance;
        x.value = withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) });
        fade.value = withTiming(1, { duration: 240 });
      });
    });

  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], opacity: fade.value }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[style, moving]}>{children}</Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  text: { flex: 1, alignItems: 'center' },
  title: { fontFamily: FONTS.bold, fontSize: 34, letterSpacing: -1.2, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  line: { ...TYPE.small, fontSize: 14, color: COLORS.body, textAlign: 'center' },
});
