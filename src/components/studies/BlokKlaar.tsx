import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STUDY_BUILDINGS, type AppStudyStopResult, type AppStudyTask } from '../../api/contract';
import { chooseStopwatchBuilding } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { AVATARS, EARNED_HOW } from '../../blokken/avatars';
import { ACHIEVEMENT_IN_TIME, ACHIEVEMENT_TEXT, TIER_NAMES, buildingFact, buildingName, landmarkLine, landmarkProgress, minutesOf } from '../../blokken/buildings';
import { BREAK_MINUTES, endBreak, startBreak, useBreakUntil } from '../../blokken/breather';
import { isNight } from '../../blokken/daylight';
import { formatSpan, formatTime } from '../../format';
import { t } from '../../i18n';
import { alertNotificationsOff } from '../../notificationsOff';
import { useApp } from '../../state/app';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Button, Card } from '../ui';
import { AvatarImage, BuildingImage, Choices, Coins, LandmarkImage, ProgressBar } from './blokArt';
import { Instorting } from './BlokInstorting';
import { TaskList } from './BlokTaken';

/**
 * Na het stoppen: wat je bouwde, de muntjes regel per regel, en je taken om af te
 * vinken. Is het gebouw af, dan staat het weetje erbij.
 */
export function BlokKlaar({
  result,
  stopwatch = false,
  locked = [],
  theme,
  onTasks,
  onCity,
  onClose,
}: {
  result: AppStudyStopResult;
  /** Na een stopwatch kies je zelf welk gebouw je tijd werd. */
  stopwatch?: boolean;
  /** Gebouwen die het bestuur dichtzette: die kan je ook hier niet kiezen. */
  locked?: string[];
  theme: string;
  onTasks: (buildId: string, tasks: AppStudyTask[]) => void;
  onCity: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [tasks, setTasks] = useState(result.tasks ?? []);
  const [chosen, setChosen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  if (!result.build) return null;
  const build = chosen ? { ...result.build, building: chosen, completed: true } : result.build;
  // Na een stopwatch: alles wat niet langer duurt dan je zat, het grootste eerst.
  const reachable = stopwatch
    ? STUDY_BUILDINGS.filter((entry) => entry.minutes * 60 <= build.seconds + 10 && !locked.includes(entry.key))
        .map((entry) => entry.key)
        .reverse()
    : [];
  const choose = (key: string) => {
    if (key === build.building || saving) return;
    const previous = chosen;
    setChosen(key);
    setSaving(true);
    chooseStopwatchBuilding(build.id, key)
      .catch((error: unknown) => {
        setChosen(previous);
        Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
      })
      .finally(() => setSaving(false));
  };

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
            {build.completed ? t(`Klaar: ${name}`, `Finished: ${name}`) : t('De werf stort in', 'The site collapses')}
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
          {build.completed ? (
            <BuildingImage building={build.building} progress={1} look={{ theme, night: isNight() }} width={270} label={name} />
          ) : (
            // Te vroeg gestopt: de werf schudt en de bovenste stukken vallen eraf (`BlokInstorting.tsx`).
            <Instorting width={270} progress={build.seconds / (minutesOf(build.building) * 60)}>
              <BuildingImage
                building={build.building}
                progress={build.seconds / (minutesOf(build.building) * 60)}
                look={{ theme, night: isNight() }}
                width={270}
                crane
                label={t(`De werf van ${name} stort in`, `The site of ${name} collapses`)}
              />
            </Instorting>
          )}
        </View>
        {build.completed ? null : (
          <Text style={styles.note}>
            {t(
              'Je stopte voor het einde. Wat er stond, blijft in je stad, en je tijd telt. Werk een gebouw af voor het hele gebouw en de bakstenen voor het einde.',
              'You stopped before the end. What was standing stays in your city, and your time counts. Finish a building for the whole building and the bricks for finishing.',
            )}
          </Text>
        )}

        {reachable.length > 1 ? (
          <View style={styles.choose}>
            <Text style={styles.chooseTitle}>{t('Kies je gebouw', 'Choose your building')}</Text>
            <Text style={styles.note}>
              {t(
                `Met een stopwatch kies je zelf wat ${formatSpan(build.seconds)} wordt: alles wat niet langer duurt. Je bakstenen blijven gelijk.`,
                `With a stopwatch you choose what ${formatSpan(build.seconds)} becomes: anything that takes no longer. Your bricks stay the same.`,
              )}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chooseRow}>
              {reachable.map((key) => {
                const active = key === build.building;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: active, disabled: saving }}
                    accessibilityLabel={`${buildingName(key)}, ${formatSpan(minutesOf(key) * 60)}`}
                    onPress={() => choose(key)}
                    style={({ pressed }) => [styles.chooseTile, active && styles.chooseTileOn, pressed && styles.pressed]}
                  >
                    <BuildingImage building={key} width={72} look={{ theme, night: false }} />
                    <Text style={styles.chooseName} numberOfLines={1}>
                      {buildingName(key)}
                    </Text>
                    <Text style={styles.small}>{formatSpan(minutesOf(key) * 60)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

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
                <Text style={styles.small}>{t('Prestatie gehaald, brons', 'Achievement unlocked, bronze')}</Text>
                <Text style={styles.cardTitle}>{ACHIEVEMENT_TEXT[key].name}</Text>
              </View>
            </Card>
          ) : null,
        )}
        {(result.tiers ?? []).map(({ key, tier, target }) =>
          ACHIEVEMENT_TEXT[key] ? (
            <Card key={`${key}:${tier}`} style={styles.achievement}>
              <BuildingImage building={ACHIEVEMENT_TEXT[key].building} width={64} />
              <View style={styles.flex}>
                <Text style={styles.small}>{t(`Prestatie gehaald, ${TIER_NAMES[tier].toLowerCase()}`, `Achievement unlocked, ${TIER_NAMES[tier].toLowerCase()}`)}</Text>
                <Text style={styles.cardTitle}>
                  {ACHIEVEMENT_TEXT[key].named(ACHIEVEMENT_IN_TIME.has(key) ? Math.round(target / 3600) : target, tier)}
                </Text>
              </View>
            </Card>
          ) : null,
        )}
        {(result.earned ?? []).map((key) =>
          AVATARS[key] ? (
            <Card key={`avatar:${key}`} style={styles.achievement}>
              <AvatarImage avatar={key} size={64} />
              <View style={styles.flex}>
                <Text style={styles.small}>{t('Nieuwe avatar verdiend', 'New avatar earned')}</Text>
                <Text style={styles.cardTitle}>{AVATARS[key].name}</Text>
                <Text style={styles.small}>{EARNED_HOW[key] ?? ''}</Text>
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

        <BreakCard subject={build.subject} />

        <View style={styles.buttons}>
          <Button label={t('Bekijk mijn Leuven', 'See my Leuven')} onPress={onCity} />
          <Button label={t('Sluiten', 'Close')} variant="ghost" onPress={onClose} />
        </View>
      </ScrollView>
    </Modal>
  );
}

/** Even pauze, met een melding als ze voorbij is. Nog eens tikken op je keuze stopt ze. */
function BreakCard({ subject }: { subject: string | null }) {
  const { locale } = useApp();
  const until = useBreakUntil();
  const [minutes, setMinutes] = useState<number | null>(null);
  const choose = (next: number | null) => {
    if (next === null || next === minutes) {
      setMinutes(null);
      endBreak();
      return;
    }
    setMinutes(next);
    void startBreak(next, subject).then((allowed) => {
      if (!allowed) alertNotificationsOff();
    });
  };
  const time = formatTime(new Date(until).toISOString(), locale);
  return (
    <Card style={styles.card}>
      <Text style={styles.cardTitle}>{t('Even pauze?', 'Take a break?')}</Text>
      <Choices
        value={minutes}
        options={BREAK_MINUTES.map((value) => ({ value: value as number | null, label: `${value} min` }))}
        onChange={choose}
      />
      <Text style={styles.small}>
        {minutes === null
          ? t('Je krijgt een melding als ze voorbij is.', 'You get a notification when it is over.')
          : t(`Tot ${time}. Je vak staat straks weer klaar.`, `Until ${time}. Your course will be ready when you return.`)}
      </Text>
    </Card>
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
  choose: { gap: SPACING.sm },
  chooseTitle: { ...TYPE.cardTitle, textAlign: 'center', color: IS_DARK ? COLORS.ink : COLORS.onYellow },
  chooseRow: { gap: SPACING.sm, paddingHorizontal: 2 },
  chooseTile: {
    width: 104,
    alignItems: 'center',
    gap: 2,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  chooseTileOn: { borderColor: COLORS.strong },
  chooseName: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.ink },
  pressed: { opacity: 0.6 },
});
