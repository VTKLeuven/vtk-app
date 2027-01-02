import { Maximize2, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppStudyAllLeuven, AppStudyOverview } from '../api/contract';
import { ApiError } from '../api/client';
import { messageFor } from '../api/useResource';
import { buildingName } from '../blokken/buildings';
import { useDarkness } from '../blokken/daylight';
import { useGroupRefresh } from '../blokken/groupRefresh';
import { useStudyOverview } from '../blokken/keepAlive';
import { themeToday } from '../blokken/kerst';
import { lookAt } from '../blokken/sprites';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { EilandViewer } from '../components/studies/EilandViewer';
import { islandSky } from '../components/studies/GroepTegels';
import { ALL_LEUVEN_TITLE, AllLeuvenIsland, allLeuvenLines, buildLine, useAllLeuven } from '../components/studies/HeelLeuven';
import { Card, Empty, ErrorState, Loading } from '../components/ui';
import { t } from '../i18n';
import { useScreenSize } from '../layout';
import { useApp } from '../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';

/** Vanaf zoveel gebouwen zijn ze zo klein dat je verder moet kunnen inzoomen. */
const HUGE_FROM = 200;

/**
 * Heel Leuven (2 januari 2027): wat iedereen vandaag bouwde, samen op een groot eiland dat elke dag
 * leeg begint. Het bestuur zet het aan op de site. Een tik op een gebouw toont enkel initialen. Zet hier
 * geen ranglijst, tijd of naam bij: dat is bewust zo.
 */
export default function HeelLeuvenScreen() {
  const { viewer } = useApp();
  const overviewResource = useStudyOverview(viewer?.id);
  useGroupRefresh(overviewResource);
  const overview = overviewResource.data;
  const resource = useAllLeuven(overview);
  const off = resource.error instanceof ApiError && resource.error.status === 404;
  const city = off ? null : resource.data;
  const error = resource.error ?? overviewResource.error;

  return (
    <HeadScroll
      head={<YellowHead title={ALL_LEUVEN_TITLE} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />}
    >
      {city && overview ? (
        <City city={city} overview={overview} />
      ) : off ? (
        <Empty title={t('Heel Leuven staat nu uit', 'All of Leuven is off right now')} />
      ) : error ? (
        <ErrorState message={messageFor(error)} onRetry={() => void (overview ? resource : overviewResource).refresh()} />
      ) : (
        <Loading label={t('Het eiland ophalen', 'Loading the island')} />
      )}
    </HeadScroll>
  );
}

function City({ city, overview }: { city: AppStudyAllLeuven; overview: AppStudyOverview }) {
  const { width } = useScreenSize();
  const dusk = useDarkness();
  const look = useMemo(() => lookAt(themeToday(overview.theme), dusk), [overview.theme, dusk]);
  const [zoomed, setZoomed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [height, setHeight] = useState(0);
  const { title, line } = allLeuvenLines(city);
  const build = picked ? (city.builds.find((entry) => entry.id === picked) ?? null) : null;
  const close = () => {
    setZoomed(false);
    setPicked(null);
  };

  return (
    <>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.line}>{line}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('Opent het eiland over het hele scherm', 'Opens the island full screen')}
        onPress={() => setZoomed(true)}
        style={[styles.island, { backgroundColor: islandSky(dusk) }]}
      >
        {/* Over het hele scherm staat hij er al eens: honderden gebouwen twee keer tekenen is te zwaar. */}
        {zoomed ? (
          <View style={{ height }} />
        ) : (
          <View onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
            <AllLeuvenIsland city={city} overview={overview} look={look} width={Math.min(width - SPACING.lg * 2 - SPACING.md * 2, 720)} alive />
          </View>
        )}
        <View style={styles.zoomBadge} pointerEvents="none">
          <Maximize2 color={COLORS.strong} size={16} />
        </View>
      </Pressable>

      {zoomed ? (
        <EilandViewer
          title={ALL_LEUVEN_TITLE}
          dusk={dusk}
          huge={city.builds.length > HUGE_FROM}
          island={(islandWidth) => <AllLeuvenIsland city={city} overview={overview} look={look} width={islandWidth} alive onPlot={setPicked} />}
          footer={
            build ? (
              <Card style={styles.plotCard}>
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={1}>
                    {build.initials}
                  </Text>
                  <Text style={styles.line}>{`${buildingName(build.building)}, ${buildLine(build)}`}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={t('Sluiten', 'Close')} onPress={() => setPicked(null)} hitSlop={10}>
                  <X color={COLORS.muted} size={20} />
                </Pressable>
              </Card>
            ) : null
          }
          onClose={close}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, paddingTop: SPACING.xl, gap: SPACING.lg },
  head: { alignItems: 'center', gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.4, color: COLORS.strong },
  line: { ...TYPE.small, color: COLORS.muted },
  island: { alignItems: 'center', padding: SPACING.md, borderRadius: 26 },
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
  name: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
});
