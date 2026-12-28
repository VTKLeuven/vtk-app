import { AppState } from 'react-native';

import type { AppStudyOverview, AppStudySession } from '../api/contract';
import { fetchStudyOverview, updateStudySession } from '../api/endpoints';
import { publishResource, useResource, type Resource } from '../api/useResource';
import { isFocusTransitioning, lockReport, syncFocus } from '../focus';
import { readCache } from '../storage';
import { pendingSteps } from './offline';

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

/** De sleutel van `useStudyOverview`. */
function cacheKey(viewerId: string): string {
  return `studeren:${viewerId}`;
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
  if (existing && new Date(overview.now).getTime() <= new Date(existing.now).getTime()) return;
  publishResource(key, overview);
}

/**
 * Het overzicht ophalen. Is er net een levensteken vertrokken en mag het gedeeld worden, dan
 * is dat antwoord genoeg: het is hetzelfde overzicht, en bij het openen vroeg de app het
 * anders twee keer. Een traag antwoord verdringt nooit een nieuwere stand (een pauze).
 */
async function loadStudyOverview(viewerId: string, shared: boolean): Promise<AppStudyOverview> {
  const beat = shared ? inFlight : null;
  const next = await (beat ? beat.catch(() => fetchStudyOverview()) : fetchStudyOverview());
  const known = readCache<AppStudyOverview>(cacheKey(viewerId))?.value;
  return known && new Date(known.now).getTime() > new Date(next.now).getTime() ? known : next;
}

/**
 * Het overzicht van Blokken, voor elk scherm hetzelfde. Zo opent je groep met wat Blokken net
 * ophaalde, en krijgt ze elk levensteken mee. Zonder login is er niets.
 */
export function useStudyOverview(viewerId: string | null | undefined): Resource<AppStudyOverview> {
  const id = viewerId ?? '';
  return useResource('studeren', (shared) => loadStudyOverview(id, shared), id || 'anon', id !== '');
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
