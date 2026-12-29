import { banden, blank, bol, breedte, ding, fillRect, heuvel, letters, noise, paste, plank, shade, sterren, stip, vul, wolk, zon, type Picture } from './blok';

/**
 * Tekenen in punten, landen in pixels: elk voorwerp van de snelle spelletjes wordt op dit vel
 * gezet met dezelfde maten als zijn gladde versie, zodat de tekst erboven op zijn plaats blijft.
 */
type Verf = string | ((x: number, y: number) => string);
export class Vel {
  im: Picture;
  private s = 1;
  private ox = 0;
  private oy = 0;
  constructor(readonly w: number, readonly h: number, readonly px: number) {
    this.im = blank(Math.ceil(w / px), Math.ceil(h / px));
  }
  /** Alles wat volgt, is geschaald en verschoven, zoals een viewBox. */
  schaal(s: number, ox: number, oy: number) {
    this.s = s;
    this.ox = ox;
    this.oy = oy;
    return this;
  }
  X = (v: number) => Math.round((v * this.s + this.ox) / this.px);
  Y = (v: number) => Math.round((v * this.s + this.oy) / this.px);
  M = (v: number) => (v * this.s) / this.px;
  punt(x: number, y: number, c: Verf) {
    if (x >= 0 && y >= 0 && x < this.im.w && y < this.im.h) stip(this.im, x, y, typeof c === 'string' ? c : c(x, y));
  }
  /** Een rechthoek; `rond` is de hoek in pixels. */
  r(x: number, y: number, w: number, h: number, c: Verf, rond = 0) {
    const [x0, y0, x1, y1] = [this.X(x), this.Y(y), Math.max(this.X(x) + 1, this.X(x + w)), Math.max(this.Y(y) + 1, this.Y(y + h))];
    this.doos(x0, y0, x1, y1, c, rond);
  }
  private doos(x0: number, y0: number, x1: number, y1: number, c: Verf, rond: number) {
    for (let j = y0; j < y1; j += 1) {
      const dy = Math.max(y0 + rond - j, j - (y1 - 1 - rond), 0);
      for (let i = x0; i < x1; i += 1) {
        if (dy > 0) {
          const dx = Math.max(x0 + rond - i, i - (x1 - 1 - rond), 0);
          if (dx + dy > rond && Math.hypot(dx, dy) > rond + 0.35) continue;
        }
        this.punt(i, j, c);
      }
    }
  }
  /** Een blok recht van voren: een dikke onderkant, een lichte bovenrand en een schaduwrand rechts. */
  blok(x: number, y: number, w: number, h: number, c: string, { dik = 3, rond = 2, vlek = 0, rand = 1 }: { dik?: number; rond?: number; vlek?: number; rand?: number } = {}) {
    const [x0, y0, x1, y1] = [this.X(x), this.Y(y), this.X(x + w), this.Y(y + h)];
    const [licht, donker, zij] = [shade(c, 1.12), shade(c, 0.9), shade(c, 0.62)];
    this.doos(x0, y0 + dik, x1, y1 + dik, zij, rond);
    this.doos(x0, y0, x1, y1, (i, j) => (j < y0 + rand || i < x0 + rand ? licht : j >= y1 - rand || i >= x1 - rand ? donker : vlek && noise(i >> 1, j, 7) % vlek === 0 ? shade(c, 0.95) : c), rond);
  }
  c(x: number, y: number, r: number, c: Verf) {
    this.ring(x, y, r, 0, c);
  }
  ring(x: number, y: number, r: number, binnen: number, c: Verf, raster = false) {
    const [cx, cy, R, B] = [(x * this.s + this.ox) / this.px - 0.5, (y * this.s + this.oy) / this.px - 0.5, this.M(r), this.M(binnen)];
    for (let j = Math.floor(cy - R); j <= cy + R; j += 1)
      for (let i = Math.floor(cx - R); i <= cx + R; i += 1) {
        const d = Math.hypot(i - cx, j - cy);
        if (d <= R && d >= B && (!raster || (i + j) % 2 === 0)) this.punt(i, j, c);
      }
  }
  /** Een schijf met licht linksboven, zoals een lamp of een knop. */
  knop(x: number, y: number, r: number, c: string) {
    const [cx, cy, R] = [(x * this.s + this.ox) / this.px - 0.5, (y * this.s + this.oy) / this.px - 0.5, this.M(r)];
    this.c(x, y, r, (i, j) => {
      const q = (i - cx + (j - cy)) / (R * 1.42);
      return q < -0.62 ? shade(c, 1.22) : q > 0.55 ? shade(c, 0.78) : q > 0.2 && (i + j) % 2 ? shade(c, 0.9) : c;
    });
  }
  /** Een zachte gloed: hoe verder, hoe minder pixels. */
  gloed(x: number, y: number, r: number, c: string, van = 0) {
    const [cx, cy, R] = [(x * this.s + this.ox) / this.px - 0.5, (y * this.s + this.oy) / this.px - 0.5, this.M(r)];
    for (let j = Math.floor(cy - R); j <= cy + R; j += 1)
      for (let i = Math.floor(cx - R); i <= cx + R; i += 1) {
        const d = Math.hypot(i - cx, j - cy) / R;
        if (d <= 1 && d >= van && (d < 0.72 ? (i + j) % 2 === 0 : i % 2 === 0 && j % 2 === 0)) this.punt(i, j, c);
      }
  }
  l(x1: number, y1: number, x2: number, y2: number, c: Verf, w = 2) {
    const dik = Math.max(1, Math.round(this.M(w)));
    const [ax, ay, bx, by] = [(x1 * this.s + this.ox) / this.px, (y1 * this.s + this.oy) / this.px, (x2 * this.s + this.ox) / this.px, (y2 * this.s + this.oy) / this.px];
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
    const o = Math.floor(dik / 2);
    for (let k = 0; k <= n; k += 1) {
      const [i, j] = [Math.round(ax + ((bx - ax) * k) / n) - o, Math.round(ay + ((by - ay) * k) / n) - o];
      for (let b = 0; b < dik; b += 1) for (let a = 0; a < dik; a += 1) this.punt(i + a, j + b, c);
    }
  }
  pad(pts: [number, number][], c: Verf, w = 2) {
    for (let i = 1; i < pts.length; i += 1) this.l(...pts[i - 1], ...pts[i], c, w);
  }
  poly(pts: [number, number][], c: Verf) {
    vul((x, y) => this.punt(x, y, c), pts.map(([x, y]) => [(x * this.s + this.ox) / this.px, (y * this.s + this.oy) / this.px]), this.im.w, this.im.h);
  }
  plak(im: Picture, x: number, y: number, anker: 'midden' | 'onder' | 'hoek' = 'hoek') {
    paste(this.im, im, this.X(x) - (anker === 'hoek' ? 0 : im.w >> 1), this.Y(y) - (anker === 'hoek' ? 0 : anker === 'onder' ? im.h : im.h >> 1));
  }
}

