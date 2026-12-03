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
  | { type: 'circuit'; root: LogicNode }
  | { type: 'graph'; fn: GraphKey }
  | { type: 'gears'; teeth: number[]; rpm: number }
  | { type: 'lever'; weight: number; left: number; right: number }
  | { type: 'network'; root: Network }
  | { type: 'matrix'; rows: number[][] }
  | { type: 'pulley'; strands: number; mass: number }
  | { type: 'shape'; cells: Cell[]; tone?: 'violet' | 'blue' };

/**
 * Een opgave. `options` zijn de knoppen; staat er `optionVisuals`, dan toont elke
 * knop die tekening en is de tekst enkel voor de schermlezer.
 */
export type Round = { prompt: string; visual: Visual; options: string[]; answer: number; optionVisuals?: Visual[] };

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

// ── Logica ────────────────────────────────────────────────────────────────────

export type GateName = 'AND' | 'OR' | 'XOR' | 'NAND' | 'NOR' | 'XNOR' | 'NOT';
const GATES: Record<GateName, (inputs: number[]) => number> = {
  AND: ([a, b]) => a & b,
  OR: ([a, b]) => a | b,
  XOR: ([a, b]) => a ^ b,
  NAND: ([a, b]) => 1 - (a & b),
  NOR: ([a, b]) => 1 - (a | b),
  XNOR: ([a, b]) => 1 - (a ^ b),
  NOT: ([a]) => 1 - a,
};

/** Een schakeling als boom: de uitgang is de wortel, de ingangen zijn de bladeren. */
export type LogicNode = { kind: 'in'; name: string; value: number } | { kind: 'gate'; gate: GateName; inputs: LogicNode[] };

export function evaluate(node: LogicNode): number {
  return node.kind === 'in' ? node.value : GATES[node.gate](node.inputs.map(evaluate));
}

/** Hoeveel poorten er na elkaar staan, de uitgang meegeteld. */
export function gateDepth(node: LogicNode): number {
  return node.kind === 'in' ? 0 : 1 + Math.max(...node.inputs.map(gateDepth));
}

/**
 * Een schakeling van `count` poorten, hooguit drie diep (anders past ze niet op
 * een telefoon). Telkens komt er een poort op een vrije ingang; wat op het einde
 * vrij is, wordt een ingang A, B, C, ... van boven naar onder.
 */
function buildCircuit(rng: Rng, count: number, pool: GateName[], allowNot: boolean): LogicNode {
  type Gate = Extract<LogicNode, { kind: 'gate' }>;
  type Slot = { parent: Gate; index: number; depth: number };
  const blank = (): LogicNode => ({ kind: 'in', name: '', value: 0 });
  const make = (not: boolean): Gate => (not ? { kind: 'gate', gate: 'NOT', inputs: [blank()] } : { kind: 'gate', gate: rng.pick(pool), inputs: [blank(), blank()] });
  const root = make(false);
  let slots: Slot[] = root.inputs.map((_, index) => ({ parent: root, index, depth: 1 }));
  for (let placed = 1; placed < count; placed += 1) {
    const open = slots.filter((slot) => slot.depth < 3);
    const slot = rng.pick(open);
    const not = allowNot && slot.parent.gate !== 'NOT' && rng.next() < 0.25;
    const gate = make(not);
    slot.parent.inputs[slot.index] = gate;
    slots = slots.filter((other) => other !== slot).concat(gate.inputs.map((_, index) => ({ parent: gate, index, depth: slot.depth + 1 })));
  }
  // De ingangen een naam en een waarde geven, van boven naar onder.
  let letter = 0;
  const fill = (node: LogicNode): LogicNode => {
    if (node.kind === 'gate') return { ...node, inputs: node.inputs.map(fill) };
    const name = String.fromCharCode(65 + letter);
    letter += 1;
    return { kind: 'in', name, value: rng.int(0, 1) };
  };
  return fill(root);
}

/**
 * Logica: een kleine schakeling van drie poorten, vanaf de zesde opgave vier, met
 * de ingangen gegeven. Wat komt eruit? Een NOT telt mee als poort.
 */
