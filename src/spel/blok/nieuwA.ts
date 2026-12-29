import type { AppStudyLook } from '../../api/contract';
import { STUDY_LOOK_DEFAULT } from '../../api/contract';
import { TOPS_MEER } from '../../avatar/stukken/top';
import { ONDER } from '../../avatar/stukken/onder';
import { buildFigure } from '../../avatar/voxel';
import { banden, blank, boompje, breedte, crop, ding, fillRect, front, gedraaid, heuvel, iso, letters, metsel, noise, paste, shade, sterren, stof, tekstBeeld, wolk, zon, type Grid, type Picture } from './blok';
import type { Gast } from '../wipper';

/** Achter de titel (deze rijen van 4 punten) komen geen sterren, anders lezen ze als komma's. */
const TITEL: [number, number] = [17, 33];

// ── Douanecontrole ────────────────────────────────────────────────────────────

/** Een zeecontainer: golfplaat, deuren met stangen en drie vraagtekens. `open` toont niks, enkel zonder tekst. */
export const container = (kleur = '#E8752E', tekst = '? ? ?') =>
  ding(86, 24, 30, (v) => {
    const [k, d, l] = [kleur, shade(kleur, 0.8), shade(kleur, 1.12)];
    v.box(0, 0, 0, 86, 24, 2, '#46506A');
    v.box(0, 0, 2, 86, 24, 28, (x, y) => (x === 85 ? (y % 3 === 0 ? d : k) : x % 3 === 0 ? d : k));
    v.box(0, 0, 28, 86, 24, 30, (x, y) => (x % 6 === 0 ? d : y === 0 || y === 23 ? l : k));
    for (const x of [0, 83]) for (const y of [0, 21]) v.box(x, y, 0, x + 3, y + 3, 30, '#39455C');
    for (const z of [0, 27]) for (const x of [0, 83]) for (const y of [0, 21]) v.box(x, y, z, x + 3, y + 3, z + 3, '#AEB7C6');
    if (tekst) {
      const b = breedte(tekst);
      v.box(43 - Math.ceil(b / 2) - 4, 23, 8, 43 + Math.ceil(b / 2) + 4, 24, 22, '#FFF6DF');
      letters(tekst, (x, y) => v.p(43 - Math.floor(b / 2) + x, 23, 18 - y, '#A63E17'));
    }
    // De deuren rechts, met een geel slot.
    v.box(85, 11, 2, 86, 13, 28, d);
    for (const y of [5, 18]) v.box(85, y, 3, 86, y + 1, 27, '#D9DDE6');
    v.box(85, 10, 10, 86, 14, 15, '#FFD23F');
    v.box(85, 11, 15, 86, 13, 17, '#D9DDE6');
    v.p(85, 12, 12, '#5B3D00');
  });

