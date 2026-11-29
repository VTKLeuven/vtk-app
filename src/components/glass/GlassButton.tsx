import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS, FONTS, RADIUS } from '../../theme/tokens';
import { t } from '../../i18n';
import { GlassSurface } from './GlassSurface';

/**
 * Een ronde glazen knop van 44 pt voor de navigatiebalk en de kop: terug, de bel,
 * scannen, delen, de snelknop op Home. Vervangt `HeadButton`, `YellowHeadButton`
 * en `ToolbarButton` (Glas, eind november 2026).
 *
 * Met `label` wordt de cirkel een capsule met tekst naast het icoon, zoals het
 * aantal bonnetjes. Indrukken verkleint de knop even; de doorzichtigheid blijft
 * 1, want daaronder valt Liquid Glass weg.
 *
 * Altijd met een `accessibilityLabel`: in een cirkel staat geen tekst.
 */
export function GlassButton({
  accessibilityLabel,
  accessibilityHint,
  onPress,
  onLongPress,
  delayLongPress,
  icon: Icon,
  label,
  children,
  capsule = false,
  link = false,
  badge,
  selected,
  disabled = false,
}: {
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
  onLongPress?: () => void;
  delayLongPress?: number;
  icon?: LucideIcon;
  /** Tekst naast het icoon; maakt van de cirkel een capsule. */
  label?: string;
  /** Een eigen icoon in plaats van `icon`. */
  children?: React.ReactNode;
  /** Een capsule ook zonder `label`, voor eigen inhoud die breder is (de muntjes van de bonnetjes). */
  capsule?: boolean;
  /** Verlaat de app (een andere site): een screenreader noemt het een link en zegt waar het heen gaat. */
  link?: boolean;
  /** Een aantal (of enkel een stip) rechtsboven, buiten het glas. */
  badge?: number | true;
  /** Voor een knop die aan of uit staat, zoals een ster: het icoon wordt gevuld. */
  selected?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={link ? 'link' : 'button'}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint ?? (link ? t('Opent een browser', 'Opens a browser') : undefined)}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={delayLongPress}
      hitSlop={4}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <GlassSurface interactive fallback="raised" style={[styles.surface, (label != null || capsule) && styles.capsule]}>
        <View style={[styles.content, disabled && styles.disabled]}>
          {Icon ? (
            <Icon
              color={COLORS.strong}
              size={20}
              strokeWidth={2.2}
              fill={selected ? COLORS.strong : 'none'}
            />
          ) : (
            children
          )}
          {label != null ? (
            <Text style={styles.label} maxFontSizeMultiplier={1.4}>
              {label}
            </Text>
          ) : null}
        </View>
      </GlassSurface>
      {badge ? (
        <View style={styles.badge} pointerEvents="none">
          {badge === true ? null : (
            <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>
              {badge}
            </Text>
          )}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { transform: [{ scale: 0.94 }] },
  surface: {
    minWidth: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsule: { paddingHorizontal: 13 },
  content: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // Het icoon dimt, niet het glas: een opacity op het glas laat het verdwijnen.
  disabled: { opacity: 0.4 },
  label: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.selected,
    borderWidth: 2,
    borderColor: COLORS.paper,
  },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.onSelected, fontVariant: ['tabular-nums'] },
});
