import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { studyLandmarkSeconds, type AppStudyLandmark, type AppStudyLandmarkKey, type AppStudyOverview } from '../../api/contract';
import { chooseStudyLandmark } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { buildingName, landmarkLine } from '../../blokken/buildings';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { SHEET_SIDE } from '../planning/PlanningSheets';
import { LandmarkImage } from './blokArt';

/**
 * De grote bouwwerken (december 2026): de universiteitsbibliotheek, imec, Gasthuisberg, de Oude Markt,
 * het kasteel en het stadhuis. Je kiest er één als doel, en alles wat je daarna studeert telt mee,
 * naast het gewone gebouw van je sessie.
 */

export const LANDMARK_TITLE = t('Groot bouwwerk', 'Landmark');

/** Waar je nu naartoe studeert, of `null`. */
export function currentLandmark(overview: AppStudyOverview): AppStudyLandmark | null {
  return overview.landmarks?.find((landmark) => landmark.key === overview.landmark) ?? null;
}

/** Er is er nog minstens één die je kan bouwen. Een oudere server heeft er geen. */
export function canChooseLandmark(overview: AppStudyOverview): boolean {
  return overview.landmarks?.some((landmark) => !landmark.completed) ?? false;
}

/** De grote bouwwerken om uit te kiezen, met hoeveel uur elk vraagt en hoever je al staat. */
export function LandmarkPicker({
  overview,
  onChange,
  onDone,
}: {
  overview: AppStudyOverview;
  onChange: (next: AppStudyOverview) => void;
  onDone: () => void;
}) {
  const { width } = useWindowDimensions();
  const [busy, setBusy] = useState(false);
  const tile = Math.floor((Math.min(width, 560) - SHEET_SIDE * 2 - SPACING.sm) / 2);

  const choose = async (key: AppStudyLandmarkKey) => {
    if (key === overview.landmark) return onDone();
    setBusy(true);
    try {
      onChange(await chooseStudyLandmark(key));
      onDone();
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
      setBusy(false);
    }
  };

  return (
    <>
      <Text style={styles.explain}>
        {t(
          'Alles wat je vanaf nu studeert, telt mee. Wissel je, dan houdt het vorige zijn uren.',
          'Everything you study from now on counts. If you switch, the previous one keeps its hours.',
        )}
      </Text>
      <View style={styles.grid} accessibilityRole="radiogroup">
        {(overview.landmarks ?? []).map((landmark) => {
          const active = landmark.key === overview.landmark;
          const goal = formatSpan(studyLandmarkSeconds(landmark.key) ?? 0);
          const line = landmark.seconds > 0 ? landmarkLine(landmark) : goal;
          return (
            <Pressable
              key={landmark.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: active, disabled: busy || landmark.completed }}
              accessibilityLabel={`${buildingName(landmark.key)}, ${line}`}
              disabled={busy || landmark.completed}
              onPress={() => void choose(landmark.key)}
              style={({ pressed }) => [styles.tile, { width: tile }, active && styles.tileOn, (pressed || busy) && styles.pressed]}
            >
              {/* Afgewerkt getekend: dit is waar je voor kiest. */}
              <LandmarkImage landmark={{ ...landmark, completed: true }} width={tile - 24} />
              <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                {buildingName(landmark.key)}
              </Text>
              <Text style={styles.line}>{line}</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  explain: { ...TYPE.body, color: COLORS.body },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  tile: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    padding: 10,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  tileOn: { borderColor: COLORS.yellow },
  name: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  line: { ...TYPE.small, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  center: { alignItems: 'center', marginBottom: SPACING.md },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: SPACING.md, marginBottom: SPACING.sm },
  title: { ...TYPE.cardTitle, color: COLORS.ink, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 52, marginTop: SPACING.xs },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  invite: { gap: SPACING.sm },
  pressed: { opacity: 0.6 },
});
