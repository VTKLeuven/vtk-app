import { useFestivity } from '../../blokken/feest';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';

import { ChevronRight, Coffee, Maximize2, MessageCircle, Settings2, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { AppStudyGroup, AppStudyMemberState } from '../../api/contract';
import { fetchStudyOverview, leaveStudyGroup, rejoinPraesidiumGroup } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { isNight } from '../../blokken/daylight';
import { isChristmas, themeToday } from '../../blokken/kerst';
import { HeadScroll } from '../../components/HeadScroll';
import { CARD_SHADOW } from '../../components/HomeSection';
import { YellowHead, YellowHeadButton } from '../../components/YellowHead';
import { Island, type IslandFigure } from '../../components/studies/BlokEiland';
import { askForBreak, NudgeSheet } from '../../components/studies/BlokBerichten';
import { BreakCard } from '../../components/studies/BlokPauze';
import { BirdsCard, birdsOf } from '../../components/studies/BlokVogels';
import { EilandViewer } from '../../components/studies/EilandViewer';
import { MemberAvatar } from '../../components/studies/blokArt';
import { buildingName } from '../../blokken/buildings';
import { GroupBoard, GroupSheet, rememberGroup, shareGroupCode } from '../../components/studies/BlokGroep';
import { lockRequired } from '../../components/studies/BlokSlot';
import { Card, CardList, ErrorState, Loading, SectionHeading, StaleNotice } from '../../components/ui';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { GroupPhotoCard } from '../../components/studies/Figuur';
import { useTabRouter } from '../../navigation';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, HEAD, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { groupErrorText } from './nieuw';

/** Hoe vaak de lijst ververst terwijl ze openstaat. */
const REFRESH_MS = 45_000;
/** Zoveel percelen passen nog leesbaar op een telefoon; wie bezig is, staat vooraan in de lijst. */
const MAX_PLOTS = 24;

/**
 * Je blokgroep (december 2026; tot dan stond dit onder de teller op Blokken). Bovenaan
 * staat wat de mockup toont: wie er zit, wat jullie samen deden en de ranglijst, met
 * naast elke naam porren. Daaronder het eiland van nu, en de code en het doel. Elke
 * ingang staat er één keer: een andere groep kies je met de titel, de leden staan in de
 * ranglijst, en de rest van de instellingen zit achter de ronde knop.
 */
export default function StudiegroepScreen() {
  const router = useTabRouter();
  const festivity = useFestivity();
  const params = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const [id, setId] = useState(params.id);
  const [asking, setAsking] = useState(false);
  const [sheet, setSheet] = useState<'groups' | 'nudge' | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const resource = useResource('studeren', () => fetchStudyOverview(), 'detail');
  const { reload } = resource;
  // De cache kan ouder zijn dan een pas gemaakte groep: pas na een ophaling weten we of ze weg is.
  const [checked, setChecked] = useState(false);
  const overview = resource.data;
  const group = overview?.groups.find((item) => item.id === id) ?? null;

  useFocusEffect(
    useCallback(() => {
      void reload().then(() => setChecked(true));
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') void reload();
      }, REFRESH_MS);
      return () => clearInterval(timer);
    }, [reload]),
  );

  // Uit de groep gestapt in de instellingen: dan is er hier niets meer te zien.
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (group) {
      seen.current = group.id;
      rememberGroup(group.id);
    } else if (overview && seen.current === id) {
      seen.current = null;
      router.back();
    }
  }, [group, overview, id, router]);

  if (!group || !overview) {
    return (
      <>
        <YellowHead title={t('Blokgroep', 'Study group')} back />
        {resource.loading || !checked ? (
          <Loading label={t('Groep ophalen', 'Loading group')} />
        ) : (
          <ErrorState
            message={overview ? t('Deze groep bestaat niet meer.', 'This group no longer exists.') : messageFor(resource.error)}
            onRetry={() => void resource.refresh()}
          />
        )}
      </>
    );
  }

  const night = isNight();
  const goal = (group.weeklyGoalMinutes ?? 0) * 60;
  const builders = group.members.filter((member) => member.building).slice(0, MAX_PLOTS);
  const renderIsland = (islandWidth: number, onPlot?: (key: string) => void) => (
    <Island
      plots={builders.map((member) => ({ key: member.userId, building: member.building!, progress: 0.6 }))}
      look={{ theme: themeToday(overview.theme), night }}
      size={Math.min(group.memberCount, 6)}
      width={islandWidth}
      alive
      festivity={festivity}
      figures={islandBirds(group)}
      onPlot={onPlot}
      label={t(`${group.liveCount} van de ${group.memberCount} leden bouwen nu`, `${group.liveCount} of ${group.memberCount} members are building now`)}
    />
  );
  const pickedMember = builders.find((member) => member.userId === picked) ?? null;
  const hasBirds = Boolean(group.birds && (group.birds.early || group.birds.late || group.birds.long || group.birds.goal));

  return (
    <>
      <HeadScroll
        head={
          <YellowHead
            title={group.name}
            back
            onTitlePress={() => setSheet('groups')}
            right={
              <YellowHeadButton
                label={t(`Instellingen van ${group.name}`, `Settings of ${group.name}`)}
                onPress={() => router.push(`/studiegroep-instellingen/${group.id}`)}
              >
                <Settings2 color={HEAD.onButton} size={19} />
              </YellowHeadButton>
            }
          />
        }
        style={styles.root}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />
        }
      >
        {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

        <BreakCard group={group} onOpen={(pauseId) => router.push(`/pauze/${pauseId}`)} onChanged={() => void reload()} />

        <GroupBoard
          key={group.id}
          group={group}
          period={overview.period ?? null}
          onRemove={group.isOwner && group.kind !== 'praesidium' ? (member) => removeMember(group, member, reload) : undefined}
          onOpen={(member) =>
            router.push(member.isYou ? '/blok-statistieken' : `/studiegenoot/${member.userId}?groep=${encodeURIComponent(group.id)}`)
          }
        />
        {lockRequired(overview) ? (
          <Text style={styles.hint}>
            {t('In de ranglijst telt enkel tijd met je andere apps op slot.', 'Only time with your other apps locked counts on the leaderboard.')}
          </Text>
        ) : null}

        {hasBirds ? (
          <BirdsCard group={group} />
        ) : null}

        {group.memberCount > 1 ? (
          <View style={styles.buttons}>
            {/* Pauze vragen aan zestig mensen die zich niet opgaven, kan niet in de praesidiumgroep (ook niet op de server). */}
            {group.kind !== 'praesidium' && overview.session && !overview.session.paused ? (
              <Action
                label={t('Vraag pauze', 'Suggest a break')}
                icon={<Coffee color={COLORS.strong} size={19} />}
                disabled={asking}
                onPress={() => {
                  setAsking(true);
                  void askForBreak(group, (pauseId) => router.push(`/pauze/${pauseId}`))
                    .then(() => reload())
                    .finally(() => setAsking(false));
                }}
              />
            ) : null}
            <Action label={t('Porren', 'Nudge')} icon={<MessageCircle color={COLORS.strong} size={19} />} onPress={() => setSheet('nudge')} />
          </View>
        ) : null}

        <SectionHeading>{t('Wat jullie nu bouwen', 'What you are building now')}</SectionHeading>
        {/* Een tik opent het eiland over het hele scherm, om in te zoomen en rond te kijken, zoals op Mijn Leuven. */}
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('Opent het eiland over het hele scherm', 'Opens the island full screen')}
          onPress={() => setZoomed(true)}
          style={[styles.island, night && styles.islandNight, !night && !IS_DARK && isChristmas() && styles.islandChristmas]}
        >
          {renderIsland(Math.min(width - SPACING.lg * 4, 320))}
          <View style={styles.zoomBadge} pointerEvents="none">
            <Maximize2 color={COLORS.strong} size={16} />
          </View>
        </Pressable>

        <SectionHeading>{t('Groepsfoto', 'Group photo')}</SectionHeading>
        <GroupPhotoCard
          title={group.name}
          members={group.members}
          total={group.members.length}
          onMake={group.members.some((member) => member.isYou && !member.look) ? () => router.push('/figuur') : undefined}
        />

        {group.kind === 'praesidium' && !group.isOwner ? null : (
        <CardList>
          {group.kind === 'praesidium' ? null : (
            <Row title={t('Code delen', 'Share code')} value={group.code} onPress={() => void shareGroupCode(group)} />
          )}
          {group.isOwner ? (
            <Row
              title={t('Groepsdoel', 'Group goal')}
              value={goal > 0 ? formatSpan(goal) : t('Geen', 'None')}
              onPress={() => router.push(`/studiegroep-instellingen/${group.id}`)}
            />
          ) : null}
        </CardList>
        )}
      </HeadScroll>

      {sheet === 'groups' ? (
        <GroupSheet
          groups={overview.groups}
          activeId={group.id}
          onPick={(next) => {
            setId(next);
            setSheet(null);
          }}
          onNew={() => {
            setSheet(null);
            router.push('/studiegroep/nieuw');
          }}
          onRejoin={
            overview.praesidiumGroup === 'left'
              ? () => {
                  setSheet(null);
                  rejoinPraesidiumGroup()
                    .then(() => reload())
                    .catch((error: unknown) =>
                      Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null)),
                    );
                }
              : undefined
          }
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === 'nudge' ? <NudgeSheet group={group} onClose={() => setSheet(null)} /> : null}
      {zoomed ? (
        <EilandViewer
          title={group.name}
          night={night}
          island={(islandWidth) => renderIsland(islandWidth, setPicked)}
          footer={
            pickedMember?.building ? (
              <Card style={styles.plotCard}>
                <MemberAvatar member={pickedMember} size={44} ring={false} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={t('Toont de cijfers', 'Shows the statistics')}
                  style={styles.flex}
                  onPress={() => {
                    setZoomed(false);
                    setPicked(null);
                    router.push(
                      pickedMember.isYou ? '/blok-statistieken' : `/studiegenoot/${pickedMember.userId}?groep=${encodeURIComponent(group.id)}`,
                    );
                  }}
                >
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {pickedMember.isYou ? t('Jij', 'You') : pickedMember.name}
                  </Text>
                  <Text style={styles.hint}>{buildingName(pickedMember.building)}</Text>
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
    </>
  );
}

/** De vogels op het dak van wie ze draagt, als die nu bouwt; wie er meer heeft, krijgt ze naast elkaar. */
function islandBirds(group: AppStudyGroup): IslandFigure[] {
  // Wie de haan en de specht is, draagt ze allebei, naast elkaar op zijn dak.
  return group.members.flatMap((member) =>
    birdsOf(group, member.userId).map((bird, slot) => ({ key: `${bird}-${member.userId}`, plot: member.userId, figure: bird, spot: 'roof' as const, slot })),
  );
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
  island: { alignItems: 'center', padding: SPACING.lg, borderRadius: 26, backgroundColor: COLORS.paper2 },
  islandNight: { backgroundColor: COLORS.band },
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
  /** Op kerstdag een winterlucht, waar de sneeuw tegen te zien is. */
  islandChristmas: { backgroundColor: PIXEL.tiles.sky },
});
