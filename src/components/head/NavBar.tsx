import { useCanGoBack, useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { t } from '../../i18n';
import { IS_DARK } from '../../theme/mode';
import { COLORS, SPACING, TYPE } from '../../theme/tokens';
import { LIQUID_GLASS, useReduceTransparency } from '../glass/availability';
import { GlassButton } from '../glass/GlassButton';
import { BarGlassContext, GlassSurface } from '../glass/GlassSurface';
import type { CollapsingHead } from './useCollapsingHead';

type BarProps = {
  /** De kleine titel. Bij een zwevende balk pas zichtbaar als de grote weg is. */
  title?: string;
  /** Een terugknop, als er iets is om naar terug te keren. Standaard aan. */
  back?: boolean;
  /** Iets anders dan de terugknop links, zoals een sluitknop. */
  left?: React.ReactNode;
  /** Ronde glazen knoppen rechts (`GlassButton`). */
  right?: React.ReactNode;
  /** Een rij onder de knoppen in een vaste balk, zoals een zoekveld. */
  accessory?: React.ReactNode;
  /** Een grijze regel onder de titel van een vaste balk, zoals de dagen van de week. */
  subtitle?: string | null;
};

/**
 * De navigatiebalk van Glas (eind november 2026): terugknop, kleine titel en
 * acties, altijd bovenaan, zodat je op iOS nooit vastzit zonder terugknop.
 *
 * - **Met `head`** zweeft hij boven een scrollend scherm: doorzichtig in rust,
 *   glas zodra er inhoud onder schuift. De grote titel staat in de inhoud
 *   (`LargeTitle`) en de kleine verschijnt pas als die weg is. Met `overPhoto`
 *   blijft hij helder boven een foto en wordt hij pas glas voorbij die foto.
 * - **Zonder `head`** is hij vast, op papier met een haarlijn eronder, voor een
 *   scherm met een eigen scroll: web, pdf, de wegwijzer, Transport, de scanner,
 *   de week van de planning, een modal.
 *
 * Hij zet ook de statusbalk, en dat op één plek voor de hele app: licht boven
 * een foto, anders donker, en in het donkere thema altijd licht.
 */
export function NavBar({
  head,
  overPhoto = false,
  ...props
}: BarProps & { head?: CollapsingHead; overPhoto?: boolean }) {
  if (head) return <FloatingBar head={head} overPhoto={overPhoto} {...props} />;
  return <StaticBar {...props} />;
}

function FloatingBar({
  head,
  overPhoto,
  title,
  back = true,
  left,
  right,
}: BarProps & { head: CollapsingHead; overPhoto: boolean }) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const reduceTransparency = useReduceTransparency();
  const [scrolled, setScrolled] = useState(false);
  // Enkel de gedeelde waarden naar de UI-thread: `head` draagt ook de
  // scrollhandler, en die kan een worklet niet meenemen.
  const { scrollY, glassFrom, titleEnd } = head;

  useAnimatedReaction(
    () => scrollY.value > glassFrom.value,
    (on, was) => {
      if (on !== was) scheduleOnRN(setScrolled, on);
    },
  );

  const titleStyle = useAnimatedStyle(() => {
    const end = titleEnd.value;
    const y = scrollY.value;
    if (reduceMotion) return { opacity: y >= end ? 1 : 0 };
    return { opacity: interpolate(y, [end - 16, end], [0, 1], Extrapolation.CLAMP) };
  });

  // Zonder Liquid Glass is de balk een dekkend vlak, en dat komt op de UI-thread
  // tevoorschijn, op hetzelfde moment als de inhoud eronder schuift. Via React zou
  // het op een druk toestel even achterlopen, en dan schijnt de inhoud door de
  // statusbalk. Liquid Glass zelf mag geen opacity onder 1 krijgen: dat wisselt
  // met `glass` en tekent zijn eigen overgang.
  const liquid = LIQUID_GLASS && !reduceTransparency;
  const solidStyle = useAnimatedStyle(() => ({ opacity: scrollY.value > glassFrom.value ? 1 : 0 }));

  useBarStatusStyle(overPhoto && !scrolled ? 'light' : 'dark');

  return (
    <View
      onLayout={head.onBarLayout}
      pointerEvents={scrolled ? 'auto' : 'box-none'}
      style={[styles.floating, { paddingTop: insets.top }]}
    >
      {liquid ? (
        <GlassSurface glass={scrolled} style={StyleSheet.absoluteFill} pointerEvents="none" />
      ) : (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.solid, solidStyle]} />
      )}
      <BarGlassContext value={scrolled}>
        <BarRow
          back={back}
          left={left}
          right={right}
          title={
            title ? (
              // De grote titel is de kop voor de schermlezer; deze is enkel voor het oog.
              <Animated.Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[styles.title, titleStyle]}
              >
                {title}
              </Animated.Text>
            ) : null
          }
        />
      </BarGlassContext>
    </View>
  );
}

function StaticBar({ title, subtitle, back = true, left, right, accessory }: BarProps) {
  const insets = useSafeAreaInsets();
  useBarStatusStyle('dark');
  return (
    <View style={[styles.static, { paddingTop: insets.top }]}>
      <BarRow
        back={back}
        left={left}
        right={right}
        title={
          title ? (
            <View style={styles.titleBlock}>
              <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={1.4} style={styles.title}>
                {title}
              </Text>
              {subtitle ? (
                <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={styles.subtitle}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          ) : null
        }
      />
      {accessory ? <View style={styles.accessory}>{accessory}</View> : null}
    </View>
  );
}

function BarRow({
  back,
  left,
  right,
  title,
}: {
  back: boolean;
  left?: React.ReactNode;
  right?: React.ReactNode;
  title: React.ReactNode;
}) {
  const router = useRouter();
  // De hook en niet `router.canGoBack()`: die laatste kan tijdens het tekenen verouderd zijn.
  const canGoBack = useCanGoBack();
  const showBack = back && canGoBack;
  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {left ??
          (showBack ? (
            <GlassButton icon={ChevronLeft} accessibilityLabel={t('Terug', 'Back')} onPress={() => router.back()} />
          ) : null)}
      </View>
      <View style={styles.center}>{title}</View>
      <View style={[styles.side, styles.sideRight]}>{right}</View>
    </View>
  );
}

/** Zet de statusbalk wanneer het scherm in beeld komt en wanneer de stijl wisselt. */
function useBarStatusStyle(style: 'light' | 'dark') {
  useFocusEffect(
    useCallback(() => {
      StatusBar.setStyle(IS_DARK ? 'light' : style, true);
    }, [style]),
  );
}

const styles = StyleSheet.create({
  floating: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  solid: {
    backgroundColor: COLORS.glassSolid,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.glassEdge,
  },
  static: {
    backgroundColor: COLORS.paper,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.line2,
    zIndex: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  side: { minWidth: 44, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  sideRight: { justifyContent: 'flex-end' },
  center: { flex: 1, alignItems: 'center' },
  title: { ...TYPE.headline, color: COLORS.ink, textAlign: 'center' },
  titleBlock: { alignItems: 'center', maxWidth: '100%' },
  subtitle: { ...TYPE.footnote, color: COLORS.muted, textAlign: 'center' },
  accessory: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.md },
});
