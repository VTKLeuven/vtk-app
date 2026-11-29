#!/usr/bin/env node
/**
 * Bewaakt de regels van Glas (eind november 2026; regel 8 in AGENTS.md).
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
 *
 * Draaien: `npm run glas:check`. Met `--strikt` (zoals in `npm run check`)
 * faalt het bij elke overtreding; zonder geeft het enkel een rapport.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const strikt = process.argv.includes('--strikt');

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

function bestanden(dir) {
  const uit = [];
  const loop = (map) => {
    for (const naam of readdirSync(map, { withFileTypes: true })) {
      const pad = join(map, naam.name);
      if (naam.isDirectory()) loop(pad);
      else if (/\.(tsx?|mjs|js)$/.test(naam.name)) uit.push(pad);
    }
  };
  if (existsSync(dir)) loop(dir);
  return uit;
}

const meldingen = { geel: [], klein: [], koppen: [], overscroll: [], emdash: [] };
/** Als code, zodat dit bestand zelf er geen bevat. */
const EM_DASH = String.fromCharCode(0x2014);
const geelPatroon = /COLORS\.(yellow|yellowDeep|onYellow)\b|#FFD23F|#EDBD22/i;
const kleinPatroon = /fontSize:\s*(\d+(?:\.\d+)?)\s*[,}\n]/g;
const importPatroon = /import\s*\{([^}]*)\}\s*from\s*['"][^'"]*['"]/g;

for (const pad of [...bestanden(join(root, 'src')), ...bestanden(join(root, 'app')), ...bestanden(join(root, 'scripts'))]) {
  const rel = relative(root, pad);
  const tekst = readFileSync(pad, 'utf8');
  const regels = tekst.split('\n');
  const isScript = rel.startsWith('scripts/');

  regels.forEach((regel, i) => {
    const plek = `${rel}:${i + 1}`;
    if (regel.includes(EM_DASH)) meldingen.emdash.push(plek);
    if (isScript) return;
    if (geelPatroon.test(regel) && !GEEL_TOEGELATEN.has(rel)) meldingen.geel.push(`${plek}  ${regel.trim()}`);
    for (const match of regel.matchAll(kleinPatroon)) {
      if (Number(match[1]) < 11 && !KLEIN_TOEGELATEN.has(rel)) meldingen.klein.push(`${plek}  fontSize ${match[1]}`);
    }
    // Het stijlblok zelf, niet het woord: de wegwijzer gebruikt het voor zijn veegfysica.
    if (/styles\.overscroll\b|\boverscroll:\s*\{/.test(regel)) meldingen.overscroll.push(plek);
  });

  if (isScript) continue;
  for (const match of tekst.matchAll(importPatroon)) {
    const namen = match[1].split(',').map((naam) => naam.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]);
    for (const naam of namen) {
      if (OUDE_KOPPEN.includes(naam)) meldingen.koppen.push(`${rel}  ${naam}`);
    }
  }
}

const titels = {
  geel: 'Interfacegeel buiten de toegelaten plekken',
  klein: 'Tekst onder 11 pt',
  koppen: 'Oude kopcomponenten',
  overscroll: 'Gele overscroll',
  emdash: 'Em-dashes',
};

let totaal = 0;
for (const [sleutel, lijst] of Object.entries(meldingen)) {
  totaal += lijst.length;
  console.log(`${titels[sleutel]}: ${lijst.length}`);
  if (lijst.length > 0 && (strikt || process.argv.includes('--lijst'))) {
    for (const regel of lijst) console.log(`  ${regel}`);
  }
}

if (totaal === 0) {
  console.log('Glas: alles in orde.');
} else if (strikt) {
  console.error(`Glas: ${totaal} overtredingen.`);
  process.exit(1);
} else {
  console.log(`Glas: ${totaal} plekken te doen (rapport; met --lijst zie je ze allemaal).`);
}
