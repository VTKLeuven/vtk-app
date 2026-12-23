import { useCallback, useSyncExternalStore } from 'react';

import { formatDay, formatTime } from '../format';
import { LANG, t } from '../i18n';
import { getPref, setPref } from '../storage';

/**
 * De spelletjes een tijd uitzetten (22 december 2026, intake #57): jij kiest tot wanneer, en
 * tot dan zijn de spelletjes, de quiz, Almadle en je uitdagingen dicht op dit toestel.
 *
 * **Het kan niet terug.** Er is bewust geen functie om het te stoppen of in te korten: wie
 * dit aanzet, vraagt net om het later niet te kunnen omzeilen. Het weetje van de dag blijft.
 */
const PREF = 'spel.uit-tot';

/** Zoveel dagen vooruit kan je kiezen; genoeg voor een blok met de examens erbij. */
export const STOP_MAX_DAYS = 60;
const DAY_MS = 86_400_000;
/** Een `setTimeout` kan niet langer dan 24 dagen wachten, dus kijken we om het uur. */
const CHECK_MS = 60 * 60_000;

const listeners = new Set<() => void>();

/** Tot wanneer de spelletjes dicht zijn (ms), of `null` als je kan spelen. */
export function gamesOffUntil(): number | null {
  const until = Number(getPref(PREF) ?? 0);
  const left = until - Date.now();
  // Verder dan je kan kiezen: dan stond de klok van het toestel ooit fout. Niet eeuwig op slot.
  return left > 0 && left <= (STOP_MAX_DAYS + 1) * DAY_MS ? until : null;
}

/** Zet de spelletjes uit tot `until`. Staan ze al uit, dan verandert er niets. */
export function stopGames(until: number): void {
  if (gamesOffUntil() !== null) return;
  setPref(PREF, String(until));
  for (const listener of listeners) listener();
}

export function useGamesOffUntil(): number | null {
  const subscribe = useCallback((listener: () => void) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      const until = gamesOffUntil();
      if (until !== null) timer = setTimeout(update, Math.min(until - Date.now() + 250, CHECK_MS));
      listener();
    };
    listeners.add(update);
    update();
    return () => {
      clearTimeout(timer);
      listeners.delete(update);
    };
  }, []);
  return useSyncExternalStore(subscribe, gamesOffUntil, gamesOffUntil);
}

/** "vrijdag 26 december om 18:00" */
export function stopMoment(until: number): string {
  const iso = new Date(until).toISOString();
  return `${formatDay(iso, LANG)} ${t('om', 'at')} ${formatTime(iso, LANG)}`;
}
