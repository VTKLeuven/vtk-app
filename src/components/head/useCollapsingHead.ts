import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { useAnimatedScrollHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useBottomInset } from './insets';

/** De rij van de navigatiebalk: een knop van 44 pt met wat lucht. */
export const BAR_ROW = 52;

export type CollapsingHead = {
  /** Hoe ver er gescrold is, bijgehouden op de UI-thread. */
  scrollY: SharedValue<number>;
  /** Vanaf hier is de grote titel onder de balk verdwenen; gezet door `LargeTitle`. */
  titleEnd: SharedValue<number>;
  /** Vanaf hier wordt de balk glas: meteen, of pas voorbij een foto. */
  glassFrom: SharedValue<number>;
  /** De gemeten hoogte van de balk, statusbalk inbegrepen. */
  barHeight: number;
  onBarLayout: (event: LayoutChangeEvent) => void;
  /** De ruimte onderaan, boven de zwevende tabbalk. */
  bottomInset: number;
  scrollHandler: ReturnType<typeof useAnimatedScrollHandler>;
};

/**
 * De kop van Glas: een vaste balk bovenaan (terug, kleine titel, acties) en een
 * grote titel in de inhoud die eronder wegschuift (eind november 2026).
 *
 * Eén hook voor elk scherm dat scrolt, of het nu een ScrollView (`GlassScroll`),
 * een FlatList of een SectionList is: geef `scrollHandler` aan `onScroll` van de
 * Animated-variant, zet `NavBar` boven de lijst en `LargeTitle` erin.
 */
export function useCollapsingHead(options?: {
  /** Voor een scherm dat zelf iets met de scrollpositie doet (Shiften volgt de dag). */
  onScroll?: (y: number) => void;
}): CollapsingHead {
  const insets = useSafeAreaInsets();
  const bottomInset = useBottomInset();
  const [barHeight, setBarHeight] = useState(insets.top + BAR_ROW);
  const scrollY = useSharedValue(0);
  const titleEnd = useSharedValue(80);
  const glassFrom = useSharedValue(2);
  // Geef een vaste functie mee (`useCallback`): de handler wordt opnieuw gebouwd
  // zodra ze verandert. Een lijst met afhankelijkheden telt op native niet.
  const onScroll = options?.onScroll;
  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
      if (onScroll) scheduleOnRN(onScroll, event.contentOffset.y);
    },
  });
  return {
    scrollY,
    titleEnd,
    glassFrom,
    barHeight,
    onBarLayout: (event) => {
      const height = Math.round(event.nativeEvent.layout.height);
      if (height > 0 && height !== barHeight) setBarHeight(height);
    },
    bottomInset,
    scrollHandler,
  };
}
