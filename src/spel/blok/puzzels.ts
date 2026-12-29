import { banden, blank, fillRect, gedraaid, heuvel, letters, mix, noise, paste, shade, vul, wolk, zon, type Fn, type Picture } from './blok';

/**
 * De tekeningen van robot, laser, SI, stopwatch, binairo, blijde en Robotdokter in blokjes: dezelfde
 * voorwerpen en kleuren als nu in de app, maar uit pixels en voxels zoals de stad.
 */

type V = [number, number];
/** Een vierkant met afgeknabbelde hoeken van `k` trapjes. */
const inHoek = (x: number, y: number, w: number, h: number, k: number) => {
  const dx = Math.min(x, w - 1 - x);
  const dy = Math.min(y, h - 1 - y);
  return dx + dy >= k;
};
/** Een blok op een bord: bovenvlak met lichte rand, en een zijkant van `dik` eronder. */
export function blok(w: number, h: number, c: string, dik = 3, k = 2, vlek: Fn | null = null, rand?: string): Picture {
  const im = blank(w, h);
  const top = h - dik;
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      if (y < top && inHoek(x, y, w, top, k)) {
        const buiten = !inHoek(x, y - 1, w, top, k) || y === 0;
        const kant = x === 0 || x === w - 1 || !inHoek(x - 1, y, w, top, k) || !inHoek(x + 1, y, w, top, k) || y === top - 1;
        const v = vlek?.(x, y, 0) ?? c;
        fillRect(im, x, y, 1, 1, rand && (buiten || kant) ? rand : buiten ? shade(v, 1.16) : y === top - 1 ? shade(v, 0.92) : v);
      } else if (y >= dik && inHoek(x, y - dik, w, top, k)) fillRect(im, x, y, 1, 1, shade(rand ?? c, 0.6));
    }
  return im;
}
/** Het hele bord van de robot: `n` pixels per vak, `m` pixels kader rond. */
export function robotVloer(size: number, n: number, m: number, walls: number[], dock: number): Picture {
  const s = size * n + m * 2;
  const im = blok(s, s + 4, '#2C536E', 4, 3);
  // Klinknagels in het kader.
  for (let i = 8; i < s - 6; i += 12) for (const [x, y] of [[i, 1], [i, s - 3], [1, i], [s - 3, i]] as V[]) fillRect(im, x, y, 2, 2, (a, b) => (a + b === x + y ? '#7FA9C2' : '#1C3B50'));
  fillRect(im, m - 1, m - 1, s - m * 2 + 2, s - m * 2 + 2, '#17303F');
  const muur = new Set(walls);
  for (let r = 0; r < size; r += 1)
    for (let k = 0; k < size; k += 1) {
      const [x, y] = [m + k * n, m + r * n];
      const c = (k + r) % 2 ? '#D3E3EC' : '#C3D7E2';
      fillRect(im, x, y, n - 1, n - 1, (a, b) => (b === y || a === x ? shade(c, 1.07) : a === x + n - 2 || b === y + n - 2 ? shade(c, 0.9) : noise(a, b, 3) % 23 === 0 ? shade(c, 0.95) : c));
      if (r * size + k === dock) paste(im, laadpaal(n - 1), x, y);
    }
  for (let i = 0; i < size * size; i += 1) if (muur.has(i)) {
    const [x, y] = [m + (i % size) * n, m + Math.floor(i / size) * n];
    // Een slagschaduw naar rechts, en de kist staat iets hoger dan haar vak.
    fillRect(im, x + n - 1, y + 4, i % size === size - 1 ? 1 : 3, n - 4, (a, b) => (muur.has(i + 1) && i % size < size - 1 ? '#17303F' : (a + b) % 2 ? '#8FA9B8' : '#A3BBC8'));
  }
  for (let i = 0; i < size * size; i += 1) if (muur.has(i)) paste(im, kist(n - 1, n + 3, i), m + (i % size) * n, m + Math.floor(i / size) * n - 4);
  return im;
}
function kist(w: number, h: number, nr: number): Picture {
  const im = blank(w, h);
  const voor = Math.round(h * 0.34);
  const top = h - voor;
  const a = '#E0703F';
  fillRect(im, 0, 0, w, top, (x, y) => (x < 2 || y < 2 || x >= w - 2 || y >= top - 2 ? (y === 0 || x === 0 ? '#F6A077' : '#EC8455') : y % 4 === 2 ? '#B4512C' : noise(x >> 1, y >> 2, nr) % 6 === 0 ? '#D2643A' : a));
  fillRect(im, 0, top, w, voor, (x, y) => (y === top ? '#C65A34' : x < 2 || x >= w - 2 ? '#A3452A' : (y - top) % 4 === 0 ? '#6E2E1D' : '#8C3A23'));
  // Een schuine lat en vier spijkers.
  for (let i = 2; i < w - 2; i += 1) { const y = 2 + Math.round(((i - 2) / (w - 5)) * (top - 5)); fillRect(im, i, y, 1, 2, i % 5 === 0 ? '#D2643A' : '#F0915F'); }
  for (const [x, y] of [[0, 0], [w - 1, 0], [0, top - 1], [w - 1, top - 1]] as V[]) fillRect(im, x, y, 1, 1, '#FFD9A8');
  return im;
}
export function laadpaal(w: number): Picture {
  const im = blank(w, w, '#1F8A57');
  fillRect(im, 0, 0, w, 1, '#3DB57A');
  fillRect(im, 0, w - 1, w, 1, '#14633D');
  for (let i = 2; i < w - 2; i += 1) for (const [x, y] of [[i, 2], [i, w - 3], [2, i], [w - 3, i]] as V[]) fillRect(im, x, y, 1, 1, Math.floor(i / 3) % 2 ? '#FFFFFF' : '#1F8A57');
  const b = ['...11', '..11.', '.11..', '11111', '..11.', '.11..', '11...', '1....'];
  const d = w >= 22 ? 2 : 1;
  const [x0, y0] = [Math.round((w - 5 * d) / 2), Math.round((w - 8 * d) / 2)];
  b.forEach((r, y) => [...r].forEach((q, x) => { if (q === '1') { fillRect(im, x0 + x * d + 1, y0 + y * d + 1, d, d, '#14633D'); } }));
  b.forEach((r, y) => [...r].forEach((q, x) => { if (q === '1') fillRect(im, x0 + x * d, y0 + y * d, d, d, '#FFD23F'); }));
  return im;
}
/** Het robotje, recht van voren met een zichtbare bovenkant. 24 bij 26 pixels. */
export function robotje(): Picture {
  const im = blank(24, 27);
  const Y = '#FFD23F';
  fillRect(im, 4, 24, 16, 2, '#5C7484');
  fillRect(im, 2, 25, 20, 1, '#8FA9B8');
  fillRect(im, 11, 1, 2, 4, '#46506A');
  fillRect(im, 10, 0, 4, 3, (x, y) => (x === 10 && y === 0 ? '#FFB3AC' : y === 2 ? '#C8372D' : '#FF5A4F'));
  // Rupsbanden.
  for (const x of [1, 19]) fillRect(im, x, 13, 4, 12, (a, b) => (b % 3 === 0 ? '#5E6B8C' : a === x ? '#39425C' : '#2B3350'));
  // Romp: bovenvlak, voorvlak, onderrand.
  fillRect(im, 4, 5, 16, 3, '#FFE68A');
  fillRect(im, 3, 7, 18, 17, (x, y) => (x === 3 ? '#FFE07A' : x === 20 ? '#D9A814' : y >= 21 ? '#C48F0C' : Y));
  fillRect(im, 5, 9, 14, 8, (x, y) => (y === 9 ? '#0E1526' : '#1D2742'));
  for (const x of [7, 14]) { fillRect(im, x, 11, 3, 4, '#7DE8FF'); fillRect(im, x, 11, 1, 1, '#FFFFFF'); fillRect(im, x, 14, 3, 1, '#4FB8D6'); }
  fillRect(im, 8, 19, 8, 1, '#8A6410');
  for (const x of [8, 11, 14]) fillRect(im, x, 19, 1, 2, '#8A6410');
  return im;
}
/** De werkplaats eronder: platen met klinknagels en een gele rijstrook. */
export function werkplaats(w: number, h: number): Picture {
  const [a, b] = ['#3E6E8E', '#396788'];
  const im = blank(w, h);
  fillRect(im, 0, 0, w, h, (x, y) => {
    const [p, q] = [x % 26, y % 26];
    const c = (Math.floor(x / 26) + Math.floor(y / 26)) % 2 ? a : b;
    if (p === 0 || q === 0) return '#315B78';
    if (p === 1 || q === 1) return '#4A7C9C';
    if ((p === 3 || p === 23) && (q === 3 || q === 23)) return '#5D90B0';
    return noise(x >> 1, y >> 1, 4) % 37 === 0 ? '#366380' : c;
  });
  return im;
}

