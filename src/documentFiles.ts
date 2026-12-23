import { Directory, File, Paths } from 'expo-file-system';

import { recentDocuments } from './recentDocuments';

/**
 * De bestanden van Burgieclan in de cache van de app: `pdf/<id>/<naam>.pdf`. Een document dat je
 * al opende, opent zo meteen opnieuw, zonder het nog eens op te halen (december 2026). Tot dan
 * droeg een bestand enkel zijn naam, en overschreven twee samenvattingen met dezelfde naam elkaar.
 * Het systeem mag de cache leegmaken; dan halen we het gewoon opnieuw op.
 */
const root = () => new Directory(Paths.cache, 'pdf');

/** Het bewaarde bestand van een document, of `null`. */
export function cachedDocument(id: number): File | null {
  try {
    const dir = new Directory(root(), String(id));
    if (!dir.exists) return null;
    const file = dir.list().find((item): item is File => item instanceof File && item.name.endsWith('.pdf'));
    return file && (file.size ?? 0) > 0 ? file : null;
  } catch {
    return null;
  }
}

/** Wat er nu onderweg is: wie teruggaat en hetzelfde document opnieuw opent, wacht op dezelfde download. */
const underway = new Map<number, Promise<File>>();

/** Haalt een document op en bewaart het. Pas als het er helemaal is, krijgt het zijn naam. */
export function downloadDocument(id: number, title: string, url: string): Promise<File> {
  const busy = underway.get(id);
  if (busy) return busy;
  const started = download(id, title, url).finally(() => underway.delete(id));
  underway.set(id, started);
  return started;
}

async function download(id: number, title: string, url: string): Promise<File> {
  const dir = new Directory(root(), String(id));
  if (!dir.exists) dir.create({ intermediates: true });
  const base =
    title
      .replace(/\.pdf$/i, '')
      .replace(/[^\w.-]+/g, '_')
      .replace(/^\.+/, '')
      .slice(0, 80) || 'document';
  const file = new File(dir, 'onderweg.part');
  await File.downloadFileAsync(url, file, { idempotent: true });
  // Een leeg of half bestand van vroeger met dezelfde naam zou het hernoemen tegenhouden.
  const old = new File(dir, `${base}.pdf`);
  if (old.exists) old.delete();
  file.rename(`${base}.pdf`);
  prune(id);
  return file;
}

/** Enkel wat bij je laatst geopende documenten hoort, blijft staan; een cursus is al snel tientallen MB. */
function prune(id: number): void {
  try {
    const keep = new Set([String(id), ...recentDocuments().map((document) => String(document.id))]);
    for (const item of root().list()) {
      if (!keep.has(item.name)) item.delete();
    }
  } catch {
    // Opruimen mag een document nooit tegenhouden.
  }
}

/** Bij het uitloggen. */
export function clearDocumentFiles(): void {
  try {
    const dir = root();
    if (dir.exists) dir.delete();
  } catch {
    // De cache ruimt het systeem anders zelf wel op.
  }
}
