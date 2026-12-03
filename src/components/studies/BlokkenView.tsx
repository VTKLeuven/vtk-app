import { useFocusEffect, useScrollToTop } from 'expo-router';

import { Check, ChevronDown, ChevronRight, Coffee, MessageCircle, Settings2, Users } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import {
  STUDY_POMODOROS,
  type AppPlanning,
  type AppStudyGroup,
  type AppStudyMemberState,
  type AppStudyOverview,
  type AppStudyPeriod,
  type AppStudyStopResult,
  type AppStudyTask,
} from '../../api/contract';
import {
  fetchPlanning,
  fetchStudyOverview,
  rejoinPraesidiumGroup,
  setStudySubjects,
  setStudyTasks,
  startStudySession,
  stopStudySession,
  updateStudySession,
} from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { buildingName } from '../../blokken/buildings';
import { focusWindows, windowsFrom } from '../../blokken/clock';
import { YellowHead, YellowHeadButton } from '../../components/YellowHead';
import { Sheet } from '../../components/planning/PlanningSheets';
import { Button, Card, ErrorState, Loading, StaleNotice } from '../../components/ui';
import { lockApps, lockReport, ownsLock, syncFocus, unlockApps } from '../../focus';
import { formatSpan } from '../../format';
import { useApp } from '../../state/app';
import { useTabRouter } from '../../navigation';
import { COLORS, FONTS, HEAD, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Coins, MemberAvatar, ProgressBar } from './blokArt';
import { askForBreak, NudgeSheet } from './BlokBerichten';
import { BlokBezig } from './BlokBezig';
import { BlokDoelen } from './BlokDoelen';
import { BlokKlaar } from './BlokKlaar';
import { lockRequired } from './BlokSlot';
import { BlokStart, type StartInput } from './BlokStart';
import type { StudiesTabs } from './tabs';
import { IS_EN, t } from '../../i18n';
import { TabBarSpacer } from '../TabBar';

/**
 * Samen blokken.
 *
 * **Je bouwt een gebouw uit Leuven door te studeren** (december 2026, de pixelstad):
 * `BlokStart` kiest wat, `BlokBezig` is de werf, `BlokKlaar` wat het opleverde. De
 * groep staat er meteen onder en je eigen cijfers onderaan: een lege plaats naast
 * je vrienden motiveert meer mensen dan een ranglijst.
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
 */

/** Hoe vaak de app zich meldt terwijl er een sessie loopt. */
const HEARTBEAT_MS = 60_000;
/** Hoe vaak de zaal ververst wanneer er geen sessie loopt maar het scherm openstaat. */
const ROOM_REFRESH_MS = 45_000;

