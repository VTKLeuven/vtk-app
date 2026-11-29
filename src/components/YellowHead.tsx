import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLORS, FONTS, RADIUS, SPACING } from '../theme/tokens';
import { t } from '../i18n';
import { useStatusBar } from './PageHead';

const SIDE = SPACING.xl - 4;

/**
 * De kop van een tab in de stijl van Home (voorstel G.1, november 2026). Op main
 * een geel vlak met navy knoppen; op deze branch (alt-navy) een navy vlak met de
 * titel in papier, rechts een ronde gele knop, en de tabbladen als pillen: geel
 * met navy letters voor wat open staat, een licht waas voor de rest. Kalender en
 * Studies openen ermee.
 *
 * **Een tabscherm heeft geen zichtbare titel** (voorstel A, eind november 2026):
 * de tabbalk zegt al waar je bent, dus de pillen en de ronde knop staan samen op
 * de eerste regel en de titel is er enkel voor de schermlezer. Zonder pillen
 * (Meer) begint de kop meteen met `children`. Een doorklikscherm (`back`) houdt
 * zijn titel naast de terugknop.
 *
 * `children` komt onderaan in het geel. Op een tabscherm van Kalender, Studies
 * en Tickets blijft het leeg (eind november 2026): daar is de kop op elk tabblad
 * even hoog, en staat wat bij het tabblad hoort eronder. Meer zet er je profiel.
 */
export function YellowHead<T extends string>({
  title,
  subtitle,
  tabs,
  right,
  back = false,
  children,
}: {
  title: string;
  /** Een regel onder de titel, zoals de code en de studiepunten van een vak. */
  subtitle?: string | null;
  tabs?: {
    value: T;
    /** `badge` is een aantal in een bolletje, zoals de tickets die nog komen. */
    options: { value: T; label: string; badge?: number }[];
    onChange: (next: T) => void;
    /** Eén rij die opzij scrolt in plaats van af te breken, voor veel pillen (de Alma's). */
    scroll?: boolean;
  };
  /** Een `YellowHeadButton`, zoals de bel van Kalender. */
  right?: React.ReactNode;
  /**
   * Een doorklikscherm (een vak): een ronde terugknop links, en de titel op een
   * eigen regel eronder, zodat een lange naam de knoppen niet wegduwt.
   */
  back?: boolean;
  children?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const showBack = back && router.canGoBack();
  // Op de navy kop hoort een lichte statusbalk.
  useStatusBar('light');
  const pills = tabs?.options.map((option) => {
    const active = option.value === tabs?.value;
    return (
      <Pressable
        key={option.value}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={option.badge ? `${option.label}, ${option.badge}` : undefined}
        onPress={() => tabs?.onChange(option.value)}
        style={({ pressed }) => [
          styles.pill,
          !back && styles.pillCompact,
          option.badge ? styles.pillWithBadge : null,
          active && styles.pillActive,
          pressed && styles.pressed,
        ]}
      >
        <Text style={[styles.pillLabel, active && styles.pillLabelActive]}>{option.label}</Text>
        {option.badge ? (
          <View style={[styles.badge, active && styles.badgeActive]}>
            <Text style={[styles.badgeLabel, active && styles.badgeLabelActive]}>{option.badge}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  });
  return (
    <View style={[styles.head, !back && styles.headCompact, { paddingTop: insets.top + SPACING.sm }]}>
      {back ? (
        // De titel naast de terugknop (eind november 2026, zoals Beheer): geen
        // aparte regel meer voor de knop. De regel eronder staat over de volle breedte.
        <>
          <View style={styles.inlineRow}>
            {showBack ? (
              <YellowHeadButton label={t('Terug', 'Back')} onPress={() => router.back()}>
                <ChevronLeft color={COLORS.onHeadButton} size={21} strokeWidth={2.4} />
              </YellowHeadButton>
            ) : null}
            <View style={styles.inlineText}>
              <Text
                accessibilityRole="header"
                numberOfLines={3}
                style={[styles.title, styles.titleInline, title.length > 30 && styles.titleInlineLong]}
              >
                {title}
              </Text>
              {/* Onder de titel, naast de terugknop: links gelijk met de titel. */}
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </View>
            {right}
          </View>
        </>
      ) : (
        <>
          {/* Enkel voor de schermlezer; zichtbaar zegt de tabbalk het al. */}
          <Text accessibilityRole="header" style={styles.hiddenTitle}>
            {title}
          </Text>
          {tabs || right ? (
            <View style={styles.compactRow}>
              {tabs ? (
                // Opzij scrollen in plaats van afbreken: op een smal toestel of met
                // grotere tekst passen drie pillen en een knop niet altijd naast elkaar.
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.compactPills}
                  contentContainerStyle={styles.compactPillRow}
                  accessibilityRole="tablist"
                >
                  {pills}
                </ScrollView>
              ) : (
                <View style={styles.compactPills} />
              )}
              {right}
            </View>
          ) : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </>
      )}
      {back && tabs ? (
        tabs.scroll ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.pillScroll}
            contentContainerStyle={styles.pillRow}
            accessibilityRole="tablist"
          >
            {pills}
          </ScrollView>
        ) : (
          <View style={styles.pills} accessibilityRole="tablist">
            {pills}
          </View>
        )
      ) : null}
      {children}
    </View>
  );
}

/** De ronde knop rechts in de kop: geel, met het icoon in navy (`onHeadButton`). */
export function YellowHeadButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.bell, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

/**
 * Een keuze tussen twee of drie weergaven (Lijst of Agenda): een navy waas met de
 * gekozen weergave in het wit. Sinds eind november 2026 staat ze onder het geel,
 * op papier, en leest ze daar even goed.
 */
export function YellowSegmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, active && styles.segmentActive]}
          >
            <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Een ronde knop op het geel (vorige, volgende), een navy waas met het icoon in navy. */
