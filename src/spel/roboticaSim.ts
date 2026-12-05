import { makeRng } from './random';

/**
 * De natuurkunde achter Robotdokter (`robotica.ts`). Elke opgave is een kleine
 * simulatie: eerst zonder ingreep (de fout), daarna met de oplossing die je koos.
 * Of het werkt, beslist de simulatie zelf met een vaste maatstaf, niet een lijst
 * met juiste antwoorden; `npm run spel:check` (`scripts/controleer-robotica.mjs`)
 * kijkt na dat per opgave precies één keuze slaagt. Draai dat na elke bijstelling.
 *
 * Alles is bepaald: de ruis komt uit een vast zaadje, dus een vriend die dezelfde
 * uitdaging speelt, ziet exact hetzelfde. Geen `Math.random`.
 */

/** Stapgrootte van de regelaar en van wat je ziet, in seconden. */
export const DT = 0.02;

export type FixId =
  | 'pid'
  | 'd'
  | 'i'
  | 'antiwindup'
  | 'kalman'
  | 'imu'
  | 'vo'
  | 'encoder'
  | 'current'
  | 'poles'
  | 'kp'
  | 'ki'
  | 'resolution'
  | 'faster'
  | 'profile'
  | 'filter'
  | 'rate'
  | 'feedforward'
  | 'kd';

export type ScenarioId =
  | 'zwaai'
  | 'doorzakken'
  | 'windup'
  | 'drone'
  | 'rechtdoor'
  | 'slip'
  | 'stappen'
  | 'ei'
  | 'balans'
  | 'lijn'
  | 'glas'
  | 'ruis'
  | 'balk'
  | 'band'
  | 'slider';

/** Wat de oscilloscoop onder het beeld tekent. */
export type ScopeData = {
  min: number;
  max: number;
  actual: number[];
  /** Waar het naartoe moet; één getal is een vlakke lijn. */
  target?: number[] | number;
  /** Wat de robot zelf denkt dat er gebeurt. */
  estimate?: number[];
  /** Een grens die je niet over mag (de breekkracht van het ei). */
  limit?: number;
  /** De grens geldt in beide richtingen: ook onder `-limit` tekent de scoop een lijn. */
  limitBoth?: boolean;
  /** Een groene strook waar het naartoe moet, vanaf een tijdstip (in beelden). */
  band?: { from: number; lo: number; hi: number };
};

type Base = {
  samples: number;
  ok: boolean;
  scope: ScopeData;
  /**
   * Een ingreep die hier natuurkundig niets verandert: de robot doet exact wat hij
   * zonder deed. Het beeld toont dan het onderdeel zelf, dat nooit ingrijpt, zodat
   * je ziet dat het er wel zat (`IDLE` hieronder; `spel:check` houdt dat eerlijk).
   */
  idle?: FixId;
};

export type ArmRun = Base & {
  scene: 'arm';
  angle: number[];
  /** De motor, van -1 tot 1; 1 is vol. */
  effort: number[];
  /** De integrator, van -1 tot 1, enkel waar ze ertoe doet. */
  integ: number[] | null;
  target: number;
  load: boolean;
  /** Hoe hard de motor zoemt, van 0 tot 1, en hoe warm hij wordt; enkel bij ruis. */
  buzz: number[] | null;
  heat: number[] | null;
};

export type DroneRun = Base & {
  scene: 'drone';
  x: number[];
  tilt: number[];
  estimate: number[];
  wall: number;
  hitAt: number | null;
};

export type RoverRun = Base & {
  scene: 'rover';
  x: number[];
  y: number[];
  heading: number[];
  ghostX: number[];
  ghostY: number[];
  ghostHeading: number[];
  /** Hoeveel de wielen doorslaan, van 0 tot 1. */
  slip: number[];
  puddle: [number, number] | null;
  dock: number | null;
  hitAt: number | null;
  halfWidth: number;
  length: number;
};

export type GantryRun = Base & {
  scene: 'gantry';
  x: number[];
  cmd: number[];
  drops: { at: number; x: number }[];
  slots: number[];
  slotWidth: number;
};

export type GripperRun = Base & {
  scene: 'gripper';
  /** De opening tussen de vingers; het ei is 1 breed. */
  gap: number[];
  force: number[];
  lift: number[];
  crackAt: number | null;
};

export type Pole = { re: number; im: number };

export type BalanceRun = Base & {
  scene: 'balance';
  tilt: number[];
  x: number[];
  poles: Pole[];
  fellAt: number | null;
};

export type LineRun = Base & {
  scene: 'line';
  x: number[];
  y: number[];
  heading: number[];
  amplitude: number;
  wavelength: number;
  length: number;
};

export type WaiterRun = Base & {
  scene: 'waiter';
  x: number[];
  /** De helling van het wateroppervlak in het glas. */
  slosh: number[];
  /** Hoe vol het glas nog is, van 0 tot 1. */
  level: number[];
  spillAt: number | null;
  target: number;
  limit: number;
};

export type BeamRun = Base & {
  scene: 'beam';
  x: number[];
  angle: number[];
  /** De beelden waarop de regelaar rekende: daar knippert zijn lampje. */
  ticks: boolean[];
  hz: number;
  half: number;
  fellAt: number | null;
};

export type ConveyorRun = Base & {
  scene: 'conveyor';
  x: number[];
  box: number[];
  /** Hoe ver de grijper zakt, van 0 tot 1. */
  drop: number[];
  speed: number;
  grabAt: number | null;
  missAt: number | null;
};

