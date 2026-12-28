import { useCallback, useEffect, useRef, useState } from 'react';

import { NetworkError } from './client';
import { currentCacheEpoch, readCache, writeCache } from '../storage';
import { t } from '../i18n';

/**
 * Eén scherm dat gegevens ophaalt.
 *
 * Het patroon is overal hetzelfde: toon wat er in de cache staat, haal daarna op,
 * en zeg het wanneer die verversing niet lukte. Dat laatste is de reden dat dit
 * een eigen hook is en geen losse `useEffect` per scherm: **een scherm dat oude
 * inhoud toont zonder het te zeggen, is erger dan een leeg scherm**, want iemand
 * plant er zijn avond mee.
 *
 * Bewust geen react-query of swr. Wat hier gebeurt is vijftig regels, en een
 * cachebibliotheek erbij zou een dependency zijn die de SDK niet dekt (zie
 * AGENTS.md).
 */
export type Resource<T> = {
  data: T | null;
  /** Eerste ophaling, zonder iets in de cache. */
  loading: boolean;
  /** Ophalen terwijl er al iets op het scherm staat (pull-to-refresh). */
  refreshing: boolean;
  /** Wat je ziet komt uit de cache; de verversing is niet gelukt. */
  stale: boolean;
  error: Error | null;
  /** Omlaag getrokken: zet `refreshing` aan, zodat de spinner blijft staan. */
  refresh: () => Promise<void>;
  /**
   * Stil opnieuw ophalen: na een actie, of bij terugkomen naar het scherm. Raakt
   * `refreshing` niet. Een `RefreshControl` die aangaat zonder dat iemand trok,
   * schuift op iOS de inhoud een spinnerhoogte omlaag zonder spinner te tonen,
   * en die witte strook bleef staan tot je scrolde.
   */
  reload: () => Promise<void>;
  /**
   * Zoals `reload`, maar een aanvraag die al onderweg is, volstaat. Voor een tijdklok en voor
   * terugkomen in de app. Niet na een actie: wat al onderweg was, kent die misschien nog niet.
   */
  revalidate: () => Promise<void>;
  /** Zet een antwoord dat je al kreeg (na een actie), zonder het opnieuw op te halen. */
  set: (value: T) => void;
  /** Wanneer `data` van de server kwam, ook als het uit de cache komt; `null` zonder data. */
  fetchedAt: number | null;
  /** Er kwam sinds het openen al een antwoord of een fout; tot dan toont het scherm de cache. */
  settled: boolean;
};

// ── Delen tussen schermen ───────────────────────────────────────────────────

/**
 * Schermen met dezelfde sleutel tonen hetzelfde (28 december 2026). Haalt er één iets op, dan
 * krijgt elk ander scherm dat openstaat het ook, en vragen er twee tegelijk hetzelfde, dan
 * vertrekt er één aanvraag. Tot dan haalde Blokken en de groep die erboven openging elk apart
 * hetzelfde overzicht op, en toonde de ene al iets anders dan de andere.
 */
const listeners = new Map<string, Set<(value: unknown, fetchedAt: number) => void>>();
const pending = new Map<string, { epoch: number; request: Promise<unknown> }>();

/** Bewaart een antwoord van de server en geeft het aan elk scherm met deze sleutel. */
export function publishResource<T>(key: string, value: T): void {
  writeCache(key, value);
  const fetchedAt = Date.now();
  for (const listener of listeners.get(key) ?? []) listener(value, fetchedAt);
}

function request<T>(key: string, fetcher: (shared: boolean) => Promise<T>, shared: boolean): Promise<T> {
  const running = pending.get(key);
  if (shared && running && running.epoch === currentCacheEpoch()) return running.request as Promise<T>;
  const entry = { epoch: currentCacheEpoch(), request: fetcher(shared) };
  pending.set(key, entry);
  const done = () => {
    if (pending.get(key) === entry) pending.delete(key);
  };
  entry.request.then(done, done);
  return entry.request;
}

type ResourceState<T> = {
  key: string;
  enabled: boolean;
  data: T | null;
  hasCache: boolean;
  fetchedAt: number | null;
  settled: boolean;
  loading: boolean;
  refreshing: boolean;
  stale: boolean;
  error: Error | null;
};

function initialState<T>(key: string, enabled: boolean): ResourceState<T> {
  if (!enabled) {
    return {
      key,
      enabled: false,
      data: null,
      hasCache: false,
      fetchedAt: null,
      settled: true,
      loading: false,
      refreshing: false,
      stale: false,
      error: null,
    };
  }
  const fromCache = readCache<T>(key);
  return {
    key,
    enabled: true,
    data: fromCache?.value ?? null,
    hasCache: Boolean(fromCache),
    fetchedAt: fromCache?.savedAt ?? null,
    settled: false,
    loading: !fromCache,
    refreshing: false,
    stale: false,
    error: null,
  };
}