const poorten: RoundMaker = (rng, level) => {
  const pool: GateName[] = level < 3 ? ['AND', 'OR', 'XOR'] : ['AND', 'OR', 'XOR', 'NAND', 'NOR', 'XNOR'];
  const root = buildCircuit(rng, level < 6 ? 3 : 4, pool, level >= 3);
  return {
    prompt: t('Wat komt eruit?', 'What comes out?'),
    visual: { type: 'circuit', root },
    options: ['0', '1'],
    answer: evaluate(root),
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

// ── Vervangweerstand ──────────────────────────────────────────────────────────

/** Een netwerk van weerstanden: één weerstand, of delen in serie of parallel. */
export type Network = { kind: 'r'; ohm: number } | { kind: 'series' | 'parallel'; parts: Network[] };

export function resistance(node: Network): number {
  if (node.kind === 'r') return node.ohm;
  if (node.kind === 'series') return node.parts.reduce((sum, part) => sum + resistance(part), 0);
  return 1 / node.parts.reduce((sum, part) => sum + 1 / resistance(part), 0);
}

/** Wat je uitkomt als je serie en parallel omwisselt: de klassieke fout. */
function swapped(node: Network): Network {
  if (node.kind === 'r') return node;
  return { kind: node.kind === 'series' ? 'parallel' : 'series', parts: node.parts.map(swapped) };
}

function leaves(node: Network): number[] {
  return node.kind === 'r' ? [node.ohm] : node.parts.flatMap(leaves);
}

const OHMS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 24, 30, 40, 60];

export function ohmText(value: number): string {
  if (value >= 1000) return `${fmt(Math.round(value / 100) / 10)} kΩ`;
  return `${fmt(Math.round(value * 10) / 10)} Ω`;
}

/**
 * Vervangweerstand: twee weerstanden, dan drie, dan vier, in serie en parallel.
 * Het zaadje zoekt waarden die op een mooi getal uitkomen (een geheel of een half),
 * zodat het hoofdrekenen blijft.
 */
const netwerk: RoundMaker = (rng, level) => {
  const r = (): Network => ({ kind: 'r', ohm: rng.pick(OHMS) });
  const shapes: (() => Network)[] =
    level < 3
      ? [() => ({ kind: 'parallel', parts: [r(), r()] }), () => ({ kind: 'series', parts: [r(), r()] })]
      : level < 9
        ? [
            () => ({ kind: 'series', parts: [r(), { kind: 'parallel', parts: [r(), r()] }] }),
            () => ({ kind: 'parallel', parts: [{ kind: 'series', parts: [r(), r()] }, r()] }),
            () => ({ kind: 'parallel', parts: [r(), r(), r()] }),
          ]
        : [
            () => ({ kind: 'parallel', parts: [{ kind: 'series', parts: [r(), r()] }, { kind: 'series', parts: [r(), r()] }] }),
            () => ({ kind: 'series', parts: [r(), { kind: 'parallel', parts: [r(), r()] }, r()] }),
            () => ({ kind: 'series', parts: [{ kind: 'parallel', parts: [r(), r()] }, { kind: 'parallel', parts: [r(), r()] }] }),
            () => ({ kind: 'parallel', parts: [{ kind: 'series', parts: [r(), { kind: 'parallel', parts: [r(), r()] }] }, r()] }),
          ];
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const root = rng.pick(shapes)();
    const value = resistance(root);
    // Een geheel of een half, en niet groter dan wat je nog uit je hoofd optelt.
    if (Math.abs(value * 2 - Math.round(value * 2)) > 1e-9 || value > 200) continue;
    const parts = leaves(root);
    const wrong = [
      resistance(swapped(root)),
      parts.reduce((sum, part) => sum + part, 0),
      1 / parts.reduce((sum, part) => sum + 1 / part, 0),
      value * 2,
      value / 2,
      value + Math.min(...parts),
    ].map(ohmText);
    return {
      prompt: t('Hoe groot is de vervangweerstand tussen A en B?', "What's the equivalent resistance between A and B?"),
      visual: { type: 'network', root },
      ...choices(rng, ohmText(value), rng.shuffle(wrong)),
    };
  }
  const root: Network = { kind: 'parallel', parts: [{ kind: 'r', ohm: 6 }, { kind: 'r', ohm: 3 }] };
  return { prompt: '', visual: { type: 'network', root }, ...choices(rng, '2 Ω', ['9 Ω', '4,5 Ω', '3 Ω']) };
};

// ── Afgeleiden ────────────────────────────────────────────────────────────────

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻' };
export const sup = (value: number | string) => [...String(value)].map((char) => SUP[char] ?? char).join('');
/** Een getal met een echt minteken. */
const num = (value: number) => (value < 0 ? `−${-value}` : String(value));
/** `a` voor iets: 1 valt weg, −1 wordt een minteken. */
const coef = (a: number, body: string) => (a === 1 ? body : a === -1 ? `−${body}` : `${num(a)}${body}`);
/** a·xⁿ, netjes: 3x², −x, 5. */
const term = (a: number, n: number) => (n === 0 ? num(a) : coef(a, n === 1 ? 'x' : `x${sup(n)}`));

type Deriv = { f: string; right: string; wrong: string[] };

