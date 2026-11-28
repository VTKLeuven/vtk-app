import { StyleSheet, View } from 'react-native';

import { SPACING } from '../../theme/tokens';
import { GlassButton } from '../glass/GlassButton';
import { SegmentedControl, type Segment } from '../SegmentedControl';
import { t } from '../../i18n';

/** De vier weergaven van de planner, zoals de tabbladen Week, Per vak, Semester en Blok op Burgieclan. */
export type PlanningMode = 'week' | 'vak' | 'semester' | 'blok';

export const PLANNING_MODES: readonly PlanningMode[] = ['week', 'vak', 'semester', 'blok'];

const MODES: readonly Segment<PlanningMode>[] = [
  { value: 'week', label: 'Week', accessibilityHint: t('Je lessen, deadlines en VTK-evenementen, drie dagen naast elkaar.', 'Your classes, deadlines and VTK events, three days side by side.') },
  { value: 'vak', label: t('Per vak', 'Per course'), accessibilityHint: t('Per vak wat je afvinkte, wat je nog moet inhalen en wat nog komt.', 'Per course what you checked off, what you still need to catch up on and what is still to come.') },
  { value: 'semester', label: 'Semester', accessibilityHint: t('Al je vakken en alle weken van het semester in één raster.', 'All your courses and all weeks of the semester in one grid.') },
  { value: 'blok', label: t('Blok', 'Exams'), accessibilityHint: t('Je examens, en per dag wat je wil doen. Werkt ook zonder lessenrooster.', 'Your exams, and per day what you want to do. Also works without a timetable.') },
];

/**
 * De weergave van de planner: een segmented control met vier delen (Glas, eind
 * november 2026; tot dan een witte balk met schaduw onder de gele kop).
 *
 * `children` komt rechts ernaast: de ronde knoppen van de weergave (exporteren,
 * instellingen), als `ToolbarButton`.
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
  return (
    <View style={styles.row}>
      <SegmentedControl
        segments={MODES}
        value={mode}
        onChange={onChange}
        accessibilityLabel={t('Weergave', 'View')}
        size="small"
        style={styles.segments}
      />
      {children}
    </View>
  );
}

/** Een ronde glazen knop naast de weergave (Glas: `GlassButton`). */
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
    <GlassButton accessibilityLabel={label} onPress={onPress} disabled={disabled}>
      {children}
    </GlassButton>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.xl - 4,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.md,
  },
  segments: { flex: 1 },
});
