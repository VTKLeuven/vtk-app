import { useEffect, useRef } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';

import { COLORS, FONTS } from '../theme/tokens';

const ITEM = 40;
/** Zoveel rijen in beeld: de gekozen in het midden, een erboven en een eronder. */
const VISIBLE = 3;

/**
 * Een draaiwiel om een waarde te kiezen (december 2026), zoals de klok van een
 * telefoon: je veegt en het wiel klikt op de dichtste waarde. Gebouwd met een gewone
 * `ScrollView` die per rij vastklikt, zonder native module, zodat het ook in Expo Go
 * werkt. Voor de schermlezer is het één regelbaar element.
 */
export function Wheel<T extends number>({
  values,
  value,
  onChange,
  format,
  label,
  width = 64,
}: {
  values: readonly T[];
  value: T;
  onChange: (next: T) => void;
  format: (value: T) => string;
  /** Wat het wiel kiest, voor de schermlezer: "Uur". */
  label: string;
  width?: number;
}) {
  const scroller = useRef<ScrollViewInstance>(null);
  /** De waarde waar het wiel zelf op landde; een andere `value` komt van buiten en draait het wiel mee. */
  const settled = useRef(value);
  const index = Math.max(0, values.indexOf(value));

  // In de browser doet `contentOffset` niets en komt er geen einde van de vaart: daar draaien we
  // het wiel zelf naar de gekozen waarde, en beslissen we zodra het even stilstaat.
  const still = useRef<ReturnType<typeof setTimeout>>(undefined);
  const first = useRef(index);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    scroller.current?.scrollTo({ y: first.current * ITEM, animated: false });
    return () => clearTimeout(still.current);
  }, []);

  useEffect(() => {
    if (settled.current === value) return;
    settled.current = value;
    scroller.current?.scrollTo({ y: index * ITEM, animated: true });
  }, [value, index]);

  const settle = (y: number) => {
    const next = values[Math.max(0, Math.min(values.length - 1, Math.round(y / ITEM)))];
    if (next === undefined || next === settled.current) return;
    settled.current = next;
    onChange(next);
  };
  const step = (delta: number) => {
    const next = values[Math.max(0, Math.min(values.length - 1, index + delta))];
    if (next !== undefined && next !== value) onChange(next);
  };

  return (
    <View
      style={[styles.wheel, { width }]}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: format(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => step(event.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      <View style={styles.band} pointerEvents="none" />
      <ScrollView
        ref={scroller}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM}
        decelerationRate="fast"
        contentOffset={{ x: 0, y: index * ITEM }}
        contentContainerStyle={styles.content}
        scrollEventThrottle={32}
        onScroll={
          Platform.OS === 'web'
            ? (event: NativeSyntheticEvent<NativeScrollEvent>) => {
                const { y } = event.nativeEvent.contentOffset;
                clearTimeout(still.current);
                still.current = setTimeout(() => settle(y), 140);
              }
            : undefined
        }
        onMomentumScrollEnd={(event: NativeSyntheticEvent<NativeScrollEvent>) => settle(event.nativeEvent.contentOffset.y)}
        onScrollEndDrag={(event: NativeSyntheticEvent<NativeScrollEvent>) => {
          // Zonder vaart komt er geen momentum meer: dan hier al beslissen.
          if (Math.abs(event.nativeEvent.velocity?.y ?? 0) < 0.05) settle(event.nativeEvent.contentOffset.y);
        }}
      >
        {values.map((entry) => (
          <View key={entry} style={styles.item}>
            <Text style={[styles.text, entry === value && styles.textActive]}>{format(entry)}</Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wheel: { height: ITEM * VISIBLE, overflow: 'hidden' },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: ITEM * Math.floor(VISIBLE / 2),
    height: ITEM,
    borderRadius: 12,
    backgroundColor: COLORS.wash,
  },
  content: { paddingVertical: ITEM * Math.floor(VISIBLE / 2) },
  item: { height: ITEM, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: FONTS.medium, fontSize: 18, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  textActive: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.ink },
});
