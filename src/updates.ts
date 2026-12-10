import { useEffect } from 'react';
import { AppState } from 'react-native';

/**
 * Een gepubliceerde update sneller op het toestel (december 2026).
 *
 * Uit zichzelf vraagt `expo-updates` enkel bij een koude start of er iets nieuws is,
 * downloadt het dan op de achtergrond en laadt het pas bij de volgende koude start.
 * Een fix kwam zo pas aan na twee keer de app volledig wegvegen en openen, en een
 * themawissel hielp enkel als die download al klaar was. Daarom:
 *
 * - kort na de start en telkens de app terug in beeld komt (hoogstens om de vijf
 *   minuten) vragen we het zelf, en downloaden we wat er is;
 * - wat klaarstaat, laden we in wanneer je de app opent nadat ze minstens
 *   `AWAY_MS` weg was. Dan begon je toch al opnieuw; na even wisselen springt de app
 *   niet onder je vinger terug naar Home;
 * - nooit zolang een scherm dat tegenhoudt (`useHoldUpdates`): inloggen en betalen
 *   (bij Bancontact ga je naar de app van je bank en kom je terug), een pagina van de
 *   admin met een half ingevuld formulier, en de scanner aan de deur.
 *
 * In Expo Go en in een ontwikkelbuild staat `expo-updates` uit (`isEnabled`); daar
 * doet dit niets en haalt Expo Go zelf de update op.
 */

/** Zolang weg geweest, en een klaarstaande update mag bij het terugkomen in. */
const AWAY_MS = 5 * 60_000;
/** Niet vaker vragen dan dit. */
const CHECK_EVERY_MS = 5 * 60_000;
/** Na de start even wachten: eerst het eerste scherm, dan het netwerk voor de update. */
const FIRST_CHECK_MS = 4_000;

type UpdatesModule = typeof import('expo-updates');

let holds = 0;
let ready = false;
let busy = false;
let lastCheck = 0;

async function updatesModule(): Promise<UpdatesModule | null> {
  try {
    // Laat geladen, zoals in `src/restart.ts`: lukt het laden ergens niet, dan
    // verandert er niets en valt de app niet om.
    const Updates = await import('expo-updates');
    return Updates.isEnabled ? Updates : null;
  } catch {
    return null;
  }
}

/** Vraagt of er een update is en downloadt ze; laadt niets in. */
async function checkAndFetch(): Promise<void> {
  if (busy || ready || Date.now() - lastCheck < CHECK_EVERY_MS) return;
  busy = true;
  lastCheck = Date.now();
  try {
    const Updates = await updatesModule();
    if (!Updates) return;
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return;
    const fetched = await Updates.fetchUpdateAsync();
    if (fetched.isNew) ready = true;
  } catch {
    // Geen netwerk of de server hapert: de volgende keer opnieuw.
  } finally {
    busy = false;
  }
}

async function applyIfReady(): Promise<void> {
  if (!ready || holds > 0) return;
  const Updates = await updatesModule();
  if (!Updates) return;
  try {
    await Updates.reloadAsync();
  } catch {
    // Dan bij de volgende koude start, zoals voordien.
  }
}

/** Eén keer, in de wortel van de app (`app/_layout.tsx`). */
export function useAppUpdates(): void {
  useEffect(() => {
    const first = setTimeout(() => void checkAndFetch(), FIRST_CHECK_MS);
    let leftAt: number | null = null;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        leftAt = Date.now();
        return;
      }
      if (state !== 'active') return;
      const away = leftAt === null ? 0 : Date.now() - leftAt;
      leftAt = null;
      if (away >= AWAY_MS) void applyIfReady();
      void checkAndFetch();
    });
    return () => {
      clearTimeout(first);
      subscription.remove();
    };
  }, []);
}

/**
 * Zolang dit scherm open is, laadt de app geen update in: een herstart zou je
 * betaling, je formulier of je wachtrij aan de deur onderbreken.
 */
export function useHoldUpdates(): void {
  useEffect(() => {
    holds += 1;
    return () => {
      holds -= 1;
    };
  }, []);
}
