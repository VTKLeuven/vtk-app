import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform, StyleSheet, Text, View } from 'react-native';

import type { AppLocale } from '../api/contract';
import { formatDayShort, formatTime } from '../format';
import { t } from '../i18n';
import { COLORS, SPACING, TYPE } from '../theme/tokens';

/**
 * Welke app je draait (december 2026), onderaan Meer › Profiel: de versie van de
 * build, de commit waaruit de JavaScript komt (`EXPO_PUBLIC_COMMIT`, zie
 * `metro.config.js`), en of dat een update is of wat in de build zat. Zo zie je na
 * een `eas update` meteen of ze er al is.
 */
export function AppVersion({ locale }: { locale: AppLocale }) {
  const version = Constants.expoConfig?.version ?? '?';
  const commit = process.env.EXPO_PUBLIC_COMMIT || t('onbekend', 'unknown');
  const lines = [t(`Versie ${version} · commit ${commit}`, `Version ${version} · commit ${commit}`), source(locale)];
  return (
    <View style={styles.root} accessible accessibilityLabel={lines.join('. ')}>
      {lines.map((line) => (
        <Text key={line} style={styles.line} selectable>
          {line}
        </Text>
      ))}
    </View>
  );
}

function source(locale: AppLocale): string {
  if (Platform.OS === 'web') return t('Webversie · app.vtk.be', 'Web version · app.vtk.be');
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return 'Expo Go';
  try {
    // Laat geladen, zoals in `src/usage.ts`: lukt het ergens niet, dan valt enkel deze regel weg.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Updates = require('expo-updates') as typeof import('expo-updates');
    if (!Updates.isEnabled) return t('Ontwikkelbuild', 'Development build');
    const channel = Updates.channel || '?';
    if (Updates.isEmbeddedLaunch || !Updates.createdAt) return t(`Zoals in de build · ${channel}`, `As in the build · ${channel}`);
    const at = Updates.createdAt.toISOString();
    const id = (Updates.updateId ?? '').slice(0, 8);
    return t(
      `Update ${id} van ${formatDayShort(at, locale)} ${formatTime(at, locale)} · ${channel}`,
      `Update ${id} of ${formatDayShort(at, locale)} ${formatTime(at, locale)} · ${channel}`,
    );
  } catch {
    return '';
  }
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: 2, paddingTop: SPACING.md },
  line: { ...TYPE.small, color: COLORS.muted, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
