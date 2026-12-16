import { useFocusEffect, useScrollToTop } from 'expo-router';

import { ChevronRight, Settings2 } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { STUDY_POMODOROS, type AppPlanning, type AppStudyGroup, type AppStudyOverview, type AppStudyStopResult, type AppStudyTask } from '../../api/contract';
import {
  fetchPlanning,
  fetchStudyCity,
  fetchStudyCollection,
  fetchStudyOverview,
  setStudySubjects,
  setStudyTasks,
  startStudySession,
  updateStudySession,
} from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { focusWindows, windowsFrom } from '../../blokken/clock';
import { themeToday } from '../../blokken/kerst';
import {
  flushPending,
  isOffline,
  pendingSteps,
  queueStep,
  sendStep,
  sessionKey,
  shouldWait,
  withPending,
  type Flushed,
  type PendingStep,
  type StepAction,
} from '../../blokken/offline';
import { widgetCity, widgetOverview } from '../../blokken/widget';
import { YellowHead, YellowHeadButton } from '../../components/YellowHead';
import { Button, Card, ErrorState, Loading, StaleNotice } from '../../components/ui';
import { allowedAppsReport, lockApps, lockReport, ownsLock, syncFocus, unlockApps } from '../../focus';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { useApp } from '../../state/app';
import { COLORS, FONTS, HEAD, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { TabBarSpacer } from '../TabBar';
import { BlokBezig } from './BlokBezig';
import { AvatarStack, currentGroup, liveLine, presentMembers, rememberGroup } from './BlokGroep';
import { RoomBar, saveRoom, savedRoom, type Room } from './BlokKamers';
import { GroupRoom, NoGroup } from './GroepKamer';
import { JijRoom, LeuvenRoom } from './LeuvenKamer';
import { BlokKlaar } from './BlokKlaar';
import { BlokStart, type Draft, type StartInput } from './BlokStart';
import { chooseLock, SettingsList } from './BlokInstellingen';
import { FocusContent, FOCUS_TITLE } from './FocusSheet';
import { Sheet } from '../planning/PlanningSheets';
import { NextExamCard } from './BlokExamens';
import { todayKey } from '../../monthGrid';
import type { StudiesTabs } from './tabs';

/**
 * Samen blokken.
 *
 * **Je bouwt een gebouw uit Leuven door te studeren** (december 2026, de pixelstad):
 * `BlokStart` kiest wat, `BlokBezig` is de werf, `BlokKlaar` wat het opleverde.
 *
 * **Vier kamers** (16 december 2026, `BlokKamers.tsx`): Bouwen (`BlokStart`, of `BlokBezig`
 * tijdens een sessie), Groep (`GroepKamer.tsx`), Leuven en Jij (`LeuvenKamer.tsx`). Elke functie
 * staat in precies één kamer. Bouwen doet één ding, beginnen: zet daar niets bij dat in een andere
 * kamer past. De sessie, de klok en je vak voor je begint wonen hier, want een kamer verdwijnt
 * zodra je een andere opent.
 *
 * **De klok loopt hier lokaal en de waarheid staat op de server.** De app telt elke
 * seconde door vanaf wat ze kreeg, en meldt zich elke minuut opnieuw. Blijft dat
 * levensteken weg, dan telt de server de sessie tot het laatste moment waarop hij
 * wist dat ze liep; zie `lib/app-api/study.ts` aan de andere kant.
 *
 * **De teller loopt door buiten de app** (sinds november 2026; tot dan was weg
 * uit de app pauze). Wie studeert, legt zijn telefoon weg. Pauzeren doe je met de
 * knop. Blijft de app langer dan drie uur dicht, dan sluit de server de sessie
 * drie uur na het laatste levensteken (`STUDY_AWAY_SECONDS` op de site), zodat
 * een vergeten teller geen nacht oplevert.
 *
 * **De andere apps kunnen op slot** zolang de teller loopt (december 2026,
 * `src/focus.ts`), en de widget op het startscherm toont dezelfde teller. Vanaf
 * `lockRequiredFrom` telt enkel tijd met slot in de ranglijsten.
 *
 * **Pauzeren, hervatten en stoppen lukken ook zonder netwerk** (december 2026): het
 * gebeurt meteen op het toestel en gaat later door naar de server, met het moment
 * waarop het gebeurde (`src/blokken/offline.ts`). Beginnen vraagt netwerk.
 */

/** Hoe vaak de app zich meldt terwijl er een sessie loopt. */
const HEARTBEAT_MS = 60_000;
/** Hoe vaak de zaal ververst wanneer er geen sessie loopt maar het scherm openstaat. */
const ROOM_REFRESH_MS = 45_000;
const EMPTY_DRAFT: Draft = { subject: '', tasks: [] };
const EMPTY_GROUPS: AppStudyGroup[] = [];

/**
 * Samen blokken, het eerste tabblad van Studies (`src/screens/tab-studies.tsx`).
 * `tabs` zijn de pillen van de gele kop (`YellowHead`); elk tabblad tekent zijn
 * eigen kop zodat de regel eronder bij de inhoud past.
 */
export function BlokkenView({ tabs }: { tabs: StudiesTabs }) {
  // Een tik op de tab waar je al staat, scrolt naar boven.
  const topRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(topRef);
  const router = useTabRouter();
  const { viewer, locale, bootstrap } = useApp();

  const resource = useResource(
    'studeren',
    () => (viewer ? fetchStudyOverview() : Promise.resolve(null)),
    viewer?.id ?? 'anon',
  );

  const [overview, setOverview] = useState<AppStudyOverview | null>(null);
  const [room, setRoom] = useState<Room>(savedRoom);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  // Het blad achter de ronde knop: de instellingen, of de uitleg over het slot.
  const [settingsOpen, setSettingsOpen] = useState<'list' | 'focus' | null>(null);
  const [finished, setFinished] = useState<AppStudyStopResult | null>(null);
  /** Of wat er net stopte een stopwatch was: dan kies je daarna zelf het gebouw. */
  const [finishedStopwatch, setFinishedStopwatch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // De klok telt lokaal door vanaf wat de server zei. `setTick` heeft geen waarde
  // die iemand leest; het enige doel is opnieuw tekenen, één keer per seconde.
  const [, setTick] = useState(0);
  const anchor = useRef(0);
  const [focused, setFocused] = useState(false);
  const [focusCount, setFocusCount] = useState(0);
  const [appActive, setAppActive] = useState(() => AppState.currentState === 'active');

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      setFocusCount((value) => value + 1);
      setTick((value) => value + 1);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      const active = state === 'active';
      setAppActive(active);
      if (active) setTick((value) => value + 1);
    });
    return () => subscription.remove();
  }, []);

  /** Wat de server laatst zei, zonder de stappen die nog in de wachtrij staan. */
  const lastServer = useRef<AppStudyOverview | null>(null);
  const viewerId = viewer?.id ?? '';

  // `claim`: dit toestel zette net het slot voor deze sessie.
  const applyOverview = useCallback(
    (next: AppStudyOverview, claim = false) => {
      lastServer.current = next;
      const shown = viewerId ? withPending(next, viewerId) : next;
      syncFocus(shown, claim);
      setOverview(shown);
      anchor.current = Date.now();
      setTick((value) => value + 1);
    },
    [viewerId],
  );

  useEffect(() => {
    if (resource.data) applyOverview(resource.data);
  }, [resource.data, applyOverview]);

  const session = overview?.session ?? null;
  // Loopt er een sessie, dan opent Blokken op de werf, ook als je laatst in een andere kamer zat.
  const sessionId = session?.id ?? null;
  const [roomFor, setRoomFor] = useState<string | null>(null);
  if (sessionId && roomFor !== sessionId) {
    setRoomFor(sessionId);
    // Enkel bij openen of een sessie die je hier begon, niet wanneer de server een lopende
    // sessie een nieuwe id geeft terwijl je in een andere kamer kijkt.
    if (roomFor === null) setRoom('bouwen');
    // Een nieuwe sessie: het vak en de taken gingen erin mee.
    setDraft(EMPTY_DRAFT);
  }
  const groups = overview?.groups ?? EMPTY_GROUPS;
  // `currentGroup` leest de laatst gekozen groep uit `prefs`; `focusCount` ververst die bij terugkeer.
  const group = useMemo(() => {
    void focusCount;
    return currentGroup(groups);
  }, [groups, focusCount]);
  const present = useMemo(() => (group ? presentMembers(group) : []), [group]);
  // Je eiland van deze week, voor de tegel; hetzelfde verzoek als op Mijn Leuven.
  const city = useResource('studeren-stad', () => fetchStudyCity('week', 0), 'week:0', Boolean(viewer));
  const collection = useResource('studeren-verzameling', fetchStudyCollection, '', Boolean(viewer));

  // De widgets op het startscherm en het vergrendelscherm: je stad en je werf (`src/blokken/widget.ts`).
  useEffect(() => {
    if (viewer && overview) widgetOverview(viewer.id, overview);
  }, [viewer, overview]);
  useEffect(() => {
    if (viewer && city.data) widgetCity(viewer.id, city.data);
  }, [viewer, city.data]);

  const changeRoom = useCallback(
    (next: Room) => {
      setRoom(next);
      saveRoom(next);
      // Een andere kamer begint bovenaan, onder de kop.
      topRef.current?.scrollTo({ y: 0, animated: false });
    },
    [topRef],
  );

  const onBlokken = tabs.value === 'blokken';
  // In een andere kamer staat de klok niet in beeld; dan tekent ze die kamer ook niet elke seconde opnieuw.
  const onClock = onBlokken && room === 'bouwen';

  /** De klok tikt enkel wanneer de werf in beeld is, de app actief is en de sessie loopt. */
  useEffect(() => {
    if (!session || session.paused || !focused || !onClock || !appActive) return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') setTick((value) => value + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [session, focused, onClock, appActive]);

  const elapsed = session && !session.paused && anchor.current ? Math.floor((Date.now() - anchor.current) / 1000) : 0;

  // De vakken van je lessenrooster, zodat je ze hier niet opnieuw moet intikken. Wie
  // er geen koppelde, krijgt een lege lijst.
  const planning = useResource<AppPlanning>('planning', () => fetchPlanning(locale), locale, Boolean(viewer) && bootstrap?.abilities?.burgieclan !== false);

  const call = useCallback(
    async (action: () => Promise<AppStudyOverview>, claim = false) => {
      setBusy(true);
      setProblem(null);
      try {
        applyOverview(await action(), claim);
      } catch (error) {
        setProblem(messageFor(error instanceof Error ? error : null));
      } finally {
        setBusy(false);
      }
    },
    [applyOverview],
  );

  /** Wat een stop opleverde: het gebouw in `BlokKlaar`, of de melding dat het te kort was. */
  const finish = (result: AppStudyStopResult, stopwatch: boolean, tooShort: boolean) => {
    if (result.build) {
      setFinishedStopwatch(stopwatch);
      setFinished(result);
      void city.reload();
      void collection.reload();
    } else if (tooShort) {
      Alert.alert(
        t('Te kort voor een gebouw', 'Too short for a building'),
        t('Onder de vijf minuten blijft er niets staan. Je tijd telt wel.', 'Under five minutes nothing stays standing. Your time still counts.'),
      );
    }
  };

  /**
   * Wat de server antwoordde, meteen of toen de wachtrij eindelijk aankwam. `tooShort`:
   * zeg het als een stop geen gebouw opleverde; later aangekomen zwijgen we daarover.
   */
  const settle = (flushed: Flushed, claim = false, tooShort = false) => {
    if (flushed.overview) applyOverview(flushed.overview, claim);
    if (flushed.stopped) finish(flushed.stopped.result, flushed.stopped.stopwatch, tooShort);
    if (flushed.refused) {
      setProblem(messageFor(flushed.refused));
      void resource.reload();
    }
  };
  const settleRef = useRef(settle);
  useEffect(() => {
    settleRef.current = settle;
  });

  /** Stuurt de wachtrij door, als er iets in staat. Zonder netwerk blijft ze gewoon staan. */
  const flush = useCallback(async (): Promise<boolean> => {
    if (!viewerId || pendingSteps(viewerId).length === 0) return false;
    settleRef.current(await flushPending(viewerId));
    return true;
  }, [viewerId]);

  /**
   * Pauzeren, hervatten of stoppen: meteen doorgestuurd, of zonder netwerk eerst op het
   * toestel en later naar de server (`src/blokken/offline.ts`). Wat het slot moet doen,
   * gebeurde al voor dit opgeroepen wordt.
   */
  const act = async (action: StepAction, claim = false) => {
    if (!viewerId || !session) return;
    setBusy(true);
    setProblem(null);
    const step = { ...action, userId: viewerId, key: sessionKey(session), build: session.build?.id, at: Date.now() } as PendingStep;
    // Staat er al iets in de wachtrij, dan komt dit erachter: de volgorde telt.
    const queued = pendingSteps(viewerId).length > 0;
    if (queued) queueStep(step);
    try {
      if (queued) settle(await flushPending(viewerId), claim);
      else settle(await sendStep(step, false), claim, Boolean(session.build));
    } catch (error) {
      if (!shouldWait(error)) {
        // De server weigerde het hervatten: dan hoort het slot er ook niet op.
        if (action.kind === 'update' && action.input.locked) unlockApps();
        setProblem(messageFor(error instanceof Error ? error : null));
        return;
      }
      if (!queued) queueStep(step);
      if (lastServer.current) applyOverview(lastServer.current, claim);
      setProblem(
        isOffline(error)
          ? t(
              'Geen verbinding. Het staat al zo op je toestel; we geven het door zodra je weer netwerk hebt.',
              'No connection. It is already done on your phone; we will pass it on as soon as you are back online.',
            )
          : messageFor(error instanceof Error ? error : null),
      );
    } finally {
      setBusy(false);
    }
  };

  /** Eerst het slot, dan de sessie; lukt de sessie niet, dan gaat het slot er weer af. */
  const start = (input: StartInput, withLock: boolean) =>
    call(async () => {
      // Wat nog wachtte, gaat eerst: een oude stop mag nooit een nieuwe sessie stoppen.
      await flush();
      const entry = input.pomodoro === undefined ? null : STUDY_POMODOROS[input.pomodoro];
      const cycle = entry && { focusSeconds: entry.focus * 60, restSeconds: entry.rest * 60 };
      const now = Date.now();
      const locked = withLock && (await lockApps(null, cycle ? (until) => windowsFrom(now, cycle, now, until) : undefined));
      try {
        return await startStudySession({ ...input, locked, ...(locked ? await allowedAppsReport() : {}) });
      } catch (error) {
        if (locked) unlockApps();
        throw error;
      }
    }, withLock);

  /** De rondes van de lopende pomodoro, voor het slot. */
  const windows = (until: number) =>
    session ? focusWindows({ ...session, paused: false }, Date.now() - elapsed * 1000, until) : [];

  /** De apps alsnog op slot, terwijl de teller al loopt. */
  const lockNow = () =>
    call(async () => {
      const locked = await lockApps(session?.closesAt, windows);
      if (!locked) throw new Error(t('Het slot kon niet aan.', 'The lock could not be turned on.'));
      try {
        return await updateStudySession({ action: 'heartbeat', locked: true, ...(await allowedAppsReport()) });
      } catch (error) {
        unlockApps();
        throw error;
      }
    }, true);

  /** Ook zonder netwerk: het slot gaat er bij een pauze meteen af en bij hervatten weer op. */
  const pauseOrResume = async () => {
    if (!session) return;
    if (!session.paused) return act({ kind: 'update', input: { action: 'pause', ...lockReport(session) } });
    // Enkel wie het slot had, houdt het; een tweede toestel neemt het niet over.
    if (!session.locked || !ownsLock(session)) return act({ kind: 'update', input: { action: 'resume' } });
    const locked = await lockApps(null, windows);
    return act({ kind: 'update', input: { action: 'resume', locked } }, true);
  };

  const skipBreak = () => call(() => updateStudySession({ action: 'skipBreak', ...lockReport(session) }));

  /** Van vak wisselen zonder te stoppen: de server knipt de sessie, het gebouw loopt door. */
  const switchSubject = (subject: string) =>
    call(() => updateStudySession({ action: 'heartbeat', subject, ...lockReport(session) }));

  /** Het slot gaat er meteen af, ook zonder netwerk: niemand blijft opgesloten. */
  const stop = async () => {
    if (!viewerId || !session) return;
    const report = lockReport(session);
    if (ownsLock(session)) unlockApps();
    // Viel het slot al eerder weg, dan zegt de server eerst tot wanneer het er stond.
    if (report.locked === false) {
      queueStep({ kind: 'update', input: { action: 'heartbeat', ...report }, userId: viewerId, key: sessionKey(session), build: session.build?.id, at: Date.now() });
    }
    await act({ kind: 'stop', stopwatch: session.build?.mode === 'stopwatch' });
  };

  /** Afvinken staat er meteen; lukt het bewaren niet, dan zet de server het terug. */
  const saveTasks = (buildId: string, tasks: AppStudyTask[]) => {
    setOverview((current) =>
      current?.session?.build?.id === buildId
        ? { ...current, session: { ...current.session, build: { ...current.session.build, tasks } } }
        : current,
    );
    void setStudyTasks(buildId, tasks).catch((error: unknown) =>
      setProblem(messageFor(error instanceof Error ? error : null)),
    );
  };

  /**
   * Het levensteken, en meteen de verversing van de zaal.
   *
   * Eén tijdklok voor allebei: het antwoord op een levensteken is het volledige
   * overzicht, dus wie zit er nu en hoelang al komt er gratis bij. Een tweede
   * timer die hetzelfde ophaalt, zou enkel dubbel werk zijn.
   */
  useEffect(() => {
    if (!viewer) return;
    const period = session ? HEARTBEAT_MS : ROOM_REFRESH_MS;
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active') return;
      // Eerst wat zonder netwerk gebeurde; het antwoord daarop is ook het levensteken.
      if (pendingSteps(viewer.id).length > 0) {
        void flush().catch(() => {});
      } else if (session) {
        void updateStudySession({ action: 'heartbeat', ...lockReport(session) }).then((next) => applyOverview(next)).catch(() => {});
      } else {
        void fetchStudyOverview().then((next) => applyOverview(next)).catch(() => {});
      }
    }, period);
    return () => clearInterval(timer);
  }, [viewer, session, applyOverview, flush]);

  /**
   * Terug in de app: meteen een levensteken, zodat de klok en de zaal kloppen
   * met wat de server telde terwijl de telefoon weg lag. Weggaan pauzeert niet:
   * de teller loopt door (zie boven). Stond er nog iets in de wachtrij, dan gaat dat eerst.
   */
  useEffect(() => {
    if (!viewerId) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      if (pendingSteps(viewerId).length > 0) void flush().catch(() => {});
      else if (session) {
        void updateStudySession({ action: 'heartbeat', ...lockReport(session) }).then((next) => applyOverview(next)).catch(() => {});
      }
    });
    return () => subscription.remove();
  }, [viewerId, session, applyOverview, flush]);

  // Bij het openen: wat nog wachtte, meteen proberen.
  useEffect(() => {
    void flush().catch(() => {});
  }, [flush]);

  // Terugkomen van het groepsscherm hoort de lijst bij te werken; daar kan net
  // een groep bijgekomen of verdwenen zijn. De eerste keer haalt `useResource` zelf op.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current && viewer) {
        void resource.reload();
        void city.reload();
        void collection.reload();
      }
      focusedOnce.current = true;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewer?.id]),
  );

  if (!viewer) {
    return (
      <ScrollView style={styles.root}>
        <View style={styles.overscroll} />
        <YellowHead title="Studies" tabs={tabs} />
        <View style={styles.content}>
          <Text style={styles.lead}>{t('Blok samen met je vrienden', 'Study together with your friends')}</Text>
          <Card>
            <Text style={styles.cardTitle}>{t('Log eerst in', 'Log in first')}</Text>
            <Text style={styles.body}>
              {t('Je studietijd en je groepen hangen aan je account.', 'Your study time and your groups are linked to your account.')}
            </Text>
            <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
          </Card>
        </View>
        <TabBarSpacer />
      </ScrollView>
    );
  }

  if (resource.loading && !overview) {
    return (
      <View style={styles.root}>
        <YellowHead title="Studies" tabs={tabs} />
        <Loading label={t('Studeren ophalen', 'Loading studying')} />
      </View>
    );
  }
  if (!overview) {
    return (
      <View style={styles.root}>
        <YellowHead title="Studies" tabs={tabs} />
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      </View>
    );
  }

  const pickGroup = (id: string) => {
    rememberGroup(id);
    setFocusCount((count) => count + 1);
  };
  const exam =
    planning.data?.available && planning.data.block ? (
      <NextExamCard exams={planning.data.block.exams} today={planning.data.today || todayKey()} />
    ) : null;
  const roomBar = (
    <View style={styles.roomBar}>
      <RoomBar value={room} onChange={changeRoom} live={session ? 'bouwen' : null} />
    </View>
  );
  return (
    <ScrollView
      ref={topRef}
      style={styles.root}
      refreshControl={
        <RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />
      }
    >
      <View style={styles.overscroll} />
      {/* Boven de werf: die schuift onder de ronde hoeken van de kop door. */}
      <View style={styles.headLayer}>
        <YellowHead
          title="Studies"
          tabs={tabs}
          right={
            // Tijdens het bouwen valt er niets in te stellen; de plaats blijft vrij (`keepRight`).
            session ? undefined : (
              <YellowHeadButton
                label={room === 'groep' && group ? t(`Instellingen van ${group.name}`, `Settings of ${group.name}`) : t('Instellingen', 'Settings')}
                onPress={() => {
                  // In de kamer Groep: die van de groep, zoals de ronde knop op het groepsscherm.
                  if (room === 'groep' && group) router.push(`/studiegroep-instellingen/${group.id}`);
                  else setSettingsOpen('list');
                }}
              >
                <Settings2 color={HEAD.onButton} size={19} />
              </YellowHeadButton>
            )
          }
        />
      </View>

      {/* De vier kamers op papier, onder de kop (16 december 2026, `BlokKamers.tsx`). Tijdens een
          sessie schuift de werf onder de kop door, dus staan ze daar onder de werf. */}
      {session && room === 'bouwen' ? null : roomBar}

      {session && room === 'bouwen' ? (
        <BlokBezig
          overview={overview}
          session={session}
          elapsed={elapsed}
          busy={busy}
          onLock={() => void lockNow()}
          onPause={() => void pauseOrResume()}
          onSkipBreak={() => void skipBreak()}
          onStop={() => void stop()}
          onTasks={saveTasks}
          planning={planning.data ?? null}
          onSubject={(subject) => void switchSubject(subject)}
          rooms={roomBar}
          footer={
            group ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${group.name}, ${liveLine(group)}`}
                onPress={() => changeRoom('groep')}
                style={({ pressed }) => [styles.groupRow, pressed && styles.pressed]}
              >
                <Text style={styles.groupRowTitle} numberOfLines={1}>
                  {group.name}
                </Text>
                <AvatarStack members={present} size={28} />
                <ChevronRight color={COLORS.muted} size={18} />
              </Pressable>
            ) : null
          }
        />
      ) : null}

      <View style={styles.content}>
        {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

        {room === 'bouwen' ? (
          <>
            {session ? null : (
              <BlokStart
                overview={overview}
                planning={planning.data ?? null}
                busy={busy}
                draft={draft}
                onDraft={setDraft}
                onStart={(input, withLock) => void start(input, withLock)}
                onSaveSubjects={(subjects) => call(() => setStudySubjects(subjects))}
                onOverview={applyOverview}
              />
            )}
            {problem ? <Text style={styles.problem}>{problem}</Text> : null}
            {/* Wie er nu zit, in één regel; een tik opent de kamer Groep. Geen tegels meer: elke kamer heeft een naam. */}
            {session || !group ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${group.name}, ${liveLine(group)}`}
                accessibilityHint={t('Opent je groep', 'Opens your group')}
                onPress={() => changeRoom('groep')}
                style={({ pressed }) => [styles.live, pressed && styles.pressed]}
              >
                {present.length > 0 ? <AvatarStack members={present} size={24} /> : null}
                <Text style={styles.liveText} numberOfLines={1}>
                  {liveLine(group)}
                </Text>
                <Text style={styles.liveLink}>{t('Groep', 'Group')}</Text>
                <ChevronRight color={COLORS.strong} size={16} />
              </Pressable>
            )}
          </>
        ) : room === 'groep' ? (
          group ? (
            <GroupRoom overview={overview} group={group} onReload={resource.reload} onPickGroup={pickGroup} />
          ) : (
            <NoGroup overview={overview} onReload={resource.reload} />
          )
        ) : room === 'leuven' ? (
          <LeuvenRoom overview={overview} onChanged={applyOverview} onReload={() => void resource.reload()} />
        ) : (
          <JijRoom overview={overview} name={viewer.name} exam={exam} onChanged={applyOverview} />
        )}
      </View>

      {finished ? (
        <BlokKlaar
          result={finished}
          stopwatch={finishedStopwatch}
          locked={(overview.lockedBuildings ?? []).map((entry) => entry.key)}
          theme={themeToday(overview.theme)}
          subjects={overview.subjects}
          planning={planning.data ?? null}
          onTasks={saveTasks}
          onCity={() => {
            setFinished(null);
            changeRoom('leuven');
          }}
          onClose={() => setFinished(null)}
        />
      ) : null}
      {/* Eén blad, met de lijst of de uitleg erin: een blad boven een blad loopt op iOS vast. */}
      {settingsOpen ? (
        <Sheet visible title={settingsOpen === 'focus' ? FOCUS_TITLE : t('Instellingen', 'Settings')} onClose={() => setSettingsOpen(null)}>
          {settingsOpen === 'focus' ? (
            <FocusContent
              starting={false}
              onChoose={(locked) => {
                chooseLock(locked);
                setSettingsOpen(null);
              }}
            />
          ) : (
            <>
              <SettingsList onOpenFocus={() => setSettingsOpen('focus')} pomodoro />
              <Button label={t('Klaar', 'Done')} onPress={() => setSettingsOpen(null)} />
            </>
          )}
        </Sheet>
      ) : null}
      <TabBarSpacer />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm, gap: SPACING.md },
  // Trekt de gele kop door wanneer je op iOS omlaag trekt.
  overscroll: {
    position: 'absolute',
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: COLORS.head,
  },
  headLayer: { zIndex: 1 },
  lead: { ...TYPE.small, fontSize: 14, color: COLORS.body, paddingHorizontal: SPACING.xs },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  problem: { ...TYPE.small, color: COLORS.ink, textAlign: 'center' },
  pressed: { opacity: 0.6 },
  roomBar: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.xs },
  live: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  liveText: { flex: 1, ...TYPE.small, fontSize: 14, color: COLORS.body },
  liveLink: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  groupRowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
});
