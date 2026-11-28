import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Of er echt Liquid Glass is: iOS 26 of later, in een build met de iOS 26-SDK.
 *
 * `expo-glass-effect` zit al in elke iOS-build en in Expo Go (expo-router laadt
 * het bij de start), dus de import is veilig. Op Android is `GlassView` een
 * gewone `View`, en op iOS voor 26 tekent hij een leeg vlak; daarom gaat elke
 * weergave via deze vlag en nooit rechtstreeks via `GlassView`.
 *
 * De vlag ligt vast bij de start, net als het thema: het besturingssysteem
 * verandert niet terwijl de app draait.
 */
function detect(): boolean {
  if (Platform.OS !== 'ios') return false;
  try {
    return isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
}

export const LIQUID_GLASS = detect();

/**
 * "Verminder transparantie" (iOS). Dan wordt elk glas een dekkend vlak. Android
 * kent die instelling niet en antwoordt altijd nee.
 */
export function useReduceTransparency(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceTransparencyEnabled().then((value) => {
      if (alive) setReduce(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduce);
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);
  return reduce;
}