/** De haven bij valavond: een schip vol containers, kranen en een lage zon. */
export function haven(w: number, h: number): Picture {
  const im = banden(w, h, ['#3E6E9C', '#5E93B4', '#93B7BE', '#E9C49A', '#F2AC74']);
  const zee = Math.round(h * 0.5);
  zon(im, Math.round(w * 0.74), zee - 8, 9, '#FFE08A', '#FFD0A0');
  wolk(im, 8, Math.round(h * 0.17), 22, '#C9DCE2');
  wolk(im, Math.round(w * 0.6), Math.round(h * 0.25), 18, '#F6DFC4');
  const kraan = (x: number, b: number, c: string) => {
    const t = zee - b;
    for (const q of [0, 12]) fillRect(im, x + q, t, 2, b, c);
    fillRect(im, x, t + 14, 14, 2, c);
    fillRect(im, x - 24, t, 44, 3, c);
    fillRect(im, x + 5, t - 11, 3, 12, c);
    for (let i = 0; i < 24; i += 1) fillRect(im, x + 5 - i, t - 10 + Math.round(i * 0.42), 1, 1, c);
    fillRect(im, x - 17, t + 3, 1, 12, c);
    fillRect(im, x - 20, t + 15, 7, 4, '#C8372D');
  };
  kraan(26, 58, '#2B4A6E');
  kraan(w - 16, 48, '#37597D');
  fillRect(im, 0, zee, w, h - zee, (x, y) => (noise(x >> 2, y, 3) % 13 === 0 ? '#5C93B0' : y - zee < 2 ? '#8DB4BE' : '#2F6A8C'));
  // Het schip.
  const [sx, sb] = [Math.round(w * 0.3), Math.round(w * 0.56)];
  const kl = ['#C8372D', '#2F9E6B', '#EDBD22', '#4F7FD0', '#C9653C', '#F4F5F7'];
  for (let r = 0; r < 3; r += 1) for (let i = 0; i * 7 < sb - 16; i += 1) if (noise(i, r, 5) % 5 > r - 1) fillRect(im, sx + 4 + i * 7, zee - 12 - r * 4, 6, 4, (x, y) => (y === zee - 12 - r * 4 ? shade(kl[noise(i, r, 2) % 6], 1.12) : x % 2 ? kl[noise(i, r, 2) % 6] : shade(kl[noise(i, r, 2) % 6], 0.9)));
  fillRect(im, sx + sb - 11, zee - 22, 9, 15, (x, y) => (y % 4 === 1 && x % 3 ? '#2B3B62' : '#F4F5F7'));
  for (let y = 0; y < 9; y += 1) fillRect(im, sx + y, zee - 8 + y, sb - Math.round(y * 1.4), 1, y > 5 ? '#8F2C24' : '#1D2742');
  for (let i = 0; i < 7; i += 1) fillRect(im, Math.round(w * 0.7) + (i % 2) * 5, zee + 4 + i * 5, 14 - i, 1, '#F2C48E');
  return im;
}

// ── Duim omhoog ───────────────────────────────────────────────────────────────

const LIFTER: AppStudyLook = { ...STUDY_LOOK_DEFAULT, hair: 'krullen', hairColor: 'bruin', top: 'hoodie_geel', bottom: 'jeans', shoes: 'rood', extras: ['rugzak'] };
/** De lifter: klein, met zijn rugzak, van op de kaart gezien. */
export const lifter = () => crop(iso(buildFigure(LIFTER)));

/** Een weg door de heuvels, met rijen bomen en een dorpje. */
export function wegje(w: number, h: number): Picture {
  const im = banden(w, h, ['#9BD0EE', '#B4DCF2', '#CFE9F5', '#E4F2F0']);
  wolk(im, 6, Math.round(h * 0.16), 20);
  wolk(im, w - 30, Math.round(h * 0.21), 24);
  const top = Math.round(h * 0.22);
  heuvel(im, (x) => top + 6 + Math.sin(x / 17) * 5, '#A6CC8A');
  heuvel(im, (x) => top + 14 + Math.sin(x / 13 + 2) * 4, '#8CBD6B');
  for (let i = 0; i < 9; i += 1) boompje(im, 4 + ((i * 37) % (w - 8)), top + 24 + (i % 3) * 5, 8 + (i % 3) * 2, i % 2 ? '#4E8F4A' : '#5EA056');
  heuvel(im, (x) => top + 30 + Math.sin(x / 21 + 1) * 3, '#7DB35A', '#8CC268', '#6FA44E');
  const y0 = top + 30;
  for (let y = y0; y < h; y += 1) {
    const f = (y - y0) / (h - y0);
    const b = Math.round(3 + f * w * 0.5);
    const x = Math.round(w / 2 - b / 2);
    fillRect(im, x - 2, y, b + 4, 1, '#E9E2C8');
    fillRect(im, x, y, b, 1, (i, j) => (noise(i, j, 8) % 9 === 0 ? '#59627A' : '#525B72'));
    if (Math.floor(Math.sqrt(f) * 16) % 2 === 0) fillRect(im, Math.round(w / 2 - f * 3), y, Math.max(1, Math.round(f * 6)), 1, '#FFFFFF');
  }
  return im;
}
/** Een groen bordje met een pijl naar waar je heen moet. */
export const pijl = (graden: number) =>
  gedraaid(12, graden, (u, v) => {
    if (Math.max(Math.abs(u), Math.abs(v)) > 12 || Math.hypot(u, v) > 10.5) return null;
    return (Math.abs(u) < 1.6 && v > -6 && v < 4) || (v > 0 && v < 7 && Math.abs(u) < 7 - v && Math.abs(u) > 3.6 - v) ? '#FFFFFF' : '#0F7A4A';
  }, '#FFFFFF');
