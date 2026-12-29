import { blank, bol, buis, ding, fillRect, mix, noise, shade, type Picture } from './blok';

/** De quiz en Almadle: de studio met het publiek, de klok, en de beker. */

/** Een tv-studio: een muur van lichtvakjes, een rail met spots en hun bundels. */
export function studio(w: number, h: number): Picture {
  const im = blank(w, h);
  fillRect(im, 0, 0, w, h, (x, y) => {
    if (x % 10 === 9 || y % 10 === 9) return '#22338F';
    const n = noise(Math.floor(x / 10), Math.floor(y / 10), 6) % 9;
    const c = n === 0 ? '#3D54C8' : n < 3 ? '#3148B6' : '#2B3FA8';
    return x % 10 === 0 || y % 10 === 0 ? shade(c, 1.1) : c;
  });
  const rail = 26;
  const spots = [Math.round(w * 0.12), Math.round(w * 0.5), Math.round(w * 0.88)];
  spots.forEach((s, i) => {
    const doel = [w * 0.42, w * 0.5, w * 0.58][i];
    for (let y = rail + 9; y < h * 0.7; y += 1) {
      const f = (y - rail - 9) / (h * 0.5);
      const m = s + (doel - s) * f;
      const b = 4 + f * w * 0.24;
      for (let x = Math.floor(m - b); x < m + b; x += 1) if (x >= 0 && x < w && ((x + y) % 2 === 0) && (f < 0.45 || y % 2 === 0)) fillRect(im, x, y, 1, 1, f < 0.25 ? '#8C9CEB' : '#5B70DA');
    }
  });
  for (let x = 0; x < w; x += 1) {
    fillRect(im, x, rail - 2, 1, 1, '#8E98B8');
    fillRect(im, x, rail + 2, 1, 1, '#5A6486');
    if (x % 6 < 4) fillRect(im, x, rail - 2 + Math.abs((x % 6) - 1), 1, 2, '#6F7A9E');
  }
  spots.forEach((s, i) => {
    fillRect(im, s - 1, rail + 2, 3, 3, '#5A6486');
    fillRect(im, s - 5, rail + 4, 11, 7, (x, y) => (y === rail + 4 ? '#39425E' : '#1B2138'));
    fillRect(im, s - 5, rail + 11, 11, 2, ['#FFD23F', '#FFFFFF', '#FFD23F'][i]);
    fillRect(im, s - 3, rail + 13, 7, 1, '#FFF3C4');
  });
  return im;
}

