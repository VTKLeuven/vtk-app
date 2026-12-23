import type { QueuedScan, ScannerManifest } from './types';

/**
 * De webversie van `storage.ts`: het manifest en de wachtrij van de scanner in
 * `localStorage` in plaats van SQLite. Zelfde regels: een manifest blijft twee
 * dagen, de wachtrij blijft staan tot de server ze verwerkte.
 */

const MANIFEST = 'vtk:scan:manifest:';
const QUEUE = 'vtk:scan:queue';
const MANIFEST_TTL_MS = 2 * 24 * 60 * 60 * 1000;

type QueueRow = { eventId: string; queuedAt: number; scan: QueuedScan };

function store(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function manifestKeys(s: Storage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k?.startsWith(MANIFEST)) keys.push(k);
  }
  return keys;
}

(() => {
  const s = store();
  if (!s) return;
  for (const k of manifestKeys(s)) {
    try {
      const { savedAt } = JSON.parse(s.getItem(k) ?? '{}') as { savedAt?: number };
      if (!savedAt || savedAt < Date.now() - MANIFEST_TTL_MS) s.removeItem(k);
    } catch {
      s.removeItem(k);
    }
  }
})();

export function loadManifest(eventId: string): ScannerManifest | null {
  try {
    const raw = store()?.getItem(MANIFEST + eventId);
    return raw ? ((JSON.parse(raw) as { manifest: ScannerManifest }).manifest ?? null) : null;
  } catch {
    return null;
  }
}

export function saveManifest(eventId: string, manifest: ScannerManifest): void {
  try {
    store()?.setItem(MANIFEST + eventId, JSON.stringify({ manifest, savedAt: Date.now() }));
  } catch (error) {
    console.error('Manifest bewaren mislukt', error);
  }
}

export function clearManifests(): void {
  const s = store();
  if (!s) return;
  for (const k of manifestKeys(s)) s.removeItem(k);
}

function readQueue(): QueueRow[] {
  try {
    return JSON.parse(store()?.getItem(QUEUE) ?? '[]') as QueueRow[];
  } catch {
    return [];
  }
}

function writeQueue(rows: QueueRow[]): void {
  try {
    store()?.setItem(QUEUE, JSON.stringify(rows));
  } catch (error) {
    console.error('Wachtrij bewaren mislukt', error);
  }
}

export function loadQueue(eventId: string): QueuedScan[] {
  return readQueue()
    .filter((r) => r.eventId === eventId)
    .sort((a, b) => a.queuedAt - b.queuedAt)
    .map((r) => r.scan);
}

export function queueSize(eventId: string): number {
  return readQueue().filter((r) => r.eventId === eventId).length;
}

export function queueSizes(): Map<string, number> {
  const sizes = new Map<string, number>();
  for (const r of readQueue()) sizes.set(r.eventId, (sizes.get(r.eventId) ?? 0) + 1);
  return sizes;
}

export function enqueueScan(eventId: string, scan: QueuedScan): void {
  const rows = readQueue().filter((r) => r.scan.clientScanId !== scan.clientScanId);
  rows.push({ eventId, queuedAt: Date.now(), scan });
  writeQueue(rows);
}

export function dequeueScans(clientScanIds: string[]): void {
  if (clientScanIds.length === 0) return;
  const gone = new Set(clientScanIds);
  writeQueue(readQueue().filter((r) => !gone.has(r.scan.clientScanId)));
}
