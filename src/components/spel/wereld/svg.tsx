import { Circle, Line, Rect, Text as SvgText } from 'react-native-svg';

import { FONTS } from '../../../theme/tokens';

/** Kleine bouwstenen voor de tekeningen van de spelletjes: korter dan telkens elke eigenschap. */

export function R({ x, y, w, h, c, r = 0, o }: { x: number; y: number; w: number; h: number; c: string; r?: number; o?: number }) {
  return <Rect x={x} y={y} width={Math.max(0, w)} height={Math.max(0, h)} rx={r} ry={r} fill={c} opacity={o} />;
}

export function C({ x, y, r, c, o }: { x: number; y: number; r: number; c: string; o?: number }) {
  return <Circle cx={x} cy={y} r={r} fill={c} opacity={o} />;
}

export function L({ x1, y1, x2, y2, c, w = 2, o }: { x1: number; y1: number; x2: number; y2: number; c: string; w?: number; o?: number }) {
  return <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={w} strokeLinecap="round" opacity={o} />;
}

export function T({ x, y, s, c, children, a = 'middle' }: { x: number; y: number; s: number; c: string; children: string; a?: 'start' | 'middle' | 'end' }) {
  return (
    <SvgText x={x} y={y} fontSize={s} fontFamily={FONTS.bold} fill={c} textAnchor={a}>
      {children}
    </SvgText>
  );
}

/** Een kleur lichter (`f` boven nul) of donkerder. */
export function shade(hex: string, f: number): string {
  const parts = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `#${parts.map((v) => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))).toString(16).padStart(2, '0')).join('')}`;
}

/** Een letter die in de breedte past: ongeveer 0,6 van haar grootte per teken (Inter vet). */
export function fitText(text: string, width: number, max: number, per = 0.6): number {
  return Math.floor(Math.min(max, width / Math.max(1, text.length * per)));
}
