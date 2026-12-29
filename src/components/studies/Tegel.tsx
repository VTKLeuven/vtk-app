import { Children, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { COLORS, FONTS, SPACING } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';

/** Even hoog in elke tegel, zodat ze gelijk staan. */
export const PICTURE = 116;

/** Twee tegels naast elkaar; een laatste alleen vult haar rij. */
export function TileGrid({ children }: { children: ReactNode }) {
  const tiles = Children.toArray(children);
  return (
    <View style={styles.grid}>
      {tiles.map((_, index) =>
        index % 2 === 0 ? (
          <View key={index} style={styles.row}>
            {tiles.slice(index, index + 2)}
          </View>
        ) : null,
      )}
    </View>
  );
}

/**
 * Een tegel met een tekening van hoe het er nu uitziet en enkel een naam eronder, op het scherm van een
 * groep en op Mijn Leuven (29 december 2026). Zet er geen regel tekst bij: dat wilde de gebruiker niet.
 */
export function Tile({
  title,
  label = title,
  fill = COLORS.paper2,
  onPress,
  children,
}: {
  title: string;
  label?: string;
  fill?: string;
  onPress: () => void;
  children: (width: number) => ReactNode;
}) {
  const [width, setWidth] = useState(0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View
        style={[styles.picture, { backgroundColor: fill }]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {width > 0 ? children(width) : null}
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { gap: SPACING.md },
  row: { flexDirection: 'row', gap: SPACING.md },
  tile: { flex: 1, minWidth: 0, padding: 10, paddingBottom: 12, gap: 10, borderRadius: 20, backgroundColor: COLORS.raised, ...CARD_SHADOW },
  picture: { height: PICTURE, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, paddingHorizontal: 4 },
  pressed: { opacity: 0.6 },
});
