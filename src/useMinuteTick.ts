import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';

/** Zo vaak telt een scherm dat open staat mee met de klok. */
export const MINUTE_MS = 60_000;

/** Een tik per minuut, en meteen een wanneer de app terug vooraan komt. */
export function useMinuteTick(): number {
  const [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setTick((n) => n + 1);
      const timer = setInterval(() => setTick((n) => n + 1), MINUTE_MS);
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') setTick((n) => n + 1);
      });
      return () => {
        clearInterval(timer);
        sub.remove();
      };
    }, []),
  );
  return tick;
}
