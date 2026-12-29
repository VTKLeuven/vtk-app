import { t } from '../../i18n';
import { STUDY_LOOK_DEFAULT } from '../../api/contract';
import { miniPicture, type MiniColors } from '../../avatar/mini';
import { buildFigure } from '../../avatar/voxel';
import { banden, blank, boompje, breedte, buis, crop, ding, fillRect, front, heuvel, letters, metsel, mix, noise, paste, plank, shade, sterren, stof, tekstBeeld, wolk, zon, type Picture } from './blok';
import { makeRng } from '../random';
import { vlagRooster } from '../landen/landen';
import { raakt, VERF, type Verf, type Vlak } from '../verf';
import type { P2, Vorm } from '../snede';

/** De tekeningen van de helft van de nieuwe spelletjes, in blokjes en pixels. De andere staan in `nieuwA.ts`. */

/** Een tekeningetje uit letters: elke letter is een kleur, een punt is leeg. */
function plak(im: Picture, x: number, y: number, rijen: string[], kleur: Record<string, string>) {
  rijen.forEach((r, j) => [...r].forEach((k, i) => kleur[k] && fillRect(im, x + i, y + j, 1, 1, kleur[k])));
}
const klein = (rijen: string[], kleur: Record<string, string>): Picture => {
  const im = blank(Math.max(...rijen.map((r) => r.length)), rijen.length);
  plak(im, 0, 0, rijen, kleur);
  return im;
};
/** Een lijn van pixels van punt naar punt. */
function lijn(im: Picture, x0: number, y0: number, x1: number, y1: number, c: string, dik = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i += 1) fillRect(im, Math.round(x0 + ((x1 - x0) * i) / n - (dik - 1) / 2), Math.round(y0 + ((y1 - y0) * i) / n - (dik - 1) / 2), dik, dik, c);
}
/** Een lichtvlek zonder verloop: twee ringen van stippen. */
function schijn(im: Picture, cx: number, cy: number, r: number, c: string) {
  for (let y = Math.max(0, cy - r); y < Math.min(im.h, cy + r); y += 1)
    for (let x = Math.max(0, cx - r); x < Math.min(im.w, cx + r); x += 1) {
      const d = Math.hypot(x - cx, y - cy) / r;
      if ((d < 0.45 && (x + y) % 2 === 0) || (d >= 0.45 && d < 0.72 && x % 2 === 0 && y % 2 === 0) || (d >= 0.72 && d < 1 && (x + 2 * (y >> 1)) % 4 === 0 && y % 2 === 0)) fillRect(im, x, y, 1, 1, c);
    }
}

// ── Diepboren ─────────────────────────────────────────────────────────────────

export function boorLucht(w: number, h: number): Picture {
  const im = banden(w, h, ['#6CBDEB', '#8BCDF0', '#B4E0F4', '#DCF0F2']);
  zon(im, Math.round(w * 0.85), Math.round(h * 0.17), 7);
  wolk(im, Math.round(w * 0.06), Math.round(h * 0.33), 22);
  wolk(im, Math.round(w * 0.66), Math.round(h * 0.4), 26);
  return im;
}
const ERTS = ['........', '..##....', '.###..#.', '.....##.', '.#......', '##...##.', '.#..###.', '........'];
/** De dwarsdoorsnede van de grond, in blokken van acht pixels. `lucht` en `laag` in pixels. */
export function grond(w: number, h: number, lucht: number, laag: number): Picture {
  const im = blank(w, h);
  const basis = ['#8E5D38', '#C1814C', '#E8C470', '#77717F', '#3C4A6B'];
  for (let y = Math.max(0, Math.round(lucht)); y < h; y += 1) {
    const l = Math.min(4, Math.max(0, Math.floor((y - lucht) / laag)));
    const r = Math.floor((y - lucht) / 8);
    for (let x = 0; x < w; x += 1) {
      const [i, j] = [x % 8, ((y - Math.round(lucht)) % 8 + 8) % 8];
      const b = Math.floor(x / 8);
      // De grens tussen twee lagen loopt per blok op en neer.
      const l2 = Math.min(4, Math.max(0, Math.floor((y - lucht + (noise(x >> 2, l, 4) % 3) - 1) / laag)));
      const n = noise(x, y, 2) % 13;
      const f = j === 7 || i === 7 ? 0.9 : j === 0 || i === 0 ? 1.07 : n === 0 ? 0.88 : n === 1 ? 1.1 : 1;
      let c = basis[l2];
      if (l2 === 2 && noise(x >> 1, y, 8) % 9 === 0) c = '#F4DA94';
      if (l2 >= 3 && noise(b, r, 6) % (l2 === 3 ? 3 : 4) === 0 && ERTS[j][noise(b, r, 1) % 2 ? i : 7 - i] === '#') c = l2 === 3 ? '#26222E' : (i + j) % 3 === 0 ? '#DDFBFF' : '#6FD6F0';
      fillRect(im, x, y, 1, 1, f === 1 ? c : shade(c, f));
    }
  }
  // Gras: een lichte bovenkant en sprieten die in de aarde hangen.
  const t = Math.round(lucht);
  for (let x = 0; x < w; x += 1) {
    const d = 5 + (noise(x >> 1, 1, 3) % 3);
    fillRect(im, x, t - 5, 1, 5, (i, j) => (noise(i, j, 7) % 5 === 0 ? '#9BD472' : '#87C560'));
    fillRect(im, x, t, 1, d - 3, '#5E9E42');
    if (noise(x, 3, 9) % 9 === 0) fillRect(im, x, t - 7, 1, 2, '#6DB04C');
  }
  const mid = (i: number, f = 0.5) => Math.round(lucht + (i + f) * laag);
  if (laag > 13) {
    plak(im, w - 17, mid(0) - 1, ['.pp...pp.', 'p.pp.pp.p', 'd..ppp..d'], { p: '#F2A6A0', d: '#CF7A74' });
    plak(im, w - 16, mid(1) - 5, ['..oooo..', '...bb...', '..brrb..', '.brrrrb.', 'yyyyyyyy', '.brrrrd.', '..brrd..', '...dd...'], { o: '#6E3517', b: '#A5562B', r: '#8F4A24', d: '#6E3517', y: '#F0C894' });
    plak(im, w - 18, mid(2) - 4, ['.oo......oo.', 'owwo....owwo', 'owwwoooowwwo', '.owwwwwwwwo.', 'owwwoooowwwo', 'owwo....owwo', '.oo......oo.'], { o: '#A57B31', w: '#FFF8E6' });
    plak(im, 3, mid(2, 0.35), ['.ooo..', 'owwwo.', 'owoowo', 'owwowo', '.ooowo', '..ooo.'], { o: '#A57B31', w: '#F9E9C0' });
    for (const [x, f] of [[w - 20, 0.5], [w - 9, 0.38]] as const) plak(im, x, mid(4, f) - 4, ['..wwww..', '.wlllld.', 'wllllldd', '.wllldd.', '..wldd..', '...wd...'], { w: '#FFFFFF', l: '#8FE6FA', d: '#4FB9DC' });
  }
  return im;
}
export const boortoren = () =>
  ding(18, 18, 25, (v) => {
    const g = '#F6C834';
    for (let z = 0; z < 22; z += 1) {
      const q = Math.floor((z * 6) / 22);
      for (const x of [q, 16 - q]) for (const y of [q, 16 - q]) v.box(x, y, z, x + 2, y + 2, z + 1, z % 6 === 0 ? '#D9A21B' : g);
      if (z % 7 === 5) {
        for (const y of [q, 16 - q]) v.box(q, y, z, 18 - q, y + 1, z + 1, '#D9A21B');
        for (const x of [q, 16 - q]) v.box(x, q, z, x + 1, 18 - q, z + 1, '#D9A21B');
      }
    }
    v.box(5, 5, 22, 13, 13, 25, '#46506A');
  });
export const motor = () =>
  ding(14, 10, 13, (v) => {
    v.box(0, 0, 0, 14, 10, 2, '#39455C');
    v.box(1, 1, 2, 13, 9, 8, (x, y, z) => (x === 12 && y % 2 ? '#8F1C14' : z === 7 ? '#FF6B5C' : '#E4483A'));
    v.box(3, 8, 4, 8, 9, 6, '#FFD23F');
    v.box(3, 3, 8, 5, 5, 13, '#46506A');
  });
export const boorkop = () =>
  ding(15, 15, 20, (v) => {
    for (let z = 0; z < 15; z += 1) {
      const r = 0.7 + z * 0.4;
      buis(v, 7, 7, z, z + 1, r, (x, y) => ((Math.round((Math.atan2(y - 7, x - 7) / Math.PI) * 4 + z + 8) % 4) < 1 ? '#46506A' : '#C3CCD9'));
    }
    buis(v, 7, 7, 15, 17, 6.6, '#FFD23F');
    buis(v, 7, 7, 17, 20, 3, '#7C879A');
  });

// ── De lift ───────────────────────────────────────────────────────────────────

