import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg from 'react-native-svg';

import { DECOR, Vel } from '../../../../spel/blok/snel';
import { Pix, PixDoek } from '../../blok/Pix';

/** Een tekening in blokjes van `w` bij `h` punten, met de tekst er scherp bovenop. */
export function Tekening({ id, w, h, px = 3, teken, viewBox, children }: { id: string; w: number; h: number; px?: number; teken: (v: Vel) => void; viewBox?: string; children?: ReactNode }) {
  const [b, l] = [Math.floor(w), Math.floor(h)];
  return (
    <View style={{ width: w, height: h }}>
      <Pix
        id={`${id}:${b}x${l}`}
        px={px}
        style={{ position: 'absolute', left: 0, top: 0 }}
        maak={() => {
          const v = new Vel(b, l, px);
          teken(v);
          return v.im;
        }}
      />
      {children ? (
        <Svg width={w} height={h} viewBox={viewBox} style={StyleSheet.absoluteFill}>
          {children}
        </Svg>
      ) : null}
    </View>
  );
}

export function Decor({ game }: { game: string }) {
  const maak = DECOR[game];
  return maak ? <PixDoek id={`decor:${game}`} maak={maak} px={3} /> : null;
}
