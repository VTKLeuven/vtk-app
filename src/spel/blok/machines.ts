import { banden, blank, bol, boompje, buis, ding, fillRect, heuvel, mix, noise, plank, shade, sterren, stof, wolk, type Grid, type Paint, type Picture } from './blok';

/** De tekeningen van acht spelletjes die al in de app staan, hertekend in blokjes en pixels. */

type Kleur = string | ((x: number, y: number) => string);
function plak(im: Picture, x: number, y: number, rijen: string[], kleur: Record<string, string>) {
  rijen.forEach((r, j) => [...r].forEach((k, i) => kleur[k] && fillRect(im, x + i, y + j, 1, 1, kleur[k])));
}
const klein = (rijen: string[], kleur: Record<string, string>): Picture => {
  const im = blank(Math.max(...rijen.map((r) => r.length)), rijen.length);
  plak(im, 0, 0, rijen, kleur);
  return im;
};
function lijn(im: Picture, x0: number, y0: number, x1: number, y1: number, c: string, dik = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i += 1) fillRect(im, Math.round(x0 + ((x1 - x0) * i) / n - (dik - 1) / 2), Math.round(y0 + ((y1 - y0) * i) / n - (dik - 1) / 2), dik, dik, c);
}
/** Een blok met licht van linksboven: een lichte bovenrand, een donkere onder- en rechterkant. */
function blokje(im: Picture, x: number, y: number, w: number, h: number, c: string, vul: Kleur = c) {
  fillRect(im, x, y, w, h, vul);
  fillRect(im, x + w - 1, y, 1, h, shade(c, 0.8));
  fillRect(im, x, y, 1, h, shade(c, 1.08));
  fillRect(im, x, y, w, 1, shade(c, 1.2));
  fillRect(im, x, y + h - 1, w, 1, shade(c, 0.68));
}
function schijf(im: Picture, cx: number, cy: number, r: number, c: Kleur) {
  for (let y = Math.floor(cy - r); y <= cy + r; y += 1) for (let x = Math.floor(cx - r); x <= cx + r; x += 1) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) fillRect(im, x, y, 1, 1, c);
}

// ── Torenkraan ────────────────────────────────────────────────────────────────

export function kraanLucht(w: number, h: number): Picture {
  return banden(w, h, ['#4FA3E0', '#66B2E6', '#82C2EC', '#A0D3F1', '#BFE2F4', '#DCEBEA', '#FBE8CB']);
}
export function kraanWolk(b: number): Picture {
  const im = blank(b + 4, Math.round(b / 4) * 2 + 2);
  wolk(im, 2, Math.round(b / 4) + 1, b, '#FFFFFF', '#D6E8F4');
  return im;
}
/** Zo diep is een verdieping, in pixels: de zijkant en het dak steken er schuin achter uit. */
export const DIEP = 6;
const MUREN = ['#C4553A', '#B94D34', '#CC5F42', '#BE5138'];
export function verdieping(nr: number, W: number, H: number): Picture {
  const im = blank(W + DIEP, H + DIEP);
  const beton = nr === 0;
  const muur = beton ? '#8D93A0' : MUREN[nr % MUREN.length];
  const lijst = beton ? '#C2C7D1' : '#F0E3CC';
  const steen = (x: number, y: number) => {
    if (beton) return noise(x >> 1, y >> 1, 2) % 6 === 0 ? shade(muur, 0.94) : muur;
    const r = Math.floor(y / 4);
    return y % 4 === 3 || (x + (r % 2) * 4) % 8 === 0 ? shade(muur, 0.84) : noise(x >> 3, r, nr) % 5 === 0 ? shade(muur, 1.1) : muur;
  };
  for (let i = 0; i < DIEP; i += 1) {
    fillRect(im, i + 1, DIEP - 1 - i, W, 1, (x) => (i > 0 && i < DIEP - 1 && x > i + 2 && x < W + i - 1 ? shade(beton ? '#AEB4C0' : '#A8A093', noise(x >> 1, i, nr) % 5 ? 1 : 0.92) : shade(lijst, 1.04)));
    fillRect(im, W + i, DIEP - i, 1, H, (x, y) => shade(steen(i + 1, y), 0.66));
    fillRect(im, W + i, DIEP - i, 1, 3, shade(lijst, 0.74));
    if (!beton && H > 12 && i > 1 && i < 4) fillRect(im, W + i, DIEP - i + 6, 1, H - 10, i === 2 ? '#1C2947' : '#2A3B66');
  }
  fillRect(im, 0, DIEP, W, H, steen);
  fillRect(im, 0, DIEP, W, 3, lijst);
  fillRect(im, 0, DIEP, W, 1, shade(lijst, 1.12));
  fillRect(im, 0, DIEP + 3, W, 1, shade(muur, 0.62));
  fillRect(im, 0, DIEP + H - 1, W, 1, shade(muur, 0.6));
  if (beton) {
    for (let x = 6; x < W - 3; x += 14) fillRect(im, x, DIEP + 7, 2, 2, '#666C7A');
    return im;
  }
  const n = Math.floor((W - 2) / 12);
  const pad = Math.floor((W - n * 12) / 2);
  const h = H - 9;
  for (let s = 0; s < n && h > 3; s += 1) {
    const x = pad + s * 12 + 2;
    const y = DIEP + 5;
    const aan = (nr * 7 + s * 3) % 5 === 0;
    fillRect(im, x - 1, y, 10, h, '#F0E3CC');
    fillRect(im, x, y + 1, 8, h - 2, aan ? '#FFD23F' : '#25355C');
    fillRect(im, x, y + 1, 8, 1, aan ? '#FFF0B0' : '#17223F');
    if (aan) {
      fillRect(im, x, y + 1, 2, h - 2, '#E8A92E');
      fillRect(im, x + 6, y + 1, 2, h - 2, '#E8A92E');
      if ((nr + s) % 2) { fillRect(im, x + 3, y + h - 5, 2, 2, '#7A4A2A'); fillRect(im, x + 2, y + h - 3, 4, 2, '#3B5FA8'); }
    } else {
      for (let i = 0; i < 4; i += 1) if (i + 2 < h - 2) fillRect(im, x + 5 - i, y + 2 + i, 2, 1, '#4C639C');
    }
    fillRect(im, x + 3 + (aan ? 1 : 0), y + 1, 1, h - 2, aan ? '#D9A02A' : '#F0E3CC');
    fillRect(im, x - 1, y + h, 10, 1, '#CBBBA0');
    if ((nr * 3 + s) % 4 === 1) for (let i = 0; i < 8; i += 1) { fillRect(im, x + i, y + h - 1, 1, 1, '#3F8A47'); if (i % 3 === 1) fillRect(im, x + i, y + h - 2, 1, 1, ['#FF7FA3', '#FFD23F', '#FFFFFF'][(i + s) % 3]); }
  }
  return im;
}
const [GEEL, GEEL2, GEEL3] = ['#FFD23F', '#E0A919', '#A9770F'];
/** De giek; `m` is de kolom van de mast. */
export function giek(W: number, m: number): Picture {
  const im = blank(W, 29);
  lijn(im, m, 3, W * 0.72, 17, '#7A5A12');
  lijn(im, m, 3, -8, 17, '#7A5A12');
  for (let x = 0, k = 0; x < W + 12; x += 6, k += 1) lijn(im, x, k % 2 ? 26 : 19, x + 6, k % 2 ? 19 : 26, k % 2 ? GEEL2 : GEEL3, 2);
  fillRect(im, 0, 17, W, 2, GEEL);
  fillRect(im, 0, 16, W, 1, '#FFE88F');
  fillRect(im, 0, 19, W, 1, GEEL3);
  fillRect(im, 0, 26, W, 2, GEEL2);
  fillRect(im, 0, 28, W, 1, GEEL3);
  lijn(im, m - 7, 16, m, 1, GEEL2, 3);
  lijn(im, m + 7, 16, m, 1, GEEL3, 3);
  fillRect(im, m - 5, 10, 11, 2, GEEL);
  fillRect(im, m - 1, 0, 3, 2, '#E23B2E');
  return im;
}
/** De mast met de cabine en de kraanman; 12 breed, de cabine steekt 16 uit. */
export function mast(H: number): Picture {
  const im = blank(29, H);
  for (let y = 0; y < H; y += 12) {
    lijn(im, 1, y, 10, y + 11, GEEL3, 2);
    lijn(im, 10, y, 1, y + 11, GEEL2, 2);
    fillRect(im, 0, y, 12, 1, GEEL2);
  }
  fillRect(im, 0, 0, 3, H, GEEL);
  fillRect(im, 2, 0, 1, H, GEEL2);
  fillRect(im, 9, 0, 3, H, GEEL2);
  fillRect(im, 11, 0, 1, H, GEEL3);
  blokje(im, 12, 13, 16, 18, GEEL);
  fillRect(im, 14, 15, 13, 9, '#A9DDF5');
  fillRect(im, 14, 15, 13, 1, '#25355C');
  plak(im, 16, 16, ['.ggg..', 'ggggg.', '.hhh..', '.hkh..', '.hhh..', 'bbbbb.', 'bbbbb.', 'bbbbb.'], { g: '#FF8A1F', h: '#EDB98F', k: '#2B2B33', b: '#2F6FB4' });
  fillRect(im, 24, 16, 2, 3, '#D8F2FC');
  fillRect(im, 12, 26, 16, 2, '#1D2742');
  for (let x = 12; x < 28; x += 4) fillRect(im, x, 26, 2, 2, GEEL);
  return im;
}
export const loopkat = () => {
  const im = blank(18, 8);
  blokje(im, 0, 1, 18, 5, '#33405F');
  for (const x of [2, 12]) { fillRect(im, x, 0, 4, 4, '#8792A8'); fillRect(im, x + 1, 1, 2, 2, '#D3DAE6'); }
  fillRect(im, 7, 6, 4, 2, '#1D2742');
  return im;
};
export const haak = () => klein(['.rrrrrrr.', 'rRRRRRRRd', 'rRwRRRwRd', 'rRRRRRRRd', '.ddddddd.', '...kkk...', '....k.k..', '....kkk..'], { r: '#F07A6E', R: '#D8453A', d: '#8E241B', w: '#FFFFFF', k: '#1D2742' });
export function stroppen(W: number): Picture {
  const im = blank(W, 10);
  const r = Math.min(3, Math.floor(W / 4));
  lijn(im, W / 2, 0, r, 9, '#1D2742');
  lijn(im, W / 2 - 1, 0, W - 1 - r, 9, '#1D2742');
  return im;
}
/** Leuven achteraan: gevels, het stadhuis en de toren van de bibliotheek. */
export function leuven(W: number): Picture {
  const im = blank(W, 72);
  const B = 72;
  const [ver, ver2, dicht, licht, donker] = ['#B4CCDA', '#A7C1D1', '#8BA7BC', '#9DB7C9', '#7894AB'];
  for (let x = 0, i = 0; x < W; i += 1) {
    const b = 9 + (noise(i, 2, 5) % 7);
    const h = 16 + (noise(i, 9, 1) % 15);
    const c = i % 2 ? ver : ver2;
    fillRect(im, x, B - h, b, h, c);
    const trap = noise(i, 4, 4) % 3;
    if (trap === 0) for (let k = 1; k * 2 < b; k += 1) fillRect(im, x + k, B - h - k * 2, b - k * 2, 2, c);
    else if (trap === 1) for (let k = 1; k * 2 < b; k += 1) fillRect(im, x + k, B - h - k, b - k * 2, 1, shade(c, 0.94));
    for (let y = B - h + 3; y < B - 4; y += 6) for (let q = x + 2; q < x + b - 2; q += 4) fillRect(im, q, y, 2, 3, noise(q, y, 3) % 5 === 0 ? '#FBE8B0' : shade(c, 0.86));
    x += b;
  }
  const torentje = (x: number, y: number, h: number, c: string) => { fillRect(im, x, y, 3, B - y, c); fillRect(im, x + 2, y, 1, B - y, donker); fillRect(im, x + 1, y - h, 1, h, c); fillRect(im, x, y - Math.round(h / 2), 3, Math.round(h / 2), c); };
  const s = Math.max(8, Math.round(W * 0.09));
  fillRect(im, s, B - 32, 30, 32, dicht);
  for (let k = 0; k < 11; k += 1) fillRect(im, s + 1 + Math.floor(k / 3), B - 33 - k, 28 - 2 * Math.floor(k / 3), 1, k % 3 === 1 ? donker : licht);
  for (let k = 0; k < 4; k += 1) fillRect(im, s + 4 + k * 7, B - 39, 2, 3, '#FBE8B0');
  for (let r = 0; r < 3; r += 1) { fillRect(im, s, B - 23 + r * 10 - 1, 30, 1, licht); for (let k = 0; k < 6; k += 1) { fillRect(im, s + 3 + k * 4, B - 30 + r * 10, 2, 6, (r + k) % 4 === 1 ? '#FBE8B0' : donker); } }
  for (const [x, y, h] of [[0, 46, 12], [9, 45, 9], [18, 45, 9], [27, 46, 12]]) torentje(s + x, B - y, h, licht);
  const t = Math.round(W * 0.68);
  fillRect(im, t, B - 21, 40, 21, dicht);
  for (let k = 0; k < 8; k += 1) fillRect(im, t + k, B - 22 - k, 40 - k * 2, 1, k % 3 === 1 ? donker : licht);
  for (let k = 0; k < 7; k += 1) fillRect(im, t + 2 + k * 5 + (k > 2 ? 2 : 0), B - 15, 3, 9, k % 3 === 0 ? '#FBE8B0' : donker);
  fillRect(im, t + 15, B - 58, 11, 58, licht);
  fillRect(im, t + 24, B - 58, 2, 58, dicht);
  fillRect(im, t + 13, B - 60, 15, 2, donker);
  fillRect(im, t + 16, B - 65, 9, 5, licht);
  fillRect(im, t + 17, B - 67, 7, 2, dicht);
  fillRect(im, t + 19, B - 71, 3, 4, dicht);
  schijf(im, t + 20, B - 51, 3.2, '#F6F3E4');
  fillRect(im, t + 20, B - 53, 1, 3, '#3B5877');
  fillRect(im, t + 20, B - 51, 2, 1, '#3B5877');
  for (let y = B - 44; y < B - 24; y += 7) for (const q of [17, 21]) fillRect(im, t + q, y, 2, 4, donker);
  return im;
}
/** De werf: gras, aarde met stenen, en wat er rondstaat. 21 pixels grond, 14 erboven. */
export function werf(W: number): Picture {
  const im = blank(W, 35);
  fillRect(im, 0, 14, W, 21, (x, y) => (y < 16 ? (noise(x, y, 1) % 3 ? '#8CC873' : '#A3D98A') : y < 19 ? (noise(x >> 1, y, 2) % 4 ? '#6FAF57' : '#5F9C4A') : y === 19 && x % 3 ? '#5F9C4A' : noise(x >> 1, y >> 1, 3) % 9 === 0 ? '#A98A68' : noise(x >> 2, y >> 1, 7) % 5 === 0 ? '#75522F' : '#85603B'));
  for (let i = 0; i < W / 9; i += 1) fillRect(im, noise(i, 3, 3) % W, 22 + (noise(i, 6, 2) % 11), 3, 2, '#9AA0A8');
  boompje(im, 27, 15, 13, '#4E8F4A');
  const hek = Math.round(W * 0.83);
  for (let x = hek; x < W; x += 9) fillRect(im, x, 7, 1, 8, '#5C6675');
  fillRect(im, hek - 1, 8, W, 3, (x) => (Math.floor((x - hek + 40) / 4) % 2 ? '#FFFFFF' : '#E23B2E'));
  fillRect(im, hek - 1, 11, W, 1, '#8E241B');
  for (const x of [hek - 9, 21]) { fillRect(im, x + 2, 9, 1, 1, '#FF8A1F'); fillRect(im, x + 1, 10, 3, 1, '#FF8A1F'); fillRect(im, x + 1, 11, 3, 1, '#FFFFFF'); fillRect(im, x, 12, 5, 2, '#FF8A1F'); fillRect(im, x - 1, 14, 7, 1, '#C4600B'); }
  return im;
}