/**
 * Afgeleiden: eerst machten en de standaardfuncties, dan de kettingregel, vanaf de
 * tiende opgave ook de productregel. De foute antwoorden zijn de fouten die je echt
 * maakt: de factor van de kettingregel vergeten, een minteken kwijt, de macht niet
 * verlaagd.
 */
const afgeleiden: RoundMaker = (rng, level) => {
  const k = rng.int(2, 9);
  const easy: (() => Deriv)[] = [
    () => {
      const a = rng.int(1, 9);
      const n = rng.int(2, 7);
      return { f: term(a, n), right: term(a * n, n - 1), wrong: [term(a * n, n), term(a, n - 1), term(a * (n - 1), n - 1), term(a * n, n + 1)] };
    },
    () => ({ f: `sin(${k}x)`, right: coef(k, `cos(${k}x)`), wrong: [`cos(${k}x)`, coef(-k, `cos(${k}x)`), coef(-k, `sin(${k}x)`)] }),
    () => ({ f: `cos(${k}x)`, right: coef(-k, `sin(${k}x)`), wrong: [coef(k, `sin(${k}x)`), `−sin(${k}x)`, coef(-k, `cos(${k}x)`)] }),
    () => ({ f: `e${sup(k)}ˣ`, right: `${k}e${sup(k)}ˣ`, wrong: [`e${sup(k)}ˣ`, `${k}e${sup(k - 1)}ˣ`, `e${sup(k)}ˣ/${k}`, `${k}x·e${sup(k)}ˣ`] }),
    () => ({ f: `ln(${k}x)`, right: '1/x', wrong: [`${k}/x`, `1/(${k}x)`, `ln(${k})/x`] }),
    () => ({ f: '√x', right: '1/(2√x)', wrong: ['2√x', '1/√x', '√x/2'] }),
    () => ({ f: '1/x', right: '−1/x²', wrong: ['1/x²', 'ln x', '−1/x'] }),
  ];
  const chain: (() => Deriv)[] = [
    () => {
      const a = rng.int(2, 5);
      const b = rng.int(1, 9);
      const n = rng.int(2, 5);
      const inner = `(${a}x + ${b})`;
      const pow = (m: number) => (m === 1 ? inner : `${inner}${sup(m)}`);
      return { f: pow(n), right: coef(n * a, pow(n - 1)), wrong: [coef(n, pow(n - 1)), coef(n * a, pow(n)), coef(a, pow(n - 1)), coef(n * a * a, pow(n - 1))] };
    },
    () => ({ f: 'sin(x²)', right: '2x·cos(x²)', wrong: ['cos(x²)', '2cos(x²)', 'cos(2x)'] }),
    () => ({ f: 'e^(x²)', right: '2x·e^(x²)', wrong: ['e^(x²)', '2e^(x²)', 'x²·e^(x²−1)'] }),
    () => ({ f: 'tan x', right: '1/cos²x', wrong: ['1/sin²x', '−1/cos²x', '−1/sin²x'] }),
    () => ({ f: `ln(x² + ${k})`, right: `2x/(x² + ${k})`, wrong: [`1/(x² + ${k})`, `2x·ln(x² + ${k})`, `1/(2x)`] }),
    () => ({ f: `√(${k}x)`, right: `${k}/(2√(${k}x))`, wrong: [`1/(2√(${k}x))`, `${k}√(${k}x)`, `2√(${k}x)`] }),
  ];
  const product: (() => Deriv)[] = [
    () => ({ f: 'x·eˣ', right: '(x + 1)eˣ', wrong: ['eˣ', 'x·eˣ', '(x − 1)eˣ'] }),
    () => ({ f: 'x·sin x', right: 'sin x + x·cos x', wrong: ['cos x', 'x·cos x', 'sin x − x·cos x'] }),
    () => ({ f: 'x·ln x', right: 'ln x + 1', wrong: ['1/x', 'ln x', 'ln x − 1'] }),
    () => ({ f: 'x²·eˣ', right: '(x² + 2x)eˣ', wrong: ['2x·eˣ', 'x²·eˣ', '(x² − 2x)eˣ'] }),
    () => ({ f: 'sin²x', right: '2sin x·cos x', wrong: ['2sin x', 'cos²x', '−2sin x·cos x'] }),
    () => ({ f: 'sin x·cos x', right: 'cos²x − sin²x', wrong: ['−sin x·cos x', 'cos²x + sin²x', 'sin²x − cos²x'] }),
    () => ({ f: 'eˣ/x', right: '(x − 1)eˣ/x²', wrong: ['eˣ', '(x + 1)eˣ/x²', 'eˣ/x²'] }),
  ];
  const pool = level < 4 ? easy : level < 10 ? [...easy, ...chain, ...chain] : [...easy, ...chain, ...product, ...product];
  const { f, right, wrong } = rng.pick(pool)();
  return {
    prompt: t('Wat is de afgeleide?', "What's the derivative?"),
    visual: { type: 'big', text: `f(x) = ${f}` },
    ...choices(rng, `f′(x) = ${right}`, rng.shuffle(wrong).map((option) => `f′(x) = ${option}`)),
  };
};

