import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { THEME, type ThemeMode } from '../theme/mode';
import { FONTS, THEME_COLORS, THEME_PREVIEW } from '../theme/tokens';

/**
 * Eén thema als keuze: een klein voorbeeld van de kop en het papier, de naam en
 * een regel uitleg, en een vinkje als het gekozen is. Bij de eerste start
 * (`LanguageChoice`) en onder Meer.
 *
 * `label` en `hint` kiest de aanroeper: bij de eerste start staan ze in beide
 * talen tegelijk, onder Meer in de gekozen taal. `shown` is het thema waarin de
 * keuze zelf getekend wordt: bij de eerste start wat je net aantikte, onder Meer
 * het thema van de app.
 */
export function ThemeOption({
  mode,
  label,
  hint,
  active,
  shown = THEME,
  onPress,
}: {
  mode: ThemeMode;
  label: string;
  hint: string;
  active: boolean;
  shown?: ThemeMode;
  onPress: () => void;
}) {
  const styles = STYLES[shown];
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label}. ${hint}`}
      onPress={onPress}
      style={({ pressed }) => [styles.option, active && styles.optionActive, pressed && styles.pressed]}
    >
      <ThemeSwatch mode={mode} styles={styles} />
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <View style={[styles.radio, active && styles.radioActive]}>
        {active ? <Check color={THEME_COLORS[shown].colors.onSelectedAccent} size={16} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

/** Een scherm in het klein: de kop met een pil erop, en een kaart op het papier. */
function ThemeSwatch({ mode, styles }: { mode: ThemeMode; styles: ThemeStyles }) {
  const colors = THEME_PREVIEW[mode];
  return (
    <View style={[styles.swatch, { backgroundColor: colors.paper }]} accessible={false}>
      <View style={[styles.swatchHead, { backgroundColor: colors.head }]}>
        <View style={[styles.swatchPill, { backgroundColor: colors.pill }]} />
      </View>
      <View style={[styles.swatchCard, { backgroundColor: colors.card }]} />
    </View>
  );
}

const makeStyles = (COLORS: (typeof THEME_COLORS)[ThemeMode]['colors']) =>
  StyleSheet.create({
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      minHeight: 72,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 20,
      borderWidth: 2,
      borderColor: COLORS.line,
      backgroundColor: COLORS.surface,
    },
    optionActive: { borderColor: COLORS.strong },
    pressed: { opacity: 0.75 },
    text: { flex: 1, gap: 2 },
    label: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink },
    hint: { fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18, color: COLORS.muted },
    swatch: {
      width: 40,
      height: 52,
      borderRadius: 10,
      overflow: 'hidden',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: COLORS.line2,
    },
    swatchHead: {
      height: 22,
      borderBottomLeftRadius: 8,
      borderBottomRightRadius: 8,
      justifyContent: 'flex-end',
      paddingLeft: 6,
      paddingBottom: 5,
    },
    swatchPill: { width: 14, height: 5, borderRadius: 3 },
    swatchCard: { marginTop: 6, marginHorizontal: 6, height: 14, borderRadius: 4 },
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
  });

type ThemeStyles = ReturnType<typeof makeStyles>;

const STYLES: Record<ThemeMode, ThemeStyles> = {
  light: makeStyles(THEME_COLORS.light.colors),
  navy: makeStyles(THEME_COLORS.navy.colors),
  dark: makeStyles(THEME_COLORS.dark.colors),
};
