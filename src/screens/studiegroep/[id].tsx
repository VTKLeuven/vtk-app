import { useFestivity } from '../../blokken/feest';
import { useFocusEffect, useIsFocused, useLocalSearchParams } from 'expo-router';

import { ChevronLeft, ChevronRight, Coffee, Maximize2, MessageCircle, Settings2, X } from 'lucide-react-native';
import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type {
  AppStudyBirds,
  AppStudyFestivity,
  AppStudyGroup,
  AppStudyGroupBuild,
  AppStudyGroupCity,
  AppStudyGroupRuins,
  AppStudyWall,
  AppStudyMemberState,
  AppStudyOverview,
} from '../../api/contract';
import { fetchStudyGroupBoard, fetchStudyGroupCity, fetchStudyGroupRuins, fetchStudyWall, leaveStudyGroup, rejoinFriendsGroup, rejoinPraesidiumGroup } from '../../api/endpoints';
import { messageFor, useKeptData, useResource } from '../../api/useResource';
import { skyColor, useDarkness } from '../../blokken/daylight';
import { useStudyOverview } from '../../blokken/keepAlive';
import { isChristmas, themeToday } from '../../blokken/kerst';
import type { Plot } from '../../blokken/layout';
import { CITY_MAX_PLOTS, lookAt, type Look } from '../../blokken/sprites';
import { useStrollers, type Stroller } from '../../blokken/stroll';
import { HeadScroll } from '../../components/HeadScroll';
import { CARD_SHADOW } from '../../components/HomeSection';
import { YellowHead, YellowHeadButton } from '../../components/YellowHead';
import { Island, type IslandFigure, type IslandMural, type IslandPerson } from '../../components/studies/BlokEiland';
import { askForBreak, NudgeSheet } from '../../components/studies/BlokBerichten';
import { BreakCard } from '../../components/studies/BlokPauze';
import { anyBird, BirdsCard, birdsOf } from '../../components/studies/BlokVogels';
import { EilandViewer } from '../../components/studies/EilandViewer';
import { MemberAvatar } from '../../components/studies/blokArt';
import { buildingName, minutesOf } from '../../blokken/buildings';
import { GroupBoard, GroupSheet, isAutomaticGroup, rememberGroup, shareGroupCode, type Scope } from '../../components/studies/BlokGroep';
import { rangeText } from '../../components/studies/BlokPeriode';
import { lockRequired } from '../../components/studies/BlokSlot';
import { Card, CardList, ErrorState, Loading, SectionHeading, StaleNotice } from '../../components/ui';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { WallCard } from '../../components/studies/BlokMuur';
import { RuinRow } from '../../components/studies/BlokPuin';
import { useIslandWall } from '../../blokken/muur';
import { GroupPhotoCard } from '../../components/studies/Figuur';
import { GroupExams } from '../../components/studies/BlokExamens';
import { useTabRouter } from '../../navigation';
import { useApp } from '../../state/app';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, HEAD, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { groupErrorText } from './nieuw';
import { useScreenSize } from '../../layout';

/** Zo oud mag de lijst worden terwijl ze openstaat. */
const REFRESH_MS = 45_000;
/** Loopt je teller, dan brengt elk levensteken van Blokken ze al mee; dit is enkel het vangnet. */
const REFRESH_RUNNING_MS = 75_000;
/** Hoe vaak we nakijken of ze zo oud is; dat vraagt niets aan de server. */
const CHECK_MS = 5_000;

const EMPTY_BUILDS: AppStudyGroupBuild[] = [];
const EMPTY_FIGURES: IslandFigure[] = [];
const EMPTY_PEOPLE: (IslandPerson | null)[] = [];
const NOBODY: Stroller[] = [];
const NO_RUINS: AppStudyGroupRuins['ruins'] = [];
/** Zoveel ruïnes van groepsgenoten staan er hoogstens onder het eiland. */
const MAX_RUINS = 5;
/** Zoveel groepsgenoten wandelen er tegelijk over het eiland, naast jou. */
const OUT = 4;

const MemoBreakCard = memo(BreakCard);
const MemoBirdsCard = memo(BirdsCard);

/**
 * Je blokgroep (december 2026; tot dan stond dit onder de teller op Blokken). Bovenaan
 * staat wat de mockup toont: wie er zit, wat jullie samen deden en de ranglijst, met
 * naast elke naam porren. Daaronder het eiland van de groep, en de code en het doel. Elke
 * ingang staat er één keer: een andere groep kies je met de titel, de leden staan in de
 * ranglijst, en de rest van de instellingen zit achter de ronde knop.
 */