// ── Determinant ───────────────────────────────────────────────────────────────

function det(m: number[][]): number {
  if (m.length === 2) return m[0][0] * m[1][1] - m[0][1] * m[1][0];
  return (
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
  );
}

/**
 * Determinant: twee op twee, vanaf de zesde opgave drie op drie met nullen erin,
 * zodat het uit het hoofd lukt als je de juiste rij kiest.
 */
const matrix: RoundMaker = (rng, level) => {
  const size = level < 6 ? 2 : 3;
  const cell = () => (size === 2 ? rng.int(-5, 9) : rng.next() < 0.4 ? 0 : rng.int(-3, 5));
  for (let attempt = 0; ; attempt += 1) {
    const rows = Array.from({ length: size }, () => Array.from({ length: size }, cell));
    const right = det(rows);
    const wrong =
      size === 2
        ? [rows[0][0] * rows[1][1] + rows[0][1] * rows[1][0], -right, rows[0][0] * rows[1][1], right + 1, right - 2]
        : [
            // Het minteken van de middelste term vergeten.
            rows[0][0] * (rows[1][1] * rows[2][2] - rows[1][2] * rows[2][1]) +
              rows[0][1] * (rows[1][0] * rows[2][2] - rows[1][2] * rows[2][0]) +
              rows[0][2] * (rows[1][0] * rows[2][1] - rows[1][1] * rows[2][0]),
            -right,
            right + 2,
            right - 1,
            rows[0][0] * rows[1][1] * rows[2][2],
          ];
    // Een determinant van nul is te makkelijk te raden; en er moeten drie echte foute zijn.
    if ((right === 0 || new Set(wrong.filter((value) => value !== right)).size < 3) && attempt < 50) continue;
    return {
      prompt: t('Wat is de determinant?', "What's the determinant?"),
      visual: { type: 'matrix', rows },
      ...choices(rng, num(right), rng.shuffle(wrong).map(num)),
    };
  }
};

// ── Complexe getallen ─────────────────────────────────────────────────────────

/** a + bi zoals je het schrijft: 3 − 2i, −i, 5, 4i. */
export function complexText(re: number, im: number): string {
  const imag = im === 1 ? 'i' : im === -1 ? '−i' : `${num(im)}i`;
  if (im === 0) return num(re);
  if (re === 0) return imag;
  return `${num(re)} ${im < 0 ? '−' : '+'} ${Math.abs(im) === 1 ? 'i' : `${Math.abs(im)}i`}`;
}

const TRIPLES: [number, number, number][] = [[3, 4, 5], [6, 8, 10], [5, 12, 13], [8, 15, 17], [9, 12, 15], [7, 24, 25], [12, 16, 20]];
const ARGS: [number, number, string][] = [
  [1, 1, 'π/4'], [0, 1, 'π/2'], [-1, 1, '3π/4'], [-1, 0, 'π'], [1, -1, '−π/4'], [0, -1, '−π/2'], [-1, -1, '−3π/4'], [1, 0, '0'],
];

/**
 * Complexe getallen: optellen, vermenigvuldigen, de modulus, machten van i en het
 * argument. Telkens getallen waarmee het uit het hoofd lukt.
 */