/** Een vlag op een paal, voor het doel op de kaart. */
export const doelvlag = () => {
  const im = blank(13, 19);
  fillRect(im, 1, 1, 2, 17, '#7A5236');
  fillRect(im, 3, 1, 9, 7, (x, y) => ((x + (y >> 1)) % 4 < 2 ? '#2F9E6B' : '#268A5B'));
  fillRect(im, 0, 17, 5, 2, '#1D2742');
  return im;
};

// ── De buitenwipper ───────────────────────────────────────────────────────────

const TRUI = [['#D9433A', '#C6382F'], ['#3F78D8', '#376BC6'], ['#35A867', '#2D985B'], ['#F4C534', '#E8B726']];
const BROEK = [['#A82F2B', '#992925'], ['#274F9E', '#22468E'], ['#22774A', '#1D6A41'], ['#D59B1C', '#C78F17']];
TRUI.forEach(([a, b], i) => { TOPS_MEER[`zaak_${i}`] = { mouw: 'lang', c: stof(a, b), los: true }; });
BROEK.forEach(([a, b], i) => { ONDER[`zaak_${i}`] = { c: stof(a, b) }; });
const HAARKLEUR = ['donkerbruin', 'bruin', 'ros', 'zwart'];

function gastRooster(g: Gast): Grid {
  const v = buildFigure({ ...STUDY_LOOK_DEFAULT, hair: ['kort', 'scheiding', 'kuif', 'krullen'][g.haar], hairColor: HAARKLEUR[g.haar], beard: g.baard ? 'vol' : null, glasses: g.bril ? 'dik' : null, head: g.hoed === 1 ? 'pet' : g.hoed === 2 ? 'muts' : null, top: `zaak_${g.trui}`, bottom: `zaak_${g.broek}`, shoes: 'wit', extras: g.pint ? ['koffie'] : [] });
  return v;
}
/** Een pint en een tas komen er plat bij, groot genoeg om nooit te missen. */
function metSpullen(im: Picture, g: Gast, vloer: number): Picture {
  const uit = blank(im.w + 18, im.h);
  paste(uit, im, 9, 0);
  if (g.pint) {
    const [x, y] = [1, vloer - 36];
    fillRect(uit, x, y, 9, 12, '#F2A91F');
    fillRect(uit, x, y, 2, 12, '#FFD36B');
    fillRect(uit, x - 1, y - 3, 11, 4, '#FFFFFF');
    fillRect(uit, x + 2, y - 5, 5, 2, '#FFFFFF');
    fillRect(uit, x + 9, y + 2, 2, 1, '#FFFFFF');
    fillRect(uit, x + 10, y + 2, 1, 7, '#FFFFFF');
    fillRect(uit, x + 9, y + 8, 2, 1, '#FFFFFF');
    fillRect(uit, x, y + 11, 9, 1, '#FFFFFF');
  }
  if (g.tas) {
    const [x, y] = [uit.w - 15, vloer - 25];
    fillRect(uit, x + 3, y - 5, 7, 1, '#5B2C8A');
    fillRect(uit, x + 3, y - 5, 1, 6, '#5B2C8A');
    fillRect(uit, x + 9, y - 5, 1, 6, '#5B2C8A');
    fillRect(uit, x, y, 13, 13, (i, j) => (j < y + 3 ? '#7F42B6' : noise(i, j, 2) % 6 === 0 ? '#9552CF' : '#A25FDC'));
    fillRect(uit, x + 5, y + 2, 3, 3, '#FFD23F');
  }
  return uit;
}
export const gastSleutel = (g: Gast) => `gast${g.hoed}${+g.bril}${g.trui}${g.broek}${g.haar}${+g.baard}${+g.pint}${+g.tas}`;
export function gastBeeld(g: Gast): Picture {
  const im = crop(front(gastRooster({ ...g, pint: false })));
  return metSpullen(im, g, im.h);
}
export const portier = () =>
  crop(iso(buildFigure({ ...STUDY_LOOK_DEFAULT, height: 3, build: 3, muscles: 2, skin: 5, hair: 'kaal', beard: 'sik', hairColor: 'zwart', glasses: 'zon', top: 'pak', bottom: 'zwart', shoes: 'zwart', mouth: 0, extras: ['oor_oortjes'] })));