// ── Laser ─────────────────────────────────────────────────────────────────────

/** Het optische bord: vakken van `n` pixels, een lichter vak onder elke spiegel. */
export function laserBord(W: number, H: number, n: number, m: number, spiegels: Set<number>): Picture {
  const [w, h] = [W * n + m * 2, H * n + m * 2];
  const im = blok(w, h + 4, '#2A3760', 4, 3);
  fillRect(im, m - 1, m - 1, w - m * 2 + 2, h - m * 2 + 2, '#0A1024');
  for (let i = 0; i < W * H; i += 1) {
    const [x, y] = [m + (i % W) * n, m + Math.floor(i / W) * n];
    const c = spiegels.has(i) ? '#2B3B6E' : '#18223F';
    fillRect(im, x, y, n - 1, n - 1, (a, b) => (b === y || a === x ? shade(c, 1.28) : b === y + n - 2 || a === x + n - 2 ? shade(c, 0.76) : c));
    const o = Math.floor(n / 2) - 1;
    if (!spiegels.has(i)) fillRect(im, x + o, y + o, 2, 2, '#0D1530');
    else for (const [p, q] of [[2, 2], [n - 4, 2], [2, n - 4], [n - 4, n - 4]] as V[]) fillRect(im, x + p, y + q, 1, 1, '#6C82C4');
  }
  return im;
}
/** Een spiegel op zijn voetje: `/` (0) of `\` (1). */
export function spiegel(n: number, soort: 0 | 1): Picture {
  const im = blank(n, n);
  const m = Math.floor(n * 0.08);
  const at = (x: number) => (soort === 0 ? n - 1 - x : x);
  fillRect(im, Math.floor(n / 2) - 3, Math.floor(n / 2) + 1, 6, 5, (_, y) => (y === Math.floor(n / 2) + 5 ? '#5F6B80' : '#8792A8'));
  for (let x = m; x < n - m - 1; x += 1) {
    const y = at(x) - 1;
    fillRect(im, x, y - 1, 2, 1, '#FFFFFF');
    fillRect(im, x, y, 2, 2, x % 6 < 2 ? '#E3F5FF' : '#A9DBFA');
    fillRect(im, x, y + 2, 2, 2, '#4C8FC4');
    fillRect(im, x, y + 4, 2, 1, '#2C5F8C');
  }
  for (const x of [m, n - m - 3]) fillRect(im, x, at(x + (soort === 0 ? 1 : 0)) - 2, 3, 6, '#D9DDE6');
  return im;
}
/** Een geslepen kristal: een licht bovenvlak, facetten en een punt; het licht op als de straal erdoor gaat. */
export function kristal(aan: boolean, r = 8): Picture {
  const [wit, a, b, c, rand] = aan ? ['#FFFBE6', '#FFE98A', '#FFD23F', '#E09A12', '#8A5A00'] : ['#FFFFFF', '#D3DCF4', '#A5B4DC', '#7484B4', '#3C4A7A'];
  const w = r * 2 + 1;
  const top = Math.round(r * 0.55);
  const h = top + r + 3;
  const im = blank(w, h + 1);
  for (let y = 0; y < h; y += 1) {
    const s = y <= top ? r - Math.round((top - y) * 0.75) : Math.round(r * (1 - (y - top) / (h - top)));
    for (let x = -s; x <= s; x += 1) {
      const u = s ? x / s : 0;
      const buiten = Math.abs(x) === s || y === 0;
      const k = y < top ? (Math.abs(u) < 0.42 ? wit : u < 0 ? a : b) : y === top ? a : u < -0.42 ? a : u < 0.34 ? (u < -0.3 ? wit : b) : c;
      fillRect(im, r + x, y, 1, 1, buiten ? rand : k);
    }
  }
  fillRect(im, r - Math.round(r * 0.5), 2, 2, 1, '#FFFFFF');
  return im;
}
export function ontvanger(r: number, aan: boolean): Picture {
  const s = r * 2 + 1;
  const im = blank(s, s + 3);
  for (let y = -r; y <= r + 3; y += 1)
    for (let x = -r; x <= r; x += 1) {
      const d = Math.hypot(x, y);
      if (d <= r + 0.3) {
        const u = d / r;
        const glas = aan ? (u < 0.32 ? '#D6FFE9' : u < 0.5 ? '#6BE3A6' : '#35C27E') : u < 0.3 ? '#4C6BB0' : '#223059';
        fillRect(im, x + r, y + r, 1, 1, u > 0.68 ? (y < -Math.abs(x) * 0.4 ? '#F4F5F7' : (x + y) % 6 === 0 ? '#919BAE' : '#C3CBD8') : u > 0.6 ? '#0E1A36' : glas);
      } else if (Math.hypot(x, y - 3) <= r + 0.3 && y > 0) fillRect(im, x + r, y + r, 1, 1, '#5F6B80');
    }
  fillRect(im, Math.round(r * 0.62), Math.round(r * 0.56), 2, 2, aan ? '#FFFFFF' : '#8CC8F0');
  return im;
}
/** De laser links: een rood kastje met koelribben, een lampje en een loop. */
export function laserkast(w: number, h: number): Picture {
  const im = blank(w, h);
  const loop = Math.round(w * 0.2);
  const b = w - loop;
  fillRect(im, 0, 0, b, h, (x, y) => (y < 3 ? (y === 0 ? '#FF9A8C' : '#EE6A5C') : y >= h - 4 ? '#7E1E17' : x < b * 0.55 && x > 2 && x % 4 < 2 && y > 6 && y < h - 7 ? '#8E241C' : x === b - 1 ? '#9C2A21' : '#C8372D'));
  const m = Math.floor(h / 2);
  fillRect(im, b, m - 4, loop, 8, (x, y) => (y === m - 4 ? '#F4F5F7' : y >= m + 2 ? '#7E8AA2' : x === w - 1 ? '#FFD9D4' : '#C3CBD8'));
  fillRect(im, b - 6, m - 2, 4, 4, (x, y) => (x + y === b - 6 + m - 2 ? '#FFF6D0' : '#FFD23F'));
  return im;
}
/** De tafel van het labo: een stalen plaat met gaatjes. */
export function labotafel(w: number, h: number): Picture {
  const im = blank(w, h);
  fillRect(im, 0, 0, w, h, (x, y) => {
    const [p, q] = [x % 11, y % 11];
    if ((p === 5 || p === 6) && (q === 5 || q === 6)) return q === 5 ? '#080D1C' : '#0C1328';
    if ((p === 5 || p === 6) && q === 7) return '#2A3658';
    return noise(x >> 1, y, 8) % 29 === 0 ? '#182140' : '#141C33';
  });
  return im;
}