/** De inkomhal van een oud hotel: behang, lambrisering en een tegelvloer. */
export function lobby(w: number, h: number): Picture {
  const v = Math.round(h * 0.86);
  const im = blank(w, h);
  fillRect(im, 0, 0, w, v, (x, y) => {
    const [i, j] = [x % 12, (y + (Math.floor(x / 12) % 2) * 6) % 12];
    if (Math.abs(i - 5.5) + Math.abs(j - 5.5) < 2.1) return '#D9B26B';
    return x % 12 === 11 ? '#E0C48F' : '#EED9AE';
  });
  fillRect(im, 0, 0, w, 3, '#9C6B36');
  fillRect(im, 0, 3, w, 1, '#6E431B');
  fillRect(im, 0, v - 16, w, 16, (x, y) => (y === v - 16 ? '#B87C46' : y === v - 15 ? '#5E3817' : x % 10 === 0 ? '#5E3817' : x % 10 === 1 ? '#A06B3A' : noise(x, y >> 1, 3) % 7 === 0 ? '#7F4F27' : '#8A582E'));
  for (let y = v; y < h; y += 1) {
    const d = 5 + (y - v) * 0.35;
    const r = Math.floor((y - v) / 4 + ((y - v) * (y - v)) / 300);
    for (let x = 0; x < w; x += 1) fillRect(im, x, y, 1, 1, (Math.floor((x - w / 2) / d + 50) + r) % 2 ? '#F1E7D3' : '#6B4A33');
  }
  fillRect(im, 0, v, w, 1, '#3A2412');
  // Twee wandlampen.
  for (const x of [Math.round(w * 0.1), Math.round(w * 0.9)]) {
    const y = Math.round(h * 0.4);
    schijn(im, x, y, 9, '#FFF9E2');
    plak(im, x - 3, y - 4, ['.yyyyy.', 'yywwwyy', 'yywwwyy', '.yyyyy.', '...b...', '..bbb..'], { y: '#FFD98A', w: '#FFFDF0', b: '#9C6B36' });
  }
  return im;
}
const HAREN = ['#5A3A1C', '#8A5A2E', '#D9A441', '#2B1D12'];
const HUID = ['#F3C9A5', '#C98B62', '#8A5636', '#E5AE84', '#6B4029'];
const poppen = new Map<string, Picture>();
/** Een liftgast, in de kleur van zijn land. */
function pop(kleur: string, n: number): Picture {
  const s = `${kleur}${n % 20}`;
  const al = poppen.get(s);
  if (al) return al;
  const kl: MiniColors = { shoes: '#1D2742', shins: shade(kleur, 0.55), thighs: shade(kleur, 0.6), top: kleur, skin: HUID[n % 5], hair: HAREN[n % 4], long: n % 3 === 0, beard: n % 7 === 0 ? '#3A2412' : null, hat: null, tall: false };
  const im = crop(miniPicture(kl, n % 2 ? 'y+' : 'x+', n % 2));
  poppen.set(s, im);
  return im;
}
/** Waar de kooi staat in een vak van `W` bij `H` pixels. */
export function liftMaat(W: number, H: number) {
  const kw = Math.max(30, Math.min(W - 14, 66));
  const kh = Math.min(H - 32, 118);
  const per = Math.floor((kw - 7) / 7);
  const lagen = Math.max(3, Math.floor((kh - 15) / 9));
  return { kw, kh, x: Math.floor((W - kw) / 2), y: H - kh - 5, per, lagen, plaats: per * lagen };
}
/** De lift met een wijzerplaat erboven. `gasten` is per plaats de kleur, van voor naar achter. */
export function lift(W: number, H: number, gasten: string[], deel: number, stuk: boolean): Picture {
  const im = blank(W, H);
  const { kw, kh, x, y, per, lagen } = liftMaat(W, H);
  const [g, gl, gd] = ['#E0B04F', '#FBE3A0', '#9C6F22'];
  // De kast: voorkant, een lichte bovenkant en een donkere zijkant.
  fillRect(im, x - 5, y - 5, kw + 10, kh + 10, g);
  fillRect(im, x - 5, y - 7, kw + 12, 2, gl);
  fillRect(im, x + kw + 5, y - 6, 2, kh + 11, gd);
  fillRect(im, x - 5, y + kh + 4, kw + 10, 1, gd);
  for (let j = y - 2; j < y + kh; j += 8) for (const i of [x - 4, x + kw + 2]) fillRect(im, i, j, 2, 2, gl);
  fillRect(im, x - 1, y - 1, kw + 2, kh + 2, '#3A2412');
  // Het halve uurwerk: de wijzer zegt hoe vol.
  const [mx, my, R] = [Math.floor(W / 2), y - 8, 17];
  for (let j = -R; j <= 0; j += 1)
    for (let i = -R; i <= R; i += 1) {
      const d = Math.hypot(i, j);
      if (d > R + 0.3) continue;
      const hoek = (Math.atan2(i, -j) * 180) / Math.PI;
      fillRect(im, mx + i, my + j, 1, 1, d > R - 2 ? g : d > R - 6 && d <= R - 3 ? (hoek > 48 ? '#D8332A' : '#7DB35A') : '#FFF9E8');
    }
  const a = ((-80 + 160 * Math.min(1.08, deel)) * Math.PI) / 180;
  lijn(im, mx, my - 1, mx + Math.sin(a) * 13, my - 1 - Math.cos(a) * 13, '#3A2412', 2);
  fillRect(im, mx - 2, my - 3, 5, 3, '#3A2412');
  // Binnenin: een achterwand, zijwanden en een vloer.
  const val = stuk ? Math.round(kh * 0.14) : 0;
  const bin = blank(kw, kh);
  fillRect(bin, 0, 0, kw, kh, '#120B08');
  if (stuk) for (let j = 0; j < val + 4; j += 1) fillRect(bin, Math.floor(kw / 2) + (j % 3 === 0 ? 1 : 0), j, 2, 1, '#AEB7C6');
  const [wand, zij, vloer] = stuk ? ['#C9574A', '#9C3B31', '#5E211B'] : ['#D9A05C', '#B57C3F', '#6E431F'];
  const scheef = (i: number) => (stuk ? Math.floor((i - kw / 2) / 9) + val : 0);
  for (let i = 0; i < kw; i += 1)
    for (let j = 0; j < kh; j += 1) {
      const rand = i < 5 || i >= kw - 5;
      const c = j < 2 ? zij : j < 4 && Math.abs(i - kw / 2) < kw * 0.3 ? '#FFFDF0' : j > kh - 6 ? (rand ? shade(vloer, 0.8) : vloer) : rand ? zij : (i - 5) % 14 === 0 ? shade(wand, 0.86) : noise(i, j >> 1, 8) % 11 === 0 ? shade(wand, 0.96) : wand;
      fillRect(bin, i, j + scheef(i), 1, 1, c);
    }
  if (!stuk) schijn(bin, Math.floor(kw / 2), 4, Math.floor(kw * 0.5), '#FFE7B0');
  // De streep voor "vol".
  const vol = kh - lagen * 9 - 7;
  for (let i = 0; i < kw; i += 1) if (i % 5 < 3) fillRect(bin, i, vol + scheef(i), 1, 1, '#D8332A');
  for (let n = gasten.length - 1; n >= 0; n -= 1) {
    const rij = Math.floor(n / per);
    const px = Math.floor((kw - per * 7 - 3) / 2) + (n % per) * 7 + (rij % 2 ? 3 : 0);
    const p = pop(gasten[n], n * 7 + rij);
    paste(bin, p, px, kh - 2 - rij * 9 - p.h + scheef(px + 3));
  }
  paste(im, bin, x, y);
  return im;
}
/** Een halve liftdeur. */
export function liftdeur(w: number, h: number, links: boolean): Picture {
  const im = blank(w, h);
  const c = links ? '#D9AC52' : '#CB9C42';
  fillRect(im, 0, 0, w, h, (x, y) => (noise(x, y >> 2, 4) % 13 === 0 ? shade(c, 0.95) : c));
  const s = links ? w - 1 : 0;
  for (const [y0, hh] of [[4, Math.floor(h * 0.5)], [Math.floor(h * 0.5) + 7, h - Math.floor(h * 0.5) - 11]]) {
    fillRect(im, 4, y0, w - 8, hh, shade(c, 0.78));
    fillRect(im, 5, y0 + 1, w - 9, hh - 1, shade(c, 1.16));
    fillRect(im, 5, y0 + 1, w - 10, hh - 2, shade(c, 0.93));
    const [cx, cy, r] = [Math.floor(w / 2), y0 + Math.floor(hh / 2), Math.min(Math.floor(w / 2) - 7, Math.floor(hh / 2) - 3)];
    for (let j = -r; j <= r; j += 1) for (let i = -r; i <= r; i += 1) if (Math.abs(i) + Math.abs(j) === r || Math.abs(i) + Math.abs(j) === r - 1) fillRect(im, cx + i, cy + j, 1, 1, '#FBE3A0');
  }
  fillRect(im, s, 0, 1, h, '#6A4512');
  return im;
}

// ── Pintje ────────────────────────────────────────────────────────────────────