export default function StudiegroepScreen() {
  const router = useTabRouter();
  const festivity = useFestivity();
  const params = useLocalSearchParams<{ id: string }>();
  const { width } = useScreenSize();
  const [id, setId] = useState(params.id);
  const [sheet, setSheet] = useState<'groups' | 'nudge' | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  // Welk eiland, als er meer dan één is; `null` is het nieuwste.
  const [islandPick, setIslandPick] = useState<number | null>(null);
  // Het eiland volgt de dag, week, maand of blok die in de ranglijst open staat (december 2026).
  const [view, setView] = useState<{ scope: Scope; back: number }>({ scope: 'dag', back: 0 });
  const onPeriod = useCallback((scope: Scope, back: number) => {
    setView((prev) => (prev.scope === scope && prev.back === back ? prev : { scope, back }));
    setPicked(null);
    setIslandPick(null);
  }, []);

  const { viewer } = useApp();
  const resource = useStudyOverview(viewer?.id);
  const { reload, refresh, revalidate } = resource;
  // De cache kan ouder zijn dan een pas gemaakte groep: pas na een ophaling weten we of ze weg is.
  const checked = resource.settled;
  const overview = resource.data;
  const group = useMemo(() => overview?.groups.find((item) => item.id === id) ?? null, [overview, id]);

  const age = useRef({ fetchedAt: 0, running: false });
  useEffect(() => {
    age.current = { fetchedAt: resource.fetchedAt ?? 0, running: Boolean(overview?.session) };
  }, [resource.fetchedAt, overview]);
  const opened = useRef(false);
  const triedAt = useRef(0);
  useFocusEffect(
    useCallback(() => {
      // De eerste keer haalt `useResource` het zelf op.
      if (opened.current) void reload();
      opened.current = true;
      // Ook de vorige poging telt: lukt het ophalen niet, dan mag de tijdklok niet bij elke tik
      // opnieuw aankloppen bij een server die het al moeilijk heeft.
      const refreshAfter = (ms: number) => {
        if (Date.now() - Math.max(age.current.fetchedAt, triedAt.current) < ms) return;
        triedAt.current = Date.now();
        void revalidate();
      };
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') refreshAfter(age.current.running ? REFRESH_RUNNING_MS : REFRESH_MS);
      }, CHECK_MS);
      // Terug in de app: meteen de stand van nu, niet pas bij de volgende tik.
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') refreshAfter(5_000);
      });
      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, [reload, revalidate]),
  );
  const focused = useIsFocused();

  // Uit de groep gestapt in de instellingen: dan is er hier niets meer te zien.
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (group) {
      seen.current = group.id;
      rememberGroup(group.id);
    } else if (overview && seen.current === id && focused) {
      // Enkel als dit scherm vooraan staat: anders sluit het de instellingen die erboven liggen.
      seen.current = null;
      router.back();
    }
  }, [group, overview, id, router, focused]);

  // Wat de groep in die periode bouwde: wat af is, de ruïnes, en de werven van nu.
  const cityResource = useResource(
    'studiegroep-eiland',
    () => fetchStudyGroupCity(id, view.scope === 'period' ? 'periode' : view.scope, view.back),
    `${id}:${view.scope}:${view.back}`,
    Boolean(group),
  );
  const { reload: reloadCity } = cityResource;
  // Het vorige eiland blijft staan tot het volgende er is, zodat het niet leeg flitst.
  const kept = useKeptData(cityResource.data, id);
  // Een server zonder deze route (van voor 14 december 2026): dan de werven van nu, zoals vroeger.
  const fallback = useMemo(
    () => (cityResource.error && !kept.data && group && view.back === 0 ? liveCity(group) : null),
    [cityResource.error, kept.data, group, view.back],
  );
  const city = kept.data ?? fallback;
  const cityStale = kept.stale;
  // De muur van de groep, en bij wie er puin ligt (29 december 2026). Al je vrienden samen hebben geen
  // muur: die groep is voor iedereen een andere.
  const wallResource = useResource('studiegroep-muur', () => fetchStudyWall(id), id, Boolean(group) && group?.kind !== 'allFriends');
  const ruinsResource = useResource('studiegroep-puin', () => fetchStudyGroupRuins(id), id, Boolean(group));
  const { reload: reloadWall } = wallResource;
  const { reload: reloadRuins } = ruinsResource;
  const wall = wallResource.data;
  const hasWall = wall !== null;

  // De lopende periode ververst mee met het overzicht: een werf groeit, of raakt af.
  const overviewAt = overview?.now;
  const lastOverviewAt = useRef(overviewAt);
  useEffect(() => {
    if (lastOverviewAt.current === overviewAt) return;
    lastOverviewAt.current = overviewAt;
    if (view.back === 0) void reloadCity();
    if (hasWall) void reloadWall();
    void reloadRuins();
  }, [overviewAt, view.back, reloadCity, hasWall, reloadWall, reloadRuins]);

  // Een vorige dag heeft zijn eigen vogels (22 december 2026); tot dan stonden er altijd die van
  // vandaag. Een vorige week of maand heeft er geen, en een oudere server stuurt ze niet mee.
  const pastDay = view.scope === 'dag' && view.back > 0;
  const dayBoard = useResource(
    'studiegroep-stand',
    () => fetchStudyGroupBoard(id, 'dag', view.back),
    `${id}:dag:${view.back}`,
    pastDay && Boolean(group),
  );
  const birds = (view.back === 0 ? group?.birds : dayBoard.data?.birds) ?? null;

  const dusk = useDarkness();
  const theme = themeToday(overview?.theme);
  // De stad groeit mee tot haar grootste plan (400 gebouwen); daarboven komt er een eiland bij
  // (21 december 2026). Tot dan stonden er hoogstens 120, en de rest stond er gewoon niet op.
  const islands = useMemo(() => splitIslands(city?.builds ?? EMPTY_BUILDS), [city]);
  const islandIndex = Math.min(islandPick ?? islands.length - 1, islands.length - 1);
  const islandBuilds = islands[islandIndex];
  // Op het nieuwste eiland staan de vogels van die dag, en enkel nu ook wie wandelt en het feest.
  const newestIsland = islandIndex === islands.length - 1;
  const islandPlots = useMemo<Plot[]>(() => islandBuilds.map(groupPlot), [islandBuilds]);
  const islandLook = useMemo<Look>(() => lookAt(theme, dusk), [theme, dusk]);
  const now = view.back === 0;
  const onOpenWall = useCallback(() => {
    setZoomed(false);
    router.push(`/muur/${id}`);
  }, [router, id]);
  const wallImage = useIslandWall(wall, islandLook);
  const showWall = now && newestIsland;
  const mural = useMemo<IslandMural | null>(
    () => (showWall && wallImage ? { image: wallImage, onPress: onOpenWall } : null),
    [showWall, wallImage, onOpenWall],
  );
  const onOpenRuin = useCallback((userId: string) => router.push(`/bezoek/${userId}?groep=${encodeURIComponent(id)}`), [router, id]);
  const figures = useMemo<IslandFigure[]>(
    () => (group && birds && newestIsland && !cityStale ? islandBirds(group, birds, islandBuilds) : EMPTY_FIGURES),
    [group, birds, newestIsland, cityStale, islandBuilds],
  );
  const myLook = overview?.look ?? null;
  // Jij, en telkens een paar anderen uit je groep, ook wie niet bezig is (26 december 2026; tot dan
  // enkel wie op dat moment leerde). Wie buiten is, wisselt vanzelf (`src/blokken/stroll.ts`).
  const strollers = useMemo(() => strollersOf(group), [group]);
  const walking = now && newestIsland;
  const out = useStrollers(strollers, OUT, { active: walking && focused });
  const people = useMemo<(IslandPerson | null)[]>(
    () => (walking ? [myLook ? { key: 'jij', look: myLook } : null, ...out] : EMPTY_PEOPLE),
    [walking, myLook, out],
  );
  const islandSize = view.scope === 'dag' ? 4 : 6;
  const islandLine = useMemo(() => {
    const span =
      view.scope === 'period'
        ? overview?.period?.kind === 'blok'
          ? t('Deze blok', 'These exams')
          : t('Dit semester', 'This semester')
        : view.back === 0
          ? { dag: t('Vandaag', 'Today'), week: t('Deze week', 'This week'), maand: t('Deze maand', 'This month') }[view.scope]
          : city
            ? rangeText({ period: view.scope, from: city.from, to: city.to })
            : '...';
    return `${span}: ${cityLine(city?.builds ?? [], city?.total ?? 0, islands.length)}`;
  }, [view, overview?.period?.kind, city, islands.length]);
  const islandLabel = group ? t(`Het eiland van ${group.name}. ${islandLine}`, `The island of ${group.name}. ${islandLine}`) : '';
  const pickedBuild = useMemo(
    () => (picked && city ? (city.builds.find((build) => build.id === picked) ?? null) : null),
    [picked, city],
  );
  const pickedMember = useMemo(
    () => (pickedBuild && group ? (group.members.find((member) => member.userId === pickedBuild.userId) ?? null) : null),
    [pickedBuild, group],
  );
  const islandFestivity = now && newestIsland ? festivity : null;
  const needsFigure = useMemo(
    () => Boolean(group?.members.some((member) => member.isYou && !member.look)),
    [group],
  );

  const onRefresh = useCallback(() => {
    void refresh();
  }, [refresh]);
  const onReload = useCallback(() => reload(), [reload]);
  const onBreakChanged = useCallback(() => {
    void reload();
  }, [reload]);
  const onOpenGroups = useCallback(() => setSheet('groups'), []);
  const onOpenNudge = useCallback(() => setSheet('nudge'), []);
  const onCloseSheet = useCallback(() => setSheet(null), []);
  const onZoom = useCallback(() => setZoomed(true), []);
  const onCloseZoom = useCallback(() => {
    setZoomed(false);
    setPicked(null);
  }, []);
  const onOpenSettings = useCallback(() => {
    if (group) router.push(`/studiegroep-instellingen/${group.id}`);
  }, [group, router]);
  const onOpenPause = useCallback(
    (pauseId: string) => {
      router.push(`/pauze/${pauseId}`);
    },
    [router],
  );
  const onOpenMember = useCallback(
    (member: AppStudyMemberState) => {
      if (!group) return;
      router.push(member.isYou ? '/blok-statistieken' : `/studiegenoot/${member.userId}?groep=${encodeURIComponent(group.id)}`);
    },
    [group, router],
  );
  const handleRemoveMember = useCallback(
    (member: AppStudyMemberState) => {
      if (group) removeMember(group, member, reload);
    },
    [group, reload],
  );
  const onRemoveMember = group && group.isOwner && !isAutomaticGroup(group) ? handleRemoveMember : undefined;
  const pushFigure = useCallback(() => {
    router.push('/figuur');
  }, [router]);
  const onMakeFigure = needsFigure ? pushFigure : undefined;
  const onShareCode = useCallback(() => {
    if (group) void shareGroupCode(group);
  }, [group]);
  const onAddFriends = useCallback(() => {
    router.push('/vrienden');
  }, [router]);
  const onPickGroup = useCallback(
    (next: string) => {
      setSheet(null);
      if (next === id) return;
      startTransition(() => {
        setId(next);
        setPicked(null);
      });
    },
    [id],
  );
  const onNewGroup = useCallback(() => {
    setSheet(null);
    router.push('/studiegroep/nieuw');
  }, [router]);
  const rejoin = useCallback(
    (join: () => Promise<AppStudyOverview>) => {
      setSheet(null);
      join()
        .then(() => reload())
        .catch((error: unknown) =>
          Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null)),
        );
    },
    [reload],
  );
  const renderFullscreenIsland = useCallback(
    (islandWidth: number) => (
      <Island
        plots={islandPlots}
        look={islandLook}
        size={islandSize}
        width={islandWidth}
        alive
        festivity={islandFestivity}
        figures={figures}
        people={people}
        mural={mural}
        onPlot={setPicked}
        label={islandLabel}
      />
    ),
    [islandPlots, islandLook, islandSize, islandFestivity, figures, people, mural, islandLabel],
  );

  if (!group || !overview) {
    return (
      <>
        <YellowHead title={t('Blokgroep', 'Study group')} back />
        {resource.loading || !checked ? (
          <Loading label={t('Groep ophalen', 'Loading group')} />
        ) : (
          <ErrorState
            message={overview ? t('Deze groep bestaat niet meer.', 'This group no longer exists.') : messageFor(resource.error)}
            onRetry={onRefresh}
          />
        )}
      </>
    );
  }

  return (
    <>
      <StudiegroepBody
        group={group}
        birds={birds}
        pastDay={pastDay}
        overview={overview}
        festivity={islandFestivity}
        width={width}
        dusk={dusk}
        refreshing={resource.refreshing}
        stale={resource.stale}
        islandAlive={!zoomed}
        islandPlots={islandPlots}
        islandLook={islandLook}
        islandSize={islandSize}
        islandLabel={islandLabel}
        islandLine={islandLine}
        islandStale={cityStale}
        islandIndex={islandIndex}
        islandCount={islands.length}
        onIsland={setIslandPick}
        figures={figures}
        people={people}
        mural={mural}
        wall={wall}
        ruins={ruinsResource.data?.ruins ?? NO_RUINS}
        onOpenWall={onOpenWall}
        onOpenRuin={onOpenRuin}
        onPeriod={onPeriod}
        onRefresh={onRefresh}
        onReload={onReload}
        onBreakChanged={onBreakChanged}
        onOpenGroups={onOpenGroups}
        onOpenSettings={onOpenSettings}
        onOpenPause={onOpenPause}
        onOpenMember={onOpenMember}
        onRemoveMember={onRemoveMember}
        onOpenNudge={onOpenNudge}
        onZoom={onZoom}
        onMakeFigure={onMakeFigure}
        onShareCode={onShareCode}
        onAddFriends={onAddFriends}
      />

      {sheet === 'groups' ? (
        <GroupSheet
          groups={overview.groups}
          activeId={group.id}
          onPick={onPickGroup}
          onNew={onNewGroup}
          onFriends={() => {
            setSheet(null);
            onAddFriends();
          }}
          onRejoin={overview.praesidiumGroup === 'left' ? () => rejoin(rejoinPraesidiumGroup) : undefined}
          onRejoinFriends={overview.friendsGroup === 'left' ? () => rejoin(rejoinFriendsGroup) : undefined}
          onClose={onCloseSheet}
        />
      ) : null}
      {sheet === 'nudge' ? <NudgeSheet group={group} onClose={onCloseSheet} /> : null}
      {zoomed ? (
        <EilandViewer
          title={group.name}
          dusk={dusk}
          island={renderFullscreenIsland}
          footer={
            pickedBuild && pickedMember ? (
              <Card style={styles.plotCard}>
                <MemberAvatar member={pickedMember} size={44} ring={false} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={t('Toont de cijfers', 'Shows the statistics')}
                  style={styles.flex}
                  onPress={() => {
                    setZoomed(false);
                    setPicked(null);
                    onOpenMember(pickedMember);
                  }}
                >
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {pickedMember.isYou ? t('Jij', 'You') : pickedMember.name}
                  </Text>
                  <Text style={styles.hint}>{`${buildingName(pickedBuild.building)}, ${buildState(pickedBuild)}`}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={t('Sluiten', 'Close')} onPress={() => setPicked(null)} hitSlop={10}>
                  <X color={COLORS.muted} size={20} />
                </Pressable>
              </Card>
            ) : null
          }
          onClose={onCloseZoom}
        />
      ) : null}
    </>
  );
}

