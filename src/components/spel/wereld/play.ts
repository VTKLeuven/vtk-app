import { createContext, useContext } from 'react';

/** Wat de gele knop in de speelbalk doet: het spel verlaten. Het scherm rond het spel beslist. */
export const StopContext = createContext<(() => void) | null>(null);

export function useStop() {
  return useContext(StopContext);
}
