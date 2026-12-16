import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Settings2 } from 'lucide-react-native';
import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, RefreshControl, StyleSheet } from 'react-native';

import { fetchStudyOverview } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { HeadScroll } from '../../components/HeadScroll';
import { YellowHead, YellowHeadButton } from '../../components/YellowHead';
import { GroupRoom } from '../../components/studies/GroepKamer';
import { ErrorState, Loading, StaleNotice } from '../../components/ui';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { COLORS, HEAD, SPACING } from '../../theme/tokens';

/** Hoe vaak de lijst ververst terwijl ze openstaat. */
const REFRESH_MS = 45_000;

/**
 * Je blokgroep als eigen scherm, voor links, meldingen en een groep die je net maakte.
 * Sinds 16 december 2026 is de groep ook een kamer van Blokken; beide tonen hetzelfde
 * onderdeel (`GroupRoom`), met de ranglijst, de examens, het eiland en de leden als
 * hoofdstukken. De ronde knop opent de instellingen van de groep.
 */
export default function StudiegroepScreen() {
  const router = useTabRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const [id, setId] = useState(params.id);

  const resource = useResource('studeren', () => fetchStudyOverview(), 'detail');
  const { reload, refresh } = resource;
  // De cache kan ouder zijn dan een pas gemaakte groep: pas na een ophaling weten we of ze weg is.
  const [checked, setChecked] = useState(false);
  const overview = resource.data;
  const group = useMemo(() => overview?.groups.find((item) => item.id === id) ?? null, [overview, id]);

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
    if (group) seen.current = group.id;
    else if (overview && seen.current === id) {
      seen.current = null;
      router.back();
    }
  }, [group, overview, id, router]);

  const onReload = useCallback(() => reload(), [reload]);
  const onPickGroup = useCallback((next: string) => startTransition(() => setId(next)), []);

  if (!group || !overview) {
    return (
      <>
        <YellowHead title={t('Blokgroep', 'Study group')} back />
        {resource.loading || !checked ? (
          <Loading label={t('Groep ophalen', 'Loading group')} />
        ) : (
          <ErrorState
            message={overview ? t('Deze groep bestaat niet meer.', 'This group no longer exists.') : messageFor(resource.error)}
            onRetry={() => void refresh()}
          />
        )}
      </>
    );
  }

  return (
    <HeadScroll
      head={
        <YellowHead
          title={t('Blokgroep', 'Study group')}
          back
          right={
            <YellowHeadButton
              label={t(`Instellingen van ${group.name}`, `Settings of ${group.name}`)}
              onPress={() => router.push(`/studiegroep-instellingen/${group.id}`)}
            >
              <Settings2 color={HEAD.onButton} size={20} />
            </YellowHeadButton>
          }
        />
      }
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void refresh()} />}
    >
      {resource.stale ? <StaleNotice onRetry={() => void refresh()} /> : null}
      <GroupRoom overview={overview} group={group} onReload={onReload} onPickGroup={onPickGroup} />
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
});