type StudiegroepBodyProps = {
  group: AppStudyGroup;
  /** De vogels van de dag die in de ranglijst open staat. */
  birds: AppStudyBirds | null;
  pastDay: boolean;
  overview: AppStudyOverview;
  festivity: AppStudyFestivity | null;
  width: number;
  /** Hoe donker het is, van 0 tot 1 (`useDarkness`). */
  dusk: number;
  refreshing: boolean;
  stale: boolean;
  islandAlive: boolean;
  islandPlots: Plot[];
  islandLook: Look;
  islandSize: number;
  islandLabel: string;
  islandLine: string;
  islandStale: boolean;
  islandIndex: number;
  islandCount: number;
  onIsland: (index: number) => void;
  figures: IslandFigure[];
  people: (IslandPerson | null)[];
  mural: IslandMural | null;
  wall: AppStudyWall | null;
  ruins: AppStudyGroupRuins['ruins'];
  onOpenWall: () => void;
  onOpenRuin: (userId: string) => void;
  onPeriod: (scope: Scope, back: number) => void;
  onRefresh: () => void;
  onReload: () => Promise<void>;
  onBreakChanged: () => void;
  onOpenGroups: () => void;
  onOpenSettings: () => void;
  onOpenPause: (pauseId: string) => void;
  onOpenMember: (member: AppStudyMemberState) => void;
  onRemoveMember?: (member: AppStudyMemberState) => void;
  onOpenNudge: () => void;
  onZoom: () => void;
  onMakeFigure?: () => void;
  onShareCode: () => void;
  onAddFriends: () => void;
};

