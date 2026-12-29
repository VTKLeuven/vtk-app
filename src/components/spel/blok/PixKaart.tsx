import { useMemo } from 'react';
import type { ImageStyle, StyleProp } from 'react-native';

import { kleurKaart, rasterKaart, type KaartStijl, type Raster } from '../../../spel/blok/kaartbeeld';
import type { Projectie } from '../../../spel/landen/kaart';
import { Pix } from './Pix';

let volgnr = 0;
const nieuwNr = () => {
  volgnr += 1;
  return volgnr;
};
/** De wereld in blokjes, over een vak van `w` bij `h` punten met projectie `p`. */
export function PixKaart({ p, w, h, px = 2, stijl, style }: { p: Projectie; w: number; h: number; px?: number; stijl: KaartStijl; style?: StyleProp<ImageStyle> }) {
  const [r, nr] = useMemo<[Raster, number]>(() => [rasterKaart(p, w, h, px), nieuwNr()], [p, w, h, px]);
  const s = JSON.stringify(stijl);
  return <Pix id={`kaart${nr}:${s}`} maak={() => kleurKaart(r, stijl)} px={px} style={[{ position: 'absolute', left: 0, top: 0 }, style]} />;
}