// ── Decors achter het hele scherm ─────────────────────────────────────────────

const doek = (w: number, h: number, c: (x: number, y: number) => string) => {
  const im = blank(w, h);
  fillRect(im, 0, 0, w, h, c);
  return im;
};
/** Vlakken met een lichte bovenrand en een voeg; per vlak een eigen tint. */
const tegels = (b: number, hg: number, c: string, voeg: string, { half = false, tinten = [1, 1, 1.06, 0.95], klink = false }: { half?: boolean; tinten?: number[]; klink?: boolean } = {}) => (x: number, y: number) => {
  const rij = Math.floor(y / hg);
  const q = x + (half && rij % 2 ? b >> 1 : 0);
  const [i, j] = [q % b, y % hg];
  if (i === b - 1 || j === hg - 1) return voeg;
  const t = shade(c, tinten[noise(Math.floor(q / b), rij, 5) % tinten.length]);
  if (klink && (i === 2 || i === b - 4) && (j === 2 || j === hg - 4)) return shade(c, 1.35);
  if (klink && (i === 2 || i === b - 4) && (j === 3 || j === hg - 3)) return shade(c, 0.6);
  return i === 0 || j === 0 ? shade(t, 1.1) : i === b - 2 || j === hg - 2 ? shade(t, 0.9) : t;
};