/**
 * Samen blokken, het eerste tabblad van Studies (`src/screens/tab-studies.tsx`).
 * `tabs` zijn de pillen van de gele kop (`YellowHead`); elk tabblad tekent zijn
 * eigen kop zodat de regel eronder bij de inhoud past.
 *
 * **De groep kies je bij de zaal, niet in de kop.** Tot november 2026 stonden je
 * groepen als pillen onder de tabbladen, en dan lezen ze als nog een rij
 * tabbladen. Nu is de naam van de groep de kop boven "wie zit er nu", met een
 * pijltje dat een blad met je groepen opent (`GroupSheet`).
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
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [pickingGroup, setPickingGroup] = useState(false);
  const [sheet, setSheet] = useState<'goals' | 'nudge' | null>(null);
  const [finished, setFinished] = useState<AppStudyStopResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // De klok telt lokaal door vanaf wat de server zei. `setTick` heeft geen waarde
  // die iemand leest; het enige doel is opnieuw tekenen, één keer per seconde.
  const [, setTick] = useState(0);
  const anchor = useRef(0);

  // `claim`: dit toestel zette net het slot voor deze sessie.
  const applyOverview = useCallback((next: AppStudyOverview, claim = false) => {
    syncFocus(next, claim);
    setOverview(next);
    anchor.current = Date.now();
    setTick((value) => value + 1);
  }, []);

  useEffect(() => {
    if (resource.data) applyOverview(resource.data);
  }, [resource.data, applyOverview]);

  const session = overview?.session ?? null;
  const groups = overview?.groups ?? [];
  const group = groups.find((item) => item.id === activeGroupId) ?? groups[0] ?? null;
  // Deze week, of sinds het begin van de blok (of het semester).
  const [scope, setScope] = useState<Scope>('week');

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
  const planningSubjects = (planning.data?.subjects ?? []).map((item) => item.label.slice(0, 60));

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

  /** Eerst het slot, dan de sessie; lukt de sessie niet, dan gaat het slot er weer af. */
  const start = (input: StartInput, withLock: boolean) =>
    call(async () => {
      const entry = input.pomodoro === undefined ? null : STUDY_POMODOROS[input.pomodoro];
      const cycle = entry && { focusSeconds: entry.focus * 60, restSeconds: entry.rest * 60 };
      const now = Date.now();
      const locked = withLock && (await lockApps(null, cycle ? (until) => windowsFrom(now, cycle, now, until) : undefined));
      try {
        return await startStudySession({ ...input, locked });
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
        return await updateStudySession({ action: 'heartbeat', locked: true });
      } catch (error) {
        unlockApps();
        throw error;
      }
    }, true);

  const pauseOrResume = () =>
    call(async () => {
      if (!session?.paused) return updateStudySession({ action: 'pause', ...lockReport(session) });
      if (!session.locked || !ownsLock(session)) return updateStudySession({ action: 'resume' });
      const locked = await lockApps(null, windows);
      try {
        return await updateStudySession({ action: 'resume', locked });
      } catch (error) {
        if (locked) unlockApps();
        throw error;
      }
      // Enkel wie het slot had, houdt het; een tweede toestel neemt het niet over.
    }, Boolean(session?.paused && session.locked && ownsLock(session)));

  const skipBreak = () => call(() => updateStudySession({ action: 'skipBreak', ...lockReport(session) }));

  /** Het slot gaat er meteen af, ook zonder netwerk: niemand blijft opgesloten. */
  const stop = () =>
    call(async () => {
      const report = lockReport(session);
      if (ownsLock(session)) unlockApps();
      if (report.locked === false) await updateStudySession({ action: 'heartbeat', ...report });
      const result = await stopStudySession();
      if (result.build) setFinished(result);
      else if (session?.build) {
        Alert.alert(
          t('Te kort voor een gebouw', 'Too short for a building'),
          t('Onder de vijf minuten blijft er niets staan. Je tijd telt wel.', 'Under five minutes nothing stays standing. Your time still counts.'),
        );
      }
      return result.overview;
    });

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
      if (session) {
        void updateStudySession({ action: 'heartbeat', ...lockReport(session) }).then((next) => applyOverview(next)).catch(() => {});
      } else {
        void fetchStudyOverview().then((next) => applyOverview(next)).catch(() => {});
      }
    }, period);
    return () => clearInterval(timer);
  }, [viewer, session, applyOverview]);

  /**
   * Terug in de app: meteen een levensteken, zodat de klok en de zaal kloppen
   * met wat de server telde terwijl de telefoon weg lag. Weggaan pauzeert niet:
   * de teller loopt door (zie boven).
   */
  useEffect(() => {
    if (!session) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void updateStudySession({ action: 'heartbeat', ...lockReport(session) }).then((next) => applyOverview(next)).catch(() => {});
    });
    return () => subscription.remove();
  }, [session, applyOverview]);

  // Terugkomen van het groepsscherm hoort de lijst bij te werken; daar kan net
  // een groep bijgekomen of verdwenen zijn. De eerste keer haalt `useResource` zelf op.
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current && viewer) void resource.reload();
      focusedOnce.current = true;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewer?.id]),
  );

  if (!viewer) {
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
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

  return (
    <ScrollView ref={topRef}
      style={styles.root}
      contentContainerStyle={styles.scroll}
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
            group ? (
              <YellowHeadButton
                label={t(`Instellingen van ${group.name}`, `Settings of ${group.name}`)}
                onPress={() => router.push(`/studiegroep/${group.id}`)}
              >
                <Settings2 color={HEAD.onButton} size={19} />
              </YellowHeadButton>
            ) : undefined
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
        />
      ) : null}

      <View style={[styles.content, session && styles.contentRunning]}>
        {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

        {session ? null : (
          <>
            {overview.coins === undefined ? null : (
              <View style={styles.links}>
                <LinkPill label={t('Winkel', 'Shop')} onPress={() => router.push('/blok-winkel')}>
                  <Coins amount={overview.coins} />
                </LinkPill>
                <LinkPill label={t('Mijn Leuven', 'My Leuven')} onPress={() => router.push('/leuven')}>
                  <Text style={styles.linkText}>{t('Mijn Leuven', 'My Leuven')}</Text>
                </LinkPill>
                <LinkPill label={t('Verzameling', 'Collection')} onPress={() => router.push('/verzameling')}>
                  <Text style={styles.linkText}>{t('Verzameling', 'Collection')}</Text>
                </LinkPill>
              </View>
            )}
            <BlokStart
              overview={overview}
              planningSubjects={planningSubjects}
              busy={busy}
              onStart={(input, withLock) => void start(input, withLock)}
              onSaveSubjects={(subjects) => call(() => setStudySubjects(subjects))}
            />
          </>
        )}

        {problem ? <Text style={styles.problem}>{problem}</Text> : null}

        {group ? (
          <View style={styles.section}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(
                `Groep: ${group.name}. Tik om van groep te wisselen of een groep te maken`,
                `Group: ${group.name}. Tap to switch groups or create a group`,
              )}
              onPress={() => setPickingGroup(true)}
              hitSlop={6}
              style={({ pressed }) => [styles.groupTitle, pressed && styles.rowPressed]}
            >
              <Text style={styles.sectionTitle} numberOfLines={1}>
                {group.name}
              </Text>
              <View style={styles.groupTitleChevron}>
                <ChevronDown color={COLORS.strong} size={16} strokeWidth={2.4} />
              </View>
            </Pressable>
            {/* De stand van je groep hoort bij de groep, niet in de kop. */}
            <Text style={styles.lead}>{roomLine(group, overview)}</Text>
            <Room
              group={group}
              studying={Boolean(session && !session.paused)}
              onOpen={() => router.push(`/studiegroep/${group.id}`)}
              onNudge={() => setSheet('nudge')}
            />
          </View>
        ) : (
          <NoGroups
            onNew={() => router.push('/studiegroep/nieuw')}
            onRejoin={overview.praesidiumGroup === 'left' ? () => call(rejoinPraesidiumGroup) : undefined}
          />
        )}

        {group?.weeklyGoalMinutes ? <GroupGoal group={group} /> : null}
        {group ? (
          <Leaderboard group={group} period={overview.period ?? null} scope={scope} onScope={setScope} />
        ) : null}
        {group && lockRequired(overview) ? (
          <Text style={styles.hint}>
            {t('In de ranglijst telt enkel tijd met je andere apps op slot.', 'Only time with your other apps locked counts on the leaderboard.')}
          </Text>
        ) : null}
        {group?.posts?.length ? <PostBoard group={group} period={overview.period ?? null} scope={scope} /> : null}

        <YourWeek overview={overview} onGoals={() => setSheet('goals')} />
      </View>

      <GroupSheet
        visible={pickingGroup}
        groups={groups}
        activeId={group?.id ?? null}
        onRejoin={
          overview.praesidiumGroup === 'left'
            ? () => {
                setPickingGroup(false);
                void call(rejoinPraesidiumGroup);
              }
            : undefined
        }
        onPick={(id) => {
          setActiveGroupId(id);
          setPickingGroup(false);
        }}
        onNew={() => {
          setPickingGroup(false);
          router.push('/studiegroep/nieuw');
        }}
        onClose={() => setPickingGroup(false)}
      />
      {sheet === 'goals' ? <BlokDoelen overview={overview} onChange={(next) => applyOverview(next)} onClose={() => setSheet(null)} /> : null}
      {sheet === 'nudge' && group ? <NudgeSheet group={group} onClose={() => setSheet(null)} /> : null}
      {finished ? (
        <BlokKlaar
          result={finished}
          theme={overview.theme ?? 'gewoon'}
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

function roomLine(group: AppStudyGroup, overview: AppStudyOverview): string {
  if (group.liveCount === 0) {
    return overview.session ? t('Je bent de eerste die zit', 'You are the first one studying') : t('Niemand studeert nu', 'Nobody is studying now');
  }
  return t(
    `${group.liveCount} van de ${group.memberCount} ${group.liveCount === 1 ? 'is' : 'zijn'} nu bezig`,
    `${group.liveCount} of ${group.memberCount} ${group.liveCount === 1 ? 'is' : 'are'} studying now`,
  );
}

/** Een witte pil bovenaan: de winkel met je saldo, je eiland, je verzameling. */
function LinkPill({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.rowPressed]}
    >
      {children}
    </Pressable>
  );
}

