import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppStudyGroup, AppStudyOverview } from '../../api/contract';
import { messageFor } from '../../api/useResource';
import { buildingName } from '../../blokken/buildings';
import { useGroupRefresh } from '../../blokken/groupRefresh';
import { useStudyOverview } from '../../blokken/keepAlive';
import { HeadScroll } from '../../components/HeadScroll';
import { CARD_SHADOW } from '../../components/HomeSection';
import { YellowHead } from '../../components/YellowHead';
import type { Scope } from '../../components/studies/BlokGroep';
import { PeriodStepper, PeriodSwipe } from '../../components/studies/BlokPeriode';
import { RuinRow } from '../../components/studies/BlokPuin';
import { EilandViewer } from '../../components/studies/EilandViewer';
import { LiveGroupIsland, buildState, useGroupIsland, type IslandView } from '../../components/studies/GroepEiland';
import { islandSky } from '../../components/studies/GroepTegels';
import { MemberAvatar, Segments } from '../../components/studies/blokArt';
import { Card, CardList, ErrorState, Loading } from '../../components/ui';
import { t } from '../../i18n';
import { useScreenSize } from '../../layout';
import { useTabRouter } from '../../navigation';
import { useApp } from '../../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';

/** Zoveel ruïnes van groepsgenoten staan er hoogstens onder het eiland. */
const MAX_RUINS = 5;
const SCOPES: Scope[] = ['dag', 'week', 'maand', 'period'];

/**
 * Het eiland van een groep (29 december 2026), achter zijn tegel op haar scherm: wat jullie bouwden
 * per dag, week, maand of blok, en bij wie je puin kan helpen ruimen. Het opent op de periode die in
 * de ranglijst open stond.
 */
export default function StudiegroepEilandScreen() {
  const params = useLocalSearchParams<{ id: string; periode?: string; terug?: string }>();
  const { viewer } = useApp();
  const resource = useStudyOverview(viewer?.id);
  useGroupRefresh(resource);
  const overview = resource.data;
  const group = overview?.groups.find((item) => item.id === params.id) ?? null;
  const [start] = useState<IslandView>(() => ({
    scope: SCOPES.find((scope) => scope === params.periode) ?? 'dag',
    back: Math.max(0, Number.parseInt(params.terug ?? '0', 10) || 0),
  }));

  if (group && overview) return <Eiland id={params.id} group={group} overview={overview} start={start} />;
  return (
    <>
      <YellowHead title={t('Jullie eiland', 'Your island')} back />
      {resource.loading || !resource.settled ? (
        <Loading label={t('Het eiland ophalen', 'Loading the island')} />
      ) : (
        <ErrorState
          message={overview ? t('Deze groep bestaat niet meer.', 'This group no longer exists.') : messageFor(resource.error)}
          onRetry={() => void resource.refresh()}
        />
      )}
    </>
  );
}

