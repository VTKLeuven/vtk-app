import { makeRng } from './random';

/**
 * Wees zelf de regelaar (Robotdokter, december 2026): een slinger staat rechtop op
 * een kar, en jij sleept de kar. Het is de opstelling van "Houd de slinger rechtop",
 * maar nu ben jij de PD-regelaar, met de vertraging van een mens. Er komen duwtjes;
 * houd hem twaalf seconden recht. Daarna rijdt een LQR-regelaar dezelfde duwtjes, als
 * schim over jouw poging, zodat je ziet hoe rustig het kan.
 *
 * De zwaartekracht is kleiner dan op aarde: een slinger van 75 cm valt in het echt
 * te snel voor een vinger op een scherm. Verder is het de echte vergelijking.
 */

export const BAL = {
  /** Lengte van de slinger, in meter: dezelfde als getekend. */
  length: 0.75,
  /**
   * Vijf keer trager dan op aarde (9,81): met de reactietijd van een mens (0,2 s) en
   * een scherm ertussen houdt niemand een echte slinger van 75 cm recht. `spel:check`
   * kijkt na dat een eenvoudige PD-regelaar met 0,25 s vertraging het meestal haalt.
   */
  gravity: 1.8,
  /** Wrijving in het scharnier. */
  damping: 0.25,
  /** De kar volgt je vinger met een stijve veer, en een motor met een grens. */
  servo: 140,
  servoDamping: 2 * Math.sqrt(140),
  amax: 14,
  /** De rail loopt van -1 tot 1 meter, met een buffer aan elk einde. */
  track: 1,
  /** Voorbij deze hoek valt hij. */
  fall: 0.9,
  duration: 12,
  /** Aftellen voor je mag beginnen; zolang houdt een klem de slinger vast. */
  countdown: 3,
  dt: 1 / 120,
};

export type Push = { at: number; impulse: number };
export type BalanceLevel = { lean: number; pushes: Push[] };

export type BalState = {
  time: number;
  x: number;
  v: number;
  theta: number;
  omega: number;
  /** De versnelling van de kar, van -1 tot 1. */
  effort: number;
  fellAt: number | null;
  /** Wanneer de kar het laatst tegen een buffer reed. */
  bumpAt: number | null;
  /** Som van de hoek in het kwadraat, en hoeveel stappen: voor hoe rustig het was. */
  square: number;
  count: number;
};

/** De duwtjes en de beginhoek uit een zaadje: drie of vier, elk iets anders. */
export function makeBalance(seed: number): BalanceLevel {
  const rng = makeRng(seed);
  const lean = (rng.next() < 0.5 ? -1 : 1) * (0.02 + rng.next() * 0.02);
  const times = [2.2 + rng.next() * 1.3, 5.2 + rng.next() * 1.3, 8.2 + rng.next() * 1.3];
  if (rng.next() < 0.5) times.push(10.4 + rng.next() * 0.6);
  let sign = rng.next() < 0.5 ? -1 : 1;
  const pushes = times.map((at, index) => {
    // Meestal de andere kant op dan het vorige, soms twee keer dezelfde.
    if (index > 0 && rng.next() < 0.75) sign = -sign;
    return { at, impulse: sign * (0.19 + rng.next() * 0.15) };
  });
  return { lean, pushes };
}

export function startState(level: BalanceLevel): BalState {
  return { time: 0, x: 0, v: 0, theta: level.lean, omega: 0, effort: 0, fellAt: null, bumpAt: null, square: 0, count: 0 };
}

/** Hoe de slinger versnelt bij deze versnelling van de kar. */
const angular = (theta: number, omega: number, accel: number) =>
  (BAL.gravity * Math.sin(theta) - accel * Math.cos(theta)) / BAL.length - BAL.damping * omega;

/**
 * Eén stap van `BAL.dt`: de kar volgt `target`, de slinger volgt de kar. Duwtjes
 * tussen nu en de volgende stap komen erbij. Gevallen is gevallen: dan ligt hij stil.
 */
