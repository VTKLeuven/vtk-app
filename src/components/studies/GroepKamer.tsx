import { ArrowLeftRight, ChevronLeft, ChevronRight, Coffee, MapPin, Maximize2, MessageCircle, X } from 'lucide-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { AppStudyGroup, AppStudyGroupBuild, AppStudyGroupCity, AppStudyMemberState, AppStudyOverview } from '../../api/contract';
import { fetchStudyGroupCity, leaveStudyGroup, rejoinPraesidiumGroup } from '../../api/endpoints';
import { messageFor, useKeptData, useResource } from '../../api/useResource';
import { buildingName, minutesOf } from '../../blokken/buildings';
import { isNight } from '../../blokken/daylight';
import { useFestivity } from '../../blokken/feest';
import { isChristmas, themeToday } from '../../blokken/kerst';
import type { Plot } from '../../blokken/layout';
import type { Look } from '../../blokken/sprites';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { groupErrorText } from '../../screens/studiegroep/nieuw';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Sheet } from '../planning/PlanningSheets';
import { Button, Card, CardList } from '../ui';
import { MemberAvatar } from './blokArt';
import { askForBreak, NudgeSheet } from './BlokBerichten';
import { Island, type IslandFigure } from './BlokEiland';
import { GroupExams } from './BlokExamens';
import { GroupBoard, GroupSheet, rememberGroup, shareGroupCode, type Scope } from './BlokGroep';
import { ChapterChips, ScopeMenu } from './BlokKamers';
import { BreakCard } from './BlokPauze';
import { rangeText } from './BlokPeriode';
import { lockRequired } from './BlokSlot';
import { BirdsCard, birdsOf } from './BlokVogels';
import { EilandViewer } from './EilandViewer';
import { GroupPhotoCard } from './Figuur';

/** Zoveel gezichten onder Leden; de rest staat in de instellingen van de groep. */
const MAX_FACES = 24;

const EMPTY_PLOTS: Plot[] = [];
const EMPTY_FIGURES: IslandFigure[] = [];

const MemoBreakCard = memo(BreakCard);
const MemoBirdsCard = memo(BirdsCard);

/** De hoofdstukken van de groep; elk is kort, in plaats van één scroll van vier schermen. */
export type Chapter = 'ranglijst' | 'examens' | 'eiland' | 'leden';

const CHAPTERS: { value: Chapter; label: string }[] = [
  { value: 'ranglijst', label: t('Ranglijst', 'Leaderboard') },
  { value: 'examens', label: t('Examens', 'Exams') },
  { value: 'eiland', label: t('Eiland', 'Island') },
  { value: 'leden', label: t('Leden', 'Members') },
];

/**
 * Je blokgroep, als kamer van Blokken (16 december 2026, "A, ronde 2"). Tot dan was dit één
 * lange pagina (`studiegroep/[id]`) met de pauze, de ranglijst, de rare vogels, de examens,
 * het eiland, de groepsfoto en onderaan de code. Nu zijn het vier hoofdstukken:
 *
 * - **Ranglijst**: de pauze van de groep, de ranglijst, en Pauze, Porren en Op bezoek als
 *   knoppen met een naam. Op bezoek ging tot dan enkel via iemands cijfers.
 * - **Examens**: wie wanneer examen heeft, en succes wensen (`GroupExams`).
 * - **Eiland**: wat de groep bouwde in de gekozen periode, en de groepsfoto.
 * - **Leden**: de code, het groepsdoel en de instellingen van de groep.
 *
 * Een andere groep kies je met de knop "Andere groep", niet meer door op de titel te tikken.
 * Hetzelfde onderdeel staat in het eigen scherm `studiegroep/[id]`, voor links en meldingen.
 */
