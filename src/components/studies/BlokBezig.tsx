import { ChevronDown, FileText, GalleryHorizontalEnd, Lock, LockOpen, Maximize2, Pause, Play, SkipForward, Square } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { isSecretStudyBuilding, STUDY_MAX_TASKS, type AppLocale, type AppPlanning, type AppStudyOverview, type AppStudySession, type AppStudyTask } from '../../api/contract';
import { BREAK_MINUTES, endBreak, startBreak, useBreakUntil } from '../../blokken/breather';
import { buildingName, buildingSpan } from '../../blokken/buildings';
import { countedSince, liveBuild, nextBuilding, type LiveBuild } from '../../blokken/clock';
import { useLeftOff } from '../../blokken/leftOff';
import { TOTAL_CLOCK_PREF } from '../../blokken/totalClock';
import { asksSwitch, switchesTo, type NextStudy } from '../../blokken/next';
import { plannedLeft } from '../../blokken/planned';
import { tasksOfSubject } from '../../blokken/sessionTasks';
import { skyColor, useDarkness } from '../../blokken/daylight';
import { themeToday } from '../../blokken/kerst';
import { lookAt } from '../../blokken/sprites';
import { CAN_LOCK, missingPermissions, setFocusChoice } from '../../focus';
import { decksFor, dueCards, useDecks } from '../../flashcards';
import { formatTime } from '../../format';
import { t } from '../../i18n';
import { useHeadFrame } from '../../layout';
import { alertNotificationsDenied } from '../../localNotifications';
import { todayKey } from '../../monthGrid';
import { useApp } from '../../state/app';
import { getPref } from '../../storage';
import { IS_DARK, IS_NAVY } from '../../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Sheet } from '../planning/PlanningSheets';
import { Button, Card, CardList } from '../ui';
import { BuildingImage, Choices } from './blokArt';
import { BlokKlok } from './BlokKlok';
import { CANNOT_LOCK, LockLine, lockRequired } from './BlokSlot';
import { TaskAdder, TaskList } from './BlokTaken';
import { SubjectPicker } from './BlokVak';
import { FocusSheet } from './FocusSheet';

