import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PLAY } from '../../../theme/tokens';

export type KeyTone = { key: string; keyInk: string; keyEdge: string };

const EDGE = 6;

/**
 * Een toets van een spel: een dikke knop met een zijkant, die je echt indrukt. De kleur
 * (het materiaal) komt uit de wereld van het spel; `state` kleurt ze groen of rood.
 */
export function Key({
  label,
  hint,
  tone,
  height,
  onPress,
  onPressIn,
  onPressOut,
  disabled = false,
  state,
  selected,
  round = false,
  role = 'button',
  style,
  children,
}: {
  label: string;
  hint?: string;
  tone: KeyTone;
  height: number;
  onPress?: () => void;
  onPressIn?: () => void;
  onPressOut?: () => void;
  disabled?: boolean;
  state?: 'good' | 'bad';
  selected?: boolean;
  round?: boolean;
  role?: 'button' | 'radio';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const face = state === 'good' ? PLAY.good : state === 'bad' ? PLAY.bad : tone.key;
  const edge = state === 'good' ? PLAY.goodInk : state === 'bad' ? PLAY.badInk : tone.keyEdge;
  const radius = round ? height / 2 : Math.min(20, height / 3.4);
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={[{ height, borderRadius: radius, backgroundColor: edge }, style]}
    >
      {({ pressed }) => (
        <View
          pointerEvents="none"
          style={[styles.face, { backgroundColor: face, borderRadius: radius, marginBottom: pressed ? 2 : EDGE, marginTop: pressed ? EDGE - 2 : 0 }]}
        >
          {children}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  face: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, overflow: 'hidden' },
});