/** Een bruin café: groene planken, een lambrisering, twee lampen en wat kaders. */
export function kroeg(w: number, h: number): Picture {
  const im = blank(w, h);
  fillRect(im, 0, 0, w, h, (x, y) => (x % 8 === 0 ? '#0E2A22' : x % 8 === 1 ? '#24584A' : noise(x >> 3, y >> 3, 5) % 4 === 0 ? '#1B453A' : noise(x, y >> 2, 3) % 17 === 0 ? '#183E33' : '#1D4B3E'));
  fillRect(im, 0, 0, w, 4, plankVlak('#5E2D12'));
  const y = Math.round(h * 0.13);
  for (const x of [Math.round(w * 0.22), Math.round(w * 0.79)]) {
    schijn(im, x, y + 12, 26, '#F0B757');
    fillRect(im, x, 0, 1, y, '#0B1512');
    plak(im, x - 8, y - 3, ['......yyyyo......', '....yyyyyyooo....', '..yyyyyyyyyoooo..', 'yyyyyyyyyyyyooooo', 'ddddddddddddddddd', '...wwwwwwwwwww...', '.....wwwwwww.....'], { y: '#F0A23A', o: '#C8762B', d: '#8A4A16', w: '#FFF6D2' });
  }
  return im;
}
const plankVlak = (c: string) => (x: number, y: number) => (noise(x >> 3, y, 2) % 5 === 0 ? shade(c, 1.12) : noise(x >> 2, y >> 1, 6) % 6 === 0 ? shade(c, 0.9) : c);
export const baas = () =>
  crop(front(buildFigure({ ...STUDY_LOOK_DEFAULT, height: 3, build: 3, muscles: 1, skin: 1, hair: 'kaal', hairColor: 'bruin', beard: 'walrus', glasses: null, head: null, top: 'toogschort', bottom: 'jeans', shoes: 'zwart', extras: [] } as never)));
const FLES = ['..gg..', '..dd..', '..dd..', '.dddd.', 'dddddd', 'dldddd', 'dleeee', 'dleeee', 'dleeee', 'dldddd', 'dldddd', 'dddddd'];
const FLESSEN: [string, string][] = [['#2E7A4B', '#F2E3B3'], ['#8C3B1E', '#F7F1E1'], ['#C99A2B', '#7A1F16'], ['#3B6FA5', '#F7F1E1'], ['#5B2A6E', '#F2C94C'], ['#2E7A4B', '#D8432F'], ['#A8462A', '#F2C94C'], ['#C99A2B', '#F7F1E1']];
export const TOOG_H = 80;
/** Waar het glas staat: het midden, in pixels. */
export const glasPlek = (W: number) => Math.round(W * 0.36);
/** De toog, `W` pixels breed: een rek met flessen, de cafébaas en de tapkraan. */
export function toog(W: number, tapt: boolean, gehad: number): Picture {
  const im = blank(W, TOOG_H);
  const H = TOOG_H;
  // Het rek.
  fillRect(im, 0, 24, W, 3, (_x, y) => (y === 24 ? '#C98448' : y === 25 ? '#9A5A2C' : '#6B3816'));
  for (let i = 0; 4 + i * 9 < W - 6; i += 1) {
    const [f, e] = FLESSEN[(i * 5 + 1) % 8];
    plak(im, 4 + i * 9, 12, FLES, { g: '#E8C15A', d: f, l: mix(f, '#FFFFFF', 0.45), e });
  }
  const b = baas();
  paste(im, b, Math.round(W * 0.76 - b.w / 2), 20);
  // De toog: een lichte bovenkant, en een voorkant van planken.
  fillRect(im, 0, H - 17, W, 6, (x, y) => (y === H - 17 ? '#F3B677' : noise(x >> 3, y, 4) % 4 === 0 ? '#C77B40' : '#D98A4B'));
  fillRect(im, 0, H - 11, W, 11, (x, y) => (y === H - 11 ? '#6B3414' : x % 12 === 0 ? '#6B3414' : x % 12 === 1 ? '#B0683A' : noise(x, y >> 1, 4) % 7 === 0 ? '#8A4A20' : '#98562A'));
  // De tapkraan: een blok chroom met een zijkant, een tuit en een rode hendel.
  const m = glasPlek(W);
  const x = m - 24;
  fillRect(im, x, 27, 12, H - 41, (i, _j) => (i < x + 2 ? '#8E99AB' : i < x + 5 ? '#FFFFFF' : i < x + 8 ? '#D5DCE6' : '#AEB7C6'));
  fillRect(im, x + 12, 28, 3, H - 42, '#77839A');
  fillRect(im, x - 2, H - 16, 19, 3, '#5E6980');
  fillRect(im, x - 2, H - 17, 19, 1, '#AEB7C6');
  fillRect(im, x + 2, 26, 12, 1, '#FFFFFF');
  plak(im, x + 2, 38, ['.yyyyy.', 'yyoooyy', 'yowwwoy', 'yowwwoy', 'yyoooyy', '.yyyyy.'], { y: '#E9B23C', o: '#1A1410', w: '#FFF6DF' });
  fillRect(im, x + 12, 30, 15, 5, (_i, j) => (j === 30 ? '#FFFFFF' : j === 34 ? '#77839A' : '#C3CCD9'));
  fillRect(im, x + 23, 35, 4, 4, (i) => (i > x + 25 ? '#77839A' : '#AEB7C6'));
  // De hendel hangt over zolang er getapt wordt.
  if (tapt) {
    lijn(im, x + 17, 29, x + 25, 17, '#2B2019', 2);
    fillRect(im, x + 22, 9, 7, 8, (i, j) => (i === x + 28 ? '#9C241C' : j === 9 ? '#FF8478' : '#E4483A'));
  } else {
    fillRect(im, x + 17, 17, 2, 13, '#2B2019');
    fillRect(im, x + 15, 9, 7, 8, (i, j) => (i === x + 21 ? '#9C241C' : j === 9 ? '#FF8478' : '#E4483A'));
  }
  // Wat er al gedronken is: lege glazen op de toog, tot aan de baas.
  for (let i = 0; i < Math.min(gehad, Math.floor((W * 0.98 - m - 16) / 8)); i += 1) plak(im, m + 15 + i * 8, H - 23, ['w....w', 'w....w', 'w....w', 'w....w', 'wffffw', 'wwwwww'], { w: '#E8F2F5', f: '#FFFCF2' });
  return im;
}
export const GLAS_N = 24;
/** Het pintglas; `n` van 0 tot GLAS_N pixels bier, daarboven een kraag. */
export function pint(n: number): Picture {
  const im = blank(24, 34);
  for (let j = 0; j < 28; j += 1) {
    const s = j > 13 ? 1 : 0;
    const y = 5 + j;
    fillRect(im, 1 + s, y, 22 - 2 * s, 1, (x) => (x === 1 + s || x === 22 - s ? '#EAF6F8' : x === 22 - s - 1 ? '#A9CBC6' : x < 5 + s ? '#A5CDC2' : '#76A698'));
    const diep = 27 - j;
    if (diep >= 2 && diep < n + 2) fillRect(im, 3 + s, y, 18 - 2 * s, 1, (x, q) => (x < 6 + s ? '#FFE28A' : x > 17 - s ? '#D98A12' : noise(x, q + n, 5) % 13 === 0 ? '#FFF3C4' : '#F7B52C'));
    else if (n > 0 && diep >= n + 2 && diep < n + 6) fillRect(im, 3 + s, y, 18 - 2 * s, 1, (x, q) => (noise(x, q, 3) % 6 === 0 ? '#E9DFC4' : '#FFFCF2'));
  }
  fillRect(im, 2, 31, 20, 2, (_x, y) => (y === 31 ? '#EAF6F8' : '#A9CBC6'));
  if (n >= GLAS_N - 1) plak(im, 0, 0, ['.....wwww...wwww........', '..wwwwwwwwwwwwwwwwwww...', '.wwwwwwwwwwwwwwwwwwwwww.', 'wwwwwwwwwwwwwwwwwwwwwwww', 'wwwwwwwwwwwwwwwwwwwwwwww', '.ww..wwww....www...www..', '.ww...ww.....www........', '..............w.........'], { w: '#FFFCF2' });
  return im;
}

// ── Zever ─────────────────────────────────────────────────────────────────────

