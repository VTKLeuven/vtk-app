import { arm, clamp, DT, LINE_AMPLITUDE, LINE_WAVELENGTH, lineSlope, lineY, type CartPoleRun, type LineRun, type Run } from './roboticaSim';

/**
 * Zelf afstellen in Robotdokter: geen vier keuzes maar schuifjes. Elke stand is een
 * simulatie die meteen opnieuw loopt; de doelen zeggen of het goed is. De woorden
 * staan in `robotica.ts`, de natuurkunde hier. `npm run spel:check` kijkt na dat de
 * beginstand faalt en de voorbeeldstand slaagt.
 *
 * Een schuifje heeft vaste standen, geen vrije getallen: zo is elke afstelling een
 * rij indexen, en speelt een vriend met dezelfde standen exact hetzelfde.
 */

export type TuningId = 'pid' | 'lijn' | 'slinger' | 'dubbel';

export type TuneSlider = {
  key: string;
  /** De standen, van links naar rechts. */
  values: number[];
  /** Waar het schuifje begint, en een stand die werkt (om te tonen na opgeven). */
  start: number;
  reference: number;
  digits: number;
};

export type GoalId = 'steady' | 'overshoot' | 'fast' | 'catch' | 'cross' | 'finish' | 'upright' | 'rail' | 'center' | 'motor';

export type TuneResult = {
  run: Run;
  goals: { id: GoalId; met: boolean }[];
  pass: boolean;
  /** Hoe goed, van 0 tot 1: dat is de bonus bovenop de 100 punten. */
  quality: number;
};

export type Tuning = {
  id: TuningId;
  sliders: TuneSlider[];
  evaluate: (values: number[]) => TuneResult;
};

const steps = (seconds: number) => Math.round(seconds / DT);

function finish(run: Run, goals: { id: GoalId; met: boolean }[], quality: number): TuneResult {
  const pass = goals.every((goal) => goal.met);
  return { run: { ...run, ok: pass }, goals, pass, quality: pass ? clamp(quality, 0, 1) : 0 };
}

/** Vanaf wanneer een reeks binnen een strook blijft, in seconden; Infinity als nooit. */
function settleTime(series: number[], target: number, width: number): number {
  for (let k = series.length - 1; k >= 0; k -= 1) {
    if (Math.abs(series[k] - target) > width) return k === series.length - 1 ? Infinity : (k + 1) * DT;
  }
  return 0;
}

// ── De PID van een robotarm met een last ────────────────────────────────────────

const ARM = { start: -0.6, target: 0.6, band: 0.05, fastBy: 1.5 };

function armTuning([kp, ki, kd]: number[]): TuneResult {
  const run = arm({
    start: ARM.start,
    target: ARM.target,
    kp,
    ki,
    kd,
    umax: 40,
    gravity: 14,
    antiWindup: true,
    load: true,
    showInteg: false,
  });
  const step = ARM.target - ARM.start;
  const ceiling = ARM.target + 0.1 * step;
  const overshoot = Math.max(...run.angle) - ARM.target;
  const tail = run.angle.slice(-steps(0.5));
  const settled = settleTime(run.angle, ARM.target, ARM.band);
  return finish(
    {
      ...run,
      scope: {
        min: -0.8,
        max: 1.6,
        actual: run.angle,
        target: ARM.target,
        limit: ceiling,
        band: { from: steps(ARM.fastBy), lo: ARM.target - ARM.band, hi: ARM.target + ARM.band },
      },
    },
    [
      { id: 'steady', met: tail.every((value) => Math.abs(value - ARM.target) < 0.02) },
      { id: 'overshoot', met: overshoot < 0.1 * step },
      { id: 'fast', met: settled <= ARM.fastBy },
    ],
    (ARM.fastBy - settled) / 1,
  );
}

// ── Een lijnvolger: Kp, Kd en hoe snel hij durft ────────────────────────────────

const LINE = { length: 3.2, duration: 5, width: 0.04, offset: 0.15, catchBy: 0.8 };