export const DECOR: Partial<Record<string, (w: number, h: number) => Picture>> = {
  // Een bureau, met een potlood en een gommetje die onder de rekenmachine uitkomen.
  rekenen: (w, h) => {
    const hout = plank('#3B4668', 12, 'x');
    return doek(w, h, (x, y) => hout(y, 0, x) as string);
  },
  // Het gatenbord in het atelier.
  eenheden: (w, h) => doek(w, h, (x, y) => (x % 8 === 3 && y % 8 === 3 ? '#125C63' : x % 8 === 3 && y % 8 === 4 ? '#2B939A' : x % 40 === 39 ? '#186E75' : noise(x >> 2, y, 3) % 19 === 0 ? '#1B787F' : '#1D7F86')),
  poorten: (w, h) => {
    const im = doek(w, h, (x, y) => (noise(x, y, 2) % 23 === 0 ? '#0C5540' : '#0E5C46'));
    const [k, l] = ['#17765A', '#1F8C6B'];
    for (let i = 0; i < 15; i += 1) {
      let [x, y] = [noise(i, 1, 4) % w, Math.round(((i + 0.5) / 15) * h)];
      const [a, s, b] = [10 + (noise(i, 2, 4) % 22), 4 + (noise(i, 3, 4) % 8), 8 + (noise(i, 5, 4) % 26)];
      fillRect(im, x - 2, y - 2, 5, 5, l);
      fillRect(im, x, y, 1, 1, '#0A4634');
      fillRect(im, x + 3, y, a, 2, k);
      x += a + 3;
      for (let j = 0; j < s; j += 1) { fillRect(im, x, y, 2, 2, k); x += 1; y += i % 2 ? 1 : -1; }
      fillRect(im, x, y, b, 2, k);
      fillRect(im, x + b, y - 1, 4, 4, l);
      fillRect(im, x + b + 1, y, 2, 2, '#0A4634');
    }
    return im;
  },
  binair: (w, h) => doek(w, h, tegels(33, 26, '#D9512C', '#B23E1D', { tinten: [1, 0.97, 1.04], klink: true })),
  // Het periodiek systeem als muur; enkel symbolen van een letter, de naam moet je zelf kennen.
  elementen: (w, h) => {
    const im = doek(w, h, tegels(22, 24, '#6244AE', '#4C3392', { tinten: [1, 1.07, 0.93, 1] }));
    const s = 'HBCNOFKPSVYIUW';
    for (let j = 0; j * 24 < h; j += 1) for (let i = 0; i * 22 < w; i += 1) if (noise(i, j, 8) % 3 && j * 24 < h * 0.6) letters(s[noise(i, j, 3) % s.length], (x, y) => { if (i * 22 + 8 + x < w && j * 24 + 8 + y < h) fillRect(im, i * 22 + 8 + x, j * 24 + 8 + y, 1, 1, '#7A5CC6'); });
    return im;
  },
  grafiek: (w, h) => doek(w, h, tegels(44, 30, '#C9CCC2', '#ABAFA3', { tinten: [1, 0.98, 1.02], klink: true })),
  tandwielen: (w, h) => {
    const im = doek(w, h, tegels(32, 32, '#153F49', '#0E2F38', { tinten: [1, 1.08, 0.94], klink: true }));
    return im;
  },
  hefboom: (w, h) => {
    const im = banden(w, h, ['#E8573A', '#F2694B', '#F58368', '#F9A07A', '#FBBB8C', '#FBBB8C', '#FBBB8C']);
    wolk(im, 8, Math.round(h * 0.14), 24, '#FBC3A6');
    wolk(im, Math.round(w * 0.68), Math.round(h * 0.19), 20, '#FBC3A6');
    zon(im, Math.round(w * 0.5), Math.round(h * 0.4), Math.round(w * 0.2), '#FFDF9E', '#FFD3A0');
    heuvel(im, (x) => h * 0.52 + Math.sin(x / 19) * 6, '#C9563C');
    heuvel(im, (x) => h * 0.57 + Math.sin(x / 13 + 2) * 5, '#A9452F');
    return im;
  },
  netwerk: (w, h) => {
    const im = doek(w, h, (x, y) => (x % 40 === 0 || y % 40 === 0 ? '#3D73D0' : x % 10 === 0 || y % 10 === 0 ? '#2E62BC' : '#2558B0'));
    return im;
  },
  afgeleiden: (w, h) => doek(w, h, (x, y) => {
    const veeg = noise((x + Math.round(Math.sin(y / 9) * 6)) >> 3, y >> 1, 4) % 9;
    return veeg === 0 && (x + y) % 2 ? '#315A4C' : veeg === 1 && (x + y) % 3 === 0 ? '#2D5446' : noise(x, y, 6) % 31 === 0 ? '#2C5345' : '#254A3E';
  }),
  matrix: (w, h) => {
    const im = doek(w, h, (x, y) => (x === 11 ? '#EE8E86' : x % 7 === 0 || y % 7 === 0 ? '#CFE0F3' : '#FBFAF4'));
    for (let y = 26; y < h; y += 64) { fillRect(im, 3, y - 2, 5, 5, '#D8D6CC'); fillRect(im, 4, y - 1, 4, 4, '#A9B4C6'); }
    // Een kring van een koffietas.
    const [cx, cy, r] = [w - 13, Math.round(h * 0.13), 17];
    for (let j = -r - 1; j <= r + 1; j += 1) for (let i = -r - 1; i <= r + 1; i += 1) { const d = Math.hypot(i, j); if (d < r + 1 && d > r - 1.6 && noise(i, j, 2) % 5 > 0) fillRect(im, cx + i, cy + j, 1, 1, noise(i, j, 9) % 3 ? '#E4CFAE' : '#D8BC92'); }
    return im;
  },
  complex: (w, h) => {
    const im = banden(w, h, ['#1D1C58', '#28276B', '#28276B', '#312F7E']);
    sterren(im, 70, h, '#C9C8FF');
    return im;
  },
  reeksen: (w, h) => doek(w, h, tegels(20, 10, '#F3B61F', '#E3A816', { half: true, tinten: [1, 1, 1.02, 0.98] })),
  reacties: (w, h) => doek(w, h, tegels(18, 18, '#E9F3F2', '#C9DEDC', { tinten: [1, 1, 0.98, 1.01] })),
  katrol: (w, h) => doek(w, h, tegels(22, 9, '#97443A', '#6E2C23', { half: true, tinten: [1, 1.07, 0.9, 0.96, 1] })),
  draaien: (w, h) => doek(w, h, (x, y) => (((x + Math.floor(y / 3)) % 22) < 9 ? '#FBC72A' : '#FFD23F')),
};

