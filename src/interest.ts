import { Alert } from 'react-native';

import { setEventInterest } from './api/endpoints';
import { messageFor } from './api/useResource';
import { t } from './i18n';

/** Een ster die niet bewaard raakte: zeg het, want anders wacht je op een melding die niet komt. */
function interestFailed(error: unknown): void {
  Alert.alert(t('Je lijst is niet aangepast', 'Your list was not changed'), messageFor(error instanceof Error ? error : null));
}

/** Per evenement wat de server het laatst bevestigde, en de tikken die nog onderweg zijn. */
const pending = new Map<string, { known: boolean; taps: number; queue: Promise<void> }>();

/**
 * Een ster zetten of weghalen: meteen op het scherm, daarna naar de server. Tikken op dezelfde
 * ster vertrekken na elkaar, en enkel de laatste zegt wat er mag blijven staan. Lukt die niet, dan
 * komt enkel deze ster terug zoals de server ze kent, niet wat je intussen elders aanduidde.
 */
export function saveInterest(
  event: { id: string; interested: boolean },
  next: boolean,
  screen: { show: (interested: boolean) => void; reload: () => Promise<void> },
): void {
  const entry = pending.get(event.id) ?? { known: event.interested, taps: 0, queue: Promise.resolve() };
  pending.set(event.id, entry);
  entry.taps += 1;
  const tap = entry.taps;
  screen.show(next);
  entry.queue = entry.queue.then(async () => {
    let failure: { error: unknown } | null = null;
    try {
      await setEventInterest(event.id, next);
      entry.known = next;
    } catch (error) {
      failure = { error };
    }
    if (entry.taps !== tap) return;
    pending.delete(event.id);
    if (failure) {
      screen.show(entry.known);
      interestFailed(failure.error);
    }
    // Is er nog een andere ster onderweg, dan zou het antwoord van nu die weer uitzetten.
    if (pending.size === 0) void screen.reload();
  });
}