/** Een verhoorkamer: paarse baksteen, een lamp en een plint. */
export function kamer(w: number, h: number): Picture {
  const im = blank(w, h);
  const t = metsel('#5F39AB', '#4A2B8C');
  fillRect(im, 0, 0, w, h, (x, y) => t(x, 0, y) as string);
  const x = Math.round(w / 2);
  for (let y = 14; y < Math.round(h * 0.62); y += 1) {
    const b = 9 + (y - 14) * 0.75;
    for (let i = Math.max(0, Math.round(x - b)); i < Math.min(w, x + b); i += 1) if ((i + y) % 2 === 0) fillRect(im, i, y, 1, 1, y < h * 0.3 ? '#A98BE8' : '#8660D2');
  }
  fillRect(im, x, 0, 1, 8, '#1B1130');
  plak(im, x - 9, 7, ['......kkkkkkk......', '....kkkkkkkkkkk....', '..kkkkkkkkkkkkkkk..', 'kkkkkkkkkkkkkkkkkkk', '...wwwwwwwwwwwww...'], { k: '#2A1A4A', w: '#FFF6C9' });
  fillRect(im, 0, h - 4, w, 4, '#2E1862');
  return im;
}
/** De kast van de leugendetector. Het venster ligt op (6,8), 0 tot `w` breed. */
export const vensterMaat = (W: number, H: number) => ({ x: 7, y: 9, w: W - 32, h: H - 23 });
export function detector(W: number, H: number, [echt, zever] = [t('ECHT', 'FACT'), t('ZEVER', 'FIB')]): Picture {
  const im = blank(W, H);
  const [k, l, d] = ['#C9BCE8', '#EDE6FB', '#8E78C4'];
  fillRect(im, 0, 3, W - 3, H - 5, (x, y) => (noise(x >> 1, y >> 1, 3) % 19 === 0 ? '#BFB0E2' : k));
  fillRect(im, 0, 0, W, 3, l);
  fillRect(im, W - 3, 1, 3, H - 3, d);
  fillRect(im, 0, H - 4, W - 3, 2, '#A08CCB');
  for (const x of [5, W - 14]) fillRect(im, x, H - 2, 8, 2, '#1B1130');
  const v = vensterMaat(W, H);
  fillRect(im, v.x - 2, v.y - 2, v.w + 4, v.h + 4, '#1B1130');
  fillRect(im, v.x, v.y, v.w, v.h, '#FFF3CF');
  fillRect(im, v.x, v.y, v.w, 1, '#E6D29A');
  const [cx, cy, R] = [v.w / 2 - 0.5, v.h + 1, Math.min(v.h - 3, v.w * 0.5)];
  for (let j = 0; j < v.h; j += 1)
    for (let i = 0; i < v.w; i += 1) {
      const r = Math.hypot(i - cx, cy - j);
      const g = (Math.atan2(i - cx, cy - j) * 180) / Math.PI;
      if (Math.abs(g) > 62) continue;
      const c = g < -13 ? '#2FAE74' : g > 13 ? '#E2483C' : '#E2CC8E';
      if (r <= R && r > R - 6) fillRect(im, v.x + i, v.y + j, 1, 1, Math.abs(Math.abs(g) - 13) < 1.4 ? '#FFF3CF' : r > R - 1.2 ? shade(c, 1.15) : c);
      else if (r <= R - 7 && r > R - 10 && Math.abs(((g + 65) % 13) - 6.5) < 60 / R) fillRect(im, v.x + i, v.y + j, 1, 1, '#4A3A1C');
    }
  tekstBeeld(im, echt, v.x + 2, v.y + 3, '#14724A');
  tekstBeeld(im, zever, v.x + v.w - 2 - breedte(zever), v.y + 3, '#B02A20');
  // Rechts: twee lampjes en een draaiknop.
  const q = W - 20;
  fillRect(im, q, v.y, 5, 5, '#1B1130');
  fillRect(im, q + 1, v.y + 1, 3, 3, '#3FD18B');
  fillRect(im, q + 7, v.y, 5, 5, '#1B1130');
  fillRect(im, q + 8, v.y + 1, 3, 3, '#FF6B5C');
  for (let y = v.y + 9; y < v.y + v.h - 13; y += 3) fillRect(im, q, y, 12, 1, d);
  plak(im, q + 1, v.y + v.h - 10, ['..kkkkkk..', '.kggggggk.', 'kgggwwgggk', 'kgggwwgggk', 'kgggwwgggk', 'kggggggggk', 'kggggggggk', 'kggggggggk', '.kddddddk.', '..kkkkkk..'], { k: '#1B1130', g: '#FFD23F', w: '#5B3D00', d: '#C9981A' });
  // De gleuf waar het papier uitkomt.
  fillRect(im, 7, H - 9, W - 17, 4, '#1B1130');
  return im;
}
/** De naald, `g` graden uit het midden. */
export function naald(W: number, H: number, g: number): Picture {
  const v = vensterMaat(W, H);
  const im = blank(v.w, v.h);
  const a = (g * Math.PI) / 180;
  const r = Math.min(v.h - 3, v.w * 0.5) - 3;
  const [cx, cy] = [v.w / 2 - 0.5, v.h];
  lijn(im, cx, cy, cx + Math.sin(a) * r, cy - Math.cos(a) * r, '#2A1A4A', 2);
  fillRect(im, Math.round(cx) - 6, v.h - 3, 13, 3, '#2A1A4A');
  fillRect(im, Math.round(cx) - 4, v.h - 5, 9, 2, '#2A1A4A');
  fillRect(im, Math.round(cx) - 1, v.h - 4, 3, 2, '#8E78C4');
  return im;
}
/** Wat de pen op het papier tekent. */
export function krabbel(w: number, woest: boolean): Picture {
  const im = blank(w, 14);
  for (const y of [3, 7, 11]) fillRect(im, 0, y, w, 1, (x) => (x % 2 ? '#E6E0F0' : '#D8D2E6'));
  const rng = makeRng(woest ? 9 : 4);
  let y = 7;
  for (let x = 0; x < w; x += 2) {
    const n = woest ? 1 + Math.floor(rng.next() * 12) : x % 26 === 12 ? 3 : x % 26 === 14 ? 9 : 7;
    lijn(im, x, y, x + 1, n, woest ? '#D8382C' : '#5A3BA6');
    y = n;
  }
  return im;
}

// ── Vlaggenverf ───────────────────────────────────────────────────────────────

