import type { AppGameKey } from '../api/contract';
import { IS_EN, t } from '../i18n';
import type { Rng } from './random';

/**
 * De opgaven van de snelle spelletjes (een minuut, vier knoppen). Elk spel heeft
 * een maker die met hetzelfde toeval altijd dezelfde reeks geeft, zodat een
 * vriend bij een uitdaging exact dezelfde opgaven krijgt. `level` is het
 * volgnummer van de opgave: hoe verder, hoe moeilijker.
 */
export type Visual =
  | { type: 'big'; text: string; mono?: boolean }
  | { type: 'resistor'; bands: number[] }
  | { type: 'gate'; gate: GateName; a: number; b: number }
  | { type: 'graph'; fn: GraphKey }
  | { type: 'gears'; teeth: number[]; rpm: number }
  | { type: 'lever'; weight: number; left: number; right: number };

export type Round = { prompt: string; visual: Visual; options: string[]; answer: number };

export type RoundMaker = (rng: Rng, level: number) => Round;

/** Een getal zoals je het schrijft: 2,5 in het Nederlands, 2.5 in het Engels. */
export function fmt(value: number): string {
  const clean = Number(value.toPrecision(10));
  // Grote getallen in groepjes van drie (40 000 000), anders tel je nullen.
  const [whole, fraction] = String(clean).split('.');
  const grouped = Math.abs(clean) >= 10_000 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f') : whole;
  if (fraction === undefined) return grouped;
  return `${grouped}${IS_EN ? '.' : ','}${fraction}`;
}

/** Het juiste antwoord tussen drie foute, door elkaar. Dubbels vallen weg. */
function choices(rng: Rng, right: string, wrong: string[]): { options: string[]; answer: number } {
  const unique = [...new Set(wrong.filter((option) => option !== right))].slice(0, 3);
  // Te weinig verschillende foute: vul aan met iets dat er zeker naast zit.
  let pad = 1;
  while (unique.length < 3) {
    const extra = `${right}${'′'.repeat(pad)}`;
    if (!unique.includes(extra)) unique.push(extra);
    pad += 1;
  }
  const options = rng.shuffle([right, ...unique]);
  return { options, answer: options.indexOf(right) };
}

function nearbyNumbers(rng: Rng, value: number, spread: number): number[] {
  const out = new Set<number>();
  const steps = [1, -1, 2, -2, 10, -10, spread, -spread];
  while (out.size < 6) {
    const step = rng.pick(steps);
    const candidate = value + step;
    if (candidate !== value && candidate >= 0) out.add(candidate);
    if (out.size < 6 && rng.next() < 0.2) out.add(value + rng.int(3, 30));
  }
  return rng.shuffle([...out]);
}

// ── Hoofdrekenen ──────────────────────────────────────────────────────────────

const rekenen: RoundMaker = (rng, level) => {
  const hard = Math.min(level, 20);
  const op = rng.pick(level < 4 ? ['+', '−'] : ['+', '−', '×', '÷']);
  let a: number;
  let b: number;
  let right: number;
  if (op === '+') {
    a = rng.int(5, 20 + hard * 10);
    b = rng.int(5, 20 + hard * 10);
    right = a + b;
  } else if (op === '−') {
    a = rng.int(20, 40 + hard * 10);
    b = rng.int(5, a);
    right = a - b;
  } else if (op === '×') {
    a = rng.int(2, 9 + Math.floor(hard / 2));
    b = rng.int(2, 12 + hard);
    right = a * b;
  } else {
    b = rng.int(2, 9 + Math.floor(hard / 3));
    right = rng.int(2, 12 + hard);
    a = b * right;
  }
  const wrong = nearbyNumbers(rng, right, op === '×' ? a : 10).map(String);
  return { prompt: t('Hoeveel is het?', 'What is it?'), visual: { type: 'big', text: `${a} ${op} ${b}` }, ...choices(rng, String(right), wrong) };
};

// ── Eenheden ──────────────────────────────────────────────────────────────────

/** Een grootheid met haar eenheden en hun macht van tien tegenover de basis. */
const SCALES: { units: [string, number][] }[] = [
  { units: [['km', 3], ['m', 0], ['cm', -2], ['mm', -3], ['µm', -6]] },
  { units: [['kg', 3], ['g', 0], ['mg', -3]] },
  { units: [['l', 0], ['dl', -1], ['cl', -2], ['ml', -3]] },
  { units: [['MW', 6], ['kW', 3], ['W', 0], ['mW', -3]] },
  { units: [['GHz', 9], ['MHz', 6], ['kHz', 3], ['Hz', 0]] },
  { units: [['s', 0], ['ms', -3], ['µs', -6], ['ns', -9]] },
  { units: [['MPa', 6], ['kPa', 3], ['Pa', 0]] },
  { units: [['kV', 3], ['V', 0], ['mV', -3]] },
  { units: [['A', 0], ['mA', -3], ['µA', -6]] },
  { units: [['MΩ', 6], ['kΩ', 3], ['Ω', 0]] },
  { units: [['m²', 0], ['dm²', -2], ['cm²', -4], ['mm²', -6]] },
  { units: [['m³', 0], ['dm³', -3], ['cm³', -6]] },
];

