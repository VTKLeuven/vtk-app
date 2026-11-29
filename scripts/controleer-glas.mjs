#!/usr/bin/env node
/**
 * Een rapport van de regels van Glas over de hele app (eind november 2026; regel
 * 8 in AGENTS.md). De regels zelf staan in `glas-regels.cjs`; in `npm run lint`
 * zitten ze als ESLint-regel `glas/regels` en falen ze daar. Dit script telt ze
 * enkel, handig na een grote omzetting.
 *
 * Draaien: `node scripts/controleer-glas.mjs` (de aantallen), met `--lijst` elke
 * plek, met `--strikt` faalt het bij een overtreding.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { controleer } = require('./glas-regels.cjs');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const strikt = process.argv.includes('--strikt');
const lijst = strikt || process.argv.includes('--lijst');

function bestanden(dir) {
  const uit = [];
  const loop = (map) => {
    for (const naam of readdirSync(map, { withFileTypes: true })) {
      const pad = join(map, naam.name);
      if (naam.isDirectory()) loop(pad);
      else if (/\.(tsx?|mjs|cjs|js)$/.test(naam.name)) uit.push(pad);
    }
  };
  if (existsSync(dir)) loop(dir);
  return uit;
}

const titels = {
  geel: 'Interfacegeel buiten de toegelaten plekken',
  klein: 'Tekst onder 11 pt',
  koppen: 'Oude kopcomponenten',
  overscroll: 'Gele overscroll',
  emdash: 'Em-dashes',
};
const meldingen = Object.fromEntries(Object.keys(titels).map((soort) => [soort, []]));

for (const pad of [...bestanden(join(root, 'src')), ...bestanden(join(root, 'app')), ...bestanden(join(root, 'scripts'))]) {
  const rel = relative(root, pad).split(sep).join('/');
  const regels = readFileSync(pad, 'utf8');
  const tekst = regels.split('\n');
  for (const fout of controleer(rel, regels)) {
    meldingen[fout.soort].push(`${rel}:${fout.regel}  ${tekst[fout.regel - 1].trim()}`);
  }
}

let totaal = 0;
for (const [soort, plekken] of Object.entries(meldingen)) {
  totaal += plekken.length;
  console.log(`${titels[soort]}: ${plekken.length}`);
  if (plekken.length > 0 && lijst) for (const plek of plekken) console.log(`  ${plek}`);
}

if (totaal === 0) {
  console.log('Glas: alles in orde.');
} else if (strikt) {
  console.error(`Glas: ${totaal} overtredingen.`);
  process.exit(1);
} else {
  console.log(`Glas: ${totaal} plekken te doen (met --lijst zie je ze allemaal).`);
}