// ── Sorteerband ───────────────────────────────────────────────────────────────

export function halMuur(w: number, h: number): Picture {
  const im = blank(w, h, '#3F7CC4');
  for (let y = 0; y < h; y += 14) fillRect(im, 0, y, w, 1, '#386FB2');
  for (let y = 0, r = 0; y < h; y += 14, r += 1) for (let x = r % 2 ? 0 : 12; x < w; x += 24) fillRect(im, x, y, 1, 14, '#386FB2');
  return im;
}
/** De hal boven de band en de band zelf; `top` is de bovenkant van de band, alles in pixels van 3. */
export function hal(w: number, h: number, top: number): Picture {
  const im = blank(w, h);
  const n = Math.max(3, Math.floor((w * 3) / 125));
  const vak = w / n;
  const rh = Math.round(Math.min(32, h * 0.24));
  for (let i = 0; i < n; i += 1) {
    const x = Math.round(i * vak) + 4;
    const b = Math.round(vak) - 8;
    blokje(im, x, 4, b, rh, '#2B5A97');
    fillRect(im, x + 2, 6, b - 4, rh - 5, (_, y) => (y < 6 + rh * 0.45 ? '#BFE2F6' : '#D8EEF8'));
    const d = 4 + rh - 3;
    for (let k = 0, q = x + 2; q < x + b - 3; k += 1) { const hh = 4 + (noise(i, k, 3) % 7); const bb = Math.min(5, x + b - 2 - q); fillRect(im, q, d - hh + 2, bb, hh, k % 2 ? '#8FB4CF' : '#A4C5DB'); if (k % 3 === 1) fillRect(im, q + 1, d - hh - 4, 2, 6, '#8FB4CF'); q += 5; }
    fillRect(im, x + Math.floor(b / 2), 6, 1, rh - 4, '#2B5A97');
    fillRect(im, x + 2, 4 + Math.floor(rh / 2), b - 4, 1, '#2B5A97');
    fillRect(im, x - 1, 4 + rh, b + 2, 2, '#8FB6E2');
    fillRect(im, x - 1, 6 + rh, b + 2, 1, '#2C5F9E');
  }
  const p = 4 + rh + 7;
  if (top - p > 24) {
    fillRect(im, 0, p, w, 4, '#D9A83A');
    fillRect(im, 0, p, w, 1, '#F6D27A');
    fillRect(im, 0, p + 3, w, 1, '#9A7119');
    fillRect(im, 0, p + 4, w, 1, '#33689F');
    for (let x = 14; x < w; x += 34) blokje(im, x, p - 1, 4, 6, '#B98920');
    const l = Math.round(w * 0.82);
    blokje(im, l - 1, p + 4, 5, 7, '#D83A2E');
    fillRect(im, l - 3, p + 10, 9, 3, '#8E1F16');
    fillRect(im, l - 1, p + 13, 5, 2, '#FFE08A');
  }
  // De poten, de kast en de rand van de band.
  const eind = w - 15;
  const grond = h;
  for (const x of [9, Math.round(eind / 2) - 3, eind - 24]) { blokje(im, x, top + 20, 7, grond - top - 20, '#33405F'); fillRect(im, x - 2, grond - 3, 11, 3, '#1D2742'); }
  if (grond - top - 20 > 10) { fillRect(im, 9, top + 28, eind - 24, 2, '#33405F'); fillRect(im, 9, top + 30, eind - 24, 1, '#1D2742'); }
  fillRect(im, 0, top + 2, eind - 2, 20, '#26314E');
  fillRect(im, eind - 2, top + 3, 1, 18, '#26314E');
  fillRect(im, eind - 1, top + 5, 1, 14, '#1D2742');
  fillRect(im, 0, top, eind - 3, 5, (x, y) => (Math.floor((x + (y - top)) / 5) % 2 ? '#5A6788' : '#4C5877'));
  fillRect(im, 0, top, eind - 3, 1, '#7F8DB0');
  fillRect(im, 0, top + 5, eind - 2, 1, '#151C30');
  fillRect(im, 0, top + 21, eind - 3, 1, '#151C30');
  for (let x = 4; x < eind - 9; x += 14) {
    fillRect(im, x, top + 14, 6, 6, '#8792A8');
    fillRect(im, x + 1, top + 13, 4, 8, '#8792A8');
    fillRect(im, x + 1, top + 14, 4, 5, '#C3CBD8');
    fillRect(im, x + 1, top + 14, 3, 1, '#EDF1F7');
    fillRect(im, x + 2, top + 16, 2, 2, '#4C5877');
  }
  // De rode goot aan het einde.
  const g = eind - 2;
  fillRect(im, g, top + 13, w - g, 3, '#F07A6E');
  fillRect(im, g, top + 16, w - g, 2, '#D8453A');
  for (let y = top + 18; y < h; y += 1) { const x = g + Math.min(5, y - top - 18); fillRect(im, x, y, w - x, 1, y % 9 === 0 ? '#A92F25' : '#C8372D'); fillRect(im, x, y, 1, 1, '#E4604F'); }
  for (let x = g + 2; x < w; x += 5) fillRect(im, x, top + 14, 1, 1, '#8E241B');
  return im;
}
const M = 11;
const plat = (r: number, z0: number, z1: number, v: Grid, c: Paint, op: (dx: number, dy: number) => boolean) => {
  for (let x = 0; x < 2 * M; x += 1) for (let y = 0; y < 2 * M; y += 1) { const [dx, dy] = [x - M + 0.5, y - M + 0.5]; if (Math.hypot(dx, dy) <= r && op(dx, dy)) v.box(x, y, z0, x + 1, y + 1, z1, c); }
};
export const moer = () => ding(2 * M, 2 * M, 9, (v) => {
  const zes = (r: number) => (x: number, y: number) => Math.max(Math.abs(x), Math.abs(x * 0.5 + y * 0.866), Math.abs(x * 0.5 - y * 0.866)) <= r;
  plat(20, 0, 9, v, stof('#B7C2D3', '#C8D1DF', 6), (x, y) => zes(9)(x, y) && Math.hypot(x, y) > 5);
  plat(6.4, 8, 9, v, '#EAF0F8', (x, y) => Math.hypot(x, y) > 5);
  plat(5, 0, 2, v, '#2B3448', () => true);
  plat(5.6, 2, 8, v, '#5F6B80', (x, y) => Math.hypot(x, y) > 4.6);
});
export const vijs = () => ding(2 * M, 2 * M, 24, (v) => {
  for (let z = 0; z < 17; z += 1) buis(v, M, M, z, z + 1, z < 4 ? 0.6 + z * 0.7 : z % 3 === 0 ? 4.4 : 3.2, z % 3 === 0 && z > 3 ? '#B98412' : '#F0BC2A');
  buis(v, M, M, 17, 19, 7.6, '#D9A01B');
  buis(v, M, M, 19, 22, 7.2, '#FFD23F');
  v.box(M - 6, M - 1, 21, M + 7, M + 2, 22, '#8A6410');
  v.box(M - 1, M - 6, 21, M + 2, M + 7, 22, '#8A6410');
});
export const chip = () => ding(2 * M, 2 * M, 7, (v) => {
  for (let i = 0; i < 5; i += 1) for (const x of [1, 17]) { v.box(x, 3 + i * 4, 2, x + 4, 5 + i * 4, 3, '#E9BC4C'); v.box(x === 1 ? 1 : 20, 3 + i * 4, 0, x === 1 ? 2 : 21, 5 + i * 4, 3, '#C9962C'); }
  v.box(4, 1, 1, 18, 21, 5, stof('#232B3E', '#2A3349', 7));
  v.box(5, 2, 4, 17, 20, 5, '#2E3850');
  v.box(6, 3, 4, 8, 5, 5, '#9AA6C4');
  v.box(9, 8, 4, 10, 18, 5, '#8E9ABA');
  v.box(12, 8, 4, 13, 15, 5, '#8E9ABA');
});
export const tandwiel = () => ding(2 * M, 2 * M, 8, (v) => {
  plat(10.9, 0, 6, v, stof('#D26A32', '#DD7840', 6), (x, y) => Math.hypot(x, y) > 3 && (Math.hypot(x, y) <= 8.4 || Math.cos(Math.atan2(y, x) * 8) > 0.05));
  plat(7.6, 6, 7, v, '#EB8A4E', (x, y) => Math.hypot(x, y) > 6);
  plat(4.6, 5, 8, v, '#F2A26B', (x, y) => Math.hypot(x, y) > 2.6);
  plat(2.8, 0, 1, v, '#6B2D0F', () => true);
});
/** De voorkant van een bak: een dikke rand bovenaan en twee ribben, verder effen voor de naam. */
export function bak(W: number, H: number, c: string): Picture {
  const im = blank(W, H, c);
  fillRect(im, 0, 0, W, 5, shade(c, 0.66));
  fillRect(im, 0, 0, W, 1, shade(c, 0.82));
  fillRect(im, 0, 5, W, 1, shade(c, 0.86));
  for (const x of [3, W - 6]) { fillRect(im, x, 6, 3, H - 6, shade(c, 0.88)); fillRect(im, x, 6, 1, H - 6, shade(c, 1.06)); }
  for (let x = 3; x < W - 2; x += 8) fillRect(im, x, 2, 2, 2, shade(c, 0.48));
  fillRect(im, 0, H - 2, W, 2, shade(c, 0.86));
  return im;
}

