import { blank, crop, front, Grid, mix, noise, paste, shade as shadeVoxel, turn, type Fn, type Paint, type Picture } from '../../avatar/voxel';

/**
 * De blokjesdoos van de spelletjes: alles wat een spel tekent, komt uit dezelfde voxels als de
 * stad en je figuur (`Grid` en `iso` in `src/avatar/voxel.ts`), zodat Spelen en Blokken een
 * wereld zijn. Hier staan de stoffen, de letters, de pixelkaart en de pixelvlag.
 */
export { blank, crop, front, Grid, mix, noise, paste, turn };
export type { Fn, Paint, Picture };

// Een spel tekent hele schermen, tot vijftigduizend pixels per keer, en Hermes heeft geen JIT.
// Daarom hier een eigen `shade` en `fillRect`: hetzelfde beeld als die van de figuur, maar een
// kleur wordt een keer gerekend en een vlak in een kleur gaat per rij.
const TINTEN = new Map<number, Map<string, string>>();
export function shade(c: string, f: number): string {
  let m = TINTEN.get(f);
  // Sommige tinten lopen vloeiend (een straal, een afstand): die mogen de kast niet vullen.
  if (!m) {
    if (TINTEN.size > 400) return shadeVoxel(c, f);
    TINTEN.set(f, (m = new Map()));
  }
  let t = m.get(c);
  if (t === undefined) m.set(c, (t = shadeVoxel(c, f)));
  return t;
}
const GETAL = new Map<string, number>();
function getal(c: string): number {
  let v = GETAL.get(c);
  if (v === undefined) {
    v = parseInt(c.slice(1, 7), 16) || 0;
    GETAL.set(c, v);
  }
  return v;
}
/** Een pixel; wie er veel zet, doet dat hiermee en niet met een rechthoek van een op een. */
export function stip(im: Picture, x: number, y: number, c: string) {
  if (x < 0 || y < 0 || x >= im.w || y >= im.h) return;
  const v = getal(c);
  const o = (y * im.w + x) * 4;
  im.d[o] = v >> 16;
  im.d[o + 1] = (v >> 8) & 255;
  im.d[o + 2] = v & 255;
  im.d[o + 3] = 255;
}
export function fillRect(im: Picture, x0: number, y0: number, w: number, h: number, c: string | ((x: number, y: number) => string)) {
  if (typeof c === 'function') {
    for (let y = y0; y < y0 + h; y += 1) for (let x = x0; x < x0 + w; x += 1) stip(im, x, y, c(x, y));
    return;
  }
  if (w === 1 && h === 1) {
    stip(im, x0, y0, c);
    return;
  }
  for (let y = y0; y < y0 + h; y += 1) for (let x = x0; x < x0 + w; x += 1) stip(im, x, y, c);
}

/**
 * Schuin van boven, met hetzelfde beeld als `iso` van de figuur. Het blokje schuin ervoor en erboven
 * valt precies op dezelfde pixels en komt later: wie dat heeft, hoeft niet getekend te worden. In een
 * vol huis of een container is dat negen op de tien.
 */
export function iso(v: Grid): Picture {
  const im = blank(v.X + v.Y + 2, Math.floor((v.X + v.Y) / 2) + v.Z + 3);
  const { a, X, Y, Z } = v;
  const d = im.d;
  const zet = (o: number, k: number, f: number) => {
    d[o] = Math.min(255, (k >> 16) * f);
    d[o + 1] = Math.min(255, ((k >> 8) & 255) * f);
    d[o + 2] = Math.min(255, (k & 255) * f);
    d[o + 3] = 255;
  };
  const voor = Y * Z + Z + 1;
  for (let x = 0; x < X; x += 1)
    for (let y = 0; y < Y; y += 1) {
      const rij = (x * Y + y) * Z;
      const binnen = x + 1 < X && y + 1 < Y;
      for (let z = 0; z < Z; z += 1) {
        const c = a[rij + z];
        if (!c || (binnen && z + 1 < Z && a[rij + z + voor])) continue;
        const k = getal(c);
        const o = ((Math.floor((x + y) / 2) - z + Z) * im.w + x - y + Y) * 4;
        const top = z + 1 >= Z || !a[rij + z + 1];
        zet(o, k, top ? 1.13 : 1);
        zet(o + 4, k, top ? 1.13 : 0.78);
        zet(o + im.w * 4, k, 1);
        zet(o + im.w * 4 + 4, k, 0.76);
      }
    }
  return im;
}

