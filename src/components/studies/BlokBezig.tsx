import { ChevronDown, Lock, LockOpen, Pause, Play, SkipForward, Square } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';

import { isSecretStudyBuilding, type AppPlanning, type AppStudyOverview, type AppStudySession, type AppStudyTask } from '../../api/contract';
import { buildingName, buildingSpan } from '../../blokken/buildings';
import { countedSince, liveBuild, nextBuilding, type LiveBuild } from '../../blokken/clock';
import { TOTAL_CLOCK_PREF } from '../../blokken/totalClock';
import { skyColor, useDarkness } from '../../blokken/daylight';
import { themeToday } from '../../blokken/kerst';
import { useNewYear } from '../../blokken/middernacht';
import { lookAt } from '../../blokken/sprites';
import { CAN_LOCK, missingPermissions, setFocusChoice } from '../../focus';
import { t } from '../../i18n';
import { useHeadFrame, useScreenSize } from '../../layout';
import { getPref } from '../../storage';
import { IS_DARK, IS_NAVY } from '../../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Sheet } from '../planning/PlanningSheets';
import { CardList } from '../ui';
import { BuildingImage } from './blokArt';
import { CANNOT_LOCK, LockLine, lockRequired } from './BlokSlot';
import { TaskList } from './BlokTaken';
import { SubjectPicker } from './BlokVak';
import { DENNEN_WERF, KerstHeuvel, KerstLucht, KERST_LOOK, KERST_NACHT } from './BlokWerfKerst';
import { FocusSheet } from './FocusSheet';
import { useShowClock, Vuurwerk, VuurwerkRuimte } from './Middernacht';