// ── Hoger of lager ────────────────────────────────────────────────────────────

/** Een zaal in de kleur van de soort: lucht in banden, en onderaan donkere bergen. */
export function hogerDoek(tint: string, w: number, h: number): Picture {
  const im = banden(w, h, [0.72, 0.84, 0.95, 1.06, 1.18].map((f) => shade(tint, f)));
  sterren(im, 34, Math.round(h * 0.5), mix(tint, '#FFFFFF', 0.5));
  heuvel(im, (x) => h * 0.52 - Math.abs(((x + 9) % 46) - 23) * 0.7 - (noise(x >> 2, 1, 1) % 3), shade(tint, 0.9), shade(tint, 1.12));
  heuvel(im, (x) => h * 0.62 - Math.abs(((x + 30) % 34) - 17) * 0.6 - (noise(x >> 2, 4, 1) % 3), shade(tint, 0.68), shade(tint, 0.8));
  return im;
}
const voet = (v: Grid, c = '#5C6B86') => { v.box(0, 0, 0, v.X, v.Y, 2, stof(c, shade(c, 0.93), 6)); v.box(1, 1, 2, v.X - 1, v.Y - 1, 3, shade(c, 1.15)); };
const raam = (c: string, r = '#FFE08A', d = '#2C3D66') => (x: number, y: number, z: number) => (z % 3 === 1 && (x + y) % 3 !== 0 ? (noise(x >> 1, y >> 1, z) % 3 ? d : r) : c);
export const MOTIEVEN: Record<string, () => Picture> = {
  Hoogte: () => ding(24, 24, 42, (v) => {
    voet(v);
    v.box(3, 3, 3, 11, 11, 34, raam('#D9E3EE')); v.box(5, 5, 34, 9, 9, 38, '#AEBED2'); v.box(6, 6, 38, 7, 7, 42, '#E23B2E');
    v.box(14, 3, 3, 21, 11, 21, raam('#E8A15A')); v.box(14, 3, 21, 21, 11, 22, '#B56F2E');
    v.box(3, 14, 3, 11, 21, 14, raam('#C4553A')); v.box(3, 14, 14, 11, 21, 15, '#F0E3CC');
    v.box(15, 15, 3, 17, 17, 6, '#7A5236'); bol(v, 16, 16, 8, 3, stof('#5FA957', '#4E8F4A', 4));
  }),
  'Hoogte boven de zeespiegel': () => ding(26, 26, 32, (v) => {
    v.box(0, 0, 0, 26, 26, 3, stof('#3E9BD8', '#6BB9EA', 9));
    for (let x = 0; x < 26; x += 1) for (let y = 0; y < 26; y += 1) {
      const a = 30 - Math.hypot(x - 11, y - 11) * 2.7; const b = 19 - Math.hypot(x - 19, y - 9) * 2.4; const h = Math.round(Math.max(a, b) + (noise(x, y, 3) % 3) - 1);
      if (h > 3) for (let z = 3; z < h; z += 1) v.p(x, y, z, z > 20 + (noise(x, y, 1) % 3) ? '#FFFFFF' : z > 9 ? (noise(x, y, z) % 4 ? '#8C93A3' : '#757C8E') : z < 5 ? '#E8D49A' : noise(x, y, z) % 4 ? '#5FA957' : '#4E8F4A');
    }
  }),
  Snelheid: () => ding(32, 18, 14, (v) => {
    v.box(0, 1, 0, 32, 17, 1, (x, y) => (y === 9 && x % 8 < 5 ? '#FFFFFF' : '#4A5164'));
    for (const x of [5, 22]) for (const y of [2, 13]) { v.box(x, y, 1, x + 5, y + 3, 6, '#1B2030'); v.box(x + 1, y, 2, x + 4, y + 3, 5, '#C3CBD8'); }
    v.box(2, 3, 3, 30, 15, 7, '#E23B2E'); v.box(26, 3, 3, 31, 15, 5, '#B92A20');
    v.box(9, 4, 7, 21, 14, 11, '#8FD3F4'); v.box(10, 4, 11, 19, 14, 12, '#E23B2E'); v.box(14, 3, 7, 15, 15, 11, '#E23B2E');
    v.box(2, 8, 7, 9, 10, 8, '#FFFFFF'); v.box(21, 8, 7, 30, 10, 8, '#FFFFFF'); v.box(1, 3, 9, 3, 15, 10, '#1B2030'); v.box(2, 4, 7, 3, 5, 9, '#1B2030'); v.box(2, 13, 7, 3, 14, 9, '#1B2030');
    v.box(30, 4, 5, 31, 6, 6, '#FFF0B0'); v.box(30, 12, 5, 31, 14, 6, '#FFF0B0');
  }),
  Temperatuur: () => ding(24, 24, 38, (v) => {
    voet(v);
    bol(v, 12, 12, 8, 5.2, stof('#E23B2E', '#F0594B', 5));
    v.box(9, 9, 12, 15, 15, 36, '#F4F6FA'); v.box(10, 14, 12, 14, 15, 35, '#CFE6F2'); v.box(11, 14, 12, 13, 15, 28, '#E23B2E'); v.box(14, 10, 12, 15, 14, 35, '#CFE6F2'); v.box(14, 11, 12, 15, 13, 28, '#E23B2E');
    for (let z = 15; z < 35; z += 4) v.box(9, 14, z, 11, 15, z + 1, '#1D2742');
    v.box(18, 2, 3, 23, 7, 8, stof('#A9DDF5', '#D8F2FC', 4)); v.box(2, 18, 3, 6, 22, 5, '#7A4A2A'); v.box(3, 19, 5, 5, 21, 9, '#FF8A1F'); v.p(4, 20, 9, '#FFD23F');
  }),
  Jaartal: () => ding(22, 22, 34, (v) => {
    const h = plank('#A8713C', 3, 'x');
    v.box(1, 1, 0, 21, 21, 3, h); v.box(1, 1, 31, 21, 21, 34, h);
    for (const x of [2, 18]) for (const y of [2, 18]) v.box(x, y, 3, x + 2, y + 2, 31, '#7A4E24');
    for (let z = 3; z < 31; z += 1) { const r = 1 + Math.abs(z - 17) * 0.46; buis(v, 11, 11, z, z + 1, Math.min(6.4, r), z < 11 || (z > 17 && z < 24) ? stof('#F2C24A', '#FFD978', 4) : '#D3ECF7'); }
  }),
  Dichtheid: () => ding(26, 24, 22, (v) => {
    voet(v);
    const staaf = (x: number, y: number, z: number, c: string) => { v.box(x, y, z, x + 6, y + 13, z + 3, stof(c, shade(c, 1.08), 5)); v.box(x, y, z + 3, x + 5, y + 12, z + 4, shade(c, 1.12)); };
    staaf(2, 9, 3, '#F2BE2E'); staaf(9, 9, 3, '#F2BE2E'); staaf(5, 9, 7, '#F2BE2E');
    v.box(16, 4, 3, 25, 13, 13, stof('#4C5877', '#56638A', 6)); v.box(18, 6, 13, 23, 11, 15, '#6D7A9E'); v.box(19, 7, 15, 22, 10, 18, '#8E9ABA'); v.box(18, 12, 6, 23, 13, 8, '#FFFFFF');
  }),
  Diameter: () => ding(42, 42, 34, (v) => {
    for (let x = 0; x < 42; x += 1) for (let y = 0; y < 42; y += 1) { const d = Math.hypot(x - 21, y - 21); if (d < 20.6 && d > 16.4 && Math.floor(d) !== 18) v.p(x, y, 13, d > 18 ? '#D9C08A' : '#F1DFB4'); }
    bol(v, 21, 21, 15, 12.6, (_, __, z) => (z % 6 < 2 ? '#E0A95E' : z % 6 === 3 ? '#F7D9A0' : '#EDBE78'));
  }),
  'Lengte van de rivier': () => ding(32, 26, 14, (v) => {
    v.box(0, 0, 0, 32, 26, 3, stof('#85603B', '#75522F', 5)); v.box(0, 0, 3, 32, 26, 5, stof('#79BB62', '#6FAF57', 4));
    for (let x = 0; x < 32; x += 1) { const m = Math.round(13 + Math.sin(x / 4.6) * 6); v.box(x, m - 3, 4, x + 1, m + 4, 5, null); v.box(x, m - 3, 3, x + 1, m + 4, 4, (a, b) => (noise(a >> 1, b, 2) % 5 === 0 ? '#A7DBF7' : '#3E9BE6')); }
    for (const [x, y] of [[4, 3], [11, 3], [25, 21], [5, 23], [27, 4]]) { v.box(x, y, 5, x + 1, y + 1, 7, '#7A5236'); v.box(x - 1, y - 1, 7, x + 2, y + 2, 11, stof('#4E8F4A', '#5FA957', 3)); }
    v.box(15, 2, 5, 19, 22, 7, plank('#C08A55', 2, 'y')); v.box(18, 2, 7, 19, 22, 8, '#8A5A2E');
  }),
  Atoomnummer: () => ding(34, 34, 34, (v) => {
    for (let a = 0; a < 200; a += 1) { const t = (a / 200) * Math.PI * 2; const [c, s] = [Math.cos(t) * 15, Math.sin(t) * 15]; v.p(Math.round(17 + c), Math.round(17 + s), 17, '#C9D6FF'); v.p(Math.round(17 + c * 0.7), Math.round(17 - c * 0.7), Math.round(17 + s), '#C9D6FF'); v.p(Math.round(17 + s * 0.4), Math.round(17 + s * 0.4), Math.round(17 + c), '#9DB0EA'); }
    for (const [x, y, z, c] of [[15, 15, 15, '#E23B2E'], [19, 15, 16, '#4F8DF0'], [15, 19, 17, '#4F8DF0'], [18, 18, 19, '#E23B2E'], [17, 16, 21, '#E8E4F0'], [20, 20, 15, '#E23B2E']] as [number, number, number, string][]) bol(v, x, y, z, 3.4, c);
    for (const [x, y, z] of [[32, 17, 17], [10, 27, 13], [13, 13, 31]]) bol(v, x, y, z, 2, '#FFD23F');
  }),
  Spanning: () => ding(26, 26, 36, (v) => {
    voet(v);
    buis(v, 13, 13, 3, 24, 7.4, stof('#2B3448', '#323D55', 6)); buis(v, 13, 13, 24, 31, 7.4, stof('#D98A3A', '#E79C50', 5)); buis(v, 13, 13, 31, 33, 3, '#D9DFE8');
    ['..##', '.##.', '####', '..##', '.##.', '.#..'].forEach((r, j) => [...r].forEach((k, i) => { if (k === '#') for (let q = 0; q < 26; q += 1) { const y = 25 - q; const x = 8 + i * 2; for (let dx = 0; dx < 2; dx += 1) if (v.a[v.i(x + dx, y, 20 - j * 2)] && !v.a[v.i(x + dx, y + 1, 20 - j * 2)]) v.box(x + dx, y, 19 - j * 2, x + dx + 1, y + 1, 21 - j * 2, '#FFD23F'); } }));
  }),
};