/** Een atelier: een groot raam, witte muur, en een plankenvloer vol spatten. */
export function atelier(w: number, h: number): Picture {
  const v = Math.round(h * 0.74);
  const im = blank(w, h);
  fillRect(im, 0, 0, w, v, (x, y) => (noise(x >> 1, y >> 1, 4) % 23 === 0 ? '#E3DCCB' : '#EEE8D9'));
  const [rx, ry, rw, rh] = [Math.round(w * 0.07), Math.round(h * 0.18), Math.round(w * 0.86), Math.round(h * 0.24)];
  fillRect(im, rx - 2, ry - 2, rw + 4, rh + 4, '#A5713F');
  fillRect(im, rx - 2, ry - 3, rw + 4, 1, '#D29A60');
  const lucht = banden(rw, rh, ['#8FD0EE', '#B5E0F3', '#DDF1F6']);
  wolk(lucht, Math.round(rw * 0.14), Math.round(rh * 0.45), 18);
  wolk(lucht, Math.round(rw * 0.62), Math.round(rh * 0.65), 22);
  paste(im, lucht, rx, ry);
  for (const f of [0.33, 0.66]) fillRect(im, rx + Math.round(rw * f), ry, 2, rh, '#A5713F');
  fillRect(im, rx, ry + Math.round(rh * 0.5), rw, 1, '#A5713F');
  fillRect(im, rx - 4, ry + rh + 2, rw + 8, 3, (_x, y) => (y === ry + rh + 2 ? '#D29A60' : '#8D5C30'));
  // Lichtvlakken op de muur en de vloer.
  for (let y = ry + rh + 5; y < v; y += 1) for (let x = 0; x < w; x += 1) if ((x + Math.round((y - ry - rh) * 0.6)) % 32 < 18 && (x + y) % 2 === 0) fillRect(im, x, y, 1, 1, '#FBF6E8');
  fillRect(im, 0, v, w, h - v, (x, y) => ((y - v) % 6 === 0 ? '#8D6740' : (x + Math.floor((y - v) / 6) * 23) % 40 === 0 ? '#8D6740' : noise(x >> 2, y, 3) % 5 === 0 ? '#C49A6C' : '#B98F63'));
  fillRect(im, 0, v - 3, w, 3, (_x, y) => (y === v - 3 ? '#FFFFFF' : '#CFC6B2'));
  const kl = ['#D8232F', '#1F4FA8', '#F2C230', '#1E8F4E', '#FFFFFF'];
  for (let i = 0; i < 22; i += 1) {
    const [x, y, b] = [noise(i, 2, 5) % w, v + 2 + (noise(i, 8, 1) % Math.max(1, h - v - 4)), 1 + (noise(i, 4, 4) % 4)];
    fillRect(im, x, y, b + 1, 1, kl[i % 5]);
    if (b > 2) fillRect(im, x + 1, y - 1, b - 1, 3, kl[i % 5]);
  }
  return im;
}
/** De ezel achter het doek: `bw` bij `bh` pixels in het midden van `W` bij `H`. */
export function ezel(W: number, H: number, bw: number, bh: number): Picture {
  const im = blank(W, H);
  const m = Math.floor(W / 2);
  const [onder, boven] = [Math.floor(H / 2 + bh / 2) + 3, Math.floor(H / 2 - bh / 2) - 4];
  const poot = (x0: number, y0: number, x1: number, y1: number, c: string) => {
    for (let y = y0; y <= y1; y += 1) {
      const x = Math.round(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0));
      fillRect(im, x - 2, y, 4, 1, (i) => (i === x + 1 ? shade(c, 0.74) : i === x - 2 ? shade(c, 1.14) : noise(i, y >> 1, 3) % 6 === 0 ? shade(c, 0.93) : c));
    }
  };
  poot(m, boven - 5, m, H - 1, '#8A5B30');
  poot(m - 3, boven - 8, m - Math.round(bw * 0.38), H - 1, '#C08448');
  poot(m + 3, boven - 8, m + Math.round(bw * 0.38), H - 1, '#B0743C');
  fillRect(im, m - 5, boven - 10, 10, 9, (x, y) => (y === boven - 10 ? '#D29A60' : x === m + 4 ? '#6E4520' : '#96622F'));
  const b = Math.round(bw * 0.42);
  fillRect(im, m - b, onder, 2 * b, 6, (x, y) => (y < onder + 2 ? '#E0A868' : y === onder + 5 ? '#6E4520' : noise(x >> 2, y, 5) % 5 === 0 ? '#A56E3A' : '#B87C46'));
  return im;
}
/** De vlag in pixels: per pixel het bovenste vlak dat er ligt. */
export const DOEK_W = 60;
export const DOEK_H = 40;
export function verfdoek(vlakken: Vlak[], verf: (Verf | null)[], fout: boolean[]): Picture {
  const im = blank(DOEK_W, DOEK_H);
  const nr = new Int8Array(DOEK_W * DOEK_H).fill(-1);
  for (let y = 0; y < DOEK_H; y += 1) for (let x = 0; x < DOEK_W; x += 1) for (let i = vlakken.length - 1; i >= 0; i -= 1) if (raakt(vlakken[i], (x + 0.5) * 1.5, (y + 0.5) * 1.5)) { nr[y * DOEK_W + x] = i; break; }
  const som = vlakken.map(() => [0, 0, 0]);
  for (let y = 0; y < DOEK_H; y += 1)
    for (let x = 0; x < DOEK_W; x += 1) {
      const n = nr[y * DOEK_W + x];
      if (n < 0) continue;
      som[n][0] += x; som[n][1] += y; som[n][2] += 1;
      const k = verf[n];
      const rand = (x + 1 < DOEK_W && nr[y * DOEK_W + x + 1] !== n) || (y + 1 < DOEK_H && nr[(y + 1) * DOEK_W + x] !== n);
      const c = k ? VERF[k].hex : (x + y) % 2 ? '#F6F1E6' : '#F0E9DB';
      if (rand && (!k || !verf[nr[y * DOEK_W + Math.min(DOEK_W - 1, x + 1)]] || !verf[nr[Math.min(DOEK_H - 1, y + 1) * DOEK_W + x]])) fillRect(im, x, y, 1, 1, '#8F8576');
      else if (!k) fillRect(im, x, y, 1, 1, c);
      // Streken van een borstel: korte lichte en donkere stukjes.
      else fillRect(im, x, y, 1, 1, noise(x >> 3, y, 3) % 5 === 0 ? mix(c, '#FFFFFF', 0.13) : noise((x + 3) >> 3, y, 9) % 6 === 0 ? shade(c, 0.93) : c);
    }
  fout.forEach((f, i) => {
    if (!f || !som[i][2]) return;
    // Het kruisje komt op een pixel van het vlak zelf, zo dicht mogelijk bij het midden.
    const [mx, my] = [som[i][0] / som[i][2], som[i][1] / som[i][2]];
    let [bx, by, bd] = [mx, my, Infinity];
    for (let y = 4; y < DOEK_H - 4; y += 1) for (let x = 4; x < DOEK_W - 4; x += 1) {
      const vrij = nr[y * DOEK_W + x] === i ? Math.min(...[[-3, 0], [3, 0], [0, -3], [0, 3]].map(([a, b]) => (nr[(y + b) * DOEK_W + x + a] === i ? 1 : 0))) : -9;
      const d = Math.hypot(x - mx, y - my) - vrij * 20;
      if (d < bd) [bx, by, bd] = [x, y, d];
    }
    plak(im, Math.round(bx) - 4, Math.round(by) - 4, ['.wwwwwww.', 'wrrrrrrrw', 'wrwrrrwrw', 'wrrwrwrrw', 'wrrrwrrrw', 'wrrwrwrrw', 'wrwrrrwrw', 'wrrrrrrrw', '.wwwwwww.'], { w: '#FFFFFF', r: '#E2443A' });
  });
  return im;
}
export const verfpot = (kleur: string) =>
  ding(14, 14, 15, (v) => {
    buis(v, 6.5, 6.5, 0, 12, 6.4, (x, _y, z) => (z === 0 || z === 11 ? '#8E99AB' : z > 2 && z < 9 ? kleur : x % 5 === 0 ? '#E4E9F0' : '#C3CCD9'));
    buis(v, 6.5, 6.5, 11, 12, 5, kleur);
    // Een druppel over de rand.
    v.box(4, 12, 6, 6, 14, 12, (_x, y) => (y > 12 ? null : kleur));
  });

// ── Delen ─────────────────────────────────────────────────────────────────────

