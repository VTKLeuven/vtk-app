import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { applyLanguage, LANG, type Lang } from '../i18n';
import { restartApp } from '../restart';
import { storeTheme, THEME, THEME_MODES, type ThemeMode } from '../theme/mode';
import { FONTS, RADIUS, SPACING, THEME_COLORS } from '../theme/tokens';
import { useHeadFrame, useWide } from '../layout';
import { ThemeOption } from './ThemeChoice';

/**
 * De eerste vraag van de app: Nederlands of Engels, en sinds eind november 2026
 * ook het thema: geel, navy of donker, dezelfde drie als onder Meer. Nederlands
 * en geel staan al gekozen; wie gewoon verdergaat, krijgt de app zoals altijd.
 * Een andere taal of kleur herstart de app, want beide liggen bij de start vast
 * (`src/i18n.ts`, `src/theme/mode.ts`). Dit scherm zelf kleurt wel meteen mee met
 * het thema dat je aantikt, zodat je ziet wat je kiest (`THEME_COLORS`).
 *
 * Staat bewust in beide talen tegelijk: wie nog niets koos, leest misschien
 * geen Nederlands.
 */
export function LanguageChoice({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  // Breed (app.vtk.be op een laptop) een smalle kolom in het midden, met de kop als kaart.
  const wide = useWide();
  const frame = useHeadFrame();
  const [language, setLanguage] = useState<Lang>('nl');
  const [theme, setTheme] = useState<ThemeMode>(THEME);
  const { colors, head } = THEME_COLORS[theme];
  const styles = STYLES[theme];

  const languages: { value: Lang; label: string; hint: string }[] = [
    { value: 'nl', label: 'Nederlands', hint: 'De app in het Nederlands' },
    { value: 'en', label: 'English', hint: 'The app in English' },
  ];
  const themes: { value: ThemeMode; label: string; hint: string }[] = [
    { value: 'light', label: 'Geel · Yellow', hint: 'Een gele kop, zoals vtk.be\nA yellow header, like vtk.be' },
    { value: 'navy', label: 'Navy', hint: 'Een navy kop met geel als accent\nA navy header with yellow accents' },
    { value: 'dark', label: 'Donker · Dark', hint: "Zwart, voor 's avonds\nBlack, for the evening" },
  ];

  const go = () => {
    storeTheme(theme);
    // Bewaart de taal ook als ze niet wijzigt (zo weet de app dat de vraag
    // beantwoord is), en herstart bij een andere taal, met het thema van hierboven.
    void applyLanguage(language);
    if (language !== LANG) return;
    if (theme !== THEME) void restartApp();
    else onDone();
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]}>
      <View style={[styles.flex, wide && styles.wideColumn]}>
        <StatusBar style={head.statusBar} />
        <View style={[styles.head, { paddingTop: insets.top + SPACING.xl }, frame && { ...frame, paddingTop: SPACING.xl }]}>
          <Image
            source={require('../../assets/vtk-logo.png')}
            style={styles.logo}
            contentFit="contain"
            tintColor={head.title}
            accessibilityLabel="VTK"
          />
          <Text accessibilityRole="header" style={styles.title}>
            Welkom bij VTK
          </Text>
          <Text style={styles.subtitle}>Welcome to VTK</Text>
        </View>

        <ScrollView style={styles.flex} contentContainerStyle={styles.body}>
          <Text style={styles.section}>TAAL · LANGUAGE</Text>
          <View accessibilityRole="radiogroup" style={styles.options}>
            {languages.map((option) => {
              const active = option.value === language;
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setLanguage(option.value)}
                  style={({ pressed }) => [styles.option, active && styles.optionActive, pressed && styles.pressed]}
                >
                  <View style={styles.optionText}>
                    <Text style={styles.optionLabel}>{option.label}</Text>
                    <Text style={styles.optionHint}>{option.hint}</Text>
                  </View>
                  <View style={[styles.radio, active && styles.radioActive]}>
                    {active ? <Check color={colors.onSelectedAccent} size={16} strokeWidth={3} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.section, styles.sectionNext]}>KLEUR · COLOUR</Text>
          <View accessibilityRole="radiogroup" style={styles.options}>
            {themes.filter((option) => THEME_MODES.includes(option.value)).map((option) => (
              <ThemeOption
                key={option.value}
                mode={option.value}
                label={option.label}
                hint={option.hint}
                active={option.value === theme}
                shown={theme}
                onPress={() => setTheme(option.value)}
              />
            ))}
          </View>

          <Text style={styles.note}>
            {'Je kan dit later wijzigen onder Meer.\nYou can change this later under More.'}
          </Text>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.lg }]}>
          <Pressable
            accessibilityRole="button"
            onPress={go}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <Text style={styles.buttonLabel}>{language === 'en' ? 'Continue' : 'Verder'}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const makeStyles = ({ colors: COLORS, head: HEAD }: (typeof THEME_COLORS)[ThemeMode]) =>
  StyleSheet.create({
    root: { backgroundColor: COLORS.paper, zIndex: 10 },
    flex: { flex: 1 },
    wideColumn: { width: '100%', maxWidth: 600, alignSelf: 'center' },
    head: {
      backgroundColor: HEAD.bg,
      paddingHorizontal: SPACING.xl,
      paddingBottom: SPACING.xl,
      gap: SPACING.sm,
      borderBottomLeftRadius: 32,
      borderBottomRightRadius: 32,
    },
    logo: { width: 64, height: 36, marginBottom: SPACING.lg },
    title: { fontFamily: FONTS.bold, fontSize: 34, lineHeight: 38, letterSpacing: -1.3, color: HEAD.title },
    subtitle: { fontFamily: FONTS.semibold, fontSize: 17, color: HEAD.ink },
    body: { padding: SPACING.xl, gap: SPACING.md },
    section: { fontFamily: FONTS.semibold, fontSize: 11, letterSpacing: 1.2, color: COLORS.muted },
    sectionNext: { marginTop: SPACING.md },
    options: { gap: SPACING.md },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.md,
      minHeight: 72,
      paddingHorizontal: SPACING.lg,
      borderRadius: 20,
      borderWidth: 2,
      borderColor: COLORS.line,
      backgroundColor: COLORS.surface,
    },
    optionActive: { borderColor: COLORS.strong },
    optionText: { flex: 1, gap: 2 },
    optionLabel: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.ink },
    optionHint: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.muted },
    radio: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 2,
      borderColor: COLORS.controlBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    radioActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
    note: {
      marginTop: SPACING.sm,
      fontFamily: FONTS.regular,
      fontSize: 13,
      lineHeight: 19,
      color: COLORS.muted,
      textAlign: 'center',
    },
    footer: { paddingHorizontal: SPACING.xl, paddingTop: SPACING.md },
    button: {
      minHeight: 54,
      borderRadius: RADIUS.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: COLORS.selected,
    },
    buttonLabel: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.onSelected },
    pressed: { opacity: 0.75 },
  });

const STYLES: Record<ThemeMode, ReturnType<typeof makeStyles>> = {
  light: makeStyles(THEME_COLORS.light),
  navy: makeStyles(THEME_COLORS.navy),
  dark: makeStyles(THEME_COLORS.dark),
};
