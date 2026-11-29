import { createLucideIcon } from 'lucide-react-native';

/**
 * Een broodje: een half stokbrood met twee kerven, sla en een platte onderkant.
 *
 * Lucide heeft geen brood of stokbrood, en zijn `Sandwich` is een driehoekige
 * boterham met een spits dak die op het huisje van Home leek (eind november
 * 2026). Dit is de enige eigen tekening in de app; ze is gemaakt met de fabriek
 * van lucide zelf, op hetzelfde raster van 24, met dezelfde lijndikte en ronde
 * uiteinden, en ze neemt dezelfde props (`color`, `size`, `strokeWidth`,
 * `fill`), zodat ze overal kan staan waar een lucide-icoon staat.
 */
export const Broodje = createLucideIcon('broodje', [
  // De bovenkant van het stokbrood.
  ['path', { d: 'M3 11C3 8 5.5 6 9 6h6c3.5 0 6 2 6 5z', key: 'bovenkant' }],
  // Twee kerven in de korst.
  ['path', { d: 'm9 9 1.5-1.5', key: 'kerf-1' }],
  ['path', { d: 'm13.5 9 1.5-1.5', key: 'kerf-2' }],
  // De sla die uitsteekt.
  [
    'path',
    {
      d: 'M2 14.5c1.25 0 1.25-1 2.5-1s1.25 1 2.5 1 1.25-1 2.5-1 1.25 1 2.5 1 1.25-1 2.5-1 1.25 1 2.5 1 1.25-1 2.5-1 1.25 1 2.5 1',
      key: 'sla',
    },
  ],
  // De onderkant.
  ['path', { d: 'M4.5 17h15a1.5 1.5 0 0 1 1.5 1.5 2 2 0 0 1-2 2H5a2 2 0 0 1-2-2 1.5 1.5 0 0 1 1.5-1.5z', key: 'onderkant' }],
]);