/** Een tegelmuur in de keuken, met een werkblad onderaan. */
export function keuken(w: number, h: number): Picture {
  const v = Math.round(h * 0.8);
  const im = blank(w, h);
  fillRect(im, 0, 0, w, v, (x, y) => {
    const [i, j] = [(x + (Math.floor(y / 12) % 2) * 9) % 18, y % 12];
    const n = noise(Math.floor((x + (Math.floor(y / 12) % 2) * 9) / 18), Math.floor(y / 12), 6) % 5;
    return i === 0 || j === 0 ? '#74C0B9' : i === 1 || j === 1 ? '#A3DDD6' : n === 0 ? '#93D4CD' : n === 1 ? '#86CCC5' : '#8CD0C9';
  });
  fillRect(im, 0, v, w, h - v, (x, y) => (y < v + 2 ? '#F4F5F7' : y === v + 2 ? '#8E99AB' : noise(x >> 1, y >> 1, 7) % 5 === 0 ? '#CBD2DC' : '#DDE2E9'));
  return im;
}
/** De snijplank: planken, een groef, een handgreep en een dikke rand. */
export function snijplank(W: number, H: number): Picture {
  const im = blank(W, H);
  const h = H - 7;
  const hoek = (x: number, y: number) => Math.min(x, W - 1 - x) + Math.min(y, h - 1 - y) < 5;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < W; x += 1) {
      if (hoek(x, y)) continue;
      const p = Math.floor(x / 19);
      const groef = x === 5 || x === W - 6 || y === 5 || y === h - 6;
      const c = x % 19 === 0 ? '#C48A4C' : noise(x, y >> 4, p) % 7 === 0 ? '#D9A566' : noise(p, 1, 1) % 2 ? '#E2AE70' : '#E9B97C';
      fillRect(im, x, y, 1, 1, y === 0 || (hoek(x, y - 1) && y < 6) ? '#FBD9A6' : groef && x > 4 && x < W - 5 && y > 4 && y < h - 5 ? '#B97F43' : c);
    }
  for (let x = 0; x < W; x += 1) {
    const y0 = h - Math.max(0, 5 - Math.min(x, W - 1 - x));
    fillRect(im, x, y0, 1, 4, noise(x >> 1, 1, 1) % 5 === 0 ? '#93602F' : '#A56E3A');
    fillRect(im, x, y0 + 4, 1, 2, '#3F8D87');
  }
  const m = Math.floor(W / 2);
  fillRect(im, m - 9, 9, 18, 5, '#7C5026');
  fillRect(im, m - 8, 11, 16, 3, '#62B5AE');
  return im;
}
const inPoly = (p: P2[], x: number, y: number) => {
  let b = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) b = !b;
  return b;
};
const plekjes = (id: string) => {
  const rng = makeRng(id.length * 31 + id.charCodeAt(0));
  const uit: [number, number, number][] = [];
  for (let i = 0; i < 400 && uit.length < 15; i += 1) {
    const q: [number, number, number] = [rng.next() * 100, rng.next() * 100, rng.next()];
    if (uit.every((r) => Math.hypot(r[0] - q[0], r[1] - q[1]) > 17)) uit.push(q);
  }
  return uit;
};
/** Wat er op de vorm ligt, in een vak van 100 op 100. */
function beleg(v: Vorm, n: number): (x: number, y: number, px: number, py: number) => string {
  const pl = plekjes(v.id);
  const basis = (px: number, py: number) => (noise(px >> 1, py >> 1, n) % 9 === 0 ? shade(v.kleur, 0.94) : noise(px, py, n) % 17 === 0 ? shade(v.kleur, 1.08) : v.kleur);
  const plek = (x: number, y: number) => {
    let [k, bd] = [0, Infinity];
    pl.forEach((q, i) => { const d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) [k, bd] = [i, d]; });
    return [k, bd] as const;
  };
  return (x, y, px, py) => {
    const c = basis(px, py);
    if (v.id === 'sok') return (Math.floor(y / 7) % 2 === 0 ? mix(c, '#FFFFFF', 0.85) : c);
    if (v.id === 'taart') { const q = (y + x * 0.17) % 26; return q < 5 ? '#FFF2DE' : q > 13 && q < 18 ? '#C94A68' : c; }
    if (v.id === 'friet') {
      if (y > 36 - (x > 50 ? (x - 50) * 0.05 : 0)) return Math.floor((x - 50) / (1.7 - (y - 36) * 0.008) / 6 + 40) % 2 ? '#FFFFFF' : '#D93A2E';
      return Math.floor(x / 2) % 4 === 0 ? '#D9A01C' : noise(px, py, 2) % 9 === 0 ? '#FFE588' : c;
    }
    const [i, d] = plek(x, y);
    const r = pl[i][2];
    if (v.id === 'pizza') {
      if (i % 3 === 2) return d < 5 && Math.abs(y - pl[i][1]) < 3.2 ? (Math.abs(y - pl[i][1]) < 0.7 ? '#6DBB6A' : '#3F8F47') : c;
      return d < 6 + r ? (d > 5 + r ? '#A62C1C' : noise(px, py, 5) % 7 === 0 ? '#F2917F' : '#D8432F') : c;
    }
    if (v.id === 'koek') return Math.max(Math.abs(x - pl[i][0]), Math.abs(y - pl[i][1])) < 3.4 + r ? (y - pl[i][1] < -1.6 ? '#8A5A38' : '#4A2814') : c;
    if (v.id === 'kaas' || v.id === 'maan') return d < 3 + r * 4 ? (y < pl[i][1] - r ? shade(v.kleur, 0.74) : shade(v.kleur, 0.88)) : c;
    if (v.id === 'laars') return y > 84 ? '#5E3417' : x > 50 && y > 14 && y < 58 && Math.floor(y / 5) % 2 === 0 && x < 62 ? '#F0E6CC' : c;
    if (v.id === 'hart' || v.id === 'peer') return Math.hypot(x - 32, y - (v.id === 'peer' ? 66 : 34)) < 8 ? mix(c, '#FFFFFF', 0.55) : c;
    if (v.id.length === 2) return noise(px >> 2, py >> 2, 8) % 6 === 0 ? shade(c, 0.93) : c;
    return d < 1.4 + r * 1.6 ? mix(v.kleur, v.rand, 0.35) : c;
  };
}
export const STUK_RAND = 4;
/** De vorm in `N` pixels voor 100 eenheden; met `snede` enkel de kant `t` ervan. Links en boven zit STUK_RAND pixels marge. */
export function snijvorm(v: Vorm, N: number, snede: { a: P2; b: P2 } | null = null, t: 1 | -1 = 1): Picture {
  const M = N + 2 * STUK_RAND;
  const im = blank(M, M + 8);
  const vol = new Uint8Array(M * M);
  const kant = new Uint8Array(M * M);
  const u = (i: number) => ((i - STUK_RAND + 0.5) * 100) / N;
  for (let y = 0; y < M; y += 1)
    for (let x = 0; x < M; x += 1) {
      if (!inPoly(v.pts, u(x), u(y))) continue;
      vol[y * M + x] = 1;
      if (!snede || t * ((snede.b[0] - snede.a[0]) * (u(y) - snede.a[1]) - (snede.b[1] - snede.a[1]) * (u(x) - snede.a[0])) >= 0) kant[y * M + x] = 1;
    }
  const at = (r: Uint8Array, x: number, y: number) => (x < 0 || y < 0 || x >= M || y >= M ? 0 : r[y * M + x]);
  const D = 5;
  const op = beleg(v, v.id.charCodeAt(0));
  for (let y = 0; y < M + 8; y += 1)
    for (let x = 0; x < M; x += 1) {
      if (at(kant, x, y)) {
        const rand = !at(vol, x - 1, y) || !at(vol, x + 1, y) || !at(vol, x, y - 1) || !at(vol, x, y + 1);
        const rand2 = !rand && (!at(vol, x - 2, y) || !at(vol, x + 2, y) || !at(vol, x, y - 2) || !at(vol, x, y + 2));
        const korst = v.id === 'pizza' || v.id === 'taart' || v.id === 'koek';
        const sn = snede && (!at(kant, x - 1, y) || !at(kant, x + 1, y) || !at(kant, x, y - 1) || !at(kant, x, y + 1));
        const c = op(u(x), u(y), x, y);
        fillRect(im, x, y, 1, 1, rand ? mix(v.rand, '#FFFFFF', !at(vol, x, y - 1) ? 0.35 : 0.12) : rand2 && korst ? mix(v.rand, '#FFFFFF', 0.28) : sn ? mix(c, '#FFFFFF', 0.45) : c);
        continue;
      }
      let boven = 0;
      for (let k = 1; k <= D + 3 && !boven; k += 1) if (at(kant, x, y - k)) boven = k;
      if (boven && boven <= D) fillRect(im, x, y, 1, 1, noise(x >> 1, y, 4) % 7 === 0 ? shade(v.rand, 0.8) : shade(v.rand, 0.9));
      else if (boven) fillRect(im, x, y, 1, 1, '#B07A42');
    }
  return im;
}
/** Het bolletje waarmee je de lijn versleept. */
export const greep = () => klein(['..kkkkkk..', '.kwwwwwwk.', 'kwwwwwwwwk', 'kwwrrrrwwk', 'kwwrrrrwwk', 'kwwrrrrwwk', 'kwwddddwwk', 'kwwwwwwwwk', '.kggggggk.', '..kkkkkk..'], { k: '#1E2B3A', w: '#FFFFFF', r: '#E8503A', d: '#B93A1F', g: '#C3CCD9' });

// ── Kliekjes ──────────────────────────────────────────────────────────────────

/** De binnenkant van een koelkast: een lamp bovenaan, ribbels en rubber langs de kant. */
export function koelkast(w: number, h: number): Picture {
  const im = banden(w, h, ['#EAF7FC', '#DCEFF7', '#CFE6F1', '#C0DAE8']);
  for (let x = 6; x < w - 5; x += 8) for (let y = 34; y < h; y += 1) if (y % 2 === 0) fillRect(im, x, y, 1, 1, '#A9CBDC');
  fillRect(im, 0, 0, 4, h, (x) => (x === 3 ? '#FFFFFF' : x === 0 ? '#7E9DAF' : '#9DB9C9'));
  fillRect(im, w - 4, 0, 4, h, (x) => (x === w - 4 ? '#FFFFFF' : x === w - 1 ? '#7E9DAF' : '#9DB9C9'));
  const m = Math.floor(w / 2);
  schijn(im, m, 31, 15, '#FFF6C4');
  fillRect(im, m - 9, 28, 18, 4, (_x, y) => (y === 28 ? '#9DB9C9' : y === 31 ? '#FFE99A' : '#FFFDF0'));
  return im;
}
/** Een bokaal met een deksel en een wit etiket. */
export function bokaal(w: number, h: number, aan: boolean): Picture {
  const im = blank(w, h);
  const [k, l, d] = aan ? ['#F2B31B', '#FFE27A', '#B57F06'] : ['#3F9DC4', '#8ED3EC', '#23708F'];
  const [p, pl, pd] = aan ? ['#F3CF66', '#FFEDB0', '#C99A2B'] : ['#8CC3DB', '#D3EEF8', '#5E9DB9'];
  fillRect(im, 1, 5, w - 2, h - 5, (x, y) => {
    if ((x === 1 || x === w - 2) && (y === 5 || y === h - 1)) return y === 5 ? d : pd;
    if (x === 1) return pl;
    if (x >= w - 3 || y >= h - 2) return pd;
    if (x === 3 && y < h - 5) return pl;
    const eten = aan ? '#E8963A' : '#DE9A5B';
    return y > 9 ? (y === 10 ? mix(eten, '#FFFFFF', 0.3) : noise(x >> 1, y >> 1, 5) % 5 === 0 ? shade(eten, 0.86) : eten) : mix(p, '#FFFFFF', 0.45);
  });
  fillRect(im, 0, 0, w, 2, l);
  fillRect(im, 0, 2, w, 3, (x, y) => (x === w - 1 || y === 4 ? d : x % 3 === 0 ? shade(k, 0.88) : k));
  // Het etiket, met een schaduw van een pixel.
  const e = Math.round((h + 5) / 2) - 6;
  fillRect(im, 1, e + 1, w - 1, 12, pd);
  fillRect(im, 1, e, w - 2, 12, (_x, y) => (y === e + 11 ? '#DCE3E8' : '#FFFFFF'));
  return im;
}
/** Een lange doos voor een gevonden groepje. */
export function doos(w: number, h: number, [licht, k, d]: readonly [string, string, string]): Picture {
  const im = blank(w, h);
  fillRect(im, 1, 4, w - 2, h - 4, (x, y) => (x === 1 ? '#FFFFFF' : x >= w - 3 || y >= h - 2 ? k : noise(x >> 1, y >> 1, 5) % 23 === 0 ? shade(licht, 0.97) : licht));
  fillRect(im, 0, 0, w, 2, mix(k, '#FFFFFF', 0.45));
  fillRect(im, 0, 2, w, 3, (x, y) => (x === w - 1 || y === 4 ? d : x % 4 === 0 ? shade(k, 0.9) : k));
  return im;
}
export function rooster(w: number): Picture {
  const im = blank(w, 4);
  fillRect(im, 0, 0, w, 1, '#FFFFFF');
  fillRect(im, 0, 1, w, 2, (x) => (x % 6 === 0 ? '#7FAABF' : '#A5CADB'));
  fillRect(im, 0, 3, w, 1, '#6C96AB');
  return im;
}

