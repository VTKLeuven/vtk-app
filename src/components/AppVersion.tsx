import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { rehearseNewYear, REHEARSAL_SECONDS } from '../blokken/middernacht';
import { demoWrapped } from '../demo/wrapped';
import { isDevMode, setDevMode, useDevMode } from '../devMode';

import type { AppLocale, AppStudyWrapped } from '../api/contract';
import { formatDayShort, formatTime } from '../format';
import { t } from '../i18n';
import { COLORS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { WrappedStory } from './studies/BlokWrapped';

/**
 * Welke app je draait (december 2026), onderaan Meer › Profiel: de versie van de
 * build, de commit waaruit de JavaScript komt (`EXPO_PUBLIC_COMMIT`, zie
 * `metro.config.js`), en of dat een update is of wat in de build zat. Zo zie je na
 * een `eas update` meteen of ze er al is.
 *
 * Zeven keer tikken zet developer mode aan of uit (`src/devMode.ts`). Dan staan hier ook twee knoppen om
 * na te kijken wat je anders maar één keer per jaar ziet: het vuurwerk, en Blok Wrapped met een verzonnen blok.
 */
export function AppVersion({ locale }: { locale: AppLocale }) {
  const version = Constants.expoConfig?.version ?? '?';
  const commit = process.env.EXPO_PUBLIC_COMMIT || t('onbekend', 'unknown');
  const lines = [t(`Versie ${version} · commit ${commit}`, `Version ${version} · commit ${commit}`), source(locale)];
  const taps = useRef<number[]>([]);
  const dev = useDevMode();
  const [wrapped, setWrapped] = useState<AppStudyWrapped | null>(null);
  const tap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((at) => now - at < 3000), now];
    if (taps.current.length < 7) return;
    taps.current = [];
    const on = !isDevMode();
    setDevMode(on);
    Alert.alert(
      on ? t('Developer mode staat aan', 'Developer mode is on') : t('Developer mode staat uit', 'Developer mode is off'),
      on
        ? t(
            'Ook terwijl je studeert, zie je op Blokken de instellingen, Mijn Leuven, de verzameling en de winkel.',
            'Even while you study, Blokken shows the settings, My Leuven, the collection and the shop.',
          )
        : undefined,
    );
  };
  const rehearse = () => {
    rehearseNewYear();
    Alert.alert(
      t(`Over ${REHEARSAL_SECONDS} seconden is het middernacht`, `Midnight is in ${REHEARSAL_SECONDS} seconds`),
      t('Kijk op Blokken of Mijn Leuven. Een halve minuut later volgt het hoedje; er wordt niets bewaard.', 'Look at Blokken or My Leuven. The hat follows half a minute later; nothing is saved.'),
    );
  };
  return (
    <>
      <Pressable onPress={tap} style={styles.root} accessible accessibilityLabel={lines.join('. ')}>
        {lines.map((line) => (
          <Text key={line} style={styles.line}>
            {line}
          </Text>
        ))}
      </Pressable>
      {dev ? (
        <View style={styles.tries}>
          <Pressable accessibilityRole="button" onPress={rehearse} style={({ pressed }) => [styles.rehearse, pressed && styles.pressed]}>
            <Text style={styles.rehearseText}>{t('Vuurwerk naspelen', 'Replay the fireworks')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => setWrapped(demoWrapped())} style={({ pressed }) => [styles.rehearse, pressed && styles.pressed]}>
            <Text style={styles.rehearseText}>{t('Blok Wrapped uitproberen', 'Try Blok Wrapped')}</Text>
          </Pressable>
        </View>
      ) : null}
      {wrapped ? <WrappedStory ready={wrapped} example={wrapped} leaves={false} onEnd={() => {}} onClose={() => setWrapped(null)} /> : null}
    </>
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
  tries: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SPACING.sm, marginTop: SPACING.md },
  rehearse: { paddingVertical: SPACING.sm, paddingHorizontal: SPACING.lg, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  rehearseText: { ...TYPE.small, color: COLORS.strong },
  pressed: { opacity: 0.7 },
  line: { ...TYPE.small, color: COLORS.muted, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