// ── SI ────────────────────────────────────────────────────────────────────────

export type KaartStaat = 'dicht' | 'open' | 'klaar';
/** Een speelkaart van pixels: getrapte hoeken, een witte rand en een dikke onderkant. */
export function speelkaart(w: number, h: number, staat: KaartStaat): Picture {
  const im = blank(w, h);
  const dik = 2;
  const H = h - dik;
  const rand = staat === 'dicht' ? '#FFFFFF' : staat === 'open' ? '#FFD23F' : '#35C27E';
  const vlak = staat === 'dicht' ? '#0E1A36' : staat === 'open' ? '#FFFDF6' : '#DDF3E4';
  const [mx, my] = [(w - 1) / 2, (H - 1) / 2];
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      if (y < H && inHoek(x, y, w, H, 3)) {
        const r = Math.min(x, y, w - 1 - x, H - 1 - y);
        let c = r < 2 || !inHoek(x, y, w, H, 5) ? rand : vlak;
        if (c === vlak && staat === 'dicht') {
          if (r === 3) c = '#FFD23F';
          else if (r > 4) {
            // Ruitjes, met een tandwiel in het midden.
            const d = Math.hypot(x - mx, y - my);
            const tand = Math.abs(((Math.atan2(y - my, x - mx) * 4) / Math.PI) % 1);
            if (d < 9.6) c = d < 2.4 ? '#0E1A36' : d < 6.2 ? '#FFD23F' : d < 8.6 && (tand < 0.27 || tand > 0.73) ? '#EDBD22' : '#0E1A36';
            else if (r > 5) { const [a, b] = [Math.abs(Math.round(x - mx)) % 8, Math.abs(Math.round(y - my)) % 8]; const q = Math.min(a, 8 - a) + Math.min(b, 8 - b); c = q === 0 || q === 1 ? '#3D5596' : '#16264E'; } else c = '#16264E';
          }
        } else if (c === vlak && r === 2) c = shade(vlak, 0.94);
        fillRect(im, x, y, 1, 1, c === rand && y < 1 ? mix(rand, '#FFFFFF', 0.4) : c);
      } else if (y >= dik && inHoek(x, y - dik, w, H, 3)) fillRect(im, x, y, 1, 1, staat === 'dicht' ? '#B9A9AE' : shade(rand, 0.66));
    }
  return im;
}
/** Een rood tafelkleed met ruitjes. */
export function kleed(w: number, h: number): Picture {
  const im = blank(w, h);
  fillRect(im, 0, 0, w, h, (x, y) => {
    const [a, b] = [x % 16, y % 16];
    const d = Math.abs(a - 8) + Math.abs(b - 8);
    if (d === 8) return '#8A2A41';
    if (d <= 1) return '#A33B55';
    return noise(x, y, 6) % 13 === 0 ? '#701B30' : (x + y) % 2 ? '#7A2036' : '#771F35';
  });
  return im;
}