// ── Stad, land, pint ──────────────────────────────────────────────────────────

/** Een ruitjesblad op een houten tafel; `top` is waar het blad begint. */
export function schrift(w: number, h: number, top: number): Picture {
  const im = blank(w, h);
  fillRect(im, 0, 0, w, h, (x, y) => (x % 13 === 0 ? '#7A4A20' : noise(x, y >> 3, 2) % 6 === 0 ? '#A46A36' : noise(Math.floor(x / 13), 2, 2) % 2 ? '#B0743F' : '#B97B43'));
  const b = Math.min(w - 4, 150);
  const x = Math.floor((w - b) / 2);
  fillRect(im, x + 1, top + 2, b, h, '#6E431B');
  fillRect(im, x + 1, top + 1, b - 1, h, '#DED6BF');
  fillRect(im, x, top, b, h, (i, j) => ((i - x) % 6 === 2 || (j - top) % 6 === 3 ? '#DCE7F5' : '#FFFEF8'));
  fillRect(im, x + 9, top, 1, h, '#EE8A86');
  for (let y = top + 8; y < h - 4; y += 6) {
    fillRect(im, x + 3, y, 3, 3, '#8A582E');
    fillRect(im, x - 1, y, 5, 1, '#C3CCD9');
    fillRect(im, x - 1, y + 1, 5, 1, '#7C879A');
  }
  return im;
}
/** De letter op een houten blok, op twee kanten. */
export const letterblok = (k: string) =>
  ding(18, 18, 18, (v) => {
    const hout = stof('#EBC78C', '#DDB371', 6);
    v.box(0, 0, 0, 18, 18, 18, hout);
    v.box(2, 17, 2, 16, 18, 16, '#D8332A');
    v.box(17, 2, 2, 18, 16, 16, '#2F6CB3');
    v.box(3, 3, 17, 15, 15, 18, '#FFD23F');
    const b = breedte(k);
    const s = 1;
    const x0 = 9 - Math.floor((b * 2) / 2);
    letters(k, (x, y) => {
      for (let i = 0; i < 2; i += 1) {
        v.p(x0 + x * 2 + i, 17, 14 - Math.floor(y * 1.67) - s, '#FFFFFF');
        v.p(x0 + x * 2 + i, 17, 14 - Math.ceil(y * 1.67 + 0.67) - s + 1, '#FFFFFF');
        v.p(17, 17 - (x0 + x * 2 + i), 14 - Math.floor(y * 1.67) - s, '#FFFFFF');
        v.p(17, 17 - (x0 + x * 2 + i), 14 - Math.ceil(y * 1.67 + 0.67) - s + 1, '#FFFFFF');
      }
    });
  });
export const vink = () => klein(['.......gg', '......ggd', '.....ggd.', 'gg..ggd..', 'dggggd...', '.dggd....', '..dd.....'], { g: '#2FAE66', d: '#1B7A45' });
export const kruisje = () => klein(['rr...rr', 'drr.rrd', '.drrrd.', '..rrr..', '.rrdrr.', 'rrd.drr', 'dd...dd'], { r: '#E2443A', d: '#A62C1C' });

// ── De top 10 ─────────────────────────────────────────────────────────────────

/** Een tv-studio: spots, en het publiek onderaan. */
export function studio(w: number, h: number): Picture {
  const im = banden(w, h, ['#171049', '#1F1763', '#271D78', '#1B1458']);
  for (const [f, r, c] of [[0.1, 0.4, '#2E3390'], [0.9, -0.4, '#2E3390'], [0.5, 0, '#43277F']] as const)
    for (let y = 5; y < h * 0.8; y += 1) {
      const [m, b] = [w * f + y * r, 3 + y * 0.17];
      for (let x = Math.max(0, Math.round(m - b)); x < Math.min(w, m + b); x += 1) if (y < h * 0.7 || (x + y) % 2 === 0) fillRect(im, x, y, 1, 1, c);
    }
  for (const [f, c] of [[0.1, '#AFC0FF'], [0.5, '#FFB3E8'], [0.9, '#AFC0FF']] as const) {
    const x = Math.round(w * f);
    fillRect(im, x - 4, 0, 8, 5, '#0C0A2C');
    fillRect(im, x - 3, 5, 6, 2, c);
  }
  const v = Math.round(h * 0.9);
  for (let r = 0; r < Math.ceil((h - v) / 5) + 1; r += 1)
    for (let i = -1; i < w / 7 + 1; i += 1) {
      const [x, y, c] = [i * 7 + (r % 2) * 3 + (noise(i, r, 3) % 2), v + r * 5 + (noise(i, r, 8) % 2), ['#120C3A', '#0F0A30', '#170F48'][noise(i, r, 5) % 3]];
      fillRect(im, x, y, 4, 4, shade(c, 1.4));
      fillRect(im, x - 1, y + 4, 6, h, c);
    }
  return im;
}
/** De gouden rand van het bord met een ring van lampjes; `aan` kiest welke helft brandt. */
export function lampen(w: number, h: number, aan: 0 | 1): Picture {
  const im = blank(w, h);
  fillRect(im, 0, 0, w, h, (x, y) => (y === 0 || x === 0 ? '#FFE08A' : x === w - 1 || y >= h - 2 ? '#8A5E0C' : x < 5 || y < 5 || x >= w - 5 || y >= h - 5 ? '#D09A26' : '#0C0A2C'));
  const punt = (x: number, y: number, i: number) => {
    const b = i % 2 === aan;
    fillRect(im, x, y, 2, 2, b ? '#FFFBE0' : '#8A5E0C');
    if (b) for (const [a, c] of [[-1, 0], [2, 1], [0, -1], [1, 2]]) fillRect(im, x + a, y + c, 1, 1, '#FFE88F');
  };
  const [nx, ny] = [Math.max(2, Math.round((w - 6) / 8)), Math.max(2, Math.round((h - 6) / 8))];
  for (let i = 0; i <= nx; i += 1) {
    const x = 2 + Math.round((i * (w - 6)) / nx);
    punt(x, 2, i);
    punt(x, h - 5, i + ny);
  }
  for (let i = 1; i < ny; i += 1) {
    const y = 2 + Math.round((i * (h - 7)) / ny);
    punt(2, y, i);
    punt(w - 4, y, i + nx);
  }
  return im;
}

// ── Natte vinger ──────────────────────────────────────────────────────────────

