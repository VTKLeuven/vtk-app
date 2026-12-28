import { t } from './i18n';

/**
 * De webversie van `savePhoto.ts` (app.vtk.be). Een browser heeft geen
 * fotobibliotheek: bewaren is downloaden, en delen gaat met het deelvenster van
 * de browser als dat er is (een telefoon, sommige laptops) en anders ook met
 * downloaden. Allebei het origineel.
 */

export type SaveOutcome =
  | { status: 'bewaard' }
  | { status: 'gedeeld' }
  | { status: 'geweigerd' }
  | { status: 'mislukt'; reason: string };

function clean(filename: string): string {
  return filename.replace(/[/\\]+/g, '_').replace(/^\.+/, '').slice(0, 120) || 'foto.jpg';
}

async function original(url: string): Promise<Blob> {
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.blob();
}

function download(blob: Blob, filename: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = clean(filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export async function savePhotoToLibrary(url: string, filename: string): Promise<SaveOutcome> {
  try {
    download(await original(url), filename);
    return { status: 'bewaard' };
  } catch {
    // Een foto van een andere host die geen CORS toelaat: dan opent ze in een
    // tabblad, waar je ze zelf bewaart.
    window.open(url, '_blank', 'noopener');
    return { status: 'bewaard' };
  }
}

async function shareBlob(blob: Blob, filename: string): Promise<SaveOutcome> {
  const file = new File([blob], clean(filename), { type: blob.type || 'image/jpeg' });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file] });
    return { status: 'gedeeld' };
  }
  download(blob, filename);
  return { status: 'bewaard' };
}

/** Zie `savePhoto.ts`. Het adres geldt zolang de pagina open staat. */
export type MadeFile = { uri: string; share: () => Promise<SaveOutcome> };

export async function keepMadeFile(bytes: Uint8Array, filename: string, mimeType: 'image/png' | 'video/mp4'): Promise<MadeFile> {
  const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mimeType });
  return {
    uri: URL.createObjectURL(blob),
    share: async () => {
      try {
        return await shareBlob(blob, filename);
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return { status: 'gedeeld' };
        // Het deelvenster weigerde: dan is het bestand er nog altijd.
        download(blob, filename);
        return { status: 'bewaard' };
      }
    },
  };
}

export async function sharePhoto(url: string, filename: string): Promise<SaveOutcome> {
  try {
    return await shareBlob(await original(url), filename);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return { status: 'gedeeld' };
    return { status: 'mislukt', reason: t('De foto kon niet opgehaald worden.', 'The photo could not be loaded.') };
  }
}
