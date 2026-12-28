import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

import { fetchSpel } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { useApp } from '../state/app';

/**
 * Het overzicht van Spelen (`GET /spel`): het weetje, de quiz, je scores en je
 * uitdagingen. Home en het scherm Spelen delen de cache, en wie terugkomt van een
 * spel of de quiz, ziet meteen zijn nieuwe score: bij elke terugkeer naar het
 * scherm halen we het stil opnieuw op. `enabled: false` haalt niets op: een spel zelf heeft
 * het overzicht enkel nodig voor een uitdaging.
 */
export function useSpel(enabled = true) {
  const { locale, viewer } = useApp();
  const resource = useResource('spel', () => fetchSpel(locale), `${locale}:${viewer?.id ?? ''}`, enabled);
  const first = useRef(true);
  const { reload } = resource;
  useFocusEffect(
    useCallback(() => {
      // De eerste keer haalt `useResource` het al op.
      if (first.current) {
        first.current = false;
        return;
      }
      void reload();
    }, [reload]),
  );
  return resource;
}
