import { Search, X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';

import { COLORS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Het zoekveld: een pil in een navy waas met een vergrootglas ervoor, zoals het
 * zoekveld op iOS (Glas, eind november 2026; daarvoor wit met een rand).
 *
 * Stond eerst enkel in `zoeken.tsx`. Met het albumoverzicht erbij is dit de
 * derde plek waar hetzelfde veld nodig is, en drie kopieën van een invoerveld
 * gaan uit elkaar lopen zodra iemand er een randkleur aan verandert.
 *
 * De wisknop verschijnt pas zodra er iets staat. Op een lijst die live filtert
 * is dat geen versiering: zonder die knop moet je een zoekterm letter per letter
 * terugwissen voor je de volledige lijst terugziet.
 *
 * In de kop (onder de grote titel) geef je `style={{ margin: 0 }}` mee: daar
 * zet de kop de marge al.
 */
export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  autoFocus = false,
  style,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Wat een screenreader voorleest; het veld heeft geen zichtbaar label. */
  label: string;
  autoFocus?: boolean;
  /** Om het veld op de lijn van de inhoud eronder te zetten. */
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.bar, styles.margin, style]}>
      <Search color={COLORS.muted} size={18} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        style={styles.input}
        autoFocus={autoFocus}
        autoCorrect={false}
        accessibilityLabel={label}
        returnKeyType="search"
        maxFontSizeMultiplier={1.6}
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Zoekterm wissen', 'Clear search')}
          onPress={() => onChange('')}
          hitSlop={12}
        >
          <X color={COLORS.muted} size={18} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Een zoekveld dat een zoekscherm opent in plaats van zelf te zoeken, zoals op
 * Meer: het ziet eruit als het veld, maar is een knop.
 */
export function SearchButton({
  label,
  onPress,
  style,
}: {
  label: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.bar, pressed && styles.pressed, style]}
    >
      <Search color={COLORS.muted} size={18} />
      <Text style={styles.placeholder} numberOfLines={1} maxFontSizeMultiplier={1.6}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.wash,
    borderRadius: RADIUS.pill,
  },
  margin: { margin: SPACING.lg, marginBottom: 0 },
  pressed: { opacity: 0.7 },
  input: { ...TYPE.bodyText, color: COLORS.ink, flex: 1, paddingVertical: SPACING.sm },
  placeholder: { ...TYPE.bodyText, color: COLORS.muted, flex: 1 },
});
