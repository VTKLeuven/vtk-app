// Overzichten van je figuur als PNG, om met het oog na te kijken (de Read-tool toont ze).
//
//   node scripts/figuur/preview.mjs <wat> [map] [opties]
//
// <wat>:
//   <deel>   elk stuk van een deel (hair, top, bottom, shoes, head, glasses, beard, eyes,
//            hairColor, extras), op een man en een vrouw, van voren en van achteren
//   turn     de vier richtingen
//   mini     het figuurtje op straat: vier richtingen, twee passen, dag en nacht
//   look     een of meer figuren naast elkaar (zie --set en --look)
//   body     lengte x postuur, voor de drie lichamen
//
// Opties:
//   --set k=v,k=v       de figuur aanpassen; herhaal --set voor meer figuren naast elkaar
//                        (bv. --set hair=krullen,head=pet,body=vrouw,height=3)
//   --look '{...}'      een figuur als JSON (wat ontbreekt, is de standaard)
//   --only a,b,c        bij een deel enkel deze namen (ook namen die nog niet in het contract staan)
//   --scale 4           pixels per pixel van de figuur
//   --page 12           stukken per pagina bij een deel
//
// Elke PNG komt in <map> (standaard /tmp/figuur); het pad staat in de uitvoer.
import './laden.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const { STUDY_LOOK_ITEMS, STUDY_LOOK_DEFAULT } = await import('../../src/api/contract.ts');
const voxel = await import('../../src/avatar/voxel.ts');
const { pngBytes } = await import('../../src/avatar/png.ts');
const { miniColors, miniPicture } = await import('../../src/avatar/mini.ts');
const { LABELS } = await import('../../src/avatar/catalog.ts');
const { renderFigure, crop, blank, paste, fillRect } = voxel;

// ── Argumenten ────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const what = argv[0];
const positional = [];
const flags = { set: [] };
for (let at = 1; at < argv.length; at += 1) {
  const arg = argv[at];
  if (!arg.startsWith('--')) {
    positional.push(arg);
    continue;
  }
  const name = arg.slice(2);
  const value = argv[++at];
  if (name === 'set') flags.set.push(value);
  else flags[name] = value;
}
if (!what || what === '--help' || what === 'help') {
  console.log('Gebruik: node scripts/figuur/preview.mjs <deel|turn|mini|look|body> [map] [--set k=v,...] [--only a,b] [--scale 4]');
  process.exit(what ? 0 : 1);
}
const dir = positional[0] ?? '/tmp/figuur';
mkdirSync(dir, { recursive: true });
const scale = Number(flags.scale ?? 4);

const NUMBERS = ['height', 'build', 'muscles', 'skin', 'brows', 'nose', 'mouth', 'jaw', 'freckles'];
function lookFrom(spec) {
  const look = { ...STUDY_LOOK_DEFAULT, extras: [] };
  if (!spec) return look;
  for (const pair of spec.split(',')) {
    const [key, value] = pair.split('=');
    if (key === 'extras') look.extras = value ? value.split('+') : [];
    else if (NUMBERS.includes(key)) look[key] = Number(value);
    else look[key] = value === 'null' ? null : value;
  }
  return look;
}
const base = flags.look ? { ...STUDY_LOOK_DEFAULT, ...JSON.parse(flags.look) } : lookFrom(flags.set[0]);