const VALUES = [1, 2, 2.5, 3, 4, 5, 7.5, 8, 12, 15, 25, 40, 75, 120, 250, 500];

const eenheden: RoundMaker = (rng, level) => {
  const scale = rng.pick(SCALES);
  const from = rng.int(0, scale.units.length - 1);
  const [fromUnit, fromPower] = scale.units[from];
  // Niet verder dan zes nullen: 40 km in µm is geen hoofdrekenen meer, maar tellen.
  const targets = scale.units.filter(([, power], index) => index !== from && Math.abs(power - fromPower) <= 6);
  const [toUnit, toPower] = rng.pick(targets);
  const value = level < 5 ? rng.pick(VALUES.slice(0, 8)) : rng.pick(VALUES);
  const shift = fromPower - toPower;
  const right = value * 10 ** shift;
  const wrong = [shift + 1, shift - 1, -shift, shift + 3, shift - 3, shift + 2, shift - 2]
    .filter((power) => power !== shift && power >= -6 && power <= 9)
    .map((power) => `${fmt(value * 10 ** power)} ${toUnit}`);
  return {
    prompt: t(`Hoeveel ${toUnit} is dat?`, `How many ${toUnit} is that?`),
    visual: { type: 'big', text: `${fmt(value)} ${fromUnit}` },
    ...choices(rng, `${fmt(right)} ${toUnit}`, rng.shuffle(wrong)),
  };
};

// ── Kleurcode ─────────────────────────────────────────────────────────────────

export function ohmText(value: number): string {
  if (value >= 1_000_000) return `${fmt(value / 1_000_000)} MΩ`;
  if (value >= 1000) return `${fmt(value / 1000)} kΩ`;
  return `${fmt(value)} Ω`;
}

const weerstand: RoundMaker = (rng) => {
  const first = rng.int(1, 9);
  const second = rng.int(0, 9);
  const multiplier = rng.int(0, 5);
  const value = (first * 10 + second) * 10 ** multiplier;
  const wrong = [value * 10, value / 10, (second * 10 + first) * 10 ** multiplier, value * 100, (first * 10 + second) * 10 ** (5 - multiplier)]
    .filter((candidate) => candidate >= 1)
    .map(ohmText);
  return {
    prompt: t('Welke waarde heeft deze weerstand?', "What's this resistor's value?"),
    visual: { type: 'resistor', bands: [first, second, multiplier] },
    ...choices(rng, ohmText(value), rng.shuffle(wrong)),
  };
};

// ── Logica ────────────────────────────────────────────────────────────────────

export type GateName = 'AND' | 'OR' | 'XOR' | 'NAND' | 'NOR' | 'XNOR';
const GATES: Record<GateName, (a: number, b: number) => number> = {
  AND: (a, b) => a & b,
  OR: (a, b) => a | b,
  XOR: (a, b) => a ^ b,
  NAND: (a, b) => 1 - (a & b),
  NOR: (a, b) => 1 - (a | b),
  XNOR: (a, b) => 1 - (a ^ b),
};

const poorten: RoundMaker = (rng, level) => {
  const pool: GateName[] = level < 5 ? ['AND', 'OR', 'XOR'] : ['AND', 'OR', 'XOR', 'NAND', 'NOR', 'XNOR'];
  const gate = rng.pick(pool);
  const a = rng.int(0, 1);
  const b = rng.int(0, 1);
  const right = GATES[gate](a, b);
  return {
    prompt: t('Wat komt eruit?', 'What comes out?'),
    visual: { type: 'gate', gate, a, b },
    options: ['0', '1'],
    answer: right,
  };
};

// ── Binair ────────────────────────────────────────────────────────────────────

const binair: RoundMaker = (rng, level) => {
  const bits = Math.min(8, 3 + Math.floor(level / 3));
  // Het hoogste bit staat altijd aan, zodat "1" of "10" niet voorkomt.
  const value = rng.int(2 ** (bits - 1), 2 ** bits - 1);
  const wrong = [value + 1, value - 1, value + 2, value ^ 1, value ^ 2, value + 8, value * 2]
    .filter((candidate) => candidate > 0 && candidate !== value)
    .map(String);
  return {
    prompt: t('Hoeveel is dit in het decimaal?', "What's this in decimal?"),
    visual: { type: 'big', text: value.toString(2), mono: true },
    ...choices(rng, String(value), rng.shuffle(wrong)),
  };
};