const complex: RoundMaker = (rng, level) => {
  const small = () => rng.int(-6, 6) || 1;
  const kinds = level < 4 ? ['add', 'mul', 'abs', 'ipow'] : ['add', 'mul', 'mul', 'abs', 'ipow', 'conj', 'arg', 'square'];
  const kind = rng.pick(kinds);
  const c = complexText;
  if (kind === 'add') {
    const [a, b, x, y] = [small(), small(), small(), small()];
    return {
      prompt: t('Hoeveel is het?', 'What is it?'),
      visual: { type: 'big', text: `(${c(a, b)}) + (${c(x, y)})` },
      ...choices(rng, c(a + x, b + y), [c(a + x, b - y), c(a - x, b + y), c(a * x, b * y), c(a + x + 1, b + y)]),
    };
  }
  if (kind === 'mul') {
    const [a, b, x, y] = [rng.int(-4, 5) || 2, rng.int(-4, 4) || 1, rng.int(-4, 5) || 1, rng.int(-4, 4) || -1];
    const re = a * x - b * y;
    const im = a * y + b * x;
    return {
      prompt: t('Hoeveel is het?', 'What is it?'),
      visual: { type: 'big', text: `(${c(a, b)})(${c(x, y)})` },
      // i² = +1 denken, of de kruistermen vergeten: de twee fouten die iedereen maakt.
      ...choices(rng, c(re, im), [c(a * x + b * y, im), c(a * x, b * y), c(re, a * y - b * x), c(-re, im)]),
    };
  }
  if (kind === 'abs') {
    const [p, q, r] = rng.pick(TRIPLES);
    const [x, y] = rng.next() < 0.5 ? [p, q] : [q, p];
    const sx = rng.next() < 0.5 ? -x : x;
    return {
      prompt: t('Wat is de modulus?', "What's the modulus?"),
      visual: { type: 'big', text: `|${c(sx, y)}|` },
      ...choices(rng, String(r), [String(x + y), String(r * r), String(Math.abs(sx - y)), String(r + 1)]),
    };
  }
  if (kind === 'ipow') {
    const n = rng.int(5, level < 4 ? 30 : 99);
    const all = ['1', 'i', '−1', '−i'];
    return {
      prompt: t('Hoeveel is het?', 'What is it?'),
      visual: { type: 'big', text: `i${sup(n)}` },
      options: all,
      answer: n % 4,
    };
  }
  if (kind === 'conj') {
    const [a, b] = [rng.int(1, 9), rng.int(1, 9)];
    return {
      prompt: t('Hoeveel is het?', 'What is it?'),
      visual: { type: 'big', text: `(${c(a, b)})(${c(a, -b)})` },
      ...choices(rng, String(a * a + b * b), [String(a * a - b * b), c(a * a, -b * b), c(a * a + b * b, 2 * a * b)]),
    };
  }
  if (kind === 'square') {
    const [a, b] = [rng.int(1, 5), rng.int(1, 5)];
    return {
      prompt: t('Hoeveel is het?', 'What is it?'),
      visual: { type: 'big', text: `(${c(a, b)})²` },
      ...choices(rng, c(a * a - b * b, 2 * a * b), [c(a * a + b * b, 2 * a * b), c(a * a, b * b), c(a * a - b * b, a * b)]),
    };
  }
  const [x, y, right] = rng.pick(ARGS);
  const scale = rng.int(1, 4);
  return {
    prompt: t('Wat is het argument (in radialen)?', "What's the argument (in radians)?"),
    visual: { type: 'big', text: `arg(${c(x * scale, y * scale)})` },
    ...choices(rng, right, rng.shuffle(ARGS.map(([, , label]) => label))),
  };
};

// ── Wat komt erna? ────────────────────────────────────────────────────────────

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71];

/**
 * Een rij van vijf getallen: wat is het zesde? Rekenkundig en meetkundig eerst,
 * daarna kwadraten, Fibonacci, driehoeksgetallen en wat er tussenin zit.
 */
const reeksen: RoundMaker = (rng, level) => {
  const makers: ((count: number) => number[])[] = [
    (count) => {
      const a = rng.int(1, 30);
      const d = rng.pick([-7, -4, -3, 3, 4, 6, 7, 8, 9, 11, 12]);
      return Array.from({ length: count }, (_, index) => a + index * d);
    },
    (count) => {
      const a = rng.int(1, 5);
      const r = rng.int(2, 3);
      return Array.from({ length: count }, (_, index) => a * r ** index);
    },
    (count) => {
      const start = rng.int(1, 7);
      const shift = rng.int(-3, 3);
      return Array.from({ length: count }, (_, index) => (start + index) ** 2 + shift);
    },
  ];
  const harder: ((count: number) => number[])[] = [
    (count) => {
      const out = [rng.int(1, 5), rng.int(2, 7)];
      while (out.length < count) out.push(out[out.length - 1] + out[out.length - 2]);
      return out;
    },
    (count) => {
      const start = rng.int(1, 5);
      return Array.from({ length: count }, (_, index) => ((start + index) * (start + index + 1)) / 2);
    },
    (count) => {
      const a = rng.int(1, 20);
      const d = rng.int(1, 4);
      const out = [a];
      while (out.length < count) out.push(out[out.length - 1] + d + out.length - 1);
      return out;
    },
    (count) => {
      const start = rng.int(1, 3);
      return Array.from({ length: count }, (_, index) => (start + index) ** 3);
    },
  ];
  const hardest: ((count: number) => number[])[] = [
    (count) => {
      const add = rng.int(1, 5);
      const mul = rng.int(2, 3);
      const out = [rng.int(1, 4)];
      while (out.length < count) out.push(out.length % 2 === 1 ? out[out.length - 1] + add : out[out.length - 1] * mul);
      return out;
    },
    (count) => {
      const start = rng.int(0, 8);
      return PRIMES.slice(start, start + count);
    },
    (count) => {
      const out = [rng.int(1, 5)];
      while (out.length < count) out.push(out[out.length - 1] * 2 + 1);
      return out;
    },
    (count) => {
      const start = rng.int(1, 4);
      return Array.from({ length: count }, (_, index) => 2 ** (start + index) - 1);
    },
  ];
  const pool = level < 3 ? makers : level < 9 ? [...makers, ...harder] : [...makers, ...harder, ...hardest];
  const terms = rng.pick(pool)(6);
  const shown = terms.slice(0, 5);
  const right = terms[5];
  const [p, q] = [shown[3], shown[4]];
  const wrong = [2 * q - p, q + 2 * (q - p), right + 1, right - 1, right + (q - p), right * 2, right - 2];
  return {
    prompt: t('Wat komt erna?', 'What comes next?'),
    visual: { type: 'big', text: `${shown.map(num).join(', ')}, ?` },
    ...choices(rng, num(right), rng.shuffle(wrong).map(num)),
  };
};

