import { Platform, useWindowDimensions } from 'react-native';

/**
 * De brede vorm van de app (december 2026): de webversie op app.vtk.be, en op een
 * tablet in liggende stand. Vanaf `WIDE_MIN` punten breed staat de navigatie als
 * zijbalk links (`SideBar` in `TabBar.tsx`) in plaats van als zwevende capsule
 * onderaan, en staat elk scherm in een kolom van hoogstens `CONTENT_MAX` breed in
 * het midden. Smaller (een telefoon, een tablet rechtop, een smal browservenster)
 * blijft alles zoals op een telefoon.
 *
 * Wat breed anders is, kiest een scherm met `useWide()`, nooit met `Platform.OS`:
 * een iPad en een laptop horen dezelfde vorm te krijgen.
 */
export const WIDE_MIN = 768;

/** Vanaf deze breedte heeft de zijbalk tekst naast de iconen. */
export const SIDEBAR_LABELS_MIN = 1100;

/** De breedte van de kolom met de inhoud. */
export const CONTENT_MAX = 1120;

/** Vanaf deze breedte van de kolom zet Home zijn delen in twee kolommen. */
export const TWO_COLUMNS_MIN = 880;

export function useWide(): boolean {
  return useWindowDimensions().width >= WIDE_MIN;
}

/** De lucht rond de zijbalk: ze ligt los op het papier, op één lijn met de gele kop. */
export const SIDEBAR_GAP = 16;

/** Hoe breed de zijbalk is, met de lucht links ervan: met tekst, of enkel iconen. */
export function sidebarWidth(windowWidth: number): number {
  if (windowWidth < WIDE_MIN) return 0;
  return windowWidth >= SIDEBAR_LABELS_MIN ? 248 : 88;
}

/**
 * De maat van het vlak waarin een scherm getekend wordt. Op een telefoon is dat
 * het venster; breed is het de kolom naast de zijbalk, hoogstens `CONTENT_MAX`.
 * Gebruik dit in een scherm in plaats van `useWindowDimensions`, anders rekent een
 * strook of raster met de breedte van het hele venster en loopt het uit de kolom.
 * Wat echt over het hele venster ligt (de fotoviewer, het eiland in het groot),
 * houdt `useWindowDimensions`.
 */
export function useScreenSize(): { width: number; height: number } {
  const { width, height } = useWindowDimensions();
  if (width < WIDE_MIN) return { width, height };
  return { width: Math.min(width - sidebarWidth(width), CONTENT_MAX), height };
}

/**
 * Een raster van gelijke tegels dat meegroeit met de kolom: twee (of `least`) naast elkaar op
 * een telefoon, meer zodra er plaats is voor tegels van `ideal` punten. Zet `tileStyle` op elke
 * tegel. De tegel mag iets smaller worden: op een computer neemt de schuifbalk een stukje weg.
 */
export function useTileGrid(ideal: number, { gap, side, least = 2 }: { gap: number; side: number; least?: number }) {
  const { width } = useScreenSize();
  const room = width - side * 2;
  const columns = Math.max(least, Math.floor((room + gap) / (ideal + gap)));
  const tile = Math.floor((room - gap * (columns - 1)) / columns);
  return { columns, tile, tileStyle: { flexGrow: 1, flexBasis: tile - 8, maxWidth: tile } };
}

/**
 * De gele kop breed: geen vlak dat tegen de bovenrand plakt, maar een kaart met
 * ronde hoeken en wat lucht, op één lijn met de kaarten eronder (16 opzij).
 */
const HEAD_FRAME = { marginTop: 16, marginHorizontal: 16, paddingTop: 12, borderRadius: 28 } as const;

export function useHeadFrame(): typeof HEAD_FRAME | null {
  return useWide() ? HEAD_FRAME : null;
}

/**
 * Een bron buiten vtk.be die geen CORS toelaat (almadle.be, career.vtk.be). In de
 * app gaat de aanvraag rechtstreeks; op het web (app.vtk.be) zet Caddy ze door
 * onder `/ext/<naam>` op dezelfde origin, zie `docs/web.md`. Enkel voor `fetch`:
 * een `<Image>` van een andere host laadt ook zonder.
 */
export function externalOrigin(origin: string, name: 'almadle' | 'career'): string {
  return Platform.OS === 'web' ? `/ext/${name}` : origin;
}
