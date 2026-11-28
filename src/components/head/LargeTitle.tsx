import { StyleSheet, Text, View } from 'react-native';

import { useLayout } from '../../theme/layout';
import { COLORS, SPACING, TYPE } from '../../theme/tokens';
import { ContentWidth, type ContentKind } from './ContentWidth';
import type { CollapsingHead } from './useCollapsingHead';

/**
 * De grote titel van een scherm, in de inhoud onder de navigatiebalk (Glas, eind
 * november 2026). Hij schuift weg bij het scrollen; zodra hij onder de balk is,
 * neemt de kleine titel in de balk het over.
 *
 * - `size="large"` (34 pt) voor een tabscherm, `title1` (28 pt) voor een
 *   doorklikscherm. Een lange titel loopt over meerdere regels; de balk blijft
 *   even hoog.
 * - `kicker` is een korte regel erboven (de datum op Home), `subtitle` een regel
 *   eronder.
 * - In `children` komt wat bij de kop hoort: een segmented control, een rij
 *   chips, een zoekveld, de dagen van de piano. Dat schoof vroeger mee in het
 *   gele vlak.
 * - `spacer={false}` onder een foto: daar maakt de foto de ruimte voor de balk.
 *
 * Een lege titel (terwijl er nog geladen wordt) tekent niets; de terugknop in de
 * balk staat er dan al wel.
 */
export function LargeTitle({
  head,
  title,
  size = 'large',
  kicker,
  subtitle,
  spacer = true,
  offsetTop = 0,
  trailingRoom = 0,
  width = 'reading',
  children,
}: {
  head: CollapsingHead;
  title: string;
  size?: 'large' | 'title1';
  kicker?: string | null;
  subtitle?: string | null;
  spacer?: boolean;
  /** Wat er in de scrollinhoud boven deze titel staat, zoals een foto. */
  offsetTop?: number;
  /** Plaats rechts die vrij blijft, voor een `DatePin` op de rand van een foto. */
  trailingRoom?: number;
  width?: ContentKind;
  children?: React.ReactNode;
}) {
  const layout = useLayout();
  return (
    <View style={spacer ? { paddingTop: head.barHeight } : null}>
      <ContentWidth kind={width}>
        {title ? (
          <View style={[styles.block, { paddingLeft: layout.gutter, paddingRight: layout.gutter + trailingRoom }]}>
            {kicker ? <Text style={styles.kicker}>{kicker}</Text> : null}
            <Text
              accessibilityRole="header"
              onLayout={(event) => {
                const { y, height } = event.nativeEvent.layout;
                // De onderkant van de titel in de scrollinhoud, min de balk: zo ver
                // scrollen en de titel is onder de balk verdwenen.
                const bottom = offsetTop + (spacer ? head.barHeight : 0) + y + height;
                head.titleEnd.value = bottom - head.barHeight;
              }}
              style={[size === 'large' ? TYPE.largeTitle : TYPE.title1, styles.title]}
            >
              {title}
            </Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
        ) : null}
        {children ? <View style={[styles.children, { paddingHorizontal: layout.gutter }]}>{children}</View> : null}
      </ContentWidth>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { paddingTop: SPACING.xs, paddingBottom: SPACING.sm, gap: 2 },
  kicker: { ...TYPE.footnote, fontFamily: TYPE.headline.fontFamily, color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.4 },
  title: { color: COLORS.ink },
  subtitle: { ...TYPE.subhead, color: COLORS.muted, marginTop: 2 },
  children: { paddingTop: SPACING.sm, paddingBottom: SPACING.xs, gap: SPACING.md },
});