// ── Relais ────────────────────────────────────────────────────────────────────

export type LampStand = 'uit' | 'aan' | 'stuk';
const KAMER = {
  uit: { muur: '#0F1729', voeg: '#0B1120', steen: '#121C32', kast: '#1C2740', kast2: '#141D31', draad: '#060A13', led: '#7A2A26', knop: '#2C3957' },
  aan: { muur: '#FFC91F', voeg: '#F5BC12', steen: '#FFCF36', kast: '#E3A415', kast2: '#C78A0C', draad: '#9A6700', led: '#2FA36B', knop: '#FFE48A' },
  stuk: { muur: '#4A1420', voeg: '#40101B', steen: '#521826', kast: '#5E2030', kast2: '#431320', draad: '#26080F', led: '#FF5A4F', knop: '#7A3042' },
};
/** De donkere kamer: bakstenen, en links en rechts een relaiskast met draden. */
export function kamer(stand: LampStand, w: number, h: number): Picture {
  const k = KAMER[stand];
  const im = blank(w, h, k.muur);
  for (let y = 0, r = 0; y < h; y += 6, r += 1) {
    fillRect(im, 0, y, w, 1, k.voeg);
    for (let x = r % 2 ? 0 : 7; x < w; x += 14) { fillRect(im, x, y, 1, 6, k.voeg); if (noise(x, r, 3) % 5 === 0) fillRect(im, x + 1, y + 1, 13, 5, k.steen); }
  }
  const kast = (x: number, y: number, b: number, hh: number, rijen: number) => {
    fillRect(im, x + 1, y + hh, b, 2, k.voeg);
    blokje(im, x, y, b, hh, k.kast);
    for (let i = 0; i < rijen; i += 1) {
      const ry = y + 3 + i * 10;
      fillRect(im, x + 2, ry, b - 4, 8, k.kast2);
      for (let q = x + 3; q + 3 < x + b - 2; q += 5) { fillRect(im, q, ry + 1, 3, 4, k.knop); fillRect(im, q, ry + 1, 3, 1, shade(k.knop, 1.15)); fillRect(im, q + 1, ry + 6, 1, 1, noise(q, i, 2) % 3 ? k.led : k.kast); }
    }
  };
  const y = Math.round(h * 0.14);
  fillRect(im, 5, 0, 1, y, k.draad); fillRect(im, 8, 0, 1, y, k.draad); fillRect(im, w - 7, 0, 1, y + 6, k.draad); fillRect(im, w - 10, 0, 1, y + 6, k.draad);
  kast(-3, y, 20, 34, 3);
  kast(w - 17, y + 6, 20, 44, 4);
  fillRect(im, 6, y + 34, 1, 16, k.draad); fillRect(im, 0, y + 50, 7, 1, k.draad); fillRect(im, w - 8, y + 50, 1, 14, k.draad); fillRect(im, w - 8, y + 64, 8, 1, k.draad);
  return im;
}
/** De bouwlamp, 67 bij 90, met kap, kooi en gloeidraad. */
export function bouwlamp(stand: LampStand): Picture {
  const im = blank(67, 92);
  const aan = stand === 'aan';
  const [met, met2, kap, kooi] = aan ? ['#8A5A00', '#6B4500', '#D9971E', '#A86C08'] : ['#2F3950', '#212A3D', '#4A5674', '#26304A'];
  blokje(im, 25, 0, 17, 11, met);
  for (let x = 27; x < 41; x += 3) fillRect(im, x, 2, 1, 8, met2);
  for (let i = 0; i < 17; i += 1) {
    const b = Math.round(26 + Math.sqrt(i / 16) * 31);
    const x = Math.round(33.5 - b / 2);
    fillRect(im, x, 10 + i, b, 1, (q) => { const t = (q - x) / b; return t < 0.12 ? shade(kap, 1.12) : t < 0.24 ? shade(kap, 1.38) : t < 0.7 ? kap : t < 0.88 ? shade(kap, 0.84) : shade(kap, 0.68); });
  }
  blokje(im, 4, 27, 59, 5, met);
  const breed = (y: number) => { const t = (y - 32) / 57; return t < 0.55 ? 19 + 6.5 * Math.sin((t / 0.55) * Math.PI * 0.5) : 25.5 * Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.46) ** 2)); };
  const glas = aan ? '#FFF1B8' : stand === 'stuk' ? '#5B3140' : '#3B4763';
  for (let y = 32; y < 89; y += 1) {
    const b = Math.round(breed(y));
    for (let x = 33 - b; x <= 33 + b; x += 1) {
      const t = (x - 33 + b) / (2 * b + 1);
      let c = t < 0.08 ? shade(glas, 0.9) : t > 0.9 ? shade(glas, 0.72) : t > 0.76 ? shade(glas, 0.86) : glas;
      if (aan) { const d = Math.hypot(x - 33, y - 54); c = d < 13 ? '#FFFFFF' : d < 16 && (x + y) % 2 === 0 ? '#FFFFFF' : t > 0.9 ? '#F5C646' : t > 0.78 ? '#FFE07A' : '#FFF1B8'; }
      fillRect(im, x, y, 1, 1, c);
    }
  }
  const draad = aan ? '#FF8A1F' : '#141B2D';
  const dik = aan ? 3 : 1;
  lijn(im, 26, 32, 26, 50, draad, dik); lijn(im, 40, 32, 40, 50, draad, dik);
  if (stand === 'stuk') { lijn(im, 26, 50, 29, 57, draad, 1); lijn(im, 40, 50, 37, 60, draad, 1); lijn(im, 45, 40, 50, 50, '#D98A98', 1); lijn(im, 50, 50, 46, 58, '#D98A98', 1); lijn(im, 50, 50, 56, 54, '#D98A98', 1); }
  else { lijn(im, 26, 50, 29, 59, draad, dik); lijn(im, 29, 59, 33, 50, draad, dik); lijn(im, 33, 50, 37, 59, draad, dik); lijn(im, 37, 59, 40, 50, draad, dik); }
  const glans = aan ? '#FFFFFF' : shade(glas, 1.5);
  fillRect(im, 14, 42, 3, 18, glans); fillRect(im, 15, 38, 3, 4, glans); fillRect(im, 15, 64, 3, 3, glans);
  for (const kant of [-1, 1]) for (let y = 32; y < 88; y += 1) fillRect(im, Math.round(33 + kant * breed(y) * 0.62), y, 2, 1, kooi);
  for (const y of [47, 68]) { const b = Math.round(breed(y)) + 1; fillRect(im, 33 - b, y, 2 * b + 1, 2, kooi); fillRect(im, 33 - b, y, 2 * b + 1, 1, shade(kooi, 1.25)); }
  fillRect(im, 27, 88, 13, 3, kooi);
  return im;
}
/** Het licht rond de lamp: een lichte cirkel met een korrelige rand. */
export function gloed(r: number): Picture {
  const im = blank(2 * r + 1, 2 * r + 1);
  for (let y = 0; y <= 2 * r; y += 1) for (let x = 0; x <= 2 * r; x += 1) {
    const d = Math.hypot(x - r, y - r) / r;
    if (d < 0.68) fillRect(im, x, y, 1, 1, '#FFE685');
    else if (d < 0.74 ? (x + y) % 2 === 0 : d < 0.95 || (d < 1 && (x + y) % 2 === 0)) fillRect(im, x, y, 1, 1, d < 0.74 ? '#FFE685' : '#FFD84F');
    else if (d < 0.95) fillRect(im, x, y, 1, 1, '#FFD84F');
  }
  return im;
}

