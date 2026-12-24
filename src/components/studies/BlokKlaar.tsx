import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react-native';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { STUDY_RUIN_CLEAR_PRICE, studyBuildingsFor, type AppPlanning, type AppStudyStopResult, type AppStudyTask } from '../../api/contract';
import { chooseOvertimeBuilding, chooseStopwatchBuilding, fetchStudyCollection, setStudySittingSubject } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { AVATARS, EARNED_HOW } from '../../blokken/avatars';
import { ACHIEVEMENT_IN_TIME, ACHIEVEMENT_TEXT, TIER_NAMES, buildingFact, buildingName, buildingSpan, landmarkLine, landmarkProgress, minutesOf } from '../../blokken/buildings';
import { BREAK_MINUTES, endBreak, startBreak, useBreakUntil } from '../../blokken/breather';
import { LEFT_OFF_LENGTH, leftOffOf, saveLeftOff, useLeftOff } from '../../blokken/leftOff';
import { darkness } from '../../blokken/daylight';
import { switchedSubject } from '../../blokken/sessionTasks';
import { addDays, shortDay } from '../../planning/grid';
import { nowInLeuven } from '../../planning/now';
import { lookAt } from '../../blokken/sprites';
import { formatSpan, formatTime } from '../../format';
import { t } from '../../i18n';
import { useKeyboardInset } from '../../keyboard';
import { alertNotificationsDenied } from '../../localNotifications';
import { useApp } from '../../state/app';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Button, Card } from '../ui';
import { useRevealFocused } from '../planning/PlanningSheets';
import { AvatarImage, BuildingImage, Choices, Coins, LandmarkImage, ProgressBar } from './blokArt';
import { Instorting } from './BlokInstorting';
import { TaskList } from './BlokTaken';
import { SubjectPicker } from './BlokVak';

/**
 * Na het stoppen: wat je bouwde, de muntjes regel per regel, en je taken om af te
 * vinken. Is het gebouw af, dan staat het weetje erbij.
 *
 * **Overuren worden een gebouw** (december 2026, op vraag van een gebruiker): zat je na
 * een timer of pomodoro langer door dan het gebouw duurde, dan kies je hier wat die extra
 * tijd wordt, zoals na een stopwatch (`{ overtime }` op `PATCH /studeren/sessies/:id`).
 * Het tweede gebouw levert geen bakstenen op: die kwamen al voor de tijd.
 */