export type SliderRun = Base & {
  scene: 'slider';
  x: number[];
  v: number[];
  /** Waar de camera stond bij elke foto. */
  shots: { at: number; x: number }[];
  vref: number;
  length: number;
  /** Hoeveel sleuven de encoderschijf heeft: dat zie je in beeld. */
  slots: number;
};

export type CartPoleRun = Base & {
  scene: 'cartpole';
  x: number[];
  /** Per beeld de hoek van elk lid, vanaf de verticale. */
  angles: number[][];
  lengths: number[];
  /** De versnelling van de kar, van -1 tot 1; 1 is de motor vol. */
  effort: number[];
  track: number;
  pushAt: number;
  fellAt: number | null;
  offAt: number | null;
};

export type Run =
  | ArmRun
  | DroneRun
  | RoverRun
  | GantryRun
  | GripperRun
  | BalanceRun
  | LineRun
  | WaiterRun
  | BeamRun
  | ConveyorRun
  | SliderRun
  | CartPoleRun;

/** Per opgave de oplossing en drie keuzes die het niet oplossen. */
export const SCENARIOS: { id: ScenarioId; fix: FixId; wrong: [FixId, FixId, FixId] }[] = [
  { id: 'zwaai', fix: 'd', wrong: ['kp', 'i', 'kalman'] },
  { id: 'doorzakken', fix: 'i', wrong: ['kp', 'd', 'antiwindup'] },
  { id: 'windup', fix: 'antiwindup', wrong: ['ki', 'kalman', 'resolution'] },
  { id: 'drone', fix: 'kalman', wrong: ['kp', 'antiwindup', 'encoder'] },
  { id: 'rechtdoor', fix: 'imu', wrong: ['resolution', 'kalman', 'current'] },
  { id: 'slip', fix: 'vo', wrong: ['imu', 'resolution', 'faster'] },
  { id: 'stappen', fix: 'encoder', wrong: ['kalman', 'd', 'antiwindup'] },
  { id: 'ei', fix: 'current', wrong: ['encoder', 'kp', 'd'] },
  { id: 'balans', fix: 'poles', wrong: ['kp', 'kalman', 'antiwindup'] },
  { id: 'lijn', fix: 'pid', wrong: ['faster', 'imu', 'encoder'] },
  { id: 'glas', fix: 'profile', wrong: ['kd', 'kalman', 'antiwindup'] },
  { id: 'ruis', fix: 'filter', wrong: ['kd', 'i', 'antiwindup'] },
  { id: 'balk', fix: 'rate', wrong: ['kp', 'i', 'encoder'] },
  { id: 'band', fix: 'feedforward', wrong: ['kp', 'd', 'kalman'] },
  { id: 'slider', fix: 'resolution', wrong: ['kp', 'd', 'antiwindup'] },
];

/**
 * Welke foute keuzes de robot niets anders laten doen. Elke andere keuze moet een
 * eigen beweging geven; `npm run spel:check` kijkt beide na.
 */
export const IDLE: Partial<Record<ScenarioId, FixId[]>> = {
  doorzakken: ['antiwindup'],
  windup: ['resolution'],
  drone: ['antiwindup', 'encoder'],
  rechtdoor: ['resolution', 'kalman', 'current'],
  slip: ['resolution'],
  stappen: ['kalman', 'd', 'antiwindup'],
  ei: ['encoder'],
  balans: ['antiwindup'],
  lijn: ['imu', 'encoder'],
  glas: ['antiwindup'],
  ruis: ['antiwindup'],
  balk: ['encoder'],
  slider: ['antiwindup'],
};

export function simulate(id: ScenarioId, fix: FixId | null): Run {
  const run = physics(id, fix);
  return fix && IDLE[id]?.includes(fix) ? { ...run, idle: fix } : run;
}

/**
 * Een Kalmanfilter op een sensor die al zuiver meet. Het vertrouwt zijn model meer
 * dan de meting en loopt daardoor achter; in rust is dat een alfa-bètafilter.
 */
function lagging(alpha = 0.12, beta = 0.008): (measured: number) => { pos: number; vel: number } {
  let pos: number | null = null;
  let vel = 0;
  return (measured) => {
    if (pos === null) {
      pos = measured;
      return { pos, vel };
    }
    const predicted = pos + vel * DT;
    const residual = measured - predicted;
    pos = predicted + alpha * residual;
    vel += (beta / DT) * residual;
    return { pos, vel };
  };
}

