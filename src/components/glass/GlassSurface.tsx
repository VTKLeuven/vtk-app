import { GlassView } from 'expo-glass-effect';
import { createContext, use } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

import { IS_DARK } from '../../theme/mode';
import { COLORS } from '../../theme/tokens';
import { LIQUID_GLASS, useReduceTransparency } from './availability';

/**
 * Staat er al glas achter? Dan tekent een knop in een glazen balk zelf geen glas
 * meer: glas op glas maakt de hiërarchie troebel, en Apple raadt het af.
 */
export const BarGlassContext = createContext(false);

/**
 * Een vlak van de functionele laag: de tabbalk, de navigatiebalk, een ronde knop
 * in de kop. **Nooit voor inhoud** (kaarten, rijen): glas hoort enkel op wat
 * boven de inhoud zweeft.
 *
 * - Met Liquid Glass (iOS 26+): `GlassView`. `glass={false}` laat het glas
 *   wegvloeien zonder de doorzichtigheid aan te raken; Apple raadt een opacity
 *   onder 1 af op glas of op zijn ouders, want dan valt het effect weg.
 * - Met "Verminder transparantie", op Android en op iOS voor 26: een dekkend
 *   vlak met een haarlijn (`glassSolid`), of `raised` voor een ronde knop die
 *   als een witte knop moet lezen. Niet half doorzichtig: zonder vervaging
 *   schijnt de tekst eronder scherp door, en dat leest als een fout.
 */
export function GlassSurface({
  glass = true,
  interactive = false,
  fallback = 'translucent',
  style,
  children,
  ...rest
}: ViewProps & {
  /** Uit: geen glas en geen vulling, zoals de navigatiebalk in rust. */
  glass?: boolean;
  /** Een knop: het glas reageert op aanraken. */
  interactive?: boolean;
  fallback?: 'translucent' | 'raised';
}) {
  const reduce = useReduceTransparency();
  const underGlass = use(BarGlassContext);

  if (underGlass) {
    return (
      <View style={style} {...rest}>
        {children}
      </View>
    );
  }
  if (LIQUID_GLASS && !reduce) {
    // Blijft gemonteerd en wisselt enkel van stijl, zodat iOS de overgang tekent.
    return (
      <GlassView
        glassEffectStyle={{ style: glass ? 'regular' : 'none', animate: true, animationDuration: 0.2 }}
        colorScheme={IS_DARK ? 'dark' : 'light'}
        isInteractive={interactive}
        style={style}
        {...rest}
      >
        {children}
      </GlassView>
    );
  }
  return (
    <View
      style={[
        glass && styles.edge,
        glass && { backgroundColor: fallback === 'raised' ? COLORS.raised : COLORS.glassSolid },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  edge: { borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.glassEdge },
});