export function BlokKlaar({
  result,
  stopwatch = false,
  locked = [],
  secret,
  theme,
  subjects,
  planning,
  onTasks,
  onSubject,
  onTomorrow,
  nextDay,
  onCity,
  onClose,
}: {
  result: AppStudyStopResult;
  /** Na een stopwatch kies je zelf welk gebouw je tijd werd. */
  stopwatch?: boolean;
  /** Gebouwen die het bestuur dichtzette: die kan je ook hier niet kiezen. */
  locked?: string[];
  /** De verborgen gebouwen die jij mag bouwen (`secretBuildings` van het overzicht). */
  secret?: string[];
  theme: string;
  /** Je vakken en je rooster, om achteraf nog een vak te kiezen als je het vergat. */
  subjects: string[];
  planning: AppPlanning | null;
  onTasks: (buildId: string, tasks: AppStudyTask[]) => void;
  /** Je koos hier pas je vak, of het bewaren mislukte en het staat weer zoals het was. */
  onSubject: (buildId: string, subject: string) => void;
  /** Een open taak op morgen zetten in je blokkalender; ontbreekt zonder blokkalender. */
  onTomorrow?: (buildId: string, text: string) => Promise<boolean>;
  /** Waar `onTomorrow` ze zet: morgen, of de eerste dag die niet vrij is. */
  nextDay: string;
  onCity: () => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  // Een Modal schuift niet zelf op voor het klavier; de scroll wordt dan korter en toont het veld.
  const keyboard = useKeyboardInset();
  const [scrollRef, onScrollLayout, onScroll] = useRevealFocused(keyboard);
  const [tasks, setTasks] = useState(result.tasks ?? []);
  const [chosen, setChosen] = useState<string | null>(null);
  const [extra, setExtra] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // Vergat je een vak te kiezen, dan kies je het hier nog (16 december 2026); later kan het ook
  // bij die keer in je statistieken. Het blijft staan, ook nadat je er een koos.
  const [askSubject] = useState(() => !result.build?.subject?.trim());
  const [subject, setSubject] = useState(result.build?.subject?.trim() ?? '');
  const [picking, setPicking] = useState(false);
  // Per taak: onderweg naar morgen, of al daar.
  const [moved, setMoved] = useState<Record<string, 'busy' | 'done'>>({});
  const subjectRef = useRef(subject);
  const savedSubject = useRef(subject);
  // Wat je intikte onder "Waar ben je gebleven?"; null zolang je er niets aan deed.
  const leftOff = useLeftOff();
  const [left, setLeft] = useState<string | null>(null);
  // Ook als ref: mislukt het wisselen van vak na tien seconden, dan telt wat je intussen typte.
  const leftRef = useRef<string | null>(null);
  // Wat er bij dit vak stond voor je iets intikte: kies je toch een ander vak, dan komt dat terug.
  const leftBefore = useRef('');
  // Hoe vaak je elk gebouw al had, zodat je bij een keuze ziet wat nieuw is (16 december 2026: een
  // lid had na een stopwatch twee keer hetzelfde, zonder het te weten). Zonder antwoord staat er niets.
  const [had, setHad] = useState<Map<string, number> | null>(null);
  const choosing = stopwatch || Boolean(result.build?.completed);
  const firstBuilding = result.build?.building ?? null;
  useEffect(() => {
    if (!choosing) return;
    let live = true;
    fetchStudyCollection()
      .then((collection) => {
        if (!live) return;
        // De verzameling telt dit gebouw al mee, onder wat de server eerst koos.
        setHad(
          new Map(
            collection.buildings.map((entry) => [entry.key, Math.max(0, entry.count - (entry.key === firstBuilding ? 1 : 0))]),
          ),
        );
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [choosing, firstBuilding]);
  if (!result.build) return null;
  const build = chosen ? { ...result.build, building: chosen, completed: true } : result.build;
  // Na een stopwatch: alles wat niet langer duurt dan je zat, het grootste eerst.
  const reachable = stopwatch
    ? studyBuildingsFor(secret).filter((entry) => entry.minutes * 60 <= build.seconds + 10 && !locked.includes(entry.key))
        .map((entry) => entry.key)
        .reverse()
    : [];
  // Na een timer of pomodoro die af is: wat de tijd na het einde nog kan worden.
  const overtime = !stopwatch && build.completed ? build.seconds - minutesOf(build.building) * 60 : 0;
  const spare =
    overtime > 0
      ? studyBuildingsFor(secret).filter((entry) => entry.minutes * 60 <= overtime + 10 && !locked.includes(entry.key))
          .map((entry) => entry.key)
          .reverse()
      : [];
  const chooseExtra = (key: string) => {
    if (saving) return;
    const previous = extra;
    // Nog eens op hetzelfde tikken, geeft de tijd terug aan het eerste gebouw.
    const next = key === extra ? null : key;
    setExtra(next);
    setSaving(true);
    chooseOvertimeBuilding(build.id, next)
      .catch((error: unknown) => {
        setExtra(previous);
        Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
      })
      .finally(() => setSaving(false));
  };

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

  const pickSubject = (value: string) => {
    subjectRef.current = value;
    setSubject(value);
  };
  /** Elke letter meteen: wie de app hierna wegveegt, is niets kwijt. */
  const writeLeft = (text: string) => {
    if (leftRef.current === null) leftBefore.current = leftOffOf(subject) ?? '';
    leftRef.current = text;
    setLeft(text);
    saveLeftOff(subject, text);
  };
  const moveLeft = (from: string, to: string) => {
    if (leftRef.current === null) return;
    saveLeftOff(from, leftBefore.current);
    leftBefore.current = leftOffOf(to) ?? '';
    saveLeftOff(to, leftRef.current);
  };
  const doneSubject = () => {
    setPicking(false);
    const next = subjectRef.current.trim();
    if (next === savedSubject.current) return;
    const previous = savedSubject.current;
    savedSubject.current = next;
    moveLeft(previous, next);
    onSubject(build.id, next);
    setStudySittingSubject(build.id, next).catch((error: unknown) => {
      savedSubject.current = previous;
      moveLeft(next, previous);
      pickSubject(previous);
      onSubject(build.id, previous);
      Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
    });
  };

  /** Sluiten terwijl je nog een vak aan het intikken was: dat vak telt, een leeggemaakt veld niet. */
  const leave = (next: () => void) => {
    if (picking && subjectRef.current.trim()) doneSubject();
    next();
  };

  const later = nextDay === addDays(nowInLeuven().date, 1) ? null : shortDay(nextDay);
  const name = buildingName(build.building);
  const reward = result.reward;
  const landmark = result.landmark;
  const rows: [string, number][] = reward
    ? [
        [t(`${buildingSpan(build.building, build.seconds)} gebouwd met je apps op slot`, `${buildingSpan(build.building, build.seconds)} built with your apps locked`), reward.time],
        [t('Tot het einde gebleven', 'Stayed until the end'), reward.finished],
        [t('Dagdoel gehaald op je reeks', 'Daily goal reached on your streak'), reward.streak],
      ]
    : [];
  const fact = build.completed ? buildingFact(build.building) : null;

  return (
    <Modal visible animationType="slide" onRequestClose={() => leave(onClose)} statusBarTranslucent>
      <ScrollView
        ref={scrollRef}
        style={[styles.root, { marginBottom: keyboard }]}
        keyboardShouldPersistTaps="handled"
        onLayout={onScrollLayout}
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + SPACING.xl, paddingBottom: insets.bottom + SPACING.xl }]}
      >
        <View style={styles.head}>
          <Text accessibilityRole="header" style={styles.title}>
            {build.completed ? t(`Klaar: ${name}`, `Finished: ${name}`) : t('De werf stort in', 'The site collapses')}
          </Text>
          <Text style={styles.sub}>
            {build.completed
              ? `${buildingSpan(build.building, build.seconds)}${
                  // Wisselde je onderweg van vak, dan is niet alles van het laatste.
                  subject ? (switchedSubject(build.id) ? t(`, het laatst aan ${subject}`, `, last on ${subject}`) : t(` aan ${subject}`, ` on ${subject}`)) : ''
                }`
              : t(
                  `${name}, ${buildingSpan(build.building, build.seconds)} van ${buildingSpan(build.building)}`,
                  `${name}, ${buildingSpan(build.building, build.seconds)} of ${buildingSpan(build.building)}`,
                )}
          </Text>
        </View>

        <View style={styles.center}>
          {build.completed ? (
            <BuildingImage building={build.building} progress={1} look={lookAt(theme, darkness())} width={270} label={name} />
          ) : (
            // Te vroeg gestopt: de werf schudt, de bovenste stukken vallen eraf en wat overblijft, is
            // de ruïne die op je eiland komt (`BlokInstorting.tsx`).
            <Instorting
              width={270}
              progress={build.seconds / (minutesOf(build.building) * 60)}
              after={
                <BuildingImage
                  building={build.building}
                  progress={build.seconds / (minutesOf(build.building) * 60)}
                  look={lookAt(theme, darkness())}
                  width={270}
                  ruin
                />
              }
            >
              <BuildingImage
                building={build.building}
                progress={build.seconds / (minutesOf(build.building) * 60)}
                look={lookAt(theme, darkness())}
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
              `Je stopte voor het einde. Afmaken kan niet meer: wat er stond, ligt nu als ruïne op je eiland, en je tijd telt gewoon. Op Mijn Leuven ruim je ze voor ${STUDY_RUIN_CLEAR_PRICE} bakstenen. Werk een gebouw af voor het hele gebouw en de bakstenen voor het einde.`,
              `You stopped before the end. It can no longer be finished: what was standing is now a ruin on your island, and your time still counts. Clear it on My Leuven for ${STUDY_RUIN_CLEAR_PRICE} bricks. Finish a building for the whole building and the bricks for finishing.`,
            )}
          </Text>
        )}

        {askSubject ? (
          <View style={styles.choose}>
            <Text style={styles.chooseTitle}>{t('Waaraan werkte je?', 'What were you working on?')}</Text>
            {picking ? (
              <Card>
                <SubjectPicker value={subject} onChange={pickSubject} subjects={subjects} planning={planning} onDone={doneSubject} />
              </Card>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={subject ? t(`Vak: ${subject}. Tik om te wijzigen`, `Course: ${subject}. Tap to change`) : t('Vak kiezen', 'Choose a course')}
                onPress={() => setPicking(true)}
                style={({ pressed }) => [styles.subjectPill, pressed && styles.pressed]}
              >
                <Text style={styles.subjectText} numberOfLines={1}>
                  {subject || t('Vak kiezen', 'Choose a course')}
                </Text>
                <ChevronDown color={COLORS.muted} size={17} />
              </Pressable>
            )}
          </View>
        ) : null}

        {reachable.length > 1 ? (
          <View style={styles.choose}>
            <Text style={styles.chooseTitle}>{t('Kies je gebouw', 'Choose your building')}</Text>
            <Text style={styles.note}>
              {t(
                `Met een stopwatch kies je zelf wat ${formatSpan(build.seconds)} wordt: alles wat niet langer duurt. Je bakstenen blijven gelijk.`,
                `With a stopwatch you choose what ${formatSpan(build.seconds)} becomes: anything that takes no longer. Your bricks stay the same.`,
              )}
            </Text>
            <BuildingChoice options={reachable} value={build.building} had={had} saving={saving} theme={theme} onPick={choose} />
          </View>
        ) : null}

        {spare.length > 0 ? (
          <View style={styles.choose}>
            <Text style={styles.chooseTitle}>
              {t(`Je zat ${formatSpan(overtime)} langer`, `You stayed ${formatSpan(overtime)} longer`)}
            </Text>
            <Text style={styles.note}>
              {extra
                ? t(
                    `Je overuren worden ${buildingName(extra)}, als tweede gebouw op je eiland. Tik nog eens om de tijd terug te geven aan ${name}.`,
                    `Your extra time becomes ${buildingName(extra)}, a second building on your island. Tap it again to give the time back to ${name}.`,
                  )
                : t(
                    'Maak er nog een gebouw van: alles wat niet langer duurt. Je bakstenen blijven gelijk.',
                    'Make it another building: anything that takes no longer. Your bricks stay the same.',
                  )}
            </Text>
            <BuildingChoice options={spare} value={extra} had={had} saving={saving} theme={theme} onPick={chooseExtra} />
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
              right={(task) => {
                if (!onTomorrow || task.done) return null;
                if (moved[task.text] === 'done') return <Text style={styles.small}>{later ? t(`Staat op ${later}`, `Set for ${later}`) : t('Staat op morgen', 'Set for tomorrow')}</Text>;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={later ? t(`${task.text} naar ${later}`, `Move ${task.text} to ${later}`) : t(`${task.text} naar morgen`, `Move ${task.text} to tomorrow`)}
                    disabled={moved[task.text] === 'busy'}
                    hitSlop={6}
                    onPress={() => {
                      setMoved((current) => ({ ...current, [task.text]: 'busy' }));
                      void onTomorrow(build.id, task.text).then((ok) =>
                        setMoved(({ [task.text]: _, ...rest }) => (ok ? { ...rest, [task.text]: 'done' } : rest)),
                      );
                    }}
                    style={({ pressed }) => [styles.tomorrow, (pressed || moved[task.text] === 'busy') && styles.pressed]}
                  >
                    <Text style={styles.tomorrowText}>{later ? t(`Naar ${later}`, `To ${later}`) : t('Naar morgen', 'To tomorrow')}</Text>
                  </Pressable>
                );
              }}
            />
          </Card>
        ) : null}

        {subject && !picking ? <LeftOffCard subject={subject} text={left ?? leftOff(subject) ?? ''} onChange={writeLeft} /> : null}

        <BreakCard subject={build.subject} />

        <View style={styles.buttons}>
          <Button label={t('Bekijk mijn Leuven', 'See my Leuven')} onPress={() => leave(onCity)} />
          <Button label={t('Sluiten', 'Close')} variant="ghost" onPress={() => leave(onClose)} />
        </View>
      </ScrollView>
    </Modal>
  );
}