export function GroupRoom({
  overview,
  group,
  onReload,
  onPickGroup,
}: {
  overview: AppStudyOverview;
  group: AppStudyGroup;
  onReload: () => Promise<unknown>;
  /** Een andere groep gekozen in het blad. */
  onPickGroup: (id: string) => void;
}) {
  const router = useTabRouter();
  const festivity = useFestivity();
  const { width } = useWindowDimensions();
  const [chapter, setChapter] = useState<Chapter>('ranglijst');
  const [sheet, setSheet] = useState<'groups' | 'nudge' | 'visit' | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  // Het eiland heeft zijn eigen periode (16 december 2026). Tot dan volgde het de ranglijst,
  // maar die staat nu in een ander hoofdstuk en zou het bij elke terugkeer naar vandaag zetten.
  const [view, setView] = useState<{ scope: Scope; back: number }>({ scope: 'week', back: 0 });
  const onPeriod = useCallback((scope: Scope, back: number) => {
    setView((prev) => (prev.scope === scope && prev.back === back ? prev : { scope, back }));
    setPicked(null);
  }, []);
  const pushFigure = useCallback(() => router.push('/figuur'), [router]);

  useEffect(() => {
    rememberGroup(group.id);
  }, [group.id]);

  // Wat de groep in die periode bouwde: wat af is, de ruïnes, en de werven van nu.
  const cityResource = useResource(
    'studiegroep-eiland',
    () => fetchStudyGroupCity(group.id, view.scope === 'period' ? 'periode' : view.scope, view.back),
    `${group.id}:${view.scope}:${view.back}`,
  );
  const { reload: reloadCity } = cityResource;
  // Het vorige eiland blijft staan tot het volgende er is, zodat het niet leeg flitst.
  const kept = useKeptData(cityResource.data, group.id);
  // Een server zonder deze route (van voor 14 december 2026): dan de werven van nu, zoals vroeger.
  const fallback = useMemo(
    () => (cityResource.error && !kept.data && view.back === 0 ? liveCity(group) : null),
    [cityResource.error, kept.data, group, view.back],
  );
  const city = kept.data ?? fallback;
  // De lopende periode ververst mee met het overzicht: een werf groeit, of raakt af.
  const overviewAt = overview.now;
  const lastOverviewAt = useRef(overviewAt);
  useEffect(() => {
    if (lastOverviewAt.current === overviewAt) return;
    lastOverviewAt.current = overviewAt;
    if (view.back === 0) void reloadCity();
  }, [overviewAt, view.back, reloadCity]);

  const night = isNight();
  const theme = themeToday(overview.theme);
  const islandPlots = useMemo<Plot[]>(() => (city ? city.builds.map(groupPlot) : EMPTY_PLOTS), [city]);
  const islandLook = useMemo<Look>(() => ({ theme, night }), [theme, night]);
  const now = view.back === 0;
  const figures = useMemo<IslandFigure[]>(() => (city && now ? islandBirds(group, city.builds) : EMPTY_FIGURES), [group, city, now]);
  const islandSize = view.scope === 'dag' ? 4 : 6;
  const periodName = overview.period?.kind === 'blok' ? t('Blok', 'Exams') : t('Semester', 'Semester');
  const islandLine = useMemo(() => {
    const span =
      view.scope === 'period'
        ? overview.period?.kind === 'blok'
          ? t('Deze blok', 'These exams')
          : t('Dit semester', 'This semester')
        : view.back === 0
          ? { dag: t('Vandaag', 'Today'), week: t('Deze week', 'This week'), maand: t('Deze maand', 'This month') }[view.scope]
          : city
            ? rangeText({ period: view.scope, from: city.from, to: city.to })
            : '...';
    return `${span}: ${cityLine(city?.builds ?? [], city?.total ?? 0)}`;
  }, [view, overview.period?.kind, city]);
  const islandLabel = t(`Het eiland van ${group.name}. ${islandLine}`, `The island of ${group.name}. ${islandLine}`);
  const pickedBuild = useMemo(() => (picked && city ? (city.builds.find((build) => build.id === picked) ?? null) : null), [picked, city]);
  const pickedMember = useMemo(
    () => (pickedBuild ? (group.members.find((member) => member.userId === pickedBuild.userId) ?? null) : null),
    [pickedBuild, group],
  );
  const islandFestivity = now ? festivity : null;
  const needsFigure = group.members.some((member) => member.isYou && !member.look);
  const scopes = useMemo<{ value: Scope; label: string }[]>(
    () => [
      { value: 'dag', label: t('Dag', 'Day') },
      { value: 'week', label: t('Week', 'Week') },
      { value: 'maand', label: t('Maand', 'Month') },
      ...(overview.period ? [{ value: 'period' as const, label: periodName }] : []),
    ],
    [overview.period, periodName],
  );

  const onOpenMember = useCallback(
    (member: AppStudyMemberState) => {
      router.push(member.isYou ? '/blok-statistieken' : `/studiegenoot/${member.userId}?groep=${encodeURIComponent(group.id)}`);
    },
    [group.id, router],
  );
  const handleRemoveMember = useCallback((member: AppStudyMemberState) => removeMember(group, member, onReload), [group, onReload]);
  const onRemoveMember = group.isOwner && group.kind !== 'praesidium' ? handleRemoveMember : undefined;
  const onOpenPause = useCallback((pauseId: string) => router.push(`/pauze/${pauseId}`), [router]);
  const onBreakChanged = useCallback(() => {
    void onReload();
  }, [onReload]);
  const onOpenSettings = () => router.push(`/studiegroep-instellingen/${group.id}`);
  const onRejoinPraesidium =
    overview.praesidiumGroup === 'left'
      ? () => {
          setSheet(null);
          rejoinPraesidiumGroup()
            .then(() => onReload())
            .catch((error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null)));
        }
      : undefined;

  const hasBirds = Boolean(group.birds && (group.birds.early || group.birds.late || group.birds.long || group.birds.goal));
  const goal = (group.weeklyGoalMinutes ?? 0) * 60;
  // Wie nu studeert eerst: in de praesidiumgroep zijn het er tachtig.
  const others = useMemo(
    () =>
      group.members
        .filter((member) => !member.isYou)
        .sort((a, b) => Number(Boolean(b.studying)) - Number(Boolean(a.studying)) || a.name.localeCompare(b.name, 'nl')),
    [group.members],
  );
  const inlineIslandWidth = Math.min(width - SPACING.lg * 4, 320);

  return (
    <View style={styles.root}>
      <View style={styles.titleRow}>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {group.name}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Andere groep kiezen', 'Choose another group')}
          onPress={() => setSheet('groups')}
          hitSlop={6}
          style={({ pressed }) => [styles.other, pressed && styles.pressed]}
        >
          <ArrowLeftRight color={COLORS.strong} size={15} />
          <Text style={styles.otherText}>{t('Andere groep', 'Other group')}</Text>
        </Pressable>
      </View>
      <ChapterChips value={chapter} options={CHAPTERS} onChange={setChapter} />

      {chapter === 'ranglijst' ? (
        <>
          <MemoBreakCard group={group} onOpen={onOpenPause} onChanged={onBreakChanged} />
          <GroupBoard key={group.id} group={group} period={overview.period ?? null} onRemove={onRemoveMember} onOpen={onOpenMember} />
          {lockRequired(overview) ? (
            <Text style={styles.hint}>
              {t('In de ranglijst telt enkel tijd met je andere apps op slot.', 'Only time with your other apps locked counts on the leaderboard.')}
            </Text>
          ) : null}
          {group.memberCount > 1 ? (
            <View style={styles.buttons}>
              {/* Pauze vragen aan zestig mensen die zich niet opgaven, kan niet in de praesidiumgroep. */}
              {group.kind !== 'praesidium' ? (
                <Action
                  label={t('Pauze', 'Break')}
                  accessibilityLabel={t('Vraag pauze', 'Suggest a break')}
                  icon={<Coffee color={COLORS.strong} size={18} />}
                  disabled={asking}
                  onPress={() => {
                    setAsking(true);
                    void askForBreak(group, onOpenPause)
                      .then(() => onReload())
                      .finally(() => setAsking(false));
                  }}
                />
              ) : null}
              <Action label={t('Porren', 'Nudge')} icon={<MessageCircle color={COLORS.strong} size={18} />} onPress={() => setSheet('nudge')} />
              <Action label={t('Op bezoek', 'Visit')} icon={<MapPin color={COLORS.strong} size={18} />} onPress={() => setSheet('visit')} />
            </View>
          ) : null}
          {/* De rare vogels onder de knoppen, zodat die dicht bij de ranglijst staan (14 december 2026). */}
          {hasBirds ? <MemoBirdsCard group={group} /> : null}
        </>
      ) : chapter === 'examens' ? (
        <GroupExams group={group} />
      ) : chapter === 'eiland' ? (
        <>
          {/* Een tik opent het eiland over het hele scherm, om in te zoomen en rond te kijken. */}
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('Opent het eiland over het hele scherm', 'Opens the island full screen')}
            onPress={() => setZoomed(true)}
            style={[styles.island, night && styles.islandNight, !night && !IS_DARK && isChristmas() && styles.islandChristmas, kept.stale && styles.dim]}
          >
            <Island
              plots={islandPlots}
              look={islandLook}
              size={islandSize}
              width={inlineIslandWidth}
              alive={!zoomed}
              festivity={islandFestivity}
              figures={figures}
              label={islandLabel}
            />
            <View style={styles.zoomBadge} pointerEvents="none">
              <Maximize2 color={COLORS.strong} size={16} />
            </View>
          </Pressable>
          <View style={styles.islandFoot}>
            <ScopeMenu value={view.scope} options={scopes} onChange={(scope) => onPeriod(scope, 0)} title={t('Periode', 'Period')} />
            <Text style={[styles.hint, styles.flex]} numberOfLines={2}>
              {islandLine}
            </Text>
            {view.scope === 'period' ? null : (
              <View style={styles.steps}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Vroeger', 'Earlier')}
                  disabled={!city?.hasOlder}
                  onPress={() => onPeriod(view.scope, view.back + 1)}
                  hitSlop={6}
                  style={[styles.step, !city?.hasOlder && styles.disabled]}
                >
                  <ChevronLeft color={COLORS.strong} size={18} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Later', 'Later')}
                  disabled={view.back === 0}
                  onPress={() => onPeriod(view.scope, view.back - 1)}
                  hitSlop={6}
                  style={[styles.step, view.back === 0 && styles.disabled]}
                >
                  <ChevronRight color={COLORS.strong} size={18} />
                </Pressable>
              </View>
            )}
          </View>
          <Text style={styles.heading}>{t('Groepsfoto', 'Group photo')}</Text>
          <GroupPhotoCard title={group.name} members={group.members} total={group.members.length} onMake={needsFigure ? pushFigure : undefined} />
        </>
      ) : (
        <>
        <Card style={styles.faces}>
          <Text style={styles.cardTitle}>
            {`${group.memberCount} ${group.memberCount === 1 ? t('lid', 'member') : t('leden', 'members')}`}
          </Text>
          <View style={styles.faceGrid}>
            {group.members.slice(0, MAX_FACES).map((member) => (
              <Pressable
                key={member.userId}
                accessibilityRole="button"
                accessibilityLabel={member.isYou ? t('Jij', 'You') : member.name}
                accessibilityHint={t('Toont de cijfers', 'Shows the statistics')}
                onPress={() => onOpenMember(member)}
                style={({ pressed }) => [styles.face, pressed && styles.pressed]}
              >
                <MemberAvatar member={member} size={44} />
                <Text style={styles.faceName} numberOfLines={1}>
                  {member.isYou ? t('Jij', 'You') : member.name.split(' ')[0]}
                </Text>
              </Pressable>
            ))}
          </View>
          {group.memberCount > MAX_FACES ? (
            <Text style={styles.hint}>{t(`en nog ${group.memberCount - MAX_FACES}`, `and ${group.memberCount - MAX_FACES} more`)}</Text>
          ) : null}
        </Card>
        <CardList>
          {group.kind === 'praesidium' ? null : <Row title={t('Code delen', 'Share code')} value={group.code} onPress={() => void shareGroupCode(group)} />}
          {group.isOwner && group.kind !== 'praesidium' ? (
            <Row title={t('Groepsdoel', 'Group goal')} value={goal > 0 ? formatSpan(goal) : t('Geen', 'None')} onPress={onOpenSettings} />
          ) : null}
          <Row
            title={t('Leden en instellingen', 'Members and settings')}
            value={String(group.memberCount)}
            onPress={onOpenSettings}
          />
          <Row title={t('Nieuwe groep maken', 'Create a new group')} value="" onPress={() => router.push('/studiegroep/nieuw')} />
        </CardList>
        </>
      )}

      {sheet === 'groups' ? (
        <GroupSheet
          groups={overview.groups}
          activeId={group.id}
          onPick={(next) => {
            setSheet(null);
            if (next !== group.id) {
              setPicked(null);
              onPickGroup(next);
            }
          }}
          onNew={() => {
            setSheet(null);
            router.push('/studiegroep/nieuw');
          }}
          onRejoin={onRejoinPraesidium}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === 'nudge' ? <NudgeSheet group={group} onClose={() => setSheet(null)} /> : null}
      {sheet === 'visit' ? (
        <Sheet visible title={t('Op bezoek bij', 'Visit')} onClose={() => setSheet(null)}>
          <Text style={styles.explain}>
            {t(
              'Kijk rond op het eiland van een groepsgenoot en laat een bloem, een tekening of een briefje achter.',
              "Look around a group member's island and leave a flower, a drawing or a note.",
            )}
          </Text>
          <CardList>
            {others.map((member) => (
              <Pressable
                key={member.userId}
                accessibilityRole="button"
                onPress={() => {
                  setSheet(null);
                  router.push(`/bezoek/${member.userId}?groep=${encodeURIComponent(group.id)}`);
                }}
                style={({ pressed }) => [styles.member, pressed && styles.pressed]}
              >
                <MemberAvatar member={member} size={36} ring={false} />
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {member.name}
                </Text>
                <ChevronRight color={COLORS.muted} size={18} />
              </Pressable>
            ))}
          </CardList>
        </Sheet>
      ) : null}
      {zoomed ? (
        <EilandViewer
          title={group.name}
          night={night}
          island={(islandWidth) => (
            <Island
              plots={islandPlots}
              look={islandLook}
              size={islandSize}
              width={islandWidth}
              alive
              festivity={islandFestivity}
              figures={figures}
              onPlot={setPicked}
              label={islandLabel}
            />
          )}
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
          onClose={() => {
            setZoomed(false);
            setPicked(null);
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * Nog geen groep: wat een groep is, en de knop om er een te maken of er een te vervoegen. Wie
 * uit de praesidiumgroep stapte, kan er hier ook weer in.
 */
export function NoGroup({ overview, onReload }: { overview: AppStudyOverview; onReload: () => Promise<unknown> }) {
  const router = useTabRouter();
  return (
    <Card style={styles.empty}>
      <Text style={styles.emptyTitle}>{t('Blok samen met je vrienden', 'Study together with your friends')}</Text>
      <Text style={styles.explain}>
        {t(
          'In een groep zie je wie er nu studeert, wie het langst zat, wanneer iedereen examen heeft, en bouwen jullie samen een eiland.',
          'In a group you see who is studying now, who studied longest and when everyone has exams, and you build an island together.',
        )}
      </Text>
      <Button label={t('Maak of vervoeg een groep', 'Create or join a group')} onPress={() => router.push('/studiegroep/nieuw')} />
      {overview.praesidiumGroup === 'left' ? (
        <Button
          label={t('Terug in de praesidiumgroep', 'Back into the praesidium group')}
          variant="ghost"
          onPress={() => {
            rejoinPraesidiumGroup()
              .then(() => onReload())
              .catch((error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null)));
          }}
        />
      ) : null}
    </Card>
  );
}

/** Enkel wie nu bouwt, als werf halfweg: wat het eiland toonde voor de server de periode kende. */
function liveCity(group: AppStudyGroup): AppStudyGroupCity {
  const builds = group.members.flatMap((member) =>
    member.building
      ? [{ id: `nu-${member.userId}`, userId: member.userId, building: member.building, seconds: minutesOf(member.building) * 36, completed: false, live: true }]
      : [],
  );
  return { period: 'dag', back: 0, from: '', to: '', hasOlder: false, total: builds.length, builds };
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

/** "5 gebouwen, 2 in aanbouw": wat er op het eiland staat. */
function cityLine(builds: AppStudyGroupBuild[], total: number): string {
  if (total === 0) return t('nog niets gebouwd', 'nothing built yet');
  const live = builds.filter((build) => build.live).length;
  const done = total - live;
  const parts = [
    ...(done > 0 ? [done === 1 ? t('1 gebouw', '1 building') : t(`${done} gebouwen`, `${done} buildings`)] : []),
    ...(live > 0 ? [t(`${live} in aanbouw`, `${live} under construction`)] : []),
  ];
  const line = parts.join(', ');
  return total > builds.length ? t(`${line}, de nieuwste ${builds.length} staan erop`, `${line}, the newest ${builds.length} are shown`) : line;
}

/**
 * De vogels op het dak van wie ze draagt, op zijn nieuwste gebouw van de periode; wie er meer
 * heeft, krijgt ze naast elkaar.
 */
function islandBirds(group: AppStudyGroup, builds: AppStudyGroupBuild[]): IslandFigure[] {
  // Oudste eerst, dus het laatste per lid is het nieuwste.
  const newest = new Map(builds.map((build) => [build.userId, build.id]));
  return group.members.flatMap((member) => {
    const plot = newest.get(member.userId);
    if (!plot) return [];
    return birdsOf(group, member.userId).map((bird, slot) => ({ key: `${bird}-${member.userId}`, plot, figure: bird, spot: 'roof' as const, slot }));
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

/** Een witte pil met een icoon en een naam, drie naast elkaar onder de ranglijst. */
function Action({
  label,
  accessibilityLabel,
  icon,
  disabled = false,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  icon: React.ReactNode;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, (pressed || disabled) && styles.pressed]}
    >
      {icon}
      <Text style={styles.actionText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
        {label}
      </Text>
    </Pressable>
  );
}

function Row({ title, value, onPress }: { title: string; value: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text style={styles.rowTitle}>{title}</Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.xs },
  title: { flex: 1, fontFamily: FONTS.bold, fontSize: 22, letterSpacing: -0.5, color: COLORS.strong },
  other: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  otherText: { fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.strong },
  heading: { ...TYPE.small, fontFamily: FONTS.semibold, letterSpacing: 1, textTransform: 'uppercase', color: COLORS.muted, marginTop: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 56 },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  rowValue: { ...TYPE.body, color: COLORS.body },
  member: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 56 },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  actionText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 14.5, color: COLORS.strong },
  buttons: { flexDirection: 'row', gap: SPACING.sm },
  pressed: { opacity: 0.6 },
  hint: { ...TYPE.small, color: COLORS.muted },
  explain: { ...TYPE.body, color: COLORS.body },
  dim: { opacity: 0.55 },
  island: { alignItems: 'center', padding: SPACING.lg, borderRadius: 26, backgroundColor: COLORS.paper2 },
  islandNight: { backgroundColor: COLORS.band },
  /** Op kerstdag een winterlucht, waar de sneeuw tegen te zien is. */
  islandChristmas: { backgroundColor: PIXEL.tiles.sky },
  islandFoot: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: -SPACING.xs },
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
  empty: { gap: SPACING.md },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  faces: { gap: SPACING.md },
  faceGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: SPACING.md },
  face: { width: '25%', alignItems: 'center', gap: 4 },
  faceName: { ...TYPE.small, fontSize: 12.5, color: COLORS.body, maxWidth: '92%' },
  steps: { flexDirection: 'row', gap: 6 },
  step: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface },
  disabled: { opacity: 0.35 },
  emptyTitle: { ...TYPE.cardTitle, color: COLORS.ink },
});
