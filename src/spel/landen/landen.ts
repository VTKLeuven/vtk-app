import ruw from '../../data/spel/landen.json';
import vlaggen from '../../data/spel/vlaggen.json';
import { IS_EN, t } from '../../i18n';
import { maakZoeker } from './antwoord';

export type Werelddeel = 'EU' | 'AS' | 'AF' | 'NA' | 'ZA' | 'OC';
export type Land = {
  c: string;
  /** De naam in de taal van de app. */
  n: string;
  /** Andere namen die mensen typen. */
  a: string[];
  hoofdstad: string;
  inwoners: number;
  km2: number;
  deel: Werelddeel;
  /** Landen die in twee werelddelen liggen, tellen in beide. */
  delen: Werelddeel[];
  buren: string[];
  /** De hoofdstad: breedte en lengte. */
  plek: [number, number];
  aanZee: boolean;
  talen: string[];
  x: Partial<Record<'leef' | 'bbp' | 'bos' | 'oud' | 'kind' | 'dicht', number>>;
};

type Ruw = { c: string; n: string; e: string; a: string[]; h: string; he?: string; p: number; o: number; w: string; w2?: string[]; b: string[]; ll: number[]; z: number; t: string[]; x: Record<string, number> };

export const LANDEN: Land[] = (ruw as Ruw[]).map((l) => ({
  c: l.c,
  n: IS_EN ? l.e : l.n,
  a: IS_EN ? [l.n, ...l.a] : [l.e, ...l.a],
  hoofdstad: IS_EN ? (l.he ?? l.h) : l.h,
  inwoners: l.p,
  km2: l.o,
  deel: l.w as Werelddeel,
  delen: [l.w, ...(l.w2 ?? [])] as Werelddeel[],
  buren: l.b,
  plek: [l.ll[0], l.ll[1]],
  aanZee: l.z === 1,
  talen: l.t,
  x: l.x,
}));

const PER_CODE = new Map(LANDEN.map((l) => [l.c, l]));
export function land(c: string): Land {
  return PER_CODE.get(c) as Land;
}

/** Zoekt een land op wat iemand typt. */
export const landZoeker = maakZoeker(LANDEN.map((l) => ({ id: l.c, namen: [l.n, ...l.a] })));

/** Met lidwoord, zoals je het in een zin zegt. */
const LIDWOORD: Record<string, string> = { US: 'de', AE: 'de', GB: 'het', BS: 'de', PH: 'de', MV: 'de', SC: 'de', KM: 'de', MH: 'de', SB: 'de', CF: 'de', DO: 'de' };
const LIDWOORD_EN = 'NL US AE GB BS PH MV SC KM MH SB CF DO GM CD'.split(' ');
export function metLidwoord(c: string, hoofdletter = false): string {
  const lid = IS_EN ? (LIDWOORD_EN.includes(c) ? 'the' : undefined) : LIDWOORD[c];
  const text = lid ? `${lid} ${land(c).n}` : land(c).n;
  return hoofdletter ? text[0].toUpperCase() + text.slice(1) : text;
}

export const LEUVEN: [number, number] = [50.88, 4.7];

