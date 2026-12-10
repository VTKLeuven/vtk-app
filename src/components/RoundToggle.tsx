import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { COLORS, RADIUS } from '../theme/tokens';

/**
 * Een ronde schakelaar naast de knop met het moment in Treinen (december 2026), zoals
 * op de kaart van Voor jou: het busje en het speldje. Aan is ze gevuld, uit een waas;
 * met `slash` krijgt ze uit een streep erdoor (het busje).
 */
export function RoundToggle({
  active,
  label,
  hint,
  slash = false,
  onPress,
  children,
}: {
  active: boolean;
  label: string;
  hint: string;
  slash?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [styles.round, active && styles.on, pressed && styles.pressed]}
    >
      {children}
      {slash && !active ? <View style={styles.slash} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  round: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
  on: { backgroundColor: COLORS.selected },
  slash: { position: 'absolute', width: 26, height: 2, borderRadius: 1, backgroundColor: COLORS.muted, transform: [{ rotate: '-45deg' }] },
  pressed: { opacity: 0.6 },
});