// ── Leidingen ─────────────────────────────────────────────────────────────────

export function stookMuur(w: number, h: number): Picture {
  const im = blank(w, h, '#DCE9E6');
  for (let y = 0, r = 0; y < h; y += 9, r += 1) {
    fillRect(im, 0, y, w, 1, '#CFDFDB');
    for (let x = r % 2 ? 0 : 9; x < w; x += 18) fillRect(im, x, y, 1, 9, '#CFDFDB');
  }
  return im;
}
const T = 28;
const KOPER = { rand: '#7E3E1C', diep: '#A85A2C', vol: '#CF7842', licht: '#EC9E6C', glans: '#FBD0AE', flens: '#B4642F' };
const NAT = { rand: '#1D4E86', diep: '#2A6DB0', vol: '#3E9BE6', licht: '#7CC0F5', glans: '#D3EDFF', flens: '#2F6FB4' };
/** Een vak met een stuk buis; de bits zijn boven 1, rechts 2, onder 4, links 8. */
export function buisVak(mask: number, water: boolean): Picture {
  const im = blank(T, T, '#F7FBFA');
  const k = water ? NAT : KOPER;
  fillRect(im, 0, 0, T, 1, '#FFFFFF');
  fillRect(im, 0, T - 2, T, 2, '#D5E3DF');
  fillRect(im, T - 1, 0, 1, T, '#E4EEEB');
  const m = (T - 1) / 2;
  const kanten = [1, 2, 4, 8].filter((b) => mask & b);
  const bocht = kanten.length === 2 && mask !== 5 && mask !== 10;
  /** Hoe ver van het hart van de buis (0 tot 1), en naar welke kant: min is het licht. */
  const hart = (x: number, y: number): [number, number] | null => {
    let beste: [number, number] | null = null;
    const neem = (d: number, s: number) => { if (d <= 5.6 && (!beste || d < beste[0])) beste = [d, s]; };
    if (bocht) {
      const hx = mask & 2 ? T - 0.5 : -0.5;
      const hy = mask & 4 ? T - 0.5 : -0.5;
      const r = Math.hypot(x - hx, y - hy);
      const s = r - T / 2;
      const naar = ((x - hx) / (r || 1)) * -0.7 + ((y - hy) / (r || 1)) * -0.7;
      neem(Math.abs(s), -s * Math.sign(naar || 1) * (Math.abs(naar) > 0.25 ? 1 : 0.4));
      return beste;
    }
    for (const b of kanten) {
      if (b === 1 && y <= m + 0.5) neem(Math.abs(x - m), x - m);
      if (b === 4 && y >= m - 0.5) neem(Math.abs(x - m), x - m);
      if (b === 8 && x <= m + 0.5) neem(Math.abs(y - m), y - m);
      if (b === 2 && x >= m - 0.5) neem(Math.abs(y - m), y - m);
    }
    return beste;
  };
  for (let y = 0; y < T; y += 1) for (let x = 0; x < T; x += 1) if (!hart(x, y) && (hart(x, y - 2) || hart(x - 1, y - 2))) fillRect(im, x, y, 1, 1, '#C9DAD6');
  for (let y = 0; y < T; y += 1) for (let x = 0; x < T; x += 1) {
    const q = hart(x, y);
    if (!q) continue;
    const [d, s] = q;
    fillRect(im, x, y, 1, 1, d > 4.6 ? k.rand : s < -2.6 ? k.licht : s < -1.4 ? k.glans : s < 0.6 ? k.licht : s < 2.6 ? k.vol : k.diep);
  }
  if (water) for (const b of kanten) { const [x, y] = b === 1 ? [m + 1, 5] : b === 4 ? [m, T - 7] : b === 8 ? [5, m + 1] : [T - 7, m]; fillRect(im, Math.round(x), Math.round(y), 2, 1, '#FFFFFF'); }
  // De flens waar een buis het vak verlaat: zo zie je of twee stukken op elkaar passen.
  for (const b of kanten) {
    const lig = b === 1 || b === 4;
    const [x, y, w, h] = b === 1 ? [6, 0, 16, 3] : b === 4 ? [6, T - 3, 16, 3] : b === 8 ? [0, 6, 3, 16] : [T - 3, 6, 3, 16];
    fillRect(im, x, y, w, h, k.flens);
    if (lig) { fillRect(im, x, y, w, 1, k.licht); fillRect(im, x + w - 2, y, 2, h, k.rand); fillRect(im, x + 2, y + 1, 1, 1, k.glans); fillRect(im, x, y + h - 1, w, 1, k.diep); }
    else { fillRect(im, x, y, w, 2, k.licht); fillRect(im, x, y + h - 2, w, 2, k.rand); fillRect(im, x + 1, y + 2, 1, 2, k.glans); }
  }
  if (kanten.length === 1) {
    for (let y = -9; y <= 9; y += 1) for (let x = -9; x <= 9; x += 1) {
      const d = Math.hypot(x, y);
      const cx = 14 + x; const cy = 13 + y;
      if (d <= 8.2) { fillRect(im, cx, cy + 2, 1, 1, '#7A1F18'); }
    }
    for (let y = -9; y <= 9; y += 1) for (let x = -9; x <= 9; x += 1) {
      const d = Math.hypot(x, y);
      if (d > 8.2) continue;
      const c = d > 5.4 ? (y < -4 || (x < -4 && y < 2) ? '#F4675B' : '#D83A2E') : Math.abs(x) <= 1 || Math.abs(y) <= 1 ? (y <= -1 && Math.abs(y) <= 1 ? '#F4675B' : '#D83A2E') : null;
      fillRect(im, 14 + x, 13 + y, 1, 1, c ?? '#FFFFFF');
    }
    fillRect(im, 12, 11, 5, 5, '#7A1F18'); fillRect(im, 13, 12, 3, 3, '#F0B429'); fillRect(im, 13, 12, 2, 1, '#FFE08A');
  }
  return im;
}
/** De ketel onderaan, met meters, een vuurdeurtje en buizen. Heet: de meters slaan uit en het vuur brandt. */
export function ketel(W: number, H: number, heet: boolean): Picture {
  const im = blank(W, H);
  const vloer = Math.round(H * 0.72);
  fillRect(im, 0, vloer, W, H - vloer, (x, y) => (y === vloer ? '#A9C0BB' : (y - vloer) % 6 === 5 || (x + (Math.floor((y - vloer) / 6) % 2) * 8) % 16 === 0 ? '#7E9893' : '#8FA8A3'));
  const b = Math.min(W - 20, 140);
  const x = Math.round((W - b) / 2);
  // De buizen naar de muur.
  for (const [px, pw] of [[0, x + 6], [x + b - 6, W - x - b + 6]]) { fillRect(im, px, 12, pw, 7, KOPER.vol); fillRect(im, px, 12, pw, 1, KOPER.licht); fillRect(im, px, 13, pw, 1, KOPER.glans); fillRect(im, px, 17, pw, 1, KOPER.diep); fillRect(im, px, 18, pw, 1, KOPER.rand); }
  for (const q of [x - 3, x + b - 1]) blokje(im, q, 9, 4, 13, '#B4642F');
  const c = '#2F6F8F';
  for (let y = 1; y < H; y += 1) {
    const in_ = y < 5 ? 5 - y : 0;
    fillRect(im, x + in_, y, b - 2 * in_, 1, y < 3 ? '#77B3D2' : y < 7 ? '#4B8FB2' : y > H - 9 ? '#235870' : c);
    fillRect(im, x + b - in_ - 4, y, 4, 1, '#235870');
    fillRect(im, x + in_, y, 2, 1, '#4B8FB2');
  }
  for (const q of [0.2, 0.8]) { const sx = x + Math.round(b * q); fillRect(im, sx, 1, 3, H, '#235870'); fillRect(im, sx, 1, 1, H, '#4B8FB2'); for (let y = 5; y < H; y += 7) fillRect(im, sx + 1, y, 1, 1, '#9CC9DF'); }
  const cy = Math.round(Math.min(17, H * 0.44));
  [0.36, 0.64].forEach((p, i) => {
    const cx = x + Math.round(b * p);
    schijf(im, cx, cy + 1, 11.4, '#1C4A60'); schijf(im, cx, cy, 11, '#C9D2DC'); schijf(im, cx, cy, 9, '#FFFFFF');
    for (let a = 0; a <= 8; a += 1) { const h = Math.PI * (0.8 + a * 0.175); fillRect(im, Math.round(cx + Math.cos(h) * 7), Math.round(cy + Math.sin(h) * 7), 1, 1, a > 6 ? '#D83A2E' : '#8792A8'); }
    const h = (((heet ? 60 : i ? -30 : -60) - 90) * Math.PI) / 180;
    lijn(im, cx, cy, cx + 6 * Math.cos(h), cy + 6 * Math.sin(h), '#C8372D', 2);
    fillRect(im, cx - 1, cy - 1, 3, 3, '#1D2742');
  });
  if (H > 38) {
    const dx = Math.round(W / 2) - 13;
    blokje(im, dx, 31, 26, Math.max(6, H - 33), '#3B4763');
    fillRect(im, dx + 3, 34, 20, Math.max(2, H - 39), heet ? '#FF8A1F' : '#1B2130');
    if (heet) for (let i = 0; i < 20; i += 1) fillRect(im, dx + 3 + i, 34 + (noise(i, 2, 2) % 3), 1, H - 39 - (noise(i, 2, 2) % 3), i % 4 < 2 ? '#FFD23F' : '#FF8A1F');
    for (let i = 3; i < 22; i += 5) fillRect(im, dx + i, 34, 1, Math.max(2, H - 39), '#56638A');
  }
  return im;
}

