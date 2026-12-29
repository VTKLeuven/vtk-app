import ruw from '../../data/spel/kaart.json';
import { LANDEN } from './landen';

/** Een ring van [lengte, breedte]. */
export type Ring = [number, number][];

const RINGEN = new Map<string, Ring[]>();
for (const [c, ringen] of Object.entries(ruw as Record<string, number[][]>)) {
  RINGEN.set(
    c,
    ringen.map((f) => {
      let x = f[0];
      let y = f[1];
      const out: Ring = [[x / 20, y / 20]];
      for (let i = 2; i < f.length; i += 2) {
        x += f[i];
        y += f[i + 1];
        out.push([x / 20, y / 20]);
      }
      return out;
    }),
  );
}

/** Alles wat op de kaart staat, ook Groenland en de Westelijke Sahara. */
export const KAART_CODES = [...RINGEN.keys()];
export function ringen(c: string): Ring[] {
  return RINGEN.get(c) ?? [];
}

/** Het grootste stuk van een land, zonder eilanden ver weg. */
export function vasteland(c: string): Ring {
  return ringen(c)[0] ?? [];
}

/** Zwaartepunt [breedte, lengte] van het grootste stuk; landen zonder vorm: hun hoofdstad. */
export function midden(c: string): [number, number] {
  const r = vasteland(c);
  if (!r.length) return LANDEN.find((l) => l.c === c)?.plek ?? [0, 0];
  let a = 0;
  let x = 0;
  let y = 0;
  for (let i = 0; i < r.length; i += 1) {
    const [x1, y1] = r[i];
    const [x2, y2] = r[(i + 1) % r.length];
    const f = x1 * y2 - x2 * y1;
    a += f;
    x += (x1 + x2) * f;
    y += (y1 + y2) * f;
  }
  return [y / (3 * a), x / (3 * a)];
}

// ── Projecties: van [lengte, breedte] naar punten op het scherm ────────────────

export type Projectie = (lon: number, lat: number) => [number, number];

const RAD = Math.PI / 180;
export const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-84, Math.min(84, lat)) * RAD) / 2)) / RAD;
export const mercLat = (y: number) => (2 * Math.atan(Math.exp(y * RAD)) - Math.PI / 2) / RAD;

export type Kader = { west: number; oost: number; zuid: number; noord: number };

/** Mercator, zo groot als in het kader past. `terug` geeft de plek onder een punt. */
export function mercator(k: Kader, w: number, h: number) {
  const y0 = mercY(k.zuid);
  const y1 = mercY(k.noord);
  const s = Math.min(w / (k.oost - k.west), h / (y1 - y0));
  const ox = w / 2 - ((k.oost + k.west) / 2) * s;
  const oy = h / 2 + ((y0 + y1) / 2) * s;
  return {
    s,
    p: ((lon, lat) => [ox + lon * s, oy - mercY(lat) * s]) as Projectie,
    terug: (x: number, y: number): [number, number] => [mercLat((oy - y) / s), (x - ox) / s],
  };
}

const ROBINSON = [
  [1, 0], [0.9986, 0.062], [0.9954, 0.124], [0.99, 0.186], [0.9822, 0.248], [0.973, 0.31], [0.96, 0.372], [0.9427, 0.434], [0.9216, 0.4958],
  [0.8962, 0.5571], [0.8679, 0.6176], [0.835, 0.6769], [0.7986, 0.7346], [0.7597, 0.7903], [0.7186, 0.8435], [0.6732, 0.8936], [0.6213, 0.9394], [0.5722, 0.9761], [0.5322, 1],
];
/** De hele wereld, zonder Antarctica. */
export function robinson(w: number, h: number) {
  const vorm = (lat: number) => {
    const a = Math.min(89.9, Math.abs(lat)) / 5;
    const i = Math.floor(a);
    const f = a - i;
    const x = ROBINSON[i][0] + (ROBINSON[i + 1][0] - ROBINSON[i][0]) * f;
    const y = ROBINSON[i][1] + (ROBINSON[i + 1][1] - ROBINSON[i][1]) * f;
    return [x, Math.sign(lat) * y * 0.5072 * 180];
  };
  const [, top] = vorm(82);
  const [, bot] = vorm(-56);
  const s = Math.min(w / 306, h / (top - bot));
  const p: Projectie = (lon, lat) => {
    const [x, y] = vorm(lat);
    return [w / 2 + (lon - 14) * x * s, h / 2 - (y - (top + bot) / 2) * s];
  };
  return { s, p };
}

export function pad(rs: Ring[], p: Projectie): string {
  let d = '';
  for (const r of rs) {
    r.forEach(([lon, lat], i) => {
      const [x, y] = p(lon, lat);
      d += `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    });
    d += 'Z';
  }
  return d;
}
