import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { RefreshControl, StyleSheet } from 'react-native';

import { fetchStudyKeepsakes } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { useDarkness } from '../blokken/daylight';
import { themeToday } from '../blokken/kerst';
import { lookAt } from '../blokken/sprites';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { WrappedCard } from '../components/studies/BlokWrapped';
import { LeuvenTiles } from '../components/studies/LeuvenTegels';
import { MyIslandSection, useMyIsland, type MyIslandView } from '../components/studies/MijnEiland';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { COLORS, SPACING } from '../theme/tokens';

/**
 * Mijn Leuven: alles over jou (december 2026). Je eiland per dag, week, maand of academiejaar, en eronder
 * tegels naar de rest (`LeuvenTegels.tsx`, 29 december 2026). Wat er op je eiland staat en wie er langskwam,
 * staat op `mijn-eiland`, je studeertijd met je doelen op `blok-statistieken`. Zet hier geen lijst of kaart meer bij.
 *
 * Een melding opent meteen waarover ze gaat (29 december 2026): `?bezoek=1` het blad met de bezoekjes,
 * `?gebouw=<id>` dat gebouw op het grote eiland, met hoeveel karren puin er nog liggen.
 */
export default function LeuvenScreen() {
  const router = useTabRouter();
  const { bezoek, gebouw } = useLocalSearchParams<{ bezoek?: string; gebouw?: string }>();
  const [view, setView] = useState<MyIslandView>({ period: 'week', back: 0 });
  const mine = useMyIsland(view);
  const kept = useResource('studeren-bewaard', fetchStudyKeepsakes);
  const dusk = useDarkness();
  const { overview, collection, resource, reloadAll } = mine;
  const look = useMemo(() => lookAt(themeToday(overview?.theme), dusk), [overview?.theme, dusk]);

  // Terug van een tegel: je saldo, je thema, je bouwwerk of je eiland kan veranderd zijn.
  const { reload: reloadKept } = kept;
  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) {
        reloadAll();
        void reloadKept();
      }
      opened.current = true;
    }, [reloadAll, reloadKept]),
  );

  return (
    <HeadScroll
      head={<YellowHead title={t('Mijn Leuven', 'My Leuven')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={resource.refreshing}
          tintColor={COLORS.strong}
          onRefresh={() => {
            void resource.refresh();
            void collection.reload();
            void kept.reload();
            void mine.you.reload();
          }}
        />
      }
    >
      {overview?.wrapped ? <WrappedCard ready={overview.wrapped} /> : null}
      <MyIslandSection
        mine={mine}
        view={view}
        onView={setView}
        target={gebouw ? { build: gebouw } : bezoek ? 'visits' : null}
        onOpen={() => router.push(`/mijn-eiland?periode=${view.period}&terug=${view.back}`)}
      />
      {overview ? <LeuvenTiles overview={overview} collection={collection.data} keepsakes={kept.data?.notes ?? []} look={look} /> : null}
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
});
