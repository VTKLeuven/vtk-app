import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { STUDY_LANDMARKS, studyLandmarkSeconds, type AppStudyLandmark, type AppStudyLandmarkKey, type AppStudyOverview } from '../../api/contract';
import { chooseStudyLandmark } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { buildingName, landmarkLine, landmarkProgress } from '../../blokken/buildings';
import type { Look } from '../../blokken/sprites';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Sheet, SHEET_SIDE } from '../planning/PlanningSheets';
import { Button, Card } from '../ui';
import { LandmarkImage, ProgressBar } from './blokArt';
import { useScreenSize } from '../../layout';

/**
 * De grote bouwwerken (december 2026): de universiteitsbibliotheek, imec, Gasthuisberg, de Oude Markt,
 * het kasteel en het stadhuis. Je kiest er één als doel, en alles wat je daarna studeert telt mee,
 * naast het gewone gebouw van je sessie.
 */

/** "50 tot 250": uit het contract, zodat de zin meeloopt wanneer een prijs verandert. */
const HOURS = t(
  `${Math.min(...STUDY_LANDMARKS.map((landmark) => landmark.hours))} tot ${Math.max(...STUDY_LANDMARKS.map((landmark) => landmark.hours))}`,
  `${Math.min(...STUDY_LANDMARKS.map((landmark) => landmark.hours))} to ${Math.max(...STUDY_LANDMARKS.map((landmark) => landmark.hours))}`,
);

export const LANDMARK_TITLE = t('Groot bouwwerk', 'Landmark');

/** Waar je nu naartoe studeert, of `null`. */
export function currentLandmark(overview: AppStudyOverview): AppStudyLandmark | null {
  return overview.landmarks?.find((landmark) => landmark.key === overview.landmark) ?? null;
}

/** Er is er nog minstens één die je kan bouwen. Een oudere server heeft er geen. */
export function canChooseLandmark(overview: AppStudyOverview): boolean {
  return overview.landmarks?.some((landmark) => !landmark.completed) ?? false;
}

/**
 * Je bouwwerk raakte af en je koos nog geen volgend (28 december 2026, intake #75). Loopt je
 * teller, dan is dit het enige moment waarop Blokken er zelf naar vraagt.
 */
export function finishedLandmark(overview: AppStudyOverview): boolean {
  return !currentLandmark(overview) && canChooseLandmark(overview) && Boolean(overview.landmarks?.some((landmark) => landmark.completed));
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
  const { width } = useScreenSize();
  const [busy, setBusy] = useState(false);
  const tile = Math.floor((Math.min(width, 560) - SHEET_SIDE * 2 - SPACING.sm) / 2);

  const choose = async (key: AppStudyLandmarkKey | null) => {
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
      {/* Wie enkel kwam kijken, moet terug kunnen naar niets (28 december 2026, intake #73). */}
      {overview.landmark ? <Button label={t('Geen bouwwerk', 'No landmark')} variant="ghost" disabled={busy} onPress={() => void choose(null)} /> : null}
    </>
  );
}

/** Op Mijn Leuven: de werf in het groot, hoever ze staat, en kiezen. */
export function LandmarkCard({ overview, look, onChange }: { overview: AppStudyOverview; look: Look; onChange: (next: AppStudyOverview) => void }) {
  const { width } = useScreenSize();
  const [picking, setPicking] = useState(false);
  const landmark = currentLandmark(overview);
  if (!landmark && !canChooseLandmark(overview)) return null;

  return (
    <Card>
      {landmark ? (
        <>
          <View style={styles.center}>
            <LandmarkImage
              landmark={landmark}
              look={{ ...look, night: false }}
              width={Math.min(width - SPACING.lg * 4, 300)}
              crane
              label={t(`${buildingName(landmark.key)} in aanbouw`, `${buildingName(landmark.key)} under construction`)}
            />
          </View>
          <View style={styles.head}>
            <Text style={styles.title}>{buildingName(landmark.key)}</Text>
            <Text style={styles.line}>{landmarkLine(landmark)}</Text>
          </View>
          <ProgressBar share={landmarkProgress(landmark)} />
          <Pressable accessibilityRole="button" onPress={() => setPicking(true)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <Text style={styles.rowTitle}>{t('Ander bouwwerk kiezen', 'Choose another landmark')}</Text>
            <ChevronRight color={COLORS.muted} size={18} />
          </Pressable>
        </>
      ) : (
        <View style={styles.invite}>
          <Text style={styles.title}>{t('Bouw iets groots', 'Build something big')}</Text>
          <Text style={styles.explain}>
            {t(
              `De bib, imec, Gasthuisberg, de Oude Markt, het kasteel of het stadhuis: je studeert er ${HOURS} uur naartoe, sessie na sessie.`,
              `The library, imec, Gasthuisberg, the Oude Markt, the castle or the town hall: ${HOURS} hours of studying, session after session.`,
            )}
          </Text>
          <Button label={t('Kies je bouwwerk', 'Choose your landmark')} onPress={() => setPicking(true)} />
        </View>
      )}
      {picking ? (
        <Sheet visible title={LANDMARK_TITLE} onClose={() => setPicking(false)}>
          <LandmarkPicker overview={overview} onChange={onChange} onDone={() => setPicking(false)} />
        </Sheet>
      ) : null}
    </Card>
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