// ── Reacties ──────────────────────────────────────────────────────────────────

/** Een reactie met haar kleinste gehele coëfficiënten, makkelijke eerst. */
export const REACTIONS: { left: string[]; right: string[]; coefficients: number[] }[] = [
  { left: ['H₂', 'Cl₂'], right: ['HCl'], coefficients: [1, 1, 2] },
  { left: ['H₂', 'O₂'], right: ['H₂O'], coefficients: [2, 1, 2] },
  { left: ['Na', 'Cl₂'], right: ['NaCl'], coefficients: [2, 1, 2] },
  { left: ['CaCO₃'], right: ['CaO', 'CO₂'], coefficients: [1, 1, 1] },
  { left: ['N₂', 'H₂'], right: ['NH₃'], coefficients: [1, 3, 2] },
  { left: ['CO', 'O₂'], right: ['CO₂'], coefficients: [2, 1, 2] },
  { left: ['SO₂', 'O₂'], right: ['SO₃'], coefficients: [2, 1, 2] },
  { left: ['H₂O₂'], right: ['H₂O', 'O₂'], coefficients: [2, 2, 1] },
  { left: ['Mg', 'HCl'], right: ['MgCl₂', 'H₂'], coefficients: [1, 2, 1, 1] },
  { left: ['CH₄', 'O₂'], right: ['CO₂', 'H₂O'], coefficients: [1, 2, 1, 2] },
  { left: ['Fe', 'Cl₂'], right: ['FeCl₃'], coefficients: [2, 3, 2] },
  { left: ['Li', 'H₂O'], right: ['LiOH', 'H₂'], coefficients: [2, 2, 2, 1] },
  { left: ['KClO₃'], right: ['KCl', 'O₂'], coefficients: [2, 2, 3] },
  { left: ['NaOH', 'H₂SO₄'], right: ['Na₂SO₄', 'H₂O'], coefficients: [2, 1, 1, 2] },
  { left: ['Ca(OH)₂', 'HCl'], right: ['CaCl₂', 'H₂O'], coefficients: [1, 2, 1, 2] },
  { left: ['Cu', 'AgNO₃'], right: ['Cu(NO₃)₂', 'Ag'], coefficients: [1, 2, 1, 2] },
  { left: ['Fe', 'O₂'], right: ['Fe₂O₃'], coefficients: [4, 3, 2] },
  { left: ['Al', 'O₂'], right: ['Al₂O₃'], coefficients: [4, 3, 2] },
  { left: ['Al₂O₃'], right: ['Al', 'O₂'], coefficients: [2, 4, 3] },
  { left: ['P₄', 'O₂'], right: ['P₄O₁₀'], coefficients: [1, 5, 1] },
  { left: ['Fe₂O₃', 'CO'], right: ['Fe', 'CO₂'], coefficients: [1, 3, 2, 3] },
  { left: ['C₂H₅OH', 'O₂'], right: ['CO₂', 'H₂O'], coefficients: [1, 3, 2, 3] },
  { left: ['C₃H₈', 'O₂'], right: ['CO₂', 'H₂O'], coefficients: [1, 5, 3, 4] },
  { left: ['Al', 'HCl'], right: ['AlCl₃', 'H₂'], coefficients: [2, 6, 2, 3] },
  { left: ['C₆H₁₂O₆', 'O₂'], right: ['CO₂', 'H₂O'], coefficients: [1, 6, 6, 6] },
  { left: ['NH₃', 'O₂'], right: ['NO', 'H₂O'], coefficients: [4, 5, 4, 6] },
  { left: ['C₂H₆', 'O₂'], right: ['CO₂', 'H₂O'], coefficients: [2, 7, 4, 6] },
  { left: ['C₄H₁₀', 'O₂'], right: ['CO₂', 'H₂O'], coefficients: [2, 13, 8, 10] },
];

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉';

