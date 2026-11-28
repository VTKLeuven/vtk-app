import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';

import { COLORS, RADIUS } from '../theme/tokens';

/**
 * Een ronde knop in de inhoud: een navy waas met het icoon in navy, of navy met
 * het icoon in wit wanneer hij aan staat (een ster, een vinkje). Geen glas: glas
 * hoort enkel op wat boven de inhoud zweeft (`GlassButton`).
 *
 * Vervangt `YellowRoundButton` en de gele en navy rondjes op kaarten (Glas, eind
 * november 2026). Standaard 44 pt; `size` 32 voor een knop in een dichte rij,
 * met een `hitSlop` die de aanraakzone toch op 44 brengt.
 */
export function IconButton({
  accessibilityLabel,
  accessibilityHint,
  onPress,
  icon: Icon,
  children,
  size = 44,
  selected = false,
  disabled = false,
}: {
  accessibilityLabel: string;
  accessibilityHint?: string;
  onPress: () => void;
  icon?: LucideIcon;
  children?: React.ReactNode;
  size?: 32 | 36 | 44;
  /** Aan: navy met een gevuld wit icoon. */
  selected?: boolean;
  disabled?: boolean;
}) {
  const iconSize = size === 44 ? 20 : 17;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={(44 - size) / 2 + 2}
      style={({ pressed }) => [
        styles.round,
        { width: size, height: size },
        selected && styles.selected,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {Icon ? (
        <Icon
          color={selected ? COLORS.onSelected : COLORS.strong}
          size={iconSize}
          strokeWidth={2.2}
          fill={selected ? COLORS.onSelected : 'none'}
        />
      ) : (
        children
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  round: {
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
  selected: { backgroundColor: COLORS.selected },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
