import { IS_EN, t } from '../i18n';
import { BEKEND, km, land, LANDEN, LEUVEN, metLidwoord, vlagPixels, type Land } from './landen/landen';
import { letters } from './landen/antwoord';

/** Een opdracht van "Zo ver mogelijk": `v` komt na "Een land", `nee` zegt waarom een land niet past. */
export type Voorwaarde = { id: string; v: string; kan: (l: Land) => boolean; nee: (l: Land) => string };

const eerste = (n: string) => n.normalize('NFD')[0].toUpperCase();
/** De naam zoals ze in een zin komt: in het Nederlands zonder lidwoord, in het Engels "the Netherlands". */
const N = (l: Land) => (IS_EN ? metLidwoord(l.c, true) : l.n);
const n = (l: Land) => (IS_EN ? metLidwoord(l.c) : l.n);
/** Met te weinig bekende landen in het Engels: daar vraagt dezelfde plaats in de lijst andere letters. */
const LETTERS_EN: Record<string, string> = { K: 'JK', V: 'U', Z: 'VZ' };
const metEen = (k: string) => `${'AEFHILMNORSX'.includes(k) ? 'an' : 'a'} ${k}`;
const begint = (k: string): Voorwaarde => {
  const ks = [...(IS_EN ? (LETTERS_EN[k] ?? k) : k)];
  const en = ks.map(metEen).join(' or ');
  return { id: `b${k}`, v: t(`dat begint met een ${k}`, `that starts with ${en}`), kan: (l) => ks.includes(eerste(l.n)), nee: (l) => t(`${l.n} begint niet met een ${k}.`, `"${l.n}" doesn't start with ${en}.`) };
};
const taal = (code: string, nl: string, en: string): Voorwaarde => ({ id: `t${code}`, v: t(`waar ${nl} een officiële taal is`, `where ${en} is an official language`), kan: (l) => l.talen.includes(code), nee: (l) => t(`${nl} is geen officiële taal in ${l.n}.`, `${en} isn't an official language in ${n(l)}.`) });

/** Welk deel van de vlag een kleur heeft. */
function kleur(c: string, wat: (r: number, g: number, b: number) => boolean): number {
  const p = vlagPixels(c);
  return p.filter(([r, g, b]) => wat(r, g, b)).length / p.length;
}
const rood = (l: Land) => kleur(l.c, (r, g, b) => r > 120 && g < 90 && b < 100 && r > 1.6 * Math.max(g, b));
const groen = (l: Land) => kleur(l.c, (r, g, b) => g > 60 && g > 1.25 * r && g > 1.15 * b);
const blauw = (l: Land) => kleur(l.c, (r, g, b) => b > 70 && b > 1.25 * r && b > g * 1.05);