/** De club: een bakstenen gevel met een neonbord en een deur vol licht. */
export const club = () =>
  ding(92, 34, 78, (v) => {
    v.box(0, 0, 0, 92, 34, 2, stof('#4C4378', '#443B6E'));
    v.box(0, 0, 2, 92, 10, 72, metsel('#6A4C9A', '#513A7C'));
    v.box(0, 0, 72, 92, 11, 75, '#3B2A66');
    // De deur met trap, en het bord erboven.
    v.box(12, 9, 2, 38, 11, 46, '#1D1540');
    v.box(15, 10, 2, 35, 11, 43, (x, _y, z) => (z > 34 ? '#FFC4E6' : (x + z) % 5 === 0 ? '#FF8FCB' : '#F266B4'));
    v.box(11, 11, 2, 39, 20, 3, '#D8479B');
    const b = breedte('DE KELDER');
    v.box(6, 10, 50, b + 14, 13, 63, '#1D1540');
    v.box(6, 12, 50, b + 14, 13, 51, '#FF7CC4');
    v.box(6, 12, 62, b + 14, 13, 63, '#FF7CC4');
    letters('DE KELDER', (x, y) => v.p(10 + x, 12, 60 - y, '#FFE9F5'));
    for (const x of [70]) {
      v.box(x, 9, 20, x + 14, 11, 42, '#1D1540');
      v.box(x + 2, 10, 22, x + 12, 11, 40, (i, _y, z) => ((i + z) % 7 < 2 ? '#7FD6FF' : '#4F9BE8'));
    }
  });
/** De straat 's nachts, met de skyline van de stad achter de muur. */
export function nachtstraat(w: number, h: number): Picture {
  const im = banden(w, h, ['#1C1740', '#251C52', '#32246A', '#43307F']);
  sterren(im, 50, Math.round(h * 0.5), '#FFFFFF', TITEL);
  const g = Math.round(h * 0.62);
  for (let x = 0, i = 0; x < w; i += 1) {
    const b = 8 + (noise(i, 1, 1) % 9);
    const t = g - 14 - (noise(i, 2, 1) % 26);
    fillRect(im, x, t, b, h - t, (q, y) => (y < g - 3 && (q - x) % 3 === 1 && (y - t) % 4 === 2 && noise(q, y, 6) % 3 === 0 ? '#FFD772' : '#2A1F57'));
    x += b;
  }
  return im;
}

// ── Ver weg ───────────────────────────────────────────────────────────────────

/** Een sterrenhemel met onderaan wolken, zoals uit het raampje van een vliegtuig. */
export const nachtlucht = (kleuren: string[], wolken: string) => (w: number, h: number): Picture => {
  const im = banden(w, h, kleuren);
  sterren(im, 70, Math.round(h * 0.8), '#FFFFFF', TITEL);
  for (let i = 0; i < 9; i += 1) wolk(im, ((i * 29) % (w + 20)) - 14, h - 4 - (i % 3) * 5, 20 + (i % 3) * 8, i % 3 ? wolken : shade(wolken, 1.1));
  return im;
};
/** Een lijnvliegtuig van bovenaf, met de neus naar `graden`. */
export const vliegmachine = (graden: number) =>
  gedraaid(11, graden, (u, v) => {
    const a = Math.abs(u);
    if (a < 1.7 && v > -9 && v < 9 - a) return v > 5.5 && v < 7 ? '#2B3B62' : a < 0.6 ? '#FFFFFF' : '#E6EBF4';
    if (a < 10 && v < 3.4 - a * 0.55 && v > -0.6 - a * 0.42) return a > 8.4 ? '#FFD23F' : '#C9D3E4';
    if (a < 4 && v < -5.6 - a * 0.4 && v > -8.4 - a * 0.2) return '#FFD23F';
    return null;
  }, '#14264A');

// ── Puzzelstuk ────────────────────────────────────────────────────────────────