// ── Stopwatch ─────────────────────────────────────────────────────────────────

/** De stopwatch, `r` pixels groot; het midden ligt op (r + 8, r + 18). */
export const KLOK = { x: 8, y: 18 };
export function stopklok(r: number): Picture {
  const [cx, cy] = [r + KLOK.x, r + KLOK.y];
  const im = blank(r * 2 + 17, r * 2 + 24);
  const metaal = (x: number, y: number, c = '#D3DAE4') => (noise(x, y, 2) % 19 === 0 ? shade(c, 0.95) : c);
  // De knop boven, en de kleine schuine rechts.
  const kw = Math.max(9, Math.round(r * 0.2));
  fillRect(im, cx - Math.round(kw * 0.6), 8, Math.round(kw * 1.2) + 1, 13, (x) => (x % 3 === 0 ? '#6D7893' : '#98A3B8'));
  fillRect(im, cx - kw, 0, kw * 2 + 1, 10, (x, y) => (y < 2 ? '#F4F5F7' : y > 7 ? '#8792A8' : x % 3 === 0 ? '#B4BECD' : '#DDE3EC'));
  const zij = gedraaid(11, 40, (u, v) => (Math.abs(u) <= 6 && v > 2 && v <= 8 ? (v > 6 ? '#F4F5F7' : '#DDE3EC') : Math.abs(u) <= 4 && v <= 2 && v > -8 ? '#98A3B8' : null));
  paste(im, zij, Math.round(cx + Math.sin(0.7) * (r + 2)) - 11, Math.round(cy - Math.cos(0.7) * (r + 2)) - 11);
  for (let y = -r; y <= r + 4; y += 1)
    for (let x = -r; x <= r; x += 1) {
      const d = Math.hypot(x, y);
      if (d > r + 0.3) {
        if (y > 0 && Math.hypot(x, y - 4) <= r + 0.3) fillRect(im, cx + x, cy + y, 1, 1, '#7F8AA0');
        continue;
      }
      const u = d / r;
      const licht = (-x - y * 1.4) / r;
      let c = u > 0.965 ? (licht > 0 ? '#FFFFFF' : '#AEB7C6') : u > 0.9 ? metaal(x, y, licht > 0.5 ? '#E6EBF2' : licht < -0.7 ? '#BCC5D3' : '#D3DAE4') : u > 0.865 ? '#1D2742' : u > 0.845 && licht > 0 ? '#E5DFCB' : '#FFFDF6';
      if (u <= 0.82 && u > 0.7) {
        // Streepjes: elke vijf seconden een dikke.
        const a = ((Math.atan2(y, x) / Math.PI) * 30 + 60) % 60;
        const q = Math.round(a);
        const af = Math.abs(a - q) * ((Math.PI * d) / 30);
        if (q % 5 === 0 ? af < 1.05 && u > 0.71 : af < 0.55 && u > 0.77) c = q % 5 === 0 ? '#1D2742' : '#5B6680';
      }
      fillRect(im, cx + x, cy + y, 1, 1, c);
    }
  // Het venster met de cijfers.
  const [vw, vt, vh] = [Math.round(r * 0.6), Math.round(r * 0.29), Math.round(r * 0.48)];
  fillRect(im, cx - vw, cy - vt, vw * 2 + 1, vh, (x, y) => {
    const e = Math.min(x - cx + vw, cx + vw - x, y - cy + vt, cy - vt + vh - 1 - y);
    if (!inHoek(x - cx + vw, y - cy + vt, vw * 2 + 1, vh, 2)) return '#FFFDF6';
    return e === 0 ? '#AEB7C6' : e === 1 ? '#5B6680' : e === 2 ? '#0A1122' : y % 3 === 0 ? '#182240' : '#1D2742';
  });
  return im;
}
/** De piste waarop je klokt: banen in perspectief en een tribune. */
export function piste(w: number, h: number): Picture {
  const im = blank(w, h);
  const top = Math.round(h * 0.2);
  fillRect(im, 0, 0, w, h, (x, y) => (noise(x, y, 5) % 9 === 0 ? '#E94F36' : '#F4583E'));
  const lijn = (a: number) => { for (let y = top; y < h; y += 1) { const f = 0.25 + ((y - top) / (h - top)) * 1.2; const x = Math.round(w / 2 + a * w * f); fillRect(im, x, y, y > h * 0.6 ? 2 : 1, 1, '#FF8A72'); } };
  [-1.05, -0.75, -0.45, -0.15, 0.15, 0.45, 0.75, 1.05].forEach(lijn);
  // De tribune met supporters, in tinten van de piste zodat de klok het beeld blijft.
  const kl = ['#C93F28', '#FFB199', '#FF8A72', '#B93620', '#FFD23F', '#D94A32'];
  fillRect(im, 0, 0, w, top - 3, '#D5452D');
  for (let r = 0; r * 6 < top - 6; r += 1) {
    fillRect(im, 0, top - 5 - r * 6, w, 2, '#BE3B25');
    for (let i = 0; i * 5 < w + 4; i += 1) if (noise(i, r, 3) % 5) { const x = i * 5 + (r % 2) * 2; const y = top - 9 - r * 6; const c = kl[noise(i, r, 9) % 6]; fillRect(im, x, y + 1, 3, 3, c); fillRect(im, x, y - 1, 2, 2, '#F2B79A'); }
  }
  fillRect(im, 0, top - 3, w, 3, (x, y) => (y === top - 3 ? '#FFFFFF' : Math.floor(x / 5) % 2 ? '#FFE3DB' : '#D5452D'));
  return im;
}

