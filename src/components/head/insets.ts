import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { use } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SPACING } from '../../theme/tokens';

/**
 * De ruimte onderaan een scrollend scherm, zodat de laatste rij boven de
 * zwevende tabbalk uitkomt en niet eronder blijft steken (Glas, eind november
 * 2026). Vervangt de vaste `paddingBottom: SPACING.xxl` van elk scherm.
 *
 * In een tab is dat de hoogte die de tabbalk zelf meldt; daarbuiten (een modal,
 * de scanner) is er geen tabbalk en telt enkel de onderrand van het toestel.
 * `useBottomTabBarHeight` zou daar een fout gooien; de context geeft er gewoon
 * niets.
 *
 * Niet voor een sheet in een RN-`Modal`: die zit niet boven de tabbalk en houdt
 * `insets.bottom`.
 */
export function useBottomInset(gap: number = SPACING.lg): number {
  const tabBar = use(BottomTabBarHeightContext);
  const { bottom } = useSafeAreaInsets();
  return (tabBar ?? bottom) + gap;
}
