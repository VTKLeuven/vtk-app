import { useIsFocused, useLocalSearchParams } from 'expo-router';

import { ChevronRight, Coffee, MessageCircle, Settings2 } from 'lucide-react-native';
import { memo, startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppStudyBirds, AppStudyGroup, AppStudyMemberState, AppStudyOverview } from '../../api/contract';
import { leaveStudyGroup, rejoinFriendsGroup, rejoinPraesidiumGroup } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { useGroupRefresh } from '../../blokken/groupRefresh';
import { useStudyOverview } from '../../blokken/keepAlive';
import { HeadScroll } from '../../components/HeadScroll';
import { CARD_SHADOW } from '../../components/HomeSection';
import { YellowHead, YellowHeadButton } from '../../components/YellowHead';
import { askForBreak, NudgeSheet } from '../../components/studies/BlokBerichten';
import { GroupBoard, GroupSheet, isAutomaticGroup, rememberGroup, shareGroupCode, type Scope } from '../../components/studies/BlokGroep';
import { BreakCard } from '../../components/studies/BlokPauze';
import { lockRequired } from '../../components/studies/BlokSlot';
import { anyBird, BirdsCard } from '../../components/studies/BlokVogels';
import { useGroupIsland, type GroupIsland } from '../../components/studies/GroepEiland';
import { GroupTiles } from '../../components/studies/GroepTegels';
import { CardList, ErrorState, Loading, StaleNotice } from '../../components/ui';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { useApp } from '../../state/app';
import { COLORS, FONTS, HEAD, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { groupErrorText } from './nieuw';

const MemoBreakCard = memo(BreakCard);
const MemoBirdsCard = memo(BirdsCard);

/**
 * Je blokgroep (december 2026; tot dan stond dit onder de teller op Blokken). Bovenaan
 * staat wat de mockup toont: wie er zit, wat jullie samen deden en de ranglijst, met
 * naast elke naam porren. Daaronder pauze, porren en de rare vogels, en dan haar examens, eiland,
 * muur en foto als vier tegels (29 december 2026). Elke ingang staat er één keer: een andere
 * groep kies je met de titel, de leden staan in de ranglijst, en de code, het doel en de rest
 * van de instellingen zitten achter de ronde knop.
 */
export default function StudiegroepScreen() {
  const router = useTabRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const [id, setId] = useState(params.id);
  const [sheet, setSheet] = useState<'groups' | 'nudge' | null>(null);
  // Het eiland volgt de dag, week, maand of blok die in de ranglijst open staat (december 2026).
  const [view, setView] = useState<{ scope: Scope; back: number }>({ scope: 'dag', back: 0 });
  const onPeriod = useCallback((scope: Scope, back: number) => {
    setView((prev) => (prev.scope === scope && prev.back === back ? prev : { scope, back }));
  }, []);

  const { viewer } = useApp();
  const resource = useStudyOverview(viewer?.id);
  const { reload, refresh } = resource;
  // De cache kan ouder zijn dan een pas gemaakte groep: pas na een ophaling weten we of ze weg is.
  const checked = resource.settled;
  const overview = resource.data;
  const group = useMemo(() => overview?.groups.find((item) => item.id === id) ?? null, [overview, id]);

  useGroupRefresh(resource);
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

  const pastDay = view.scope === 'dag' && view.back > 0;
  // De tegel toont het eiland van de periode die in de ranglijst open staat, zonder leven: dat is er op zijn pagina.
  const island = useGroupIsland({ id, group, overview, view });
  const { birds } = island;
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
  const onOpenIsland = useCallback(() => {
    router.push(`/studiegroep-eiland/${id}?periode=${view.scope}&terug=${view.back}`);
  }, [router, id, view]);
  const onOpenExams = useCallback(() => router.push(`/studiegroep-examens/${id}`), [router, id]);
  const onOpenWall = useCallback(() => router.push(`/muur/${id}`), [router, id]);
  const onAddFriends = useCallback(() => {
    router.push('/vrienden');
  }, [router]);
  const onPickGroup = useCallback(
    (next: string) => {
      setSheet(null);
      if (next === id) return;
      startTransition(() => {
        setId(next);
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
        refreshing={resource.refreshing}
        stale={resource.stale}
        island={island}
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
        onOpenIsland={onOpenIsland}
        onOpenExams={onOpenExams}
        onOpenWall={onOpenWall}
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
    </>
  );
}

type StudiegroepBodyProps = {
  group: AppStudyGroup;
  /** De vogels van de dag die in de ranglijst open staat. */
  birds: AppStudyBirds | null;
  pastDay: boolean;
  overview: AppStudyOverview;
  refreshing: boolean;
  stale: boolean;
  island: GroupIsland;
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
  onOpenIsland: () => void;
  onOpenExams: () => void;
  onOpenWall: () => void;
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
  refreshing,
  stale,
  island,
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
  onOpenIsland,
  onOpenExams,
  onOpenWall,
  onMakeFigure,
  onShareCode,
  onAddFriends,
}: StudiegroepBodyProps) {
  const [asking, setAsking] = useState(false);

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
        onChanged={onBreakChanged}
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

      {/* De rest van de groep als vier tegels (29 december 2026, optie 2 uit
          https://claude.ai/artifact/7ybfYiD6H8MM9wxiiMAH9a): onder elkaar was het een ellenlange lijst. */}
      <GroupTiles
        group={group}
        island={island}
        onExams={onOpenExams}
        onIsland={onOpenIsland}
        onWall={onOpenWall}
        onMakeFigure={onMakeFigure}
      />

      {/* De code en het doel staan in de instellingen; enkel wie nog alleen zit, ziet de code ook hier. */}
      {group.kind === 'allFriends' ? (
        <CardList>
          <Row title={t('Vrienden toevoegen', 'Add friends')} value="" onPress={onAddFriends} />
        </CardList>
      ) : group.memberCount === 1 && !isAutomaticGroup(group) ? (
        <CardList>
          <Row title={t('Code delen', 'Share code')} value={group.code} onPress={onShareCode} />
        </CardList>
      ) : null}
    </HeadScroll>
  );
});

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
});
