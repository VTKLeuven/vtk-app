import { useRouter } from 'expo-router';
import { ChevronDown, ChevronLeft } from 'lucide-react-native';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { COLORS, FONTS, HEAD, RADIUS, SPACING } from '../theme/tokens';
import { useStatusBar } from './PageHead';
import { usePagerHeadShift } from './TabPager';
import { t } from '../i18n';
import { useHeadFrame } from '../layout';

const SIDE = SPACING.xl - 4;
/**
 * Op Android delen de tabbladen van een tabscherm de balk en krimpt hun tekst als
 * ze niet passen (december 2026). Een smal toestel met een grotere weergave en
 * grotere tekst duwde er anders het laatste tabblad en de ronde knop uit beeld.
 * Op iOS paste het al en blijft het zoals het was.
 */
const FIT_TRACK = Platform.OS === 'android';

/**
 * De kop van een tab in de stijl van Home (voorstel G.1, november 2026): een geel
 * vlak met de titel, rechts een ronde navy knop, en de tabbladen. Navy met gele
 * letters voor wat open staat, een navy waas voor de rest. Kalender, Studies en
 * Tickets openen ermee.
 *
 * **Op een tabscherm lopen de tabbladen in elkaar over** (december 2026): één
 * balk, met het open tabblad als pil erin. Op een doorklikscherm (`back`) zijn het
 * losse pillen, want daar kunnen het er veel zijn (de Alma's).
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
  onTitlePress,
  titleContent,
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
    /**
     * Houdt rechts plaats vrij, ook op een tabblad zonder ronde knop. Nodig in een
     * `TabPager` waar niet elk tabblad er een heeft (Studies): anders is de balk
     * daar breder en verspringt ze tijdens een veeg.
     */
    keepRight?: boolean;
    /** Enkel met `back`: een `YellowHeadButton` rechts op de regel van de pillen (de instellingen van Treinen). */
    right?: React.ReactNode;
  };
  /** Een `YellowHeadButton`, zoals de bel van Kalender. */
  right?: React.ReactNode;
  /**
   * Een doorklikscherm (een vak): een ronde terugknop links, en de titel op een
   * eigen regel eronder, zodat een lange naam de knoppen niet wegduwt.
   */
  back?: boolean;
  /** Enkel met `back`: een tik op de titel kiest iets anders (je blokgroep); er staat een pijltje bij. */
  onTitlePress?: () => void;
  /** Enkel met `back`: de titel met iets erin om aan te tikken (`TapName`); `title` blijft dezelfde tekst, voor de grootte. */
  titleContent?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const frame = useHeadFrame();
  const router = useRouter();
  const showBack = back && router.canGoBack();
  useStatusBar(HEAD.statusBar);
  // In een `TabPager` blijft de kop staan terwijl de pagina eronder opzij schuift.
  const shift = usePagerHeadShift();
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
          !back && styles.trackItem,
          !back && FIT_TRACK && styles.trackItemFit,
          option.badge ? styles.pillWithBadge : null,
          active && styles.pillActive,
          pressed && styles.pressed,
        ]}
      >
        <Text
          style={[styles.pillLabel, active && styles.pillLabelActive, !back && FIT_TRACK && styles.pillLabelFit]}
          {...(!back && FIT_TRACK ? { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7, maxFontSizeMultiplier: 1.3 } : null)}
        >
          {option.label}
        </Text>
        {option.badge ? (
          <View style={[styles.badge, active && styles.badgeActive]}>
            <Text style={[styles.badgeLabel, active && styles.badgeLabelActive]}>{option.badge}</Text>
          </View>
        ) : null}
      </Pressable>
    );
  });
  return (
    <Animated.View style={[styles.head, !back && styles.headCompact, { paddingTop: insets.top + SPACING.sm }, frame, shift]}>
      {back ? (
        // De titel naast de terugknop (eind november 2026, zoals Beheer): geen
        // aparte regel meer voor de knop. De regel eronder staat over de volle breedte.
        <>
          <View style={styles.inlineRow}>
            {showBack ? (
              <YellowHeadButton label={t('Terug', 'Back')} onPress={() => router.back()}>
                <ChevronLeft color={HEAD.onButton} size={21} strokeWidth={2.4} />
              </YellowHeadButton>
            ) : null}
            <View style={styles.inlineText}>
              {titleContent ? (
                // Geen Pressable eromheen: in een uitgeschakelde knop reageert wat erin staat niet.
                <View style={styles.titleRow}>
                  <Text
                    accessibilityRole="header"
                    numberOfLines={3}
                    style={[styles.title, styles.titleInline, title.length > 30 && styles.titleInlineLong, styles.titleShrink]}
                  >
                    {titleContent}
                  </Text>
                </View>
              ) : (
                <Pressable
                  accessible={Boolean(onTitlePress)}
                  accessibilityRole="button"
                  accessibilityHint={onTitlePress ? t('Tik om te wisselen', 'Tap to switch') : undefined}
                  disabled={!onTitlePress}
                  onPress={onTitlePress}
                  style={({ pressed }) => [styles.titleRow, pressed && styles.pressed]}
                >
                  <Text
                    accessibilityRole="header"
                    numberOfLines={3}
                    style={[styles.title, styles.titleInline, title.length > (onTitlePress ? 12 : 30) && styles.titleInlineLong, styles.titleShrink]}
                  >
                    {title}
                  </Text>
                  {onTitlePress ? <ChevronDown color={HEAD.title} size={21} strokeWidth={2.4} /> : null}
                </Pressable>
              )}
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
            <View style={[styles.compactRow, frame && styles.compactRowWide]}>
              {tabs && FIT_TRACK ? (
                <View style={[styles.track, styles.trackFit]} accessibilityRole="tablist">
                  {pills}
                </View>
              ) : tabs ? (
                // Het waas zit op de scroll zelf: past het niet (een smal toestel,
                // grotere tekst), dan schuiven de tabbladen binnen de balk.
                <ScrollView
                  horizontal
                  // Niet stuiteren wanneer de pillen passen: anders neemt de rij
                  // elke veeg over de kop over, en die wisselt van tabblad (`TabPager`).
                  alwaysBounceHorizontal={false}
                  showsHorizontalScrollIndicator={false}
                  style={[styles.track, frame && styles.trackWide]}
                  contentContainerStyle={styles.trackRow}
                  accessibilityRole="tablist"
                >
                  {pills}
                </ScrollView>
              ) : (
                <View style={styles.flex} />
              )}
              {right ?? (tabs?.keepRight ? <View style={styles.rightSlot} /> : null)}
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
        ) : tabs.right ? (
          <View style={styles.pillsWithRight}>
            <View style={[styles.pills, styles.flex]} accessibilityRole="tablist">
              {pills}
            </View>
            {tabs.right}
          </View>
        ) : (
          <View style={styles.pills} accessibilityRole="tablist">
            {pills}
          </View>
        )
      ) : null}
      {children}
    </Animated.View>
  );
}

