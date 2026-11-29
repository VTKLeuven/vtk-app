/**
 * De regels van Glas (eind november 2026; regel 8 in AGENTS.md), als één functie
 * die een bestand nakijkt. Twee plaatsen gebruiken ze:
 *
 * - de ESLint-regel `glas/regels` (`scripts/eslint-glas.cjs`), die in
 *   `npm run lint` en dus in `npm run check` en de CI faalt;
 * - het rapport `node scripts/controleer-glas.mjs`, dat alles in één keer telt.
 *
 * Wat een mens bij een review makkelijk mist, omdat het per bestand klopt en pas
 * over de hele app heen fout loopt:
 *
 * 1. **Geel enkel waar het mag.** Interfacegeel (`COLORS.yellow`, `yellowDeep`,
 *    `onYellow`, de hex zelf) staat enkel in de bestanden hieronder: de tokens,
 *    de illustraties die geel zijn (muntjes, skyline), het camerabeeld van de
 *    scanner en de agenda van Transport. De merkkaart en de prominente knop
 *    gebruiken de rollen `brand*`, en die mogen overal.
 * 2. **Niets onder 11 pt**, behalve in de agenda van Transport (die moet gelijk
 *    blijven aan logistiek.vtk.be).
 * 3. **Geen oude koppen meer** (`PageHead`, `YellowHead`, `HeadScroll`, ...).
 * 4. **Geen gele overscroll** meer: een kop op papier heeft er geen nodig.
 * 5. **Geen em-dashes**, ook niet in commentaar (CLAUDE.md).
 */

/** Waar interfacegeel mag staan, met de reden. */
const GEEL_TOEGELATEN = new Map([
  ['src/theme/tokens.ts', 'de tokens zelf'],
  ['src/components/RewardCoins.tsx', 'de muntjes zijn een illustratie'],
  ['src/screens/bonnetjes.tsx', 'de stapbollen horen bij de muntjes'],
  ['src/components/Skyline.tsx', 'de skyline is een illustratie'],
  ['src/components/skylineShapes.ts', 'de skyline is een illustratie'],
  ['src/components/QrScanner.tsx', 'het richtkader op het camerabeeld'],
  ['src/screens/scan/[eventId].tsx', 'het camerabeeld van de scanner'],
  ['src/screens/vervoer.tsx', 'de agenda volgt logistiek.vtk.be'],
  ['src/push.ts', 'de kleur van het meldingslampje'],
]);

/** Waar tekst onder 11 pt mag staan. */
const KLEIN_TOEGELATEN = new Set(['src/screens/vervoer.tsx']);

/** De koppen en stukken van voor Glas, die niet meer mogen terugkomen. */
const OUDE_KOPPEN = [
  'PageHead',
  'PhotoHead',
  'HeadButton',
  'YellowHead',
  'YellowHeadButton',
  'YellowSegmented',
  'YellowRoundButton',
  'HeadScroll',
  'useStatusBar',
  'ModeBar',
  'ToolbarButton',
  'CARD_SHADOW',
  'PatternBand',
  'MarginRegister',
];

/** Als code, zodat dit bestand zelf er geen bevat. */
const EM_DASH = String.fromCharCode(0x2014);
const GEEL = /COLORS\.(yellow|yellowDeep|onYellow)\b|#FFD23F|#EDBD22/i;
const KLEIN = /fontSize:\s*(\d+(?:\.\d+)?)\s*[,}\n]/g;
const IMPORT = /import\s*\{([^}]*)\}\s*from\s*['"][^'"]*['"]/g;
// Het stijlblok zelf, niet het woord: de wegwijzer gebruikt het voor zijn veegfysica.
const OVERSCROLL = /styles\.overscroll\b|\boverscroll:\s*\{/;

/**
 * Kijkt één bestand na. `rel` is het pad vanaf de root van de repo, met `/`.
 * Geeft per overtreding de soort, de regel (vanaf 1) en een bericht.
 */
function controleer(rel, tekst) {
  const uit = [];
  const isScript = rel.startsWith('scripts/');
  tekst.split('\n').forEach((regel, i) => {
    const nummer = i + 1;
    if (regel.includes(EM_DASH)) {
      uit.push({ soort: 'emdash', regel: nummer, bericht: 'Geen em-dash: gebruik een puntkomma, dubbele punt, komma of een losse zin (CLAUDE.md).' });
    }
    if (isScript) return;
    if (GEEL.test(regel) && !GEEL_TOEGELATEN.has(rel)) {
      uit.push({ soort: 'geel', regel: nummer, bericht: 'Geen interfacegeel hier: geel staat enkel op de merkkaart en de prominente knop (`brand*`, regel 8).' });
    }
    for (const match of regel.matchAll(KLEIN)) {
      if (Number(match[1]) < 11 && !KLEIN_TOEGELATEN.has(rel)) {
        uit.push({ soort: 'klein', regel: nummer, bericht: `Tekst van ${match[1]} pt: niets onder 11 pt (TYPE.caption2 is het kleinste).` });
      }
    }
    if (OVERSCROLL.test(regel)) {
      uit.push({ soort: 'overscroll', regel: nummer, bericht: 'Geen gele overscroll meer: de kop staat op papier.' });
    }
  });
  if (!isScript) {
    for (const match of tekst.matchAll(IMPORT)) {
      const nummer = tekst.slice(0, match.index).split('\n').length;
      const namen = match[1].split(',').map((naam) => naam.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]);
      for (const naam of namen) {
        if (OUDE_KOPPEN.includes(naam)) {
          uit.push({ soort: 'koppen', regel: nummer, bericht: `${naam} bestaat niet meer: gebruik GlassScroll, GlassList of NavBar (src/components/head/).` });
        }
      }
    }
  }
  return uit;
}

module.exports = { controleer, GEEL_TOEGELATEN, KLEIN_TOEGELATEN, OUDE_KOPPEN };