export function stepBalance(state: BalState, target: number, level: BalanceLevel): BalState {
  const dt = BAL.dt;
  if (state.fellAt !== null) return { ...state, time: state.time + dt, effort: 0 };
  const wanted = BAL.servo * (Math.max(-BAL.track, Math.min(BAL.track, target)) - state.x) - BAL.servoDamping * state.v;
  const accel = Math.max(-BAL.amax, Math.min(BAL.amax, wanted));
  // Runge-Kutta voor de slinger, met de versnelling van de kar vast tijdens de stap.
  const k1t = state.omega;
  const k1w = angular(state.theta, state.omega, accel);
  const k2t = state.omega + (k1w * dt) / 2;
  const k2w = angular(state.theta + (k1t * dt) / 2, state.omega + (k1w * dt) / 2, accel);
  const k3t = state.omega + (k2w * dt) / 2;
  const k3w = angular(state.theta + (k2t * dt) / 2, state.omega + (k2w * dt) / 2, accel);
  const k4t = state.omega + k3w * dt;
  const k4w = angular(state.theta + k3t * dt, state.omega + k3w * dt, accel);
  let theta = state.theta + ((k1t + 2 * k2t + 2 * k3t + k4t) * dt) / 6;
  let omega = state.omega + ((k1w + 2 * k2w + 2 * k3w + k4w) * dt) / 6;
  let v = state.v + accel * dt;
  let x = state.x + v * dt;
  let bumpAt = state.bumpAt;
  // Tegen de buffer staat de kar ineens stil, en de slinger krijgt die schok mee.
  if (Math.abs(x) > BAL.track) {
    omega += (v * Math.cos(theta)) / BAL.length;
    x = Math.sign(x) * BAL.track;
    v = 0;
    bumpAt = state.time;
  }
  const time = state.time + dt;
  for (const push of level.pushes) if (push.at > state.time && push.at <= time) omega += push.impulse;
  const fellAt = Math.abs(theta) > BAL.fall ? time : null;
  if (fellAt !== null) theta = Math.sign(theta) * BAL.fall;
  return {
    time,
    x,
    v,
    theta,
    omega,
    effort: accel / BAL.amax,
    fellAt,
    bumpAt,
    square: state.square + theta * theta,
    count: state.count + 1,
  };
}

/** Hoe rustig het was: de gemiddelde hoek, in radialen. */
export const steadiness = (state: BalState) => Math.sqrt(state.square / Math.max(1, state.count));

/** Rechtop gebleven is 100, en tot 50 voor wie de slinger rustig hield. */
export function balancePoints(state: BalState): number {
  if (state.fellAt !== null || state.time < BAL.duration) return 0;
  return 100 + Math.round(50 * Math.max(0, Math.min(1, (0.24 - steadiness(state)) / 0.18)));
}

// ── De regelaar die het voordoet ────────────────────────────────────────────────

let gain: number[] | null = null;

/**
 * LQR op het gelineariseerde model, met de plaats van je vinger als ingang: de
 * Riccati-vergelijking herhaald tot ze stilstaat. Toestand: plaats, snelheid, hoek,
 * hoeksnelheid van de kar en de slinger.
 */
export function lqrGain(): number[] {
  if (gain) return gain;
  const dt = BAL.dt;
  const { servo: kp, servoDamping: kd, length: l, gravity: g, damping: c } = BAL;
  const ac = [
    [0, 1, 0, 0],
    [-kp, -kd, 0, 0],
    [0, 0, 0, 1],
    [kp / l, kd / l, g / l, -c],
  ];
  const bc = [0, kp, 0, -kp / l];
  const a = ac.map((row, i) => row.map((value, j) => (i === j ? 1 : 0) + value * dt));
  const b = bc.map((value) => value * dt);
  const q = [4, 0.2, 30, 1];
  const r = 0.4;
  let p = q.map((value, i) => q.map((_, j) => (i === j ? value : 0)));
  let k = [0, 0, 0, 0];
  for (let iteration = 0; iteration < 20000; iteration += 1) {
    const pb = p.map((row) => row.reduce((sum, value, j) => sum + value * b[j], 0));
    const s = r + b.reduce((sum, value, i) => sum + value * pb[i], 0);
    const pa = p.map((row) => a[0].map((_, j) => row.reduce((sum, value, m) => sum + value * a[m][j], 0)));
    k = a[0].map((_, j) => b.reduce((sum, value, i) => sum + value * pa[i][j], 0) / s);
    const closed = a.map((row, i) => row.map((value, j) => value - b[i] * k[j]));
    const next = q.map((_, i) =>
      q.map((__, j) => (i === j ? q[i] : 0) + a.reduce((sum, row, m) => sum + row[i] * closed.reduce((inner, crow, n) => inner + p[m][n] * crow[j], 0), 0)),
    );
    let change = 0;
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) change = Math.max(change, Math.abs(next[i][j] - p[i][j]) / (1 + Math.abs(p[i][j])));
    p = next;
    if (change < 1e-10) break;
  }
  gain = k;
  return k;
}

/** Waar de regelaar zijn "vinger" zet. */
export function lqrTarget(state: BalState): number {
  const k = lqrGain();
  return -(k[0] * state.x + k[1] * state.v + k[2] * state.theta + k[3] * state.omega);
}

/** De regelaar rijdt hetzelfde, van het loslaten tot het einde; om de 1/30 s een beeld. */
export function ghostRun(level: BalanceLevel): { x: number[]; theta: number[]; state: BalState } {
  let state = startState(level);
  const x: number[] = [];
  const theta: number[] = [];
  const every = Math.round(1 / 30 / BAL.dt);
  for (let step = 0; state.time < BAL.duration - 1e-9; step += 1) {
    if (step % every === 0) {
      x.push(state.x);
      theta.push(state.theta);
    }
    state = stepBalance(state, lqrTarget(state), level);
  }
  x.push(state.x);
  theta.push(state.theta);
  return { x, theta, state };
}
