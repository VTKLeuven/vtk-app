import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, StyleSheet } from 'react-native';

import type { AppStudyOverview } from '../api/contract';
import { fetchStudyOverview } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { JijRoom, LeuvenRoom } from '../components/studies/LeuvenKamer';
import { t } from '../i18n';
import { useApp } from '../state/app';
import { COLORS, SPACING } from '../theme/tokens';

/**
 * Mijn Leuven als eigen scherm, voor links en meldingen (december 2026). Sinds 16 december
 * 2026 zijn Leuven en Jij kamers van Blokken; dit scherm toont ze allebei onder elkaar.
 */
export default function LeuvenScreen() {
  const { viewer } = useApp();
  const you = useResource<AppStudyOverview>('studeren', fetchStudyOverview, 'detail');
  // Wat een nieuw doel of een vrije dag teruggaf, tot de gewone ophaling volgt.
  const [changed, setChanged] = useState<AppStudyOverview | null>(null);
  const overview = changed ?? you.data;
  const [refreshKey, setRefreshKey] = useState(0);

  // Terug uit de winkel: je saldo en je thema kunnen veranderd zijn.
  const { reload } = you;
  const onReload = useCallback(() => {
    void reload().then(() => setChanged(null));
  }, [reload]);
  useFocusEffect(onReload);

  return (
    <HeadScroll
      head={<YellowHead title={t('Mijn Leuven', 'My Leuven')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={you.refreshing}
          tintColor={COLORS.strong}
          onRefresh={() => {
            setRefreshKey((key) => key + 1);
            onReload();
          }}
        />
      }
    >
      <LeuvenRoom key={refreshKey} overview={overview} onChanged={setChanged} onReload={onReload} />
      {overview ? <JijRoom overview={overview} name={viewer?.name ?? null} onChanged={setChanged} /> : null}
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.xl },
});
