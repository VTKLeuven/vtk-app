/**
 * De kerstversie van Home (24 december 2026, voorstel "1 + 2 + 4" uit
 * https://claude.ai/artifact/5AWESnyRrjAjfuckXCmn5h): inpakpapier en sneeuw in de kop, je
 * examens als kerstballen aan een slinger, en een laagje sneeuw op de knoppen en kaarten.
 *
 * Ze gaat vanzelf aan op 1 december en uit na Driekoningen (6 januari), zodat niemand ze
 * moet weghalen. De dag komt van de server (`YYYY-MM-DD` in Brussel), zoals de rest van Home.
 */
export function isKerst(today: string): boolean {
  const day = today.slice(5);
  return day >= '12-01' || day <= '01-06';
}

/** Elke keer hetzelfde getal tussen 0 en 1: de takken en de sneeuw liggen bij elke render gelijk. */
export function vast(seed: number): number {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

export type Punt = readonly [number, number];

const f = (value: number) => String(Math.round(value * 10) / 10);

/** Een vloeiende gesloten lijn door alle punten. */
export function vloeiend(points: readonly Punt[]): string {
  const n = points.length;
  const at = (i: number) => points[((i % n) + n) % n];
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < n; i += 1) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return `${d}Z`;
}

/** Een laagje sneeuw over de bovenrand van een vak van `width` breed met hoekstraal `radius`; y = 0 is die rand. */
export function sneeuwlaag(width: number, radius: number, seed: number): string {
  const up = radius > 16 ? 7 : 6;
  const down = 9;
  const k = radius * 0.29;
  const corner = radius > 12 ? k - 6 : -2;
  const points: Punt[] = [
    [k - 3, k + 3],
    [k + 1, corner],
    [radius * 0.8, -up * 0.75],
  ];
  const parts = Math.max(2, Math.floor(width / 46));
  for (let i = 1; i < parts; i += 1) {
    points.push([radius * 0.8 + ((width - 1.6 * radius) * i) / parts, -up * (0.72 + 0.5 * vast(seed * 31 + i))]);
  }
  points.push([width - radius * 0.8, -up * 0.75], [width - k - 1, corner], [width - k + 3, k + 3], [width - k - 3, k + 6]);
  let x = width - k - 14 - vast(seed * 17) * 10;
  for (let i = 0; x > k + 14; i += 1) {
    const r = vast(seed * 53 + i * 2);
    points.push([x, down * (i % 2 ? 0.75 + 0.75 * r : 0.3 + 0.3 * r)]);
    x -= i % 2 ? 9 + 8 * vast(seed * 59 + i) : 14 + 20 * vast(seed * 59 + i);
  }
  points.push([k + 3, k + 6]);
  return vloeiend(points);
}

/** De slinger tussen opeenvolgende ophangpunten: de takjes per tint groen, de sneeuw erop, en de lampjes. */
export type Slinger = { needles: [string, string, string]; snow: string; bulbs: { x: number; y: number }[] };

const DELEN = 14;

export function slinger(anchors: readonly number[], top: number): Slinger {
  const needles: [string, string, string] = ['', '', ''];
  const bulbs: { x: number; y: number }[] = [];
  let snow = '';
  let seed = 1;
  const next = () => vast((seed += 1));
  for (let part = 0; part < anchors.length - 1; part += 1) {
    const from = anchors[part];
    const span = anchors[part + 1] - from;
    const dip = span < 90 ? 9 : 13;
    const rope = Array.from({ length: DELEN + 1 }, (_, i): Punt => [
      from + (span * i) / DELEN,
      top + dip * (1 - ((2 * i) / DELEN - 1) ** 2),
    ]);
    for (let i = 0; i < DELEN; i += 1) {
      const [x0, y0] = rope[i];
      const [x1, y1] = rope[i + 1];
      const angle = Math.atan2(y1 - y0, x1 - x0);
      const steps = Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / 2.4));
      for (let step = 0; step < steps; step += 1) {
        const x = x0 + ((x1 - x0) * step) / steps;
        const y = y0 + ((y1 - y0) * step) / steps;
        for (const side of [1, -1]) {
          const a = angle + side * (0.55 + 0.75 * next());
          const length = 11 * (0.65 + 0.5 * next());
          needles[Math.floor(next() * 3) % 3] += `M${f(x)} ${f(y)}l${f(length * Math.cos(a))} ${f(length * Math.sin(a))}`;
        }
      }
    }
    for (let i = 1; i < DELEN; i += 2) {
      const [x, y] = rope[i];
      const s = 6 + 4 * next();
      snow += `M${f(x - s)} ${f(y - 1)}q${f(s * 0.3)} -6 ${f(s)} -5.5t${f(s)} 5q${f(-s * 0.5)} 3 ${f(-s)} 1.5t${f(-s)} -1Z`;
    }
    for (const i of span < 90 ? [7] : [4, 10]) bulbs.push({ x: rope[i][0], y: rope[i][1] + 4 });
  }
  return { needles, snow, bulbs };
}

const STER: Punt[] = [[0, -7], [1.8, -2], [7, -1.8], [3, 1.6], [4.3, 6.5], [0, 3.7], [-4.3, 6.5], [-3, 1.6], [-7, -1.8], [-1.8, -2]];
const BOOM: Punt[] = [[0, -11], [6, -2], [3, -2], [9, 7], [1.5, 7], [1.5, 11], [-1.5, 11], [-1.5, 7], [-9, 7], [-3, -2], [-6, -2]];
const VLOK: Punt[][] = [
  [[0, -8], [0, 8]],
  [[-7, -4], [7, 4]],
  [[-7, 4], [7, -4]],
  [[-2.5, -7], [0, -4.5], [2.5, -7]],
  [[-2.5, 7], [0, 4.5], [2.5, 7]],
];

export type Vlak = { x: number; y: number; width: number; height: number };

/**
 * De figuurtjes van het inpakpapier over `width` bij `height`, samen in drie paden. Waar tekst
 * staat (`clear`), komt er geen.
 */
export function inpakpapier(width: number, height: number, clear: readonly Vlak[], shift = 0): { stars: string; trees: string; flakes: string } {
  const out = { stars: '', trees: '', flakes: '' };
  const kinds = ['stars', 'trees', 'flakes'] as const;
  for (let row = 0; row * 37 - 10 < height + shift; row += 1) {
    for (let col = 0; col * 56 - 20 < width; col += 1) {
      const x = col * 56 + (row % 2 ? 28 : 0) - 4;
      const y = row * 37 + 14 - shift;
      if (y < -14) continue;
      if (clear.some((box) => x > box.x - 10 && x < box.x + box.width + 10 && y > box.y - 9 && y < box.y + box.height + 9)) continue;
      const turn = ((((col * 37 + row * 53) % 40) - 20) * Math.PI) / 180;
      const place = ([px, py]: Punt) =>
        `${f(x + px * Math.cos(turn) - py * Math.sin(turn))} ${f(y + px * Math.sin(turn) + py * Math.cos(turn))}`;
      const draw = (points: Punt[]) => `M${points.map(place).join('L')}`;
      const kind = kinds[(col + row * 2) % 3];
      out[kind] += kind === 'flakes' ? VLOK.map(draw).join('') : `${draw(kind === 'stars' ? STER : BOOM)}Z`;
    }
  }
  return out;
}
