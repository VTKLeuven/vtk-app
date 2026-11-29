import { useWindowDimensions, type ModalProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Breedteklassen in plaats van toesteltypes (Glas, eind november 2026).
 *
 * De app vraagt nooit "is dit een tablet?" maar "hoeveel plaats is er?". Een iPad
 * in Split View is even smal als een telefoon en krijgt dan ook de telefoon; een
 * Android-tablet die liggend gedraaid wordt (Android 16 negeert de
 * portretvergrendeling op grote schermen) krijgt drie kolommen.
 *
 * - **compact**, onder 600: elke telefoon, en een iPad in een smalle Split View.
 * - **regular**, vanaf 600: een Android-tablet van 7" staand en elke iPad
 *   staand (de iPad mini is 744 breed). Twee kolommen.
 * - **wide**, vanaf 840: een iPad van 13" staand, en tablets liggend. Drie
 *   kolommen.
 *
 * Telefoons blijven staand, dus komen nooit boven 440 en altijd in compact.
 */
export const BREAKPOINTS = { regular: 600, wide: 840 } as const;

export type SizeClass = 'compact' | 'regular' | 'wide';

export function sizeClassFor(width: number): SizeClass {
  if (width >= BREAKPOINTS.wide) return 'wide';
  if (width >= BREAKPOINTS.regular) return 'regular';
  return 'compact';
}

/** Leesbare breedte voor een enkele kolom tekst of een formulier. */
const READING_WIDTH = { compact: Infinity, regular: 680, wide: 720 } as const;
/** Breedte voor een overzicht met kolommen (Home, Tickets, Meer). */
const DASHBOARD_WIDTH = 1120;

export type Layout = {
  width: number;
  height: number;
  fontScale: number;
  sizeClass: SizeClass;
  /** Breder dan een telefoon (regular of wide). */
  regular: boolean;
  wide: boolean;
  landscape: boolean;
  /** De marge links en rechts van titels en tekst. */
  gutter: number;
  /** De marge links en rechts van een gegroepeerde lijst of kaart. */
  inset: number;
  /** De maximale breedte van een kolom tekst of een formulier. */
  readingWidth: number;
  /** De maximale breedte van een overzicht met kolommen. */
  dashboardWidth: number;
  /** De breedte van de inhoud in een gecentreerde leeskolom, zonder de marge: zo breed is wat in `GlassScroll` staat. */
  contentWidth: number;
  /** Aantal kolommen voor een raster van kaarten. */
  columns: 1 | 2 | 3;
  /** Labels onder de tabiconen (telefoon) of ernaast (breed). */
  tabLabels: 'below' | 'beside';
  /** De tabbalk wordt op een breed scherm niet breder dan dit. */
  tabBarMaxWidth: number;
};

export function layoutFor(
  width: number,
  height: number,
  fontScale: number,
  insets: { left: number; right: number },
): Layout {
  const sizeClass = sizeClassFor(width);
  const regular = sizeClass !== 'compact';
  const wide = sizeClass === 'wide';
  const gutter = wide ? 32 : regular ? 24 : 20;
  const inset = wide ? 32 : regular ? 24 : 16;
  const usable = width - insets.left - insets.right;
  const readingWidth = READING_WIDTH[sizeClass];
  return {
    width,
    height,
    fontScale,
    sizeClass,
    regular,
    wide,
    landscape: width > height,
    gutter,
    inset,
    readingWidth,
    dashboardWidth: DASHBOARD_WIDTH,
    contentWidth: Math.min(usable, readingWidth) - 2 * inset,
    columns: wide ? 3 : regular ? 2 : 1,
    tabLabels: regular && fontScale <= 1.2 ? 'beside' : 'below',
    tabBarMaxWidth: regular ? 560 : width - 28,
  };
}

/**
 * Voor elke `Modal`: een modal van React Native staat op iOS standaard enkel
 * staand, en draait een liggende iPad dan om zodra hij opent. Op een iPhone
 * houdt de Info.plist hem toch staand.
 */
export const MODAL_ORIENTATIONS: ModalProps['supportedOrientations'] = [
  'portrait',
  'portrait-upside-down',
  'landscape-left',
  'landscape-right',
];

/** De breedteklasse van het venster, live: draaien of Split View past ze aan. */
export function useLayout(): Layout {
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return layoutFor(width, height, fontScale, insets);
}