export function YellowRoundButton({
  label,
  onPress,
  disabled,
  children,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.round, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: {
    paddingHorizontal: SIDE,
    paddingBottom: SIDE,
    gap: SPACING.lg,
    backgroundColor: COLORS.head,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headCompact: { gap: SPACING.md },
  hiddenTitle: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  compactRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44 },
  compactPills: { flex: 1 },
  compactPillRow: { gap: 6, alignItems: 'center' },
  pillCompact: { paddingHorizontal: SPACING.md },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -1.3,
    color: COLORS.headTitle,
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 44 },
  inlineText: { flex: 1, gap: 2 },
  titleInline: { fontSize: 26, lineHeight: 30, letterSpacing: -0.8 },
  titleInlineLong: { fontSize: 21, lineHeight: 25, letterSpacing: -0.5 },
  subtitle: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.onHeadMuted },
  bell: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.headButton,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.35 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  // Tot tegen de randen van het scherm, zodat je ziet dat er nog meer pillen zijn.
  pillScroll: { flexGrow: 0, marginHorizontal: -SIDE },
  pillRow: { gap: SPACING.sm, paddingHorizontal: SIDE },
  pill: {
    height: 38,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.headWash,
  },
  pillWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingRight: SPACING.sm,
  },
  pillActive: { backgroundColor: COLORS.headSelected },
  // Het bolletje draait de kleuren van de pil om: geel op het waas, navy op geel.
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.headSelected,
  },
  badgeActive: { backgroundColor: COLORS.onHeadSelected },
  badgeLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: COLORS.onHeadSelected,
    fontVariant: ['tabular-nums'],
  },
  badgeLabelActive: { color: COLORS.headSelected },
  pillLabel: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.onHead },
  pillLabelActive: { fontFamily: FONTS.bold, color: COLORS.onHeadSelected },

  segmented: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  segment: {
    height: 32,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
  },
  segmentActive: { backgroundColor: COLORS.raised },
  segmentLabel: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.strong,
  },
  segmentLabelActive: { fontFamily: FONTS.bold },

  round: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
});