/** Atomen in een formule: Cu(NO₃)₂ wordt { Cu: 1, N: 2, O: 6 }. */
export function atoms(formula: string): Map<string, number> {
  const plain = [...formula].map((char) => (SUBSCRIPTS.includes(char) ? String(SUBSCRIPTS.indexOf(char)) : char)).join('');
  const stack: Map<string, number>[] = [new Map()];
  const tokens = plain.match(/[A-Z][a-z]?|\d+|\(|\)/g) ?? [];
  let index = 0;
  const add = (target: Map<string, number>, element: string, count: number) => target.set(element, (target.get(element) ?? 0) + count);
  while (index < tokens.length) {
    const token = tokens[index];
    const next = tokens[index + 1];
    const times = next && /^\d+$/.test(next) ? Number(next) : 1;
    if (token === '(') {
      stack.push(new Map());
      index += 1;
      continue;
    }
    if (token === ')') {
      const group = stack.pop() as Map<string, number>;
      for (const [element, count] of group) add(stack[stack.length - 1], element, count * times);
      index += times === 1 && !(next && /^\d+$/.test(next)) ? 1 : 2;
      continue;
    }
    add(stack[stack.length - 1], token, times);
    index += next && /^\d+$/.test(next) ? 2 : 1;
  }
  return stack[0];
}

export function balanced(reaction: { left: string[]; right: string[] }, coefficients: number[]): boolean {
  const total = new Map<string, number>();
  const species = [...reaction.left, ...reaction.right];
  species.forEach((formula, index) => {
    const sign = index < reaction.left.length ? 1 : -1;
    for (const [element, count] of atoms(formula)) total.set(element, (total.get(element) ?? 0) + sign * count * coefficients[index]);
  });
  return [...total.values()].every((count) => count === 0);
}

/** Reacties kloppend maken: welke kleinste gehele coëfficiënten? */
const reacties: RoundMaker = (rng, level) => {
  const pool = REACTIONS.slice(0, Math.min(REACTIONS.length, 10 + level * 2));
  const reaction = rng.pick(pool);
  const right = reaction.coefficients;
  const wrong: number[][] = [];
  const seen = new Set([right.join()]);
  for (let attempt = 0; attempt < 200 && wrong.length < 3; attempt += 1) {
    const candidate = [...right];
    const at = rng.int(0, candidate.length - 1);
    if (rng.next() < 0.3) {
      const other = rng.int(0, candidate.length - 1);
      [candidate[at], candidate[other]] = [candidate[other], candidate[at]];
    } else {
      candidate[at] = Math.max(1, candidate[at] + rng.pick([-2, -1, 1, 2]));
    }
    if (seen.has(candidate.join()) || balanced(reaction, candidate)) continue;
    seen.add(candidate.join());
    wrong.push(candidate);
  }
  const text = (list: number[]) => list.join(' · ');
  return {
    prompt: t('Welke coëfficiënten maken het kloppend?', 'Which coefficients balance it?'),
    visual: { type: 'big', text: `${reaction.left.join(' + ')} → ${reaction.right.join(' + ')}` },
    ...choices(rng, text(right), wrong.map(text)),
  };
};

// ── Takel ─────────────────────────────────────────────────────────────────────

/**
 * Takel: een last hangt aan een losse blok met zoveel touwen. Hoeveel kracht moet
 * je zetten (g = 10 N/kg, zonder wrijving)? Later ook: hoeveel touw trek je in.
 * Tel de touwen die de onderste blok dragen; dat is de hele truc.
 */
const katrol: RoundMaker = (rng, level) => {
  const strands = rng.int(2, level < 4 ? 4 : 6);
  const mass = strands * rng.int(2, 40);
  if (level >= 5 && rng.next() < 0.35) {
    const height = rng.int(1, 6);
    const unit = (value: number) => `${fmt(value)} m`;
    return {
      prompt: t(`Hoeveel touw trek je in om de last ${height} m te heffen?`, `How much rope do you pull to lift the load ${height} m?`),
      visual: { type: 'pulley', strands, mass },
      ...choices(rng, unit(strands * height), [unit(height), unit(height / strands), unit((strands + 1) * height), unit((strands - 1) * height)]),
    };
  }
  const force = (mass * 10) / strands;
  const newton = (value: number) => `${fmt(Math.round(value * 10) / 10)} N`;
  return {
    prompt: t('Hoeveel kracht moet je zetten? (g = 10 N/kg)', 'How much force do you need? (g = 10 N/kg)'),
    visual: { type: 'pulley', strands, mass },
    ...choices(rng, newton(force), [newton(mass * 10), newton((mass * 10) / (strands + 1)), newton((mass * 10) / (strands - 1)), newton(mass / strands), newton(mass * 10 * strands)]),
  };
};

