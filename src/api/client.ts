import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { installId } from '../installId';
import { handleDemoRequest, isDemoSession } from '../demo/demo';
import { clearCache, clearPref, getPref, setPref } from '../storage';
import { APP_ERROR, type AppErrorBody } from './contract';
import { t } from '../i18n';

/**
 * De HTTP-laag naar vtk-website-new.
 *
 * **Waarom hier geen cookie-hantering staat.** De app logt in via de gewone
 * weblogin in een WebView (`app/inloggen.tsx`). Het better-auth sessiecookie
 * belandt daarmee in de cookie-opslag van het besturingssysteem, en `fetch` in
 * React Native gebruikt diezelfde opslag: op iOS `NSHTTPCookieStorage`, op
 * Android de `CookieManager` die ook onder de WebView zit. Het cookie reist dus
 * vanzelf mee, en er is geen tweede kopie die uit de pas kan lopen.
 *
 * Dat is ook de reden dat de app KU Leuven-logins gewoon aankan: we bouwen geen
 * eigen loginformulier na, we tonen dat van de site.
 *
 * **Sinds SDK 56 is `globalThis.fetch` niet meer die van React Native maar
 * `expo/fetch`, en dat blijft kloppen.** Dat was de vraag bij de upgrade naar
 * SDK 57, want als die eigen cookies zou bijhouden, viel de hele login stil.
 * Nagekeken in de native kant: op iOS zet `ExpoFetchModule` zijn
 * `URLSessionConfiguration` op `HTTPCookieStorage.shared`, op Android gebruikt
 * het React Natives eigen `ForwardingCookieHandler`, en dat is de `CookieManager`
 * die ook onder de WebView zit. Eén ding is wel anders: op Android stuurt
 * `expo/fetch` cookies enkel mee bij `credentials: 'include'`. Die staat hier niet
 * expliciet, maar de standaard ís `include` (en `same-origin` wordt erop
 * afgebeeld), dus het komt op hetzelfde neer. Zet die dus niet op `omit`.
 *
 * Loopt het ooit tóch mis, dan zet `EXPO_PUBLIC_USE_RN_FETCH=1` de oude `fetch`
 * terug.
 *
 * De scanner aan de deur (`src/api/scanner.ts`) gebruikt deze laag ook; dit
 * bestand begon als kopie van die van de vroegere vtk-scanner-app.
 */

const BASE_URL_KEY = 'base-url';
const LIVE_MIGRATION_KEY = 'live-server-migration-v1';

/**
 * Eenmalige opschoning bij de overstap van dev.vtk.be naar live vtk.be:
 * - Als 'base-url' expliciet op dev.vtk.be stond opgeslagen, wissen we die voorkeur.
 * - We schonen de leescache op zodat verouderde dev-antwoorden (zoals een lege
 *   albumlijst van toen dev nog geen Immich had) direct verdwijnen.
 */
function migrateLegacyDevServer(): void {
  try {
    if (getPref(LIVE_MIGRATION_KEY) !== '1') {
      const saved = getPref(BASE_URL_KEY)?.trim().replace(/\/+$/, '');
      if (saved === 'https://dev.vtk.be' || saved === 'http://dev.vtk.be') {
        clearPref(BASE_URL_KEY);
      }
      clearCache();
      setPref(LIVE_MIGRATION_KEY, '1');
    }
  } catch {
    // SQLite fout mag de app-opstart niet blokkeren
  }
}

migrateLegacyDevServer();

/**
 * De site waar de app mee praat.
 *
 * **`vtk.be`**, de live productiewebsite.
 */
const DEFAULT_BASE_URL = process.env.EXPO_PUBLIC_VTK_URL?.trim() || 'https://vtk.be';

export function baseUrl(): string {
  const saved = getPref(BASE_URL_KEY)?.trim().replace(/\/+$/, '');
  if (saved === 'https://dev.vtk.be' || saved === 'http://dev.vtk.be') {
    clearPref(BASE_URL_KEY);
    clearCache();
    return DEFAULT_BASE_URL;
  }
  return saved || DEFAULT_BASE_URL;
}

