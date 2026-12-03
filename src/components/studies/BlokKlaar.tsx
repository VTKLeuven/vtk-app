import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppStudyStopResult, AppStudyTask } from '../../api/contract';
import { ACHIEVEMENT_TEXT, buildingFact, buildingName, landmarkLine, landmarkProgress, minutesOf } from '../../blokken/buildings';
import { isNight } from '../../blokken/daylight';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Button, Card } from '../ui';
import { BuildingImage, Coins, LandmarkImage, ProgressBar } from './blokArt';
import { TaskList } from './BlokTaken';

/**
 * Na het stoppen: wat je bouwde, de muntjes regel per regel, en je taken om af te
 * vinken. Is het gebouw af, dan staat het weetje erbij.
 */
export function BlokKlaar({
  result,
  theme,
  onTasks,
  onCity,
  onClose,
}: {
  result: AppStudyStopResult;
  theme: string;
  onTasks: (buildId: string, tasks: AppStudyTask[]) => void;
  onCity: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [tasks, setTasks] = useState(result.tasks ?? []);
  const build = result.build;
  if (!build) return null;

  const name = buildingName(build.building);
  const reward = result.reward;
  const landmark = result.landmark;
  const rows: [string, number][] = reward
    ? [
        [t(`${formatSpan(build.seconds)} gebouwd met je apps op slot`, `${formatSpan(build.seconds)} built with your apps locked`), reward.time],
        [t('Tot het einde gebleven', 'Stayed until the end'), reward.finished],
        [t('Dagdoel gehaald op je reeks', 'Daily goal reached on your streak'), reward.streak],
      ]
    : [];
  const fact = build.completed ? buildingFact(build.building) : null;

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <ScrollView
        style={styles.root}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + SPACING.xl, paddingBottom: insets.bottom + SPACING.xl }]}
      >
        <View style={styles.head}>
          <Text accessibilityRole="header" style={styles.title}>
            {build.completed ? t(`Klaar: ${name}`, `Finished: ${name}`) : t('De werf blijft staan', 'The site stays')}
          </Text>
          <Text style={styles.sub}>
            {build.completed
              ? `${formatSpan(build.seconds)}${build.subject ? t(` aan ${build.subject}`, ` on ${build.subject}`) : ''}`
              : t(
                  `${name}, ${formatSpan(build.seconds)} van ${formatSpan(minutesOf(build.building) * 60)}`,
                  `${name}, ${formatSpan(build.seconds)} of ${formatSpan(minutesOf(build.building) * 60)}`,
                )}
          </Text>
        </View>

        <View style={styles.center}>
          <BuildingImage
            building={build.building}
            progress={build.completed ? 1 : build.seconds / (minutesOf(build.building) * 60)}
            look={{ theme, night: isNight() }}
            width={270}
            crane={!build.completed}
            label={name}
          />
        </View>

        {fact ? <Text style={styles.fact}>{fact}</Text> : null}

        {reward && reward.total > 0 ? (
          <Card style={styles.card}>
            {rows
              .filter(([, amount]) => amount > 0)
              .map(([label, amount]) => (
                <View key={label} style={styles.row}>
                  <Text style={styles.rowText}>{label}</Text>
                  <Coins amount={amount} prefix="+" />
                </View>
              ))}
          </Card>
        ) : null}
        {reward?.capped ? (
          <Text style={styles.note}>
            {t(
              'Na 8 uur op een dag en tussen 1 en 6 uur verdien je geen bakstenen. Ga slapen of eet iets. Je tijd telt wel.',
              'After 8 hours in a day and between 1 and 6 am you earn no bricks. Get some sleep or food. Your time still counts.',
            )}
          </Text>
        ) : reward && reward.total === 0 ? (
          <Text style={styles.note}>
            {t('Bakstenen krijg je voor tijd met je andere apps op slot.', 'You earn bricks for time with your other apps locked.')}
          </Text>
        ) : null}

        {landmark && landmark.added > 0 ? (
          <Card style={landmark.completed ? styles.landmarkDone : styles.achievement}>
            <LandmarkImage landmark={landmark} look={{ theme, night: false }} width={landmark.completed ? 260 : 84} />
            <View style={landmark.completed ? styles.landmarkText : styles.flex}>
              <Text style={styles.cardTitle}>
                {landmark.completed ? t(`${buildingName(landmark.key)} is af`, `${buildingName(landmark.key)} is finished`) : buildingName(landmark.key)}
              </Text>
              {landmark.completed ? (
                <Text style={styles.small}>{buildingFact(landmark.key)}</Text>
              ) : (
                <>
                  <Text style={styles.small}>{`+${formatSpan(landmark.added)}, ${landmarkLine(landmark)}`}</Text>
                  <ProgressBar share={landmarkProgress(landmark)} />
                </>
              )}
            </View>
          </Card>
        ) : null}

        {(result.achievements ?? []).map((key) =>
          ACHIEVEMENT_TEXT[key] ? (
            <Card key={key} style={styles.achievement}>
              <BuildingImage building={ACHIEVEMENT_TEXT[key].building} width={64} />
              <View style={styles.flex}>
                <Text style={styles.small}>{t('Prestatie gehaald', 'Achievement unlocked')}</Text>
                <Text style={styles.cardTitle}>{ACHIEVEMENT_TEXT[key].name}</Text>
              </View>
            </Card>
          ) : null,
        )}

        {tasks.length > 0 ? (
          <Card>
            <Text style={styles.cardTitle}>{t('Wat is er af?', 'What did you finish?')}</Text>
            <TaskList
              tasks={tasks}
              onChange={(next) => {
                setTasks(next);
                onTasks(build.id, next);
              }}
            />
          </Card>
        ) : null}

        <View style={styles.buttons}>
          <Button label={t('Bekijk mijn Leuven', 'See my Leuven')} onPress={onCity} />
          <Button label={t('Sluiten', 'Close')} variant="ghost" onPress={onClose} />
        </View>
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // Het enige volle gele scherm van de app; in het donkere thema zwart, zoals de kop.
  root: { flex: 1, backgroundColor: IS_DARK ? COLORS.paper : COLORS.yellow },
  content: { paddingHorizontal: SPACING.lg, gap: SPACING.lg, flexGrow: 1 },
  head: { gap: 4 },
  title: {
    fontFamily: FONTS.bold,
    fontSize: 32,
    lineHeight: 37,
    letterSpacing: -1.1,
    textAlign: 'center',
    color: IS_DARK ? COLORS.yellow : COLORS.onYellow,
  },
  sub: { ...TYPE.body, textAlign: 'center', color: IS_DARK ? COLORS.body : COLORS.onYellow },
  center: { alignItems: 'center' },
  fact: {
    fontFamily: FONTS.semibold,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    color: IS_DARK ? COLORS.ink : COLORS.onYellow,
    paddingHorizontal: SPACING.md,
  },
  note: { ...TYPE.small, textAlign: 'center', color: IS_DARK ? COLORS.body : COLORS.onYellow, paddingHorizontal: SPACING.md },
  card: { gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 32 },
  rowText: { ...TYPE.body, flex: 1, color: COLORS.body },
  achievement: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  landmarkDone: { alignItems: 'center', gap: SPACING.md },
  landmarkText: { alignItems: 'center', gap: 4 },
  flex: { flex: 1 },
  small: { ...TYPE.small, color: COLORS.muted },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  buttons: { gap: SPACING.sm, marginTop: 'auto' },
});
