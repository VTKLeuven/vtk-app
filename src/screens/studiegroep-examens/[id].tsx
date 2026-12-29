import { useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';

import { messageFor } from '../../api/useResource';
import { useStudyOverview } from '../../blokken/keepAlive';
import { HeadScroll } from '../../components/HeadScroll';
import { YellowHead } from '../../components/YellowHead';
import { GroupExams } from '../../components/studies/BlokExamens';
import { ErrorState, Loading } from '../../components/ui';
import { t } from '../../i18n';
import { useApp } from '../../state/app';
import { COLORS, SPACING } from '../../theme/tokens';

/** De examens van een groep (29 december 2026): de kalender die tot dan op haar scherm zelf stond. */
export default function StudiegroepExamensScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { viewer } = useApp();
  const resource = useStudyOverview(viewer?.id);
  const group = resource.data?.groups.find((item) => item.id === id) ?? null;
  return (
    <HeadScroll head={<YellowHead title={t('Examens', 'Exams')} back />} style={styles.root} contentContainerStyle={styles.content}>
      {group ? (
        <GroupExams group={group} />
      ) : resource.loading || !resource.settled ? (
        <Loading label={t('Examens ophalen', 'Loading exams')} />
      ) : (
        <ErrorState
          message={resource.data ? t('Deze groep bestaat niet meer.', 'This group no longer exists.') : messageFor(resource.error)}
          onRetry={() => void resource.refresh()}
        />
      )}
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, paddingTop: SPACING.xl, gap: SPACING.lg },
});