// ── Zekeringkast ──────────────────────────────────────────────────────────────

export function bakstenen(w: number, h: number): Picture {
  const im = blank(w, h, '#5A4438');
  for (let y = 0, r = 0; y < h; y += 7, r += 1) for (let x = r % 2 ? -8 : 0, i = 0; x < w; x += 16, i += 1) {
    const c = ['#664E41', '#6C5345', '#5F483C', '#664E41'][noise(i, r, 5) % 4];
    fillRect(im, x, y, 15, 6, (a, b) => (noise(a, b, r) % 13 === 0 ? shade(c, 0.92) : c));
    fillRect(im, x, y, 15, 1, shade(c, 1.1));
    fillRect(im, x, y + 5, 15, 1, shade(c, 0.82));
  }
  // Leidingen van boven naar de kast, en eronder weer weg.
  for (const [q, c] of [[0.3, '#D83A2E'], [0.36, '#2F6FB4'], [0.42, '#2FA36B']] as [number, string][]) { const x = Math.round(w * q); fillRect(im, x, 0, 3, h, c); fillRect(im, x, 0, 1, h, shade(c, 1.3)); fillRect(im, x + 2, 0, 1, h, shade(c, 0.66)); fillRect(im, x + 3, 0, 1, h, '#46342A'); }
  for (let y = 5; y < h; y += 26) { fillRect(im, Math.round(w * 0.3) - 2, y, Math.round(w * 0.12) + 7, 3, '#96A0B0'); fillRect(im, Math.round(w * 0.3) - 2, y, Math.round(w * 0.12) + 7, 1, '#C8CFD9'); }
  return im;
}
export function kastPlaat(W: number, H: number): Picture {
  const im = blank(W, H, '#C8CFD9');
  fillRect(im, 0, 0, W, 3, '#EEF1F6');
  fillRect(im, 0, 0, 2, H, '#DDE2EA');
  fillRect(im, W - 2, 0, 2, H, '#A6AFBE');
  fillRect(im, 0, H - 4, W, 4, '#96A0B0');
  fillRect(im, 0, H - 1, W, 1, '#717C8F');
  for (const x of [3, W - 6]) for (const y of [4, H - 9]) { fillRect(im, x, y, 3, 3, '#8792A8'); fillRect(im, x, y, 2, 1, '#F4F6FA'); fillRect(im, x + 1, y + 1, 1, 1, '#4C5877'); }
  return im;
}
/** Een lamp boven een hendel, in een vak van W bij H pixels. */
export function zekering(aan: boolean, W: number, H: number): Picture {
  const im = blank(W, H, '#F4F6FA');
  fillRect(im, 0, 0, W, 1, '#FFFFFF');
  fillRect(im, W - 1, 0, 1, H, '#DCE2EB');
  fillRect(im, 0, H - 2, W, 2, '#C3CBD8');
  const cx = Math.floor(W / 2);
  const r = Math.min(9, Math.floor(W * 0.27), Math.floor(H * 0.19));
  const ly = Math.max(r + 3, Math.round(H * 0.25));
  if (aan) for (let y = Math.max(0, ly - r - 4); y <= ly + r + 4; y += 1) for (let x = cx - r - 4; x <= cx + r + 4; x += 1) { const d = Math.hypot(x - cx, y - ly); if (d <= r + 4 && (d < r + 2.4 || (x + y) % 2 === 0)) fillRect(im, x, y, 1, 1, '#FFE99A'); }
  schijf(im, cx, ly + 1, r + 0.4, '#5C6A85');
  schijf(im, cx, ly, r + 0.4, '#9AA6BC');
  schijf(im, cx, ly, r - 1.4, (x, y) => (aan ? (x + y > cx + ly + r * 0.8 ? '#E89A12' : '#FFC21F') : x + y > cx + ly + r * 0.8 ? '#1E2637' : '#323D55'));
  if (aan) { schijf(im, cx, ly, Math.max(1, r - 5), '#FFE88F'); fillRect(im, cx - Math.floor(r / 2), ly - Math.floor(r / 2), 2, 2, '#FFFFFF'); }
  else fillRect(im, cx - Math.floor(r / 2), ly - Math.floor(r / 2), 2, 1, '#8792A8');
  const b = Math.min(18, W - 8);
  const y0 = ly + r + 4;
  const h = Math.min(27, H - y0 - 4);
  const x0 = cx - Math.floor(b / 2);
  const y1 = y0 + Math.max(0, Math.floor((H - 3 - y0 - h) / 2));
  fillRect(im, x0, y1, b, h, '#1D2742'); fillRect(im, x0, y1, b, 1, '#3B4763'); fillRect(im, x0 + b - 1, y1, 1, h, '#111829');
  const hh = Math.max(5, Math.floor(h * 0.54));
  const hy = aan ? y1 + 2 : y1 + h - hh - 2;
  const c = aan ? '#2FA36B' : '#D83A2E';
  blokje(im, x0 + 2, hy, b - 4, hh, c);
  if (aan) { fillRect(im, x0 + 2, hy, b - 4, 2, '#7FE0AE'); fillRect(im, x0 + 2, hy + hh, b - 4, 2, '#1B6B45'); fillRect(im, cx - 1, hy + 4, 2, Math.max(2, hh - 7), '#FFFFFF'); }
  else { fillRect(im, x0 + 2, hy + hh - 2, b - 4, 2, '#8E1F16'); fillRect(im, x0 + 2, hy - 2, b - 4, 2, '#F4837A'); const o = Math.max(1, Math.floor(hh / 2) - 2); fillRect(im, cx - 2, hy + o, 4, 4, '#FFFFFF'); fillRect(im, cx - 1, hy + o + 1, 2, 2, c); }
  return im;
}

