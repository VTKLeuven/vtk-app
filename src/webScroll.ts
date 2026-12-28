import { useEffect, useRef } from 'react';
import { Platform, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

/** Zolang na de laatste beweging staat een rij stil. */
const STILL_MS = 140;

/**
 * "De rij staat stil", voor de browser. `onMomentumScrollEnd` komt daar nooit, en
 * `onScrollBeginDrag` en `onScrollEndDrag` evenmin (react-native-web 0.21, met een muis, een
 * trackpad of een vinger). Wie enkel daarop kiest, laat op app.vtk.be de rij schuiven en de
 * keuze staan (december 2026: het uurwiel, de tabbladen, de gebouwen).
 *
 * Geef het resultaat aan `onScroll`, naast `onMomentumScrollEnd`; op iOS en Android is het
 * `undefined`. Ook een `scrollTo` van jezelf komt hier uit: zet dus eerst waar je naartoe
 * gaat, zodat `onRest` niets nieuws vindt. Een rij met `snapToInterval` klikt in de browser
 * niet vast: zet ze in `onRest` zelf recht.
 */
export function useWebScrollRest(onRest: (offset: { x: number; y: number }) => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (Platform.OS !== 'web') return undefined;
  return (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { x, y } = event.nativeEvent.contentOffset;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onRest({ x, y }), STILL_MS);
  };
}
