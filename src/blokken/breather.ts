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
/** Ook in `src/push.ts`, voor het geluid. Geen `blok-` ervoor: `alarms.ts` ruimt alles met dat begin op. */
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

/** Plannen en annuleren na elkaar: anders haalde een trage eerste keuze de melding van de tweede weg. */
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

/** Begint je pauze. `false`: het toestel laat geen meldingen toe, dus er komt geen seintje. */
export async function startBreak(minutes: number, subject: string | null): Promise<boolean> {
  const at = Date.now() + minutes * 60_000;
  set(at);
  try {
    if (!(await allowLocalNotifications())) return false;
    await inTurn(async () => {
      // Ondertussen al herbegonnen of een andere pauze gekozen: dan niet meer.
      if (until !== at) return;
      await scheduleLocalNotification(
        ID,
        new Date(at),
        {
          title: t('Je pauze is voorbij', 'Your break is over'),
          body: subject ? t(`Verder met ${subject}?`, `Back to ${subject}?`) : t('Klaar voor de volgende sessie?', 'Ready for the next session?'),
          sound: 'default',
        },
        // Het volgnummer maakt van elke melding een nieuwe opdracht, ook als Studies al open staat.
        { path: `/studies?tab=blokken&n=${at}` },
      );
    });
    return true;
  } catch {
    return false;
  }
}

export function endBreak(): void {
  if (until === 0) return;
  set(0);
  void inTurn(() => cancelLocalNotifications(ID)).catch(() => undefined);
}