export function defaultBaseUrl(): string {
  return DEFAULT_BASE_URL;
}

/**
 * Een beeld-URL uit de API, altijd als volledig adres.
 *
 * De server hoort die al absoluut te maken (`absoluteUrl` in
 * `lib/app-api/media.ts`), maar niet elk veld deed dat: de poster van een
 * aftermovie kwam binnen als `/api/video-thumbnail?id=...`, en daar kan
 * `expo-image` niets mee, dus het vlak bleef leeg zonder foutmelding. Een
 * relatief pad hoort bij de site waar de app mee praat.
 */
export function mediaUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  return `${baseUrl()}${value.startsWith('/') ? value : `/${value}`}`;
}

/**
 * Lokaal testen tegen een cloudflared-tunnel, zonder rebuild.
 *
 * Gooit de leescache weg: die hoort bij één site, en inhoud van de ene server op
 * de andere tonen levert schermen op die iets beweren dat er niet is.
 */
export function setBaseUrl(value: string): void {
  const trimmed = value.trim().replace(/\/+$/, '');
  const next = trimmed || DEFAULT_BASE_URL;
  if (next === baseUrl()) return;
  if (next === DEFAULT_BASE_URL) {
    clearPref(BASE_URL_KEY);
  } else {
    setPref(BASE_URL_KEY, next);
  }
  clearCache();
}

/** Een antwoord van de server dat de app zelf moet kunnen onderscheiden. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    /** Er kwam geen antwoord van vtk.be zelf, maar een pagina van iets ertussen (een wifi, een proxy). */
    readonly unexplained = false,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Sessie verlopen of nooit ingelogd: dit scherm vraagt een login. */
  get isUnauthenticated() {
    return this.status === 401 || this.code === APP_ERROR.unauthenticated;
  }

  /** Ingelogd, maar niet toegelaten. */
  get isForbidden() {
    return this.status === 403 || this.code === APP_ERROR.forbidden;
  }

  get isNotFound() {
    return this.status === 404 || this.code === APP_ERROR.notFound;
  }
}

/** Er kwam geen antwoord. Iets anders dan een fout van de server, en de app toont dat ook anders. */
export class NetworkError extends Error {
  constructor(cause?: unknown) {
    super(t('Geen verbinding', 'No connection'));
    this.name = 'NetworkError';
    this.cause = cause;
  }
}

/**
 * Wie er belt: de site herkent er een bestelling of inschrijving uit de app aan
 * (`TicketOrder.source`, `AppAction`), voor de cijfers onder Admin › Website ›
 * App. Geen login en geen geheim; enkel statistiek.
 */
function APP_HEADERS(): Record<string, string> {
  return {
    'X-VTK-Client': `app/${Constants.expoConfig?.version ?? '?'} (${Platform.OS})`,
    'X-VTK-Install': installId(),
  };
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Milliseconden voor de aanvraag opgegeven wordt. */
  timeout?: number;
  signal?: AbortSignal;
  /** Verandert niets aan wat een scherm toont (een levensteken): dan hoeft er niets opnieuw opgehaald. */
  quiet?: boolean;
};

/**
 * Waar de API staat. In de app is dat de site zelf; op het web (app.vtk.be)
 * dezelfde origin als de pagina: Caddy zet `/api` daar door naar de site, zodat
 * er geen CORS en geen preflight bij komt en het sessiecookie van `.vtk.be`
 * gewoon meereist. Links naar pagina's van de site blijven `baseUrl()`.
 */
export function apiOrigin(): string {
  return Platform.OS === 'web' ? '' : baseUrl();
}

/** Een fout zonder uitleg van de server, meestal een storingspagina. Met de code, voor wie het meldt. */
function withoutMessage(status: number): string {
  return status >= 500
    ? t(`vtk.be antwoordt even niet. Probeer het straks opnieuw. (${status})`, `vtk.be is not responding right now. Try again later. (${status})`)
    : t(`Dat lukte niet. (${status})`, `That did not work. (${status})`);
}

