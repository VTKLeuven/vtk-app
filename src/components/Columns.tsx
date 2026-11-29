import { Children, isValidElement } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useLayout } from '../theme/layout';
import { SPACING } from '../theme/tokens';

/**
 * Delen van een scherm naast elkaar op een tablet (Glas, eind november 2026): één
 * kolom op een telefoon, twee vanaf 600 pt, drie vanaf 840 (`useLayout().columns`).
 *
 * De delen gaan om beurten naar een kolom (1, 2, 3, 1, 2, ...), zodat delen van
 * verschillende hoogte niet op een rij wachten en er geen gaten vallen. Dat leest
 * van boven naar beneden, en per kolom in de volgorde van de code; zet dus het
 * belangrijkste eerst.
 *
 * `max` beperkt het aantal kolommen, voor inhoud die smal slecht leest.
 */
export function Columns({
  children,
  gap = SPACING.xl,
  max = 3,
  style,
}: {
  children: React.ReactNode;
  gap?: number;
  max?: 1 | 2 | 3;
  style?: StyleProp<ViewStyle>;
}) {
  const layout = useLayout();
  const items = Children.toArray(children).filter(isValidElement);
  const count = Math.max(1, Math.min(layout.columns, max, items.length));

  if (count === 1) return <View style={[{ gap }, style]}>{items}</View>;

  const columns: React.ReactElement[][] = Array.from({ length: count }, () => []);
  items.forEach((item, index) => columns[index % count].push(item));
  return (
    <View style={[styles.row, { gap }, style]}>
      {columns.map((column, index) => (
        <View key={index} style={[styles.column, { gap }]}>
          {column}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0 },
});
