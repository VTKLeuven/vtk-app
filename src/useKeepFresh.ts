import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { afterChanges, changedSince, lostSince } from './api/client';
import { todayKey } from './monthGrid';
import { useApp } from './state/app';

/** Zolang is wat er staat vers genoeg om bij het terugkomen niet opnieuw te vragen. */
const FRESH_MS = 60_000;

/**
 * Een scherm dat blijft staan (elke tab, en wat eronder ligt), stil verversen wanneer je
 * erop terugkomt of de app weer opent. Tot december 2026 deden de meeste schermen dat niet:
 * wie de app 's morgens opende, zag op Home nog gisteren, en een geannuleerd broodje bleef
 * er staan.
 *
 * Meteen opnieuw als het intussen een andere dag is, als er ergens in de app iets gewijzigd
 * werd (`changedSince`) of als er iemand anders ingelogd is; anders hoogstens één keer per
 * minuut, zodat wisselen tussen tabs geen aanvragen kost. Bleef er intussen een aanvraag
 * zonder antwoord (geen netwerk), dan telt die minuut niet. Is een wijziging nog onderweg, dan
 * kijkt het nog eens zodra ze er is. Vlak na het laden niet: dan haalde
 * `useResource` zelf al op.
 */
export function useKeepFresh(...reloads: (() => Promise<void>)[]): void {
  const viewerId = useApp().viewer?.id ?? null;
  const latest = useRef(reloads);
  useEffect(() => {
    latest.current = reloads;
  });
  const last = useRef<{ at: number; day: string; viewerId: string | null } | null>(null);
  // Geteld vanaf het laden, niet vanaf de eerste keer in beeld: opent een melding meteen Broodjes,
  // dan ligt Home er al onder, en wat je daar intussen bestelde moet er bij het teruggaan staan.
  useEffect(() => {
    last.current ??= { at: Date.now(), day: todayKey(), viewerId };
  }, [viewerId]);

  useFocusEffect(
    useCallback(() => {
      const check = () => {
        const previous = last.current;
        const now = { at: Date.now(), day: todayKey(), viewerId };
        if (
          previous &&
          previous.viewerId === viewerId &&
          previous.day === now.day &&
          now.at - previous.at < FRESH_MS &&
          !changedSince(previous.at) &&
          !lostSince(previous.at)
        ) {
          return;
        }
        last.current = now;
        if (previous) for (const reload of latest.current) void reload();
      };
      let forget = () => {};
      const arrive = () => {
        check();
        forget();
        forget = afterChanges(check);
      };
      arrive();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') arrive();
      });
      return () => {
        subscription.remove();
        forget();
      };
    }, [viewerId]),
  );
}