/** "54:12", en "1:04:12" boven het uur. Met `inMinutes` lopen de minuten door: "64:12". */
export function shortClock(seconds: number, inMinutes = false): string {
  const safe = Math.max(0, Math.floor(seconds));
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = inMinutes ? 0 : Math.floor(safe / 3600);
  const minutes = Math.floor(safe / 60) - hours * 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(safe % 60)}` : `${minutes}:${pad(safe % 60)}`;
}

/**
 * De werf: je gebouw in aanbouw op het vlak onder de kop, met de klok eronder. Na
 * zonsondergang is het vlak donker en branden de lichten.
 */
export function BlokBezig({
  overview,
  session,
  lockedHere,
  visible,
  problem,
  elapsed,
  busy,
  onLock,
  onPause,
  onSkipBreak,
  onStop,
  onTasks,
  planning,
  onSubject,
  onDocuments,
  onCards,
  wish,
  onWish,
  onNoWish,
  footer,
  away,
}: {
  overview: AppStudyOverview;
  session: AppStudySession;
  /** Of het slot op dit toestel nu echt actief is (`isLockedHere`). */
  lockedHere: boolean;
  /** Of dit scherm nu openstaat: de grote klok ligt boven alles en mag een ander scherm niet verbergen. */
  visible: boolean;
  /** Wat er misging, ook te lezen op de grote klok. */
  problem: string | null;
  /** Seconden sinds het laatste antwoord van de server. */
  elapsed: number;
  busy: boolean;
  onLock: () => void;
  onPause: () => void;
  onSkipBreak: () => void;
  onStop: () => void;
  onTasks: (buildId: string, tasks: AppStudyTask[]) => void;
  /** Je lessenrooster, voor de vakken in het blad; null zonder. */
  planning: AppPlanning | null;
  /** Van vak wisselen zonder te stoppen; de tijd tot nu blijft bij het vorige vak. */
  onSubject: (subject: string) => void;
  /** De documenten van je vak op Burgieclan; ontbreekt als het geen vak van daar is. */
  onDocuments?: () => void;
  /** De flashcards van je vak; enkel te zien als je er hebt. */
  onCards: () => void;
  /** Een taak of vak waarvan je de timer aantikte terwijl deze teller al liep (`src/blokken/next.ts`). */
  wish: NextStudy | null;
  onWish: (wish: NextStudy) => void;
  onNoWish: () => void;
  /** Je groep, als rij onder je taken. */
  footer?: React.ReactNode;
  /**
   * De vraag of je je timer vergat (`BlokVergeten`), wanneer de sessie daarop wacht
   * (`session.awaySince`). Ze staat dan in de plaats van de klok en de knoppen.
   */
  away?: React.ReactNode;
}) {
  const [focusSheet, setFocusSheet] = useState(false);
  const [showTasks, setShowTasks] = useState(false);
  const [bigClockOn, setBigClock] = useState(false);
  // De vraag of je je timer vergat, staat hieronder in beeld: dan gaat de grote klok opzij.
  const bigClock = bigClockOn && visible && !away;
  const [subjectSheet, setSubjectSheet] = useState(false);
  // Het blad meldt elke letter die je tikt; pas bij het sluiten gaat het vak naar de server.
  const [draft, setDraft] = useState('');
  const draftRef = useRef('');
  const subject = session.subject?.trim() ?? '';
  const left = useLeftOff()(subject);
  const decks = decksFor(useDecks().decks, subject).filter((deck) => deck.cards.length > 0);
  const cards = decks.reduce((sum, deck) => sum + dueCards(deck, todayKey()).length, 0);
  const tasks = session.build?.tasks ?? [];
  const firstOpen = tasks.findIndex((task) => !task.done);
  // Wat je vandaag voor dit vak plande en nog niet bij je taken staat.
  const plannedToday = plannedLeft(planning, session.subject, tasks, todayKey());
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
  const { locale } = useApp();
  const { big, line } = clockText(session, live, elapsed, locale);
  // Een gewone pauze heeft geen lengte; een pomodoro telt de hare zelf af.
  const openBreak = session.paused && !live?.pomodoro?.manual;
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
        { text: unfinished ? t('Verder bouwen', 'Keep building') : t('Verder studeren', 'Keep studying'), style: 'cancel' },
        { text: t('Stoppen', 'Stop'), style: 'destructive', onPress: onStop },
      ],
    );
  };

  return (
    <View>
      {live ? (
        <View style={[styles.site, frame && { marginHorizontal: frame.marginHorizontal }, { backgroundColor: site }]}>
          <BuildingImage
            building={live.building}
            progress={live.progress}
            look={lookAt(themeToday(overview.theme), dusk)}
            width={220}
            crane
            working={!session.paused && !resting}
            label={
              live.progress < 1
                ? t(`${buildingName(live.building)} in aanbouw`, `${buildingName(live.building)} under construction`)
                : buildingName(live.building)
            }
          />
          {away ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Grote klok, het scherm blijft aan', 'Large clock, the screen stays on')}
              hitSlop={6}
              onPress={() => setBigClock(true)}
              style={({ pressed }) => [styles.expand, pressed && styles.pressed]}
            >
              <Maximize2 color={COLORS.strong} size={17} />
            </Pressable>
          )}
        </View>
      ) : null}

      <View style={styles.body}>
        {away || !wish ? null : <SwitchCard build={session.build?.id ?? ''} wish={wish} subject={subject} tasks={tasks} busy={busy} onYes={() => onWish(wish)} onNo={onNoWish} />}
        {away ?? (
          <>
            <View style={styles.time}>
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
              {left ? <Text style={styles.left}>{t(`Vorige keer gebleven bij ${left}`, `Last time you left off at ${left}`)}</Text> : null}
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

            {openBreak ? <BreakLength subject={session.subject} /> : null}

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
          {session.build ? (
            <View key="taken">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showTasks }}
                onPress={() => setShowTasks((current) => !current)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <Text style={styles.rowTitle}>{t('Taken', 'Tasks')}</Text>
                <Text style={styles.rowValue}>
                  {tasks.length > 0
                    ? t(`${tasks.filter((task) => task.done).length} van ${tasks.length}`, `${tasks.filter((task) => task.done).length} of ${tasks.length}`)
                    : plannedToday.length > 0
                      ? t(`${plannedToday.length} gepland`, `${plannedToday.length} planned`)
                      : t('Toevoegen', 'Add')}
                </Text>
                <View style={showTasks ? styles.flipped : null}>
                  <ChevronDown color={COLORS.muted} size={18} />
                </View>
              </Pressable>
              {showTasks ? (
                <>
                  <TaskList tasks={tasks} removable onChange={(next) => onTasks(session.build!.id, next)} />
                  <TaskAdder tasks={tasks} planned={plannedToday} onChange={(next) => onTasks(session.build!.id, next)} />
                </>
              ) : firstOpen >= 0 ? (
                // Dicht zie je toch waar je mee bezig bent, en vink je het meteen af.
                <TaskList
                  tasks={[tasks[firstOpen]]}
                  onChange={([changed]) => onTasks(session.build!.id, tasks.map((task, index) => (index === firstOpen ? changed : task)))}
                />
              ) : null}
            </View>
          ) : null}
          {onDocuments ? (
            <Pressable key="documenten" accessibilityRole="button" onPress={onDocuments} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {t('Documenten op Burgieclan', 'Documents on Burgieclan')}
              </Text>
              <FileText color={COLORS.muted} size={18} />
            </Pressable>
          ) : null}
          {decks.length > 0 ? (
            <Pressable key="flashcards" accessibilityRole="button" onPress={onCards} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Text style={styles.rowTitle}>Flashcards</Text>
              {cards > 0 ? <Text style={styles.rowValue}>{t(`${cards} voor vandaag`, `${cards} for today`)}</Text> : null}
              <GalleryHorizontalEnd color={COLORS.muted} size={18} />
            </Pressable>
          ) : null}
          {footer}
        </CardList>
      </View>

      {bigClock ? (
        <BlokKlok
          time={big}
          line={[line, session.subject].filter(Boolean).join('\n')}
          note={
            problem ??
            (session.locked && CAN_LOCK && !session.paused && !lockedHere
              ? t('Op dit toestel staan je apps niet op slot', 'Your apps are not locked on this phone')
              : null)
          }
          progress={live?.progress ?? 0}
          paused={session.paused}
          resting={resting}
          busy={busy}
          onPause={onPause}
          onClose={() => setBigClock(false)}
        />
      ) : null}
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
            tasks={tasks.map((task) => task.text)}
            onPlanned={(item) => {
              setSubjectSheet(false);
              onWish({ subject: item.subject || subject, task: item.task });
            }}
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

/**
 * Je tikte op de timer bij een taak of een vak terwijl deze teller al liep. Tot 23 december 2026
 * gebeurde er dan niets, en gingen je uren naar het vak waar je al mee bezig was.
 */
function SwitchCard({
  build,
  wish,
  subject,
  tasks,
  busy,
  onYes,
  onNo,
}: {
  build: string;
  wish: NextStudy;
  subject: string;
  tasks: AppStudyTask[];
  busy: boolean;
  onYes: () => void;
  onNo: () => void;
}) {
  const other = switchesTo(wish, subject);
  // "Hoofdstuk 1" van een ander vak is niet deze taak.
  const own = tasksOfSubject(build, tasks, subject, other ?? subject);
  const known = own.some((task) => task.text === wish.task);
  const full = !known && tasks.length >= STUDY_MAX_TASKS;
  if (!asksSwitch(wish, subject, own)) return null;
  return (
    <Card style={styles.switch}>
      <Text style={styles.switchTitle}>
        {other ? t(`Overschakelen naar ${other}?`, `Switch to ${other}?`) : t('Deze taak erbij?', 'Add this task?')}
      </Text>
      <Text style={styles.switchText}>
        {[
          wish.task && !known
            ? full
              ? t(`"${wish.task}" past er niet meer bij: je hebt al ${STUDY_MAX_TASKS} taken.`, `"${wish.task}" does not fit: you already have ${STUDY_MAX_TASKS} tasks.`)
              : other
                ? t(`"${wish.task}" komt bij je taken.`, `"${wish.task}" is added to your tasks.`)
                : wish.task
            : null,
          other ? t('Je gebouw bouwt verder.', 'Your building keeps growing.') : null,
          other && subject ? t(`De tijd tot nu blijft bij ${subject}.`, `The time so far stays with ${subject}.`) : null,
        ]
          .filter(Boolean)
          .join(' ')}
      </Text>
      {other || !full ? (
        <Button label={other ? t('Overschakelen', 'Switch') : t('Toevoegen', 'Add')} busy={busy} onPress={onYes} />
      ) : null}
      <Button
        label={other ? (subject ? t(`Verder met ${subject}`, `Continue with ${subject}`) : t('Nee', 'No')) : full ? t('Oké', 'OK') : t('Nee', 'No')}
        variant="ghost"
        onPress={onNo}
      />
    </Card>
  );
}

/** Een seintje na je pauze, zoals na een sessie (`BlokKlaar`). Je teller hervat je zelf. */
function BreakLength({ subject }: { subject: string | null }) {
  const { locale } = useApp();
  const until = useBreakUntil();
  const [minutes, setMinutes] = useState<number | null>(null);
  // Op het web bestaat er geen melding, en dan zou de keuze niets doen.
  if (Platform.OS === 'web') return null;
  const choose = (next: number | null) => {
    if (next === null || next === minutes) {
      setMinutes(null);
      endBreak();
      return;
    }
    setMinutes(next);
    void startBreak(next, subject).then((allowed) => {
      if (allowed) return;
      // Zonder melding is de keuze hier niets waard: je pauze loopt op de teller zelf.
      endBreak();
      alertNotificationsDenied();
    });
  };
  return (
    <View style={styles.break}>
      <Text style={styles.hint}>
        {until > 0 && until <= Date.now()
          ? t('Je pauze is voorbij.', 'Your break is over.')
          : until > 0
          ? t(`Je krijgt een melding om ${formatTime(new Date(until).toISOString(), locale)}.`, `You get a notification at ${formatTime(new Date(until).toISOString(), locale)}.`)
          : t('Een melding als je pauze om is?', 'A notification when your break is over?')}
      </Text>
      <Choices
        value={until > 0 ? minutes : null}
        options={BREAK_MINUTES.map((value) => ({ value: value as number | null, label: `${value} min` }))}
        onChange={choose}
      />
    </View>
  );
}

/** Het vak staat niet in de regel: dat is de pil eronder, waarmee je wisselt. */
function clockText(session: AppStudySession, live: LiveBuild | null, elapsed: number, locale: AppLocale): { big: string; line: string } {
  if (!live || !session.build) {
    return { big: shortClock(session.seconds + (session.paused ? 0 : elapsed)), line: t('Bezig', 'Busy') };
  }
  const target = session.build.targetSeconds;
  // Sinds wanneer, want tien minuten worden er snel vijftig.
  const since = session.paused && session.pausedAt ? formatTime(session.pausedAt, locale) : null;
  const paused = session.paused ? (since ? t(`Gepauzeerd sinds ${since}. `, `Paused since ${since}. `) : t('Gepauzeerd. ', 'Paused. ')) : '';
  const building = session.build.building;
  // Het Triflexkot telt in minuten, ook op de klok (`buildingSpan`).
  const inMinutes = target !== null && isSecretStudyBuilding(building);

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
  // Ook als je gebouw af is, loopt de pauze van een pomodoro (net zoals in `widget.ts`): de apps zijn
  // dan open en je tijd staat stil. Tot 23 december 2026 leek de klok vast te hangen.
  if (live.finished && live.pomodoro?.resting && !live.pomodoro.manual && !session.paused) {
    return {
      big: shortClock(live.pomodoro.secondsLeft),
      line: t('Het gebouw is af. Nu pauze, daarna telt je tijd verder', 'The building is finished. Break time, then your time counts again'),
    };
  }
  if (live.finished && !(live.pomodoro?.manual && session.paused)) {
    return {
      big: shortClock(live.seconds, inMinutes),
      line: session.paused
        ? paused + t('Het gebouw is af', 'The building is finished')
        : t(`Het gebouw is af. Je tijd telt verder tot je stopt`, `The building is finished. Your time counts until you stop`),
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
    const rest = live.finished
      ? t('Je gebouw is af', 'Your building is finished')
      : t(
          `Nog ${blocks} ${blocks === 1 ? 'blok' : 'blokken'} (${buildingSpan(building, remaining)}) voor je gebouw`,
          `${blocks} ${blocks === 1 ? 'block' : 'blocks'} (${buildingSpan(building, remaining)}) left for your building`,
        );
    if (session.paused) {
      const pausedFor = session.pausedAt ? (Date.now() - new Date(session.pausedAt).getTime()) / 1000 : 0;
      const left = session.build.pomodoro.restSeconds - pausedFor;
      return left > 0
        ? { big: shortClock(left), line: t('Pauze. Daarna hervat je zelf. ', 'Break. You resume yourself afterwards. ') + rest }
        : {
            big: shortClock(live.finished ? live.seconds : target - live.seconds, inMinutes),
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
    line: session.paused
      ? paused + t(`Nog te gaan van ${buildingSpan(building, target)}`, `To go of ${buildingSpan(building, target)}`)
      : t(`nog te gaan van ${buildingSpan(building, target)}`, `to go of ${buildingSpan(building, target)}`),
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
  expand: {
    position: 'absolute',
    right: SPACING.lg,
    bottom: SPACING.lg,
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.raised,
  },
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
  left: { ...TYPE.small, color: COLORS.body, textAlign: 'center', marginTop: SPACING.xs },
  line: { ...TYPE.body, flexShrink: 1, color: COLORS.body, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  rowValue: { ...TYPE.body, color: COLORS.body },
  flipped: { transform: [{ rotate: '180deg' }] },
  hint: { ...TYPE.small, color: COLORS.muted, textAlign: 'center' },
  switch: { gap: SPACING.sm },
  switchTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  switchText: { ...TYPE.body, color: COLORS.body },
  break: { gap: SPACING.sm },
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
