import { t } from '../i18n';

/** Vlaggen als vlakken die je kan inkleuren, op een doek van 90 op 60. */
export type Verf = 'R' | 'W' | 'B' | 'L' | 'G' | 'Y' | 'Z' | 'O';
export const VERF: Record<Verf, { hex: string; naam: string }> = {
  R: { hex: '#D8232F', naam: t('rood', 'red') },
  W: { hex: '#FFFFFF', naam: t('wit', 'white') },
  B: { hex: '#1F4FA8', naam: t('donkerblauw', 'dark blue') },
  L: { hex: '#6CB8E8', naam: t('lichtblauw', 'light blue') },
  G: { hex: '#159150', naam: t('groen', 'green') },
  Y: { hex: '#FFD12B', naam: t('geel', 'yellow') },
  Z: { hex: '#1B1B1F', naam: t('zwart', 'black') },
  O: { hex: '#F58220', naam: t('oranje', 'orange') },
};

export type Vlak = { k: Verf; pts?: [number, number][]; cirkel?: [number, number, number] };
export type VerfVlag = { c: string; vlakken: Vlak[]; graad: 1 | 2 | 3; noot?: string };

const vak = (k: string, x: number, y: number, w: number, h: number): Vlak => ({ k: k as Verf, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
/** Horizontale strepen; `m` zijn de verhoudingen. */
const h = (ks: string, m?: number[], x = 0): Vlak[] => {
  const g = m ?? ks.split('').map(() => 1);
  const som = g.reduce((a, b) => a + b, 0);
  let y = 0;
  return ks.split('').map((k, i) => {
    const b = vak(k, x, y, 90 - x, (g[i] / som) * 60);
    y += (g[i] / som) * 60;
    return b;
  });
};
const v = (ks: string, m?: number[]): Vlak[] => {
  const g = m ?? ks.split('').map(() => 1);
  const som = g.reduce((a, b) => a + b, 0);
  let x = 0;
  return ks.split('').map((k, i) => {
    const b = vak(k, x, 0, (g[i] / som) * 90, 60);
    x += (g[i] / som) * 90;
    return b;
  });
};
const kruis = (k: string, dik: number, x = 32, y = 30): Vlak => ({ k: k as Verf, pts: [[x - dik, 0], [x + dik, 0], [x + dik, y - dik], [90, y - dik], [90, y + dik], [x + dik, y + dik], [x + dik, 60], [x - dik, 60], [x - dik, y + dik], [0, y + dik], [0, y - dik], [x - dik, y - dik]] });
const driehoek = (k: string, diep = 40): Vlak => ({ k: k as Verf, pts: [[0, 0], [diep, 30], [0, 60]] });
const ster = (k: string, cx: number, cy: number, r: number): Vlak => ({ k: k as Verf, pts: Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2; const s = i % 2 ? r * 0.4 : r; return [cx + s * Math.cos(a), cy + s * Math.sin(a)] as [number, number]; }) });
const F = (graad: 1 | 2 | 3, c: string, vlakken: Vlak[], noot?: string): VerfVlag => ({ c, vlakken, graad, noot });
const leeg = (k: string) => vak(k, 0, 0, 90, 60);