/** De inhoud van het scherm, los van de bladen zodat het openen van een blad niets hertekent. */
const StudiegroepBody = memo(function StudiegroepBody({
  group,
  birds,
  pastDay,
  overview,
  festivity,
  width,
  dusk,
  refreshing,
  stale,
  islandAlive,
  islandPlots,
  islandLook,
  islandSize,
  islandLabel,
  islandLine,
  islandStale,
  islandIndex,
  islandCount,
  onIsland,
  figures,
  people,
  mural,
  wall,
  ruins,
  onOpenWall,
  onOpenRuin,
  onPeriod,
  onRefresh,
  onReload,
  onBreakChanged,
  onOpenGroups,
  onOpenSettings,
  onOpenPause,
  onOpenMember,
  onRemoveMember,
  onOpenNudge,
  onZoom,
  onMakeFigure,
  onShareCode,
  onAddFriends,
}: StudiegroepBodyProps) {
  const [asking, setAsking] = useState(false);
  const goal = (group.weeklyGoalMinutes ?? 0) * 60;
  const inlineIslandWidth = Math.min(width - SPACING.lg * 4, 320);

  return (
    <HeadScroll
      head={
        <YellowHead
          title={group.name}
          back
          onTitlePress={onOpenGroups}
          right={
            <YellowHeadButton
              label={t(`Instellingen van ${group.name}`, `Settings of ${group.name}`)}
              onPress={onOpenSettings}
            >
              <Settings2 color={HEAD.onButton} size={19} />
            </YellowHeadButton>
          }
        />
      }
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={COLORS.strong} onRefresh={onRefresh} />}
    >
      {stale ? <StaleNotice onRetry={onRefresh} /> : null}

      <MemoBreakCard group={group} onOpen={onOpenPause} onChanged={onBreakChanged} />

      <GroupBoard
        key={group.id}
        group={group}
        period={overview.period ?? null}
        onRemove={onRemoveMember}
        onOpen={onOpenMember}
        onPeriod={onPeriod}
      />
      {lockRequired(overview) ? (
        <Text style={styles.hint}>
          {t('In de ranglijst telt enkel tijd met je andere apps op slot.', 'Only time with your other apps locked counts on the leaderboard.')}
        </Text>
      ) : null}

      {group.memberCount > 1 ? (
        <View style={styles.buttons}>
          {/* Pauze vragen aan zestig mensen die zich niet opgaven, kan niet in de praesidiumgroep. Elders sinds
              16 december 2026 ook wie niet bezig is of zelf pauzeert: net dan zoek je gezelschap. Bij al je
              vrienden kan het ook niet: die groep is voor iedereen een andere. */}
          {!isAutomaticGroup(group) ? (
            <Action
              label={t('Vraag pauze', 'Suggest a break')}
              icon={<Coffee color={COLORS.strong} size={19} />}
              disabled={asking}
              onPress={() => {
                setAsking(true);
                void askForBreak(group, onOpenPause)
                  .then(() => onReload())
                  .finally(() => setAsking(false));
              }}
            />
          ) : null}
          <Action label={t('Porren', 'Nudge')} icon={<MessageCircle color={COLORS.strong} size={19} />} onPress={onOpenNudge} />
        </View>
      ) : null}

      {/* De rare vogels onder Pauze en Porren (14 december 2026), zodat die knoppen dicht bij de ranglijst staan. */}
      {anyBird(birds) ? <MemoBirdsCard group={group} birds={birds} past={pastDay} /> : null}

      {/* Wie wanneer examen heeft, en succes wensen (december 2026). */}
      <GroupExams group={group} />

      <SectionHeading>{t('Wat jullie bouwden', 'What you built')}</SectionHeading>
      {/* Een tik opent het eiland over het hele scherm, om in te zoomen en rond te kijken, zoals op Mijn Leuven. */}
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('Opent het eiland over het hele scherm', 'Opens the island full screen')}
        onPress={onZoom}
        style={[
          styles.island,
          // Op kerstdag een winterlucht, waar de sneeuw tegen te zien is; 's avonds gaat ze onder.
          { backgroundColor: skyColor(!IS_DARK && isChristmas() ? PIXEL.tiles.sky : COLORS.paper2, COLORS.band, dusk) },
          islandStale && styles.dim,
        ]}
      >
        <Island
          plots={islandPlots}
          look={islandLook}
          size={islandSize}
          width={inlineIslandWidth}
          alive={islandAlive}
          festivity={festivity}
          figures={figures}
          people={people}
          mural={mural}
          label={islandLabel}
        />
        <View style={styles.zoomBadge} pointerEvents="none">
          <Maximize2 color={COLORS.strong} size={16} />
        </View>
      </Pressable>
      {islandCount > 1 ? (
        <View style={styles.islandPager}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Vorig eiland', 'Previous island')}
            disabled={islandIndex === 0}
            onPress={() => onIsland(islandIndex - 1)}
            style={({ pressed }) => [styles.islandArrow, islandIndex === 0 && styles.islandArrowOff, pressed && styles.pressed]}
          >
            <ChevronLeft color={COLORS.strong} size={20} />
          </Pressable>
          <Text style={styles.islandPagerText}>
            {t(`Eiland ${islandIndex + 1} van ${islandCount}`, `Island ${islandIndex + 1} of ${islandCount}`)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Volgend eiland', 'Next island')}
            disabled={islandIndex === islandCount - 1}
            onPress={() => onIsland(islandIndex + 1)}
            style={({ pressed }) => [styles.islandArrow, islandIndex === islandCount - 1 && styles.islandArrowOff, pressed && styles.pressed]}
          >
            <ChevronRight color={COLORS.strong} size={20} />
          </Pressable>
        </View>
      ) : null}
      <Text style={styles.hint}>{islandLine}</Text>
      {ruins.length > 0 ? (
        <CardList>
          {ruins.slice(0, MAX_RUINS).map((entry) => (
            <RuinRow key={entry.id} entry={entry} onPress={() => onOpenRuin(entry.userId)} />
          ))}
        </CardList>
      ) : null}

      {wall ? (
        <>
          <SectionHeading>{t('Jullie muur', 'Your wall')}</SectionHeading>
          <WallCard wall={wall} onOpen={onOpenWall} />
        </>
      ) : null}

      <SectionHeading>{t('Groepsfoto', 'Group photo')}</SectionHeading>
      <GroupPhotoCard
        title={group.name}
        members={group.members}
        total={group.members.length}
        onMake={onMakeFigure}
      />

      {group.kind === 'allFriends' ? (
        <CardList>
          <Row title={t('Vrienden toevoegen', 'Add friends')} value="" onPress={onAddFriends} />
        </CardList>
      ) : group.kind === 'praesidium' && !group.isOwner ? null : (
        <CardList>
          {group.kind === 'praesidium' ? null : (
            <Row title={t('Code delen', 'Share code')} value={group.code} onPress={onShareCode} />
          )}
          {group.isOwner ? (
            <Row
              title={t('Groepsdoel', 'Group goal')}
              value={goal > 0 ? formatSpan(goal) : t('Geen', 'None')}
              onPress={onOpenSettings}
            />
          ) : null}
        </CardList>
      )}
    </HeadScroll>
  );
});

