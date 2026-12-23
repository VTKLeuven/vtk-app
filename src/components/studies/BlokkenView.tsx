import { useFocusEffect, useScrollToTop } from 'expo-router';

import { ChevronRight, Settings2, Users } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { STUDY_POMODOROS, type AppPlanning, type AppStudyOverview, type AppStudyStopResult, type AppStudyTask } from '../../api/contract';
import {
  fetchPlanning,
  fetchStudyCity,
  fetchStudyCollection,
  fetchStudyOverview,
  planningOperation,
  rejoinPraesidiumGroup,
  setStudySubjects,
  setStudyTasks,
  startStudySession,
  updateStudySession,
} from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { buildingName, landmarkLine } from '../../blokken/buildings';
import { focusWindows, windowsFrom } from '../../blokken/clock';
import { themeToday } from '../../blokken/kerst';
import { rememberStudy } from '../../blokken/last';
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
import { burgieclanCourseOf, plannedMatch } from '../../blokken/planned';
import { widgetCity, widgetOverview } from '../../blokken/widget';
import { YellowHead, YellowHeadButton } from '../../components/YellowHead';
import { Button, Card, ErrorState, Loading, StaleNotice } from '../../components/ui';
import { allowedAppsReport, lockApps, lockReport, ownsLock, syncFocus, unlockApps } from '../../focus';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { nowInLeuven } from '../../planning/now';
import { useApp } from '../../state/app';
import { COLORS, FONTS, HEAD, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Sheet } from '../planning/PlanningSheets';
import { TabBarSpacer } from '../TabBar';
import { LandmarkImage, plotsOf } from './blokArt';
import { Island } from './BlokEiland';
import { canChooseLandmark, currentLandmark } from './BlokGroot';
import { BlokBezig } from './BlokBezig';
import { AvatarStack, currentGroup, GroupSheet, liveLine, presentMembers } from './BlokGroep';
import { BlokKlaar } from './BlokKlaar';
import { BlokStart, LandmarkPill, type StartInput } from './BlokStart';
import { ShowcaseTiles } from './BlokTegels';
import { SubjectPicker } from './BlokVak';
import type { StudiesTabs } from './tabs';

type BuildTasks = { id: string; tasks: AppStudyTask[] };

/** Het overzicht met de taken die op dit toestel al veranderden maar nog niet bewaard zijn. */
function withTasks(overview: AppStudyOverview, waiting: BuildTasks | null): AppStudyOverview {
  const { session } = overview;
  if (!waiting || !session?.build || session.build.id !== waiting.id) return overview;
  return { ...overview, session: { ...session, build: { ...session.build, tasks: waiting.tasks } } };
}

