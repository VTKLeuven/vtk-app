import { AppState } from 'react-native';

import type { AppStudyOverview, AppStudySession } from '../api/contract';
import { updateStudySession } from '../api/endpoints';
import { isFocusTransitioning, lockReport, syncFocus } from '../focus';
import { readCache, writeCache } from '../storage';
import { pendingSteps, withPending } from './offline';

/**
 * Het levensteken van een lopende sessie, ook buiten Blokken (17 december 2026).
 *
 * De server telt een sessie hoogstens drie uur na het laatste levensteken
 * (`STUDY_AWAY_SECONDS` op de site); een pauze sluit daar, een lopende teller wacht er
 * sinds 20 december 2026 op de vraag of je hem vergat (`BlokVergeten`). Tot nu kwam dat teken enkel van `BlokkenView`: elke minuut zolang je daar
 * stond, en bij het terugkomen in de app als dat scherm al geladen was. Na een koude
 * start (de app weggeveegd, of door Android opgeruimd terwijl ze in de achtergrond lag)
 * kwam er geen, tot je een volle minuut op Blokken bleef. Wie zo elk uur even keek,
 * meldde zich dus nooit, en drie uur na het begin stortte de werf in. Een lid op Android
 * verloor zo twee keer zijn gebouw, telkens net na het heropenen.
 *
 * Nu meldt de app zich bij de start en bij elke terugkeer, waar je ook staat, zolang de
 * laatste stand van Blokken op het toestel een sessie heeft. De app openen schuift de
 * grens dus op, zoals de melding vooraf ook belooft (`src/blokken/alarms.ts`). Na de grens
 * doet een levensteken niets meer: dan beslist enkel het antwoord op de vraag.
 */

/** Wanneer het laatste levensteken vertrok, in milliseconden. */
let lastBeat = 0;
/** Zo kort na het vorige sturen we er geen tweede. */
const MIN_GAP_MS = 20_000;

/** Een levensteken vertrekt nu; `BlokkenView` zegt dat ook voor de zijne. */
export function markBeat(): void {
  lastBeat = Date.now();
}

/** Hoelang het vorige levensteken geleden vertrok. */
export function sinceBeat(): number {
  return Date.now() - lastBeat;
}

let inFlight: Promise<AppStudyOverview> | null = null;

/**
 * Eén levensteken. Vragen er twee tegelijk (de start van de app en `BlokkenView`), dan
 * krijgen ze hetzelfde antwoord: twee tegelijk met een weggevallen slot zouden de sessie
 * op de server twee keer knippen.
 */
export function sendBeat(session: AppStudySession): Promise<AppStudyOverview> {
  if (!inFlight) {
    markBeat();
    inFlight = updateStudySession({ action: 'heartbeat', ...lockReport(session) }).finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}

/** De sleutel van `useResource('studeren', ..., viewer.id)` in `BlokkenView`. */
function cacheKey(viewerId: string): string {
  return `studeren:${viewerId}`;
}

/** Loopt er een sessie, voor zover dit toestel het laatst hoorde? Enkel om iets te zeggen, niet om te beslissen. */
export function sessionSeen(viewerId: string): boolean {
  const cached = viewerId ? readCache<AppStudyOverview>(cacheKey(viewerId))?.value : null;
  // Een stop zonder netwerk staat nog in de wachtrij; de cache weet daar niets van.
  return Boolean(cached && withPending(cached, viewerId).session);
}

/**
 * Houdt de cache van Blokken gelijk met elke nieuwe serverstand (`BlokkenView`, `gamePause`).
 * Zonder dit las `beatIfRunning` bij terugkeer uit een andere app nog `paused: false` na een
 * pauze, zag dat het slot open was, en meldde de sessie ten onrechte als ontgrendeld.
 */
export function cacheStudyOverview(viewerId: string, overview: AppStudyOverview): void {
  if (!viewerId) return;
  const key = cacheKey(viewerId);
  const existing = readCache<AppStudyOverview>(key)?.value;
  if (existing && new Date(overview.now).getTime() < new Date(existing.now).getTime()) return;
  writeCache(key, overview);
}

/**
 * Stuurt een levensteken als de laatst bewaarde stand een sessie heeft. Staat er nog een
 * stap in de wachtrij, dan niet: die gaat eerst (`BlokkenView` doet dat), anders schuift het
 * moment van een pauze zonder netwerk op naar later en telt er tijd bij.
 */
export async function beatIfRunning(viewerId: string): Promise<void> {
  if (sinceBeat() < MIN_GAP_MS || isFocusTransitioning()) return;
  const cached = readCache<AppStudyOverview>(cacheKey(viewerId))?.value;
  const session = cached?.session;
  if (!session || pendingSteps(viewerId).length > 0) return;
  try {
    const next = await sendBeat(session);
    cacheStudyOverview(viewerId, next);
    syncFocus(next);
  } catch {
    // Geen netwerk: dan volgt het volgende teken bij de volgende keer openen.
  }
}

/** Bij de start en bij elke terugkeer in de app. Geeft de opruimfunctie terug. */
export function keepSessionAlive(viewerId: string): () => void {
  void beatIfRunning(viewerId);
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') void beatIfRunning(viewerId);
  });
  return () => subscription.remove();
}