/** Enkel wie nu bouwt, als werf halfweg: wat het eiland toonde voor de server de periode kende. */
function liveCity(group: AppStudyGroup): AppStudyGroupCity {
  const builds = group.members.flatMap((member) =>
    member.building
      ? [{ id: `nu-${member.userId}`, userId: member.userId, building: member.building, seconds: minutesOf(member.building) * 36, completed: false, live: true }]
      : [],
  );
  return { period: 'dag', back: 0, from: '', to: '', hasOlder: false, total: builds.length, builds };
}

/**
 * De gebouwen per eiland, oudste eerst: tot de grootste stad (`CITY_MAX_PLOTS`) één eiland, en
 * daarboven een eiland per zoveel. Zo blijft een vol eiland zoals het was, en groeit het nieuwste.
 */
function splitIslands(builds: AppStudyGroupBuild[]): AppStudyGroupBuild[][] {
  if (builds.length <= CITY_MAX_PLOTS) return [builds];
  const islands: AppStudyGroupBuild[][] = [];
  for (let start = 0; start < builds.length; start += CITY_MAX_PLOTS) islands.push(builds.slice(start, start + CITY_MAX_PLOTS));
  return islands;
}

/** Een gebouw van de groep op zijn perceel: af, een werf van nu, of een ruïne. */
function groupPlot(build: AppStudyGroupBuild): Plot {
  if (build.completed) return { key: build.id, building: build.building, progress: 1 };
  const progress = Math.min(0.99, build.seconds / (minutesOf(build.building) * 60));
  return { key: build.id, building: build.building, progress, ruin: !build.live };
}

