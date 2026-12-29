import { blank, fillRect, noise, shade, vul, type Picture } from './blok';
import { KAART_CODES, midden, ringen, vasteland, type Projectie } from '../landen/kaart';
import { vlagRooster } from '../landen/landen';

/**
 * De wereldkaart en de vlaggen als blokjes. Apart van `blok.ts`, want de kaart is een groot
 * bestand dat een spel zonder landen niet hoort te laden.
 */

export type Raster = { w: number; h: number; land: Int16Array; stip: Map<string, [number, number]> };
const MAAT = new Map(KAART_CODES.map((c) => {
  const r = vasteland(c);
  const xs = r.map((q) => q[0]);
  const ys = r.map((q) => q[1]);
  return [c, r.length ? (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) : 0];
}));
/** Grote landen eerst: Lesotho ligt in Zuid-Afrika en moet dus erna. */
const VOLGORDE = [...KAART_CODES].sort((a, b) => (MAAT.get(b) as number) - (MAAT.get(a) as number));
export const KAARTNR = new Map(KAART_CODES.map((c, i) => [c, i + 1]));

/** Welk land op welke pixel ligt; `p` is een projectie in punten, `px` hoe groot een pixel is. */
export function rasterKaart(p: Projectie, W: number, H: number, px: number): Raster {
  const w = Math.max(1, Math.ceil(W / px));
  const h = Math.max(1, Math.ceil(H / px));
  const land = new Int16Array(w * h);
  const stip = new Map<string, [number, number]>();
  for (const c of VOLGORDE) {
    const nr = KAARTNR.get(c) as number;
    let n = 0;
    for (const r of ringen(c)) {
      const pts = r.map(([x, y]) => p(x, y).map((v) => v / px) as [number, number]);
      if (pts.some((q, i) => i > 0 && Math.abs(q[0] - pts[i - 1][0]) > w * 0.6)) continue;
      vul((x, y) => { land[y * w + x] = nr; n += 1; }, pts, w, h);
    }
    const [lat, lon] = midden(c);
    const [mx, my] = p(lon, lat);
    if (n < 9) stip.set(c, [Math.floor(mx / px), Math.floor(my / px)]);
  }
  return { w, h, land, stip };
}
export type KaartStijl = { basis: string; kleur?: Record<string, string>; zee?: string | null; zee2?: string; hoog?: number; grens?: number; stippen?: boolean };
/** De kaart als blokjes: een lichte bovenrand, een donkere zijkant, en golfjes in de zee. */
export function kleurKaart(r: Raster, { basis, kleur = {}, zee = null, zee2, hoog = 2, grens = 0.84, stippen = true }: KaartStijl): Picture {
  const im = blank(r.w, r.h);
  const { w, h } = r;
  const land = stippen ? Int16Array.from(r.land) : r.land;
  if (stippen) for (const c of Object.keys(kleur)) {
    const q = r.stip.get(c);
    if (q) for (let j = -1; j <= 1; j += 1) for (let i = -1; i <= 1; i += 1) if (q[0] + i >= 0 && q[0] + i < w && q[1] + j >= 0 && q[1] + j < h) land[(q[1] + j) * w + q[0] + i] = KAARTNR.get(c) as number;
  }
  const verf = KAART_CODES.map((c) => kleur[c] ?? basis);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : land[y * w + x]);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const n = at(x, y);
      if (n) {
        const c = verf[n - 1];
        const [re, on] = [at(x + 1, y), at(x, y + 1)];
        const f = (re && re !== n) || (on && on !== n) ? grens : !at(x, y - 1) ? 1.1 : noise(x >> 1, y >> 1, 3) % 11 === 0 ? 0.965 : 1;
        fillRect(im, x, y, 1, 1, f === 1 ? c : shade(c, f));
        continue;
      }
      let boven = 0;
      for (let k = 1; k <= hoog && !boven; k += 1) boven = at(x, y - k);
      if (boven) fillRect(im, x, y, 1, 1, shade(verf[boven - 1], 0.62));
      else if (zee) fillRect(im, x, y, 1, 1, at(x, y - hoog - 1) ? shade(zee, 0.86) : zee2 && noise(x >> 2, y, 11) % 23 === 0 ? zee2 : zee);
    }
  return im;
}

/** Een vlag in vierkante pixels. */
export function vlagBeeld(c: string, kol: number): Picture {
  const rij = Math.round((kol * 3) / 4);
  const im = blank(kol, rij);
  vlagRooster(c, kol, rij).forEach((r, y) => r.forEach((k, x) => fillRect(im, x, y, 1, 1, k)));
  return im;
}