/** Eén regel voor de volgende keer: bij dit vak staat ze er dan weer (`src/blokken/leftOff.ts`). */
function LeftOffCard({ subject, text, onChange }: { subject: string; text: string; onChange: (text: string) => void }) {
  return (
    <Card style={styles.card}>
      <Text style={styles.cardTitle}>{t('Waar ben je gebleven?', 'Where did you leave off?')}</Text>
      <TextInput
        value={text}
        onChangeText={onChange}
        placeholder={t('Bijvoorbeeld H4, oefening 12', 'For example ch. 4, exercise 12')}
        placeholderTextColor={COLORS.muted}
        accessibilityLabel={t('Waar ben je gebleven?', 'Where did you leave off?')}
        maxLength={LEFT_OFF_LENGTH}
        returnKeyType="done"
        style={styles.input}
      />
      <Text style={styles.small}>
        {t(`Dit zie je terug als je verdergaat aan ${subject}.`, `You will see this when you continue with ${subject}.`)}
      </Text>
    </Card>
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
      if (!allowed && Platform.OS !== 'web') alertNotificationsDenied();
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
          ? Platform.OS === 'web'
            ? t('Je vak staat straks weer klaar.', 'Your course will be ready when you return.')
            : t('Je krijgt een melding als ze voorbij is.', 'You get a notification when it is over.')
          : t(`Tot ${time}. Je vak staat straks weer klaar.`, `Until ${time}. Your course will be ready when you return.`)}
      </Text>
    </Card>
  );
}

