import { useFocusEffect, useScrollToTop } from 'expo-router';

import { ChevronRight, Settings2, Users } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { STUDY_MAX_TASKS, STUDY_POMODOROS, type AppPlanning, type AppStudyGroup, type AppStudyOverview, type AppStudyStopResult, type AppStudyTask } from '../../api/contract';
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
  stopStudySession,
  updateStudySession,
} from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { noteStudying, syncBlokReminders } from '../../blokReminders';
import { landmarkLine } from '../../blokken/buildings';
import { endBreak } from '../../blokken/breather';
import { focusWindows, windowsFrom } from '../../blokken/clock';
import { cacheStudyOverview, markBeat, sendBeat, sinceBeat } from '../../blokken/keepAlive';
import { themeToday } from '../../blokken/kerst';
import { rememberStudy } from '../../blokken/last';
import { asksSwitch, sameSubject, setNextStudy, useNextStudy, type NextStudy } from '../../blokken/next';
import {
  keepTaskSubjects,
  queueTasks,
  settleTasks,
  isPostponed,
  postpone,
  tasksOfSubject,
  taskSubject,
  waitingTasks,
  type BuildTasks,
} from '../../blokken/sessionTasks';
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
import { burgieclanCourseOf, plannedMatch, planningKeyOf, SUBJECT_LENGTH, TASK_LENGTH, taskOfSubject } from '../../blokken/planned';
import { widgetCity, widgetOverview } from '../../blokken/widget';
import { YellowHead, YellowHeadButton } from '../../components/YellowHead';
import { Button, Card, ErrorState, Loading, StaleNotice } from '../../components/ui';
import {
  allowedAppsReport,
  isFocusTransitioning,
  isLockedHere,
  lockApps,
  lockError,
  lockReport,
  ownsLock,
  pauseApps,
  releaseFocusHold,
  syncFocus,
  unlockApps,
} from '../../focus';
import { formatSpan } from '../../format';
import { useDevMode } from '../../devMode';
import { t } from '../../i18n';
import { AFTER_PUSH_MS, useTabRouter } from '../../navigation';
import { nextWorkday } from '../../planning/blok';
import { nowInLeuven } from '../../planning/now';
import { taskOn } from '../../planning/spread';
import { useApp } from '../../state/app';
import { COLORS, FONTS, HEAD, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { TabBarSpacer } from '../TabBar';
import { LandmarkImage, plotsOf } from './blokArt';
import { Island } from './BlokEiland';
import { canChooseLandmark, currentLandmark } from './BlokGroot';
import { BlokBezig } from './BlokBezig';
import { AvatarStack, currentGroup, GroupSheet, liveLine, presentMembers } from './BlokGroep';
import { BlokKlaar } from './BlokKlaar';
import { BlokStart, LandmarkPill, type StartInput } from './BlokStart';
import { BlokVergeten } from './BlokVergeten';
import { ShowcaseTiles } from './BlokTegels';
import { NextExamCard } from './BlokExamens';
import { todayKey } from '../../monthGrid';
import type { StudiesTabs } from './tabs';


/** Het overzicht met de taken die op dit toestel al veranderden maar nog niet bewaard zijn. */
function withTasks(overview: AppStudyOverview, userId: string): AppStudyOverview {
  const { session } = overview;
  const waiting = session?.build && waitingTasks(userId).find((entry) => entry.id === session.build?.id);
  if (!waiting || !session?.build) return overview;
  return { ...overview, session: { ...session, build: { ...session.build, tasks: waiting.tasks } } };
}

/** Zet je vak en je open taken klaar voor straks; een taak van het vak ervoor hoort daar niet bij. */
function rememberOwn(build: string | null, subject: string | null, tasks: AppStudyTask[]): void {
  rememberStudy(subject, build ? tasksOfSubject(build, tasks, subject).filter((task) => !isPostponed(build, task.text)) : tasks);
}

/**
 * De taak erbij, of dezelfde lijst als ze er al staat of er geen plaats meer is. Heet een taak van
 * een ander vak al zo, dan komt het vak erbij: een sessie herkent haar taken aan hun tekst.
 */
function addedTask(build: string, tasks: AppStudyTask[], text: string, subject: string | null): AppStudyTask[] {
  const other = tasks.some((task) => task.text === text) && taskSubject(build, text, subject) !== subject;
  const name = other && subject ? taskOfSubject(subject, text) : text;
  if (tasks.length >= STUDY_MAX_TASKS || tasks.some((task) => task.text === name)) return tasks;
  return [...tasks, { text: name, done: false }];
}

/** Waarom het slot niet aan kon, met de code erbij: die vraagt de gebruiker in Feedback App mee te sturen. */
function lockFailed(): string {
  const code = lockError();
  return code
    ? t(`Het slot kon niet aan (${code}).`, `The lock could not be turned on (${code}).`)
    : t('Het slot kon niet aan.', 'The lock could not be turned on.');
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
 * Daaronder staat sinds december 2026 je volgende examen (`NextExamCard`), boven je grote
 * bouwwerk: zo vroeg de gebruiker het.
 *
 * **De klok loopt hier lokaal en de waarheid staat op de server.** De app telt elke
 * seconde door vanaf wat ze kreeg, en meldt zich elke minuut opnieuw, en bij elke start
 * en terugkeer in de app, ook buiten Blokken (`src/blokken/keepAlive.ts`). Blijft dat
 * levensteken weg, dan telt de server de sessie tot het laatste moment waarop hij
 * wist dat ze liep; zie `lib/app-api/study.ts` aan de andere kant.
 *
 * **De teller loopt door buiten de app** (sinds november 2026; tot dan was weg
 * uit de app pauze). Wie studeert, legt zijn telefoon weg. Pauzeren doe je met de
 * knop. Blijft de app langer dan drie uur dicht, dan telt de server niet verder dan
 * drie uur na het laatste levensteken (`STUDY_AWAY_SECONDS` op de site), zodat een
 * vergeten teller geen nacht oplevert. Sinds 20 december 2026 (intake #44) vraagt dit
 * scherm dan "Vergeten je timer af te zetten?" (`BlokVergeten`): nee telt alles en de
 * teller loopt door, ja stopt op het moment dat je kiest. Een pauze van drie uur sluit
 * wel meteen.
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
const EMPTY_GROUPS: AppStudyGroup[] = [];

/**
 * Samen blokken, het eerste tabblad van Studies (`src/screens/tab-studies.tsx`).
 * `tabs` zijn de pillen van de gele kop (`YellowHead`); elk tabblad tekent zijn
 * eigen kop zodat de regel eronder bij de inhoud past.
 */
export function BlokkenView({
  tabs,
  openSettings,
}: {
  tabs: StudiesTabs;
  /** Vanuit Instellingen of Zoeken: het blad met de instellingen gaat open. Een nieuw volgnummer telt opnieuw. */
  openSettings?: string;
}) {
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
  // Na het inschuiven van het scherm: een blad dat vroeger opent, laat iOS vallen.
  useEffect(() => {
    if (!openSettings) return;
    const timer = setTimeout(() => setSettingsOpen(true), AFTER_PUSH_MS);
    return () => clearTimeout(timer);
  }, [openSettings]);
  const dev = useDevMode();
  const [landmarkOpen, setLandmarkOpen] = useState(false);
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

  /** Wat er nu bij welk gebouw staat, om te weten wat er net veranderde. */
  const shownTasks = useRef<BuildTasks | null>(null);
  /** Wat de server laatst zei, zonder de stappen die nog in de wachtrij staan. */
  const lastServer = useRef<AppStudyOverview | null>(null);
  const viewerId = viewer?.id ?? '';

  // `claim`: dit toestel zette net het slot voor deze sessie.
  const applyOverview = useCallback(
    (answer: AppStudyOverview, claim = false) => {
      const nextAt = new Date(answer.now).getTime();
      const prevAt = lastServer.current ? new Date(lastServer.current.now).getTime() : 0;
      // Een traag levensteken van voor een pauze of hervatting mag het scherm niet terugdraaien.
      if (!claim && nextAt < prevAt) return;
      lastServer.current = answer;
      if (viewerId) cacheStudyOverview(viewerId, answer);
      // Taken die nog niet bewaard zijn, winnen van wat de server al weet.
      const next = withTasks(answer, viewerId);
      const shown = viewerId ? withPending(next, viewerId) : next;
      syncFocus(shown, claim, shown !== next);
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
  // Je bent begonnen: de ochtendmelding "Tijd om te beginnen" hoeft vandaag niet meer.
  const studying = session !== null;
  useEffect(() => {
    if (studying) noteStudying();
  }, [studying]);
  // Zonder lopende teller alles; met een teller enkel de werf, behalve in developer mode.
  const showAll = !session || dev;
  // Tijdens een sessie valt er niets in te stellen; anders sprong het blad open zodra je stopt.
  if (settingsOpen && !showAll) setSettingsOpen(false);
  const [lockCheck, setLockCheck] = useState(0);
  // Controleert de echte staat van het slot bij sessiewissel, terugkeer en na de Android-startmarge,
  // zonder elke seconde van de klok over de native brug te gaan.
  const lockedHere = useMemo(() => {
    void appActive;
    void focusCount;
    void lockCheck;
    return isLockedHere(session);
  }, [session, appActive, focusCount, lockCheck]);

  useEffect(() => {
    if (!session?.locked || session.paused || !appActive) return;
    const timer = setTimeout(() => setLockCheck((value) => value + 1), 3_000);
    return () => clearTimeout(timer);
  }, [session, appActive]);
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

  const openGroup = () => {
    if (group) router.push(`/studiegroep/${group.id}`);
    // Wie uit de praesidiumgroep stapte, moet er ook zonder andere groep weer in kunnen.
    else if (overview?.praesidiumGroup === 'left') setPickingGroup(true);
    else router.push('/studiegroep/nieuw');
  };

  const onBlokken = tabs.value === 'blokken';

  /**
   * De klok tikt enkel wanneer dit tabblad openstaat, de app actief is en de sessie loopt. Bij een
   * pomodoro waar je zelf pauze neemt, ook tijdens die pauze: dan telt ze haar eigen lengte af
   * (intake #51, 21 december 2026; tot dan bleef dat getal staan).
   */
  const manualBreak = Boolean(session?.paused && session.build?.pomodoro?.manual);
  useEffect(() => {
    if (!session || (session.paused && !manualBreak) || session.awaySince || !focused || !onBlokken || !appActive) return;
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') setTick((value) => value + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [session, manualBreak, focused, onBlokken, appActive]);

  // Wacht de sessie op de vraag of je je timer vergat, dan telt er niets bij tot het antwoord.
  // Nooit onder nul, ook niet als de klok van het toestel intussen achteruit ging.
  const elapsed =
    session && !session.paused && !session.awaySince && anchor.current ? Math.max(0, Math.floor((Date.now() - anchor.current) / 1000)) : 0;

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

  /**
   * Bewaart de taken, een voor een: de laatste stand wint, en zonder netwerk blijft ze op het
   * toestel wachten (`src/blokken/sessionTasks.ts`). Een pauze of stop die nog wacht, gaat
   * altijd eerst: die draagt een moment, en elk ander teken van leven kan dat verschuiven.
   */
  const sending = useRef(false);
  const sendTasks = useCallback(async () => {
    if (!viewerId || sending.current) return;
    sending.current = true;
    let batch: BuildTasks | undefined;
    try {
      while (pendingSteps(viewerId).length === 0 && (batch = waitingTasks(viewerId)[0])) {
        const answer = await setStudyTasks(batch.id, batch.tasks);
        settleTasks(viewerId, batch);
        applyOverview(answer);
      }
    } catch (error) {
      // De server weigerde ze: dan geldt wat hij heeft. Anders proberen we het straks opnieuw.
      if (batch && !shouldWait(error)) {
        settleTasks(viewerId, batch);
        const shown = lastServer.current;
        if (shown) applyOverview(shown);
        // Over een gebouw van eerder zwijgen we: daar kan je nu niets meer aan doen.
        if (batch.id === shownTasks.current?.id) setProblem(messageFor(error instanceof Error ? error : null));
      }
    } finally {
      sending.current = false;
    }
  }, [applyOverview, viewerId]);

  /** Wat een stop opleverde: het gebouw in `BlokKlaar`, of de melding dat het te kort was. */
  const finish = (stopped: AppStudyStopResult, stopwatch: boolean, tooShort: boolean) => {
    const waiting = waitingTasks(viewerId).find((entry) => entry.id === stopped.build?.id);
    const result = waiting ? { ...stopped, tasks: waiting.tasks } : stopped;
    // Nog eens op de dag dat je stopt: een sessie over middernacht begon gisteren.
    if (result.tasks) rememberOwn(result.build?.id ?? null, result.subject, result.tasks);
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

  /** Alles wat nog op het toestel wacht: eerst de stappen, dan de taken. */
  const sendAll = useCallback(async () => {
    await flush();
    await sendTasks();
  }, [flush, sendTasks]);

  /**
   * Pauzeren, hervatten of stoppen: meteen doorgestuurd, of zonder netwerk eerst op het
   * toestel en later naar de server (`src/blokken/offline.ts`). Wat het slot moet doen,
   * gebeurde al voor dit opgeroepen wordt. Geeft `false` wanneer de server weigerde.
   */
  const act = async (action: StepAction, claim = false): Promise<boolean> => {
    if (!viewerId || !session) return false;
    setBusy(true);
    setProblem(null);
    const step = { ...action, userId: viewerId, key: sessionKey(session), build: session.build?.id, at: Date.now() } as PendingStep;
    // Staat er al iets in de wachtrij, dan komt dit erachter: de volgorde telt.
    const queued = pendingSteps(viewerId).length > 0;
    if (queued) queueStep(step);
    try {
      const result = queued ? await flushPending(viewerId) : await sendStep(step, false);
      releaseFocusHold();
      settle(result, claim, !queued && Boolean(session.build));
      return true;
    } catch (error) {
      if (!shouldWait(error)) {
        releaseFocusHold();
        // De server weigerde het hervatten: dan hoort het slot er ook niet op.
        if (action.kind === 'update' && action.input.action === 'resume' && action.input.locked) unlockApps();
        else if (action.kind === 'update' && action.input.action === 'pause') void resource.reload();
        setProblem(messageFor(error instanceof Error ? error : null));
        return false;
      }
      if (!queued) queueStep(step);
      releaseFocusHold();
      if (lastServer.current) applyOverview(lastServer.current, claim);
      setProblem(
        isOffline(error)
          ? t(
              'Geen verbinding. Het staat al zo op je toestel; we geven het door zodra je weer netwerk hebt.',
              'No connection. It is already done on your phone; we will pass it on as soon as you are back online.',
            )
          : messageFor(error instanceof Error ? error : null),
      );
      return true;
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
      // Wie zelf pauze neemt, heeft geen vaste rondes: het slot blijft dan aan zoals bij een timer.
      const cycle = entry && !input.manualBreaks && { focusSeconds: entry.focus * 60, restSeconds: entry.rest * 60 };
      const now = Date.now();
      const locked = withLock && (await lockApps(null, cycle ? (until) => windowsFrom(now, cycle, now, until) : undefined));
      // Je teller loopt dan zonder slot; zeg dat, anders denk je dat je apps dicht zijn.
      if (withLock && !locked && lockError()) setProblem(lockFailed());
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
      const locked = await lockApps(null, windows);
      if (!locked) throw new Error(lockFailed());
      try {
        return await updateStudySession({ action: 'heartbeat', locked: true, ...(await allowedAppsReport()) });
      } catch (error) {
        unlockApps();
        throw error;
      }
    }, true);

  /** Ook zonder netwerk: het slot gaat er bij een pauze meteen af en bij hervatten weer op. */
  const pauseOrResume = async () => {
    if (!session || busy) return;
    if (!session.paused) {
      const report = lockReport(session);
      if (ownsLock(session)) pauseApps();
      await act({ kind: 'update', input: { action: 'pause', ...report } });
      return;
    }
    // Terug aan het werk: het seintje van je pauze hoeft niet meer.
    endBreak();
    // Enkel wie het slot had, houdt het; een tweede toestel neemt het niet over.
    if (!session.locked || !ownsLock(session)) {
      await act({ kind: 'update', input: { action: 'resume' } });
      return;
    }
    setBusy(true);
    setProblem(null);
    let locked = false;
    try {
      locked = await lockApps(null, windows);
    } finally {
      setBusy(false);
    }
    const failed = !locked && lockError() ? lockFailed() : null;
    const ok = await act({ kind: 'update', input: { action: 'resume', locked } }, locked);
    if (ok && failed) setProblem(failed);
  };

  const skipBreak = () => call(() => updateStudySession({ action: 'skipBreak', ...lockReport(session) }));

  /**
   * Van vak wisselen zonder te stoppen: de server knipt de sessie, het gebouw loopt door. Met
   * `task` komt die taak erbij, zodra het nieuwe vak er staat.
   */
  const switchSubject = (subject: string, task: string | null = null) =>
    call(async () => {
      await flush();
      const build = session?.build;
      const answer = await updateStudySession({ action: 'heartbeat', subject, ...lockReport(session) });
      if (build) keepTaskSubjects(build.id, build.tasks ?? [], session.subject);
      // Wat je intussen afvinkte, telt mee: vertrek van wat er nu op het scherm staat.
      const current = (shownTasks.current?.id === build?.id ? shownTasks.current?.tasks : build?.tasks) ?? [];
      const tasks = build && task ? addedTask(build.id, current, task, answer.session?.subject ?? subject) : current;
      if (build && tasks !== current) {
        shownTasks.current = { id: build.id, tasks };
        queueTasks(viewerId, { id: build.id, tasks });
      }
      if (answer.session) rememberOwn(build?.id ?? null, answer.session.subject, tasks);
      return answer;
    }).then(() => sendTasks());

  /** De timer bij een taak of vak, terwijl er al een teller loopt: wisselen, en de taak erbij. */
  const wish = useNextStudy();
  const takeWish = (wanted: NextStudy) => {
    setNextStudy(null);
    const build = session?.build;
    const subject = wanted.subject.slice(0, SUBJECT_LENGTH).trim();
    const task = wanted.task?.slice(0, TASK_LENGTH).trim() || null;
    // Een taak zonder vak komt er gewoon bij: je sessie houdt haar vak.
    if (subject && !sameSubject(subject, session?.subject ?? '')) void switchSubject(subject, task);
    else if (build && task) {
      const next = addedTask(build.id, build.tasks ?? [], task, session?.subject ?? null);
      if (next !== build.tasks) saveTasks(build.id, next);
    }
  };

  // Hetzelfde vak, en de taak staat er al: dan valt er niets te vragen, en mag de wens niet blijven
  // hangen. Anders stond ze na het stoppen opnieuw klaar, in plaats van je open taken.
  const settled = Boolean(session && wish && !asksSwitch(wish, session.subject ?? '', session.build ? tasksOfSubject(session.build.id, session.build.tasks ?? [], session.subject) : []));
  useEffect(() => {
    if (settled) setNextStudy(null);
  }, [settled]);

  /** Het slot gaat er meteen af, ook zonder netwerk: niemand blijft opgesloten. */
  const stop = async () => {
    if (!viewerId || !session) return;
    endBreak();
    const report = lockReport(session);
    if (ownsLock(session)) unlockApps();
    // Viel het slot al eerder weg, dan zegt de server eerst tot wanneer het er stond.
    if (report.locked === false) {
      queueStep({ kind: 'update', input: { action: 'heartbeat', ...report }, userId: viewerId, key: sessionKey(session), build: session.build?.id, at: Date.now() });
    }
    await act({ kind: 'stop', stopwatch: session.build?.mode === 'stopwatch' });
  };

  const ticking = useRef<Promise<void>>(Promise.resolve());
  const latestPlanning = useRef<AppPlanning | null>(null);
  useEffect(() => {
    latestPlanning.current = planning.data;
  }, [planning.data]);

  /** Stond de taak ook in je blokkalender, dan is ze daar ook af (`src/blokken/planned.ts`). */
  const tickPlanned = (about: (text: string) => string | null, before: AppStudyTask[], after: AppStudyTask[]) => {
    // Na elkaar: wie een vinkje meteen weer uitzet, moet ook in de blokkalender op "open" eindigen.
    ticking.current = ticking.current.then(() => tickNow(about, before, after));
  };
  const tickNow = async (about: (text: string) => string | null, before: AppStudyTask[], after: AppStudyTask[]) => {
    const today = nowInLeuven().date;
    for (const task of after) {
      if (task.done === (before.find((item) => item.text === task.text)?.done ?? false)) continue;
      const planned = plannedMatch(latestPlanning.current, about(task.text), task.text, today, task.done);
      if (!planned || planned.done === task.done) continue;
      try {
        const answer = await planningOperation(locale, { op: 'taskDone', id: planned.id, value: task.done });
        latestPlanning.current = answer;
        planning.replace(answer, true);
        syncBlokReminders(answer.block);
      } catch {
        // Je sessie gaat voor; in de blokkalender vink je ze dan zelf af.
      }
    }
  };

  /**
   * Wat na het stoppen nog open staat, naar morgen in je blokkalender (of naar de eerste dag die
   * niet vrij is): ze verschuift als ze
   * gepland stond, en komt er anders bij. Enkel op een tik, dus er wordt niets voor je gepland.
   */
  const toTomorrow = async (buildId: string, text: string): Promise<boolean> => {
    const known = latestPlanning.current;
    if (!known) return false;
    const today = nowInLeuven().date;
    const subject = taskSubject(buildId, text, finished?.build?.subject ?? null);
    const planned = plannedMatch(known, subject, text, today, true);
    const date = nextWorkday(known.block?.freeDays ?? [], today);
    try {
      const answer = await planningOperation(
        locale,
        planned && !planned.done
          ? { op: 'updateTask', id: planned.id, task: taskOn(planned, date) }
          : { op: 'addTask', task: { date, subject: planningKeyOf(known, subject), title: text } },
      );
      latestPlanning.current = answer;
      planning.replace(answer, true);
      syncBlokReminders(answer.block);
      // Anders stond ze bij Blokken vandaag weer klaar, en telde een vinkje niet in je kalender.
      postpone(buildId, text);
      rememberOwn(buildId, finished?.build?.subject ?? null, shownTasks.current?.id === buildId ? shownTasks.current.tasks : (finished?.tasks ?? []));
      return true;
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
      return false;
    }
  };

  /** Het vak op Burgieclan, voor de documenten tijdens je sessie. */
  const course = burgieclanCourseOf(planning.data, session?.subject ?? null);

  /**
   * "Nee, laat alles meetellen" (intake #44): de tijd zonder de app telt, en de teller loopt
   * door. Stond het slot op dit toestel aan voor het bij `awaySince` open ging, dan zetten we
   * het voor de rest van de sessie weer aan (de server knipt het stuk zonder slot ertussen
   * netjes apart op `lockLostAt`).
   */
  const keepAway = async () => {
    if (!session || busy) return;
    const owned = Boolean(session.locked && ownsLock(session));
    const report = lockReport(session);
    setBusy(true);
    setProblem(null);
    try {
      let nextOverview = await updateStudySession({ action: 'countAway', ...report });
      let claim = false;
      const next = nextOverview.session;
      if (owned && next && !next.paused && !next.awaySince && (!next.locked || !isLockedHere(next))) {
        const locked = await lockApps(next.closesAt, (until) => focusWindows(next, Date.now(), until));
        if (locked) {
          claim = true;
          if (!next.locked) {
            try {
              nextOverview = await updateStudySession({ action: 'heartbeat', locked: true, ...(await allowedAppsReport()) });
            } catch (error) {
              unlockApps();
              claim = false;
              setProblem(messageFor(error instanceof Error ? error : null));
            }
          }
        } else if (lockError()) {
          setProblem(lockFailed());
        }
      }
      applyOverview(nextOverview, claim);
    } catch (error) {
      setProblem(messageFor(error instanceof Error ? error : null));
    } finally {
      setBusy(false);
    }
  };

  /**
   * "Ja": stoppen op het moment dat je koos. Eerst telt de server tot daar (`countAway` met
   * `at`), dan stopt hij daar. Vraagt netwerk, zoals beginnen; een stopwatch kiest daarna
   * zijn gebouw in `BlokKlaar`.
   */
  const stopAt = async (at: number) => {
    if (!session) return;
    endBreak();
    const when = new Date(at).toISOString();
    const build = session.build?.id;
    const report = lockReport(session);
    if (ownsLock(session)) unlockApps();
    setBusy(true);
    setProblem(null);
    try {
      await updateStudySession({ action: 'countAway', at: when, build, ...report });
      const result = await stopStudySession({ at: when, build });
      releaseFocusHold();
      applyOverview(result.overview);
      finish(result, session.build?.mode === 'stopwatch', Boolean(session.build));
    } catch (error) {
      setProblem(messageFor(error instanceof Error ? error : null));
    } finally {
      setBusy(false);
    }
  };

  /** Afvinken staat er meteen, ook zonder netwerk; dan gaat het mee met het volgende levensteken. */
  const saveTasks = (buildId: string, tasks: AppStudyTask[]) => {
    const running = session?.build?.id === buildId ? session : null;
    const before = shownTasks.current?.id === buildId ? shownTasks.current.tasks : (running?.build?.tasks ?? finished?.tasks ?? []);
    const about = running ? running.subject : (finished?.build?.subject ?? null);
    shownTasks.current = { id: buildId, tasks };
    rememberOwn(buildId, about, tasks);
    tickPlanned((text) => taskSubject(buildId, text, about), before, tasks);
    queueTasks(viewerId, { id: buildId, tasks });
    setOverview((current) =>
      current?.session?.build?.id === buildId
        ? { ...current, session: { ...current.session, build: { ...current.session.build, tasks } } }
        : current,
    );
    void sendTasks();
  };

  /** Een vak dat je pas na het stoppen koos: ook dat staat straks weer klaar, en telt voor je taken. */
  const lateSubject = (buildId: string, subject: string) => {
    const next = subject || null;
    const tasks = shownTasks.current?.id === buildId ? shownTasks.current.tasks : (finished?.tasks ?? []);
    rememberOwn(buildId, next, tasks);
    setFinished((current) =>
      current?.build?.id === buildId ? { ...current, subject: next, build: { ...current.build, subject: next } } : current,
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
    const tick = () => {
      if (AppState.currentState !== 'active' || isFocusTransitioning()) return;
      // Eerst wat zonder netwerk gebeurde; het antwoord daarop is ook het levensteken.
      if (pendingSteps(viewer.id).length > 0) {
        markBeat();
        void sendAll().catch(() => {});
        return;
      }
      void sendTasks();
      if (session) {
        void sendBeat(session).then((next) => applyOverview(next)).catch(() => {});
      } else {
        void fetchStudyOverview().then((next) => applyOverview(next)).catch(() => {});
      }
    };
    // Dit effect begint opnieuw bij elk antwoord, dus de tijdklok alleen haalde de minuut
    // niet wie kort keek. Is het laatste teken een minuut oud (net geopend na een koude
    // start), dan vertrekt er meteen een (`src/blokken/keepAlive.ts`).
    if (session && sinceBeat() >= HEARTBEAT_MS) tick();
    const timer = setInterval(tick, period);
    return () => clearInterval(timer);
  }, [viewer, session, applyOverview, sendAll, sendTasks]);

  /**
   * Terug in de app: meteen een levensteken, zodat de klok en de zaal kloppen
   * met wat de server telde terwijl de telefoon weg lag. Weggaan pauzeert niet:
   * de teller loopt door (zie boven). Stond er nog iets in de wachtrij, dan gaat dat eerst.
   */
  useEffect(() => {
    if (!viewerId) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || isFocusTransitioning()) return;
      void sendAll().catch(() => {});
      if (session && pendingSteps(viewerId).length === 0) {
        void sendBeat(session).then((next) => applyOverview(next)).catch(() => {});
      }
    });
    return () => subscription.remove();
  }, [viewerId, session, applyOverview, sendAll]);

  // Bij het openen: wat nog wachtte, meteen proberen.
  useEffect(() => {
    void sendAll().catch(() => {});
  }, [sendAll]);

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
            // In developer mode wel (`src/devMode.ts`).
            session && !dev ? undefined : (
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
          lockedHere={lockedHere}
          elapsed={elapsed}
          visible={focused}
          problem={problem}
          busy={busy}
          onLock={() => void lockNow()}
          onPause={() => void pauseOrResume()}
          onSkipBreak={() => void skipBreak()}
          onStop={() => void stop()}
          onTasks={saveTasks}
          planning={planning.data ?? null}
          onSubject={(subject) => void switchSubject(subject)}
          wish={wish}
          onWish={takeWish}
          onNoWish={() => setNextStudy(null)}
          onDocuments={course ? () => router.push(`/vak/${course}`) : undefined}
          onCards={() => router.push({ pathname: '/flashcards', params: { vak: session.subject ?? '' } })}
          away={
            session.awaySince ? (
              <BlokVergeten session={session} busy={busy} onKeep={() => void keepAway()} onStopAt={(at) => void stopAt(at)} />
            ) : undefined
          }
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

        {session && dev ? (
          <Text style={styles.devNote}>
            {t(
              'Developer mode: wat hieronder staat, zie je enkel zelf terwijl je teller loopt.',
              'Developer mode: only you see what follows while your timer runs.',
            )}
          </Text>
        ) : null}
        {!showAll ? null : (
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
            onStart={(input, withLock) =>
              session
                ? Alert.alert(t('Je teller loopt al', 'Your timer is already running'), t('Stop hem eerst.', 'Stop it first.'))
                : void start(input, withLock)
            }
            onSaveSubjects={(subjects) => call(() => setStudySubjects(subjects))}
            onOverview={applyOverview}
          />
        )}

        {problem ? <Text style={styles.problem}>{problem}</Text> : null}

        {!showAll ? null : (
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
        {!showAll ? null : <ShowcaseTiles overview={overview} collection={collection.data} />}
        {/* Je volgende examen, of de vraag om ze in te vullen (december 2026); onder de tegels, boven je grote bouwwerk. */}
        {showAll && planning.data?.available && planning.data.block ? (
          <NextExamCard exams={planning.data.block.exams} today={planning.data.today || todayKey()} />
        ) : null}
        {/* Wie al een groot bouwwerk bouwt, ziet het hier, onder de tegels; zonder staat de vraag boven (in `BlokStart`). */}
        {showAll && landmark ? <LandmarkPill landmark={landmark} onPress={() => setLandmarkOpen(true)} /> : null}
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
      {finished ? (
        <BlokKlaar
          result={finished}
          stopwatch={finishedStopwatch}
          locked={(overview.lockedBuildings ?? []).map((entry) => entry.key)}
          secret={overview.secretBuildings}
          theme={themeToday(overview.theme)}
          subjects={overview.subjects}
          planning={planning.data ?? null}
          onTasks={saveTasks}
          onSubject={lateSubject}
          onTomorrow={planning.data?.available && planning.data.block ? toTomorrow : undefined}
          nextDay={nextWorkday(planning.data?.block?.freeDays ?? [], nowInLeuven().date)}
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
  problem: { ...TYPE.small, color: COLORS.ink, textAlign: 'center' },
  devNote: { ...TYPE.small, color: COLORS.muted, textAlign: 'center' },
  pressed: { opacity: 0.6 },
  doors: { flexDirection: 'row', gap: SPACING.md },
  door: { flex: 1, minWidth: 0, gap: 6, paddingHorizontal: 14, paddingVertical: SPACING.md, borderRadius: 20, backgroundColor: COLORS.raised, ...CARD_SHADOW },
  doorPicture: { height: 36, flexDirection: 'row', alignItems: 'center' },
  doorTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  doorLine: { ...TYPE.small, color: COLORS.muted },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  groupRowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
});
