import type { StyleProp, ViewStyle } from 'react-native';

import { SegmentedControl, type Segment } from '../SegmentedControl';
import { t } from '../../i18n';

/** De vier weergaven van de planner, zoals de tabbladen Week, Per vak, Semester en Blok op Burgieclan. */
export type PlanningMode = 'week' | 'vak' | 'semester' | 'blok';

export const PLANNING_MODES: readonly PlanningMode[] = ['week', 'vak', 'semester', 'blok'];

const MODES: readonly Segment<PlanningMode>[] = [
  // Geen aantal dagen in de uitleg: een telefoon toont er drie, een tablet vijf of zeven.
  { value: 'week', label: 'Week', accessibilityHint: t('Je lessen, deadlines en VTK-evenementen, enkele dagen naast elkaar.', 'Your classes, deadlines and VTK events, a few days side by side.') },
  { value: 'vak', label: t('Per vak', 'Per course'), accessibilityHint: t('Per vak wat je afvinkte, wat je nog moet inhalen en wat nog komt.', 'Per course what you checked off, what you still need to catch up on and what is still to come.') },
  { value: 'semester', label: 'Semester', accessibilityHint: t('Al je vakken en alle weken van het semester in één raster.', 'All your courses and all weeks of the semester in one grid.') },
  { value: 'blok', label: t('Blok', 'Exams'), accessibilityHint: t('Je examens, en per dag wat je wil doen. Werkt ook zonder lessenrooster.', 'Your exams, and per day what you want to do. Also works without a timetable.') },
];

/**
 * De weergave van de planner: een kleine segmented control met vier delen, onder
 * de tabbladen van Kalender (Glas, eind november 2026; tot dan een witte balk met
 * schaduw onder de gele kop, met de ronde knoppen ernaast).
 *
 * Exporteren en de instellingen staan sindsdien als glazen knoppen in de balk en
 * niet meer naast de weergave: zo krijgen de vier delen de hele breedte, en past
 * "Semester" ook op de smalste telefoon zonder afgebroken te worden.
 */
export function ModePicker({
  mode,
  onChange,
  style,
}: {
  mode: PlanningMode;
  onChange: (mode: PlanningMode) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SegmentedControl
      segments={MODES}
      value={mode}
      onChange={onChange}
      accessibilityLabel={t('Weergave', 'View')}
      size="small"
      style={style}
    />
  );
}
