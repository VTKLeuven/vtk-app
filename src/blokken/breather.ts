import { useSyncExternalStore } from 'react';

import { t } from '../i18n';
import { allowLocalNotifications, cancelLocalNotifications, scheduleLocalNotification } from '../localNotifications';
import { clearPref, getPref, setPref } from '../storage';

/**
 * Even pauze tussen twee sessies (december 2026): je kiest hoelang, en krijgt een melding
 * als ze voorbij is. Binnen een sessie bestaat pauze al (de knop, en de rondes van een
 * pomodoro); dit is de pauze erna, die anders een uur wordt. Enkel op het toestel: er
 * loopt niets op de server, en je tijd telt gewoon niet.
 */
export const BREAK_MINUTES = [5, 10, 15, 30] as const;

const KEY = 'blok.pauze-tot';
const ID = 'blokpauze';

const listeners = new Set<() => void>();
const read = (): number => {
  const until = Number(getPref(KEY) ?? 0);
  return Number.isFinite(until) ? until : 0;
};
let until = read();

function set(next: number): void {
  until = next;
  if (next > 0) setPref(KEY, String(next));
  else clearPref(KEY);
  listeners.forEach((listener) => listener());
}

/** Wanneer je pauze voorbij is, in milliseconden; 0 zonder pauze. Kan in het verleden liggen. */
export function useBreakUntil(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => until,
  );
}

/** Begint je pauze. `false`: het toestel laat geen meldingen toe, dus er komt geen seintje. */
export async function startBreak(minutes: number, subject: string | null): Promise<boolean> {
  const at = Date.now() + minutes * 60_000;
  set(at);
  try {
    if (!(await allowLocalNotifications())) return false;
    // Ondertussen al herbegonnen of een andere pauze gekozen: dan niet meer.
    if (until !== at) return true;
    await scheduleLocalNotification(
      ID,
      new Date(at),
      {
        title: t('Je pauze is voorbij', 'Your break is over'),
        body: subject ? t(`Verder met ${subject}?`, `Back to ${subject}?`) : t('Klaar voor de volgende sessie?', 'Ready for the next session?'),
      },
      { path: '/studies?tab=blokken' },
    );
    if (until !== at) await cancelLocalNotifications(ID);
    return true;
  } catch {
    return false;
  }
}

export function endBreak(): void {
  if (until === 0) return;
  set(0);
  void cancelLocalNotifications(ID).catch(() => undefined);
}