// ── Binairo ───────────────────────────────────────────────────────────────────

/** De plank waar de blokjes in liggen, met een put per vak. */
export function binaBord(n: number, cel: number, gat: number, m: number): Picture {
  const s = m * 2 + n * cel + (n - 1) * gat;
  const im = blok(s, s + 5, '#1C2B5C', 5, 4, (x, y) => (noise(x >> 2, y, 7) % 17 === 0 ? '#22346B' : '#1C2B5C'));
  for (let r = 0; r < n; r += 1)
    for (let k = 0; k < n; k += 1) {
      const [x, y] = [m + k * (cel + gat), m + r * (cel + gat)];
      fillRect(im, x, y, cel, cel, (a, b) => {
        if (!inHoek(a - x, b - y, cel, cel, 1)) return '#1C2B5C';
        return b - y < 2 ? '#060B1E' : b - y === cel - 1 || a - x === cel - 1 ? '#34478A' : a === x ? '#070D22' : '#0B1430';
      });
    }
  return im;
}
/** Een blokje met 0 of 1; `eigen` is wat je zelf legde, `fout` krijgt een rode rand. */
export function binaBlok(cel: number, waarde: 0 | 1, gegeven: boolean, fout: boolean): Picture {
  const c = waarde === 1 ? '#FFD23F' : '#F1F5FF';
  if (gegeven) return blok(cel, cel, c, 3, 1, (x, y) => (y < 3 && x > 1 && x < cel - 2 ? mix(c, '#FFFFFF', 0.45) : c), fout ? '#FF5A4F' : undefined);
  const im = blank(cel, cel);
  const r = fout ? '#FF5A4F' : c;
  fillRect(im, 0, 0, cel, cel, (x, y) => {
    const e = Math.min(x, y, cel - 1 - x, cel - 1 - y);
    if (e < 2) return !inHoek(x, y, cel, cel, 1) ? '#0B1430' : y >= cel - 2 ? shade(r, 0.72) : r;
    return e === 2 ? '#1A2A5A' : '#26397A';
  });
  return im;
}
/** Een gele muur vol nullen en enen, een tint donkerder. */
export function bitjes(w: number, h: number): Picture {
  const im = blank(w, h, '#F7C531');
  for (let r = 0; r * 13 < h; r += 1) for (let k = 0; k * 11 < w; k += 1) {
    const q = noise(k, r, 4);
    if (q % 3 === 0) continue;
    const c = q % 5 === 0 ? '#EDB51C' : '#F2BD27';
    letters(q % 2 ? '1' : '0', (x, y) => fillRect(im, k * 11 + 2 + x, r * 13 + 2 + y, 1, 1, c));
  }
  return im;
}

// ── Blijde ────────────────────────────────────────────────────────────────────