/** "54:12", en "1:04:12" boven het uur. Met `inMinutes` lopen de minuten door: "64:12". */
export function shortClock(seconds: number, inMinutes = false): string {
  const safe = Math.max(0, Math.floor(seconds));
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = inMinutes ? 0 : Math.floor(safe / 3600);
  const minutes = Math.floor(safe / 60) - hours * 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(safe % 60)}` : `${minutes}:${pad(safe % 60)}`;
}

/**
 * Zoveel lucht komt er op oudejaarsnacht boven de werf bij, voor het vuurwerk (`Middernacht.tsx`). `height` is
 * zonder de randen van het toestel. Op een klein scherm komt er niets bij: Pauze en Stoppen blijven boven
 * de tabbalk staan.
 */
const fireworksRoom = (height: number) => Math.min(116, Math.max(0, height - 680));
/** De bovenkant van de werf ligt zo diep onder de ronde hoeken van de kop. */
const UNDER_HEAD = 32;

/**
 * De werf: je gebouw in aanbouw op het vlak onder de kop, met de klok eronder. Na
 * zonsondergang is het vlak donker en branden de lichten.
 */
export function BlokBezig({
  overview,
  session,
  lockedHere,
  elapsed,
  busy,
  onLock,
  onPause,
  onSkipBreak,
  onStop,
  onAsking,
  onTasks,
  planning,
  onSubject,
  footer,
  away,
  kerst = false,
}: {
  overview: AppStudyOverview;
  session: AppStudySession;
  /** Of het slot op dit toestel nu echt actief is (`isLockedHere`). */
  lockedHere: boolean;
  /** Seconden sinds het laatste antwoord van de server. */
  elapsed: number;
  busy: boolean;
  onLock: () => void;
  onPause: () => void;
  onSkipBreak: () => void;
  onStop: () => void;
  /** Of er gevraagd wordt of je zeker wilt stoppen: daar mag niets overheen vallen. */
  onAsking: (asking: boolean) => void;
  onTasks: (buildId: string, tasks: AppStudyTask[]) => void;
  /** Je lessenrooster, voor de vakken in het blad; null zonder. */
  planning: AppPlanning | null;
  /** Van vak wisselen zonder te stoppen; de tijd tot nu blijft bij het vorige vak. */
  onSubject: (subject: string) => void;
  /** Je groep en Mijn Leuven, elk als rij onder je taken. */
  footer?: React.ReactNode;
  /**
   * De vraag of je je timer vergat (`BlokVergeten`), wanneer de sessie daarop wacht
   * (`session.awaySince`). Ze staat dan in de plaats van de klok en de knoppen.
   */
  away?: React.ReactNode;
  /** De kerstperiode (`src/kerst.ts`): de werf in de sneeuw, met de klok erin (`BlokWerfKerst`). */
  kerst?: boolean;
}) {
  const [focusSheet, setFocusSheet] = useState(false);
  const [showTasks, setShowTasks] = useState(false);
  const [subjectSheet, setSubjectSheet] = useState(false);
  // Het blad meldt elke letter die je tikt; pas bij het sluiten gaat het vak naar de server.
  const [draft, setDraft] = useState('');
  const draftRef = useRef('');
  const subject = session.subject?.trim() ?? '';
  const tasks = session.build?.tasks ?? [];
  const dusk = useDarkness();
  // Breed is de kop een kaart met lucht errond; de werf eronder is dan even breed.
  const frame = useHeadFrame();
  const live = liveBuild(session, elapsed);
  const required = lockRequired(overview);
  const resting = Boolean(live?.pomodoro?.resting) && !session.paused;
  // Een pauze telt niet door, dus een gebouw met een doel raakt dan niet af. Blijft de app
  // drie uur stil (`STUDY_AWAY_SECONDS` op de site), dan sluit de server de sessie en is de
  // werf een ruïne. Een lid verloor zo zijn gebouw zonder het te weten; zeg het dus hier.
  const fragile = session.paused && Boolean(session.build?.targetSeconds) && Boolean(live && !live.finished);
  // In het navy thema is het vlak altijd navy, zodat het één geheel is met de kop. Anders volgt
  // het de zon: geel overdag, een gloed en paars bij zonsondergang, en navy 's nachts.
  const site = IS_DARK || IS_NAVY ? COLORS.band : skyColor(COLORS.yellow, COLORS.band, dusk);
  // Oudejaarsnacht: wie dan blokt, kijkt hier, dus het vuurwerk hangt ook boven de werf.
  const newYear = useNewYear();
  const still = useReducedMotion();
  const fireworks = newYear.phase !== 'off';
  const showClock = useShowClock(newYear, fireworks && !still);
  const [siteWidth, setSiteWidth] = useState(0);
  const insets = useSafeAreaInsets();
  const room = fireworksRoom(useScreenSize().height - insets.top - insets.bottom);
  const { big, line } = clockText(session, live, elapsed);
  // Intake #48 (21 december 2026): hoeveel je vandaag in totaal al studeerde, als je dat aanzette.
  // `todaySeconds` telt de lopende sessie mee tot het antwoord van de server; de rest telt hier.
  const today = getPref(TOTAL_CLOCK_PREF) === '1' ? overview.todaySeconds + countedSince(session, elapsed) : null;

  const chooseDraft = (value: string) => {
    draftRef.current = value;
    setDraft(value);
  };
  const openSubjects = () => {
    chooseDraft(subject);
    setSubjectSheet(true);
  };
  const closeSubjects = () => {
    setSubjectSheet(false);
    const next = draftRef.current.trim();
    if (next !== subject) onSubject(next);
  };

  // Intake #52 (21 december 2026): stoppen vraagt altijd eerst of je zeker bent, want de knop
  // staat groot in beeld en een tik ernaast sloot je sessie. Bij een werf die nog niet af is,
  // staat erbij dat ze instort.
  const stop = () => {
    onAsking(true);
    const unfinished = live && session.build?.targetSeconds && !live.finished && live.seconds >= 300;
    Alert.alert(
      t('Ben je zeker dat je wilt stoppen?', 'Are you sure you want to stop?'),
      unfinished
        ? t(
            'Het gebouw is nog niet af, en afmaken kan daarna niet meer: de werf stort in. Je tijd telt gewoon.',
            'The building is not finished, and you cannot finish it afterwards: the site collapses. Your time still counts.',
          )
        : undefined,
      [
        { text: unfinished ? t('Verder bouwen', 'Keep building') : t('Verder studeren', 'Keep studying'), style: 'cancel', onPress: () => onAsking(false) },
        {
          text: t('Stoppen', 'Stop'),
          style: 'destructive', onPress: () => {
            onAsking(false);
            onStop();
          },
        },
      ],
    );
  };

  // De klok staat onder de werf, of in de kerstperiode in de sneeuw op de werf zelf.
  const clock = (
    <>
      <Text style={styles.clock} accessibilityRole="timer" numberOfLines={1} adjustsFontSizeToFit>
        {big}
      </Text>
      <View style={styles.lineRow}>
        {session.locked ? (
          session.paused || resting || (CAN_LOCK && !lockedHere) ? (
            <LockOpen color={COLORS.body} size={16} accessibilityLabel={t('Je apps zijn open', 'Your apps are open')} />
          ) : (
            <Lock color={COLORS.body} size={16} accessibilityLabel={t('Je andere apps staan op slot', 'Your other apps are locked')} />
          )
        ) : null}
        <Text style={styles.line}>{line}</Text>
      </View>
      {today !== null ? (
        <Text style={styles.today} accessibilityRole="timer">
          {t(`Vandaag in totaal ${shortClock(today)}`, `Today in total ${shortClock(today)}`)}
        </Text>
      ) : null}
    </>
  );

  return (
    <View>
      {live ? (
        <View
          style={[styles.site, frame && { marginHorizontal: frame.marginHorizontal }, kerst ? styles.siteKerst : { backgroundColor: site }]}
          onLayout={(event) => setSiteWidth(Math.round(event.nativeEvent.layout.width))}
        >
          {kerst ? <KerstLucht dark={fireworks} /> : null}
          {fireworks && siteWidth > 0 ? (
            <View pointerEvents="none" style={styles.fireworks} accessible={newYear.phase === 'show'} accessibilityLabel={t('Er is vuurwerk.', 'There are fireworks.')}>
              <Vuurwerk
                moment={newYear}
                clock={showClock}
                width={siteWidth}
                sky={room + SPACING.xl + 40}
                floor={room + 230}
                // Zonder extra lucht zouden de cijfers half onder de kop zitten.
                textAt={Math.max(42, (room + SPACING.xl + 40) * 0.38)}
                pixel={Math.min(3, siteWidth / 185)}
              />
            </View>
          ) : null}
          <VuurwerkRuimte height={fireworks ? room : 0} />
          <View style={styles.building}>
            <BuildingImage
              building={live.building}
              progress={live.progress}
              look={kerst ? (fireworks ? KERST_NACHT : KERST_LOOK) : lookAt(themeToday(overview.theme), dusk)}
              width={220}
              crane
              working={!session.paused && !resting}
              label={
                live.progress < 1
                  ? t(`${buildingName(live.building)} in aanbouw`, `${buildingName(live.building)} under construction`)
                  : buildingName(live.building)
              }
            />
          </View>
          {kerst ? (
            <View style={styles.snow}>
              <KerstHeuvel dennen={DENNEN_WERF} rise={120} />
              {away ? null : clock}
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.body}>
        {away ?? (
          <>
            <View style={styles.time}>
              {kerst && live ? null : clock}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  subject
                    ? t(`Vak: ${subject}. Tik om van vak te wisselen`, `Course: ${subject}. Tap to switch course`)
                    : t('Vak kiezen', 'Choose a course')
                }
                disabled={busy}
                onPress={openSubjects}
                style={({ pressed }) => [styles.pill, (pressed || busy) && styles.pressed]}
              >
                <Text style={styles.pillText} numberOfLines={1}>
                  {subject || t('Vak kiezen', 'Choose a course')}
                </Text>
                <ChevronDown color={COLORS.muted} size={17} />
              </Pressable>
            </View>

            {session.locked ? (
              // Feedback 36 (17 december 2026): de server zegt "op slot", maar op dit toestel
              // staat het slot niet echt aan (ooit verloren, weggevallen bij het systeem, of
              // gezet op een ander toestel). Tot dan stond hier niets, en kon je het niet zelf
              // terug aanzetten.
              CAN_LOCK && !session.paused && !lockedHere ? (
                <LockLine
                  locked={false}
                  text={t('Op dit toestel staan je apps niet op slot', 'Your apps are not locked on this phone')}
                  onPress={() => (missingPermissions().length === 0 ? onLock() : setFocusSheet(true))}
                />
              ) : null
            ) : CAN_LOCK && !session.paused ? (
              <LockLine
                locked={false}
                text={
                  required
                    ? t('Zet je apps op slot voor de ranglijst', 'Lock your apps for the leaderboard')
                    : t('Zet je apps op slot voor bakstenen', 'Lock your apps for bricks')
                }
                onPress={() => (missingPermissions().length === 0 ? onLock() : setFocusSheet(true))}
              />
            ) : required && !CAN_LOCK ? (
              <Text style={styles.hint}>{CANNOT_LOCK}</Text>
            ) : null}

            <View style={styles.controls}>
              {resting ? (
                <Control label={t('Pauze overslaan', 'Skip break')} icon={SkipForward} disabled={busy} onPress={onSkipBreak} />
              ) : (
                <Control
                  label={session.paused ? t('Hervatten', 'Resume') : t('Pauze', 'Pause')}
                  icon={session.paused ? Play : Pause}
                  disabled={busy}
                  onPress={onPause}
                />
              )}
              <Control label={t('Stoppen', 'Stop')} icon={Square} primary disabled={busy} onPress={stop} />
            </View>

            {fragile ? (
              <Text style={styles.warn}>
                {t(
                  'Pas op: als je meer dan 3 uur pauzeert stort je werf in!',
                  'Careful: if you pause for more than 3 hours, your site collapses!',
                )}
              </Text>
            ) : null}
          </>
        )}

        <CardList>
          {tasks.length > 0 ? (
            <View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showTasks }}
                onPress={() => setShowTasks((current) => !current)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <Text style={styles.rowTitle}>{t('Taken', 'Tasks')}</Text>
                <Text style={styles.rowValue}>
                  {t(`${tasks.filter((task) => task.done).length} van ${tasks.length}`, `${tasks.filter((task) => task.done).length} of ${tasks.length}`)}
                </Text>
                <View style={showTasks ? styles.flipped : null}>
                  <ChevronDown color={COLORS.muted} size={18} />
                </View>
              </Pressable>
              {showTasks ? <TaskList tasks={tasks} onChange={(next) => onTasks(session.build!.id, next)} /> : null}
            </View>
          ) : null}
          {footer}
        </CardList>
      </View>

      {subjectSheet ? (
        <Sheet visible title={t('Waaraan werk je nu?', 'What are you working on now?')} onClose={closeSubjects}>
          <Text style={styles.sheetHint}>
            {t(
              'Je gebouw bouwt gewoon verder. De tijd tot nu blijft bij het vorige vak.',
              'Your building keeps growing. The time so far stays with the previous course.',
            )}
          </Text>
          <SubjectPicker
            value={draft}
            onChange={chooseDraft}
            subjects={overview.subjects}
            planning={planning}
            onDone={closeSubjects}
          />
        </Sheet>
      ) : null}

      {focusSheet ? (
        <FocusSheet
          onClose={() => setFocusSheet(false)}
          onChoose={(locked) => {
            setFocusChoice(locked ? 'on' : 'off');
            setFocusSheet(false);
            if (locked) onLock();
          }}
        />
      ) : null}
    </View>
  );
}

/** Het vak staat niet in de regel: dat is de pil eronder, waarmee je wisselt. */
function clockText(session: AppStudySession, live: LiveBuild | null, elapsed: number): { big: string; line: string } {
  if (!live || !session.build) {
    return { big: shortClock(session.seconds + (session.paused ? 0 : elapsed)), line: t('Bezig', 'Busy') };
  }
  const target = session.build.targetSeconds;
  const building = session.build.building;
  // Het Triflexkot telt in minuten, ook op de klok (`buildingSpan`).
  const inMinutes = target !== null && isSecretStudyBuilding(building);
  const paused = session.paused ? t('Gepauzeerd. ', 'Paused. ') : '';

  if (target === null) {
    const next = nextBuilding(live.seconds);
    const left = next ? Math.ceil((next.minutes * 60 - live.seconds) / 60) : 0;
    return {
      big: shortClock(live.seconds),
      line:
        paused +
        (next
          ? t(`Nog ${left} min tot je ${live.finished ? 'volgende' : 'eerste'} gebouw`, `${left} min to your ${live.finished ? 'next' : 'first'} building`)
          : t(`Groter wordt het niet`, `It does not get bigger`)),
    };
  }
  if (live.finished) {
    // Ook nadat het gebouw af is, loopt een automatische pomodoro met pauzes door (net zoals in
    // `widget.ts`): tijdens zo'n pauze zijn de apps open en telt de klok niet, dus toon de pauze.
    if (!session.paused && live.pomodoro && !live.pomodoro.manual && live.pomodoro.resting) {
      return {
        big: shortClock(live.pomodoro.secondsLeft),
        line: t(
          'Het gebouw is af. Nu pauze, daarna telt je tijd verder',
          'The building is finished. Break time, then your time counts again',
        ),
      };
    }
    return {
      big: shortClock(live.seconds, inMinutes),
      line: paused + t(`Het gebouw is af. Je tijd telt verder tot je stopt`, `The building is finished. Your time counts until you stop`),
    };
  }
  // Zelf pauze nemen (intake #43): aftellen tot je pauze, daarna optellen hoelang je langer
  // doorwerkt. Je pauze is de pauzeknop, en die telt dan haar eigen lengte af.
  if (live.pomodoro?.manual && session.build.pomodoro) {
    // Intake #47 (21 december 2026): ook hier hoeveel je gebouw nog vraagt; voorbij je werkblok
    // stond er enkel nog hoelang je al doorwerkte.
    // Intake #49: ook hoeveel werkblokken dat nog zijn, zoals "Ronde 2 van 4" bij een gewone pomodoro.
    const remaining = target - live.seconds;
    const blocks = Math.max(1, Math.ceil(remaining / session.build.pomodoro.focusSeconds));
    const rest = t(
      `Nog ${blocks} ${blocks === 1 ? 'blok' : 'blokken'} (${buildingSpan(building, remaining)}) voor je gebouw`,
      `${blocks} ${blocks === 1 ? 'block' : 'blocks'} (${buildingSpan(building, remaining)}) left for your building`,
    );
    if (session.paused) {
      const since = session.pausedAt ? (Date.now() - new Date(session.pausedAt).getTime()) / 1000 : 0;
      const left = session.build.pomodoro.restSeconds - since;
      return left > 0
        ? { big: shortClock(left), line: t('Pauze. Daarna hervat je zelf. ', 'Break. You resume yourself afterwards. ') + rest }
        : {
            big: shortClock(target - live.seconds, inMinutes),
            line: t('Je pauze is om. Hervat wanneer je klaar bent. ', 'Your break is over. Resume when you are ready. ') + rest,
          };
    }
    const { secondsLeft, over } = live.pomodoro;
    return secondsLeft > 0
      ? { big: shortClock(secondsLeft), line: t('Tot je pauze. ', 'Until your break. ') + rest }
      : {
          big: `+${shortClock(over)}`,
          line: t('Tijd voor een pauze. Je tijd telt door tot je pauzeert. ', 'Time for a break. Your time counts until you pause. ') + rest,
        };
  }
  if (live.pomodoro) {
    const { resting, secondsLeft, round, rounds } = live.pomodoro;
    return {
      big: shortClock(secondsLeft),
      line:
        paused +
        (resting
          ? t(`Pauze, daarna ronde ${round + 1} van ${rounds}`, `Break, then round ${round + 1} of ${rounds}`)
          : t(`Ronde ${round} van ${rounds}`, `Round ${round} of ${rounds}`)),
    };
  }
  return {
    big: shortClock(target - live.seconds, inMinutes),
    line: paused + t(`nog te gaan van ${buildingSpan(building, target)}`, `to go of ${buildingSpan(building, target)}`),
  };
}

function Control({
  label,
  icon: Icon,
  primary = false,
  disabled,
  onPress,
}: {
  label: string;
  icon: typeof Pause;
  primary?: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.control, primary && styles.controlPrimary, (pressed || disabled) && styles.pressed]}
    >
      <Icon color={primary ? COLORS.onSelectedAccent : COLORS.strong} size={17} />
      <Text style={[styles.controlLabel, primary && styles.controlLabelPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Schuift onder de ronde hoeken van de kop door, zodat het in het lichte thema
  // één geel vlak is.
  site: {
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: -32,
    paddingTop: 32 + SPACING.md,
    paddingBottom: SPACING.xl,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  // De lucht en de heuvel tekenen hier zelf het vlak (`BlokWerfKerst`).
  siteKerst: { paddingTop: 32 + SPACING.xl, paddingBottom: 0, gap: 0 },
  building: { zIndex: 1 },
  fireworks: { position: 'absolute', left: 0, right: 0, top: UNDER_HEAD, bottom: 0, overflow: 'hidden' },
  snow: { alignSelf: 'stretch', alignItems: 'center', minHeight: 44, paddingTop: SPACING.xs, paddingHorizontal: SPACING.lg },
  body: { padding: SPACING.lg, gap: SPACING.md },
  time: { alignItems: 'center' },
  clock: {
    fontFamily: FONTS.bold,
    fontSize: 68,
    lineHeight: 76,
    letterSpacing: -2.6,
    color: COLORS.strong,
    fontVariant: ['tabular-nums'],
  },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  today: { ...TYPE.body, color: COLORS.body, textAlign: 'center', fontVariant: ['tabular-nums'] },
  line: { ...TYPE.body, flexShrink: 1, color: COLORS.body, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  rowValue: { ...TYPE.body, color: COLORS.body },
  flipped: { transform: [{ rotate: '180deg' }] },
  hint: { ...TYPE.small, color: COLORS.muted, textAlign: 'center' },
  warn: { ...TYPE.small, color: COLORS.body, textAlign: 'center', paddingHorizontal: SPACING.md },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    maxWidth: '100%',
    minHeight: 44,
    marginTop: SPACING.sm,
    paddingLeft: 18,
    paddingRight: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  pillText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  sheetHint: { ...TYPE.small, color: COLORS.muted },
  controls: { flexDirection: 'row', gap: SPACING.md },
  control: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 50,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  controlPrimary: { backgroundColor: COLORS.selected },
  controlLabel: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  controlLabelPrimary: { color: COLORS.onSelectedAccent },
  pressed: { opacity: 0.65 },
});