const RAD = Math.PI / 180;
/** Afstand in vogelvlucht, in km. */
export function km(a: readonly number[], b: readonly number[]): number {
  const h = Math.sin(((b[0] - a[0]) * RAD) / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin(((b[1] - a[1]) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Waar je uitkomt als je vanuit `van` in `richting` (graden, noord = 0) zoveel km rechtdoor vliegt. */
export function vlieg(van: readonly number[], richting: number, afstand: number): [number, number] {
  const d = afstand / 6371;
  const la = van[0] * RAD;
  const r = richting * RAD;
  const lat = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(r));
  const lon = van[1] * RAD + Math.atan2(Math.sin(r) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(lat));
  return [lat / RAD, ((((lon / RAD + 180) % 360) + 360) % 360) - 180];
}

/** De richting om van `a` naar `b` te vertrekken. */
export function richting(a: readonly number[], b: readonly number[]): number {
  const y = Math.sin((b[1] - a[1]) * RAD) * Math.cos(b[0] * RAD);
  const x = Math.cos(a[0] * RAD) * Math.sin(b[0] * RAD) - Math.sin(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.cos((b[1] - a[1]) * RAD);
  return ((Math.atan2(y, x) / RAD) + 360) % 360;
}

/** Een getal zoals je het zegt: 11,9 miljoen, 1,4 miljard, 450 000; in het Engels 11.9 million. */
export function getal(n: number): string {
  const k = (v: number, d: number) => v.toFixed(d).replace(/\.0+$/, '').replace('.', t(',', '.'));
  if (n >= 1e12) return `${k(n / 1e12, n < 1e13 ? 1 : 0)} ${t('biljoen', 'trillion')}`;
  if (n >= 1e9) return `${k(n / 1e9, n < 1e10 ? 1 : 0)} ${t('miljard', 'billion')}`;
  if (n >= 1e6) return `${k(n / 1e6, n < 1e8 ? 1 : 0)} ${t('miljoen', 'million')}`;
  return duizend(Math.round(n));
}
export function duizend(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, IS_EN ? ',' : '\u202f');
}

/** Landen waar je allicht al van gehoord hebt: voor spelletjes waar je iets over het land moet weten. */
export const BEKEND = (
  'BE NL FR DE LU GB IE ES PT IT CH AT PL CZ SK HU RO BG GR HR RS SI BA AL UA BY RU TR SE NO FI DK IS EE LV LT CY MT ' +
  'US CA MX CU JM HT DO GT CR PA BR AR CL PE CO VE EC BO PY UY SR ' +
  'MA DZ TN LY EG SN ML NE NG GH CI CM CD ET KE TZ UG RW SO SD ZA NA BW ZW ZM MZ MG AO ' +
  'CN JP KR KP MN IN PK BD NP LK AF IR IQ SY LB IL JO SA AE QA YE OM KZ UZ GE TH VN KH LA MM MY SG ID PH TW AU NZ PG FJ'
).split(' ');

// ── Vlaggen: 60 op 45 pixels ──────────────────────────────────────────────────

export const VLAG_W = 60;
export const VLAG_H = 45;
type RuweVlag = { k: string[]; p: string };
const RUWE_VLAGGEN = vlaggen as Record<string, RuweVlag>;
const uitgepakt = new Map<string, number[][]>();

/** Elke pixel als [r, g, b]. */
export function vlagPixels(c: string): number[][] {
  const cached = uitgepakt.get(c);
  if (cached) return cached;
  const { k, p } = RUWE_VLAGGEN[c];
  const kleuren = k.map((hex) => [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16)));
  const out: number[][] = [];
  for (const [, letter, aantal] of p.matchAll(/([a-l])(\d*)/g)) {
    const kleur = kleuren[letter.charCodeAt(0) - 97];
    for (let i = 0; i < (aantal ? Number(aantal) : 1); i += 1) out.push(kleur);
  }
  uitgepakt.set(c, out);
  return out;
}

/** De vlag in `cols` op `rows` blokken, elk blok het gemiddelde van wat eronder zit. */
export function vlagRooster(c: string, cols: number, rows: number): string[][] {
  const px = vlagPixels(c);
  return Array.from({ length: rows }, (_, y) =>
    Array.from({ length: cols }, (_, x) => {
      const [x0, x1, y0, y1] = [(x * VLAG_W) / cols, ((x + 1) * VLAG_W) / cols, (y * VLAG_H) / rows, ((y + 1) * VLAG_H) / rows];
      const som = [0, 0, 0];
      let gewicht = 0;
      for (let j = Math.floor(y0); j < Math.ceil(y1 - 1e-6); j += 1) {
        for (let i = Math.floor(x0); i < Math.ceil(x1 - 1e-6); i += 1) {
          const w = (Math.min(i + 1, x1) - Math.max(i, x0)) * (Math.min(j + 1, y1) - Math.max(j, y0));
          const p = px[j * VLAG_W + i];
          for (let q = 0; q < 3; q += 1) som[q] += p[q] * w;
          gewicht += w;
        }
      }
      return `#${som.map((v) => Math.round(v / gewicht).toString(16).padStart(2, '0')).join('')}`;
    }),
  );
}