// ── Magazijn ──────────────────────────────────────────────────────────────────

const HOUT = ['#C79257', '#B98650', '#D3A067', '#A9713B'];
/** Rekken vol kisten tegen de achterwand, wat in de mist zodat het bord vooraan staat. */
export function rekken(w: number, h: number): Picture {
  const mist = (c: string, t = 0.42) => mix(c, '#8D97A6', t);
  const im = blank(w, h, '#7C8798');
  const verd = 27;
  for (let y = -6, r = 0; y < h; y += verd, r += 1) {
    const v = y + verd;
    for (let x = 3, i = 0; x < w; i += 1) {
      const soort = noise(i, r, 7) % 7;
      const b = 9 + (noise(i, r, 3) % 7);
      const hh = 8 + (noise(i, r, 11) % 11);
      if (soort > 0) {
        const c = mist(soort === 1 ? '#3E7CB8' : soort === 2 ? '#D9863A' : HOUT[noise(i, r, 2) % 4]);
        for (let d = 0; d < 3; d += 1) { fillRect(im, x + 1 + d, v - 4 - hh - d, b, 1, shade(c, 1.15)); fillRect(im, x + b + d, v - 3 - hh - d, 1, hh, shade(c, 0.74)); }
        fillRect(im, x, v - 3 - hh, b, hh, (_, q) => ((q - v) % 4 === 0 ? shade(c, 0.86) : c));
        fillRect(im, x, v - 3 - hh, b, 1, shade(c, 1.12)); fillRect(im, x, v - 3 - hh, 1, hh, shade(c, 1.08));
        if (soort > 3) fillRect(im, x + 3, v - 1 - hh, 3, 3, mist('#F4F6FA', 0.2));
      }
      x += b + 5;
    }
    fillRect(im, 0, v - 3, w, 3, mist('#F08A2C', 0.3)); fillRect(im, 0, v - 3, w, 1, mist('#FFB062', 0.3)); fillRect(im, 0, v, w, 1, '#5F6979');
  }
  for (let x = 0; x < w; x += 43) { fillRect(im, x, 0, 3, h, mist('#2F62A3', 0.25)); fillRect(im, x, 0, 1, h, mist('#5E8FCC', 0.25)); for (let y = 2; y < h; y += 5) fillRect(im, x + 1, y, 1, 2, '#3E5678'); }
  return im;
}
export function vloer(W: number, H: number): Picture {
  const im = blank(W, H);
  fillRect(im, 0, 0, W, H, (x, y) => (y < 2 ? '#B4BCC8' : noise(x >> 2, y >> 1, 3) % 7 === 0 ? '#939DAC' : '#9BA5B3'));
  fillRect(im, 0, Math.round(H * 0.62), W, 2, (x) => (x % 12 < 8 ? '#FFD23F' : '#9BA5B3'));
  return im;
}
/** De gele en zwarte rand rond het bord, 7 pixels breed, met een betonnen vloer erin. */
export function gevaarRand(N: number): Picture {
  const im = blank(N, N);
  fillRect(im, 0, 0, N, N, (x, y) => (Math.floor((x + y) / 7) % 2 ? '#FFD23F' : '#1D2742'));
  fillRect(im, 0, 0, N, 1, (x, y) => (Math.floor((x + y) / 7) % 2 ? '#FFEA9E' : '#3B4763'));
  fillRect(im, 0, N - 2, N, 2, (x, y) => (Math.floor((x + y) / 7) % 2 ? '#C9981A' : '#0E1526'));
  fillRect(im, 5, 5, N - 10, N - 10, '#2B3347');
  fillRect(im, 6, 7, N - 12, N - 13, (x, y) => (noise(x >> 1, y >> 1, 4) % 9 === 0 ? '#485262' : '#4F5968'));
  const s = (N - 14) / 3;
  for (let i = 1; i < 3; i += 1) { const p = Math.round(7 + s * i); for (let q = 9; q < N - 9; q += 6) { fillRect(im, p, q, 1, 3, '#66717F'); fillRect(im, q, p, 3, 1, '#66717F'); } }
  return im;
}
/** Een houten kist van N pixels: planken, een kader, ijzeren hoeken en een onderkant met dikte. */
export function kist(N: number, thuis: boolean): Picture {
  const im = blank(N, N);
  const c = thuis ? '#E8A93E' : '#D09A5E';
  const H = N - 4;
  fillRect(im, 0, H, N, 4, shade(c, 0.46)); fillRect(im, 1, N - 1, N - 2, 1, shade(c, 0.34));
  for (let x = 9; x < N; x += 11) fillRect(im, x, H, 1, 4, shade(c, 0.34));
  fillRect(im, 0, 0, N, H, (x, y) => { const p = Math.floor((x - 7) / 9); return (x - 7) % 9 === 0 ? shade(c, 0.8) : noise(x, y >> 3, p) % 9 === 0 ? shade(c, 0.93) : p % 2 ? shade(c, 0.97) : c; });
  const lat = (x: number, y: number, w: number, h: number, f: number) => { fillRect(im, x, y, w, h, (a, b) => shade(c, noise(w > h ? a >> 2 : a, w > h ? b : b >> 2, 6) % 6 === 0 ? f * 0.94 : f)); };
  fillRect(im, 7, 7, N - 14, 2, shade(c, 0.68)); fillRect(im, 7, 7, 2, H - 14, shade(c, 0.76));
  lat(0, 0, 7, H, 1.1); lat(N - 7, 0, 7, H, 0.84); lat(0, 0, N, 7, 1.18); lat(0, H - 7, N, 7, 0.9);
  fillRect(im, 0, 0, N, 1, shade(c, 1.36)); fillRect(im, 0, 0, 1, H, shade(c, 1.24)); fillRect(im, N - 1, 0, 1, H, shade(c, 0.66)); fillRect(im, 7, H - 7, N - 14, 1, shade(c, 1.12)); fillRect(im, 0, H - 1, N, 1, shade(c, 0.72));
  for (const x of [0, N - 7]) for (const y of [0, H - 7]) { fillRect(im, x, y, 7, 7, '#5E6A80'); fillRect(im, x, y, 7, 1, '#8E9AB2'); fillRect(im, x, y, 1, 7, '#7C89A2'); fillRect(im, x, y + 6, 7, 1, '#414B5F'); fillRect(im, x + 6, y, 1, 7, '#4C5870'); fillRect(im, x + 2, y + 2, 3, 3, '#C3CBD8'); fillRect(im, x + 3, y + 3, 2, 2, '#7C89A2'); }
  if (thuis) {
    const [vx, vy] = [N - 17, 4];
    fillRect(im, vx + 1, vy, 11, 13, '#12623C'); fillRect(im, vx, vy + 1, 13, 11, '#12623C'); fillRect(im, vx + 1, vy + 1, 11, 10, '#1FA365'); fillRect(im, vx + 1, vy + 1, 11, 1, '#5CD69A');
    for (const [x, y] of [[3, 6], [4, 7], [5, 8], [6, 7], [7, 6], [8, 5], [9, 4]]) fillRect(im, vx + x - 1, vy + y - 1, 2, 2, '#FFFFFF');
  }
  return im;
}
export const heftruck = () => ding(46, 20, 36, (v) => {
  const g = stof('#FFB01F', '#FFBC40', 7);
  v.box(4, 3, 4, 26, 17, 13, g); v.box(4, 3, 4, 26, 17, 6, '#C97F0A'); v.box(3, 4, 6, 5, 16, 14, '#3B4763');
  for (let x = 6; x < 24; x += 4) v.box(x, 16, 7, x + 2, 17, 9, '#1D2742');
  for (const x of [5, 19]) for (const y of [1, 16]) for (let dx = 0; dx < 7; dx += 1) for (let z = 0; z < 7; z += 1) if (Math.hypot(dx - 3, z - 3) <= 3.4) v.box(x + dx, y, z, x + dx + 1, y + 3, z + 1, Math.hypot(dx - 3, z - 3) < 1.6 ? '#C9D2DC' : '#1D2742');
  v.box(9, 6, 13, 16, 14, 15, '#2B3448'); v.box(8, 6, 13, 10, 14, 20, '#2B3448');
  for (const y of [4, 15]) { v.box(6, y, 13, 8, y + 1, 29, '#1D2742'); v.box(20, y, 13, 22, y + 1, 29, '#1D2742'); }
  v.box(5, 3, 29, 23, 17, 31, '#33405F'); v.box(12, 9, 31, 14, 11, 33, '#FF8A1F');
  v.box(11, 8, 15, 15, 12, 21, '#2F6FB4'); v.box(11, 8, 21, 15, 12, 25, '#EDB98F'); v.box(10, 7, 25, 16, 13, 27, '#FFFFFF'); v.box(14, 9, 23, 15, 10, 24, '#2B2B33'); v.box(14, 11, 23, 15, 12, 24, '#2B2B33');
  for (const y of [5, 13]) v.box(27, y, 1, 29, y + 2, 34, '#4C5877');
  v.box(27, 5, 32, 29, 15, 34, '#4C5877'); v.box(29, 5, 3, 30, 15, 12, '#33405F');
  for (const y of [5, 13]) v.box(29, y, 3, 45, y + 2, 4, '#1D2742');
  v.box(31, 3, 4, 45, 17, 17, plank('#D09A5E', 4)); for (const x of [31, 44]) v.box(x, 3, 4, x + 1, 17, 17, '#B07A42'); v.box(31, 9, 16, 45, 11, 17, '#E9C38E');
});