async function liveApiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeout ?? 12_000);
  const onAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onAbort);

  let response: Response;
  try {
    response = await fetch(`${apiOrigin()}${path}`, {
      credentials: 'include',
      method: options.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        ...APP_HEADERS(),
        ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    });
  } catch (error) {
    if (!options.signal?.aborted) lostAt = Date.now();
    throw new NetworkError(error);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onAbort);
  }

  let unreadable: unknown = null;
  const payload = (await response.json().catch((error: unknown) => {
    unreadable = error ?? true;
    return null;
  })) as (T & AppErrorBody) | null;

  if (!response.ok) {
    throw new ApiError(
      payload?.message ?? payload?.error ?? withoutMessage(response.status),
      response.status,
      payload?.error,
      unreadable !== null,
    );
  }
  // Wel een antwoord, maar geen van vtk.be: de inlogpagina van een wifi, of afgebroken onderweg.
  // Dat is geen verbinding, en geen weigering: anders viel een pauze uit de wachtrij weg.
  if (unreadable) {
    lostAt = Date.now();
    throw new NetworkError(unreadable);
  }
  if (payload === null) throw new ApiError(t('Leeg antwoord', 'Empty response'), response.status);
  return payload;
}

/**
 * Eén aanvraag naar de site.
 *
 * Gooit `NetworkError` wanneer er geen antwoord kwam en `ApiError` wanneer de
 * server wél antwoordde maar met een fout. De schermen behandelen die twee
 * verschillend: bij het eerste tonen ze wat er in de cache staat, bij het tweede
 * de melding van de server.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const changes = options.method && options.method !== 'GET' && !options.quiet && !QUIET.test(path);
  if (!changes) return sessionFetch<T>(path, options);
  changing += 1;
  try {
    const answer = await sessionFetch<T>(path, options);
    markChanged();
    return answer;
  } finally {
    changing -= 1;
    if (changing === 0) {
      const waiting = [...afterwards];
      afterwards.clear();
      waiting.forEach((run) => run());
    }
  }
}

/** Hoeveel wijzigingen er nog onderweg zijn, en wie daarop wacht. */
let changing = 0;
const afterwards = new Set<() => void>();

/**
 * Eén keer `run` zodra wat nu nog onderweg is, een antwoord heeft; is er niets onderweg, dan nooit.
 * Voor wie terugkomt voor zijn wijziging bij de server was. Geeft terug hoe je het afzegt.
 */
export function afterChanges(run: () => void): () => void {
  if (changing === 0) return () => undefined;
  afterwards.add(run);
  return () => void afterwards.delete(run);
}

/** Wat naar de server gaat zonder dat er voor jou iets verandert: het gebruik van de app, en de pushsleutel. */
const QUIET = /\/(gebruik|push\/(un)?register)(\?|$)/;

let changedAt = 0;

/** Er veranderde iets op de server, ook als dat niet langs `apiFetch` ging (een betaling in de WebView). */
export function markChanged(): void {
  changedAt = Date.now();
}

/** Wanneer er het laatst geen antwoord kwam. */
let lostAt = 0;

/** Of er sinds dat moment een aanvraag zonder antwoord bleef; dan is wat er staat misschien niet ververst. */
export function lostSince(at: number): boolean {
  return lostAt >= at;
}

/** Of er sinds dat moment iets gewijzigd werd; dan is wat een scherm toen ophaalde, misschien oud. */
export function changedSince(at: number): boolean {
  return changedAt >= at;
}

async function sessionFetch<T>(path: string, options: RequestOptions): Promise<T> {
  if (isDemoSession()) {
    const handled = await handleDemoRequest(path, options, (livePath, timeout) =>
      liveApiFetch(livePath, { method: 'GET', timeout }),
    );
    if (handled !== undefined) return handled as T;
  }
  return liveApiFetch<T>(path, options);
}

/** Het pad van een app-API-endpoint, met de taal erin. Eén plek voor de versie. */
export function appApi(path: string, params?: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== undefined) search.set(key, value);
  }
  const query = search.toString();
  return `/api/app/v1${path}${query ? `?${query}` : ''}`;
}
