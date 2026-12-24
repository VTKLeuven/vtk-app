import { useFocusEffect } from 'expo-router';
import { useCallback, useSyncExternalStore } from 'react';

/**
 * Zolang je een spelletje speelt, is het scherm van het spel: de zwevende tabbalk gaat weg
 * (`FloatingBar` in `TabBar.tsx` leest dit). Terug gaat met de gele knop in de speelbalk. De
 * zijbalk op een breed scherm blijft staan, want die ligt naast het spel en niet erover.
 */
let holders = 0;
const listeners = new Set<() => void>();

function change(delta: number) {
  holders += delta;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTabBarHidden(): boolean {
  return useSyncExternalStore(subscribe, () => holders > 0, () => false);
}

/** Verbergt de tabbalk zolang dit scherm open staat. */
export function useHideTabBar() {
  useFocusEffect(
    useCallback(() => {
      change(1);
      return () => change(-1);
    }, []),
  );
}