// ── Elementen ─────────────────────────────────────────────────────────────────

/** Symbool, Nederlandse naam, Engelse naam. De gewone uit het eerste jaar eerst. */
const ELEMENTS: [string, string, string][] = [
  ['H', 'waterstof', 'hydrogen'], ['He', 'helium', 'helium'], ['Li', 'lithium', 'lithium'], ['C', 'koolstof', 'carbon'],
  ['N', 'stikstof', 'nitrogen'], ['O', 'zuurstof', 'oxygen'], ['F', 'fluor', 'fluorine'], ['Ne', 'neon', 'neon'],
  ['Na', 'natrium', 'sodium'], ['Mg', 'magnesium', 'magnesium'], ['Al', 'aluminium', 'aluminium'], ['Si', 'silicium', 'silicon'],
  ['P', 'fosfor', 'phosphorus'], ['S', 'zwavel', 'sulfur'], ['Cl', 'chloor', 'chlorine'], ['Ar', 'argon', 'argon'],
  ['K', 'kalium', 'potassium'], ['Ca', 'calcium', 'calcium'], ['Fe', 'ijzer', 'iron'], ['Cu', 'koper', 'copper'],
  ['Zn', 'zink', 'zinc'], ['Ag', 'zilver', 'silver'], ['Au', 'goud', 'gold'], ['Hg', 'kwik', 'mercury'],
  ['Pb', 'lood', 'lead'], ['Sn', 'tin', 'tin'], ['U', 'uranium', 'uranium'], ['Ni', 'nikkel', 'nickel'],
  ['Co', 'kobalt', 'cobalt'], ['Cr', 'chroom', 'chromium'], ['Mn', 'mangaan', 'manganese'], ['Ti', 'titanium', 'titanium'],
  ['W', 'wolfraam', 'tungsten'], ['Pt', 'platina', 'platinum'], ['I', 'jood', 'iodine'], ['Br', 'broom', 'bromine'],
  ['B', 'boor', 'boron'], ['Be', 'beryllium', 'beryllium'], ['Ga', 'gallium', 'gallium'], ['Ge', 'germanium', 'germanium'],
  ['As', 'arseen', 'arsenic'], ['Se', 'seleen', 'selenium'], ['Kr', 'krypton', 'krypton'], ['Xe', 'xenon', 'xenon'],
  ['Rn', 'radon', 'radon'], ['Sr', 'strontium', 'strontium'], ['Ba', 'barium', 'barium'], ['Cs', 'cesium', 'caesium'],
  ['Sb', 'antimoon', 'antimony'], ['Bi', 'bismut', 'bismuth'], ['Cd', 'cadmium', 'cadmium'], ['Pd', 'palladium', 'palladium'],
  ['Os', 'osmium', 'osmium'], ['Ir', 'iridium', 'iridium'], ['Nd', 'neodymium', 'neodymium'], ['Pu', 'plutonium', 'plutonium'],
];

const elementen: RoundMaker = (rng, level) => {
  const pool = ELEMENTS.slice(0, Math.min(ELEMENTS.length, 24 + level * 2));
  const index = rng.int(0, pool.length - 1);
  const [symbol, nl, en] = pool[index];
  const name = (row: [string, string, string]) => (IS_EN ? row[2] : row[1]);
  // Lijkt het symbool erop (zelfde beginletter), dan is het een betere valstrik.
  const similar = ELEMENTS.filter((row) => row[0] !== symbol && row[0][0] === symbol[0]);
  const rest = rng.shuffle(ELEMENTS.filter((row) => row[0] !== symbol));
  const wrong = [...rng.shuffle(similar), ...rest].map(name);
  return {
    prompt: t('Welk element is dit?', 'Which element is this?'),
    visual: { type: 'big', text: symbol },
    ...choices(rng, IS_EN ? en : nl, wrong),
  };
};

// ── Grafieken ─────────────────────────────────────────────────────────────────

export type GraphKey = 'x2' | 'x3' | 'sqrt' | 'inv' | 'exp' | 'ln' | 'sin' | 'cos' | 'abs' | 'negx2' | 'lin' | 'tan' | 'exp-' | 'step';