function buildState(build: AppStudyGroupBuild): string {
  if (build.completed) return t('af', 'finished');
  return build.live ? t('in aanbouw', 'under construction') : t('ingestort', 'collapsed');
}

/** "5 gebouwen, 2 in aanbouw": wat er op het eiland staat, of op de eilanden samen. */
function cityLine(builds: AppStudyGroupBuild[], total: number, islands: number): string {
  if (total === 0) return t('nog niets gebouwd', 'nothing built yet');
  const live = builds.filter((build) => build.live).length;
  const done = total - live;
  const parts = [
    ...(done > 0 ? [done === 1 ? t('1 gebouw', '1 building') : t(`${done} gebouwen`, `${done} buildings`)] : []),
    ...(live > 0 ? [t(`${live} in aanbouw`, `${live} under construction`)] : []),
  ];
  const line = parts.join(', ') + (islands > 1 ? t(`, op ${islands} eilanden`, `, on ${islands} islands`) : '');
  return total > builds.length
    ? t(`${line}, de nieuwste ${builds.length} staan erop`, `${line}, the newest ${builds.length} are shown`)
    : line;
}

/** Wie een figuur heeft en mee over het eiland kan wandelen, zonder jou; ook wie nu niet bezig is. */
function strollersOf(group: AppStudyGroup | null | undefined): Stroller[] {
  if (!group) return NOBODY;
  return group.members.flatMap((member) => (!member.isYou && member.look ? [{ key: member.userId, look: member.look }] : []));
}