/** Valavond boven de heuvels, met een burcht in de verte. */
export function avond(w: number, h: number): Picture {
  const im = banden(w, h, ['#EE9550', '#F4A65E', '#F7B975', '#FACB8E', '#FCDDA9', '#FDEBC6']);
  const y = (f: number) => Math.round(h * f);
  zon(im, Math.round(w * 0.27), y(0.42), 11, '#FFF6DC', '#FDE3B0');
  wolk(im, Math.round(w * 0.6), y(0.26), 24, '#FBD6A4', '#F3BE86');
  wolk(im, Math.round(w * 0.08), y(0.2), 16, '#F9CB94', '#F0B377');
  wolk(im, Math.round(w * 0.78), y(0.4), 14, '#FEE9C6', '#F8D3A0');
  heuvel(im, (x) => h * 0.6 - Math.sin((x / w) * 5.2 + 0.4) * h * 0.035, '#E2AE82', '#EDC19A', '#DBA57A');
  // De burcht op de verste heuvel.
  const bx = Math.round(w * 0.62);
  const b = y(0.6);
  const st = '#C98F6C';
  for (const [x, bw, bh] of [[0, 7, 22], [9, 13, 13], [24, 7, 18]] as [number, number, number][]) {
    fillRect(im, bx + x, b - bh, bw, bh + 8, (a, c) => (a === bx + x + bw - 1 ? '#B67C5B' : noise(a >> 1, c >> 1, 3) % 9 === 0 ? '#C08562' : st));
    for (let i = 0; i < bw; i += 2) fillRect(im, bx + x + i, b - bh - 2, 1, 2, st);
    fillRect(im, bx + x + Math.floor(bw / 2), b - bh + 4, 1, 3, '#8E5A42');
  }
  heuvel(im, (x) => h * 0.665 - Math.sin((x / w) * 6.4 + 2.4) * h * 0.03, '#C98F72', '#D9A488', '#C1866A');
  // Een rij dennen op de voorste heuvel.
  for (let i = 0; i < 9; i += 1) {
    const x = Math.round((noise(i, 2, 5) % 1000) / 1000 * w);
    const v = Math.round(h * 0.665 - Math.sin((x / w) * 6.4 + 2.4) * h * 0.03) + 3;
    for (let k = 0; k < 8; k += 1) fillRect(im, x - (k >> 1), v - 9 + k, (k >> 1) * 2 + 1, 1, k % 3 === 2 ? '#8E5F4C' : '#A3705A');
    fillRect(im, x, v - 1, 1, 2, '#7E5240');
  }
  return im;
}
/** Het grasveld onderaan; `g` is de rij van de grond. */
export function veld(w: number, h: number, g: number): Picture {
  const im = blank(w, h);
  fillRect(im, 0, g, w, h - g, (x, y) => {
    const d = y - g;
    if (d < 2) return noise(x, 1, 2) % 3 ? '#8FC06C' : '#A2D07E';
    if (d < 7) return noise(x, y, 4) % 8 === 0 ? '#6A9A50' : '#7BAA5E';
    return noise(x >> 1, y, 4) % 9 === 0 ? '#527D3E' : '#5E8A48';
  });
  for (let i = 0; i * 7 < w; i += 1) { const x = i * 7 + (noise(i, 4, 4) % 5); fillRect(im, x, g - 1 - (noise(i, 3, 3) % 2), 1, 2, '#7BAA5E'); if (noise(i, 8, 1) % 6 === 0) fillRect(im, x + 2, g + 4, 2, 2, i % 2 ? '#FFD23F' : '#F4F5F7'); }
  return im;
}
/** De toren: `w` pixels breed, met een gele strook van `roos` breed in het midden. */
export function toren(w: number, roos: number, hoog = 37): Picture {
  const im = blank(w + 4 + 14, hoog + 28);
  const y0 = 28;
  const m = 2 + Math.floor(w / 2);
  const st = '#E3D3AE';
  fillRect(im, 2, y0, w, hoog, (x, y) => {
    const r = y - y0;
    const roosje = x >= 2 + Math.floor((w - roos) / 2) && x < 2 + Math.floor((w - roos) / 2) + roos;
    const voeg = r % 4 === 3 || (x + (Math.floor(r / 4) % 2) * 3) % 6 === 0;
    if (roosje) return voeg ? '#E0A400' : '#FFC91F';
    const c = x >= w - 1 ? '#C2AE84' : st;
    return voeg ? shade(c, 0.87) : x === 2 ? '#F4E9CC' : c;
  });
  fillRect(im, 0, y0 - 4, w + 4, 5, (x, y) => (y === y0 - 4 ? '#F8EFD8' : y === y0 ? '#BBA67B' : x > w ? '#CDB98F' : '#EDE0C0'));
  for (const q of [0, 1, 2]) { const s = Math.max(3, Math.round((w + 4) * 0.22)); const x = Math.round((q * (w + 4 - s)) / 2); fillRect(im, x, y0 - 8, s, 4, (a, y) => (y === y0 - 8 ? '#F8EFD8' : a === x + s - 1 ? '#C2AE84' : '#EDE0C0')); }
  fillRect(im, m, 4, 2, y0 - 8, '#5A3E30');
  ['11111100', '11111111', '11111111', '01111111', '00000110'].forEach((r, y) => [...r].forEach((b, x) => { if (b === '1') fillRect(im, m + 2 + x, 4 + y, 1, 1, y === 0 ? '#F0705F' : y > 2 ? '#9C2A21' : '#C8372D'); }));
  return im;
}
/** Het onderstel van de blijde, 40 breed; de spil ligt op (20, 3). */
export function onderstel(): Picture {
  const im = blank(42, 28);
  const H = '#8A5528';
  for (let i = 0; i < 19; i += 1) {
    const y = 4 + i;
    const o = Math.round(i * 0.58);
    fillRect(im, 19 - o, y, 3, 1, (x) => (x === 19 - o ? '#A8713C' : i % 5 === 0 ? '#6E421D' : H));
    fillRect(im, 20 + o, y, 3, 1, (x) => (x === 22 + o ? '#6E421D' : i % 5 === 0 ? '#6E421D' : H));
  }
  fillRect(im, 13, 14, 16, 2, '#A8713C');
  fillRect(im, 2, 20, 38, 4, (x, y) => (y === 20 ? '#B98048' : x % 7 === 0 ? '#5C3617' : H));
  for (const x of [7, 33]) for (let j = -4; j <= 4; j += 1) for (let i = -4; i <= 4; i += 1) { const d = Math.hypot(i, j); if (d <= 4.4) fillRect(im, x + i, 23 + j, 1, 1, d < 1.2 ? '#FFD23F' : d > 3.2 ? '#3E2612' : i === 0 || j === 0 ? '#A8713C' : '#6E421D'); }
  fillRect(im, 18, 1, 5, 5, (x, y) => (x === 20 && y === 3 ? '#8792A8' : '#2B2A33'));
  return im;
}
/** De arm rond zijn spil, met tegengewicht links en een lepel rechts; `steen` ligt erin. */
export const blijdeArm = (graden: number, steen: boolean): Picture =>
  gedraaid(27, graden, (u, v) => {
    // u langs de arm, v naar boven.
    if (u >= -16 && u <= -7 && v >= -7 && v <= 4) return u < -14 || v > 2 ? '#7E879A' : (Math.round(u) + Math.round(v)) % 5 === 0 ? '#474E5E' : '#5B6272';
    if (steen && Math.hypot(u - 19, v - 3.4) <= 3.3) return v > 4.6 ? '#A3ABBB' : '#6D7686';
    if (u > 15 && u <= 23 && Math.abs(v) <= 1.5) return u > 21.5 || u < 16.5 ? '#6E421D' : '#54361B';
    if (u > 21 && u <= 23 && v > 0 && v < 4) return '#6E421D';
    if (u >= -8 && u <= 17 && Math.abs(v) <= 1.6) return v > 0.5 ? '#C98E54' : Math.round(u) % 6 === 0 ? '#7A4A22' : '#A8713C';
    return null;
  });
export const kei = (): Picture => gedraaid(4, 0, (u, v) => (Math.hypot(u, v) <= 4.2 ? (Math.hypot(u, v) > 3.3 ? '#3C4452' : v > 1 && u < 1 ? '#A3ABBB' : '#6D7686') : null));
export const pijlpunt = (graden: number): Picture => gedraaid(6, graden, (u, v) => (u >= -3 && u <= 4 && Math.abs(v) <= (4 - u) * 0.72 ? (v > 1 ? '#F0705F' : '#C8372D') : null), '#7E1E17');
export function inslag(raak: boolean): Picture {
  return gedraaid(5, 0, (u, v) => { const d = Math.hypot(u, v); return d <= 5.2 ? (d > 3.4 ? '#FFFFFF' : raak ? (v > 1 ? '#3FBF80' : '#1C8A57') : v > 1 ? '#F0705F' : '#C8372D') : null; });
}