const heeft = (naam: string, k: string) => letters(naam).includes(k);
const keerBe = (l: Land) => (l.km2 / 30528).toFixed(l.km2 > 305280 ? 0 : 1).replace('.', t(',', '.'));
export const VOORWAARDEN: Voorwaarde[] = [
  ...'ABCEGIKLMNPSTVZ'.split('').map(begint),
  taal('eng', 'Engels', 'English'),
  taal('fra', 'Frans', 'French'),
  taal('spa', 'Spaans', 'Spanish'),
  taal('ara', 'Arabisch', 'Arabic'),
  taal('por', 'Portugees', 'Portuguese'),
  { id: 'geenzee', v: t('zonder zee', 'without a coast'), kan: (l) => !l.aanZee, nee: (l) => t(`${l.n} ligt aan zee.`, `${N(l)} has a coast.`) },
  { id: 'geenburen', v: t('dat over land aan geen enkel ander land grenst', 'with no land border at all'), kan: (l) => l.buren.length === 0, nee: (l) => t(`${l.n} heeft wel een buurland: ${land(l.buren[0]).n}.`, `${N(l)} does have a neighbour: ${n(land(l.buren[0]))}.`) },
  { id: 'eenbuur', v: t('met maar één buurland', 'with just one neighbour'), kan: (l) => l.buren.length === 1, nee: (l) => (l.buren.length ? t(`${l.n} heeft ${l.buren.length} buurlanden.`, `${N(l)} has ${l.buren.length} neighbours.`) : t(`${l.n} heeft er geen enkel.`, `${N(l)} doesn't have any.`)) },
  { id: 'veelburen', v: t('met minstens zes buurlanden', 'with at least six neighbours'), kan: (l) => l.buren.length >= 6, nee: (l) => t(`${l.n} heeft er maar ${l.buren.length}.`, `${N(l)} only has ${l.buren.length}.`) },
  { id: 'klein', v: t('dat kleiner is dan België', 'that is smaller than Belgium'), kan: (l) => l.km2 < 30528, nee: (l) => t(`${l.n} is groter dan België.`, `${N(l)} is bigger than Belgium.`) },
  { id: 'groot', v: t('dat minstens dertig keer groter is dan België', 'at least thirty times the size of Belgium'), kan: (l) => l.km2 >= 30528 * 30, nee: (l) => t(`${l.n} is maar ${keerBe(l)} keer België.`, `${N(l)} is only ${keerBe(l)} times Belgium.`) },
  { id: 'weinig', v: t('met minder dan een miljoen inwoners', 'with fewer than a million people'), kan: (l) => l.inwoners < 1e6, nee: (l) => t(`In ${l.n} wonen meer dan een miljoen mensen.`, `More than a million people live in ${n(l)}.`) },
  { id: 'veel', v: t('met meer dan vijftig miljoen inwoners', 'with more than fifty million people'), kan: (l) => l.inwoners > 5e7, nee: (l) => t(`In ${l.n} wonen minder dan vijftig miljoen mensen.`, `Fewer than fifty million people live in ${n(l)}.`) },
  { id: 'minder', v: t('met minder inwoners dan België', 'with fewer people than Belgium'), kan: (l) => l.inwoners < land('BE').inwoners, nee: (l) => t(`In ${l.n} wonen meer mensen dan in België.`, `${N(l)} has more people than Belgium.`) },
  { id: 'bos', v: t('waarvan meer dan de helft bos is', 'that is more than half forest'), kan: (l) => (l.x.bos ?? 0) > 50, nee: (l) => t(`${l.n} is geen half bos.`, `${N(l)} isn't even half forest.`) },
  { id: 'land', v: t('dat eindigt op "land"', 'that ends in "land"'), kan: (l) => letters(l.n).endsWith('land'), nee: (l) => t(`${l.n} eindigt niet op "land".`, `"${l.n}" doesn't end in "land".`) },
  { id: 'kort', v: t('met hoogstens vijf letters', 'with five letters at most'), kan: (l) => letters(l.n).length <= 5, nee: (l) => t(`${l.n} heeft meer dan vijf letters.`, `"${l.n}" has more than five letters.`) },
  { id: 'lang', v: t('met minstens elf letters', 'with at least eleven letters'), kan: (l) => letters(l.n).length >= 11, nee: (l) => t(`${l.n} heeft er maar ${letters(l.n).length}.`, `"${l.n}" only has ${letters(l.n).length}.`) },
  { id: 'zondera', v: t('zonder de letter A', 'without the letter A'), kan: (l) => !heeft(l.n, 'a'), nee: (l) => t(`Er zit een A in ${l.n}.`, `There's an A in "${l.n}".`) },
  { id: 'metoo', v: t('met een O in de naam', 'with an O in its name'), kan: (l) => heeft(l.n, 'o'), nee: (l) => t(`Er zit geen O in ${l.n}.`, `There's no O in "${l.n}".`) },
  { id: 'metk', v: t('met een K in de naam', 'with a K in its name'), kan: (l) => heeft(l.n, 'k'), nee: (l) => t(`Er zit geen K in ${l.n}.`, `There's no K in "${l.n}".`) },
  { id: 'zuid', v: t('met de hoofdstad onder de evenaar', 'with its capital below the equator'), kan: (l) => l.plek[0] < 0, nee: (l) => t(`De hoofdstad van ${l.n} ligt boven de evenaar.`, `The capital of ${n(l)} is above the equator.`) },
  { id: 'zonderrood', v: t('zonder rood in de vlag', 'without red in its flag'), kan: (l) => rood(l) < 0.002, nee: (l) => t(`Er zit wel rood in de vlag van ${l.n}.`, `There is red in the flag of ${n(l)}.`) },
  { id: 'metgroen', v: t('met een flink stuk groen in de vlag', 'with a good chunk of green in its flag'), kan: (l) => groen(l) > 0.12, nee: (l) => t(`${l.n} heeft geen of bijna geen groen in de vlag.`, `${N(l)} has little or no green in its flag.`) },
  { id: 'metblauw', v: t('met een flink stuk blauw in de vlag', 'with a good chunk of blue in its flag'), kan: (l) => blauw(l) > 0.12, nee: (l) => t(`${l.n} heeft geen of bijna geen blauw in de vlag.`, `${N(l)} has little or no blue in its flag.`) },
  { id: 'jong', v: t('waar vrouwen gemiddeld meer dan drie kinderen krijgen', 'where women have more than three children on average'), kan: (l) => (l.x.kind ?? 0) > 3, nee: (l) => t(`In ${l.n} zijn het er minder dan drie.`, `In ${n(l)} it's fewer than three.`) },
  { id: 'oud', v: t('waar mensen gemiddeld ouder dan 80 worden', 'where people live past 80 on average'), kan: (l) => (l.x.leef ?? 0) > 80, nee: (l) => t(`In ${l.n} is dat iets onder de 80.`, `In ${n(l)} it's just under 80.`) },
];

export const afstand = (l: Land) => km(LEUVEN, l.plek);
export const oplossingen = (v: Voorwaarde) => LANDEN.filter(v.kan).sort((a, b) => afstand(b) - afstand(a));
export const bekendeOplossingen = (v: Voorwaarde) => oplossingen(v).filter((l) => BEKEND.includes(l.c));
