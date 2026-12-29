import { useMemo } from 'react';
import { RefreshControl, StyleSheet } from 'react-native';

import { messageFor } from '../api/useResource';
import { useDarkness } from '../blokken/daylight';
import { useStudyOverview } from '../blokken/keepAlive';
import { themeToday } from '../blokken/kerst';
import { lookAt } from '../blokken/sprites';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { LANDMARK_TITLE, LandmarkCard } from '../components/studies/BlokGroot';
import { ErrorState, Loading } from '../components/ui';
import { t } from '../i18n';
import { useApp } from '../state/app';
import { COLORS, SPACING } from '../theme/tokens';

/** Je grote bouwwerk (29 december 2026), achter zijn tegel op Mijn Leuven: de werf, hoever ze staat, en kiezen. */
export default function BouwwerkScreen() {
  const { viewer } = useApp();
  const you = useStudyOverview(viewer?.id);
  const dusk = useDarkness();
  const theme = you.data?.theme;
  const look = useMemo(() => lookAt(themeToday(theme), dusk), [theme, dusk]);
  return (
    <HeadScroll
      head={<YellowHead title={LANDMARK_TITLE} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={you.refreshing} tintColor={COLORS.strong} onRefresh={() => void you.refresh()} />}
    >
      {you.data ? (
        <LandmarkCard overview={you.data} look={look} onChange={you.set} />
      ) : you.error ? (
        <ErrorState message={messageFor(you.error)} onRetry={() => void you.refresh()} />
      ) : (
        <Loading label={t('Je bouwwerk ophalen', 'Loading your landmark')} />
      )}
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
});