/**
 * De vogels op het dak van wie ze draagt, op zijn nieuwste gebouw van de periode; wie er meer
 * heeft, krijgt ze naast elkaar.
 */
function islandBirds(group: AppStudyGroup, birds: AppStudyBirds, builds: AppStudyGroupBuild[]): IslandFigure[] {
  // Oudste eerst, dus het laatste per lid is het nieuwste.
  const newest = new Map(builds.map((build) => [build.userId, build.id]));
  return group.members.flatMap((member) => {
    const plot = newest.get(member.userId);
    if (!plot) return [];
    // Wie de haan en de specht is, draagt ze allebei, naast elkaar op zijn dak.
    return birdsOf(birds, member.userId).map((bird, slot) => ({ key: `${bird}-${member.userId}`, plot, figure: bird, spot: 'roof' as const, slot }));
  });
}

/** Iemand uit de groep halen: lang drukken op een naam in de ranglijst, enkel voor wie de groep maakte. */
function removeMember(group: AppStudyGroup, member: AppStudyMemberState, reload: () => Promise<unknown>) {
  Alert.alert(
    t(`${member.name} verwijderen`, `Remove ${member.name}`),
    t(
      `${member.name} verdwijnt uit ${group.name} en ziet jullie tijden niet meer. De gestudeerde tijd zelf blijft van ${member.name}.`,
      `${member.name} is removed from ${group.name} and no longer sees your times. The studied time itself stays with ${member.name}.`,
    ),
    [
      { text: t('Laten staan', 'Keep'), style: 'cancel' },
      {
        text: t('Verwijderen', 'Remove'),
        style: 'destructive',
        onPress: async () => {
          try {
            await leaveStudyGroup(group.id, member.userId);
            await reload();
          } catch (error) {
            Alert.alert(t('Dat lukte niet', 'That did not work'), groupErrorText(error));
          }
        },
      },
    ],
  );
}