/**
 * Samen blokken.
 *
 * **Je bouwt een gebouw uit Leuven door te studeren** (december 2026, de pixelstad):
 * `BlokStart` kiest wat, `BlokBezig` is de werf, `BlokKlaar` wat het opleverde.
 *
 * **Dit scherm doet één ding: beginnen.** In de eerste versie stonden de groep, de
 * ranglijsten en je cijfers eronder, en dat was veel te druk. Nu zijn dat
 * tegels: je groep (`src/screens/studiegroep/[id].tsx`) en Mijn Leuven
 * (`src/screens/leuven.tsx`, alles over jou), met
 * de verzameling en de winkel (`ShowcaseTiles`) er laag onder. Zet hier niets bij dat daar past.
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
  const [pickingGroup, setPickingGroup] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [landmarkOpen, setLandmarkOpen] = useState(false);
  const [finished, setFinished] = useState<AppStudyStopResult | null>(null);
  /** Of wat er net stopte een stopwatch was: dan kies je daarna zelf het gebouw. */
  const [finishedStopwatch, setFinishedStopwatch] = useState(false);
  /** Het blad om tijdens de sessie een ander vak te kiezen; `null` is dicht. */
  const [subjectDraft, setSubjectDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // De klok telt lokaal door vanaf wat de server zei. `setTick` heeft geen waarde
  // die iemand leest; het enige doel is opnieuw tekenen, één keer per seconde.
  const [, setTick] = useState(0);
  const anchor = useRef(0);

  /** Taken die nog naar de server moeten. */
  const unsaved = useRef<BuildTasks | null>(null);
  /** Wat de server laatst zei, zonder de stappen die nog in de wachtrij staan. */
  const lastServer = useRef<AppStudyOverview | null>(null);
  const viewerId = viewer?.id ?? '';

  // `claim`: dit toestel zette net het slot voor deze sessie.
  const applyOverview = useCallback(
    (answer: AppStudyOverview, claim = false) => {
      // Een levensteken van voor een wijziging kan erna aankomen; dan telt het niet meer.
      if (lastServer.current && lastServer.current.now > answer.now) return;
      lastServer.current = answer;
      // Taken die nog niet bewaard zijn, winnen van wat de server al weet.
      const next = withTasks(answer, unsaved.current);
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
  // Stopte de sessie ergens anders terwijl je een vak koos, dan mag dat blad niet terugkomen bij de volgende.
  if (!session && subjectDraft !== null) setSubjectDraft(null);
  const groups = overview?.groups ?? [];
  const group = currentGroup(groups);
  const present = group ? presentMembers(group) : [];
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

  const openGroup = () => {
    if (group) router.push(`/studiegroep/${group.id}`);
    // Wie uit de praesidiumgroep stapte, moet er ook zonder andere groep weer in kunnen.
    else if (overview?.praesidiumGroup === 'left') setPickingGroup(true);
    else router.push('/studiegroep/nieuw');
  };

  /** De klok tikt enkel wanneer er iets te tikken valt. */
  useEffect(() => {
    if (!session || session.paused) return;
    const timer = setInterval(() => setTick((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [session]);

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

  /** Bewaart de taken, een voor een: de laatste stand wint, en zonder netwerk blijft ze wachten. */
  const sending = useRef(false);
  const sendTasks = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    try {
      while (unsaved.current) {
        const batch = unsaved.current;
        const answer = await setStudyTasks(batch.id, batch.tasks);
        if (unsaved.current === batch) unsaved.current = null;
        applyOverview(answer);
      }
    } catch (error) {
      // De server weigerde ze: dan geldt wat hij heeft. Anders proberen we het straks opnieuw.
      if (!shouldWait(error)) {
        unsaved.current = null;
        if (lastServer.current) applyOverview(lastServer.current);
        setProblem(messageFor(error instanceof Error ? error : null));
      }
    } finally {
      sending.current = false;
    }
  }, [applyOverview]);

  /** Wat een stop opleverde: het gebouw in `BlokKlaar`, of de melding dat het te kort was. */
  const finish = (stopped: AppStudyStopResult, stopwatch: boolean, tooShort: boolean) => {
    const waiting = unsaved.current;
    const result = waiting && stopped.build?.id === waiting.id ? { ...stopped, tasks: waiting.tasks } : stopped;
    // Nog eens op de dag dat je stopt: een sessie over middernacht begon gisteren.
    if (result.tasks) rememberStudy(result.subject, result.tasks);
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

  /** Wat er nu bij welk gebouw staat, om te weten wat er net veranderde. */
  const shownTasks = useRef<{ id: string; tasks: AppStudyTask[] } | null>(null);

  const ticking = useRef<Promise<void>>(Promise.resolve());
  const latestPlanning = useRef<AppPlanning | null>(null);
  useEffect(() => {
    latestPlanning.current = planning.data;
  }, [planning.data]);

  /** Stond de taak ook in je blokkalender, dan is ze daar ook af (`src/blokken/planned.ts`). */
  const tickPlanned = (about: string | null, before: AppStudyTask[], after: AppStudyTask[]) => {
    // Na elkaar: wie een vinkje meteen weer uitzet, moet ook in de blokkalender op "open" eindigen.
    ticking.current = ticking.current.then(() => tickNow(about, before, after));
  };
  const tickNow = async (about: string | null, before: AppStudyTask[], after: AppStudyTask[]) => {
    const today = nowInLeuven().date;
    for (const task of after) {
      if (task.done === (before.find((item) => item.text === task.text)?.done ?? false)) continue;
      const planned = plannedMatch(latestPlanning.current, about, task.text, today);
      if (!planned || planned.done === task.done) continue;
      try {
        const answer = await planningOperation(locale, { op: 'taskDone', id: planned.id, value: task.done });
        latestPlanning.current = answer;
        planning.replace(answer, true);
      } catch {
        // Je sessie gaat voor; in de blokkalender vink je ze dan zelf af.
      }
    }
  };

  /** Een ander vak tijdens de sessie: de server hangt de hele sessie eraan. */
  const changeSubject = (next: string) => {
    if (!session || next.trim() === (session.subject ?? '')) return;
    void call(async () => {
      await flush();
      const answer = await updateStudySession({ action: 'heartbeat', subject: next.trim(), ...lockReport(session) });
      if (answer.session) rememberStudy(answer.session.subject, answer.session.build?.tasks ?? []);
      return answer;
    });
  };
  // Een tik op een vak kiest en sluit in één keer: de staat is dan nog die van ervoor.
  const pickedSubject = useRef('');
  const openSubject = () => {
    pickedSubject.current = session?.subject ?? '';
    setSubjectDraft(pickedSubject.current);
  };
  const closeSubject = () => {
    changeSubject(pickedSubject.current);
    setSubjectDraft(null);
  };
  const course = burgieclanCourseOf(planning.data, session?.subject ?? null);

  /** Afvinken staat er meteen, ook zonder netwerk; dan gaat het mee met het volgende levensteken. */
  const saveTasks = (buildId: string, tasks: AppStudyTask[]) => {
    const running = session?.build?.id === buildId ? session : null;
    const before = shownTasks.current?.id === buildId ? shownTasks.current.tasks : (running?.build?.tasks ?? finished?.tasks ?? []);
    const about = running ? running.subject : (finished?.build?.subject ?? null);
    shownTasks.current = { id: buildId, tasks };
    rememberStudy(about, tasks);
    tickPlanned(about, before, tasks);
    unsaved.current = { id: buildId, tasks };
    setOverview((current) =>
      current?.session?.build?.id === buildId
        ? { ...current, session: { ...current.session, build: { ...current.session.build, tasks } } }
        : current,
    );
    void sendTasks();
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
      void sendTasks();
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
  }, [viewer, session, applyOverview, flush, sendTasks]);

  /**
   * Terug in de app: meteen een levensteken, zodat de klok en de zaal kloppen
   * met wat de server telde terwijl de telefoon weg lag. Weggaan pauzeert niet:
   * de teller loopt door (zie boven). Stond er nog iets in de wachtrij, dan gaat dat eerst.
   */
  useEffect(() => {
    if (!viewerId) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void sendTasks();
      if (pendingSteps(viewerId).length > 0) void flush().catch(() => {});
      else if (session) {
        void updateStudySession({ action: 'heartbeat', ...lockReport(session) }).then((next) => applyOverview(next)).catch(() => {});
      }
    });
    return () => subscription.remove();
  }, [viewerId, session, applyOverview, flush, sendTasks]);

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
        // Wat je net in de blokkalender zette, moet je hier kunnen kiezen en afvinken.
        void planning.reload();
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

  const landmark = currentLandmark(overview);
  return (
    <ScrollView
      ref={topRef}
      style={styles.root}
      // Voor "Taak toevoegen" tijdens een sessie: de knop werkt meteen, en het veld blijft boven het klavier.
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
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
              <YellowHeadButton label={t('Instellingen', 'Settings')} onPress={() => setSettingsOpen(true)}>
                <Settings2 color={HEAD.onButton} size={19} />
              </YellowHeadButton>
            )
          }
        />
      </View>

      {session ? (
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
          onSubject={openSubject}
          onDocuments={course ? () => router.push(`/vak/${course}`) : undefined}
          footer={
            group ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${group.name}, ${liveLine(group)}`}
                onPress={openGroup}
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

        {session ? null : (
          <BlokStart
            // Vink je na het stoppen nog iets af, dan begint het startscherm daarna daarmee.
            // Elke dag begin je opnieuw, ook als het scherm de nacht open bleef.
            key={`${nowInLeuven().date}${finished ? '-klaar' : ''}`}
            overview={overview}
            planning={planning.data ?? null}
            busy={busy}
            settingsOpen={settingsOpen}
            onCloseSettings={() => setSettingsOpen(false)}
            landmarkOpen={landmarkOpen}
            onCloseLandmark={() => setLandmarkOpen(false)}
            onStart={(input, withLock) => void start(input, withLock)}
            onSaveSubjects={(subjects) => call(() => setStudySubjects(subjects))}
            onOverview={applyOverview}
          />
        )}

        {problem ? <Text style={styles.problem}>{problem}</Text> : null}

        {session ? null : (
          <View style={styles.doors}>
            <Door
              picture={
                group && present.length > 0 ? <AvatarStack members={present} /> : <Users color={COLORS.strong} size={26} />
              }
              title={group?.name ?? t('Blok samen', 'Study together')}
              line={group ? liveLine(group) : t('Maak een groep', 'Create a group')}
              onPress={openGroup}
            />
            <Door
              picture={
                landmark ? (
                  <LandmarkImage landmark={landmark} look={{ theme: themeToday(overview.theme), night: false }} width={34} />
                ) : (
                  <Island
                    plots={plotsOf((city.data?.builds ?? []).slice(-12))}
                    look={{ theme: themeToday(overview.theme), night: false }}
                    width={48}
                    label=""
                  />
                )
              }
              title={t('Mijn Leuven', 'My Leuven')}
              line={
                landmark
                  ? // De naam staat al in de pil eronder (`LandmarkPill`) en paste hier niet.
                    landmarkLine(landmark)
                  : canChooseLandmark(overview)
                    ? t('Kies een groot bouwwerk', 'Choose a landmark')
                    : t(`${formatSpan(overview.weekSeconds)} deze week`, `${formatSpan(overview.weekSeconds)} this week`)
              }
              onPress={() => router.push('/leuven')}
            />
          </View>
        )}
        {session ? null : <ShowcaseTiles overview={overview} collection={collection.data} />}
        {/* Wie al een groot bouwwerk bouwt, ziet het hier, onder de tegels; zonder staat de vraag boven (in `BlokStart`). */}
        {!session && landmark ? <LandmarkPill landmark={landmark} onPress={() => setLandmarkOpen(true)} /> : null}
      </View>

      {pickingGroup ? (
        <GroupSheet
          groups={groups}
          activeId={null}
          onPick={(id) => {
            setPickingGroup(false);
            router.push(`/studiegroep/${id}`);
          }}
          onNew={() => {
            setPickingGroup(false);
            router.push('/studiegroep/nieuw');
          }}
          onRejoin={() => {
            setPickingGroup(false);
            void call(rejoinPraesidiumGroup);
          }}
          onClose={() => setPickingGroup(false)}
        />
      ) : null}
      {subjectDraft !== null && session ? (
        <Sheet
          visible
          title={t('Waaraan werk je?', 'What are you working on?')}
          onClose={closeSubject}
        >
          <Text style={styles.sheetNote}>{t('Je hele sessie telt voor het vak dat je kiest.', 'Your whole session counts for the course you choose.')}</Text>
          <SubjectPicker
            value={subjectDraft}
            onChange={(next) => {
              pickedSubject.current = next;
              setSubjectDraft(next);
            }}
            subjects={overview.subjects}
            planning={planning.data}
            onDone={closeSubject}
          />
        </Sheet>
      ) : null}
      {finished ? (
        <BlokKlaar
          result={finished}
          stopwatch={finishedStopwatch}
          locked={(overview.lockedBuildings ?? []).map((entry) => entry.key)}
          theme={themeToday(overview.theme)}
          onTasks={saveTasks}
          onCity={() => {
            setFinished(null);
            router.push('/leuven');
          }}
          onClose={() => setFinished(null)}
        />
      ) : null}
      <TabBarSpacer />
    </ScrollView>
  );
}

/** Een witte tegel onderaan: een beeld, een naam en één regel stand. */
function Door({ picture, title, line, onPress }: { picture: React.ReactNode; title: string; line: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${line}`}
      onPress={onPress}
      style={({ pressed }) => [styles.door, pressed && styles.pressed]}
    >
      <View style={styles.doorPicture}>{picture}</View>
      <View>
        <Text style={styles.doorTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.doorLine} numberOfLines={1}>
          {line}
        </Text>
      </View>
    </Pressable>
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
  sheetNote: { ...TYPE.small, color: COLORS.muted },
  problem: { ...TYPE.small, color: COLORS.ink, textAlign: 'center' },
  pressed: { opacity: 0.6 },
  doors: { flexDirection: 'row', gap: SPACING.md },
  door: { flex: 1, minWidth: 0, gap: 6, paddingHorizontal: 14, paddingVertical: SPACING.md, borderRadius: 20, backgroundColor: COLORS.raised, ...CARD_SHADOW },
  doorPicture: { height: 36, flexDirection: 'row', alignItems: 'center' },
  doorTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  doorLine: { ...TYPE.small, color: COLORS.muted },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  groupRowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
});