// ── Geheugenchip ──────────────────────────────────────────────────────────────

/** De printplaat: banen onder 45 graden, gaatjes en onderdelen langs de rand. Onderaan rustig, daar staat tekst. */
export function print(w: number, h: number): Picture {
  const im = blank(w, h, '#12478A');
  fillRect(im, 0, 0, w, h, (x, y) => (noise(x >> 1, y >> 1, 8) % 17 === 0 ? '#114482' : '#12478A'));
  const baan = (pts: [number, number][], c = '#2360AC') => { for (let i = 1; i < pts.length; i += 1) lijn(im, ...pts[i - 1], ...pts[i], c, 1); for (const [x, y] of [pts[0], pts[pts.length - 1]]) { fillRect(im, x - 1, y - 1, 3, 3, '#D9A83A'); fillRect(im, x, y, 1, 1, '#0B2C58'); } };
  const m = Math.round(w / 2);
  for (let i = 0; i < 7; i += 1) {
    const x = Math.round(w * 0.14 + (i * w * 0.72) / 6);
    const uit = Math.round((x - m) * 0.35);
    const top = Math.round(h * 0.15) - Math.abs(i - 3) * 2;
    baan([[x + uit, top], [x + uit, top + 5], [x, top + 5 + Math.abs(uit)], [x, Math.round(h * 0.3)]]);
    baan([[x, Math.round(h * 0.62)], [x, Math.round(h * 0.79) - Math.abs(uit)], [x + uit, Math.round(h * 0.79)], [x + uit, Math.round(h * 0.82) + Math.abs(i - 3)]]);
  }
  const weerstand = (x: number, y: number, r: string) => { fillRect(im, x - 3, y + 2, 15, 1, '#C3CBD8'); blokje(im, x, y, 9, 5, '#E3C58F'); fillRect(im, x + 2, y, 1, 5, r); fillRect(im, x + 4, y, 1, 5, '#1D2742'); fillRect(im, x + 6, y, 1, 5, '#D9A83A'); };
  const elco = (x: number, y: number) => { schijf(im, x + 1, y + 2, 5, '#0C356A'); schijf(im, x, y, 5, '#33405F'); schijf(im, x, y, 4, '#C3CBD8'); fillRect(im, x - 3, y, 7, 1, '#8792A8'); fillRect(im, x, y - 3, 1, 7, '#8792A8'); };
  const y = Math.round(h * 0.125);
  if (h > 150) { weerstand(7, y - 1, '#D83A2E'); elco(w - 11, y + 2); elco(w - 23, y + 1); }
  weerstand(w - 18, Math.round(h * 0.86), '#2FA36B'); elco(9, Math.round(h * 0.865));
  return im;
}
/** Het huis van de chip met pootjes boven en onder; de binnenkant is N bij N, de pootjes steken 8 uit. */
export function chipHuis(N: number): Picture {
  const im = blank(N, N + 16);
  const n = 9;
  const s = (N - 14) / n;
  for (let i = 0; i < n; i += 1) {
    const x = Math.round(7 + s * (i + 0.5)) - 2;
    for (const y of [0, N + 5]) { fillRect(im, x, y, 5, 11, '#C3CBD8'); fillRect(im, x, y, 1, 11, '#F4F6FA'); fillRect(im, x + 4, y, 1, 11, '#8792A8'); }
    fillRect(im, x, 0, 5, 1, '#FFFFFF'); fillRect(im, x, 14, 5, 1, '#8792A8'); fillRect(im, x, N + 14, 5, 2, '#8792A8');
  }
  const y = 8;
  fillRect(im, 1, y, N - 2, N, '#141A29'); fillRect(im, 0, y + 1, N, N - 2, '#141A29');
  fillRect(im, 1, y, N - 2, 2, '#4A5674'); fillRect(im, 0, y + 2, 1, N - 4, '#2B3650'); fillRect(im, N - 1, y + 2, 1, N - 4, '#0A0E18'); fillRect(im, 1, y + N - 2, N - 2, 2, '#0A0E18');
  fillRect(im, 2, y + 2, 2, 2, '#FFD23F');
  return im;
}
export type Cel = 'uit' | 'aan' | 'juist' | 'fout';
const CEL: Record<Cel, [string, string]> = { uit: ['#2B3757', '#7284B5'], aan: ['#FFD23F', '#FFF3C4'], juist: ['#35C27E', '#B9F2D4'], fout: ['#FF5A4F', '#FFD0CB'] };
export function cel(stand: Cel, N: number): Picture {
  const im = blank(N, N);
  const [c, rand] = CEL[stand];
  fillRect(im, 1, 0, N - 2, N, rand); fillRect(im, 0, 1, N, N - 2, rand);
  fillRect(im, 1, N - 1, N - 2, 1, shade(rand, 0.62)); fillRect(im, N - 1, 1, 1, N - 2, shade(rand, 0.78));
  fillRect(im, 1, 1, N - 2, N - 2, c); fillRect(im, 1, 1, N - 2, 2, shade(c, stand === 'uit' ? 1.35 : 1.18)); fillRect(im, 1, N - 3, N - 2, 2, shade(c, 0.74)); fillRect(im, N - 2, 2, 1, N - 4, shade(c, 0.84));
  const m = Math.floor(N / 2);
  if (stand === 'uit') { fillRect(im, m - 2, m - 2, 4, 4, '#1D2740'); fillRect(im, m - 1, m - 1, 2, 2, '#3D4C74'); }
  if (stand === 'aan') { const r = Math.max(2, Math.round(N * 0.2)); fillRect(im, m - r, m - r + 1, 2 * r, 2 * r - 2, '#FFF3C4'); fillRect(im, m - r + 1, m - r, 2 * r - 2, 2 * r, '#FFF3C4'); fillRect(im, m - r + 1, m - r + 1, 2 * r - 2, 2 * r - 2, '#FFFFFF'); }
  const d = N > 20 ? 3 : 2;
  const q = Math.max(3, Math.round(N * 0.2));
  if (stand === 'juist') { lijn(im, m - q, m, m - 1, m + q - 1, '#FFFFFF', d); lijn(im, m - 1, m + q - 1, m + q, m - q + 1, '#FFFFFF', d); }
  if (stand === 'fout') { lijn(im, m - q, m - q, m + q, m + q, '#FFFFFF', d); lijn(im, m + q, m - q, m - q, m + q, '#FFFFFF', d); }
  return im;
}