/** Een witte pil over de volle breedte, zoals in de mockup van je groep. */
function Action({ label, icon, disabled = false, onPress }: { label: string; icon: React.ReactNode; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, (pressed || disabled) && styles.pressed]}
    >
      {icon}
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

function Row({ title, value, onPress }: { title: string; value: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text style={styles.rowTitle}>{title}</Text>
      <Text style={styles.rowValue}>{value}</Text>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, paddingTop: SPACING.xl, gap: SPACING.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 56 },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  rowValue: { ...TYPE.body, color: COLORS.body },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 54,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  actionText: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.strong },
  buttons: { flexDirection: 'row', gap: SPACING.sm },
  pressed: { opacity: 0.6 },
  hint: { ...TYPE.small, color: COLORS.muted, marginTop: SPACING.xs },
  islandPager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.md, marginTop: SPACING.sm },
  islandArrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  islandArrowOff: { opacity: 0.35 },
  islandPagerText: { ...TYPE.cardTitle, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  dim: { opacity: 0.55 },
  island: { alignItems: 'center', padding: SPACING.lg, borderRadius: 26, backgroundColor: COLORS.paper2 },
  zoomBadge: {
    position: 'absolute',
    top: SPACING.sm,
    right: SPACING.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  plotCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  flex: { flex: 1, minWidth: 0 },
});
