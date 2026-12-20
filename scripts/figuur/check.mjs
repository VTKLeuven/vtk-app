// Kijkt de figuur na (`npm run figuur:check`), zoals `spel:check` het spel:
//
// - elk stuk uit het contract (`STUDY_LOOK_ITEMS`) heeft een naam in `catalog.ts`, in beide
//   talen en zonder em-dash;
// - elk stuk is ook echt getekend: een naam die `voxel.ts` niet kent, wordt stil het gewone
//   stuk van zijn deel, en dan zou je in de winkel iets kopen dat er niet is. Per deel mag
//   dus hoogstens één naam hetzelfde beeld geven als een onbekende naam (het gewone stuk zelf);
// - elk stuk bouwt zonder fout op elk lichaam, op de uitersten van lengte en postuur, en
//   tekent niets buiten het raster (dat laat `Grid.p` stil vallen);
// - een figuur is bepaald: twee keer bouwen geeft hetzelfde;
// - het figuurtje op straat (`mini.ts`) lukt voor elk stuk;
// - en hoe lang een figuur bouwen duurt.
//
// Gebruik: node scripts/figuur/check.mjs
process.env.FIGUUR_TAAL = 'check';
await import('./laden.mjs');
const { Buffer } = await import('node:buffer');

const { STUDY_LOOK_ITEMS, STUDY_LOOK_DEFAULT } = await import('../../src/api/contract.ts');
const { buildFigure, renderFigure, Grid } = await import('../../src/avatar/voxel.ts');

// Wat buiten het raster getekend wordt, laat `Grid.p` stil vallen; hier wordt het geteld.
let outside = 0;
const paint = Grid.prototype.p;
Grid.prototype.p = function (x, y, z, c) {
  if (!this.ok(x, y, z) && (typeof c === 'function' ? c(x, y, z) : c)) outside += 1;
  return paint.call(this, x, y, z, c);
};
const { LABELS } = await import('../../src/avatar/catalog.ts');
const { miniColors } = await import('../../src/avatar/mini.ts');

const problems = [];
const fail = (message) => problems.push(message);
const base = { ...STUDY_LOOK_DEFAULT, extras: [] };
const UNKNOWN = '__onbekend__';
const NULLABLE = new Set(['beard', 'glasses', 'head']);

const withItem = (part, name, look = base) => (part === 'extras' ? { ...look, extras: name === null ? [] : [name] } : { ...look, [part]: name });
/** Een vingerafdruk van de figuur van voren en van achteren, zodat ook een rugzak telt. */
const print = (look) => [0, 2].map((turns) => Buffer.from(renderFigure(look, 'figuur', turns).d).toString('base64')).join('|');

// ── Wat in stukken/ staat, staat ook in het contract, met dezelfde prijs ──
const STUKKEN = {
  hair: null,
  beard: '../../src/avatar/stukken/baard.ts',
  glasses: '../../src/avatar/stukken/bril.ts',
  top: '../../src/avatar/stukken/top.ts',
  bottom: '../../src/avatar/stukken/onder.ts',
  shoes: '../../src/avatar/stukken/schoenen.ts',
  head: '../../src/avatar/stukken/hoofd.ts',
  extras: '../../src/avatar/stukken/extra.ts',
};
for (const [part, file] of Object.entries(STUKKEN)) {
  if (!file) continue;
  const { NAMEN } = await import(file);
  for (const [name, naam] of Object.entries(NAMEN)) {
    const price = STUDY_LOOK_ITEMS[part]?.[name];
    if (price === undefined) fail(`${part}.${name}: staat in stukken/ maar niet in het contract`);
    else if (price !== naam.prijs) fail(`${part}.${name}: kost ${naam.prijs} in stukken/ en ${price} in het contract`);
    if (part === 'extras' && !naam.plaats) fail(`extras.${name}: geen plaats`);
  }
}

// ── Namen ──
for (const [part, items] of Object.entries(STUDY_LOOK_ITEMS))
  for (const name of Object.keys(items)) {
    const label = LABELS[part]?.[name];
    if (!label?.name) fail(`${part}.${name}: geen naam in catalog.ts`);
  }
for (const bad of globalThis.__figuurTaal ?? []) fail(`tekst niet in beide talen of met em-dash: ${bad}`);

// ── Elk stuk getekend ──
let figures = 0;
for (const [part, items] of Object.entries(STUDY_LOOK_ITEMS)) {
  const fallback = print(withItem(part, part === 'extras' ? null : UNKNOWN));
  const empty = NULLABLE.has(part) || part === 'extras' ? print(withItem(part, null)) : null;
  const same = [];
  const blank = [];
  for (const name of Object.keys(items)) {
    const shot = print(withItem(part, name));
    figures += 1;
    if (shot === empty) blank.push(name);
    else if (shot === fallback) same.push(name);
  }
  if (blank.length > 0) fail(`${part}: ${blank.join(', ')} ${blank.length === 1 ? 'tekent' : 'tekenen'} niets; niet getekend in voxel.ts?`);
  if (same.length > 1) fail(`${part}: ${same.join(', ')} zien eruit als een onbekende naam; niet getekend in voxel.ts?`);
}

// ── Op elk lichaam, binnen het raster ──
const SHAPES = [];
for (const body of ['man', 'vrouw', 'neutraal'])
  for (const height of [0, 3])
    for (const build of [0, 3]) SHAPES.push({ body, height, build, muscles: build === 3 ? 2 : 0 });
let built = 0;
let spent = 0;
const reported = new Set();
for (const [part, items] of Object.entries(STUDY_LOOK_ITEMS))
  for (const name of Object.keys(items))
    for (const shape of SHAPES) {
      const look = withItem(part, name, { ...base, ...shape });
      const label = `${part}.${name} op ${shape.body} h${shape.height} b${shape.build}`;
      try {
        outside = 0;
        const started = performance.now();
        buildFigure(look);
        spent += performance.now() - started;
        built += 1;
        if (outside > 0 && !reported.has(`${part}.${name}`)) {
          reported.add(`${part}.${name}`);
          fail(`${label}: ${outside} blokjes buiten het raster`);
        }
      } catch (error) {
        fail(`${label}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

// ── Bepaald, en op straat ──
for (const [part, items] of Object.entries(STUDY_LOOK_ITEMS))
  for (const name of Object.keys(items)) {
    const look = withItem(part, name);
    if (print(look) !== print(look)) fail(`${part}.${name}: twee keer bouwen geeft een ander beeld`);
    try {
      const colors = miniColors(look);
      for (const key of ['shoes', 'shins', 'thighs', 'top', 'skin'])
        if (!/^#[0-9a-fA-F]{6}$/.test(colors[key])) fail(`${part}.${name}: op straat geen kleur voor ${key} (${colors[key]})`);
    } catch (error) {
      fail(`${part}.${name} op straat: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

const count = Object.values(STUDY_LOOK_ITEMS).reduce((sum, items) => sum + Object.keys(items).length, 0);
console.log(`${count} stukken, ${figures} beelden, ${built} figuren gebouwd (${(spent / Math.max(1, built)).toFixed(1)} ms per figuur in Node)`);
if (problems.length > 0) {
  console.error(`\n${problems.length} problemen:`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log('De figuur is in orde.');
