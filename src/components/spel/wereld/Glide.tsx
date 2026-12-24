import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing } from 'react-native';

/**
 * Iets dat op een bord naar een ander vak schuift in plaats van te verspringen. Enkel beeld:
 * het spel zelf rekent meteen met het nieuwe vak.
 */
export function Glide({ x, y, w, h, ms = 130, children }: { x: number; y: number; w: number; h: number; ms?: number; children: ReactNode }) {
  const [at] = useState(() => new Animated.ValueXY({ x, y }));
  useEffect(() => {
    const move = Animated.timing(at, { toValue: { x, y }, duration: ms, easing: Easing.out(Easing.quad), useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [at, ms, x, y]);
  return <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, transform: at.getTranslateTransform() }}>{children}</Animated.View>;
}