/** Gebouwen om uit te kiezen, als tegels naast elkaar: na een stopwatch, of voor je overuren. */
function BuildingChoice({
  options,
  value,
  had,
  saving,
  theme,
  onPick,
}: {
  options: string[];
  value: string | null;
  /** Hoe vaak je elk gebouw al had, of null zolang dat niet bekend is. */
  had: Map<string, number> | null;
  saving: boolean;
  theme: string;
  onPick: (key: string) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chooseRow}>
      {options.map((key) => {
        const active = key === value;
        const count = had ? (had.get(key) ?? 0) : null;
        const owned =
          count === null ? null : count === 0 ? t('Nieuw', 'New') : t(`Heb je al ${count}×`, `You have ${count}`);
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked: active, disabled: saving }}
            accessibilityLabel={[buildingName(key), buildingSpan(key), owned].filter(Boolean).join(', ')}
            onPress={() => onPick(key)}
            style={({ pressed }) => [styles.chooseTile, active && styles.chooseTileOn, pressed && styles.pressed]}
          >
            <View style={styles.chooseImage}>
              <BuildingImage building={key} width={72} look={{ theme, night: false }} />
            </View>
            <Text style={styles.chooseName} numberOfLines={2}>
              {buildingName(key)}
            </Text>
            <Text style={styles.small}>{buildingSpan(key)}</Text>
            {owned ? (
              <View style={[styles.owned, count === 0 && styles.ownedNew]}>
                <Text style={[styles.ownedText, count === 0 && styles.ownedNewText]} numberOfLines={1}>
                  {owned}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Het enige volle gele scherm van de app; in het donkere thema zwart, zoals de kop.
  root: { flex: 1, backgroundColor: IS_DARK ? COLORS.paper : COLORS.yellow },
  // Op een breed scherm een kolom in het midden, geen knoppen van een meter.
  content: { paddingHorizontal: SPACING.lg, gap: SPACING.lg, flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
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
  // Zijn het er maar een paar, dan staan ze in het midden, zoals de rest van het scherm.
  chooseRow: { gap: SPACING.sm, paddingHorizontal: 2, flexGrow: 1, justifyContent: 'center' },
  // Elk gebouw is anders hoog: het staat onderaan, zodat de namen op één lijn blijven.
  chooseImage: { flex: 1, justifyContent: 'flex-end' },
  chooseTile: {
    width: 120,
    alignItems: 'center',
    gap: 2,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  chooseTileOn: { borderColor: COLORS.strong },
  chooseName: { fontFamily: FONTS.semibold, fontSize: 13, textAlign: 'center', color: COLORS.ink },
  subjectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    maxWidth: '100%',
    minHeight: 44,
    paddingLeft: 18,
    paddingRight: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
  },
  subjectText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  owned: { marginTop: 2, paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  ownedNew: { backgroundColor: COLORS.selected },
  ownedText: { fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.muted },
  ownedNewText: { color: COLORS.onSelectedAccent },
  input: {
    ...TYPE.body,
    color: COLORS.ink,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: 46,
  },
  tomorrow: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 12, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  tomorrowText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },
  pressed: { opacity: 0.6 },
});
