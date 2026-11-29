import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ThemeMode } from '../theme/mode';
import { COLORS, FONTS, THEME_PREVIEW } from '../theme/tokens';

/**
 * Eén thema als keuze: een klein voorbeeld van de kop en het papier, de naam en
 * een regel uitleg, en een vinkje als het gekozen is. Bij de eerste start
 * (`LanguageChoice`, enkel geel en navy) en onder Meer (alle drie).
 *
 * `label` en `hint` kiest de aanroeper: bij de eerste start staan ze in beide
 * talen tegelijk, onder Meer in de gekozen taal.
 */
export function ThemeOption({
  mode,
  label,
  hint,
  active,
  onPress,
}: {
  mode: ThemeMode;
  label: string;
  hint: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label}. ${hint}`}
      onPress={onPress}
      style={({ pressed }) => [styles.option, active && styles.optionActive, pressed && styles.pressed]}
    >
      <ThemeSwatch mode={mode} />
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <View style={[styles.radio, active && styles.radioActive]}>
        {active ? <Check color={COLORS.onSelectedAccent} size={16} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

/** Een scherm in het klein: de kop met een pil erop, en een kaart op het papier. */
function ThemeSwatch({ mode }: { mode: ThemeMode }) {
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

const styles = StyleSheet.create({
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