function lineTuning([kp, kd, speed]: number[]): TuneResult {
  const n = steps(LINE.duration);
  // Hij vertrekt vijftien centimeter naast de lijn: eerst moet hij ze vinden.
  let x = 0;
  let y = LINE.offset;
  let heading = Math.atan(lineSlope(0));
  let seen = LINE.offset;
  let seenRate = 0;
  let steer = 0;
  let worst = 0;
  let crossed = 0;
  let finishedAt: number | null = null;
  const xs: number[] = [];
  const ys: number[] = [];
  const headings: number[] = [];
  const errors: number[] = [];
  for (let k = 0; k <= n; k += 1) {
    const error = y - lineY(x);
    xs.push(x);
    ys.push(y);
    headings.push(heading);
    errors.push(error);
    if (x >= LINE.length) {
      finishedAt ??= k;
      continue;
    }
    if (x >= LINE.catchBy) worst = Math.max(worst, Math.abs(error));
    // Doorschieten: aan de andere kant van de lijn belanden, voor hij ze gevonden had.
    if (x < LINE.catchBy) crossed = Math.max(crossed, -error);
    // De sensor leest om de 40 ms; de D-actie op het verschil tussen twee lezingen.
    if (k % 2 === 0) {
      seenRate = (error - seen) / (2 * DT);
      seen = error;
    }
    steer = clamp(-kp * seen - kd * seenRate, -8, 8);
    heading += steer * DT;
    x += speed * Math.cos(heading) * DT;
    y += speed * Math.sin(heading) * DT;
  }
  const run: LineRun = {
    scene: 'line',
    samples: n + 1,
    x: xs,
    y: ys,
    heading: headings,
    amplitude: LINE_AMPLITUDE,
    wavelength: LINE_WAVELENGTH,
    length: LINE.length,
    ok: false,
    scope: {
      min: -0.2,
      max: 0.2,
      actual: errors,
      target: 0,
      limit: LINE.width,
      limitBoth: true,
      band: { from: steps(LINE.catchBy / speed), lo: -LINE.width, hi: LINE.width },
    },
  };
  return finish(
    run,
    [
      { id: 'catch', met: worst < LINE.width },
      { id: 'cross', met: crossed < LINE.width },
      { id: 'finish', met: finishedAt !== null },
    ],
    (speed - 0.8) / 1,
  );
}

// ── Een slinger op een kar, en een dubbele ──────────────────────────────────────

const G = 9.81;
const CART = { track: 1, amax: 14, duration: 6, pushAt: 0.6 };

type CartSim = { x: number[]; angles: number[][]; effort: number[]; fellAt: number | null; offAt: number | null };

/**
 * Een kar op een rail met een of twee leden erop, puntmassa's aan het einde van
 * elk lid. De motor bepaalt de versnelling van de kar; de leden volgen daaruit.
 */