// ── Een vel met tegels ─────────────────────────────────────────────────────
const BG = '#D3E4F2';
const PAD = 6;
// Een lettertje van 3 bij 5, genoeg voor namen en cijfers.
const FONT = {
  a: '010101111101101', b: '110101110101110', c: '011100100100011', d: '110101101101110', e: '111100110100111',
  f: '111100110100100', g: '011100101101011', h: '101101111101101', i: '111010010010111', j: '001001001101010',
  k: '101101110101101', l: '100100100100111', m: '101111111101101', n: '110101101101101', o: '010101101101010',
  p: '110101110100100', q: '010101101011001', r: '110101110101101', s: '011100010001110', t: '111010010010010',
  u: '101101101101111', v: '101101101101010', w: '101101111111101', x: '101101010101101', y: '101101010010010',
  z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100110101010', 7: '111001010010010', 8: '010101010101010',
  9: '010101011001110', '-': '000000111000000', '_': '000000000000111', '.': '000000000000010', '+': '000010111010000',
};
function text(im, x, y, value, color = '#0E1A36') {
  let at = x;
  for (const char of String(value).toLowerCase()) {
    const glyph = FONT[char];
    if (glyph) for (let i = 0; i < 15; i += 1) if (glyph[i] === '1') fillRect(im, at + (i % 3), y + Math.floor(i / 3), 1, 1, color);
    at += 4;
  }
}
/** Tegels (elk een rij beelden met een opschrift) in een rooster van `columns` breed. */
function sheet(tiles, columns) {
  const cellW = Math.max(...tiles.map((tile) => tile.images.reduce((sum, im) => sum + im.w + PAD, PAD)), 40);
  const cellH = Math.max(...tiles.map((tile) => Math.max(...tile.images.map((im) => im.h)))) + 12 + PAD;
  const rows = Math.ceil(tiles.length / columns);
  const out = blank(columns * cellW, rows * cellH, BG);
  tiles.forEach((tile, index) => {
    const x0 = (index % columns) * cellW;
    const y0 = Math.floor(index / columns) * cellH;
    fillRect(out, x0, y0, cellW, 1, '#B7CDE2');
    fillRect(out, x0, y0, 1, cellH, '#B7CDE2');
    text(out, x0 + 2, y0 + 3, tile.label);
    let x = x0 + PAD;
    for (const im of tile.images) {
      paste(out, im, x, y0 + cellH - im.h - 2);
      x += im.w + PAD;
    }
  });
  return out;
}
function save(name, picture) {
  const file = join(dir, `${name}.png`);
  writeFileSync(file, pngBytes(picture, scale));
  console.log(file);
}

// ── Wat ──────────────────────────────────────────────────────────────────────
if (what in STUDY_LOOK_ITEMS) {
  const part = what;
  // Met --only ook namen die nog niet in het contract staan: zo bekijk je een nieuw stuk voor je het toevoegt.
  const names = flags.only ? flags.only.split(',') : Object.keys(STUDY_LOOK_ITEMS[part]);
  const perPage = Number(flags.page ?? 12);
  const tiles = names.map((name) => {
    const images = [];
    for (const body of ['man', 'vrouw']) {
      const look = { ...base, body };
      if (part === 'extras') look.extras = [name];
      else look[part] = name;
      images.push(crop(renderFigure(look, 'figuur', 0), 1));
      images.push(crop(renderFigure(look, 'figuur', 2), 1));
    }
    const label = LABELS[part]?.[name]?.name ?? '';
    return { label: `${name} ${label}`.slice(0, 40), images };
  });
  for (let page = 0; page * perPage < tiles.length; page += 1) save(`${part}-${page + 1}`, sheet(tiles.slice(page * perPage, (page + 1) * perPage), 3));
} else if (what === 'turn') {
  const looks = flags.set.length > 0 ? flags.set.map(lookFrom) : [base];
  save('turn', sheet(looks.map((look, index) => ({ label: `figuur ${index + 1}`, images: [0, 3, 2, 1].map((turns) => crop(renderFigure(look, 'figuur', turns), 1)) })), 1));
} else if (what === 'mini') {
  const looks = flags.set.length > 0 ? flags.set.map(lookFrom) : [base];
  const tiles = [];
  for (const [index, look] of looks.entries()) {
    const colors = miniColors(look);
    for (const dusk of [0, 0.5, 1]) {
      const images = [crop(renderFigure(look, 'figuur', 0), 1)];
      for (const frame of [0, 1]) for (const heading of ['x+', 'y+', 'x-', 'y-']) images.push(miniPicture(colors, heading, frame, dusk));
      tiles.push({ label: `figuur ${index + 1} dusk ${dusk}`, images });
    }
  }
  save('mini', sheet(tiles, 1));
} else if (what === 'look') {
  const looks = flags.set.length > 0 ? flags.set.map(lookFrom) : [base];
  save('look', sheet(looks.map((look, index) => ({ label: `${index + 1}`, images: [crop(renderFigure(look, 'figuur', 0), 1), crop(renderFigure(look, 'portret'), 1)] })), Math.min(4, looks.length)));
} else if (what === 'body') {
  const tiles = [];
  for (const body of ['man', 'vrouw', 'neutraal'])
    for (const height of [0, 3]) tiles.push({ label: `${body} h${height}`, images: [0, 1, 2, 3].map((build) => crop(renderFigure({ ...base, body, height, build }, 'figuur', 0), 1)) });
  save('body', sheet(tiles, 2));
} else {
  console.error(`Onbekend: ${what}`);
  process.exit(1);
}