const hout = (a: string, zaad: number) => (x: number, y: number) => (noise(x >> 3, y, zaad) % 5 === 0 ? shade(a, 0.9) : noise(x >> 2, y, zaad + 3) % 7 === 0 ? shade(a, 1.07) : a);
/** Een houten lijst; het midden blijft open. */
export function lijst(w: number, h: number): Picture {
  const im = blank(w, h);
  const b = 4;
  const [p, q] = [hout('#B97B43', 2), hout('#C58850', 5)];
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const d = Math.min(x, y, w - 1 - x, h - 1 - y);
      if (d >= b + 1) continue;
      if (d === b) {
        if (y === b || x === b) fillRect(im, x, y, 1, 1, '#1C5574');
        continue;
      }
      const lig = Math.min(y, h - 1 - y) <= Math.min(x, w - 1 - x);
      fillRect(im, x, y, 1, 1, d === b - 1 ? '#6B4220' : d === 0 && y === 0 ? '#E3AE74' : lig ? p(x, y) : q(y, x));
    }
  return im;
}

// ── Op een rij ────────────────────────────────────────────────────────────────

/** Een rode bakstenen muur met een plank en een plantje. */
export function muur(w: number, h: number): Picture {
  const im = blank(w, h);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1) {
      const r = Math.floor(y / 6);
      const s = (x + (r % 2) * 6) % 12 === 0 || y % 6 === 0;
      const b = noise(Math.floor((x + (r % 2) * 6) / 12), r, 3) % 7;
      fillRect(im, x, y, 1, 1, s ? '#7C2029' : b === 0 ? '#BC4239' : b === 1 ? '#9C2A2E' : y % 6 === 1 ? '#B93E37' : '#AD3331');
    }
  return im;
}
/** Een gele meetlat, `h` pixels hoog. */
export function meetlat(h: number): Picture {
  const im = blank(13, h);
  fillRect(im, 0, 0, 13, h, (x, y) => (x === 0 ? '#FFE794' : x === 12 ? '#B97F14' : x === 11 ? '#DDA01C' : y % 4 === 2 && x < (y % 20 === 2 ? 8 : 5) ? '#7A4F05' : '#FFCF45'));
  fillRect(im, 0, 0, 13, 1, '#FFE794');
  fillRect(im, 0, h - 1, 13, 1, '#B97F14');
  return im;
}

// ── Land zoekt lief ───────────────────────────────────────────────────────────

const HARTJE = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
export function hart(im: Picture, x: number, y: number, m: number, c: string, licht = shade(c, 1.14)) {
  HARTJE.forEach((r, j) => [...r].forEach((b, i) => b === '1' && fillRect(im, x + i * m, y + j * m, m, m, j < 2 && i < 3 && i > 0 ? licht : c)));
}
export function hartjes(w: number, h: number): Picture {
  const im = banden(w, h, ['#FF9A7A', '#FF7A7E', '#FF5F80', '#F0467C', '#D8347A']);
  for (let i = 0; i < 22; i += 1) hart(im, (noise(i, 2, 5) % (w + 8)) - 8, noise(i, 4, 1) % h, 1 + (i % 3), i % 2 ? '#FF8FA6' : '#E8497F');
  return im;
}
/** De profielfoto: een zonsondergang aan zee, en overdag als je het land vond. */
export const portret = (open: boolean) => (w: number, h: number): Picture => {
  const y = Math.round(h * 0.7);
  const im = banden(w, h, open ? ['#6EC6EE', '#93D6F2', '#BDE7F5', '#FFE9C2'] : ['#5A3A92', '#8E4796', '#D35A86', '#F58A72', '#FFC07A', '#FFC07A']);
  zon(im, Math.round(w / 2), y - 4, Math.max(5, Math.round(h * 0.2)), '#FFE58A', open ? '#FFF6D0' : '#FFD39A');
  for (let x = 0; x < w; x += 1) {
    const t = Math.round(y - 3 - Math.abs(Math.sin(x / 11 + 1)) * h * 0.13 - (noise(x >> 1, 1, 2) % 2));
    if (x < w * 0.34 || x > w * 0.72) fillRect(im, x, t, 1, y - t, open ? '#3F9A77' : '#6A2F78');
  }
  fillRect(im, 0, y, w, h - y, (x, j) => (Math.abs(x - w / 2) < 3 + (j - y) * 1.3 && (j - y) % 2 === 0 && noise(x >> 1, j, 3) % 3 ? '#FFE3A8' : noise(x >> 2, j, 7) % 9 === 0 ? (open ? '#54B0D8' : '#74408A') : open ? '#2F92C2' : '#4B2166'));
  return im;
};
/** Wie is het? Een silhouet met een vraagteken erop. */
export const onbekend = () => {
  const im = crop(front(buildFigure({ ...STUDY_LOOK_DEFAULT, hair: 'krullen', top: 'hoodie_geel' })));
  const uit = blank(im.w, Math.min(im.h, 36));
  for (let y = 0; y < uit.h; y += 1) for (let x = 0; x < im.w; x += 1) if (im.d[(y * im.w + x) * 4 + 3]) fillRect(uit, x, y, 1, 1, y === 0 || !im.d[((y - 1) * im.w + x) * 4 + 3] ? '#7A4B9E' : '#3A1B57');
  tekstBeeld(uit, '?', Math.round(im.w / 2 - 5), 7, '#FFFFFF', 2);
  return uit;
};

