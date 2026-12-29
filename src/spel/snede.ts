import { t } from '../i18n';
import { vasteland } from './landen/kaart';
import { land } from './landen/landen';

/** Vormen om te verdelen, in een vak van 100 op 100. */
export type P2 = [number, number];
export type Vorm = { id: string; naam: string; pts: P2[]; kleur: string; rand: string };

const boog = (cx: number, cy: number, r: number, van: number, tot: number, n = 40): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = ((van + ((tot - van) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
/** Een land in het vak, met de juiste verhoudingen. */
function vanLand(c: string): P2[] {
  const r = vasteland(c);
  const lat = r.reduce((s, p) => s + p[1], 0) / r.length;
  const q = r.map(([x, y]) => [x * Math.cos((lat * Math.PI) / 180), -y] as P2);
  return pas(q);
}
/** Zo groot mogelijk in het midden van het vak. */
export function pas(q: P2[]): P2[] {
  const xs = q.map((p) => p[0]);
  const ys = q.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = 92 / Math.max(x1 - x0, y1 - y0);
  return q.map(([x, y]) => [50 + (x - (x0 + x1) / 2) * s, 50 + (y - (y0 + y1) / 2) * s]);
}
const V = (id: string, naam: string, kleur: string, rand: string, pts: P2[]): Vorm => ({ id, naam, kleur, rand, pts: pas(pts) });

/** Ronde hoeken: elke hoek twee keer afsnijden (Chaikin). */
function zacht(p: P2[], keer = 2, f = 0.22): P2[] {
  let q = p;
  for (let k = 0; k < keer; k += 1) q = q.flatMap((a, i) => { const b = q[(i + 1) % q.length]; return [[a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], [b[0] + (a[0] - b[0]) * f, b[1] + (a[1] - b[1]) * f]] as P2[]; });
  return q;
}

export const VORMEN: Vorm[] = [
  V('pizza', t('de pizza waar al iemand van gegeten heeft', 'the pizza someone already started'), '#F6C453', '#B4662A', [...boog(50, 50, 40, 60, 360), [50, 50]]),
  V('koek', t('de koek met een beet eruit', 'the cookie with a bite out of it'), '#C98A4B', '#7C4A20', [...boog(50, 50, 40, 20, 300, 60), ...boog(74, 30, 17, 210, 60, 20)]),
  V('taart', t('het stuk taart', 'the slice of cake'), '#F9B4C3', '#A8384F', zacht([[6, 80], [94, 64], [92, 34], [34, 16], [6, 50]], 2, 0.12)),
  V('friet', t('het zakje frieten', 'the bag of fries'), '#FFD54D', '#C08A12', [[20, 36], [18, 14], [26, 13], [29, 24], [31, 6], [39, 6], [41, 18], [45, 3], [53, 3], [54, 17], [59, 7], [67, 9], [66, 22], [73, 13], [81, 16], [78, 36], [84, 38], [70, 94], [66, 97], [34, 97], [30, 94], [16, 38]]),
  V('peer', t('de peer', 'the pear'), '#B9D94F', '#5F8A1C', zacht([[47, 6], [54, 6], [60, 12], [64, 24], [67, 38], [76, 50], [83, 64], [81, 80], [70, 92], [52, 96], [33, 93], [21, 82], [17, 66], [23, 51], [33, 39], [37, 24], [41, 12]])),
  V('laars', t('de laars', 'the boot'), '#A8683C', '#5E3417', zacht([[32, 4], [62, 4], [61, 30], [62, 52], [70, 62], [88, 68], [97, 78], [96, 90], [70, 91], [58, 88], [52, 92], [32, 92], [30, 74], [34, 52]])),
  V('hart', t('het hart', 'the heart'), '#EF5A6F', '#A11E36', Array.from({ length: 70 }, (_, i) => { const t = (i / 70) * 2 * Math.PI; return [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))] as P2; })),
  V('maan', t('de halve maan', 'the half moon'), '#F6E5A0', '#A88E32', zacht([...boog(50, 50, 42, 62, 298, 40), ...boog(80, 50, 41, 236, 124, 30)], 1)),
  V('ster', t('de scheve ster', 'the wonky star'), '#FFD23F', '#C08F0C', zacht([[48, 4], [60, 36], [96, 34], [70, 56], [86, 94], [50, 70], [20, 88], [32, 58], [4, 38], [38, 38]], 2, 0.14)),
  V('bliksem', t('de bliksem', 'the lightning bolt'), '#FFD23F', '#C08F0C', zacht([[58, 4], [22, 54], [45, 54], [32, 97], [82, 40], [57, 40], [76, 4]], 2, 0.1)),
  V('kaas', t('het stuk kaas', 'the wedge of cheese'), '#FFCF4A', '#B9860F', zacht([[5, 58], [80, 18], [95, 42], [95, 82], [5, 82]], 2, 0.1)),
  V('sok', t('de sok', 'the sock'), '#4C9BE0', '#1F528A', zacht([[42, 4], [70, 4], [69, 30], [68, 52], [60, 70], [44, 86], [26, 95], [12, 90], [9, 76], [18, 66], [34, 58], [40, 46], [41, 26]])),
  V('be', land('BE').n, '#F2C94C', '#8A6A10', vanLand('BE')),
  V('it', land('IT').n, '#7CC08A', '#2F6B3E', vanLand('IT')),
  V('fr', land('FR').n, '#7EA6E0', '#2B5492', vanLand('FR')),
  V('no', land('NO').n, '#E88C8C', '#8E2B2B', vanLand('NO')),
  V('br', land('BR').n, '#8ED07F', '#356E2A', vanLand('BR')),
  V('au', land('AU').n, '#EDA765', '#93551A', vanLand('AU')),
];

export const oppervlak = (p: P2[]): number => Math.abs(p.reduce((s, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return s + x * y2 - x2 * y; }, 0)) / 2;

/** Wat links van de lijn a-b ligt (Sutherland-Hodgman). Bij holle vormen lopen er randen over de snijlijn: die tellen voor niks. */
export function kant(p: P2[], a: P2, b: P2, teken: 1 | -1): P2[] {
  const d = ([x, y]: P2) => teken * ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]));
  const uit: P2[] = [];
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length];
    const [dq, dr] = [d(q), d(r)];
    if (dq >= 0) uit.push(q);
    if (dq >= 0 !== dr >= 0) {
      const t = dq / (dq - dr);
      uit.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]);
    }
  });
  return uit;
}

/** Het kleinste stuk in procent. */
export function verdeling(p: P2[], a: P2, b: P2): [number, number] {
  const l = oppervlak(kant(p, a, b, 1));
  const r = oppervlak(kant(p, a, b, -1));
  return [(100 * l) / (l + r), (100 * r) / (l + r)];
}