const HAAR = ['#3B2417', '#6B4226', '#C9973F', '#1D1A1C', '#8A4B28', '#E0B65C', '#5A3A2A'];
const TRUI = ['#E4572E', '#2F9E6B', '#FFD23F', '#8A66C8', '#F3EFE4', '#1D7F86', '#C8372D'];
/** Het publiek, van achteren gezien, tegen de onderkant. */
export function publiek(w: number, h: number): Picture {
  const im = blank(w, h);
  for (const [rij, dy] of [[0, 8], [1, 0]] as const)
    for (let i = -1; i * 15 < w + 8; i += 1) {
      const x = i * 15 + rij * 7 + (noise(i, rij, 3) % 3);
      const y = h - 17 - dy + (noise(i, rij, 5) % 3) + rij * 3;
      const [haar, trui] = [HAAR[noise(i, rij, 8) % 7], TRUI[noise(i, rij, 2) % 7]].map((c) => (rij ? c : mix(c, '#1B2A7A', 0.45)));
      fillRect(im, x - 2, y + 9, 13, h, (a, b) => (b === y + 9 ? shade(trui, 1.12) : a === x + 10 ? shade(trui, 0.8) : trui));
      fillRect(im, x + 3, y + 7, 3, 3, rij ? '#D7A078' : '#6B6488');
      const lang = noise(i, rij, 4) % 3 === 0;
      fillRect(im, x, y, 9, lang ? 11 : 8, (a, b) => (b === y ? shade(haar, 1.25) : a === x + 8 ? shade(haar, 0.8) : noise(a, b, 3) % 6 === 0 ? shade(haar, 0.88) : haar));
      if (!lang) { fillRect(im, x - 1, y + 4, 1, 2, rij ? '#D7A078' : '#6B6488'); fillRect(im, x + 9, y + 4, 1, 2, rij ? '#C68A60' : '#6B6488'); }
    }
  return im;
}
/** De klok: een ring van twintig vakjes die een voor een uitgaan. */
export function klokring(r: number, vol: number, laag: boolean): Picture {
  const n = r * 2 + 1;
  const im = blank(n, n + 2);
  for (let y = 0; y < n + 2; y += 1)
    for (let x = 0; x < n; x += 1) {
      const d = Math.hypot(x - r, y - r);
      if (d > r + 0.3) { if (Math.hypot(x - r, y - 2 - r) <= r + 0.3) fillRect(im, x, y, 1, 1, '#A9B4DE'); continue; }
      let c = '#FFFFFF';
      if (d > r * 0.66 && d < r * 0.92) {
        const q = ((((Math.atan2(y - r, x - r) + Math.PI / 2) / (2 * Math.PI)) % 1) + 1) % 1;
        const vak = Math.floor(q * 20);
        c = vak < vol ? (laag ? '#D92D20' : d > r * 0.84 ? '#FF9A5C' : '#FF7A3C') : '#DDE3F6';
        const rest = q * 20 - vak;
        if (rest < 0.12) c = '#FFFFFF';
      }
      fillRect(im, x, y, 1, 1, c);
    }
  return im;
}
const VINK = ['0000000011', '0000000111', '0000001110', '1100011100', '1110111000', '0111110000', '0011100000', '0001000000'];
const KRUIS = ['11000011', '11100111', '01111110', '00111100', '00111100', '01111110', '11100111', '11000011'];
/** Een medaille met een vinkje of een kruisje. */
export function merk(goed: boolean): Picture {
  const im = blank(26, 28);
  const c = goed ? '#1C8A57' : '#C22B22';
  for (let y = 0; y < 28; y += 1)
    for (let x = 0; x < 26; x += 1) {
      const d = Math.hypot(x - 12.5, y - 12.5);
      if (d <= 13) fillRect(im, x, y, 1, 1, d > 11 ? '#FFFFFF' : x + y < 17 ? shade(c, 1.2) : x + y > 32 ? shade(c, 0.85) : c);
      else if (Math.hypot(x - 12.5, y - 14.5) <= 13) fillRect(im, x, y, 1, 1, '#A9B4DE');
    }
  const g = goed ? VINK : KRUIS;
  g.forEach((r, y) => [...r].forEach((b, x) => { if (b === '1') { fillRect(im, x + (goed ? 8 : 9), y + 9, 1, 2, '#FFFFFF'); } }));
  return im;
}
/** Een vierkantje met de letter van een antwoord. */
export function lettervak(): Picture {
  const im = blank(17, 17);
  fillRect(im, 0, 1, 17, 16, '#C9981A');
  fillRect(im, 0, 0, 17, 15, (x, y) => (y === 0 || x === 0 ? '#FFE99A' : x === 16 || y === 14 ? '#EDBB22' : '#FFD23F'));
  return im;
}
/** De beker voor wie het raadde. */
export const beker = () =>
  ding(30, 20, 34, (v) => {
    const g = (x: number, y: number) => (x + y < 22 ? '#FFE27A' : x + y > 30 ? '#D9A41C' : '#FFD23F');
    v.box(8, 4, 0, 22, 16, 5, '#5A3A2A');
    v.box(9, 5, 5, 21, 15, 7, '#7A5236');
    buis(v, 14.5, 9.5, 7, 13, 2.2, '#D9A41C');
    bol(v, 14.5, 9.5, 21, 9, g, 9);
    v.box(0, 0, 24, 30, 20, 34, null);
    buis(v, 14.5, 9.5, 22, 27, 9.4, g);
    buis(v, 14.5, 9.5, 25, 28, 7.6, null);
    for (const x of [2, 25]) for (const [z0, z1] of [[15, 17], [24, 26]]) v.box(x, 8, z0, x + 4, 11, z1, '#E9B920');
    for (const x of [1, 27]) v.box(x, 8, 16, x + 2, 11, 25, '#E9B920');
  });