export const VERFVLAGGEN: VerfVlag[] = [
  F(1, 'BE', v('ZYR')), F(1, 'NL', h('RWB')), F(1, 'FR', v('BWR')), F(1, 'DE', h('ZRY')), F(1, 'IT', v('GWR')), F(1, 'JP', [leeg('W'), { k: 'R', cirkel: [45, 30, 18] }]),
  F(1, 'SE', [leeg('B'), kruis('Y', 6)]), F(1, 'UA', h('BY')), F(1, 'CH', [leeg('R'), { k: 'W', pts: [[39, 12], [51, 12], [51, 24], [63, 24], [63, 36], [51, 36], [51, 48], [39, 48], [39, 36], [27, 36], [27, 24], [39, 24]] }]),
  F(1, 'PL', h('WR')), F(1, 'DK', [leeg('R'), kruis('W', 5)]), F(1, 'IE', v('GWO')), F(1, 'ES', h('RYR', [1, 2, 1]), t('Zonder het wapenschild.', 'Without the coat of arms.')),
  F(2, 'LU', h('RWL')), F(2, 'AT', h('RWR')), F(2, 'HU', h('RWG')), F(2, 'BG', h('WGR')), F(2, 'RO', v('BYR')), F(2, 'RU', h('WBR')), F(2, 'FI', [leeg('W'), kruis('B', 7)]),
  F(2, 'NO', [leeg('R'), kruis('W', 8), kruis('B', 4)]), F(2, 'IS', [leeg('B'), kruis('W', 8), kruis('R', 4)]), F(2, 'CZ', [...h('WR'), driehoek('B', 45)]), F(2, 'ID', h('RW')),
  F(2, 'VN', [leeg('R'), ster('Y', 45, 32, 19)]), F(2, 'TH', h('RWBWR', [1, 1, 2, 1, 1])), F(2, 'AR', h('LWL'), t('Zonder de zon.', 'Without the sun.')), F(2, 'PE', v('RWR')), F(2, 'CO', h('YBR', [2, 1, 1])),
  F(2, 'NG', v('GWG')), F(2, 'CL', [...h('WR'), vak('B', 0, 0, 30, 30)], t('Zonder de ster.', 'Without the star.')), F(2, 'JM', [{ k: 'G', pts: [[0, 0], [90, 0], [45, 30]] }, { k: 'G', pts: [[0, 60], [90, 60], [45, 30]] }, { k: 'Z', pts: [[0, 0], [45, 30], [0, 60]] }, { k: 'Z', pts: [[90, 0], [45, 30], [90, 60]] }, { k: 'Y', pts: [[0, 0], [8, 0], [45, 24.7], [82, 0], [90, 0], [90, 5.3], [53, 30], [90, 54.7], [90, 60], [82, 60], [45, 35.3], [8, 60], [0, 60], [0, 54.7], [37, 30], [0, 5.3]] }]),
  F(2, 'CU', [...h('BWBWB'), driehoek('R', 48)], t('Zonder de ster.', 'Without the star.')), F(2, 'BD', [leeg('G'), { k: 'R', cirkel: [41, 30, 18] }]), F(2, 'GH', [...h('RYG'), ster('Z', 45, 31, 11)]), F(2, 'SN', [...v('GYR'), ster('G', 45, 31, 10)]),
  F(2, 'AE', [...h('GWZ', undefined, 24), vak('R', 0, 0, 24, 60)]), F(2, 'PS', [...h('ZWG'), driehoek('R', 32)]), F(2, 'CM', [...v('GRY'), ster('Y', 45, 31, 10)]), F(2, 'CI', v('OWG')),
  F(3, 'EE', h('BZW')), F(3, 'LV', h('RWR', [2, 1, 2]), t('Het rood is er wat donkerder.', 'Their red is a bit darker.')), F(3, 'LT', h('YGR')), F(3, 'BO', h('RYG'), t('Zonder het wapenschild.', 'Without the coat of arms.')), F(3, 'ML', v('GYR')), F(3, 'GN', v('RYG')),
  F(3, 'GA', h('GYB')), F(3, 'MU', h('RBYG')), F(3, 'BJ', [vak('G', 0, 0, 36, 60), vak('Y', 36, 0, 54, 30), vak('R', 36, 30, 54, 30)]), F(3, 'MG', [vak('W', 0, 0, 30, 60), vak('R', 30, 0, 60, 30), vak('G', 30, 30, 60, 30)]),
  F(3, 'AM', h('RBO')), F(3, 'SD', [...h('RWZ'), driehoek('G', 30)]), F(3, 'YE', h('RWZ')), F(3, 'LA', [...h('RBR', [1, 2, 1]), { k: 'W', cirkel: [45, 30, 12] }]), F(3, 'BS', [...h('LYL'), driehoek('Z', 42)]),
  F(3, 'SL', h('GWL')), F(3, 'BW', h('LWZWL', [9, 1.6, 4, 1.6, 9])), F(3, 'GM', h('RWBWG', [6, 1.4, 4, 1.4, 6])), F(3, 'ET', h('GYR'), t('Zonder de ster.', 'Without the star.')), F(3, 'MM', [...h('YGR'), ster('W', 45, 32, 22)]), F(3, 'MT', v('WR'), t('Zonder het kruisje.', 'Without the little cross.')),
];

export function raakt(b: Vlak, x: number, y: number): boolean {
  if (b.cirkel) return Math.hypot(x - b.cirkel[0], y - b.cirkel[1]) <= b.cirkel[2];
  const p = b.pts ?? [];
  let binnen = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) if (p[i][1] > y !== p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) binnen = !binnen;
  return binnen;
}