/** Een stof: meestal `a`, hier en daar `b`, zoals de stenen in de stad. */
export const stof = (a: string, b: string = shade(a, 0.92), m = 5): Fn => (x, y, z) => (noise(x, y, z) % m === 0 ? b : a);
/** Planken langs x, `dik` hoog of diep. */
export const plank = (a: string, dik = 4, as: 'z' | 'y' | 'x' = 'z'): Fn => {
  const [b, c, d] = [shade(a, 0.93), shade(a, 1.06), shade(a, 0.74)];
  return (x, y, z) => {
    const q = as === 'z' ? z : as === 'y' ? y : x;
    const r = Math.floor(q / dik);
    if (((q % dik) + dik) % dik === 0) return d;
    return noise(r, 3, 7) % 3 === 0 ? b : noise(x >> 2, r, y >> 2) % 4 === 0 ? c : a;
  };
};
/** Baksteen in lagen van drie, met een voeg. */
export const metsel = (a: string, voeg = shade(a, 0.78)): Fn => (x, y, z) => (z % 3 === 0 || (x + y + (Math.floor(z / 3) % 2) * 3) % 6 === 0 ? voeg : noise(x >> 1, y >> 1, z) % 7 === 0 ? shade(a, 0.92) : a);

/** Een voorwerp van blokjes, schuin van boven gezien en bijgesneden. */
export function ding(X: number, Y: number, Z: number, bouw: (v: Grid) => void, draai = 0): Picture {
  const v = new Grid(X, Y, Z);
  bouw(v);
  return crop(iso(draai ? turn(v, draai) : v));
}
export function bol(v: Grid, cx: number, cy: number, cz: number, r: number, c: Paint, rz = r) {
  for (let x = Math.floor(cx - r); x <= cx + r; x += 1)
    for (let y = Math.floor(cy - r); y <= cy + r; y += 1)
      for (let z = Math.floor(cz - rz); z <= cz + rz; z += 1) if (((x - cx) / r) ** 2 + ((y - cy) / r) ** 2 + ((z - cz) / rz) ** 2 <= 1) v.p(x, y, z, c);
}
export function buis(v: Grid, cx: number, cy: number, z0: number, z1: number, r: number, c: Paint) {
  for (let x = Math.floor(cx - r); x <= cx + r; x += 1) for (let y = Math.floor(cy - r); y <= cy + r; y += 1) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) v.box(x, y, z0, x + 1, y + 1, z1, c);
}

// ── Letters van blokjes ───────────────────────────────────────────────────────

const L: Record<string, string> = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 11110 10001 10001 10001 11110', C: '01111 10000 10000 10000 10000 10000 01111', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000', G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '111 010 010 010 010 010 111', J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001', S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110', 1: '010 110 010 010 010 010 111', 2: '01110 10001 00001 00110 01000 10000 11111', 3: '11110 00001 00001 01110 00001 00001 11110', 4: '10010 10010 10010 11111 00010 00010 00010',
  5: '11111 10000 11110 00001 00001 00001 11110', 6: '01110 10000 11110 10001 10001 10001 01110', 7: '11111 00001 00010 00100 00100 00100 00100', 8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00001 01110',
  '?': '01110 10001 00001 00110 00100 00000 00100', '!': '1 1 1 1 1 0 1', '.': '0 0 0 0 0 0 1', '-': '000 000 000 111 000 000 000', ' ': '00 00 00 00 00 00 00', '+': '000 000 010 111 010 000 000',
};
export const breedte = (t: string) => [...t].reduce((s, k) => s + (L[k] ?? L['?']).indexOf(' ') + (L[k] ? 1 : 1), -1) + [...t].filter((k) => (L[k] ?? L['?']).indexOf(' ') < 0).length;
/** Zet pixels voor elke stip van de tekst: `zet(kolom, rij)`, rij 0 is bovenaan. */
export function letters(t: string, zet: (x: number, y: number) => void, x0 = 0, y0 = 0) {
  let x = x0;
  for (const k of t) {
    const rijen = (L[k] ?? L['?']).split(' ');
    const g = k === ' ' ? ['00'] : rijen;
    g.forEach((r, y) => [...r].forEach((b, i) => b === '1' && zet(x + i, y0 + y)));
    x += g[0].length + 1;
  }
  return x - 1 - x0;
}
export const tekstBeeld = (im: Picture, t: string, x: number, y: number, c: string, dik = 1) => letters(t, (i, j) => fillRect(im, x + i * dik, y + j * dik, dik, dik, c));

