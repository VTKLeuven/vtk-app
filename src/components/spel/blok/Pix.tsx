import { memo, useMemo, useState } from 'react';
import { Image, PixelRatio, StyleSheet, View, type ImageStyle, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';

import { blokPng } from '../../../spel/blok/png';
import type { Picture } from '../../../spel/blok/blok';

/** Beelden van blokjes op het scherm, scherp op elk toestel: elke pixel is een heel aantal schermpixels. */
type Beeld = { uri: string; w: number; h: number };
const winkel = new Map<string, Beeld>();
const VOL = 260;

export function beeld(id: string, maak: () => Picture, px: number): Beeld {
  const sleutel = `${id}@${px}`;
  const al = winkel.get(sleutel);
  if (al) return al;
  const im = maak();
  const uit = { uri: blokPng(im, Math.max(1, Math.round(px * PixelRatio.get()))), w: im.w, h: im.h };
  if (winkel.size > VOL) winkel.delete(winkel.keys().next().value as string);
  winkel.set(sleutel, uit);
  return uit;
}

/** Een ding van blokjes. `id` moet alles dragen waar de tekening van afhangt. */
export const Pix = memo(function Pix({ id, maak, px = 3, spiegel, style }: { id: string; maak: () => Picture; px?: number; spiegel?: boolean; style?: StyleProp<ImageStyle> }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const b = useMemo(() => beeld(id, maak, px), [id, px]);
  return <Image source={{ uri: b.uri }} accessible={false} style={[{ width: b.w * px, height: b.h * px }, spiegel ? { transform: [{ scaleX: -1 }] } : null, style]} />;
});

/** Zo groot mogelijk in een vak, in hele pixels. */
export function PixPas({ id, maak, w, h, max = 6, min = 1, style }: { id: string; maak: () => Picture; w: number; h: number; max?: number; min?: number; style?: StyleProp<ImageStyle> }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const im = useMemo(() => maak(), [id]);
  const px = Math.max(min, Math.min(max, Math.floor(Math.min(w / im.w, h / im.h) * 2) / 2));
  return <Pix id={id} maak={() => im} px={px} style={style} />;
}

/** Een achtergrond die haar vak vult. */
export function PixDoek({ id, maak, px = 4, style }: { id: string; maak: (w: number, h: number) => Picture; px?: number; style?: StyleProp<ViewStyle> }) {
  const [m, setM] = useState<{ w: number; h: number } | null>(null);
  const meet = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    const [w, h] = [Math.ceil(width / px), Math.ceil(height / px)];
    setM((v) => (v && v.w === w && v.h === h ? v : { w, h }));
  };
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, style]} onLayout={meet}>
      {m && m.w > 0 && m.h > 0 ? <Pix key={`${m.w}x${m.h}`} id={`${id}:${m.w}x${m.h}`} maak={() => maak(m.w, m.h)} px={px} /> : null}
    </View>
  );
}

