/**
 * De webversie van `storage.ts` (app.vtk.be, december 2026).
 *
 * In de browser bewaren we in `localStorage` in plaats van SQLite: `expo-sqlite`
 * vraagt op het web een wasm-worker en de headers voor `SharedArrayBuffer`
 * (COOP/COEP), en die laatste blokkeren elke foto van een andere host. Dezelfde
 * twee dingen staan erin: voorkeuren en een leescache. Een volle opslag breekt
 * niets: dan haalt een scherm gewoon opnieuw op.
 */

const PREF = 'vtk:pref:';
const CACHE = 'vtk:cache:';

function store(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

// ── Voorkeuren ──────────────────────────────────────────────────────────────

export function getPref(key: string): string | null {
  try {
    return store()?.getItem(PREF + key) ?? null;
  } catch {
    return null;
  }
}

export function setPref(key: string, value: string): void {
  try {
    store()?.setItem(PREF + key, value);
  } catch (error) {
    console.error('Voorkeur bewaren mislukt', error);
  }
}

export function clearPref(key: string): void {
  try {
    store()?.removeItem(PREF + key);
  } catch {
    // Niets aan te doen.
  }
}

// ── Leescache ───────────────────────────────────────────────────────────────

export type CachedValue<T> = {
  value: T;
  savedAt: number;
};

const memoryCache = new Map<string, CachedValue<unknown>>();
let cacheEpoch = 0;

/** Telt op bij elke `clearCache`: wat ervoor vertrok, hoort bij een ander account of een andere server. */
export function currentCacheEpoch(): number {
  return cacheEpoch;
}

export function readCache<T>(key: string): CachedValue<T> | null {
  const hit = memoryCache.get(key);
  if (hit) return hit as CachedValue<T>;
  try {
    const raw = store()?.getItem(CACHE + key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CachedValue<T>;
    memoryCache.set(key, entry);
    return entry;
  } catch {
    return null;
  }
}

/** Ruimt de oudste helft van de cache op wanneer de opslag vol zit. */
function evictOldest(s: Storage): void {
  const entries: { key: string; savedAt: number }[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (!k?.startsWith(CACHE)) continue;
    try {
      entries.push({ key: k, savedAt: (JSON.parse(s.getItem(k) ?? '{}') as { savedAt?: number }).savedAt ?? 0 });
    } catch {
      entries.push({ key: k, savedAt: 0 });
    }
  }
  entries.sort((a, b) => a.savedAt - b.savedAt);
  for (const e of entries.slice(0, Math.ceil(entries.length / 2))) s.removeItem(e.key);
}

export function writeCache(key: string, value: unknown): void {
  const entry = { value, savedAt: Date.now() };
  memoryCache.set(key, entry);
  const s = store();
  if (!s) return;
  let payload: string;
  try {
    payload = JSON.stringify(entry);
  } catch {
    return;
  }
  try {
    s.setItem(CACHE + key, payload);
  } catch {
    try {
      evictOldest(s);
      s.setItem(CACHE + key, payload);
    } catch {
      // Te groot om te bewaren; het scherm haalt de volgende keer opnieuw op.
    }
  }
}

export function clearCache(): void {
  cacheEpoch += 1;
  memoryCache.clear();
  const s = store();
  if (!s) return;
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k?.startsWith(CACHE)) keys.push(k);
  }
  for (const k of keys) s.removeItem(k);
}