// ── Losse stukken ─────────────────────────────────────────────────────────────

/** De plooimeter, schuin: elke pixel kijkt waar hij op de lat ligt. */
export function meter(v: Vel, cx: number, cy: number, graden: number, dik = 66) {
  const { im, px } = v;
  const [s, k] = [Math.sin((graden * Math.PI) / 180), Math.cos((graden * Math.PI) / 180)];
  const tint = (x: number, y: number): string | null => {
    const [dx, dy] = [(x + 0.5) * px - cx, (y + 0.5) * px - cy];
    const [a, b] = [dx * k + dy * s, -dx * s + dy * k + dik / 2];
    if (b < 0 || b > dik) return null;
    const vak = Math.floor((a + 5000) / 12);
    const rest = (((a + 5000) % 12) + 12) % 12;
    const lang = vak % 10 === 0 ? 30 : vak % 5 === 0 ? 22 : 14;
    if (b < px) return '#FFE99A';
    if (b > dik - px * 2) return '#D9A91E';
    if (rest < px && b < lang) return '#3A2E0A';
    if (Math.abs(a - 150) < 9 && Math.abs(b - dik * 0.72) < 9) return '#C9D2DC';
    return noise(vak, Math.floor(b / 9), 3) % 6 === 0 ? '#F7C733' : '#FFD23F';
  };
  // Per kolom loopt de lat van boven naar onder: enkel daar kijken, met drie rijen schaduw eronder.
  for (let x = 0; x < im.w; x += 1) {
    const midden = (cy + ((x + 0.5) * px - cx) * (s / k)) / px;
    const half = dik / 2 / k / px;
    for (let y = Math.max(0, Math.floor(midden - half) - 1); y < Math.min(im.h, Math.ceil(midden + half) + 4); y += 1) {
      const c = tint(x, y);
      if (c) stip(im, x, y, c);
      else if (tint(x, y - 1) || tint(x, y - 2) || tint(x, y - 3)) stip(im, x, y, '#125C63');
    }
  }
}