/** De ronde navy knop rechts in de gele kop, met het icoon in het geel. */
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
    backgroundColor: HEAD.bg,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headCompact: { gap: SPACING.md },
  hiddenTitle: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  compactRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44 },
  // Breed blijven de tabbladen zo smal als op een telefoon; de knop staat rechts.
  compactRowWide: { justifyContent: 'space-between' },
  trackWide: { flexGrow: 0, flexShrink: 1, flexBasis: 480 },
  flex: { flex: 1 },
  track: { flex: 1, height: 44, borderRadius: RADIUS.pill, backgroundColor: HEAD.wash },
  // Minstens de hele balk, en breder wanneer de tekst meer plaats vraagt.
  trackRow: { flexGrow: 1 },
  trackFit: { flexDirection: 'row', overflow: 'hidden' },
  // Elk tabblad naar zijn tekst, maar krimpen mag tot de balk vol is.
  trackItemFit: { flexShrink: 1, minWidth: 0, paddingHorizontal: SPACING.sm - 2 },
  pillLabelFit: { flexShrink: 1 },
  // Elk tabblad neemt zijn tekst en een gelijk deel van wat overblijft.
  trackItem: {
    flexGrow: 1,
    height: 44,
    alignItems: 'center',
    paddingHorizontal: SPACING.sm,
    backgroundColor: 'transparent',
  },
  rightSlot: { width: 44 },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -1.3,
    color: HEAD.title,
  },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 44 },
  inlineText: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  titleShrink: { flexShrink: 1 },
  titleInline: { fontSize: 26, lineHeight: 30, letterSpacing: -0.8 },
  titleInlineLong: { fontSize: 21, lineHeight: 25, letterSpacing: -0.5 },
  subtitle: { fontFamily: FONTS.semibold, fontSize: 13, color: HEAD.ink },
  bell: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: HEAD.button,
  },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.35 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  pillsWithRight: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  // Tot tegen de randen van het scherm, zodat je ziet dat er nog meer pillen zijn.
  pillScroll: { flexGrow: 0, marginHorizontal: -SIDE },
  pillRow: { gap: SPACING.sm, paddingHorizontal: SIDE },
  pill: {
    height: 38,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    backgroundColor: HEAD.wash,
  },
  pillWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingRight: SPACING.sm,
  },
  pillActive: { backgroundColor: HEAD.selected },
  // Het bolletje draait de kleuren van de pil om: navy op het waas, geel op navy.
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: HEAD.selected,
  },
  badgeActive: { backgroundColor: HEAD.onSelectedAccent },
  badgeLabel: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    color: HEAD.onSelectedAccent,
    fontVariant: ['tabular-nums'],
  },
  badgeLabelActive: { color: HEAD.selected },
  pillLabel: { fontFamily: FONTS.semibold, fontSize: 14, color: HEAD.ink },
  pillLabelActive: { fontFamily: FONTS.bold, color: HEAD.onSelectedAccent },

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
