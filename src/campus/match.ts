import type { AppBuilding, AppRoom } from '../api/contract';

/**
 * Welk lokaal er bedoeld wordt met de plaats van een les.
 *
 * Het lessenrooster komt van KU Leuven via Burgieclan en kent onze lokalen niet:
 * het geeft een vrije tekst, zoals "200K 00.06" of "Aula Rosalind Franklin
 * (200K 00.06)". Hier wordt die tekst gelegd naast wat de lokalenzoeker kent.
 * Dat is opzoeken, geen regel die iets beslist: wat er gevonden wordt, opent
 * enkel de kaart.
 *
 * **Een lokaal telt pas met zijn gebouw erbij.** Een lokaalnummer alleen
 * ("00.06") bestaat in vijf gebouwen tegelijk, en het label van een lokaal in een
 * gebouw zonder korte code is net dat nummer (zie de route `lokalen` op de site).
 * Liever enkel het gebouw tonen dan met zekerheid het verkeerde lokaal.
 */

/** De naam waaronder `lokalen.tsx` de lokalen ophaalt en in de leescache zet. */
export const ROOMS_RESOURCE = 'lokalen';

export type Place = { building: AppBuilding; room: AppRoom | null };

/** De woorden van een plaats, zonder haakjes, komma's of streepjes ertussen. */
function words(text: string): Set<string> {
  return new Set(text.toLowerCase().split(/[\s,;:()[\]/|\-–]+/).filter(Boolean));
}

/** Kleine letters, punten, spaties en streepjes weg. Zelfde regel als de zoekfunctie. */
function squash(text: string): string {
  return text.toLowerCase().replace(/[\s._-]/g, '');
}

/**
 * Of de tekst een gebouw noemt: de korte code als los woord ("200K"), of de naam
 * ergens in de tekst ("Quadrivium"). Een naam van minder dan vijf tekens zit te
 * snel per toeval in een andere naam.
 */
function names(building: AppBuilding, found: Set<string>, flat: string): 'code' | 'name' | null {
  const short = building.shortCode?.toLowerCase();
  if (short && found.has(short)) return 'code';
  const name = squash(building.name);
  return name.length >= 5 && flat.includes(name) ? 'name' : null;
}

export function placeFor(location: string | null | undefined, buildings: AppBuilding[]): Place | null {
  const text = location?.trim();
  if (!text) return null;
  const found = words(text);
  const flat = squash(text);

  // 1. Gebouw en lokaal samen. Als losse woorden in welke volgorde ook, of aan
  //    elkaar geschreven ("200K00.06"); bij dat laatste wint het langste nummer,
  //    zodat "200C 00.101" niet op 00.10 uitkomt.
  let best: Place | null = null;
  let bestScore = 0;
  for (const building of buildings) {
    const named = names(building, found, flat);
    const short = building.shortCode?.toLowerCase();
    for (const room of building.rooms) {
      if (!room.code) continue;
      const code = room.code.toLowerCase();
      const joined = short ? squash(`${short}${code}`) : null;
      const score =
        named === 'code' && found.has(code)
          ? 1000
          : named === 'name' && found.has(code)
            ? 500
            : joined && flat.includes(joined)
              ? joined.length
              : 0;
      if (score > bestScore) {
        best = { building, room };
        bestScore = score;
      }
    }
  }
  if (best) return best;

  // 2. Enkel het gebouw. Een korte code gaat voor op een naam.
  const byCode = buildings.find((building) => names(building, found, flat) === 'code');
  if (byCode) return { building: byCode, room: null };
  const byName = buildings.find((building) => names(building, found, flat) === 'name');
  return byName ? { building: byName, room: null } : null;
}