export const GRAPHS: Record<GraphKey, { label: string; f: (x: number) => number }> = {
  x2: { label: 'x²', f: (x) => x * x },
  x3: { label: 'x³', f: (x) => x ** 3 },
  sqrt: { label: '√x', f: (x) => (x >= 0 ? Math.sqrt(x) : Number.NaN) },
  inv: { label: '1/x', f: (x) => (Math.abs(x) < 0.02 ? Number.NaN : 1 / x) },
  exp: { label: 'eˣ', f: (x) => Math.exp(x) },
  'exp-': { label: 'e⁻ˣ', f: (x) => Math.exp(-x) },
  ln: { label: 'ln x', f: (x) => (x > 0 ? Math.log(x) : Number.NaN) },
  sin: { label: 'sin x', f: (x) => Math.sin(x) },
  cos: { label: 'cos x', f: (x) => Math.cos(x) },
  abs: { label: '|x|', f: (x) => Math.abs(x) },
  negx2: { label: '−x²', f: (x) => -x * x },
  lin: { label: '2x − 1', f: (x) => 2 * x - 1 },
  tan: { label: 'tan x', f: (x) => Math.tan(x) },
  step: { label: '⌊x⌋', f: (x) => Math.floor(x) },
};

const grafiek: RoundMaker = (rng) => {
  const keys = Object.keys(GRAPHS) as GraphKey[];
  const fn = rng.pick(keys);
  const wrong = rng.shuffle(keys.filter((key) => key !== fn)).map((key) => GRAPHS[key].label);
  return {
    prompt: t('Welke functie zie je?', 'Which function is this?'),
    visual: { type: 'graph', fn },
    ...choices(rng, GRAPHS[fn].label, wrong),
  };
};

// ── Tandwielen ────────────────────────────────────────────────────────────────

const TEETH = [10, 12, 15, 20, 24, 30, 36, 40, 45, 60];
const RPM = [60, 90, 120, 180, 240, 300, 360, 600, 900, 1200];

const tandwielen: RoundMaker = (rng, level) => {
  // Zoek een combinatie die op een geheel toerental uitkomt.
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const count = level < 6 ? 2 : rng.int(2, 3);
    const teeth = Array.from({ length: count }, () => rng.pick(TEETH));
    const rpm = rng.pick(RPM);
    const first = teeth[0];
    const last = teeth[teeth.length - 1];
    // Even veel tanden vooraan en achteraan: dan doet de middelste niets en is het te makkelijk.
    if (first === last) continue;
    const right = (rpm * first) / last;
    if (!Number.isInteger(right)) continue;
    const wrong = [(rpm * last) / first, rpm, right * 2, right / 2, right * 3, right + 60, rpm * 2]
      .filter((value) => Number.isFinite(value) && value > 0)
      .map((value) => `${fmt(Math.round(value * 10) / 10)} tpm`);
    return {
      prompt: t('Hoe snel draait het laatste wiel?', 'How fast does the last gear turn?'),
      visual: { type: 'gears', teeth, rpm },
      ...choices(rng, `${fmt(right)} tpm`, wrong),
    };
  }
  return { prompt: '', visual: { type: 'gears', teeth: [20, 10], rpm: 60 }, ...choices(rng, '120 tpm', ['30 tpm', '60 tpm', '240 tpm']) };
};

// ── Hefboom ───────────────────────────────────────────────────────────────────

const hefboom: RoundMaker = (rng, level) => {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const left = rng.int(1, 6);
    const right = rng.int(1, 6);
    // Even ver aan beide kanten is geen rekenwerk.
    if (left === right) continue;
    const weight = rng.int(1, 12) * (level < 4 ? 1 : 2);
    const answer = (weight * left) / right;
    if (!Number.isInteger(answer)) continue;
    const wrong = [(weight * right) / left, weight, answer * 2, answer + left, Math.abs(answer - right), answer * 3, answer + 1, answer + 2, weight * 2]
      .filter((value) => Number.isFinite(value) && value > 0)
      .map((value) => `${fmt(Math.round(value * 10) / 10)} kg`);
    return {
      prompt: t('Hoeveel moet er rechts hangen?', 'How much has to hang on the right?'),
      visual: { type: 'lever', weight, left, right },
      ...choices(rng, `${fmt(answer)} kg`, wrong),
    };
  }
  return { prompt: '', visual: { type: 'lever', weight: 2, left: 2, right: 1 }, ...choices(rng, '4 kg', ['1 kg', '2 kg', '8 kg']) };
};

export const ROUND_MAKERS: Partial<Record<AppGameKey, RoundMaker>> = {
  rekenen,
  eenheden,
  weerstand,
  poorten,
  binair,
  elementen,
  grafiek,
  tandwielen,
  hefboom,
};
