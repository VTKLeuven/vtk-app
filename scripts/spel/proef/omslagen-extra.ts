// De omslagen die geen beeld van het scherm zijn, omdat daar te veel tekst op staat. Zie omslagen.cjs.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { blank, fillRect, noise, paste, plank, type Picture } from '../../../src/spel/blok/blok';
import { detector, kamer, letterblok, naald, schrift } from '../../../src/spel/blok/nieuwB';
import { blokPng } from '../../../src/spel/blok/png';
import { klokring, publiek, studio } from '../../../src/spel/blok/studio';

const uit = join(process.argv[2], 'omslagen');
const [B, H] = [150, 130];
const bewaar = (naam: string, im: Picture, schaal = 6) => writeFileSync(join(uit, `${naam}.png`), Buffer.from(blokPng(im, schaal).split(',')[1], 'base64'));

const quiz = studio(B, H);
paste(quiz, publiek(B, H), 0, 8);
const klok = klokring(36, 14, false);
paste(quiz, klok, Math.round((B - klok.w) / 2), 27);
['.#####.', '##...##', '##...##', '....##.', '...##..', '...##..', '.......', '...##..', '...##..'].forEach((rij, y) =>
  [...rij].forEach((vak, x) => vak === '#' && fillRect(quiz, 61 + x * 4, 45 + y * 4, 4, 4, '#1D2742')),
);
bewaar('quiz', quiz);

/** Het bord alleen, op een effen vlak: geen tafel en geen achtergrond in pixels. */
const [b, h] = [90, 78];
const almadle = blank(b, h);
const gerecht = spaghetti();
const inBord = (x: number, y: number) => ((x - 54) / 34) ** 2 + ((y - 36) / 32) ** 2 <= 1;
fillRect(almadle, 0, 0, b, h, (x, y) => {
  const [bx, by] = [x + 9, y - 2];
  if (inBord(bx, by)) {
    const i = (by * gerecht.w + bx) * 4;
    return `#${[0, 1, 2].map((k) => gerecht.d[i + k].toString(16).padStart(2, '0')).join('')}`;
  }
  return inBord(bx, by - 4) ? '#C65C28' : '#E8743B';
});
bewaar('almadle', almadle, 10);

/** De leugendetector zonder woorden, want een omslag is in beide talen dezelfde. */
const zever = kamer(B, H);
const leugen = detector(118, 76, ['', '']);
paste(leugen, naald(118, 76, 34), 7, 9);
paste(zever, leugen, 17, 27);
bewaar('zever', zever);

const stadland = schrift(b, h, 8);
const blokje = (letter: string, x: number, y: number) => paste(stadland, letterblok(letter), x, y);
blokje('S', 14, 6);
blokje('L', 50, 6);
blokje('D', 32, 36);
bewaar('stadland', stadland, 10);

/** Een bord spaghetti bolognaise van boven. */
function spaghetti(): Picture {
  const [W, H] = [108, 72];
  const im = blank(W, H);
  const hout = plank('#B9774A', 9, 'x');
  fillRect(im, 0, 0, W, H, (x, y) => hout(y, 0, x) as string);
  const [cx, cy] = [54, 36];
  const e = (x: number, y: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const d = e(x, y, 34, 32);
      if (d > 1) { if (e(x, y - 3, 34, 32) <= 1) fillRect(im, x, y, 1, 1, '#7E4E2E'); continue; }
      fillRect(im, x, y, 1, 1, d > 0.93 ? '#D5DBE6' : d > 0.62 ? (x + y < 74 ? '#FFFFFF' : '#EEF1F6') : '#DDE2EA');
    }
  // De slierten: lange bochten in drie tinten.
  for (let i = 0; i < 80; i += 1) {
    let [x, y] = [cx - 22 + (noise(i, 1, 1) % 44), cy - 20 + (noise(i, 2, 1) % 40)];
    let a = (noise(i, 3, 1) % 628) / 100;
    const bocht = ((noise(i, 4, 1) % 100) - 50) / 420;
    const c = ['#F2C94C', '#E8B93A', '#FBDD7A', '#D9A52C'][i % 4];
    for (let k = 0; k < 34; k += 1) {
      if (e(x, y, 25, 23) < 1) fillRect(im, Math.round(x), Math.round(y), 1, 1, c);
      x += Math.cos(a); y += Math.sin(a) * 0.95; a += bocht;
    }
  }
  // De saus met gehakt, en kaas erop.
  for (let y = 0; y < H; y += 1)
    for (let x = 0; x < W; x += 1) {
      const rand = 1 + ((noise(x >> 2, y >> 2, 5) % 10) - 5) / 22;
      const d = e(x, y, 17, 15);
      if (d > rand) continue;
      const n = noise(x >> 1, y >> 1, 7) % 8;
      fillRect(im, x, y, 1, 1, n === 0 ? '#7A3420' : n === 1 ? '#8F4227' : n === 2 ? '#E2603A' : n === 3 ? '#A92C1C' : '#C43C22');
      if (d < 0.5 && noise(x, y, 11) % 5 === 0) fillRect(im, x, y, 1, 1, '#FFF3D0');
    }
  for (const [x, y] of [[50, 30], [51, 31], [52, 30], [49, 31], [50, 32], [51, 29], [53, 31], [57, 38], [58, 37], [59, 38], [58, 39], [57, 37]]) fillRect(im, x, y, 2, 1, (a, b) => ((a + b) % 3 ? '#3E8E3A' : '#5DB04E'));
  // Vork en mes.
  fillRect(im, 9, 18, 2, 40, '#C9D2DC');
  fillRect(im, 7, 10, 6, 9, (x, y) => (y < 16 && x % 2 === 0 ? 'rgba(0,0,0,0)' : '#E4E9F0'));
  for (const x of [8, 10, 12]) fillRect(im, x, 10, 1, 6, hout(12, 0, x) as string);
  fillRect(im, 96, 34, 3, 24, '#9AA5B5');
  fillRect(im, 95, 10, 4, 24, (x) => (x === 95 ? '#FFFFFF' : '#D9DFE8'));
  return im;
}