/** Een tandwiel met zijn echte aantal tanden, gewelfd en met een dikke zijkant. */
export function tandwiel(v: Vel, cx: number, cy: number, r: number, n: number, offset: number, c: string, gat = '#0E2F38') {
  const m = (2 * r) / n;
  const [ro, ri] = [r + m * 0.9, r - m * 1.1];
  const inn = (dx: number, dy: number) => {
    const d = Math.hypot(dx, dy);
    if (d <= ri) return d;
    if (d > ro) return -1;
    const t = (((Math.atan2(dy, dx) / (2 * Math.PI)) * n - offset + 0.5) % 1 + 1) % 1 - 0.5;
    const a = Math.abs(t);
    return a < 0.16 || (a < 0.32 && d < ro - ((a - 0.16) / 0.16) * (ro - ri)) ? d : -1;
  };
  const { im, px } = v;
  const gaten = r > 46 ? 6 : 0;
  for (let y = Math.floor((cy - ro) / px); y <= (cy + ro + 8) / px; y += 1)
    for (let x = Math.floor((cx - ro) / px); x <= (cx + ro) / px; x += 1) {
      if (x < 0 || y < 0 || x >= im.w || y >= im.h) continue;
      const [dx, dy] = [(x + 0.5) * px - cx, (y + 0.5) * px - cy];
      const d = inn(dx, dy);
      if (d < 0) {
        for (let z = px; z <= 6; z += px) if (inn(dx, dy - z) >= 0) { fillRect(im, x, y, 1, 1, shade(c, 0.5)); break; }
        continue;
      }
      const licht = (dx + dy) / (d + 1);
      let k = licht < -0.7 ? shade(c, 1.1) : licht > 0.9 ? shade(c, 0.88) : c;
      if (d > ri * 0.9) k = licht < -0.2 ? shade(c, 1.06) : shade(c, 0.86);
      else if (d > ri * 0.84) k = shade(c, licht < 0 ? 0.72 : 1.14);
      for (let g = 0; g < gaten; g += 1) {
        const q = Math.hypot(dx - Math.cos((g * Math.PI) / 3 + 0.4) * ri * 0.54, dy - Math.sin((g * Math.PI) / 3 + 0.4) * ri * 0.54);
        if (q < ri * 0.17) k = gat;
        else if (q < ri * 0.17 + px) k = shade(c, dy > 0 ? 1.12 : 0.66);
      }
      if (d < Math.max(5, ri * 0.24)) k = shade(c, licht < 0 ? 0.72 : 0.56);
      if (d < Math.max(2.5, ri * 0.1)) k = gat;
      fillRect(im, x, y, 1, 1, k);
    }
}

/** Een weerstand met zijn vier ringen, rond van voren. */
export function weerstand(v: Vel, cx: number, cy: number, ringen: string[]) {
  const c = '#EBCB97';
  const helling = (y: number, y0: number, y1: number) => (y < y0 + (y1 - y0) * 0.22 ? 1.1 : y > y1 - (y1 - y0) * 0.28 ? 0.78 : 1);
  const vak = (x: number, w: number, h: number, k: string) => {
    const [y0, y1] = [v.Y(cy - h / 2), v.Y(cy + h / 2)];
    v.r(x, cy - h / 2, w, h, (_, y) => shade(k, helling(y, y0, y1)), 1);
  };
  vak(cx - 37, 18, 34, c);
  vak(cx + 19, 18, 34, c);
  vak(cx - 24, 48, 27, c);
  ringen.forEach((k, i) => {
    const [y0, y1] = [v.Y(cy - 13), v.Y(cy + 13)];
    v.r(cx - 21 + i * 11 + (i === 3 ? 4 : 0), cy - 13, 6, 26, (_, y) => shade(k, helling(y, y0, y1)));
  });
}

