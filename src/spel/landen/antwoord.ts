/**
 * Getypte antwoorden herkennen. Iemand typt op een gsm: zonder accenten, met een tikfout, of met
 * de naam die hij thuis gebruikt. Daarom kijken we naar de letters alleen, kennen antwoorden
 * bijnamen, en mag een lang woord een tikfout hebben. Twijfelen we, dan vragen we het
 * ("Bedoel je Slovenië?") in plaats van zelf te kiezen.
 */
import woorden from '../../data/spel/woorden.json';
import woordenEn from '../../data/spel/woordenEn.json';
import { IS_EN, t } from '../../i18n';

export type Kandidaat = { id: string; namen: string[] };
/** `naam` is hoe het antwoord heet, `vorm` is de schrijfwijze die het dichtst bij het getypte ligt. */
export type Treffer = { soort: 'juist' | 'bijna'; id: string; naam: string; vorm: string } | null;
export type ZoekOpties = {
  /** Uit voor lijsten waar één letter al een ander antwoord is: rijmwoorden, familienamen. */
  tikfout?: boolean;
  /** Elk antwoord is hier even goed. Liggen er twee even dicht, dan nemen we het eerste. */
  gelijk?: boolean;
};

const TEKENS: Record<string, string> = { œ: 'oe', æ: 'ae', ß: 'ss', ø: 'o', ł: 'l', đ: 'd', '&': t('en', 'and') };

