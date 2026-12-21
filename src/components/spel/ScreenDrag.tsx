import { useNavigation } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Slepen over het hele scherm, en niet enkel over het beeld van het spel (21 december 2026,
 * op vraag van de gebruiker, bij Robotdokter). Een spel dat met een veeg speelt, meldt zijn
 * veeg met `useScreenDrag`; `ScreenDragArea` rond het scherm vangt dan elke veeg op die niet
 * op iets anders begint dat zelf aanraking wil (een knop, het beeld van het spel zelf).
 *
 * De veeg is relatief: het spel krijgt `pageX` en `pageY` en rekent zelf met het verschil
 * sinds het begin, dus waar je begint, maakt niet uit.
 */
export type ScreenDrag = {
  /** Mag er nu gesleept worden? */
  active: () => boolean;
  start: (event: GestureResponderEvent) => void;
  move: (event: GestureResponderEvent) => void;
  end?: () => void;
};

const DragContext = createContext<((drag: ScreenDrag | null) => void) | null>(null);

export function ScreenDragArea({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const current = useRef<ScreenDrag | null>(null);
  const register = useCallback((drag: ScreenDrag | null) => {
    current.current = drag;
  }, []);
  const wants = () => current.current?.active() ?? false;
  return (
    <DragContext.Provider value={register}>
      <View
        style={style}
        onStartShouldSetResponder={wants}
        onMoveShouldSetResponder={wants}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => current.current?.start(event)}
        onResponderMove={(event) => current.current?.move(event)}
        onResponderRelease={() => current.current?.end?.()}
        onResponderTerminate={() => current.current?.end?.()}
      >
        {children}
      </View>
    </DragContext.Provider>
  );
}

/**
 * Meldt de veeg van een spel aan het scherm, zolang het spel er staat. De veeg mag bij elke
 * render een nieuw object zijn: het scherm roept altijd de laatste aan. Zolang ze er is,
 * staat de veeg terug van iOS uit, want een veeg naar rechts zou anders het spel sluiten.
 */
export function useScreenDrag(drag: ScreenDrag) {
  const register = useContext(DragContext);
  const latest = useRef(drag);
  useEffect(() => {
    latest.current = drag;
  });
  useEffect(() => {
    if (!register) return;
    register({
      active: () => latest.current.active(),
      start: (event) => latest.current.start(event),
      move: (event) => latest.current.move(event),
      end: () => latest.current.end?.(),
    });
    return () => register(null);
  }, [register]);

  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [navigation]);
}