function physics(id: ScenarioId, fix: FixId | null): Run {
  switch (id) {
    case 'zwaai':
      return arm({
        start: -0.5,
        target: 0.8,
        kp: fix === 'kp' ? 60 : 25,
        ki: fix === 'i' ? 30 : 0,
        kd: fix === 'd' ? 7 : 0,
        umax: 100,
        gravity: 0,
        antiWindup: false,
        load: false,
        showInteg: false,
        // Zonder demping laat elke vertraging de slinger groeien; mild, anders slaat hij aan.
        kalman: fix === 'kalman' ? { alpha: 0.35, beta: 0.04 } : undefined,
      });
    case 'doorzakken':
      return arm({
        start: -0.6,
        target: 0.6,
        kp: fix === 'kp' ? 60 : 30,
        ki: fix === 'i' ? 25 : 0,
        kd: fix === 'd' ? 20 : 10,
        umax: 100,
        gravity: 14,
        antiWindup: fix === 'antiwindup',
        load: true,
        showInteg: false,
      });
    case 'windup':
      return arm({
        start: -1.1,
        target: 1.2,
        kp: 25,
        ki: fix === 'ki' ? 22 : 10,
        kd: 8,
        umax: 4,
        gravity: 0,
        antiWindup: fix === 'antiwindup',
        load: false,
        showInteg: true,
        kalman: fix === 'kalman' ? { alpha: 0.12, beta: 0.008 } : undefined,
      });
    case 'drone':
      return drone(fix);
    case 'rechtdoor':
      return straight(fix);
    case 'slip':
      return slip(fix);
    case 'stappen':
      return gantry(fix);
    case 'ei':
      return gripper(fix);
    case 'balans':
      return balance(fix);
    case 'lijn':
      return line(fix);
    case 'glas':
      return waiter(fix);
    case 'ruis':
      return arm({
        start: -0.3,
        target: 0.7,
        kp: 25,
        ki: fix === 'i' ? 25 : 0,
        kd: fix === 'kd' ? 14 : 7,
        umax: 30,
        gravity: 0,
        antiWindup: fix === 'antiwindup',
        load: false,
        showInteg: false,
        noise: { sigma: 0.006, seed: 17, filter: fix === 'filter' ? 0.12 : 1 },
      });
    case 'balk':
      return beam(fix);
    case 'band':
      return conveyor(fix);
    case 'slider':
      return cameraSlider(fix);
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Ongeveer normaal verdeeld, gemiddelde 0 en spreiding 1, uit een vast zaadje. */
function noise(seed: number): () => number {
  const rng = makeRng(seed);
  return () => (rng.next() + rng.next() + rng.next() + rng.next() - 2) * Math.sqrt(3);
}

function steps(seconds: number): number {
  return Math.round(seconds / DT);
}

// ── Een robotarm met één gewricht ───────────────────────────────────────────────

export function arm(p: {
  start: number;
  target: number;
  kp: number;
  ki: number;
  kd: number;
  umax: number;
  gravity: number;
  antiWindup: boolean;
  load: boolean;
  showInteg: boolean;
  /** Een potentiometer die ruist, en hoeveel de D-actie daarvan doorlaat (1 is alles). */
  noise?: { sigma: number; seed: number; filter: number };
  /** De regelaar ziet de hoek door een Kalmanfilter dat achterloopt (`lagging`). */
  kalman?: { alpha: number; beta: number };
}): ArmRun {
  const n = steps(4);
  let theta = p.start;
  let omega = 0;
  let integ = 0;
  const angle: number[] = [];
  const effort: number[] = [];
  const integs: number[] = [];
  const buzz: number[] = [];
  const heat: number[] = [];
  const randn = noise(p.noise?.seed ?? 1);
  let lastSeen = p.start;
  let rate = 0;
  let lastU = 0;
  let warm = 0;
  let jitter = 0;
  let jitterCount = 0;
  const track = p.kalman ? lagging(p.kalman.alpha, p.kalman.beta) : null;
  const estimates: number[] = [];
  for (let k = 0; k <= n; k += 1) {
    angle.push(theta);
    // Zonder ruis ziet de regelaar de echte hoek en hoeksnelheid. Met ruis leidt hij
    // de snelheid af uit twee metingen na elkaar, en elke ruis telt dan vijftig keer.
    let seen = theta;
    if (p.noise) {
      seen = theta + randn() * p.noise.sigma;
      const raw = k === 0 ? 0 : (seen - lastSeen) / DT;
      lastSeen = seen;
      rate += p.noise.filter * (raw - rate);
    } else if (track) {
      const estimate = track(theta);
      seen = estimate.pos;
      rate = estimate.vel;
    } else {
      rate = omega;
    }
    estimates.push(seen);
    const error = p.target - seen;
    // De D-actie werkt op de meting, niet op de fout: geen schok bij een nieuw doel.
    const raw = p.kp * error + p.ki * integ - p.kd * rate;
    const u = clamp(raw, -p.umax, p.umax);
    effort.push(u / p.umax);
    const step = Math.abs(u - lastU) / p.umax;
    lastU = u;
    if (k > steps(2)) {
      jitter += step * step;
      jitterCount += 1;
    }
    warm = warm * 0.99 + step * 0.05;
    buzz.push(clamp(step * 4, 0, 1));
    heat.push(clamp(warm * 3, 0, 1));
    integs.push(integ);
    // Anti-windup (clamping): niet verder integreren zolang de motor vol staat en
    // de fout hem nog verder in dezelfde richting zou duwen.
    const saturated = u !== raw;
    if (!(p.antiWindup && saturated && Math.sign(error) === Math.sign(raw))) integ += error * DT;
    const h = DT / 5;
    for (let s = 0; s < 5; s += 1) {
      const acc = u - 0.5 * omega - p.gravity * Math.cos(theta);
      omega += acc * h;
      theta += omega * h;
    }
    // De mechanische aanslagen van het gewricht.
    if (theta > 2.5 || theta < -1.7) {
      theta = clamp(theta, -1.7, 2.5);
      omega = 0;
    }
  }
  const direction = Math.sign(p.target - p.start);
  const overshoot = Math.max(...angle.map((value) => (value - p.target) * direction));
  const tail = angle.slice(-steps(0.6));
  const settled = tail.every((value) => Math.abs(value - p.target) < 0.05);
  const scale = Math.max(1e-6, ...integs.map(Math.abs));
  // Met ruis telt ook hoe rustig de motor stuurt: zoemen is slijten en opwarmen.
  const calm = !p.noise || Math.sqrt(jitter / Math.max(1, jitterCount)) < 0.05;
  return {
    scene: 'arm',
    samples: n + 1,
    angle,
    effort,
    integ: p.showInteg ? integs.map((value) => value / scale) : null,
    target: p.target,
    load: p.load,
    buzz: p.noise ? buzz : null,
    heat: p.noise ? heat : null,
    ok: settled && overshoot < 0.2 && calm,
    scope: p.noise
      ? { min: -1.05, max: 1.05, actual: effort }
      : {
          min: Math.min(p.start, p.target) - 0.4,
          max: Math.min(2.6, Math.max(p.target + 0.9, ...angle.map((value) => value + 0.15))),
          actual: angle,
          target: p.target,
          estimate: track ? estimates : undefined,
        },
  };
}

// ── Een drone die stil moet hangen ──────────────────────────────────────────────

function drone(fix: FixId | null): DroneRun {
  const n = steps(4);
  const randn = noise(7);
  const bias = 0.05;
  const kp = fix === 'kp' ? 60 : 30;
  const kd = 8;
  const wall = -2.4;
  let tilt = 0;
  let rate = 0;
  let x = 0;
  let v = 0;
  // Het Kalmanfilter schat de hoek en de afwijking van de gyroscoop samen.
  let est = 0;
  let biasEst = 0;
  let p00 = 0.1;
  let p01 = 0;
  let p10 = 0;
  let p11 = 0.1;
  const qAngle = 0.001;
  const qBias = 0.003;
  const r = 0.0036;
  const update = (gyro: number, accAngle: number) => {
    est += DT * (gyro - biasEst);
    p00 += DT * (DT * p11 - p01 - p10 + qAngle);
    p01 -= DT * p11;
    p10 -= DT * p11;
    p11 += qBias * DT;
    const s = p00 + r;
    const k0 = p00 / s;
    const k1 = p10 / s;
    const innovation = accAngle - est;
    est += k0 * innovation;
    biasEst += k1 * innovation;
    const [q00, q01] = [p00, p01];
    p00 -= k0 * q00;
    p01 -= k0 * q01;
    p10 -= k1 * q00;
    p11 -= k1 * q01;
  };
  // Het filter loopt al terwijl de drone op het platform staat: zo kent het de
  // afwijking van de gyroscoop voor hij opstijgt.
  if (fix === 'kalman') {
    for (let k = 0; k < steps(3); k += 1) update(bias + randn() * 0.01, randn() * 0.03);
  }
  let hitAt: number | null = null;
  const xs: number[] = [];
  const tilts: number[] = [];
  const ests: number[] = [];
  for (let k = 0; k <= n; k += 1) {
    xs.push(x);
    tilts.push(tilt);
    ests.push(est);
    const gyro = rate + bias + randn() * 0.01;
    // De versnellingsmeter kent de zwaartekracht, maar de motoren doen hem trillen.
    const accAngle = tilt + randn() * 0.03;
    let measuredRate = gyro;
    if (fix === 'kalman') {
      measuredRate = gyro - biasEst;
      update(gyro, accAngle);
    } else {
      // Enkel de gyroscoop optellen: elke kleine afwijking telt mee, voor altijd.
      est += DT * gyro;
    }
    const u = -kp * est - kd * measuredRate;
    if (hitAt === null) {
      rate += (u - 2 * rate) * DT;
      tilt += rate * DT;
      v += (9.81 * tilt - 0.3 * v) * DT;
      x += v * DT;
      if (x < wall) {
        x = wall;
        hitAt = k;
      }
    }
  }
  return {
    scene: 'drone',
    samples: n + 1,
    x: xs,
    tilt: tilts,
    estimate: ests,
    wall,
    hitAt,
    // Zonder camera of GPS drijft elke drone een beetje; tegen de muur is te veel.
    ok: hitAt === null && Math.abs(x) < 0.5 && Math.abs(tilt) < 0.05,
    scope: { min: -0.3, max: 0.3, actual: tilts, estimate: ests, target: 0 },
  };
}

// ── Een rover die rechtdoor moet, met een te groot linkerwiel ───────────────────

function straight(fix: FixId | null): RoverRun {
  const n = steps(4.4);
  const width = 0.3;
  const radiusLeft = 1.04;
  const length = 3.2;
  const halfWidth = 0.55;
  const randn = noise(11);
  let x = 0;
  let y = 0;
  let heading = 0;
  let gx = 0;
  let gy = 0;
  let gHeading = 0;
  let hitAt: number | null = null;
  const out = emptyRover();
  for (let k = 0; k <= n; k += 1) {
    out.x.push(x);
    out.y.push(y);
    out.heading.push(heading);
    out.ghostX.push(gx);
    out.ghostY.push(gy);
    out.ghostHeading.push(gHeading);
    out.slip.push(0);
    if (hitAt !== null) continue;
    // Een encoder telt omwentelingen en rekent met de straal die op het blad staat.
    // Een IMU meet het draaien zelf.
    const measured = fix === 'imu' ? heading + randn() * 0.002 : gHeading;
    const speed = gx < length - 0.25 ? 0.8 : 0;
    const steer = -0.6 * measured;
    const left = speed - steer;
    const right = speed + steer;
    // Wat de wielen echt afleggen, en wat de encoders denken.
    const realLeft = left * radiusLeft;
    const realRight = right;
    heading += ((realRight - realLeft) / width) * DT;
    x += ((realLeft + realRight) / 2) * Math.cos(heading) * DT;
    y += ((realLeft + realRight) / 2) * Math.sin(heading) * DT;
    // Wat de robot denkt: de afstand van de encoders, de richting van zijn kompas.
    gHeading = fix === 'imu' ? heading : gHeading + ((right - left) / width) * DT;
    gx += ((left + right) / 2) * Math.cos(gHeading) * DT;
    gy += ((left + right) / 2) * Math.sin(gHeading) * DT;
    if (Math.abs(y) > halfWidth - 0.15) {
      y = Math.sign(y) * (halfWidth - 0.15);
      hitAt = k;
    }
  }
  return {
    scene: 'rover',
    samples: n + 1,
    ...out,
    puddle: null,
    dock: null,
    hitAt,
    halfWidth,
    length,
    ok: hitAt === null && Math.abs(y) < 0.1,
    scope: { min: -0.5, max: 0.5, actual: out.y, estimate: out.ghostY, target: 0 },
  };
}

function emptyRover() {
  return {
    x: [] as number[],
    y: [] as number[],
    heading: [] as number[],
    ghostX: [] as number[],
    ghostY: [] as number[],
    ghostHeading: [] as number[],
    slip: [] as number[],
  };
}

// ── Een rover die naar zijn laadpaal rijdt, door een plas ───────────────────────

function slip(fix: FixId | null): RoverRun {
  const n = steps(4.6);
  const dock = 3;
  const puddle: [number, number] = [1, 2];
  const randn = noise(13);
  const top = fix === 'faster' ? 1.4 : 0.9;
  // Een IMU meet versnelling; twee keer integreren geeft een plaats, maar de kleine
  // fout van de versnellingsmeter groeit kwadratisch mee.
  const accelBias = -0.03;
  let x = 0;
  let v = 0;
  let wheel = 0;
  let imuV = 0;
  let imuX = 0;
  const out = emptyRover();
  for (let k = 0; k <= n; k += 1) {
    const wet = x > puddle[0] && x < puddle[1];
    // Meer koppel, meer doorslaan.
    const slipping = wet ? (fix === 'faster' ? 0.5 : 0.35) : 0;
    out.x.push(x);
    out.y.push(0);
    out.heading.push(0);
    // Visuele odometrie volgt de vloer onder de camera, niet de wielen.
    const estimate = fix === 'vo' ? x + randn() * 0.004 : fix === 'imu' ? imuX : wheel;
    out.ghostX.push(fix === 'vo' ? x : estimate);
    out.ghostY.push(0);
    out.ghostHeading.push(0);
    const speed = clamp(1.8 * (dock - estimate), 0, top);
    out.slip.push(speed > 0.02 ? slipping : 0);
    wheel += speed * DT;
    const next = speed * (1 - slipping);
    imuV += ((next - v) / DT + accelBias) * DT;
    imuX += imuV * DT;
    v = next;
    x += next * DT;
  }
  return {
    scene: 'rover',
    samples: n + 1,
    ...out,
    puddle,
    dock,
    hitAt: null,
    halfWidth: 0.55,
    length: 3.2,
    ok: Math.abs(x - dock) < 0.06,
    scope: { min: 0, max: 3.4, actual: out.x, estimate: out.ghostX, target: dock },
  };
}

// ── Een portaalrobot met een stappenmotor die stappen mist ──────────────────────

function gantry(fix: FixId | null): GantryRun {
  const slots = [1, 2, 3];
  const n = steps(4.8);
  const move = 0.95;
  const hold = 0.45;
  const lostPerMove = 0.17;
  const x: number[] = [];
  const cmd: number[] = [];
  const drops: { at: number; x: number }[] = [];
  let lost = 0;
  for (let k = 0; k <= n; k += 1) {
    const time = k * DT;
    const leg = Math.min(slots.length - 1, Math.floor(time / (move + hold)));
    const local = time - leg * (move + hold);
    const from = leg === 0 ? 0 : slots[leg - 1];
    const to = slots[leg];
    // Een S-curve: zacht vertrekken, zacht aankomen.
    const phase = clamp(local / move, 0, 1);
    const smooth = phase * phase * (3 - 2 * phase);
    const commanded = time > slots.length * (move + hold) ? slots[slots.length - 1] : from + (to - from) * smooth;
    // Bij het optrekken is het koppel te klein: de motor mist stappen en weet het niet.
    const missedBefore = leg * lostPerMove;
    const missedNow = lostPerMove * clamp(phase / 0.4, 0, 1);
    let behind = missedBefore + missedNow;
    if (fix === 'encoder') {
      // De encoder ziet het verschil en de regelaar haalt het in, voor hij lost.
      const catchUp = local > move ? clamp((local - move) / 0.25, 0, 1) : 0;
      behind = missedNow * (1 - catchUp);
    }
    lost = behind;
    cmd.push(commanded);
    x.push(commanded - lost);
    // Hij lost vlak voor hij naar het volgende vak vertrekt.
    if (local >= move + 0.3 && drops.length === leg) {
      drops.push({ at: k, x: commanded - lost });
    }
  }
  return {
    scene: 'gantry',
    samples: n + 1,
    x,
    cmd,
    drops,
    slots,
    slotWidth: 0.3,
    ok: drops.length === slots.length && drops.every((drop, index) => Math.abs(drop.x - slots[index]) < 0.1),
    scope: { min: 0, max: 3.3, actual: x, target: cmd },
  };
}

// ── Een grijper die een ei moet oppakken ────────────────────────────────────────

function gripper(fix: FixId | null): GripperRun {
  const n = steps(4);
  const kp = fix === 'kp' ? 8 : 4;
  const closing = fix === 'd' ? 0.35 : 0.6;
  const stiffness = 10;
  const breakForce = 1.4;
  const holdForce = 0.8;
  const target = 0.3;
  let gap = 1.8;
  let cracked: number | null = null;
  let heldAt: number | null = null;
  const gaps: number[] = [];
  const forces: number[] = [];
  const lifts: number[] = [];
  for (let k = 0; k <= n; k += 1) {
    const contact = cracked === null && gap < 1;
    const force = contact ? stiffness * (1 - gap) : 0;
    gaps.push(gap);
    forces.push(force);
    const time = k * DT;
    const lift = heldAt !== null ? clamp((time - heldAt * DT - 0.4) / 1, 0, 1) : cracked !== null ? clamp((time - cracked * DT - 0.8) / 1, 0, 1) : 0;
    lifts.push(lift);
    if (cracked === null && force > breakForce) cracked = k;
    // Stroommeting: de motorstroom is de kracht. Boven de grens houdt hij vast.
    if (fix === 'current' && heldAt === null && force >= holdForce) heldAt = k;
    if (heldAt !== null) continue;
    const motor = kp * (gap - target);
    // Tot het contact sluit de grijper aan zijn snelheid; daarna wint wie het sterkst duwt.
    const speed = contact ? 0.25 * Math.max(0, motor - force) : Math.min(closing, motor);
    gap = Math.max(target, gap - speed * DT);
  }
  return {
    scene: 'gripper',
    samples: n + 1,
    gap: gaps,
    force: forces,
    lift: lifts,
    crackAt: cracked,
    ok: cracked === null && heldAt !== null,
    scope: { min: 0, max: 2, actual: forces, limit: breakForce },
  };
}

// ── Een balansrobot op twee wielen ──────────────────────────────────────────────

function balance(fix: FixId | null): BalanceRun {
  const n = steps(4);
  const alpha = 10;
  // Toestandsterugkoppeling op de hoek en de hoeksnelheid.
  const k1 = fix === 'poles' ? 23 : fix === 'kp' ? 22 : 6;
  const k2 = fix === 'poles' ? 6 : 0;
  const delay = 2;
  const track = fix === 'kalman' ? lagging() : null;
  const estimates: number[] = [];
  let tilt = 0.12;
  let rate = 0;
  let x = 0;
  let v = 0;
  let fellAt: number | null = null;
  const tilts: number[] = [];
  const xs: number[] = [];
  const history: [number, number][] = [];
  for (let k = 0; k <= n; k += 1) {
    tilts.push(tilt);
    xs.push(x);
    history.push([tilt, rate]);
    if (fellAt !== null) continue;
    const [delayedTilt, delayedRate] = history[Math.max(0, history.length - 1 - delay)];
    const estimate = track ? track(delayedTilt) : { pos: delayedTilt, vel: delayedRate };
    estimates.push(estimate.pos);
    const accel = k1 * estimate.pos + k2 * estimate.vel;
    const h = DT / 4;
    for (let s = 0; s < 4; s += 1) {
      rate += (alpha * Math.sin(tilt) - accel * Math.cos(tilt)) * h;
      tilt += rate * h;
    }
    v += accel * 0.04 * DT;
    x = clamp(x + v * DT, -1, 1);
    if (Math.abs(tilt) > 1.5) {
      tilt = Math.sign(tilt) * 1.5;
      fellAt = k;
    }
  }
  // De polen van s² + k2·s + (k1 − α), zonder de vertraging.
  const b = k2;
  const c = k1 - alpha;
  const disc = b * b - 4 * c;
  const poles: Pole[] =
    disc >= 0
      ? [
          { re: (-b + Math.sqrt(disc)) / 2, im: 0 },
          { re: (-b - Math.sqrt(disc)) / 2, im: 0 },
        ]
      : [
          { re: -b / 2, im: Math.sqrt(-disc) / 2 },
          { re: -b / 2, im: -Math.sqrt(-disc) / 2 },
        ];
  const tail = tilts.slice(-steps(1));
  return {
    scene: 'balance',
    samples: n + 1,
    tilt: tilts,
    x: xs,
    poles,
    fellAt,
    ok: fellAt === null && tail.every((value) => Math.abs(value) < 0.03),
    scope: { min: -1.6, max: 1.6, actual: tilts, target: 0, estimate: track ? estimates : undefined },
  };
}

// ── Een lijnvolger ──────────────────────────────────────────────────────────────

export const LINE_AMPLITUDE = 0.2;
export const LINE_WAVELENGTH = 2;

export function lineY(x: number): number {
  return LINE_AMPLITUDE * Math.sin((2 * Math.PI * x) / LINE_WAVELENGTH);
}

export function lineSlope(x: number): number {
  return LINE_AMPLITUDE * ((2 * Math.PI) / LINE_WAVELENGTH) * Math.cos((2 * Math.PI * x) / LINE_WAVELENGTH);
}

function line(fix: FixId | null): LineRun {
  const n = steps(4.4);
  const speed = fix === 'faster' ? 1.4 : 0.85;
  const length = 3.2;
  let x = 0;
  let y = 0;
  let heading = Math.atan(lineSlope(0));
  let seen = 0;
  let steer = 0;
  let flips = 0;
  let squared = 0;
  let counted = 0;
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
    if (x >= length) continue;
    squared += error * error;
    counted += 1;
    // De sensor leest om de 40 ms.
    if (k % 2 === 0) seen = error;
    let next: number;
    if (fix === 'pid') {
      const lineHeading = Math.atan(lineSlope(x));
      const errorRate = speed * Math.sin(heading - lineHeading);
      next = -60 * seen - 20 * errorRate;
      next = clamp(next, -6, 6);
    } else {
      // Aan of uit: helemaal links of helemaal rechts.
      next = seen > 0 ? -4 : 4;
    }
    if (Math.sign(next) !== Math.sign(steer) && steer !== 0) flips += 1;
    steer = next;
    heading += steer * DT;
    x += speed * Math.cos(heading) * DT;
    y += speed * Math.sin(heading) * DT;
  }
  const rms = Math.sqrt(squared / Math.max(1, counted));
  return {
    scene: 'line',
    samples: n + 1,
    x: xs,
    y: ys,
    heading: headings,
    amplitude: LINE_AMPLITUDE,
    wavelength: LINE_WAVELENGTH,
    length,
    ok: rms < 0.03 && flips < 8,
    scope: { min: -0.25, max: 0.25, actual: errors, target: 0 },
  };
}

// ── Een ober-robot met een glas water ───────────────────────────────────────────

/** Van 0 naar 1 zonder schok: positie, snelheid en versnelling beginnen en eindigen op nul. */
function minJerk(phase: number): { p: number; v: number } {
  const u = clamp(phase, 0, 1);
  return { p: u * u * u * (10 - 15 * u + 6 * u * u), v: phase <= 0 || phase >= 1 ? 0 : 30 * u * u * (1 - u) * (1 - u) };
}

function waiter(fix: FixId | null): WaiterRun {
  const n = steps(4.4);
  const target = 2;
  const amax = 6;
  const kp = 9;
  const kd = fix === 'kd' ? 9 : 5;
  // Het water klotst als een slinger van anderhalve hertz.
  const omega = 2 * Math.PI * 1.6;
  const zeta = 0.06;
  const limit = 0.32;
  const duration = 2.6;
  let x = 0;
  let v = 0;
  let slosh = 0;
  let sloshRate = 0;
  let level = 1;
  let spillAt: number | null = null;
  const track = fix === 'kalman' ? lagging(0.25, 0.02) : null;
  const xs: number[] = [];
  const sloshes: number[] = [];
  const levels: number[] = [];
  for (let k = 0; k <= n; k += 1) {
    xs.push(x);
    sloshes.push(slosh);
    levels.push(level);
    const time = k * DT;
    // Met een bewegingsprofiel krijgt de regelaar een doel dat zacht vertrekt en zacht
    // aankomt; zonder springt het doel in één keer twee meter verder.
    const ref = fix === 'profile' ? minJerk(time / duration) : { p: 1, v: 0 };
    const refV = (ref.v * target) / duration;
    const seen = track ? track(x) : { pos: x, vel: v };
    const a = clamp(kp * (ref.p * target - seen.pos) + kd * (refV - seen.vel), -amax, amax);
    const h = DT / 5;
    for (let s = 0; s < 5; s += 1) {
      v += a * h;
      x += v * h;
      sloshRate += (-omega * omega * Math.sin(slosh) - ((omega * omega) / 9.81) * a * Math.cos(slosh) - 2 * zeta * omega * sloshRate) * h;
      slosh += sloshRate * h;
    }
    if (Math.abs(slosh) > limit) {
      spillAt ??= k;
      level = Math.max(0.35, level - 0.9 * DT);
    }
  }
  return {
    scene: 'waiter',
    samples: n + 1,
    x: xs,
    slosh: sloshes,
    level: levels,
    spillAt,
    target,
    limit,
    ok: spillAt === null && Math.abs(x - target) < 0.03 && Math.abs(v) < 0.05,
    scope: { min: -0.7, max: 0.7, actual: sloshes, limit, limitBoth: true, target: 0 },
  };
}

// ── Een bal op een balk, met een trage regellus ─────────────────────────────────

function beam(fix: FixId | null): BeamRun {
  const n = steps(5);
  const period = fix === 'rate' ? 0.02 : 0.3;
  const kp = fix === 'kp' ? 2.4 : 1.2;
  const kd = 1;
  const ki = fix === 'i' ? 1 : 0;
  const half = 0.5;
  const tau = 0.05;
  let x = 0.3;
  let v = 0;
  let angle = 0;
  let command = 0;
  let lastSeen = x;
  let integ = 0;
  let next = 0;
  let fellAt: number | null = null;
  const xs: number[] = [];
  const angles: number[] = [];
  const ticks: boolean[] = [];
  for (let k = 0; k <= n; k += 1) {
    const time = k * DT;
    let tick = false;
    // De regelaar rekent enkel op zijn eigen klok; daartussen houdt hij zijn laatste bevel aan.
    if (time >= next - 1e-9 && fellAt === null) {
      tick = true;
      const speed = (x - lastSeen) / period;
      lastSeen = x;
      integ += x * period;
      command = clamp(-(kp * x + kd * speed + ki * integ), -0.5, 0.5);
      next += period;
    }
    xs.push(x);
    angles.push(angle);
    ticks.push(tick);
    if (fellAt !== null) {
      // Van de balk: hij valt naar beneden en rolt niet meer mee.
      continue;
    }
    const h = DT / 4;
    for (let s = 0; s < 4; s += 1) {
      angle += ((command - angle) / tau) * h;
      // Een rollende bal: vijf zevende van g sin(hoek).
      v += (5 / 7) * 9.81 * Math.sin(angle) * h;
      x += v * h;
    }
    if (Math.abs(x) > half) {
      x = Math.sign(x) * half;
      fellAt = k;
    }
  }
  const tail = xs.slice(-steps(1));
  return {
    scene: 'beam',
    samples: n + 1,
    x: xs,
    angle: angles,
    ticks,
    hz: Math.round(1 / period),
    half,
    fellAt,
    ok: fellAt === null && tail.every((value) => Math.abs(value) < 0.03),
    scope: { min: -0.55, max: 0.55, actual: xs, target: 0, limit: half, limitBoth: true },
  };
}

// ── Een grijper boven een lopende band ──────────────────────────────────────────

function conveyor(fix: FixId | null): ConveyorRun {
  const n = steps(4);
  const speed = 0.45;
  const tau = 0.15;
  const kp = fix === 'kp' ? 10 : 4;
  const kd = fix === 'd' ? 0.3 : 0;
  const lowerFrom = 1.7;
  const lowerTo = 2.2;
  let x = 0;
  let v = 0;
  let box = 0.35;
  let grabAt: number | null = null;
  let missAt: number | null = null;
  // Een model waarin de doos stilstaat: op een band die loopt, blijft het achter.
  const track = fix === 'kalman' ? lagging(0.12, 0) : null;
  const xs: number[] = [];
  const boxes: number[] = [];
  const drops: number[] = [];
  const seenBoxes: number[] = [];
  for (let k = 0; k <= n; k += 1) {
    const time = k * DT;
    const lowering = clamp((time - lowerFrom) / (lowerTo - lowerFrom), 0, 1);
    const rising = grabAt !== null || missAt !== null ? clamp((time - lowerTo - 0.15) / 0.5, 0, 1) : 0;
    xs.push(x);
    boxes.push(box);
    drops.push(lowering * (1 - rising));
    if (grabAt === null && missAt === null && time >= lowerTo) {
      if (Math.abs(x - box) < 0.03) grabAt = k;
      else missAt = k;
    }
    // Feedforward: de regelaar weet hoe snel de band loopt en rijdt al zo snel mee.
    // Zonder moet er altijd een achterstand zijn om de grijper te doen bewegen.
    const seenBox = track ? track(box).pos : box;
    seenBoxes.push(seenBox);
    const command = kp * (seenBox - x) + kd * (speed - v) + (fix === 'feedforward' ? speed : 0);
    const h = DT / 4;
    for (let s = 0; s < 4; s += 1) {
      v += ((command - v) / tau) * h;
      x += v * h;
    }
    if (grabAt !== null) box = x;
    else box += speed * DT;
  }
  return {
    scene: 'conveyor',
    samples: n + 1,
    x: xs,
    box: boxes,
    drop: drops,
    speed,
    grabAt,
    missAt,
    ok: grabAt !== null,
    scope: { min: 0, max: 2.3, actual: xs, target: boxes, estimate: track ? seenBoxes : undefined },
  };
}

// ── Een camera op een rail, heel traag voor een timelapse ──────────────────────

function cameraSlider(fix: FixId | null): SliderRun {
  const n = steps(5);
  const vref = 0.06;
  // De encoder telt een tik per centimeter; de fijne een per tiende millimeter.
  const resolution = fix === 'resolution' ? 0.0001 : 0.01;
  const kp = fix === 'kp' ? 2.5 : 1;
  const ki = 12;
  const kd = fix === 'd' ? 0.06 : 0;
  const umax = 0.5;
  const tau = 0.05;
  let x = 0;
  let v = 0;
  let lastCount = 0;
  let integ = 0;
  let lastError = 0;
  const xs: number[] = [];
  const vs: number[] = [];
  const shots: { at: number; x: number }[] = [];
  let squared = 0;
  let counted = 0;
  for (let k = 0; k <= n; k += 1) {
    xs.push(x);
    vs.push(v);
    if (k % steps(0.4) === 0) shots.push({ at: k, x });
    if (k > steps(1.5)) {
      squared += (v - vref) * (v - vref);
      counted += 1;
    }
    // De snelheid is het aantal tikken sinds de vorige keer: meestal nul, soms een.
    const count = Math.floor(x / resolution);
    const seen = ((count - lastCount) * resolution) / DT;
    lastCount = count;
    const error = vref - seen;
    const raw = kp * error + ki * integ + (kd * (error - lastError)) / DT;
    lastError = error;
    const u = clamp(raw, -umax, umax);
    if (!(fix === 'antiwindup' && u !== raw)) integ += error * DT;
    const h = DT / 4;
    for (let s = 0; s < 4; s += 1) {
      v += ((u - v) / tau) * h;
      x += v * h;
    }
  }
  const spread = Math.sqrt(squared / Math.max(1, counted)) / vref;
  return {
    scene: 'slider',
    samples: n + 1,
    x: xs,
    v: vs,
    shots,
    vref,
    length: 0.34,
    slots: fix === 'resolution' ? 48 : 6,
    ok: spread < 0.3,
    scope: { min: 0, max: 0.2, actual: vs, target: vref },
  };
}