/** Enkel letters en cijfers, zonder accenten of hoofdletters. */
export function kaal(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[œæßøłđ&]/g, (t) => TEKENS[t])
    .replace(/[^a-z0-9+#]/g, '');
}

const VOORAAN = IS_EN ? /^\s*(the|an?|some|your|my|de|het|een|l['’])\s+(?=\S)/i : /^\s*(de|het|een|the|an?|some|['’]t|d['’]|l['’])\s+(?=\S)/i;

/** Zoals `kaal`, maar ook zonder lidwoord vooraan. */
export function letters(text: string): string {
  return kaal(text.replace(VOORAAN, ''));
}

/**
 * Gewone woorden die op een letter of twee van een antwoord liggen: "boeken" is geen tikfout van
 * "bieken". Vooraan staat hoeveel letters een woord deelt met het vorige. Enkel de taal van de
 * app wordt uitgepakt.
 */
const ECHT = new Set<string>();
{
  let vorig = '';
  for (const [, deel, rest] of ((IS_EN ? woordenEn : woorden) as string).matchAll(/(\d)([a-z]*)/g)) {
    vorig = vorig.slice(0, Number(deel)) + rest;
    ECHT.add(vorig);
  }
}

/** Meervoud en verkleinwoord: "bananen" is nog altijd "banaan", en "huizen" is "huis". */
const plat = (t: string) => t.replace(/([a-z])\1/g, '$1').replace(/z$/, 's').replace(/v$/, 'f');
const stammen = (t: string, uitgang: RegExp) => [t, t.replace(uitgang, '')].map(plat);

/**
 * Het Engelse enkelvoud: box en boxes, cherry en cherries, knife en knives komen op dezelfde
 * letters uit, en ph klinkt als f. Vooraan het woord zoals het er staat, daarna zonder de s van
 * het meervoud.
 */
const enkel = (t: string) => t.replace(/ph/g, 'f').replace(/(..)ie$/, '$1y').replace(/[vf]e$/, 'f').replace(/([sxzo]|ch|sh)e$/, '$1');
const stammenEn = (t: string) => (/[^s]s$/.test(t) && t.length > 3 ? [enkel(t), enkel(t.slice(0, -1))] : [enkel(t)]);

export function zelfdeWoord(a: string, b: string): boolean {
  if (IS_EN) {
    const [x, y] = [stammenEn(a), stammenEn(b)];
    return x.includes(y[0]) || y.includes(x[0]);
  }
  const kortA = stammen(a, /(s|n|e|t)$/);
  const kortB = stammen(b, /(s|n|e|t)$/);
  const langA = stammen(a, /(tjes|tje|jes|je|eren|en)$/);
  const langB = stammen(b, /(tjes|tje|jes|je|eren|en)$/);
  // Een losse letter mag er bij één van de twee af, niet bij allebei: "kers" is geen "kern".
  return kortA.includes(kortB[0]) || kortB.includes(kortA[0]) || langA.some((x) => langB.includes(x) || kortB.includes(x)) || langB.some((x) => kortA.includes(x));
}

const ROMEINS: Record<string, string> = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9' };
/** De cijfers in een naam. Mario Kart 7 is geen tikfout van Mario Kart 8, en GTA VI niet van GTA V. */
const cijfers = (t: string) =>
  t
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((w) => ROMEINS[w] ?? w.replace(/\D/g, ''))
    .join('');

/** Hoeveel letters je moet veranderen, bijzetten, weglaten of omwisselen; stopt boven `max`. */
export function verschil(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, before[j - 2] + 1);
      row.push(v);
      low = Math.min(low, v);
    }
    if (low > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

type Sleutel = { sleutel: string; cijfers: string; id: string; naam: string; vorm: string };

export function maakZoeker(kandidaten: Kandidaat[], { tikfout = true, gelijk = false }: ZoekOpties = {}) {
  const exact = new Map<string, Sleutel>();
  const alles: Sleutel[] = [];
  /** Enkel in het Engels: "eggs" vindt "egg", ook als het woord te kort is voor een tikfout. */
  const stam = new Map<string, Sleutel>();
  for (const k of kandidaten) {
    for (const vorm of k.namen) {
      const sleutel = letters(vorm);
      if (!sleutel) continue;
      const s = { sleutel, cijfers: cijfers(vorm), id: k.id, naam: k.namen[0], vorm };
      if (!exact.has(sleutel)) exact.set(sleutel, s);
      alles.push(s);
      if (IS_EN && tikfout) for (const w of stammenEn(sleutel)) if (!stam.has(w)) stam.set(w, s);
    }
  }
  return {
    zoek(text: string): Treffer {
      const q = letters(text);
      if (!q) return null;
      const hit = exact.get(q) ?? (IS_EN && tikfout && q.length > 2 ? stammenEn(q).map((w) => stam.get(w)).find((k) => k && zelfdeWoord(q, k.sleutel)) : undefined);
      if (hit) return { soort: 'juist', id: hit.id, naam: hit.naam, vorm: hit.vorm };
      const max = !tikfout || q.length < 5 ? 0 : q.length < 8 ? 1 : 2;
      if (max === 0) return null;
      const getallen = cijfers(text);
      // "aples" is een tikfout van "apple" in het meervoud; "chairs" is dat niet van "chain".
      const los = IS_EN && /[^s]s$/.test(q) && q.length > 4 ? q.slice(0, -1) : '';
      const echt = ECHT.has(q) || ECHT.has(los);
      let best = 9;
      let found: Sleutel[] = [];
      for (const k of alles) {
        if (k.cijfers !== getallen || (echt && !zelfdeWoord(q, k.sleutel))) continue;
        const d = los ? Math.min(verschil(q, k.sleutel, max), verschil(enkel(los), enkel(k.sleutel), max)) : verschil(q, k.sleutel, max);
        // Wie zich vergist, heeft de eerste letter meestal wel juist. Twee fouten én een andere
        // eerste letter is gewoon iets anders.
        const ander = k.sleutel[0] !== q[0];
        if (d > max || (ander && d > 1)) continue;
        const rang = d + (ander ? 0.5 : 0);
        if (rang < best) {
          best = rang;
          found = [k];
        } else if (rang === best && !found.some((f) => f.id === k.id)) found.push(k);
      }
      if (found.length === 0 || (found.length > 1 && !gelijk && best > 1)) return null;
      const { id, naam, vorm } = found[0];
      // Liggen er twee even dicht (Titan en Titania), dan kiezen we niet zelf maar vragen we het.
      return { soort: best === 1 && (gelijk || found.length === 1) ? 'juist' : 'bijna', id, naam, vorm };
    },
    /** Wat begint met wat je al typte, hoogstens `n`. Pas vanaf drie letters, anders is het spieken. */
    aanvullen(text: string, n = 3): { id: string; naam: string }[] {
      const q = letters(text);
      if (q.length < 3) return [];
      const out: { id: string; naam: string }[] = [];
      for (const k of alles) {
        if (k.sleutel.startsWith(q) && !out.some((o) => o.id === k.id)) out.push({ id: k.id, naam: k.naam });
        if (out.length >= n) break;
      }
      return out;
    },
  };
}

export type Zoeker = ReturnType<typeof maakZoeker>;
