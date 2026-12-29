import { RefreshControl, StyleSheet } from 'react-native';

import { fetchStudyCity } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { useStudyOverview } from '../blokken/keepAlive';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { Subjects, YourWeek } from '../components/studies/JouwWeek';
import { ErrorState, Loading } from '../components/ui';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { COLORS, SPACING } from '../theme/tokens';

/** Je laatste zeven dagen (29 december 2026), achter de tegel Week op Mijn Leuven: je reeks, je doelen en je tijd per vak. */
export default function JouwWeekScreen() {
  const router = useTabRouter();
  const { viewer } = useApp();
  const you = useStudyOverview(viewer?.id);
  const week = useResource('studeren-stad-week', () => fetchStudyCity('week', 0));
  return (
    <HeadScroll
      head={<YellowHead title={t('Jouw week', 'Your week')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={you.refreshing}
          tintColor={COLORS.strong}
          onRefresh={() => {
            void you.refresh();
            void week.reload();
          }}
        />
      }
    >
      {you.data ? (
        <YourWeek overview={you.data} onChange={you.set} onStats={() => router.push('/blok-statistieken')} />
      ) : you.error ? (
        <ErrorState message={messageFor(you.error)} onRetry={() => void you.refresh()} />
      ) : (
        <Loading label={t('Je week ophalen', 'Loading your week')} />
      )}
      {week.data ? <Subjects city={week.data} /> : null}
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
});
