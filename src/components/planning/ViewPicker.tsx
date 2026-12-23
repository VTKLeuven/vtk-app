import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useScreenSize, useWide } from '../../layout';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { t } from '../../i18n';

/** De vier weergaven van de planner, zoals de tabbladen Week, Per vak, Semester en Blok op Burgieclan. */
export type PlanningMode = 'week' | 'vak' | 'semester' | 'blok';

export const PLANNING_MODES: readonly PlanningMode[] = ['week', 'vak', 'semester', 'blok'];

const MODES: { value: PlanningMode; label: string; hint: string }[] = [
  { value: 'week', label: 'Week', hint: t('Je lessen, deadlines, VTK-evenementen en wat er in je blok staat, enkele dagen naast elkaar. Knijp om in en uit te zoomen.', 'Your classes, deadlines, VTK events and what is in your exam calendar, a few days side by side. Pinch to zoom in and out.') },
  { value: 'vak', label: t('Per vak', 'Course'), hint: t('Per vak wat je afvinkte, wat je nog moet inhalen en wat nog komt.', 'Per course what you checked off, what you still need to catch up on and what is still to come.') },
  { value: 'semester', label: 'Semester', hint: t('Al je vakken en alle weken van het semester in één raster.', 'All your courses and all weeks of the semester in one grid.') },
  { value: 'blok', label: t('Blok', 'Exams'), hint: t('Je examens, en per dag wat je wil doen. Werkt ook zonder lessenrooster.', 'Your exams, and per day what you want to do. Also works without a timetable.') },
];

/**
 * De weergave van de planner als witte balk met vier delen, onder de gele kop van
 * Kalender (voorstel G.1, november 2026). Tot dan was het een titel met een
 * pijltje die een blad opende; met de tabbladen nu in het geel staan twee rijen
 * keuzes niet meer als een menu in een menu op elkaar.
 *
 * `children` komt rechts ernaast: de ronde knoppen van de weergave (exporteren,
 * instellingen).
 */
export function ModeBar({
  mode,
  onChange,
  children,
}: {
  mode: PlanningMode;
  onChange: (mode: PlanningMode) => void;
  children?: React.ReactNode;
}) {
  const narrow = useScreenSize().width < 350;
  const wide = useWide();
  return (
    <View style={styles.row}>
      <View style={[styles.tabs, wide && styles.tabsWide]} accessibilityRole="tablist" accessibilityLabel={t('Weergave', 'View')}>
        {MODES.map((option) => {
          const active = option.value === mode;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityHint={option.hint}
              onPress={() => onChange(option.value)}
              // Elk deel krijgt zijn tekst en een gelijk deel van de rest: "Semester" is langer dan "Blok".
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabLabel, narrow && styles.tabLabelNarrow, active && styles.tabLabelActive]} numberOfLines={1}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {wide ? <View style={styles.space} /> : null}
      {children}
    </View>
  );
}

/** Een ronde witte knop naast de weergave, zoals `HeadButton`. */
export function ToolbarButton({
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
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.disabled]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.xl - 4,
    // Smaller dan de rest van de app (eind november 2026, voorstel A): elke pt hier
    // gaat naar de uren van de week eronder.
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  tabs: {
    flex: 1,
    flexDirection: 'row',
    padding: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  // Breed niet uitgerekt over de hele kolom; de knoppen staan rechts.
  tabsWide: { flexGrow: 0, flexShrink: 1, flexBasis: 480 },
  space: { flex: 1 },
  tab: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 2, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill },
  tabActive: { backgroundColor: COLORS.selected },
  tabLabel: { fontFamily: FONTS.semibold, fontSize: 12.5, color: COLORS.body },
  tabLabelNarrow: { fontSize: 11.5 },
  tabLabelActive: { fontFamily: FONTS.bold, color: COLORS.onSelected },
  // 36 en geen 44, met `hitSlop` erbij: zo blijft het raakvlak groot genoeg.
  button: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.35 },
});
