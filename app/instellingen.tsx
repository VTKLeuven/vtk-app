import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { X } from 'lucide-react-native';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { baseUrl, defaultBaseUrl, setBaseUrl } from '../src/api/client';
import { clearCache } from '../src/storage';
import { GlassButton } from '../src/components/glass/GlassButton';
import { GlassScroll } from '../src/components/head';
import { Button, Card } from '../src/components/ui';
import { useApp } from '../src/state/app';
import { COLORS, RADIUS, SPACING, TYPE } from '../src/theme/tokens';
import { t } from '../src/i18n';

/**
 * Tegen welke server de app praat.
 *
 * Bestaat om te kunnen testen: de weblogin heeft HTTPS nodig, dus lokaal draai je
 * vtk-website-new achter een cloudflared-tunnel en vul je die URL hier in. Zonder
 * dit veld zou elke testronde een nieuwe build vragen.
 *
 * Het wisselen gooit de leescache weg (zie `setBaseUrl`): inhoud van de ene site
 * op de andere tonen levert schermen op die iets beweren dat er niet is.
 */
export default function SettingsScreen() {
  const router = useRouter();
  const { refresh } = useApp();
  const defBase = defaultBaseUrl();
  const [value, setValue] = useState(baseUrl());
  const [saved, setSaved] = useState(false);
  const [cacheCleared, setCacheCleared] = useState(false);

  const save = () => {
    setBaseUrl(value);
    setValue(baseUrl());
    setSaved(true);
    setCacheCleared(false);
    void refresh();
  };

  const resetToDefault = () => {
    setBaseUrl(defBase);
    setValue(defBase);
    setSaved(true);
    setCacheCleared(false);
    void refresh();
  };

  const emptyCache = () => {
    clearCache();
    setCacheCleared(true);
    void refresh();
  };

  return (
    <GlassScroll
      title="Server"
      subtitle={t('Waar de app zijn gegevens haalt', 'Where the app gets its data')}
      back={false}
      right={<GlassButton icon={X} accessibilityLabel={t('Sluiten', 'Close')} onPress={() => router.back()} />}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
    >
        <Card>
          <Text style={styles.label}>{t('Adres', 'Address')}</Text>
          <TextInput
            value={value}
            onChangeText={(next) => {
              setValue(next);
              setSaved(false);
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            placeholder={defBase}
            placeholderTextColor={COLORS.muted}
            style={styles.input}
          />
          <Text style={styles.hint}>
            {t(
              `Standaard: ${defBase}. Voor een lokale test vul je hier je cloudflared-tunnel in; een gewone localhost werkt niet, want de login vraagt HTTPS.`,
              `Default: ${defBase}. For a local test, enter your cloudflared tunnel here; a plain localhost does not work, because the login requires HTTPS.`,
            )}
          </Text>
          <View style={styles.buttonStack}>
            <Button label={saved ? t('Bewaard', 'Saved') : t('Bewaren', 'Save')} onPress={save} />
            {value !== defBase ? (
              <Button
                label={t(`Herstel naar ${defBase}`, `Reset to ${defBase}`)}
                variant="ghost"
                onPress={resetToDefault}
              />
            ) : null}
          </View>
        </Card>

        <Card>
          <Text style={styles.label}>{t('Tijdelijke opslag (cache)', 'Temporary storage (cache)')}</Text>
          <Text style={styles.hint}>
            {t(
              "Schermen bewaren gegevens tijdelijk lokaal zodat ze meteen laden. Als foto's of albums niet verschijnen door verouderde gegevens, kan je de cache hier direct legen.",
              'Screens keep data locally for a while so they load right away. If photos or albums do not show up because of outdated data, you can clear the cache here.',
            )}
          </Text>
          <Button
            label={cacheCleared ? t('Cache is geleegd', 'Cache cleared') : t('Cache nu legen', 'Clear cache now')}
            variant="ghost"
            onPress={emptyCache}
          />
        </Card>

        <Card>
          <Text style={styles.label}>{t('Over deze app', 'About this app')}</Text>
          <Text style={styles.hint}>{t('Versie', 'Version')} {Constants.expoConfig?.version ?? '?'}</Text>
        </Card>

        <Button label={t('Sluiten', 'Close')} variant="ghost" onPress={() => router.back()} />
    </GlassScroll>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.md },
  label: { ...TYPE.headline, color: COLORS.ink },
  buttonStack: { gap: SPACING.sm },
  input: {
    ...TYPE.bodyText,
    color: COLORS.ink,
    borderRadius: RADIUS.cell,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.wash,
  },
  hint: { ...TYPE.footnote, color: COLORS.muted },
});
