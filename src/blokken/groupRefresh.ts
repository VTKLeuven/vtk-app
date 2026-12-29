import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import type { AppStudyOverview } from '../api/contract';
import type { Resource } from '../api/useResource';

/** Zo oud mag het overzicht worden terwijl een scherm van de groep openstaat. */
const REFRESH_MS = 45_000;
/** Loopt je teller, dan brengt elk levensteken van Blokken het al mee; dit is enkel het vangnet. */
const REFRESH_RUNNING_MS = 75_000;
/** Hoe vaak we nakijken of het zo oud is; dat vraagt niets aan de server. */
const CHECK_MS = 5_000;

/** Houdt het overzicht vers zolang een scherm van je groep vooraan staat: de groep zelf en haar eiland. */
export function useGroupRefresh(resource: Resource<AppStudyOverview>): void {
  const { reload, revalidate, fetchedAt } = resource;
  const running = Boolean(resource.data?.session);
  const age = useRef({ fetchedAt: 0, running: false });
  useEffect(() => {
    age.current = { fetchedAt: fetchedAt ?? 0, running };
  }, [fetchedAt, running]);
  const opened = useRef(false);
  const triedAt = useRef(0);
  useFocusEffect(
    useCallback(() => {
      // De eerste keer haalt `useResource` het zelf op.
      if (opened.current) void reload();
      opened.current = true;
      // Ook de vorige poging telt: lukt het ophalen niet, dan mag de tijdklok niet bij elke tik
      // opnieuw aankloppen bij een server die het al moeilijk heeft.
      const refreshAfter = (ms: number) => {
        if (Date.now() - Math.max(age.current.fetchedAt, triedAt.current) < ms) return;
        triedAt.current = Date.now();
        void revalidate();
      };
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') refreshAfter(age.current.running ? REFRESH_RUNNING_MS : REFRESH_MS);
      }, CHECK_MS);
      // Terug in de app: meteen de stand van nu, niet pas bij de volgende tik.
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') refreshAfter(5_000);
      });
      return () => {
        clearInterval(timer);
        subscription.remove();
      };
    }, [reload, revalidate]),
  );
}