// ── De zaal ─────────────────────────────────────────────────────────────────

function Room({
  group,
  studying,
  onOpen,
  onNudge,
}: {
  group: AppStudyGroup;
  /** Enkel wie zelf bezig is, kan een pauze vragen. */
  studying: boolean;
  onOpen: () => void;
  onNudge: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const present = group.members.filter((member) => member.studying || member.paused);

  return (
    <Card>
      <Text style={styles.label}>{t('Nu aan het studeren', 'Studying now')}</Text>

      {present.length === 0 ? (
        <Text style={styles.body}>
          {t(
            `Niemand van ${group.name} zit nu. Begin jij als eerste?`,
            `Nobody from ${group.name} is studying now. Will you be the first?`,
          )}
        </Text>
      ) : (
        present.map((member) => <Seat key={member.userId} member={member} />)
      )}

      {group.memberCount > 1 ? (
        <View style={styles.roomButtons}>
          {studying ? (
            <RoomButton
              icon={Coffee}
              label={t('Vraag pauze', 'Suggest a break')}
              disabled={asking}
              onPress={() => {
                setAsking(true);
                void askForBreak(group).finally(() => setAsking(false));
              }}
            />
          ) : null}
          <RoomButton icon={MessageCircle} label={t('Stuur een bericht', 'Send a message')} onPress={onNudge} />
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`De groep ${group.name} openen`, `Open the group ${group.name}`)}
        onPress={onOpen}
        style={({ pressed }) => [styles.groupLink, pressed && styles.rowPressed]}
      >
        <Text style={styles.groupLinkText}>
          {group.memberCount} {group.memberCount === 1 ? t('lid', 'member') : t('leden', 'members')} &middot;{' '}
          {group.kind === 'praesidium' ? t('iedereen op een post', 'everyone on a post') : `code ${group.code}`}
        </Text>
        <ChevronRight color={COLORS.muted} size={17} />
      </Pressable>
    </Card>
  );
}

function RoomButton({
  icon: Icon,
  label,
  disabled = false,
  onPress,
}: {
  icon: typeof Coffee;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.roomButton, (pressed || disabled) && styles.rowPressed]}
    >
      <Icon color={COLORS.strong} size={16} />
      <Text style={styles.roomButtonText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function Seat({ member }: { member: AppStudyMemberState }) {
  return (
    <View style={styles.seat}>
      <MemberAvatar member={member} />
      <View style={styles.seatText}>
        <Text style={styles.seatName} numberOfLines={1}>
          {member.isYou ? t('Jij', 'You') : member.name}
        </Text>
        <Text style={styles.seatSub} numberOfLines={1}>
          {member.locked && !member.paused ? t('Op slot · ', 'Locked · ') : ''}
          {member.paused ? t('Pauze', 'On a break') : seatLine(member)}
        </Text>
      </View>
      <Text style={[styles.seatTime, member.paused && styles.seatTimeDim]}>
        {formatSpan(member.liveSeconds ?? 0)}
      </Text>
    </View>
  );
}

/** "Bouwt CBA, aan Analyse": wat iemand bouwt, en waaraan als dat niet verborgen is. */
function seatLine(member: AppStudyMemberState): string {
  if (!member.building) return member.subject ?? t('Aan het studeren', 'Studying');
  const name = buildingName(member.building);
  return member.subject ? t(`Bouwt ${name}, aan ${member.subject}`, `Builds ${name}, on ${member.subject}`) : t(`Bouwt ${name}`, `Builds ${name}`);
}

// ── Het groepsdoel ──────────────────────────────────────────────────────────

function GroupGoal({ group }: { group: AppStudyGroup }) {
  const goal = (group.weeklyGoalMinutes ?? 0) * 60;
  const share = goal > 0 ? Math.min(1, group.weekSeconds / goal) : 0;

  return (
    <Card>
      <Text style={styles.label}>{t('Samen deze week', 'Together this week')}</Text>
      <Text style={styles.goalLine}>
        {t(`${formatSpan(group.weekSeconds)} van de ${formatSpan(goal)}`, `${formatSpan(group.weekSeconds)} of ${formatSpan(goal)}`)}
      </Text>
      <ProgressBar share={share} />
      <Text style={styles.hint}>
        {share >= 1
          ? t('Gehaald. Iedereen heeft eraan meegedaan.', 'Reached. Everyone contributed.')
          : t(`Nog ${formatSpan(goal - group.weekSeconds)} te gaan.`, `${formatSpan(goal - group.weekSeconds)} to go.`)}
      </Text>
    </Card>
  );
}

// ── De ranglijst ────────────────────────────────────────────────────────────

type Scope = 'week' | 'period';

function periodLabel(period: AppStudyPeriod): string {
  return period.kind === 'blok' ? t('Sinds de blok', 'Since exams began') : t('Dit semester', 'This semester');
}

/** Deze week of de hele blok: twee pillen rechts boven een ranglijst. */
function ScopeSwitch({
  period,
  scope,
  onScope,
}: {
  period: AppStudyPeriod;
  scope: Scope;
  onScope: (next: Scope) => void;
}) {
  const options: { value: Scope; label: string }[] = [
    { value: 'week', label: t('Week', 'Week') },
    { value: 'period', label: period.kind === 'blok' ? t('Blok', 'Exams') : t('Semester', 'Semester') },
  ];
  return (
    <View style={styles.scope} accessibilityRole="radiogroup">
      {options.map((option) => {
        const active = option.value === scope;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.value === 'week' ? t('Deze week', 'This week') : periodLabel(period)}
            onPress={() => onScope(option.value)}
            hitSlop={6}
            style={[styles.scopePill, active && styles.scopePillOn]}
          >
            <Text style={[styles.scopeText, active && styles.scopeTextOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * De titel van een ranglijst, en meteen de knop die ze open- en dichtklapt. Een
 * ranglijst staat standaard dicht (eind november 2026): in de praesidiumgroep is
 * ze zestig rijen lang, en dan moest je die allemaal door voor je bij Jouw week
 * kwam. Dicht zegt ze enkel waar jij staat.
 */
function BoardToggle({ title, open, onToggle }: { title: string; open: boolean; onToggle: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={open ? t(`${title}, dichtklappen`, `${title}, collapse`) : t(`${title}, openklappen`, `${title}, expand`)}
      onPress={onToggle}
      hitSlop={8}
      style={({ pressed }) => [styles.boardToggle, pressed && styles.rowPressed]}
    >
      <Text style={[styles.label, styles.boardLabel]} numberOfLines={1}>
        {title}
      </Text>
      <View style={open ? styles.chevronOpen : null}>
        <ChevronDown color={COLORS.muted} size={16} strokeWidth={2.4} />
      </View>
    </Pressable>
  );
}

/** 1e, 2e, 12e; 1st, 2nd, 3rd, 11th, 12th, 21st. */
function ordinal(place: number): string {
  if (!IS_EN) return `${place}e`;
  const tens = place % 100;
  if (tens >= 11 && tens <= 13) return `${place}th`;
  return `${place}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[place % 10] ?? 'th'}`;
}

function Leaderboard({
  group,
  period,
  scope,
  onScope,
}: {
  group: AppStudyGroup;
  period: AppStudyPeriod | null;
  scope: Scope;
  onScope: (next: Scope) => void;
}) {
  const shown: Scope = period ? scope : 'week';
  const secondsOf = (member: AppStudyMemberState) =>
    shown === 'week' ? member.weekSeconds : (member.periodSeconds ?? 0);
  const ranked = [...group.members].sort(
    (a, b) => secondsOf(b) - secondsOf(a) || a.name.localeCompare(b.name, 'nl'),
  );
  const best = Math.max(1, ...ranked.map(secondsOf));
  const praesidium = group.kind === 'praesidium';
  const [open, setOpen] = useState(false);
  const title = praesidium
    ? t('Per persoon', 'Per person')
    : shown === 'week' || !period
      ? t('Deze week', 'This week')
      : periodLabel(period);
  const at = ranked.findIndex((member) => member.isYou);

  return (
    <Card>
      <View style={styles.boardHead}>
        <BoardToggle title={title} open={open} onToggle={() => setOpen((current) => !current)} />
        {period ? <ScopeSwitch period={period} scope={shown} onScope={onScope} /> : null}
      </View>
      {open ? null : (
        <Text style={styles.boardSummary}>
          {at >= 0
            ? t(
                `Je staat ${ordinal(at + 1)} van ${ranked.length}, met ${formatSpan(secondsOf(ranked[at]))}`,
                `You are ${ordinal(at + 1)} of ${ranked.length}, with ${formatSpan(secondsOf(ranked[at]))}`,
              )
            : `${ranked.length} ${ranked.length === 1 ? t('lid', 'member') : t('leden', 'members')}`}
        </Text>
      )}
      {(open ? ranked : []).map((member, index) => (
        <View key={member.userId} style={styles.rank}>
          <Text style={styles.pos} numberOfLines={1}>{index + 1}</Text>
          <MemberAvatar member={member} />
          <View style={styles.rankText}>
            <Text style={styles.rankName} numberOfLines={1}>
              {member.isYou ? t('Jij', 'You') : member.name}
              {member.post ? <Text style={styles.rankPost}>{`  ${member.post}`}</Text> : null}
            </Text>
            <View style={styles.bar}>
              <View
                style={[
                  styles.barFill,
                  member.isYou && styles.barFillMine,
                  { width: `${Math.round((secondsOf(member) / best) * 100)}%` },
                ]}
              />
            </View>
          </View>
          <Text style={styles.rankTime}>{formatSpan(secondsOf(member))}</Text>
        </View>
      ))}
    </Card>
  );
}

/**
 * De competitie per post in de praesidiumgroep: het gemiddelde per lid, zodat een
 * kleine post eerlijk kan winnen van een grote. De server rekent; de app sorteert
 * enkel op de gekozen periode.
 */
function PostBoard({
  group,
  period,
  scope,
}: {
  group: AppStudyGroup;
  period: AppStudyPeriod | null;
  scope: Scope;
}) {
  const posts = group.posts ?? [];
  const shown: Scope = period ? scope : 'week';
  const secondsOf = (post: (typeof posts)[number]) =>
    shown === 'week' ? post.weekAverageSeconds : post.periodAverageSeconds;
  const ranked = [...posts].sort((a, b) => secondsOf(b) - secondsOf(a) || a.name.localeCompare(b.name, 'nl'));
  const best = Math.max(1, ...ranked.map(secondsOf));
  const mine = new Set(
    group.members.filter((member) => member.isYou).flatMap((member) => (member.post ?? '').split(' · ')),
  );
  const [open, setOpen] = useState(false);
  const at = ranked.findIndex((post) => mine.has(post.name));

  return (
    <Card>
      <View style={styles.boardHead}>
        <BoardToggle
          title={`${t('Per post', 'Per post')} · ${shown === 'week' || !period ? t('deze week', 'this week') : periodLabel(period).toLowerCase()}`}
          open={open}
          onToggle={() => setOpen((current) => !current)}
        />
      </View>
      {open ? null : (
        <Text style={styles.boardSummary}>
          {at >= 0
            ? t(
                `${ranked[at].name} staat ${ordinal(at + 1)} van ${ranked.length}, met gemiddeld ${formatSpan(secondsOf(ranked[at]))}`,
                `${ranked[at].name} is ${ordinal(at + 1)} of ${ranked.length}, with ${formatSpan(secondsOf(ranked[at]))} on average`,
              )
            : t(`${ranked.length} posten`, `${ranked.length} posts`)}
        </Text>
      )}
      {(open ? ranked : []).map((post, index) => (
        <View key={post.slug} style={styles.rank}>
          <Text style={styles.pos} numberOfLines={1}>{index + 1}</Text>
          <View style={styles.rankText}>
            <Text style={styles.rankName} numberOfLines={1}>
              {post.name}
              <Text style={styles.rankPost}>
                {`  ${post.memberCount} ${post.memberCount === 1 ? t('lid', 'member') : t('leden', 'members')}`}
              </Text>
            </Text>
            <View style={styles.bar}>
              <View
                style={[
                  styles.barFill,
                  mine.has(post.name) && styles.barFillMine,
                  { width: `${Math.round((secondsOf(post) / best) * 100)}%` },
                ]}
              />
            </View>
          </View>
          <Text style={styles.rankTime}>{formatSpan(secondsOf(post))}</Text>
        </View>
      ))}
      {open ? (
        <Text style={styles.hint}>
          {t('Gemiddeld per lid, zodat elke post evenveel kans heeft.', 'Average per member, so every post has the same chance.')}
        </Text>
      ) : null}
    </Card>
  );
}

// ── Jouw week ───────────────────────────────────────────────────────────────

function YourWeek({ overview, onGoals }: { overview: AppStudyOverview; onGoals: () => void }) {
  const best = Math.max(1, ...overview.week.map((day) => day.seconds));
  const days = IS_EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

  return (
    <Card>
      <Text style={styles.label}>{t('Jouw week', 'Your week')}</Text>

      <View style={styles.stats}>
        <Stat label={t('Vandaag', 'Today')} value={formatSpan(overview.todaySeconds)} />
        <Stat label={t('Deze week', 'This week')} value={formatSpan(overview.weekSeconds)} />
        <Stat
          label={t('Reeks', 'Streak')}
          value={overview.streak === 0 ? '0 d' : `${overview.streak} d`}
        />
      </View>

      <View style={styles.week}>
        {overview.week.map((day, index) => (
          <View key={day.date} style={styles.weekDay}>
            <View style={styles.weekTrack}>
              <View
                style={[
                  styles.weekFill,
                  day.goalMet && styles.weekFillMet,
                  { height: `${Math.round((day.seconds / best) * 100)}%` },
                ]}
              />
            </View>
            <Text style={styles.weekLabel}>
              {overview.freeDays?.includes(day.date)
                ? t('vrij', 'off')
                : (days[(new Date(day.date).getUTCDay() + 6) % 7] ?? days[index])}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.goals}>
        <Goal label={t('Vandaag', 'Today')} seconds={overview.todaySeconds} minutes={overview.dailyGoalMinutes} />
        {overview.weeklyGoalMinutes ? (
          <Goal label={t('Deze week', 'This week')} seconds={overview.weekSeconds} minutes={overview.weeklyGoalMinutes} />
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onGoals}
        style={({ pressed }) => [styles.groupLink, pressed && styles.rowPressed]}
      >
        <Text style={styles.groupLinkText}>{t('Doelen en vrije dagen', 'Goals and days off')}</Text>
        <ChevronRight color={COLORS.muted} size={17} />
      </Pressable>
    </Card>
  );
}

function Goal({ label, seconds, minutes }: { label: string; seconds: number; minutes: number }) {
  return (
    <View style={styles.goal}>
      <View style={styles.goalHead}>
        <Text style={styles.goalLabel}>{label}</Text>
        <Text style={styles.goalValue}>
          {seconds >= minutes * 60
            ? t('Gehaald', 'Reached')
            : t(`${formatSpan(seconds)} van ${formatSpan(minutes * 60)}`, `${formatSpan(seconds)} of ${formatSpan(minutes * 60)}`)}
        </Text>
      </View>
      <ProgressBar share={seconds / (minutes * 60)} />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label.toUpperCase()}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

// ── Groepen ─────────────────────────────────────────────────────────────────

/**
 * Je groepen, in een blad dat opent vanaf de naam van de groep boven de zaal:
 * wie er in elke groep nu zit, en onderaan een nieuwe groep maken of er een
 * binnengaan met een code.
 */
function GroupSheet({
  visible,
  groups,
  activeId,
  onPick,
  onNew,
  onRejoin,
  onClose,
}: {
  visible: boolean;
  groups: AppStudyGroup[];
  activeId: string | null;
  onPick: (id: string) => void;
  onNew: () => void;
  /** Enkel wie uit de praesidiumgroep stapte. */
  onRejoin?: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title={t('Je groepen', 'Your groups')} onClose={onClose}>
      <View style={styles.sheetList}>
        {groups.map((item, index) => {
          const active = item.id === activeId;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={t(`${item.name}, ${item.liveCount} nu bezig`, `${item.name}, ${item.liveCount} studying now`)}
              onPress={() => onPick(item.id)}
              style={({ pressed }) => [styles.groupRow, index > 0 && styles.sheetLine, pressed && styles.rowPressed]}
            >
              <View style={styles.sheetText}>
                <Text style={styles.sheetName}>{item.name}</Text>
                <Text style={styles.sheetSub}>
                  {item.liveCount > 0
                    ? t(`${item.liveCount} van de ${item.memberCount} nu bezig`, `${item.liveCount} of ${item.memberCount} studying now`)
                    : `${item.memberCount} ${item.memberCount === 1 ? t('lid', 'member') : t('leden', 'members')}`}
                </Text>
              </View>
              {active ? <Check color={COLORS.strong} size={18} /> : null}
            </Pressable>
          );
        })}
      </View>
      {onRejoin ? (
        <Button label={t('Terug in de praesidiumgroep', 'Rejoin the praesidium group')} variant="ghost" onPress={onRejoin} />
      ) : null}
      <Button label={t('Groep maken of deelnemen', 'Create or join a group')} variant="ghost" onPress={onNew} />
    </Sheet>
  );
}

function NoGroups({ onNew, onRejoin }: { onNew: () => void; onRejoin?: () => void }) {
  return (
    <Card>
      <View style={styles.cardHead}>
        <View style={styles.cardIcon}>
          <Users color={COLORS.onYellow} size={21} />
        </View>
        <Text style={styles.cardHeadTitle}>{t('Blok samen', 'Study together')}</Text>
      </View>
      <Text style={styles.body}>
        {t('Maak een groep, deel de code met je vrienden, en jullie zien van elkaar wie er zit. Je tijd is enkel zichtbaar voor wie in dezelfde groep zit.', 'Create a group, share the code with your friends, and you see who is studying. Your time is only visible to people in the same group.')}
      </Text>
      <Button label={t('Groep maken of deelnemen', 'Create or join a group')} onPress={onNew} />
      {onRejoin ? (
        <Button label={t('Terug in de praesidiumgroep', 'Rejoin the praesidium group')} variant="ghost" onPress={onRejoin} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  scroll: { paddingBottom: SPACING.xxl },
  content: { padding: SPACING.lg, paddingTop: SPACING.xl - 2, gap: SPACING.lg },
  // Trekt de gele kop door wanneer je op iOS omlaag trekt.
  overscroll: {
    position: 'absolute',
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: COLORS.head,
  },
  contentRunning: { paddingTop: SPACING.sm },
  headLayer: { zIndex: 1 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  link: {
    flexGrow: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  linkText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  lead: { ...TYPE.small, fontSize: 14, color: COLORS.body, paddingHorizontal: SPACING.xs, marginTop: -SPACING.sm },
  roomButtons: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
  roomButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 42,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  roomButtonText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.strong },
  section: { gap: SPACING.md },
  sectionTitle: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 22, letterSpacing: -0.5, color: COLORS.strong },
  groupTitle: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, alignSelf: 'flex-start', paddingHorizontal: SPACING.xs },
  groupTitleChevron: {
    width: 26,
    height: 26,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paper2,
  },
  sheetList: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, overflow: 'hidden' },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md },
  sheetLine: { borderTopWidth: 1, borderTopColor: COLORS.line },
  sheetText: { flex: 1, gap: 2 },
  sheetName: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  sheetSub: { ...TYPE.small, color: COLORS.muted },

  cardHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  cardIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeadTitle: { fontFamily: FONTS.bold, fontSize: 18, letterSpacing: -0.4, color: COLORS.ink },
  // De titel van een kaart. Tot december 2026 was dat een kicker (wijd gezet)
  // zonder kapitalen, en dat las als uitgerekte letters.
  label: {
    ...TYPE.cardTitle,
    color: COLORS.ink,
    marginBottom: SPACING.sm,
  },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted, marginTop: SPACING.sm },
  problem: { ...TYPE.small, color: COLORS.ink, textAlign: 'center' },

  seat: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: 9 },
  seatText: { flex: 1, minWidth: 0 },
  seatName: { ...TYPE.body, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  seatSub: { ...TYPE.small, color: COLORS.muted },
  seatTime: {
    ...TYPE.body,
    fontFamily: TYPE.cardTitle.fontFamily,
    color: COLORS.ink,
    fontVariant: ['tabular-nums'],
  },
  seatTimeDim: { color: COLORS.muted },

  groupLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    marginTop: SPACING.sm,
    paddingTop: SPACING.md,
  },
  groupLinkText: { ...TYPE.small, color: COLORS.muted, flex: 1 },
  rowPressed: { opacity: 0.6 },

  goalLine: { ...TYPE.sectionTitle, color: COLORS.ink, marginBottom: SPACING.sm },
  goals: { gap: SPACING.md, marginTop: SPACING.lg },
  goal: { gap: 6 },
  goalHead: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.md },
  goalLabel: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  goalValue: { ...TYPE.small, color: COLORS.body, fontVariant: ['tabular-nums'] },

  rank: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: 8 },
  pos: {
    ...TYPE.small,
    fontFamily: TYPE.cardTitle.fontFamily,
    color: COLORS.muted,
    // Breed genoeg voor drie cijfers: de praesidiumgroep telt er gauw zestig.
    minWidth: 24,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  rankText: { flex: 1, minWidth: 0, gap: 5 },
  rankName: { ...TYPE.small, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  rankPost: { ...TYPE.small, color: COLORS.muted },
  boardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  boardLabel: { marginBottom: 0, flexShrink: 1 },
  boardToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1, minHeight: 32 },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  boardSummary: { ...TYPE.small, color: COLORS.body, marginTop: SPACING.xs },
  scope: { flexDirection: 'row', gap: 4, marginBottom: SPACING.xs },
  scopePill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.line2,
  },
  scopePillOn: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  scopeText: { ...TYPE.small, color: COLORS.body },
  scopeTextOn: { color: COLORS.onSelected, fontFamily: TYPE.cardTitle.fontFamily },
  bar: { height: 4, borderRadius: RADIUS.pill, backgroundColor: COLORS.paper2, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: COLORS.strong, borderRadius: RADIUS.pill },
  barFillMine: { backgroundColor: COLORS.yellowDeep },
  rankTime: {
    ...TYPE.small,
    fontFamily: TYPE.cardTitle.fontFamily,
    color: COLORS.body,
    fontVariant: ['tabular-nums'],
  },

  stats: { flexDirection: 'row', gap: SPACING.sm },
  stat: {
    flex: 1,
    backgroundColor: COLORS.paper2,
    borderRadius: RADIUS.sm,
    paddingVertical: SPACING.md,
    alignItems: 'center',
  },
  statLabel: { ...TYPE.kicker, fontSize: 9.5, color: COLORS.muted },
  statValue: {
    ...TYPE.sectionTitle,
    fontSize: 17,
    color: COLORS.ink,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },

  week: { flexDirection: 'row', gap: 6, marginTop: SPACING.lg, height: 74 },
  weekDay: { flex: 1, gap: 5 },
  weekTrack: {
    flex: 1,
    backgroundColor: COLORS.paper2,
    borderRadius: 5,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  weekFill: { backgroundColor: COLORS.strong, borderRadius: 5 },
  weekFillMet: { backgroundColor: COLORS.yellowDeep },
  weekLabel: { ...TYPE.small, fontSize: 10, color: COLORS.muted, textAlign: 'center' },
});