export function useResource<T>(
  cacheKey: string,
  /** `shared`: een aanvraag die al onderweg is, volstaat ook (`revalidate` en het openen). */
  fetcher: (shared: boolean) => Promise<T>,
  /**
   * Verandert dit, dan is het een ander verzoek en begint het scherm opnieuw.
   * Hou het een string; een array of object verandert bij elke render.
   */
  deps: string = '',
  /**
   * `false`: niets ophalen en niets uit de cache lezen; `data` blijft `null`.
   * Voor een hook die onvoorwaardelijk moet draaien maar niet voor iedereen telt.
   */
  enabled: boolean = true,
): Resource<T> {
  const key = `${cacheKey}:${deps}`;
  const [state, setState] = useState<ResourceState<T>>(() => initialState<T>(key, enabled));

  let current = state;
  if (state.key !== key || state.enabled !== enabled) {
    current = initialState<T>(key, enabled);
    setState(current);
  }

  // De fetcher wordt bij elke render opnieuw aangemaakt door de beller; hem in
  // een ref houden voorkomt dat het effect daarop opnieuw draait.
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const seqRef = useRef(0);

  const load = useCallback(
    async (mode: 'shared' | 'refresh' | 'reload') => {
      if (!enabled) return;
      const requestSeq = ++seqRef.current;
      if (mode === 'refresh') {
        setState((prev) => (prev.key === key && prev.enabled ? { ...prev, refreshing: true } : prev));
      }
      try {
        const value = await request(key, fetcherRef.current, mode === 'shared');
        if (seqRef.current !== requestSeq) return;
        publishResource(key, value);
        setState((prev) =>
          prev.key === key && prev.enabled
            ? {
                ...prev,
                data: value,
                hasCache: true,
                settled: true,
                loading: false,
                refreshing: false,
                stale: false,
                error: null,
              }
            : prev,
        );
      } catch (caught) {
        if (seqRef.current !== requestSeq) return;
        const failure = caught instanceof Error ? caught : new NetworkError(caught);
        setState((prev) =>
          prev.key === key && prev.enabled
            ? {
                ...prev,
                settled: true,
                loading: false,
                refreshing: false,
                // Staat er iets uit de cache, dan blijft dat staan en zeggen we erbij dat
                // het oud is. Staat er niets, dan is dit gewoon een fout.
                stale: prev.hasCache,
                error: failure,
              }
            : prev,
        );
      }
    },
    [key, enabled],
  );

  useEffect(() => {
    if (!enabled) return;
    const listener = (value: unknown, fetchedAt: number) =>
      setState((prev) =>
        prev.key === key && prev.enabled
          ? { ...prev, data: value as T, hasCache: true, fetchedAt, settled: true, loading: false, stale: false, error: null }
          : prev,
      );
    const others = listeners.get(key) ?? new Set();
    listeners.set(key, others.add(listener));
    return () => {
      others.delete(listener);
      if (others.size === 0 && listeners.get(key) === others) listeners.delete(key);
    };
  }, [key, enabled]);

  useEffect(() => {
    if (!enabled) return;
    void load('shared');
    return () => {
      seqRef.current += 1;
    };
  }, [enabled, load]);

  // Stabiel, zodat een scherm `refresh` in de afhankelijkheden van een effect of
  // van `useFocusEffect` kan zetten zonder bij elke render opnieuw op te halen.
  const refresh = useCallback(() => load('refresh'), [load]);
  const reload = useCallback(() => load('reload'), [load]);
  const revalidate = useCallback(() => load('shared'), [load]);
  const set = useCallback(
    (value: T) => {
      // Wat nog onderweg is, vertrok voor dit antwoord.
      seqRef.current += 1;
      publishResource(key, value);
      setState((prev) => (prev.key === key ? { ...prev, refreshing: false } : prev));
    },
    [key],
  );

  return {
    data: current.data,
    loading: current.loading,
    refreshing: current.refreshing,
    stale: current.stale,
    error: current.error,
    refresh,
    reload,
    revalidate,
    set,
    fetchedAt: current.fetchedAt,
    settled: current.settled,
  };
}

/** De zin die bij een mislukte ophaling hoort. Netwerk en server zijn niet hetzelfde. */
export function messageFor(error: Error | null): string {
  if (!error) return t('Er ging iets mis.', 'Something went wrong.');
  if (error instanceof NetworkError || error.name === 'NetworkError') {
    return t('Geen verbinding. Kijk je netwerk na en probeer opnieuw.', 'No connection. Check your network and try again.');
  }
  return error.message;
}

/**
 * Wat een ander scherm laatst ophaalde, zonder zelf iets op te halen. Voor een
 * knop die wil weten of er iets te tonen valt, zonder bij elke tik het netwerk op
 * te gaan. `null` wanneer dat scherm nog nooit open stond.
 */
export function cachedResource<T>(cacheKey: string, deps: string = ''): T | null {
  return readCache<T>(`${cacheKey}:${deps}`)?.value ?? null;
}

/**
 * Het laatste antwoord, zolang een volgend nog laadt (december 2026): bij vegen naar een
 * andere dag viel het scherm anders leeg en sprong alles. `stale` zegt dat het nog het
 * vorige is; toon het dan gedimd. Een andere `identity` (een andere persoon of groep)
 * begint leeg, want daar zou het vorige liegen.
 */
export function useKeptData<T>(data: T | null, identity: string): { data: T | null; stale: boolean } {
  const [kept, setKept] = useState<{ identity: string; data: T } | null>(null);
  if (data !== null && (kept === null || kept.data !== data || kept.identity !== identity)) setKept({ identity, data });
  if (data !== null) return { data, stale: false };
  if (kept && kept.identity === identity) return { data: kept.data, stale: true };
  return { data: null, stale: false };
}
