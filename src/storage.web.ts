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

/** `false` als het niet bewaard raakte. Zit de opslag vol, dan maakt de leescache plaats. */
export function setPref(key: string, value: string): boolean {
  const s = store();
  if (!s) return false;
  // Eén keer de helft weg is niet altijd genoeg.
  for (let round = 0; ; round++) {
    try {
      s.setItem(PREF + key, value);
      return true;
    } catch (error) {
      if (round < 4 && evictOldest(s)) continue;
      console.error('Voorkeur bewaren mislukt', error);
      return false;
    }
  }
}

/** Een ander tabblad van de browser wijzigde een voorkeur die zo begint. */
export function watchPrefs(prefix: string, onChange: () => void): void {
  if (typeof window === 'undefined') return;
  // Zonder sleutel werd alles in één keer gewist.
  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key.startsWith(PREF + prefix)) onChange();
  });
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

/** Ruimt de oudste helft van de cache op wanneer de opslag vol zit; `false` als er niets meer was. */
function evictOldest(s: Storage): boolean {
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
  return entries.length > 0;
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
