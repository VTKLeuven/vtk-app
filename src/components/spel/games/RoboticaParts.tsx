import { G, Line, Rect, Text as SvgText } from 'react-native-svg';

import { FONTS, PIXEL } from '../../../theme/tokens';

/** Wat de scènes van Robotdokter delen: het vak, de inkt en een paar onderdelen. */

export const SCENE_W = 320;
export const SCENE_H = 180;
/** Zo hoog is de meetstrook onder het beeld minstens. */
export const STRIP_H = 58;
export const INK = PIXEL.ink;
/** Iets trager dan echt: zo zie je wat er gebeurt. */
export const SPEED = 0.9;
/** De pauze tussen twee keer dezelfde simulatie in een lus. */
export const PAUSE = 1.1;

export const deg = (rad: number) => (rad * 180) / Math.PI;
export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const at = (series: number[], k: number) => series[clamp(k, 0, series.length - 1)];

/** Een rasterpatroon op de achtergrond, zoals een werkblad. */
export function Grid({ step, color, opacity = 0.5 }: { step: number; color: string; opacity?: number }) {
  const lines = [];
  for (let x = step; x < SCENE_W; x += step) lines.push(<Line key={`x${x}`} x1={x} y1={0} x2={x} y2={SCENE_H} stroke={color} strokeWidth={1} opacity={opacity} />);
  for (let y = step; y < SCENE_H; y += step) lines.push(<Line key={`y${y}`} x1={0} y1={y} x2={SCENE_W} y2={y} stroke={color} strokeWidth={1} opacity={opacity} />);
  return <G>{lines}</G>;
}

/** Een vonk: vier stralen, bij een botsing. */
export function Spark({ x, y, size, color = PIXEL.orange }: { x: number; y: number; size: number; color?: string }) {
  return (
    <G>
      {[0, 45, 90, 135].map((angle) => {
        const rad = (angle * Math.PI) / 180;
        return (
          <Line
            key={angle}
            x1={x - Math.cos(rad) * size}
            y1={y - Math.sin(rad) * size}
            x2={x + Math.cos(rad) * size}
            y2={y + Math.sin(rad) * size}
            stroke={angle % 90 === 0 ? color : PIXEL.yellow}
            strokeWidth={3}
            strokeLinecap="round"
          />
        );
      })}
    </G>
  );
}

/** Een staafmeter rechts in beeld: wat de motor geeft, de stroom, de integrator. */
export function Meter({ x, label, value, color, blink }: { x: number; label: string; value: number; color: string; blink: number | null }) {
  const top = 30;
  const height = 112;
  const fill = clamp(value, 0, 1) * height;
  const on = blink === null || Math.floor(blink * 6) % 2 === 0;
  return (
    <G>
      <SvgText x={x + 8} y={top - 8} fontSize={10} fontFamily={FONTS.bold} fill={INK} textAnchor="middle">
        {label}
      </SvgText>
      <Rect x={x} y={top} width={16} height={height} rx={4} fill={PIXEL.white} />
      <Rect x={x + 3} y={top + height - fill + (fill > 3 ? 3 : 0)} width={10} height={Math.max(0, fill - 6)} rx={2} fill={color} opacity={on ? 1 : 0.45} />
      {blink !== null && on ? (
        <SvgText x={x + 8} y={top + height + 14} fontSize={9} fontFamily={FONTS.bold} fill={PIXEL.red} textAnchor="middle">
          MAX
        </SvgText>
      ) : null}
    </G>
  );
}
