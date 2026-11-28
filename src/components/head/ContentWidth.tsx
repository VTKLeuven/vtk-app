import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useLayout } from '../../theme/layout';

export type ContentKind = 'reading' | 'dashboard' | 'full';

/**
 * Centreert inhoud op een breed scherm (Glas, eind november 2026).
 *
 * - `reading`: een kolom tekst of een formulier, op een tablet hoogstens 680 tot
 *   720 breed. Zo lopen regels niet over de hele breedte van een iPad.
 * - `dashboard`: een overzicht met kolommen (Home, Tickets, Meer), tot 1120.
 * - `full`: de volle breedte (een agenda, een plattegrond).
 *
 * Op een telefoon doet dit niets.
 */
export function ContentWidth({
  kind = 'reading',
  style,
  children,
}: {
  kind?: ContentKind;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const layout = useLayout();
  const maxWidth =
    kind === 'full' || !layout.regular ? undefined : kind === 'dashboard' ? layout.dashboardWidth : layout.readingWidth;
  return <View style={[styles.column, maxWidth ? { maxWidth } : null, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  column: { width: '100%', alignSelf: 'center' },
});
