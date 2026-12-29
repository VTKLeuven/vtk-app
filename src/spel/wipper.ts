import { t } from '../i18n';
import type { Rng } from './random';

export type Gast = { hoed: 0 | 1 | 2; bril: boolean; trui: number; broek: number; haar: number; baard: boolean; pint: boolean; tas: boolean };
export type Regel = { id: string; t: string; ok: (g: Gast) => boolean; graad: 1 | 2 | 3 };

const hoofd = (g: Gast) => g.hoed > 0;
const R = (graad: 1 | 2 | 3, id: string, tekst: string, ok: (g: Gast) => boolean): Regel => ({ graad, id, t: tekst, ok });
export const REGELS: Regel[] = [
  R(1, 'bril', t('Enkel met bril', 'Glasses only'), (g) => g.bril),
  R(1, 'geenbril', t('Geen brillen', 'No glasses'), (g) => !g.bril),
  R(1, 'hoofd', t('Je moet iets op je hoofd hebben', 'You need something on your head'), hoofd),
  R(1, 'geenhoofd', t('Niks op je hoofd', 'Nothing on your head'), (g) => !hoofd(g)),
  R(1, 'baard', t('Enkel met baard', 'Beards only'), (g) => g.baard),
  R(1, 'pint', t('Geen eigen drank mee naar binnen', 'No bringing your own drink'), (g) => !g.pint),
  R(1, 'tas', t('Geen tassen', 'No bags'), (g) => !g.tas),
  R(2, 'trui1', t('Rode of gele trui', 'Red or yellow jumper'), (g) => g.trui === 0 || g.trui === 3),
  R(2, 'trui2', t('Blauwe of groene trui', 'Blue or green jumper'), (g) => g.trui === 1 || g.trui === 2),
  R(2, 'broek1', t('Blauwe of groene broek', 'Blue or green trousers'), (g) => g.broek === 1 || g.broek === 2),
  R(2, 'pet', t('Geen petten, mutsen mogen wel', 'No caps, beanies are fine'), (g) => g.hoed !== 1),
  R(2, 'handen', t('Je handen moeten leeg zijn', 'Your hands have to be empty'), (g) => !g.pint && !g.tas),
  R(2, 'gezicht', t('Bril of baard, minstens één van de twee', 'Glasses or a beard, at least one of the two'), (g) => g.bril || g.baard),
  R(2, 'rood', t('Niks roods aan', 'No wearing red'), (g) => g.trui !== 0 && g.broek !== 0),
  R(3, 'zelfde', t('Trui en broek in dezelfde kleur', 'Jumper and trousers in the same colour'), (g) => g.trui === g.broek),
  R(3, 'nietbeide', t('Precies één van de twee: een pint of een tas', 'Exactly one of the two: a pint or a bag'), (g) => g.pint !== g.tas),
  R(3, 'brilhoed', t('Bril én iets op je hoofd', 'Glasses and something on your head'), (g) => g.bril && hoofd(g)),
  R(3, 'twee', t('Hoogstens twee van deze: bril, baard, hoofddeksel, pint, tas', 'At most two of these: glasses, beard, hat, pint, bag'), (g) => [g.bril, g.baard, hoofd(g), g.pint, g.tas].filter(Boolean).length <= 2),
  R(3, 'baardpint', t('Wie een baard heeft, moet een pint bijhebben', 'If you have a beard, you must have a pint'), (g) => !g.baard || g.pint),
  R(3, 'gelijk', t('Een bril mag enkel samen met een blauwe of groene trui', 'Glasses only with a blue or green jumper'), (g) => !g.bril || g.trui === 1 || g.trui === 2),
];

const gast = (rng: Rng): Gast => {
  const trui = rng.int(0, 3);
  return { hoed: (rng.next() < 0.5 ? 0 : rng.int(1, 2)) as Gast['hoed'], bril: rng.next() < 0.5, trui, broek: rng.next() < 0.35 ? trui : rng.int(0, 3), haar: rng.int(0, 3), baard: rng.next() < 0.45, pint: rng.next() < 0.45, tas: rng.next() < 0.45 };
};

/**
 * De rij voor de deur: zes voorbeelden en dan `n` gasten, half binnen en half buiten. Elke gast
 * is gekozen omdat hij veel andere regels uitsluit, zodat je de regel echt kan vinden.
 */
export function maakRij(rng: Rng, regel: Regel, n: number): { voorbeelden: Gast[]; gasten: Gast[] } {
  let over = REGELS.filter((r) => r.id !== regel.id);
  const kies = (binnen: boolean) => {
    let best = gast(rng);
    let score = -1;
    for (let i = 0; i < 40; i += 1) {
      const g = gast(rng);
      if (regel.ok(g) !== binnen) continue;
      const s = over.filter((r) => r.ok(g) !== binnen).length + rng.next();
      if (s > score) {
        score = s;
        best = g;
      }
    }
    over = over.filter((r) => r.ok(best) === binnen);
    return best;
  };
  const voorbeelden = [true, false, true, false, true, false].map(kies);
  const gasten = rng.shuffle(Array.from({ length: n }, (_, i) => i % 2 === 0)).map(kies);
  return { voorbeelden, gasten };
}