// ── Lucht, gras en andere achtergronden ───────────────────────────────────────

/** Een lucht in vlakke banden met een korrelige overgang, zoals op een oude spelcomputer. */
export function banden(w: number, h: number, kleuren: string[]): Picture {
  const im = blank(w, h);
  const n = kleuren.length;
  for (let y = 0; y < h; y += 1) {
    const f = (y / h) * n;
    const i = Math.min(n - 1, Math.floor(f));
    const rest = (f - i) * (h / n);
    const over = h / n - rest;
    for (let x = 0; x < w; x += 1) {
      const k = i < n - 1 && ((over <= 2 && (x + y) % 2 === 0) || (over <= 5 && over > 2 && (x + 2 * y) % 4 === 0)) ? i + 1 : i;
      fillRect(im, x, y, 1, 1, kleuren[k]);
    }
  }
  return im;
}
export function wolk(im: Picture, x: number, y: number, b: number, c = '#FFFFFF', onder = shade(c, 0.9)) {
  const h = Math.max(3, Math.round(b / 4));
  fillRect(im, x, y, b, h, c);
  fillRect(im, x + Math.round(b * 0.18), y - Math.round(h * 0.7), Math.round(b * 0.34), Math.round(h * 0.7), c);
  fillRect(im, x + Math.round(b * 0.44), y - h, Math.round(b * 0.3), h, c);
  fillRect(im, x, y + h - 1, b, 1, onder);
  fillRect(im, x + b, y + 1, 2, h - 1, c);
  fillRect(im, x - 2, y + 2, 2, h - 2, c);
}
export function zon(im: Picture, x: number, y: number, r: number, c = '#FFD23F', gloed = '#FFF1B8') {
  for (let j = -r - 3; j <= r + 3; j += 1)
    for (let i = -r - 3; i <= r + 3; i += 1) {
      const d = Math.hypot(i, j);
      if (d <= r) fillRect(im, x + i, y + j, 1, 1, c);
      else if (d <= r + 3 && (i + j) % 2 === 0) fillRect(im, x + i, y + j, 1, 1, gloed);
    }
}
/** Een rij heuvels tot onderaan; `top` geeft de hoogte per kolom. */
export function heuvel(im: Picture, top: (x: number) => number, c: string, licht = shade(c, 1.1), vlek = shade(c, 0.93)) {
  for (let x = 0; x < im.w; x += 1) {
    const y0 = Math.round(top(x));
    for (let y = Math.max(0, y0); y < im.h; y += 1) fillRect(im, x, y, 1, 1, y - y0 < 2 ? licht : noise(x >> 1, y, 5) % 9 === 0 ? vlek : c);
  }
}
export function sterren(im: Picture, n: number, tot = im.h, c = '#FFFFFF', niet: [number, number] = [0, 0]) {
  for (let i = 0; i < n; i += 1) {
    const y = noise(i, 7, 2) % tot;
    if (y < niet[0] || y > niet[1]) fillRect(im, noise(i, 1, 9) % im.w, y, 1, 1, i % 3 ? mix(c, '#7F8FC9', 0.5) : c);
  }
}
/** Een boompje met een vierkante kruin, plat van voren. */
export function boompje(im: Picture, x: number, y: number, h = 10, c = '#4E8F4A') {
  fillRect(im, x, y - 3, 2, 3, '#7A5236');
  fillRect(im, x - 3, y - h, 8, h - 3, (i, j) => (noise(i, j, 4) % 4 === 0 ? shade(c, 0.88) : c));
  fillRect(im, x - 2, y - h - 2, 6, 2, shade(c, 1.12));
}

