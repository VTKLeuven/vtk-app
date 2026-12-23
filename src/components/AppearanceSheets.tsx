import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppLocale } from '../api/contract';
import { t } from '../i18n';
import { applyTheme, THEME, THEME_MODES, type ThemeMode } from '../theme/mode';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';
import { Sheet } from './planning/PlanningSheets';
import { ThemeOption } from './ThemeChoice';

const THEMES: { value: ThemeMode; label: string; hint: string }[] = [
  { value: 'light', label: t('Geel', 'Yellow'), hint: t('Een gele kop, zoals vtk.be', 'A yellow header, like vtk.be') },
  { value: 'navy', label: 'Navy', hint: t('Een navy kop met geel als accent', 'A navy header with yellow accents') },
  { value: 'dark', label: t('Donker', 'Dark'), hint: t("Zwart, voor 's avonds", 'Black, for the evening') },
];

/** Het thema waarin de app nu staat. */
export const THEME_LABEL = (THEMES.find((option) => option.value === THEME) ?? THEMES[0]).label;

/**
 * Het thema: geel (standaard), navy of donker, elk met een voorbeeld in het klein.
 * Op een computer of tablet enkel navy (daar standaard) en donker (`THEME_MODES`).
 * Standaard geel, en bewust niet de instelling van het toestel: de app volgt de
 * site. Wisselen herlaadt de app meteen (zie `src/theme/mode.ts`), zonder het eerst
 * te vragen, zoals de taal.
 */
export function ThemeSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} title={t('Thema', 'Theme')} onClose={onClose}>
      <View style={styles.themes} accessibilityRole="radiogroup">
        {THEMES.filter((option) => THEME_MODES.includes(option.value)).map((option) => (
          <ThemeOption
            key={option.value}
            mode={option.value}
            label={option.label}
            hint={option.hint}
            active={option.value === THEME}
            onPress={() => {
              onClose();
              if (option.value !== THEME) void applyTheme(option.value);
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}

/** Elke taal in haar eigen taal: wie de verkeerde koos, moet ze kunnen terugvinden. */
export const LANGUAGE_NAMES: Record<AppLocale, string> = { nl: 'Nederlands', en: 'English' };

export function LanguageSheet({
  visible,
  locale,
  onPick,
  onClose,
}: {
  visible: boolean;
  locale: AppLocale;
  onPick: (next: AppLocale) => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title={t('Taal', 'Language')} onClose={onClose}>
      <Text style={styles.hint}>{t('De app herstart even in de andere taal.', 'The app restarts briefly in the other language.')}</Text>
      <View accessibilityRole="radiogroup">
        {(['nl', 'en'] as const).map((option, index) => {
          const active = option === locale;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => {
                onClose();
                if (!active) onPick(option);
              }}
              style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
            >
              <Text style={[styles.label, active && styles.labelActive]}>{LANGUAGE_NAMES[option]}</Text>
              {active ? <Check color={COLORS.strong} size={18} strokeWidth={2.6} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  themes: { gap: SPACING.md },
  hint: { ...TYPE.small, color: COLORS.muted },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line2 },
  pressed: { opacity: 0.6 },
  label: { flex: 1, fontFamily: FONTS.medium, fontSize: 16, color: COLORS.ink },
  labelActive: { fontFamily: FONTS.bold },
});