/** Een takelwiel met een groef. */
export function wiel(v: Vel, x: number, y: number, r: number) {
  v.c(x, y + 2, r + 3, '#7C5A08');
  v.knop(x, y, r + 3, '#D9A41C');
  v.c(x, y, r - 3, '#A87A0A');
  v.knop(x, y, r - 5, '#FFD23F');
}
/** Een touw, gedraaid uit twee tinten. */
export const touw = (v: Vel, x: number, y0: number, y1: number) => v.r(x - 3, y0, 6, y1 - y0, (i, j) => ((i + j) % 4 < 2 ? '#F6E2B4' : '#D9BC7E'));

export function kist(v: Vel, x: number, y: number, w: number, h: number, c = '#A8713C') {
  const hout = plank(c, 6);
  v.blok(x, y, w, h, c, { dik: 2, rond: 0 });
  const [x0, y0] = [v.X(x), v.Y(y)];
  v.r(x + 2, y + 2, w - 4, h - 4, (i, j) => hout(i - x0, 0, j - y0 + 3) as string);
  for (const q of [x, x + w - 9]) v.r(q, y, 9, h, (i) => (i === v.X(q) ? shade(c, 1.2) : shade(c, 0.82)));
  v.r(x, y, w, 6, (_, j) => (j === y0 ? shade(c, 1.3) : shade(c, 1.1)));
  v.r(x, y + h - 6, w, 6, shade(c, 0.72));
  for (const q of [x + 3, x + w - 6]) for (const t of [y + 2, y + h - 5]) v.r(q, t, 3, 3, '#5B3718');
}

/** Een erlenmeyer met pixelbelletjes. */
export function kolf(v: Vel, x: number, y: number, s: number, c: string) {
  const vorm = (o: number): [number, number][] => [[x - (14 - o) * s, y - 150 * s], [x - (14 - o) * s, y - 104 * s], [x - (52 - o) * s, y - (14 + o) * s], [x - (44 - o) * s, y - o * s], [x + (44 - o) * s, y - o * s], [x + (52 - o) * s, y - (14 + o) * s], [x + (14 - o) * s, y - 104 * s], [x + (14 - o) * s, y - 150 * s]];
  v.poly(vorm(0), '#7FA2AC');
  v.poly(vorm(5), '#F4FBFB');
  const niveau = v.Y(y - 62 * s);
  v.poly(vorm(5), (i, j) => {
    if (j < niveau) return i < v.X(x - 2 * s) ? '#FFFFFF' : '#E3F0F0';
    if (j < niveau + 2) return shade(c, 1.22);
    return noise(i, j, 3) % 17 === 0 ? shade(c, 1.3) : i > v.X(x + 14 * s) ? shade(c, 0.86) : c;
  });
  for (const [a, b, r] of [[-12, 34, 5], [10, 22, 4], [2, 44, 3], [-24, 14, 3]]) v.ring(x + a * s, y - b * s, r * s + 2, r * s - 1, shade(c, 1.4));
  v.r(x - 20 * s, y - 158 * s, 40 * s, 12 * s, '#7FA2AC');
  v.r(x - 20 * s, y - 158 * s, 40 * s, 4 * s, '#A9C6CC');
}