// ── Robotdokter ───────────────────────────────────────────────────────────────

/** Een verplaatsing en draaiing, zoals `transform` op een groep: [a, b, c, d, e, f]. */
export type Matrix = [number, number, number, number, number, number];
export const NIETS: Matrix = [1, 0, 0, 1, 0, 0];
export function keer(m: Matrix, transform: string): Matrix {
  let uit = m;
  for (const [, naam, getallen] of transform.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const [x = 0, y = 0] = getallen.split(/[\s,]+/).filter(Boolean).map(Number);
    const h = (x * Math.PI) / 180;
    const n: Matrix = naam === 'rotate' ? [Math.cos(h), Math.sin(h), -Math.sin(h), Math.cos(h), 0, 0] : [1, 0, 0, 1, x, y];
    uit = [uit[0] * n[0] + uit[2] * n[1], uit[1] * n[0] + uit[3] * n[1], uit[0] * n[2] + uit[2] * n[3], uit[1] * n[2] + uit[3] * n[3], uit[0] * n[4] + uit[2] * n[5] + uit[4], uit[1] * n[4] + uit[3] * n[5] + uit[5]];
  }
  return uit;
}

/** Een pad als punten: M, L, H, V, Q, A en Z, ook met kleine letter. */
export function padPunten(d: string): { pts: V[]; dicht: boolean }[] {
  const uit: { pts: V[]; dicht: boolean }[] = [];
  let [x, y] = [0, 0];
  let nu: V[] = [];
  const naar = (a: number, b: number) => { [x, y] = [a, b]; nu.push([a, b]); };
  for (const [, soort, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const n = (rest.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
    const klein = soort !== soort.toUpperCase();
    const S = soort.toUpperCase();
    if (S === 'Z') { if (nu.length) { uit.push({ pts: nu, dicht: true }); [x, y] = nu[0]; nu = []; } continue; }
    const stap = S === 'H' || S === 'V' ? 1 : S === 'Q' ? 4 : S === 'A' ? 7 : 2;
    for (let i = 0; i + stap <= n.length; i += stap) {
      const [ox, oy] = klein ? [x, y] : [0, 0];
      if (S === 'M' && i === 0) { if (nu.length > 1) uit.push({ pts: nu, dicht: false }); nu = []; naar(ox + n[0], oy + n[1]); continue; }
      if (!nu.length) nu.push([x, y]);
      if (S === 'H') naar(ox + n[i], y);
      else if (S === 'V') naar(x, oy + n[i]);
      else if (S === 'Q') {
        const [sx, sy, qx, qy, ex, ey] = [x, y, ox + n[i], oy + n[i + 1], ox + n[i + 2], oy + n[i + 3]];
        for (let k = 1; k <= 8; k += 1) { const f = k / 8; naar((1 - f) ** 2 * sx + 2 * f * (1 - f) * qx + f * f * ex, (1 - f) ** 2 * sy + 2 * f * (1 - f) * qy + f * f * ey); }
      } else if (S === 'A') {
        // Enkel cirkelbogen; meer staat er niet in deze tekeningen.
        const [r0, groot, vee, ex, ey] = [n[i], n[i + 3], n[i + 4], ox + n[i + 5], oy + n[i + 6]];
        const [sx, sy] = [x, y];
        const af = Math.hypot(ex - sx, ey - sy);
        const r = Math.max(r0, af / 2);
        const h = Math.sqrt(Math.max(0, r * r - (af * af) / 4)) * (groot === vee ? -1 : 1);
        const [cx, cy] = [(sx + ex) / 2 - (h * (ey - sy)) / (af || 1), (sy + ey) / 2 + (h * (ex - sx)) / (af || 1)];
        const a0 = Math.atan2(sy - cy, sx - cx);
        let a1 = Math.atan2(ey - cy, ex - cx);
        if (vee && a1 <= a0) a1 += Math.PI * 2;
        if (!vee && a1 >= a0) a1 -= Math.PI * 2;
        for (let k = 1; k <= 14; k += 1) naar(cx + r * Math.cos(a0 + ((a1 - a0) * k) / 14), cy + r * Math.sin(a0 + ((a1 - a0) * k) / 14));
      } else naar(ox + n[i], oy + n[i + 1]);
    }
  }
  if (nu.length > 1) uit.push({ pts: nu, dicht: false });
  return uit;
}

const VELD = 1024;
export type Vakjes = Set<number>;
export function gevuld(vormen: V[][], m: Matrix, u: number): Vakjes {
  const uit: Vakjes = new Set();
  for (const v of vormen) vul((x, y) => uit.add(y * VELD + x), v.map(([x, y]) => [(m[0] * x + m[2] * y + m[4]) / u, (m[1] * x + m[3] * y + m[5]) / u]), VELD, VELD);
  return uit;
}
/** Een lijn op het raster: een vakje dun, of als balk met ronde of rechte einden. */
export function gelijnd(lijn: V[], m: Matrix, u: number, dik: number, rond: boolean, streep: number[] | null): Vakjes {
  const uit: Vakjes = new Set();
  const pts = lijn.map(([x, y]): V => [(m[0] * x + m[2] * y + m[4]) / u, (m[1] * x + m[3] * y + m[5]) / u]);
  const w = dik / u;
  const zet = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < VELD && y < VELD) uit.add(y * VELD + x); };
  let weg = 0;
  const [aan, los] = streep ? [Math.max(1, streep[0] / u + (rond ? w * 0.5 : 0)), Math.max(1, (streep[1] ?? streep[0]) / u)] : [1, 0];
  for (let i = 1; i < pts.length; i += 1) {
    const [[ax, ay], [bx, by]] = [pts[i - 1], pts[i]];
    const l = Math.hypot(bx - ax, by - ay);
    if (w <= 1.5 || streep) {
      const s = Math.max(1, Math.ceil(l * 1.5));
      const k = Math.max(1, Math.round(w));
      const o = (k - 1) / 2;
      for (let j = 0; j <= s; j += 1) {
        if (los && (weg + (l * j) / s) % (aan + los) >= aan) continue;
        const [x, y] = [Math.floor(ax + ((bx - ax) * j) / s - o), Math.floor(ay + ((by - ay) * j) / s - o)];
        for (let q = 0; q < k; q += 1) for (let p = 0; p < k; p += 1) zet(x + p, y + q);
      }
      weg += l;
      continue;
    }
    if (l < 0.01) continue;
    const e = rond ? w * 0.36 : i > 1 || i < pts.length - 1 ? w * 0.3 : 0;
    const [tx, ty] = [(bx - ax) / l, (by - ay) / l];
    const [nx, ny] = [(-ty * w) / 2, (tx * w) / 2];
    const [px, py, qx, qy] = [ax - tx * e, ay - ty * e, bx + tx * e, by + ty * e];
    vul(zet, [[px + nx, py + ny], [qx + nx, qy + ny], [qx - nx, qy - ny], [px - nx, py - ny]], VELD, VELD);
  }
  return uit;
}
/** Vakjes als pad van rijen, samen met de lichte bovenrand en de donkere onderrand. */
export function rijen(v: Vakjes, u: number, rand: boolean): { d: string; licht: string; donker: string } {
  const pad = (ok: (k: number) => boolean) => {
    const op = [...v].filter(ok).sort((a, b) => a - b);
    let d = '';
    for (let i = 0; i < op.length;) {
      let j = i + 1;
      while (j < op.length && op[j] === op[j - 1] + 1 && op[j] % VELD) j += 1;
      const y = Math.floor(op[i] / VELD);
      const b = (j - i) * u;
      d += `M${(op[i] - y * VELD) * u},${y * u}h${b}v${u}h${-b}z`;
      i = j;
    }
    return d;
  };
  const hoog = rand && v.size >= 14;
  return { d: pad(() => true), licht: hoog ? pad((k) => !v.has(k - VELD) && v.has(k + VELD)) : '', donker: hoog ? pad((k) => !v.has(k + VELD) && v.has(k - VELD) && v.has(k - 2 * VELD)) : '' };
}
export const ovaal = (cx: number, cy: number, rx: number, ry: number): V[] => Array.from({ length: 24 }, (_, i) => { const a = ((i + 0.5) * Math.PI) / 12; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
export function rechthoek(x: number, y: number, w: number, h: number, r: number): V[] {
  const k = Math.min(r, w / 2, h / 2);
  if (k < 1) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const uit: V[] = [];
  for (const [cx, cy, a] of [[x + w - k, y + k, -90], [x + w - k, y + h - k, 0], [x + k, y + h - k, 90], [x + k, y + k, 180]]) for (const q of [0, 30, 60, 90]) { const h2 = ((a + q) * Math.PI) / 180; uit.push([cx + k * Math.cos(h2), cy + k * Math.sin(h2)]); }
  return uit;
}

/** Het lab van Robotdokter: panelen in de kleur van de proef, lampen, een buis en een rek vol onderdelen. */
export const lab = (kleur: string) => (w: number, h: number): Picture => {
  const [a, licht, donker, vaag] = [kleur, mix(kleur, '#FFFFFF', 0.45), shade(kleur, 0.9), shade(kleur, 0.955)];
  const im = blank(w, h);
  fillRect(im, 0, 0, w, h, (x, y) => {
    const [p, q] = [x % 24, y % 24];
    if (p === 0 || q === 0) return vaag;
    if (p === 1 || q === 1) return licht;
    if ((p === 3 || p === 21) && (q === 3 || q === 21)) return donker;
    return noise(x >> 1, y >> 1, 5) % 41 === 0 ? mix(a, vaag, 0.5) : a;
  });
  // Een buis over de muur, met klemmen.
  fillRect(im, 0, 23, w, 4, (x, y) => (x % 24 > 20 ? shade(kleur, 0.74) : y === 23 ? licht : y === 26 ? shade(kleur, 0.76) : donker));
  // Een werklamp aan de buis, tussen het etiket links en de knop rechts.
  for (const x of [Math.round(w * 0.61)]) {
    fillRect(im, x, 27, 1, 4, '#46506A');
    for (let i = 0; i < 4; i += 1) fillRect(im, x - 2 - i, 31 + i, 5 + i * 2, 1, i === 0 ? '#6B7896' : '#46506A');
    fillRect(im, x - 4, 35, 9, 1, '#FFE68A');
  }
  return im;
};
/** De vloer onder een proef, in vakjes van `u`: planken, stalen platen of tegels. */
export function vloerNaden(soort: 'hout' | 'staal', x: number, y: number, w: number, h: number, u: number): { donker: string; licht: string } {
  let [donker, licht] = ['', ''];
  const vak = (a: number, b: number, c: number, d: number) => `M${a},${b}h${c}v${d}h${-c}z`;
  for (let r = 0, yy = y + u * 2; yy < y + h; r += 1, yy += u * 3) {
    donker += vak(x, yy + u * 2, w, u);
    const stap = soort === 'hout' ? 46 : 40;
    for (let xx = x + (r % 2) * (stap / 2) + 8; xx < x + w; xx += stap) {
      donker += vak(xx, yy, u, u * 2);
      licht += vak(xx + u, yy, soort === 'hout' ? u * (3 + (noise(r, xx, 2) % 5)) : u, u);
    }
  }
  return { donker, licht };
}
