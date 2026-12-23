import { clearBlokReminders } from '../blokReminders';
import { clearLessonReminders } from '../lessonReminders';
import { endBreak } from '../blokken/breather';
import { forgetLastStudy } from '../blokken/last';
import { setNextStudy } from '../blokken/next';
import { apiFetch, ApiError, baseUrl } from '../api/client';
import { endDemoSession, isDemoSession } from '../demo/demo';
import { resetFocus } from '../focus';
import { clearGrades } from '../grades';
import { IS_EN } from '../i18n';
import { clearExamNotes } from '../planning/examNotes';
import { clearManifests } from '../scanner/storage';
import { clearDocumentFiles } from '../documentFiles';
import { clearRecentDocuments } from '../recentDocuments';
import { clearSearches } from '../recentSearches';
import { clearCache, clearPref, getPref, setPref } from '../storage';
import type { AppViewer } from '../api/contract';

/**
 * Inloggen, en de twee poorten die daarna nog komen.
 *
 * De app houdt geen token bij. De weblogin in de WebView zet het better-auth
 * sessiecookie in de cookie-opslag van het toestel, en `fetch` deelt die opslag;
 * "ben ik ingelogd" is dus altijd een vraag aan de server en nooit een vlag die
 * uit de pas kan lopen. De sessie leeft dertig dagen.
 *
 * Na het inloggen kunnen er nog twee schermen tussen zitten, en dat is het stuk
 * dat de scanner niet had: `proxy.ts` op de website stuurt een lid zonder
 * afgewerkt profiel naar `/onboarding` en een lid dat zijn studie nog niet
 * bevestigde naar `/studie-bevestigen`. Die gate staat op pagina's en niet op
 * `/api`, dus de app ziet er niets van tenzij ze er zelf naar kijkt. Doen we dat
 * niet, dan zit een nieuw lid in een app die overal leeg blijft zonder te zeggen
 * waarom.
 */

/** Waar de WebView na het inloggen op uitkomt. Kort, en van ons. */
const LOGIN_LANDING = '/account';

export function loginUrl(options: { passwordFirst?: boolean; next?: string } = {}): string {
  const prefix = IS_EN ? '/en' : '';
  // Op het web (app.vtk.be) is `next` een volledig adres terug naar de app; de site
  // laat dat toe voor elk https-adres op *.vtk.be (`isSafeRedirectUrl`).
  const query = new URLSearchParams({ next: options.next ?? LOGIN_LANDING });
  if (options.passwordFirst) query.set('wachtwoord', '1');
  return `${baseUrl()}${prefix}/inloggen?${query.toString()}`;
}

/**
 * De URL waaraan we zien dat de login klaar is.
 *
 * De weblogin stuurt na afloop door naar `next`, maar de gate in `proxy.ts` kan
 * daar nog voor gaan staan. Zowel de landing als de twee gate-pagina's tellen
 * dus als "de login zelf is gelukt"; wat er daarna nog moet gebeuren, leest de
 * app uit `bootstrap`.
 */
export function isLoginDoneUrl(url: string): boolean {
  const path = pathOf(url);
  return /^\/(?:nl\/|en\/)?(?:account|onboarding|studie-bevestigen)(?:\/|\?|$)/.test(path);
}

/** Waar de WebView heen moet wanneer er nog een poort openstaat. */
export function gateUrl(gate: 'onboarding' | 'studie-bevestigen'): string {
  const prefix = IS_EN ? '/en' : '';
  return `${baseUrl()}${prefix}/${gate}`;
}

/** Die poort is dicht zodra de website je ergens anders naartoe laat gaan. */
export function isGateDoneUrl(url: string, gate: 'onboarding' | 'studie-bevestigen'): boolean {
  const path = pathOf(url);
  return !new RegExp(`^/(?:nl/|en/)?${gate}(?:/|\\?|$)`).test(path);
}

function pathOf(url: string): string {
  const withoutBase = url.startsWith(baseUrl()) ? url.slice(baseUrl().length) : url;
  return withoutBase.startsWith('/') ? withoutBase : `/${withoutBase}`;
}

const OWNER_KEY = 'own-data-user';

/**
 * Wat je zelf op dit toestel zette en over jou gaat: je punten, je zoektermen, de documenten
 * die je opende en de meldingen over je examens. Weg bij het uitloggen en na het verwijderen van je account.
 */
export async function forgetOwnData(): Promise<void> {
  clearPref(OWNER_KEY);
  clearSearches();
  clearRecentDocuments();
  clearDocumentFiles();
  clearGrades();
  forgetLastStudy();
  setNextStudy(null);
  clearExamNotes();
  endBreak();
  await clearBlokReminders();
  await clearLessonReminders();
}

/**
 * Wie er nu ingelogd is, telkens de app dat opnieuw vroeg. Verliep de sessie vanzelf, dan
 * gaan enkel de meldingen weg: je punten blijven staan tot je weer inlogt. Logt er iemand
 * anders in, dan is alles van de vorige weg.
 */
export async function noteViewer(id: string | null, before: string | null): Promise<void> {
  if (id === null) {
    if (before !== null) {
      await clearBlokReminders();
      await clearLessonReminders();
    }
    return;
  }
  const owner = getPref(OWNER_KEY);
  if (owner === id) return;
  if (owner !== null) await forgetOwnData();
  setPref(OWNER_KEY, id);
}

/**
 * Uitloggen op de server; het cookie verdwijnt daarmee ook uit de WebView. De
 * leescache gaat mee weg, want die hoort bij het account dat net vertrok, en de
 * manifesten van de scanner ook: dat zijn namenlijsten die bij zijn scanrechten
 * hoorden, de meldingen over zijn examens (`src/blokReminders.ts`) wat er laatst
 * gezocht is en de ingevulde punten (`src/grades.ts`).
 * Het slot op de andere apps gaat eraf (`src/focus.ts`). De wachtrij van de scanner blijft staan (zie `scanner/storage.ts`).
 */
export async function signOut(): Promise<void> {
  await forgetOwnData();
  if (isDemoSession()) {
    endDemoSession();
    clearManifests();
    resetFocus();
    return;
  }
  try {
    await apiFetch('/api/auth/better/sign-out', { method: 'POST', body: {} });
  } catch (error) {
    // Al uitgelogd of geen netwerk: het scherm hierna vertelt de waarheid.
    if (!(error instanceof ApiError)) console.warn('Uitloggen mislukte', error);
  }
  clearCache();
  clearManifests();
  resetFocus();
}

/** Welke poort er nu openstaat, of `null` wanneer alles in orde is. */
export function pendingGate(viewer: AppViewer | null): 'onboarding' | 'studie-bevestigen' | null {
  if (!viewer) return null;
  if (viewer.needsOnboarding) return 'onboarding';
  if (viewer.needsStudyConfirmation) return 'studie-bevestigen';
  return null;
}