export function vul(zet: (x: number, y: number) => void, pts: [number, number][], w: number, h: number) {
  let [y0, y1] = [Infinity, -Infinity];
  for (const q of pts) {
    if (q[1] < y0) y0 = q[1];
    if (q[1] > y1) y1 = q[1];
  }
  for (let y = Math.max(0, Math.ceil(y0 - 0.5)); y <= Math.min(h - 1, Math.floor(y1 - 0.5)); y += 1) {
    const sn: number[] = [];
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[j];
      if (ay > y + 0.5 !== by > y + 0.5) sn.push(ax + ((y + 0.5 - ay) * (bx - ax)) / (by - ay));
    }
    sn.sort((a, b) => a - b);
    for (let k = 0; k + 1 < sn.length; k += 2) for (let x = Math.max(0, Math.ceil(sn[k] - 0.5)); x <= Math.min(w - 1, Math.floor(sn[k + 1] - 0.5)); x += 1) zet(x, y);
  }
}
// ── Vormen en lijnen in hetzelfde raster ──────────────────────────────────────

/** Vult vormen (in pixels) in een beeld: een lichte bovenrand, en een donkere zijkant van `dik` hoog eronder. */
export function plaat(rs: [number, number][][], w: number, h: number, c: Fn | string, dik = 3, zij?: string, rand?: string): Picture {
  const im = blank(w, h + dik);
  const m = new Uint8Array(w * h);
  for (const r of rs) vul((x, y) => { m[y * w + x] = 1; }, r, w, h);
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
  const verf = (x: number, y: number) => (typeof c === 'string' ? c : (c(x, y, 0) as string));
  for (let y = 0; y < h + dik; y += 1)
    for (let x = 0; x < w; x += 1) {
      if (at(x, y)) {
        const b = !at(x, y - 1);
        const k = verf(x, y);
        fillRect(im, x, y, 1, 1, rand && (b || !at(x - 1, y) || !at(x + 1, y) || !at(x, y + 1)) ? rand : b ? shade(k, 1.1) : k);
        continue;
      }
      for (let k = 1; k <= dik; k += 1) if (at(x, y - k)) { fillRect(im, x, y, 1, 1, zij ?? shade(verf(x, y - k), 0.66)); break; }
    }
  return im;
}

/** Een lijn van vierkantjes op het raster, als pad voor een `Path` met `fill`. `om` slaat telkens zoveel over (stippellijn). */
export function blokLijn(pts: [number, number][], px = 2, dik = 1, om = 0): string {
  const op = new Set<string>();
  let d = '';
  let n = 0;
  const zet = (x: number, y: number) => {
    const k = `${x},${y}`;
    if (op.has(k)) return;
    op.add(k);
    n += 1;
    if (om && Math.floor(n / om) % 2) return;
    const o = Math.floor(dik / 2);
    d += `M${(x - o) * px},${(y - o) * px}h${dik * px}v${dik * px}h${-dik * px}z`;
  };
  for (let i = 1; i < pts.length; i += 1) {
    const [ax, ay, bx, by] = [...pts[i - 1], ...pts[i]].map((v) => v / px);
    const s = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    for (let j = 0; j <= s; j += 1) zet(Math.floor(ax + ((bx - ax) * j) / s), Math.floor(ay + ((by - ay) * j) / s));
  }
  return d;
}

/** Iets dat in elke richting scherp blijft: `deel(u, v)` geeft de kleur in zijn eigen assen, v naar voren. */
export function gedraaid(r: number, graden: number, deel: (u: number, v: number) => string | null, rand?: string): Picture {
  const im = blank(r * 2 + 1, r * 2 + 1);
  const [s, k] = [Math.sin((graden * Math.PI) / 180), Math.cos((graden * Math.PI) / 180)];
  const van = (x: number, y: number) => deel(x * k + y * s, x * s - y * k);
  for (let y = -r; y <= r; y += 1)
    for (let x = -r; x <= r; x += 1) {
      const c = van(x, y) ?? (rand && (van(x - 1, y) || van(x + 1, y) || van(x, y - 1) || van(x, y + 1)) ? rand : null);
      if (c) fillRect(im, x + r, y + r, 1, 1, c);
    }
  return im;
}