// ── Kroegentocht ──────────────────────────────────────────────────────────────

/** Een cafeetje op de kaart: donker tot je er was, daarna brandt het licht. */
export const kroeg = (was: boolean) =>
  ding(13, 12, 17, (v) => {
    const [m, d] = was ? ['#FFC94A', '#E8A92C'] : ['#E05C93', '#C2487D'];
    v.box(1, 1, 0, 12, 11, 9, stof(m, d));
    for (let i = 0; i < 6; i += 1) v.box(i, 0, 9 + i, 13 - i, 12, 10 + i, was ? '#A8502A' : '#5B3A86');
    v.box(3, 10, 0, 6, 11, 6, was ? '#FFF3C4' : '#2A1238');
    v.box(8, 10, 3, 11, 11, 7, was ? '#FFF3C4' : '#FFB3D2');
    v.box(11, 3, 3, 12, 8, 7, was ? '#FFE48A' : '#8A2F5E');
  });
/** Het nummer van je halte, op een bordje. */
export const nummer = (n: number, nu: boolean) => {
  const t = String(n);
  const b = breedte(t) + 4;
  const im = blank(b, 11);
  fillRect(im, 0, 0, b, 11, '#1D2742');
  fillRect(im, 1, 1, b - 2, 9, nu ? '#FFFFFF' : '#FFD23F');
  tekstBeeld(im, t, 2, 2, '#1D2742');
  return im;
};
/** De stad van boven: daken in blokjes, met de straten en de Dijle ertussen. */
export function stadsplan(w: number, h: number, straten: { d: [number, number][]; klasse: number }[], rivier: [number, number][][]): Picture {
  const im = blank(w, h);
  fillRect(im, 0, 0, w, h, (x, y) => {
    const b = noise(x >> 2, y >> 2, 3) % 12;
    const [i, j] = [x & 3, y & 3];
    if (b < 6) return i === 3 || j === 3 ? '#1B2350' : j === 0 ? '#3D4A86' : b < 2 ? '#34407A' : '#2D3870';
    return b === 11 ? ((x + y) % 2 ? '#23493F' : '#1E4038') : noise(x, y, 9) % 40 === 0 ? '#FFD772' : '#1E2757';
  });
  const teken = (pts: [number, number][], dik: number, c: string) => {
    for (let i = 1; i < pts.length; i += 1) {
      const [[ax, ay], [bx, by]] = [pts[i - 1], pts[i]];
      const s = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
      for (let q = 0; q <= s; q += 1) fillRect(im, Math.round(ax + ((bx - ax) * q) / s - dik / 2), Math.round(ay + ((by - ay) * q) / s - dik / 2), dik, dik, c);
    }
  };
  rivier.forEach((r) => teken(r, 6, '#1B5C92'));
  rivier.forEach((r) => teken(r, 4, '#3E93CC'));
  for (const k of [0, 1, 2]) straten.filter((q) => q.klasse === k).forEach((q) => teken(q.d, k + 1, ['#55629E', '#7482BE', '#A3AEDC'][k]));
  return im;
}
