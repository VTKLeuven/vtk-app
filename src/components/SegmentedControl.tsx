import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING } from '../theme/tokens';

export type Segment<T extends string> = {
  value: T;
  label: string;
  /** Een aantal dat aandacht vraagt, in een bolletje (de tickets die nog komen). */
  badge?: number;
  /** Een gedempt aantal, enkel informatie (de foto's in een deel van een album). */
  count?: number;
  accessibilityHint?: string;
  /** Wat een screenreader voorleest, als het label alleen te kort is ("2025-26" wordt "Werkingsjaar 2025-2026"). */
  accessibilityLabel?: string;
};

const PAD = 3;

/**
 * Een keuze tussen twee tot vier vaste weergaven: de tabbladen van Kalender,
 * Studies en Tickets, Lijst of Agenda, Week, Per vak, Semester of Blok. Een
 * waasspoor met een witte duim die meeschuift, zoals de segmented control van
 * iOS (Glas, eind november 2026). Vervangt de pillen in de gele kop,
 * `YellowSegmented` en `ModeBar`.
 *
 * Voor een reeks die uit de gegevens komt of langer kan worden (de Alma's, de
 * jaren van een album) is er `ChipRow`.
 */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  accessibilityLabel,
  size = 'regular',
  style,
}: {
  segments: readonly Segment<T>[];
  value: T;
  onChange: (next: T) => void;
  accessibilityLabel: string;
  size?: 'regular' | 'small';
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, segments.findIndex((segment) => segment.value === value));
  const segmentWidth = width > 0 ? (width - 2 * PAD) / segments.length : 0;
  const offset = useSharedValue(0);
  // De breedte waarbij de duim het laatst geplaatst werd: de eerste keer (een
  // tabblad dat opnieuw opent) en na draaien staat hij meteen goed, en enkel een
  // andere keuze schuift.
  const placedWidth = useRef(0);

  useEffect(() => {
    const target = index * segmentWidth;
    const resized = placedWidth.current !== segmentWidth;
    placedWidth.current = segmentWidth;
    offset.value = reduceMotion || segmentWidth === 0 || resized ? target : withTiming(target, { duration: 220 });
  }, [index, segmentWidth, reduceMotion, offset]);

  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));
  const small = size === 'small';

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.track, small && styles.trackSmall, style]}
    >
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.thumb, small && styles.thumbSmall, { width: segmentWidth }, thumb]}
        />
      ) : null}
      {segments.map((segment) => {
        const active = segment.value === value;
        const spoken = [
          segment.accessibilityLabel ?? segment.label,
          segment.badge ? String(segment.badge) : null,
          segment.count !== undefined ? String(segment.count) : null,
        ]
          .filter(Boolean)
          .join(', ');
        return (
          <Pressable
            key={segment.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={spoken}
            accessibilityHint={segment.accessibilityHint}
            onPress={() => onChange(segment.value)}
            style={[styles.segment, small && styles.segmentSmall]}
          >
            <Text
              numberOfLines={1}
              maxFontSizeMultiplier={1.4}
              style={[styles.label, small && styles.labelSmall, active && styles.labelActive]}
            >
              {segment.label}
            </Text>
            {segment.count !== undefined ? (
              <Text maxFontSizeMultiplier={1.4} style={styles.count}>
                {segment.count}
              </Text>
            ) : null}
            {segment.badge ? (
              <View style={styles.badge}>
                <Text maxFontSizeMultiplier={1.2} style={styles.badgeText}>
                  {segment.badge}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Een rij keuzes die opzij scrolt, tot tegen de rand van het scherm: de Alma's,
 * de jaren van een album of van het praesidium, de liederboeken, de verkoopdagen
 * van de broodjes. Gekozen is navy met wit (in het donker wit met zwart); de rest
 * staat op een navy waas. Geen geel (Glas, eind november 2026).
 *
 * `inset` is de marge van het scherm: de eerste chip lijnt uit met de titel, de
 * laatste loopt zichtbaar door. Standaard die van de kop (`layout.gutter`);
 * in de inhoud geef je `layout.inset`.
 */
export function ChipRow<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  inset,
  style,
}: {
  options: readonly Segment<T>[];
  value: T;
  onChange: (next: T) => void;
  accessibilityLabel: string;
  inset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const layout = useLayout();
  const edge = inset ?? layout.gutter;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.chipScroll, { marginHorizontal: -edge }, style]}
      contentContainerStyle={[styles.chipRow, { paddingHorizontal: edge }]}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={[option.accessibilityLabel ?? option.label, option.count === undefined ? null : String(option.count)].filter(Boolean).join(', ')}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
          >
            <Text maxFontSizeMultiplier={1.4} style={[styles.chipLabel, active && styles.chipLabelActive]}>
              {option.label}
            </Text>
            {option.count !== undefined ? (
              <Text maxFontSizeMultiplier={1.4} style={[styles.chipCount, active && styles.chipLabelActive]}>
                {option.count}
              </Text>
            ) : null}
            {option.badge ? (
              <View style={[styles.badge, active && styles.badgeOnActive]}>
                <Text maxFontSizeMultiplier={1.2} style={[styles.badgeText, active && styles.badgeTextOnActive]}>
                  {option.badge}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: PAD,
    borderRadius: 12,
    backgroundColor: COLORS.wash,
  },
  trackSmall: { borderRadius: 10 },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    left: PAD,
    borderRadius: 9,
    backgroundColor: COLORS.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.glassEdge,
  },
  thumbSmall: { borderRadius: 7 },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: SPACING.sm,
  },
  segmentSmall: { minHeight: 30 },
  label: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.strong },
  labelSmall: { fontSize: 13 },
  labelActive: { fontFamily: FONTS.semibold },
  count: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.selected,
  },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.onSelected, fontVariant: ['tabular-nums'] },
  badgeOnActive: { backgroundColor: COLORS.onSelected },
  badgeTextOnActive: { color: COLORS.selected },

  chipScroll: { flexGrow: 0 },
  chipRow: { gap: SPACING.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  chipActive: { backgroundColor: COLORS.selected },
  chipLabel: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.strong },
  chipLabelActive: { fontFamily: FONTS.semibold, color: COLORS.onSelected },
  chipCount: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.7 },
});