/** Een vorm uit blokken: elk vakje een blok met een lichte boven- en een donkere onderkant. */
export function vakjes(cells: readonly (readonly [number, number])[], cel: number, c: string, dik = Math.max(1, Math.round(cel * 0.16))): Picture {
  const [k, r] = [Math.max(...cells.map(([x]) => x)) + 1, Math.max(...cells.map(([, y]) => y)) + 1];
  const im = blank(k * cel, r * cel + dik);
  const op = new Set(cells.map(([x, y]) => `${x},${y}`));
  for (const [x, y] of cells) if (!op.has(`${x},${y + 1}`)) fillRect(im, x * cel, y * cel + cel, cel, dik, shade(c, 0.55));
  const b = Math.max(1, Math.round(cel / 12));
  for (const [x, y] of cells)
    fillRect(im, x * cel, y * cel, cel, cel, (i, j) => {
      const [a, d] = [i - x * cel, j - y * cel];
      if (a === cel - 1 || d === cel - 1) return shade(c, 0.62);
      if (d < b || a < b) return shade(c, 1.25);
      if (a >= cel - 1 - b || d >= cel - 1 - b) return shade(c, 0.82);
      return cel > 16 && a >= b * 3 && a < cel - b * 3 && d >= b * 3 && d < b * 4 ? shade(c, 1.12) : cel > 16 && noise(i >> 1, j >> 1, 4) % 13 === 0 ? shade(c, 0.94) : c;
    });
  return im;
}

/** Cijfers van losse puntjes, zoals op het schermpje van een rekenmachine. */
const TEKENS: Record<string, string> = { '×': '00000 10001 01010 00100 01010 10001 00000', '÷': '00000 00100 00000 11111 00000 00100 00000', '−': '00000 00000 00000 11111 00000 00000 00000', '+': '00000 00100 00100 11111 00100 00100 00000', '-': '00000 00000 00000 11111 00000 00000 00000', '(': '01 10 10 10 10 10 01', ')': '10 01 01 01 01 01 10', ',': '00 00 00 00 00 01 10', '%': '11001 11010 00010 00100 01000 01011 10011', '=': '00000 00000 11111 00000 11111 00000 00000' };
export const kanPunten = (t: string) => [...t].every((k) => k in TEKENS || /[0-9A-Z ]/.test(k));
export function punten(t: string): { w: number; op: [number, number][] } {
  const op: [number, number][] = [];
  let x = 0;
  for (const k of t) {
    if (TEKENS[k]) {
      const rs = TEKENS[k].split(' ');
      rs.forEach((r, y) => [...r].forEach((b, i) => b === '1' && op.push([x + i, y])));
      x += rs[0].length + 1;
    } else if (k === ' ') x += 1;
    else {
      letters(k, (i, j) => op.push([x + i, j]));
      x += breedte(k) + 1;
    }
  }
  return { w: x - 1, op };
}

/** Een peertje van voxels, voor de knoppen van Logica. */
export const lampje = (aan: boolean) =>
  ding(14, 14, 18, (v) => {
    v.box(4, 4, 0, 10, 10, 5, (_, __, z) => (z % 2 ? '#8E98A6' : '#C9D2DC'));
    bol(v, 6.5, 6.5, 11, 6, aan ? (x, y, z) => (z > 14 || x + y < 8 ? '#FFF3C4' : '#FFD23F') : (x, y, z) => (z > 14 || x + y < 8 ? '#5A6A7E' : '#33404F'));
  });

export const muurVan = (w: number, h: number, steen: string, donker: string) => doek(w, h, (x, y) => {
  const t = tegels(22, 9, steen, shade(donker, 0.82), { half: true, tinten: [1, 1.06, 0.92, 0.97, 1] });
  return t(x, y);
});

/** Een cijfer met zeven segmenten, in pixels; wat uit staat, zie je flauw. */
const SEG: Record<string, string> = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
export function segmenten(t: string): Picture {
  const im = blank(t.length * 15 - 3, 21);
  const vak: [string, number, number, number, number][] = [['a', 2, 0, 8, 3], ['g', 2, 9, 8, 3], ['d', 2, 18, 8, 3], ['f', 0, 2, 3, 7], ['b', 9, 2, 3, 7], ['e', 0, 12, 3, 7], ['c', 9, 12, 3, 7]];
  [...t].forEach((k, i) => {
    for (const aan of [false, true]) for (const [n, x, y, w, h] of vak) if (!!SEG[k]?.includes(n) === aan) fillRect(im, i * 15 + x, y, w, h, (a, b) => (aan ? (a === i * 15 + x || b === y ? '#FF8A78' : '#FF5A47') : '#331310'));
  });
  return im;
}