function cartSim(lengths: number[], masses: number[], amax: number, control: (state: number[]) => number, push: number[]): CartSim {
  const n = steps(CART.duration);
  const links = lengths.length;
  // Toestand: x, de hoeken, v, de hoeksnelheden.
  const state = [0, ...lengths.map(() => 0), 0, ...lengths.map(() => 0)];
  const out: CartSim = { x: [], angles: [], effort: [], fellAt: null, offAt: null };
  const accel = (s: number[], u: number): number[] => {
    const th = s.slice(1, 1 + links);
    const om = s.slice(2 + links);
    if (links === 1) {
      return [(G * Math.sin(th[0]) - u * Math.cos(th[0])) / lengths[0]];
    }
    const [l1, l2] = lengths;
    const [m1, m2] = masses;
    const d = th[0] - th[1];
    const a11 = (m1 + m2) * l1 * l1;
    const a12 = m2 * l1 * l2 * Math.cos(d);
    const a22 = m2 * l2 * l2;
    const b1 = -m2 * l1 * l2 * Math.sin(d) * om[1] * om[1] + (m1 + m2) * G * l1 * Math.sin(th[0]) - (m1 + m2) * l1 * Math.cos(th[0]) * u;
    const b2 = m2 * l1 * l2 * Math.sin(d) * om[0] * om[0] + m2 * G * l2 * Math.sin(th[1]) - m2 * l2 * Math.cos(th[1]) * u;
    const det = a11 * a22 - a12 * a12;
    return [(b1 * a22 - a12 * b2) / det, (a11 * b2 - a12 * b1) / det];
  };
  const derivative = (s: number[], u: number): number[] => [s[1 + links], ...s.slice(2 + links), u, ...accel(s, u)];
  let u = 0;
  for (let k = 0; k <= n; k += 1) {
    out.x.push(state[0]);
    out.angles.push(state.slice(1, 1 + links));
    if (k === steps(CART.pushAt)) push.forEach((kick, index) => (state[2 + links + index] += kick));
    if (out.fellAt === null && out.offAt === null) u = clamp(control(state), -amax, amax);
    else u = 0;
    out.effort.push(u / amax);
    if (out.fellAt !== null) continue;
    // Runge-Kutta in vier stapjes per beeld: een dubbele slinger is gevoelig.
    const h = DT / 4;
    for (let sub = 0; sub < 4; sub += 1) {
      const k1 = derivative(state, u);
      const k2 = derivative(state.map((value, i) => value + (h / 2) * k1[i]), u);
      const k3 = derivative(state.map((value, i) => value + (h / 2) * k2[i]), u);
      const k4 = derivative(state.map((value, i) => value + h * k3[i]), u);
      for (let i = 0; i < state.length; i += 1) state[i] += (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
    }
    if (out.offAt === null && Math.abs(state[0]) > CART.track) {
      state[0] = Math.sign(state[0]) * CART.track;
      state[1 + links] = 0;
      out.offAt = k;
    }
    if (state.slice(1, 1 + links).some((angle) => Math.abs(angle) > 1.2)) out.fellAt = k;
  }
  return out;
}

function cartResult(sim: CartSim, lengths: number[], quality: (settled: number) => number, extra: { id: GoalId; met: boolean }[] = []): TuneResult {
  const samples = sim.x.length;
  const tail = steps(1);
  const centered = sim.x.slice(-tail).every((value) => Math.abs(value) < 0.05) && sim.angles.slice(-tail).every((row) => row.every((angle) => Math.abs(angle) < 0.03));
  const settledX = settleTime(sim.x, 0, 0.05);
  const run: CartPoleRun = {
    scene: 'cartpole',
    samples,
    x: sim.x,
    angles: sim.angles,
    lengths,
    effort: sim.effort,
    track: CART.track,
    pushAt: steps(CART.pushAt),
    fellAt: sim.fellAt,
    offAt: sim.offAt,
    ok: false,
    scope: {
      min: -1.15,
      max: 1.15,
      actual: sim.x,
      target: 0,
      limit: CART.track,
      limitBoth: true,
      band: { from: samples - tail, lo: -0.05, hi: 0.05 },
    },
  };
  return finish(
    run,
    [
      { id: 'upright', met: sim.fellAt === null },
      { id: 'rail', met: sim.offAt === null },
      { id: 'center', met: centered },
      ...extra,
    ],
    quality(settledX),
  );
}

const POLE = { length: 0.5 };

function poleTuning([angleP, angleD, posP, posD]: number[]): TuneResult {
  // Leunt de slinger naar rechts, dan rijdt de kar naar rechts, eronder. Om terug naar
  // het midden te geraken moet de kar eerst even de verkeerde kant op: zo laat hij de
  // slinger naar het midden leunen. Daarom staan alle vier de termen met een plus.
  const control = (s: number[]) => angleP * s[1] + angleD * s[3] + posP * s[0] + posD * s[2];
  const sim = cartSim([POLE.length], [1], CART.amax, control, [1.4]);
  return cartResult(sim, [POLE.length], (settled) => (CART.duration - 1.2 - settled) / 2.5);
}

// Dubbele slinger: geen vier gains, maar de gewichten van een LQR-regelaar.
const DOUBLE = { lengths: [0.45, 0.4], masses: [0.3, 0.3], amax: 30 };

/** Een matrix maal een matrix; klein en zonder bibliotheek. */
function mul(a: number[][], b: number[][]): number[][] {
  return a.map((row) => b[0].map((_, j) => row.reduce((sum, value, i) => sum + value * b[i][j], 0)));
}
const transpose = (a: number[][]) => a[0].map((_, j) => a.map((row) => row[j]));
const add = (a: number[][], b: number[][]) => a.map((row, i) => row.map((value, j) => value + b[i][j]));

/** Het gelineariseerde model rond rechtop, discreet gemaakt op de klok van de regelaar. */
function doubleModel(): { a: number[][]; b: number[][] } {
  const [l1, l2] = DOUBLE.lengths;
  const [m1, m2] = DOUBLE.masses;
  const m = [
    [(m1 + m2) * l1 * l1, m2 * l1 * l2],
    [m2 * l1 * l2, m2 * l2 * l2],
  ];
  const det = m[0][0] * m[1][1] - m[0][1] * m[1][0];
  const inv = [
    [m[1][1] / det, -m[0][1] / det],
    [-m[1][0] / det, m[0][0] / det],
  ];
  const gravity = mul(inv, [
    [(m1 + m2) * G * l1, 0],
    [0, m2 * G * l2],
  ]);
  const input = mul(inv, [[-(m1 + m2) * l1], [-m2 * l2]]);
  const ac = [
    [0, 0, 0, 1, 0, 0],
    [0, 0, 0, 0, 1, 0],
    [0, 0, 0, 0, 0, 1],
    [0, 0, 0, 0, 0, 0],
    [0, gravity[0][0], gravity[0][1], 0, 0, 0],
    [0, gravity[1][0], gravity[1][1], 0, 0, 0],
  ];
  const bc = [[0], [0], [0], [1], [input[0][0]], [input[1][0]]];
  // e^(A·dt) en zijn integraal, tot de derde macht: ruim genoeg voor 20 ms.
  const eye = ac.map((row, i) => row.map((_, j) => (i === j ? 1 : 0)));
  const a1 = ac.map((row) => row.map((value) => value * DT));
  const a2 = mul(a1, a1);
  const a3 = mul(a2, a1);
  const a = add(add(eye, a1), add(a2.map((row) => row.map((v) => v / 2)), a3.map((row) => row.map((v) => v / 6))));
  const integral = add(add(eye, a1.map((row) => row.map((v) => v / 2))), add(a2.map((row) => row.map((v) => v / 6)), a3.map((row) => row.map((v) => v / 24))));
  const b = mul(integral, bc).map((row) => row.map((v) => v * DT));
  return { a, b };
}

let model: { a: number[][]; b: number[][] } | null = null;
const gains = new Map<string, number[]>();

/** LQR: de terugkoppeling die de som van q·toestand² en r·versnelling² zo klein mogelijk maakt. */
export function lqr(qAngle: number, qPos: number, r: number): number[] {
  const key = `${qAngle}:${qPos}:${r}`;
  const cached = gains.get(key);
  if (cached) return cached;
  model ??= doubleModel();
  const { a, b } = model;
  const q = [qPos, qAngle, qAngle, 0.1, 0.1, 0.1].map((value, i) => [0, 0, 0, 0, 0, 0].map((_, j) => (i === j ? value : 0)));
  const at = transpose(a);
  const bt = transpose(b);
  let p = q;
  let k = [[0, 0, 0, 0, 0, 0]];
  // De Riccati-vergelijking, herhaald tot ze niet meer verandert.
  for (let iteration = 0; iteration < 4000; iteration += 1) {
    const pb = mul(p, b);
    const s = r + mul(bt, pb)[0][0];
    k = mul(bt, mul(p, a)).map((row) => row.map((value) => value / s));
    const next = add(q, mul(at, mul(p, add(a, mul(b, k).map((row) => row.map((value) => -value))))));
    let change = 0;
    for (let i = 0; i < 6; i += 1) for (let j = 0; j < 6; j += 1) change = Math.max(change, Math.abs(next[i][j] - p[i][j]) / (1 + Math.abs(p[i][j])));
    p = next;
    if (change < 1e-9) break;
  }
  gains.set(key, k[0]);
  return k[0];
}

function doubleTuning([qAngle, qPos, r]: number[]): TuneResult {
  const k = lqr(qAngle, qPos, r);
  const control = (s: number[]) => -k.reduce((sum, gain, i) => sum + gain * s[i], 0);
  const sim = cartSim(DOUBLE.lengths, DOUBLE.masses, DOUBLE.amax, control, [0, 1]);
  const saturated = sim.effort.filter((value) => Math.abs(value) > 0.99).length / sim.effort.length;
  return cartResult(sim, DOUBLE.lengths, (settled) => (CART.duration - 1.2 - settled) / 2.5, [{ id: 'motor', met: saturated < 0.08 }]);
}

export const TUNINGS: Tuning[] = [
  {
    id: 'pid',
    sliders: [
      { key: 'Kp', values: [5, 8, 12, 16, 20, 25, 30, 40, 50, 60, 80, 100, 120], start: 2, reference: 7, digits: 0 },
      { key: 'Ki', values: [0, 2, 5, 8, 12, 16, 20, 25, 30, 40, 50, 60, 80], start: 0, reference: 8, digits: 0 },
      { key: 'Kd', values: [0, 1, 2, 3, 4, 6, 8, 10, 12, 15, 20, 25, 30], start: 0, reference: 6, digits: 0 },
    ],
    evaluate: armTuning,
  },
  {
    id: 'lijn',
    sliders: [
      { key: 'Kp', values: [0, 5, 10, 20, 30, 40, 60, 80, 100, 130, 160], start: 2, reference: 7, digits: 0 },
      { key: 'Kd', values: [0, 1, 2, 4, 6, 8, 10, 14, 18, 24, 30], start: 0, reference: 6, digits: 0 },
      { key: 'v', values: [0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2], start: 1, reference: 3, digits: 1 },
    ],
    evaluate: lineTuning,
  },
  {
    id: 'slinger',
    sliders: [
      { key: 'angleP', values: [0, 5, 10, 15, 20, 25, 30, 40, 50, 60], start: 3, reference: 6, digits: 0 },
      { key: 'angleD', values: [0, 0.5, 1, 2, 3, 4, 5, 6, 8, 10], start: 3, reference: 6, digits: 1 },
      { key: 'posP', values: [0, 0.5, 1, 2, 3, 4, 5, 6, 8, 10], start: 0, reference: 5, digits: 1 },
      { key: 'posD', values: [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8], start: 0, reference: 6, digits: 1 },
    ],
    evaluate: poleTuning,
  },
  {
    id: 'dubbel',
    sliders: [
      { key: 'qAngle', values: [1, 3, 10, 30, 100, 300, 1000, 3000], start: 0, reference: 1, digits: 0 },
      { key: 'qPos', values: [0.1, 0.3, 1, 3, 10, 30, 100], start: 6, reference: 3, digits: 1 },
      { key: 'r', values: [0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1, 3], start: 0, reference: 3, digits: 3 },
    ],
    evaluate: doubleTuning,
  },
];

const results = new Map<string, TuneResult>();

/** Een afstelling, één keer berekend: slepen over dezelfde stand rekent niet opnieuw. */
export function tuneFor(tuning: Tuning, indexes: number[]): TuneResult {
  const key = `${tuning.id}:${indexes.join(',')}`;
  let result = results.get(key);
  if (!result) {
    result = tuning.evaluate(indexes.map((index, i) => tuning.sliders[i].values[index]));
    results.set(key, result);
    if (results.size > 400) results.delete(results.keys().next().value!);
  }
  return result;
}
