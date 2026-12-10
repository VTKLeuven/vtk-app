import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useNavigation } from 'expo-router';
import { useEffect, useLayoutEffect, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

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

/** Zoveel pixels opzij, en een periode verder of terug. */
const SWIPE = 56;

/**
 * Opzij vegen over de cijfers bladert door de periodes, zoals de pijlen van
 * `PeriodStepper` (december 2026): naar rechts is vroeger, naar links later. De inhoud
 * schuift wat mee met je vinger, zodat je ziet dat het werkt. Enkel een duidelijk
 * horizontale veeg telt, zodat op en neer scrollen en een tik op iemand blijven werken.
 * Zet er geen horizontale lijst in (de groepsfoto): die hoort zelf te scrollen.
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
  const [shift] = useState(() => new Animated.Value(0));
  // Sinds iOS 26 veegt een stack over het hele scherm terug, en die native veeg won van
  // deze: je stond dan een scherm terug in plaats van een dag eerder. Vanaf de rand blijft
  // terugvegen werken.
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({ fullScreenGestureEnabled: false });
    return () => navigation.setOptions({ fullScreenGestureEnabled: undefined });
  }, [navigation]);
  // De PanResponder wordt één keer gemaakt; hij leest de laatste waarden uit deze houder.
  const [latest] = useState(() => ({ current: { back, hasOlder, onBack } }));
  useEffect(() => {
    latest.current = { back, hasOlder, onBack };
  }, [latest, back, hasOlder, onBack]);
  const [responder] = useState(() => {
    const allowed = (dx: number) => (dx > 0 ? latest.current.hasOlder : latest.current.back > 0);
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 2.5,
      onPanResponderMove: (_, g) => shift.setValue(allowed(g.dx) ? g.dx * 0.35 : g.dx * 0.08),
      onPanResponderRelease: (_, g) => {
        const { back: current, onBack: go } = latest.current;
        if (Math.abs(g.dx) > SWIPE && allowed(g.dx)) go(g.dx > 0 ? current + 1 : current - 1);
        Animated.spring(shift, { toValue: 0, useNativeDriver: true, bounciness: 0, speed: 18 }).start();
      },
      onPanResponderTerminate: () => Animated.spring(shift, { toValue: 0, useNativeDriver: true }).start(),
      onPanResponderTerminationRequest: () => false,
    });
  });
  return (
    <Animated.View style={[style, { transform: [{ translateX: shift }] }]} {...responder.panHandlers}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  text: { flex: 1, alignItems: 'center' },
  title: { fontFamily: FONTS.bold, fontSize: 34, letterSpacing: -1.2, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  line: { ...TYPE.small, fontSize: 14, color: COLORS.body, textAlign: 'center' },
});
