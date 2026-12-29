import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppStudyCityPeriod, AppStudyOverview, AppStudyStats } from '../../api/contract';
import { fetchStudyStats } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { useStudyOverview } from '../../blokken/keepAlive';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { useWide } from '../../layout';
import { useApp } from '../../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { HeadScroll } from '../HeadScroll';
import { YellowHead } from '../YellowHead';
import { Card, ErrorState, Loading, StaleNotice } from '../ui';
import { PERIODS, PeriodPager, PeriodStepper, rangeText, useOlderMap } from './BlokPeriode';
import { Segments } from './blokArt';

export type StatsPageProps = {
  stats: AppStudyStats;
  overview: AppStudyOverview | null;
  /** Haalt de periode opnieuw op, na een wijziging. */
  refresh: () => void;
};

/**
 * Statistieken en elk scherm achter een van haar tegels: een dag, week, maand of jaar kiezen, terugbladeren of opzij
 * vegen, en daaronder wat `children` van die periode toont. Een tegel geeft de periode mee die je open had.
 */
export function StatsScreen({
  title,
  start = 'week',
  startBack = 0,
  showTotal = false,
  above,
  empty,
  children,
}: {
  title: string;
  start?: AppStudyCityPeriod;
  startBack?: number;
  /** Je uren groot boven de periode; enkel op Statistieken zelf. */
  showTotal?: boolean;
  /** Wat niet van de periode afhangt, boven de keuze. */
  above?: (overview: AppStudyOverview, set: (next: AppStudyOverview) => void) => ReactNode;
  /** Onder de zin dat je in deze periode nog niet studeerde. */
  empty?: (props: StatsPageProps) => ReactNode;
  children: (props: StatsPageProps) => ReactNode;
}) {
  const [period, setPeriod] = useState(start);
  const [back, setBack] = useState(startBack);
  const { viewer } = useApp();
  const you = useStudyOverview(viewer?.id);
  const older = useOlderMap(period);
  // Omlaag trekken ververst de periode in beeld (elke pagina haalt haar eigen op).
  const [nonce, setNonce] = useState(0);
  return (
    <HeadScroll
      head={<YellowHead title={title} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={false}
          tintColor={COLORS.strong}
          onRefresh={() => {
            setNonce((n) => n + 1);
            void you.reload();
          }}
        />
      }
    >
      {above && you.data ? above(you.data, you.set) : null}
      <Segments
        value={period}
        options={PERIODS}
        onChange={(next) => {
          setPeriod(next);
          setBack(0);
        }}
      />
      <PeriodPager
        key={period}
        back={back}
        hasOlder={older.hasOlder}
        onBack={setBack}
        renderPage={(page) => (
          <Page period={period} back={page} nonce={nonce} showTotal={showTotal} overview={you.data} onBack={setBack} onOlder={older.report} empty={empty}>
            {children}
          </Page>
        )}
      />
    </HeadScroll>
  );
}

/** Eén periode, die zichzelf ophaalt. De cijfers zijn dezelfde op elk van deze schermen, dus een tegel opent meteen. */
function Page({
  period,
  back,
  nonce,
  showTotal,
  overview,
  onBack,
  onOlder,
  empty,
  children,
}: {
  period: AppStudyCityPeriod;
  back: number;
  nonce: number;
  showTotal: boolean;
  overview: AppStudyOverview | null;
  onBack: (next: number) => void;
  onOlder: (back: number, value: boolean) => void;
  empty?: (props: StatsPageProps) => ReactNode;
  children: (props: StatsPageProps) => ReactNode;
}) {
  const resource = useResource('studeren-statistieken', () => fetchStudyStats(period, back), `${period}:${back}`);
  const stats = resource.data;
  const { refresh } = resource;
  const again = useCallback(() => void refresh(), [refresh]);
  useEffect(() => {
    if (nonce > 0) again();
  }, [nonce, again]);
  const hasOlder = stats?.hasOlder;
  useEffect(() => {
    if (hasOlder !== undefined) onOlder(back, hasOlder);
  }, [back, hasOlder, onOlder]);

  if (!stats) {
    return (
      <>
        <PeriodStepper title={showTotal ? '...' : undefined} line="..." hasOlder={false} back={back} onBack={onBack} />
        {resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={again} />
        ) : (
          <Loading label={t('Statistieken ophalen', 'Loading statistics')} />
        )}
      </>
    );
  }
  const props = { stats, overview, refresh: again };
  return (
    <>
      {resource.stale ? <StaleNotice onRetry={again} /> : null}
      <PeriodStepper title={showTotal ? formatSpan(stats.seconds) : undefined} line={rangeText(stats)} hasOlder={stats.hasOlder} back={back} onBack={onBack} />
      {stats.seconds === 0 ? (
        <>
          <Text style={styles.nothing}>{t('In deze periode studeerde je nog niet.', 'You have not studied in this period.')}</Text>
          {empty?.(props)}
        </>
      ) : (
        children(props)
      )}
    </>
  );
}

/** Losse cijfers naast elkaar op een kaart: eerst wat het is, dan het getal. */
export function Facts({ children }: { children: ReactNode }) {
  return (
    <Card>
      <View style={styles.grid}>{children}</View>
    </Card>
  );
}

export function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={[styles.fact, useWide() && styles.factWide]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.hint}>{label}</Text>
      <Text style={styles.factValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: SPACING.lg },
  // Naar onder uitgelijnd, zodat twee getallen naast elkaar gelijk staan ook als een uitleg twee regels is.
  fact: { width: '50%', paddingRight: SPACING.sm, justifyContent: 'flex-end' },
  // Breed is er plaats voor vier naast elkaar.
  factWide: { width: '25%' },
  factValue: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.5, color: COLORS.strong },
  hint: { ...TYPE.small, color: COLORS.muted },
  nothing: { ...TYPE.small, textAlign: 'center', color: COLORS.muted },
});