// ── Draaien ───────────────────────────────────────────────────────────────────

export type Cell = [number, number];

/** Linksboven op 0,0 en gesorteerd: zo zijn twee gelijke vormen ook gelijk als tekst. */
function normalize(cells: Cell[]): Cell[] {
  const minX = Math.min(...cells.map(([x]) => x));
  const minY = Math.min(...cells.map(([, y]) => y));
  return cells.map(([x, y]): Cell => [x - minX, y - minY]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
const shapeKey = (cells: Cell[]) => normalize(cells).map(([x, y]) => `${x},${y}`).join(' ');
const turn = (cells: Cell[]): Cell[] => cells.map(([x, y]): Cell => [-y, x]);
const mirror = (cells: Cell[]): Cell[] => cells.map(([x, y]): Cell => [-x, y]);
function turned(cells: Cell[], times: number): Cell[] {
  let out = cells;
  for (let index = 0; index < times; index += 1) out = turn(out);
  return normalize(out);
}

/** Een vorm van `size` aaneengesloten vakjes. */
function polyomino(rng: Rng, size: number): Cell[] {
  const cells: Cell[] = [[0, 0]];
  const has = (x: number, y: number) => cells.some(([cx, cy]) => cx === x && cy === y);
  while (cells.length < size) {
    const [x, y] = rng.pick(cells);
    const [dx, dy] = rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]] as Cell[]);
    if (!has(x + dx, y + dy)) cells.push([x + dx, y + dy]);
  }
  return normalize(cells);
}

/**
 * Draaien: welke van de vier is dezelfde vorm, enkel gedraaid? De andere zijn haar
 * spiegelbeeld, of een vorm die er net naast zit. Ruimtelijk inzicht, zoals in de
 * ijkingstoets.
 */
const draaien: RoundMaker = (rng, level) => {
  const size = level < 5 ? 5 : level < 12 ? 6 : 7;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const shape = polyomino(rng, size);
    const rotations = new Set([0, 1, 2, 3].map((times) => shapeKey(turned(shape, times))));
    const mirrored = mirror(shape);
    // Een vorm die gespiegeld zichzelf is, heeft geen fout spiegelbeeld.
    if (rotations.has(shapeKey(mirrored))) continue;
    const right = turned(shape, rng.int(1, 3));
    const wrong: Cell[][] = [];
    const seen = new Set<string>([shapeKey(right)]);
    for (const times of rng.shuffle([0, 1, 2, 3])) {
      const candidate = turned(mirrored, times);
      if (!seen.has(shapeKey(candidate))) {
        seen.add(shapeKey(candidate));
        wrong.push(candidate);
      }
    }
    // Aanvullen met een vorm die er net naast zit.
    for (let tries = 0; wrong.length < 3 && tries < 50; tries += 1) {
      const other = polyomino(rng, size);
      const all = [0, 1, 2, 3].flatMap((times) => [shapeKey(turned(other, times)), shapeKey(turned(mirror(other), times))]);
      if (all.some((candidate) => rotations.has(candidate) || seen.has(candidate))) continue;
      const candidate = turned(other, rng.int(0, 3));
      seen.add(shapeKey(candidate));
      wrong.push(candidate);
    }
    if (wrong.length < 3) continue;
    const order = rng.shuffle([right, ...rng.shuffle(wrong).slice(0, 3)]);
    return {
      prompt: t('Welke is dezelfde vorm, enkel gedraaid?', 'Which is the same shape, only rotated?'),
      visual: { type: 'shape', cells: shape, tone: 'violet' },
      options: order.map((_, index) => t(`Vorm ${index + 1}`, `Shape ${index + 1}`)),
      optionVisuals: order.map((cells): Visual => ({ type: 'shape', cells, tone: 'blue' })),
      answer: order.indexOf(right),
    };
  }
  const shape: Cell[] = [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1]];
  return { prompt: '', visual: { type: 'shape', cells: shape }, options: ['1', '2'], answer: 0 };
};

export const ROUND_MAKERS: Partial<Record<AppGameKey, RoundMaker>> = {
  rekenen,
  eenheden,
  poorten,
  binair,
  elementen,
  grafiek,
  tandwielen,
  hefboom,
  netwerk,
  afgeleiden,
  matrix,
  complex,
  reeksen,
  reacties,
  katrol,
  draaien,
};
