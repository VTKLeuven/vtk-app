import { COLORS as APP, FLOORPLAN, FONTS as APP_FONTS, RADIUS as APP_RADIUS, SPACING as APP_SPACING } from '../theme/tokens';

/**
 * De namen die de onderdelen uit vtk-floorplan-app gebruiken, op de tokens van
 * de app gelegd. Zo konden `BoothNode`, `InteractiveFloorplan` en de gebaren
 * bijna ongewijzigd overkomen en volgen ze toch het ontwerp van de app. Geen
 * nieuwe kleuren hier: die staan in `src/theme/tokens.ts` (`FLOORPLAN`).
 *
 * In Glas (eind november 2026) is wat je koos niet langer geel: de gekozen stand
 * is wit met een navy rand en een navy waas eromheen, en zo ook de ring van een
 * zoekopdracht en het vakje "Gekozen" in de legende. Wit springt even goed uit
 * tussen de navy standen als geel deed.
 */
export const COLORS = {
  primary: APP.strong,
  primaryDark: APP.ink,
  /** De vulling van de gekozen stand: wit, ook in het donker (`plate`). */
  selected: APP.plate,
  /** De rand, het waas en de zoekring rond wat je koos: navy, in het donker wit. */
  selectedEdge: APP.strong,
  /** Het nummer en de naam op de gekozen stand: navy op het wit. */
  onSelected: APP.onPlate,
  surface: APP.surface,
  border: APP.line,
  text: APP.ink,
  textMuted: APP.muted,
  // Op een navy stand en op de donkere hint: licht, in beide thema's. In het
  // donker is een stand donkerblauw, dus daar hoort geen zwarte tekst op.
  textInverse: APP.onDark,
  floorplan: {
    canvas: FLOORPLAN.canvas,
    boothDefaultFill: FLOORPLAN.boothFill,
    boothDefaultStroke: FLOORPLAN.boothStroke,
    boothEmptyFill: FLOORPLAN.boothEmptyFill,
    boothEmptyStroke: FLOORPLAN.boothEmptyStroke,
  },
} as const;

export const FONTS = APP_FONTS;
export const SPACING = { xs: 4, sm: 8, md: APP_SPACING.md, xl: APP_SPACING.xl } as const;
export const RADIUS = { xs: 6, sm: APP_RADIUS.sm, md: 14, xl: 28, full: APP_RADIUS.pill } as const;
export const TEXT = {
  label: { fontFamily: APP_FONTS.medium, fontSize: 13, lineHeight: 18, color: APP.muted },
} as const;
export const HIT_TARGET = 44;
export const MOTION = {
  spring: { damping: 18, stiffness: 180, mass: 0.9 },
  springSnappy: { damping: 20, stiffness: 320, mass: 0.7 },
  timing: { duration: 200 },
  timingFast: { duration: 120 },
} as const;

/**
 * De kleur van een masterrichting, voor het bolletje in de filter en de standen
 * die je ermee kleurt. Een richting zonder eigen kleur krijgt grijs en geen geel
 * meer (Glas); in de praktijk heeft elke richting van de jobfair er een.
 */
export function getCategoryColor(categoryId: number | null | undefined): string {
  if (categoryId == null) return APP.muted;
  return FLOORPLAN.categories[categoryId] ?? APP.muted;
}