/** Een winderige dag: wolken in stroken, heuvels en een schuur met een weerhaan. */
export function wei(w: number, h: number): Picture {
  const im = banden(w, h, ['#4FB0E4', '#74C4EC', '#9DD7F2', '#C9EAF5']);
  zon(im, Math.round(w * 0.14), Math.round(h * 0.2), 6);
  wolk(im, Math.round(w * 0.62), Math.round(h * 0.17), 30);
  wolk(im, Math.round(w * 0.03), Math.round(h * 0.4), 24);
  wolk(im, Math.round(w * 0.74), Math.round(h * 0.5), 20);
  wolk(im, Math.round(w * 0.36), Math.round(h * 0.56), 16);
  const k = h * 0.78;
  heuvel(im, (x) => k - 6 + Math.sin(x / 17) * 5, '#9CCF82');
  const bx = Math.round(w * 0.82);
  const by = Math.round(k + 2);
  for (let i = 0; i < 9; i += 1) fillRect(im, bx - i, by - 22 + i, 2 * i + 2, 1, i % 2 ? '#B5533A' : '#C8614A');
  fillRect(im, bx - 8, by - 13, 18, 13, (x, y) => (x % 4 === 0 || y === by - 13 ? '#C9B48A' : '#F0E6CC'));
  fillRect(im, bx - 2, by - 8, 6, 8, '#7A5236');
  plak(im, bx - 4, by - 32, ['.rr......', 'yrrr..rr.', '.rrrrrrrr', '..rrrrr..', '....k....', '..kkkkkk.', '....k....', '....k....', '....k....', '....k....'], { r: '#C8372D', y: '#FFD23F', k: '#1D2742' });
  boompje(im, Math.round(w * 0.12), Math.round(k + 1), 15);
  boompje(im, Math.round(w * 0.24), Math.round(k + 2), 11, '#5E9E42');
  heuvel(im, (x) => k + 9 - Math.sin(x / 14 + 1) * 4, '#7DB35A');
  for (let i = 0; i < 26; i += 1) {
    const [x, y] = [noise(i, 3, 3) % w, Math.round(k + 17 + (noise(i, 5, 7) % Math.max(1, h - k - 18)))];
    fillRect(im, x, y, 1, 1, ['#FFFFFF', '#FFD23F', '#F2A6A0'][i % 3]);
  }
  return im;
}
/** Een hand met een natte wijsvinger in de lucht. */
export const vinger = () =>
  ding(26, 22, 66, (v) => {
    const huid = stof('#F2C6A2', '#EDBD97', 7);
    const lijntje = '#CF9872';
    v.box(3, 3, 0, 23, 19, 12, (x, _y, z) => (z % 4 === 0 ? '#A92E22' : x % 5 === 0 ? '#BD372A' : '#C8402F'));
    v.box(2, 2, 12, 24, 20, 16, '#E4594A');
    v.box(5, 5, 16, 21, 17, 20, huid);
    // De vuist, met de hoeken eraf.
    v.box(2, 3, 20, 24, 19, 38, huid);
    for (const x of [2, 23]) for (const y of [3, 18]) v.box(x, y, 20, x + 1, y + 1, 38, null);
    v.box(2, 3, 20, 24, 19, 21, null);
    v.box(3, 4, 20, 23, 18, 21, huid);
    // De wijsvinger.
    v.box(2, 7, 38, 9, 14, 62, huid);
    v.box(3, 8, 62, 8, 13, 64, huid);
    for (const z of [45, 53]) v.box(2, 13, z, 9, 14, z + 1, lijntje);
    v.box(3, 7, 56, 8, 8, 62, '#FFE9DA');
    // Drie geplooide vingers aan de voorkant, en de duim erover.
    for (const x of [9, 14, 19]) {
      v.box(x, 18, 25, x + 5, 21, 38, huid);
      v.box(x, 18, 25, x + 1, 21, 38, lijntje);
      v.box(x + 1, 20, 34, x + 4, 21, 36, '#FFE9DA');
    }
    v.box(23, 18, 25, 24, 21, 38, huid);
    v.box(3, 18, 24, 17, 22, 29, stof('#F7D2B2', '#F2C6A2', 7));
    v.box(17, 18, 25, 18, 22, 28, '#F7D2B2');
    v.box(12, 21, 25, 16, 22, 28, '#FFE9DA');
    // Nat: water dat van de top loopt.
    v.box(2, 7, 63, 9, 14, 64, (x, y) => (x > 2 && x < 8 && y > 7 && y < 13 ? '#7FD0F2' : null));
    v.box(4, 13, 55, 6, 14, 63, '#7FD0F2');
    v.box(8, 9, 57, 9, 11, 63, '#7FD0F2');
    v.box(7, 13, 59, 8, 14, 63, '#BDEBFB');
  });
/** Een windvlaag: een streep met een krul. */
export const wind = (l: number) => {
  const im = blank(l, 6);
  fillRect(im, 0, 5, l - 3, 1, '#FFFFFF');
  fillRect(im, 4, 4, l - 9, 1, '#E4F5FB');
  plak(im, l - 5, 0, ['.www.', 'w...w', '....w', '....w', '...w.', '.....'], { w: '#FFFFFF' });
  return im;
};
export const druppel = () => klein(['..b..', '..b..', '.bwb.', 'bwbbb', 'bbbbd', '.bdd.'], { b: '#4FB4E6', w: '#FFFFFF', d: '#2E86B8' });
export const LAT_H = 20;
/** Een meetlat van `w` pixels; `x` geeft per veelvoud waar het streepje komt. */
export function meetlat(w: number, marge: number, hoofd: number[], midden: number): Picture {
  const im = blank(w, LAT_H);
  const hout = plank('#F3CF7E', 6);
  fillRect(im, 0, 0, w, LAT_H, (x, y) => (y >= LAT_H - 3 ? '#B9862F' : y === LAT_H - 4 ? '#FBE3A8' : (hout(x, 1, (y % 6) + 1 + Math.floor(y / 6) * 6) as string)));
  const zone = ['#E4483A', '#F6A33B', '#F7CE48', '#2FB56C'];
  for (let x = 0; x < w; x += 1) {
    const d = Math.abs(x - midden) / (w / 2);
    fillRect(im, x, 0, 1, 4, zone[d < 0.1 ? 3 : d < 0.28 ? 2 : d < 0.52 ? 1 : 0]);
  }
  fillRect(im, 0, 0, w, 1, (x) => shade(zone[Math.abs(x - midden) / (w / 2) < 0.1 ? 3 : Math.abs(x - midden) / (w / 2) < 0.28 ? 2 : Math.abs(x - midden) / (w / 2) < 0.52 ? 1 : 0], 1.18));
  for (let i = 0; i <= 40; i += 1) fillRect(im, Math.round(marge + (i * (w - 2 * marge)) / 40), 4, 1, 2, '#8A5E1C');
  for (const x of hoofd) fillRect(im, x === midden ? x - 1 : x, 4, x === midden ? 3 : 2, 4, '#5A3A0E');
  return im;
}
export const pijl = (kleur: string, kant: 'neer' | 'op' | 'links' | 'rechts') => {
  const r = { neer: ['kkkkkkk', '.kkkkk.', '..kkk..', '...k...'], op: ['...k...', '..kkk..', '.kkkkk.', 'kkkkkkk'], links: ['...k', '..kk', '.kkk', 'kkkk', '.kkk', '..kk', '...k'], rechts: ['k...', 'kk..', 'kkk.', 'kkkk', 'kkk.', 'kk..', 'k...'] }[kant];
  return klein(r, { k: kleur });
};

// ── Pixelvlag ─────────────────────────────────────────────────────────────────

/** Een voetbalstadion bij avond: tribunes vol mensen, lichtmasten en het veld. */
export function stadion(w: number, h: number): Picture {
  const im = banden(w, h, ['#0F1939', '#172754', '#203670', '#2C4585']);
  sterren(im, 26, Math.round(h * 0.3));
  for (const [x, r] of [[4, 1], [w - 5, -1]] as const) {
    const y = Math.round(h * 0.27);
    schijn(im, x + r * 6, y + 3, 15, '#7F9FE0');
    fillRect(im, x, y, 2, Math.round(h * 0.5), '#0A1230');
    fillRect(im, x - (r > 0 ? 3 : 8), y - 6, 13, 10, '#0A1230');
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) fillRect(im, x - (r > 0 ? 2 : 7) + i * 3, y - 5 + j * 3, 2, 2, '#FFFBE0');
  }
  const t = Math.round(h * 0.68);
  fillRect(im, 0, t - 2, w, 2, '#46598F');
  for (let y = t; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const r = Math.floor((y - t) / 4);
      const [i, j] = [Math.floor((x + (r % 2) * 2) / 4), (y - t) % 4];
      const n = noise(i, r, 7);
      const q = (x + (r % 2) * 2) % 4;
      const leeg = n % 6 === 0;
      fillRect(im, x, y, 1, 1, j === 3 || q === 3 || leeg ? (j === 3 ? '#0B1330' : '#141F47') : j === 0 ? ['#A97B58', '#6E4B34', '#C99B78'][n % 3] : ['#4B63AE', '#9C7A35', '#8E4540', '#5F74B4', '#3E7A5C'][n % 5]);
    }
  return im;
}
/** Hoeveel pixels een blok telt en hoe groot die zijn, voor een scherm van `w` punten. */
export function blokMaat(w: number, cols: number): { n: number; px: number } {
  const wil = cols > 30 ? 2 : cols > 20 ? 4 : cols > 12 ? 7 : cols > 8 ? 11 : cols > 4 ? 19 : 38;
  return { n: wil, px: Math.max(1, Math.floor((w / (cols * wil)) * 4) / 4) };
}
/** De vlag uit blokjes: elk blok een lichte bovenkant, een donkere zijkant en een voeg. */
export function blokvlag(c: string, cols: number, rows: number, n: number): Picture {
  const im = blank(cols * n, rows * n);
  const d = n > 30 ? 4 : n > 15 ? 3 : n > 8 ? 2 : 1;
  vlagRooster(c, cols, rows).forEach((rij, y) =>
    rij.forEach((k, x) => {
      const kl = k.startsWith('#') ? k : `#${k}`;
      const [li, vl, zij] = [mix(kl, '#FFFFFF', 0.3), shade(kl, 0.955), shade(kl, 0.7)];
      const donker = mix(zij, '#FFFFFF', 0.05);
      if (n === 2) {
        fillRect(im, x * 2, y * 2, 2, 2, (i, j) => (i % 2 && j % 2 ? shade(kl, 0.88) : kl));
        return;
      }
      fillRect(im, x * n, y * n, n, n, (i, j) => {
        const [a, b] = [i - x * n, j - y * n];
        const voeg = n > 5 && (a === n - 1 || b === n - 1);
        if (voeg) return '#070B17';
        const e = n > 5 ? n - 1 : n;
        if (b >= e - d) return donker;
        if (a >= e - d && a - (e - d) >= d - b - 1) return shade(kl, 0.8);
        if (b < d) return li;
        return n > 8 && noise(i >> 1, j >> 1, 4) % 13 === 0 ? vl : kl;
      });
    }),
  );
  return im;
}