function Eiland({ id, group, overview, start }: { id: string; group: AppStudyGroup; overview: AppStudyOverview; start: IslandView }) {
  const router = useTabRouter();
  const { width } = useScreenSize();
  const [view, setView] = useState(start);
  const [pick, setPick] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const island = useGroupIsland({ id, group, overview, view, pick });
  const { city, index, count, ruins, refresh, reload } = island;

  // Terug van een bezoek: een kar puin die je nam, is weg.
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) void reload();
      opened.current = true;
    }, [reload]),
  );

  const go = (next: IslandView) => {
    setView(next);
    setPick(null);
    setPicked(null);
  };
  const onBack = (back: number) => go({ scope: view.scope, back });
  const hasPeriod = Boolean(overview.period);
  const blok = overview.period?.kind === 'blok';
  const scopes = useMemo<{ value: Scope; label: string }[]>(
    () => [
      { value: 'dag', label: t('Dag', 'Day') },
      { value: 'week', label: t('Week', 'Week') },
      { value: 'maand', label: t('Maand', 'Month') },
      ...(hasPeriod ? [{ value: 'period' as const, label: blok ? t('Blok', 'Exams') : t('Semester', 'Semester') }] : []),
    ],
    [hasPeriod, blok],
  );
  const onWall = useCallback(() => {
    setZoomed(false);
    router.push(`/muur/${id}`);
  }, [router, id]);
  const closeViewer = () => {
    setZoomed(false);
    setPicked(null);
  };
  const pickedBuild = picked ? (city?.builds.find((build) => build.id === picked) ?? null) : null;
  const pickedMember = pickedBuild ? (group.members.find((member) => member.userId === pickedBuild.userId) ?? null) : null;
  const hasOlder = view.scope !== 'period' && Boolean(city?.hasOlder);

  return (
    <HeadScroll
      head={<YellowHead title={t('Jullie eiland', 'Your island')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          tintColor={COLORS.strong}
          onRefresh={() => {
            setRefreshing(true);
            void refresh().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <Segments value={view.scope} options={scopes} onChange={(scope) => go({ scope, back: 0 })} />
      {!city ? (
        island.error ? (
          <ErrorState message={messageFor(island.error)} onRetry={() => void refresh()} />
        ) : (
          <Loading label={t('Het eiland ophalen', 'Loading the island')} />
        )
      ) : (
        <>
          <PeriodSwipe back={view.back} hasOlder={hasOlder} onBack={onBack}>
            <PeriodStepper
              title={island.stale ? '...' : island.title}
              line={island.stale ? '...' : island.line}
              hasOlder={hasOlder}
              back={view.back}
              onBack={onBack}
            />
          </PeriodSwipe>
          {/* Een tik opent het eiland over het hele scherm, om in te zoomen en te zien wie wat bouwde. */}
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('Opent het eiland over het hele scherm', 'Opens the island full screen')}
            onPress={() => setZoomed(true)}
            style={[styles.island, { backgroundColor: islandSky(island.dusk) }, island.stale && styles.dim]}
          >
            <LiveGroupIsland
              island={island}
              group={group}
              overview={overview}
              width={Math.min(width - SPACING.lg * 2 - SPACING.md * 2, 520)}
              alive={!zoomed}
              onWall={onWall}
            />
            <View style={styles.zoomBadge} pointerEvents="none">
              <Maximize2 color={COLORS.strong} size={16} />
            </View>
          </Pressable>
          {count > 1 ? (
            <View style={styles.pager}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Vorig eiland', 'Previous island')}
                disabled={index === 0}
                onPress={() => setPick(index - 1)}
                style={({ pressed }) => [styles.arrow, index === 0 && styles.arrowOff, pressed && styles.pressed]}
              >
                <ChevronLeft color={COLORS.strong} size={20} />
              </Pressable>
              <Text style={styles.pagerText}>{t(`Eiland ${index + 1} van ${count}`, `Island ${index + 1} of ${count}`)}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Volgend eiland', 'Next island')}
                disabled={index === count - 1}
                onPress={() => setPick(index + 1)}
                style={({ pressed }) => [styles.arrow, index === count - 1 && styles.arrowOff, pressed && styles.pressed]}
              >
                <ChevronRight color={COLORS.strong} size={20} />
              </Pressable>
            </View>
          ) : null}
        </>
      )}
      {ruins.length > 0 ? (
        <CardList>
          {ruins.slice(0, MAX_RUINS).map((entry) => (
            <RuinRow key={entry.id} entry={entry} onPress={() => router.push(`/bezoek/${entry.userId}?groep=${encodeURIComponent(id)}`)} />
          ))}
        </CardList>
      ) : null}

      {zoomed ? (
        <EilandViewer
          title={group.name}
          dusk={island.dusk}
          island={(islandWidth) => (
            <LiveGroupIsland island={island} group={group} overview={overview} width={islandWidth} alive onPlot={setPicked} onWall={onWall} />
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
                    closeViewer();
                    router.push(pickedMember.isYou ? '/blok-statistieken' : `/studiegenoot/${pickedMember.userId}?groep=${encodeURIComponent(id)}`);
                  }}
                >
                  <Text style={styles.name} numberOfLines={1}>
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
          onClose={closeViewer}
        />
      ) : null}
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, paddingTop: SPACING.xl, gap: SPACING.lg },
  island: { alignItems: 'center', padding: SPACING.md, borderRadius: 26 },
  dim: { opacity: 0.55 },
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
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.md },
  arrow: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.raised, ...CARD_SHADOW },
  arrowOff: { opacity: 0.35 },
  pagerText: { ...TYPE.cardTitle, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.6 },
  plotCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  flex: { flex: 1, minWidth: 0 },
  name: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
});
