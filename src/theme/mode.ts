import { Dimensions } from 'react-native';

import { restartApp } from '../restart';
import { getPref, setPref } from '../storage';

/**
 * Het thema, zoals gekozen bij de eerste start of onder Meer.
 *
 * - `light` (standaard): papier met de gele kop, zoals de site.
 * - `navy` (eind november 2026): hetzelfde papier, maar de kop is navy met de
 *   titel in het wit en geel als accent voor wat je kiest. Enkel de kop en de
 *   tabbalk verschillen van `light`; zie `HEAD` in `tokens.ts`.
 * - `dark`: richting D, "OLED zwart".
 *
 * **Standaard licht, en niet de instelling van het toestel.** De app volgt de
 * site, en die is licht; navy en donker zijn een keuze die je zelf maakt.
 *
 * **Op een computer of tablet bestaat geel niet** (23 december 2026, op vraag van de
 * gebruiker): naast de navy zijbalk vloekte een gele kop. Wie er geel heeft staan,
 * krijgt daar navy; de keuze zelf blijft bewaard zoals ze is.
 *
 * Het thema ligt vast zodra de app start: `tokens.ts` leest het bij het laden,
 * en elke `StyleSheet.create` in de app neemt op dat moment zijn kleuren over.
 * Wisselen kan dus enkel door de app te herladen (`applyTheme`). Dat is een
 * bewuste ruil: de honderd stijlbladen omschrijven naar hooks om een knop zonder
 * herstart te laten werken, was het niet waard.
 */
export type ThemeMode = 'light' | 'navy' | 'dark';

const KEY = 'theme';

/**
 * Een computer of tablet: de kortste kant van het scherm zelf, niet van het venster. Zo
 * wisselt de kleur niet als je het venster versmalt, en blijft een gekantelde telefoon geel.
 */
const { width, height } = Dimensions.get('screen');
export const BIG_SCREEN = Math.min(width, height) >= 600;

function readTheme(): ThemeMode {
  const stored = getPref(KEY);
  if (stored === 'dark' || stored === 'navy') return stored;
  return BIG_SCREEN ? 'navy' : 'light';
}

export const THEME: ThemeMode = readTheme();
/** De thema's waaruit je op dit toestel kiest. */
export const THEME_MODES: readonly ThemeMode[] = BIG_SCREEN ? ['navy', 'dark'] : ['light', 'navy', 'dark'];
export const IS_DARK = THEME === 'dark';
export const IS_NAVY = THEME === 'navy';

/**
 * Bewaart het thema zonder te herladen, voor wie nog iets anders vastlegt voor de
 * herstart (de eerste start kiest taal en kleur samen).
 */
export function storeTheme(next: ThemeMode): void {
  setPref(KEY, next);
}

/** Bewaart het thema en herlaadt de app, zodat elk scherm in de nieuwe kleuren opent. */
export async function applyTheme(next: ThemeMode): Promise<void> {
  if (next === THEME) return;
  setPref(KEY, next);
  await restartApp();
}
