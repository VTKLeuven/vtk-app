import { Image } from 'expo-image';
import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { applyLanguage, type Lang } from '../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';

/**
 * De eerste vraag van de app: Nederlands of Engels. Nederlands staat al
 * gekozen; wie gewoon verdergaat, krijgt de app in het Nederlands. Engels
 * herstart de app, want elke tekst ligt bij de start vast (`src/i18n.ts`).
 *
 * Staat bewust in beide talen tegelijk: wie nog niets koos, leest misschien
 * geen Nederlands.
 *
 * In Glas (eind november 2026): papier met het logo en een grote titel, de twee
 * talen als één gegroepeerde cel met een vinkje, en "Verder" als de gele knop.
 * Op een tablet niet breder dan 560.
 */
export function LanguageChoice({ onDone }: { onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const [choice, setChoice] = useState<Lang>('nl');

  const options: { value: Lang; label: string; hint: string }[] = [
    { value: 'nl', label: 'Nederlands', hint: 'De app in het Nederlands' },
    { value: 'en', label: 'English', hint: 'The app in English' },
  ];

  const go = () => {
    void applyLanguage(choice);
    // Bij Nederlands herstart er niets; dan gaat de app hier gewoon verder.
    if (choice === 'nl') onDone();
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.root]}>
      <View style={[styles.head, { paddingTop: insets.top + SPACING.xl }]}>
        <Image
          source={require('../../assets/vtk-logo.png')}
          style={styles.logo}
          contentFit="contain"
          tintColor={COLORS.strong}
          accessibilityLabel="VTK"
        />
        <Text accessibilityRole="header" style={styles.title}>
          Kies je taal
        </Text>
        <Text style={styles.subtitle}>Choose your language</Text>
      </View>

      <View style={styles.body}>
        <View accessibilityRole="radiogroup" style={styles.options}>
          {options.map((option, index) => {
            const active = option.value === choice;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setChoice(option.value)}
                style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
              >
                {index > 0 ? <View style={styles.divider} /> : null}
                <View style={styles.optionText}>
                  <Text style={styles.optionLabel}>{option.label}</Text>
                  <Text style={styles.optionHint}>{option.hint}</Text>
                </View>
                <View collapsable={false} style={[styles.radio, active && styles.radioActive]}>
                  {active ? <Check color={COLORS.onSelected} size={16} strokeWidth={3} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.note}>
          {'Je kan dit later wijzigen onder Meer.\nYou can change this later under More.'}
        </Text>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + SPACING.lg }]}>
        <Pressable
          accessibilityRole="button"
          onPress={go}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonLabel}>{choice === 'en' ? 'Continue' : 'Verder'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: COLORS.paper, zIndex: 10, alignItems: 'center' },
  head: {
    width: '100%',
    maxWidth: 560,
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.lg,
    gap: SPACING.xs,
  },
  logo: { width: 64, height: 36, marginBottom: SPACING.lg },
  title: { ...TYPE.largeTitle, color: COLORS.ink },
  subtitle: { ...TYPE.title3, color: COLORS.muted },
  body: { flex: 1, width: '100%', maxWidth: 560, padding: SPACING.lg, gap: SPACING.lg },
  // De twee talen als één witte cel, zoals een keuze in Instellingen.
  options: { backgroundColor: COLORS.surface, borderRadius: RADIUS.cell, overflow: 'hidden' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 68,
    paddingHorizontal: SPACING.lg,
  },
  optionPressed: { backgroundColor: COLORS.wash },
  divider: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: SPACING.lg,
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.line2,
  },
  optionText: { flex: 1, gap: 2 },
  optionLabel: { ...TYPE.headline, color: COLORS.ink },
  optionHint: { ...TYPE.subhead, color: COLORS.muted },
  // Het rondje staat met `collapsable={false}` in de boom: krijgt het pas later
  // een achtergrond, dan tekent Android het anders vierkant.
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: COLORS.controlBorder,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  note: { ...TYPE.footnote, color: COLORS.muted, textAlign: 'center' },
  footer: { width: '100%', maxWidth: 560, paddingHorizontal: SPACING.lg },
  // De ene prominente knop van dit scherm, de gele.
  button: {
    minHeight: 54,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.brand,
  },
  buttonLabel: { ...TYPE.headline, fontFamily: FONTS.bold, color: COLORS.onBrand },
  pressed: { opacity: 0.75 },
});
