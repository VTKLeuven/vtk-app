import type { Picture } from '../../avatar/voxel';

/**
 * Een groot blokjesbeeld als PNG, zonder het eerst uit te vergroten in het geheugen (29 december
 * 2026). `src/avatar/png.ts` maakt elke rij van het vergrote beeld en pakt ze dan in: voor een
 * figuur is dat snel, maar een decor over het hele scherm telt op een telefoon drie miljoen pixels,
 * en dat kostte er meer dan een seconde. Hier gaat elke pixel van de tekening een keer langs:
 * de herhalingen (rechts ervan en in de rijen eronder) worden meteen als herhaling geschreven, en
 * de controlesom ervan volgt uit een formule. Met hoogstens 256 kleuren komt er een palet bij,
 * en dan is het bestand nog vier keer kleiner.
 */

const CRC = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();

const om = (v: number, n: number) => {
  let uit = 0;
  for (let i = 0; i < n; i += 1) uit |= ((v >>> i) & 1) << (n - 1 - i);
  return uit;
};

// De vaste codes van deflate, omgekeerd, en per lengte de code met haar extra bits samen.
const LIT = new Int32Array(256);
const LITN = new Uint8Array(256);
for (let s = 0; s < 256; s += 1) {
  LIT[s] = s < 144 ? om(0x30 + s, 8) : om(0x190 + s - 144, 9);
  LITN[s] = s < 144 ? 8 : 9;
}
const BASIS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
/** Een herhaling van de byte ervoor: lengtecode, extra bits en afstand 1 (vijf nullen). */
const REEKS = new Int32Array(259);
const REEKSN = new Uint8Array(259);
for (let l = 3; l <= 258; l += 1) {
  let i = 0;
  while (i < 28 && BASIS[i + 1] <= l) i += 1;
  const s = 257 + i;
  const n = s < 280 ? 7 : 8;
  REEKS[l] = (s < 280 ? om(s - 256, 7) : om(0xc0 + s - 280, 8)) | ((l - BASIS[i]) << n);
  REEKSN[l] = n + EXTRA[i] + 5;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Twee tekens per twaalf bits. */
const PAAR: string[] = [];
function base64(b: Uint8Array, n: number): string {
  if (!PAAR.length) for (let i = 0; i < 4096; i += 1) PAAR.push(B64[i >> 6] + B64[i & 63]);
  const delen: string[] = [];
  let r = '';
  let i = 0;
  for (; i + 2 < n; i += 3) {
    const v = (b[i] << 16) | (b[i + 1] << 8) | b[i + 2];
    r += PAAR[v >> 12] + PAAR[v & 4095];
    if (r.length > 8000) {
      delen.push(r);
      r = '';
    }
  }
  if (i < n) {
    const v = (b[i] << 16) | ((i + 1 < n ? b[i + 1] : 0) << 8);
    r += PAAR[v >> 12] + (i + 1 < n ? `${B64[(v >> 6) & 63]}=` : '==');
  }
  delen.push(r);
  return delen.join('');
}

export function blokPng(im: Picture, maal: number): string {
  const { w, h } = im;
  const d = im.d;
  // Een kleurnummer per pixel, zolang er hoogstens 256 zijn.
  const palet: number[] = [];
  const nr = new Map<number, number>();
  const idx = new Uint8Array(w * h);
  let vorig = -1;
  let n = 0;
  let past = true;
  for (let i = 0, p = 0; i < idx.length; i += 1, p += 4) {
    const v = d[p] * 16777216 + d[p + 1] * 65536 + d[p + 2] * 256 + d[p + 3];
    if (v !== vorig) {
      vorig = v;
      const al = nr.get(v);
      if (al === undefined) {
        n = palet.length;
        if (n === 256) {
          past = false;
          break;
        }
        palet.push(v);
        nr.set(v, n);
      } else n = al;
    }
    idx[i] = n;
  }
  const kan = past ? 1 : 4;
  const bron = past ? idx : d;
  const W = w * maal;
  const H = h * maal;
  const breed = W * kan;

  const kop = 8 + 25 + (past ? 12 + palet.length * 3 + 12 + palet.length : 0);
  let uit = new Uint8Array(Math.max(4096, kop + w * h * 2 + H * (Math.ceil(breed / 258) * 2 + 4)));
  let pos = kop + 8;
  let bit = 0;
  let cur = 0;
  let a = 1;
  let b = 0;
  const schrijf = (v: number, k: number) => {
    cur |= v << bit;
    bit += k;
    while (bit >= 8) {
      uit[pos] = cur & 255;
      pos += 1;
      cur >>>= 8;
      bit -= 8;
    }
  };
  /** Eén byte, en daarna `r` keer nul (na een nul is dat een langere reeks). */
  let nullen = 0;
  const loos = () => {
    if (nullen === 0) return;
    // De som van nullen: `a` blijft, en `b` groeit telkens met `a`.
    b = (b + nullen * a) % 65521;
    schrijf(LIT[0], LITN[0]);
    let r = nullen - 1;
    while (r >= 3) {
      const l = r > 258 ? 258 : r;
      schrijf(REEKS[l], REEKSN[l]);
      r -= l;
    }
    while (r > 0) {
      schrijf(LIT[0], LITN[0]);
      r -= 1;
    }
    nullen = 0;
  };
  const byte = (v: number) => {
    if (v === 0) {
      nullen += 1;
      return;
    }
    loos();
    a = (a + v) % 65521;
    b = (b + a) % 65521;
    schrijf(LIT[v], LITN[v]);
  };
  schrijf(0x78, 8);
  schrijf(0x01, 8);
  schrijf(1, 1);
  schrijf(1, 2);
  const gat = (maal - 1) * kan;
  for (let y = 0; y < h; y += 1) {
    if (pos + w * 12 + maal * (breed / 100 + 8) > uit.length) {
      const g = new Uint8Array(uit.length * 2);
      g.set(uit);
      uit = g;
    }
    // Filter Sub: het verschil met de pixel links. Binnen een blokje is dat nul.
    byte(1);
    let p = y * w * kan;
    if (past) {
      let l = 0;
      for (let x = 0; x < w; x += 1, p += 1) {
        const v = bron[p];
        if (v === l) nullen += 1;
        else {
          byte((v - l) & 255);
          l = v;
        }
        nullen += gat;
      }
    } else {
      for (let x = 0; x < w; x += 1, p += 4) {
        for (let k = 0; k < 4; k += 1) byte((bron[p + k] - (x ? bron[p + k - 4] : 0)) & 255);
        nullen += gat;
      }
    }
    // Filter Up: de rijen eronder zijn dezelfde, dus helemaal nul.
    for (let k = 1; k < maal; k += 1) {
      byte(2);
      nullen += breed;
    }
  }
  loos();
  schrijf(0, 7);
  if (bit > 0) schrijf(0, 8 - bit);
  if (pos + 24 > uit.length) {
    const g = new Uint8Array(pos + 64);
    g.set(uit);
    uit = g;
  }
  const u32 = (q: number, v: number) => {
    uit[q] = v >>> 24;
    uit[q + 1] = (v >>> 16) & 255;
    uit[q + 2] = (v >>> 8) & 255;
    uit[q + 3] = v & 255;
  };
  uit[pos] = b >>> 8;
  uit[pos + 1] = b & 255;
  uit[pos + 2] = a >>> 8;
  uit[pos + 3] = a & 255;
  pos += 4;
  /** Lengte, naam en controlesom rond wat er al staat; geeft terug waar het stuk eindigt. */
  const stuk = (q: number, naam: string, len: number) => {
    u32(q, len);
    for (let k = 0; k < 4; k += 1) uit[q + 4 + k] = naam.charCodeAt(k);
    let c = -1;
    for (let k = q + 4; k < q + 8 + len; k += 1) c = CRC[(c ^ uit[k]) & 255] ^ (c >>> 8);
    u32(q + 8 + len, ~c);
    return q + 12 + len;
  };
  uit.set([137, 80, 78, 71, 13, 10, 26, 10], 0);
  u32(16, W);
  u32(20, H);
  uit[24] = 8;
  uit[25] = past ? 3 : 6;
  let q = stuk(8, 'IHDR', 13);
  if (past) {
    palet.forEach((v, i) => {
      uit[q + 8 + i * 3] = Math.floor(v / 16777216);
      uit[q + 9 + i * 3] = Math.floor(v / 65536) & 255;
      uit[q + 10 + i * 3] = Math.floor(v / 256) & 255;
    });
    q = stuk(q, 'PLTE', palet.length * 3);
    palet.forEach((v, i) => {
      uit[q + 8 + i] = v % 256;
    });
    q = stuk(q, 'tRNS', palet.length);
  }
  q = stuk(q, 'IDAT', pos - kop - 8);
  q = stuk(q, 'IEND', 0);
  return `data:image/png;base64,${base64(uit, q)}`;
}
