import type { ErrorBoundaryProps } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { COLORS } from '../theme/tokens';
import { PageHead } from './PageHead';
import { ErrorState } from './ui';

/**
 * Een scherm dat tijdens het tekenen omvalt, neemt niet de hele app mee.
 *
 * Zonder vangnet sluit een fout in één scherm op een toestel de app af. Elk
 * gemaakt routebestand geeft dit door als `ErrorBoundary` (zie
 * `scripts/genereer-routes.mjs`): de tabbalk en de rest van de stack blijven
 * staan, en je kan terug of opnieuw proberen.
 */
export function ScreenCrash({ retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.root}>
      <PageHead title={t('Er ging iets mis', 'Something went wrong')} />
      <ErrorState
        message={t(
          'Dit scherm kon niet getoond worden. De rest van de app werkt gewoon verder.',
          'This screen could not be shown. The rest of the app keeps working.',
        )}
        onRetry={() => void retry()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
});
