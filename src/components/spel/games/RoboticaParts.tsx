import { createContext, memo, useContext, useMemo, type ReactNode } from 'react';
import { G as SvgG, Path as SvgPath, Text as SvgText } from 'react-native-svg';

import { gelijnd, gevuld, keer, NIETS, ovaal, padPunten, rechthoek, rijen, vloerNaden, type Matrix } from '../../../spel/blok/puzzels';
import { mix, shade } from '../../../spel/blok/blok';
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

// ── Vormen uit blokjes ────────────────────────────────────────────────────────

/**
 * Dezelfde vormen als in `react-native-svg`, maar op een raster van `BLOKJE` groot, met een lichte
 * bovenrand en een donkere onderrand. Een draaiing schuift niet het beeld maar de punten, dus ook een
 * scheve arm of een rollend wiel ligt netjes op het raster van de hele tekening.
 */
const BLOKJE = 2;
const Plaats = createContext<Matrix>(NIETS);
type Verf = { fill?: string; stroke?: string; strokeWidth?: number; strokeDasharray?: string; strokeLinecap?: string; strokeLinejoin?: string; opacity?: number };

export function G({ transform, opacity, children }: { transform?: string; opacity?: number; children?: ReactNode }) {
  const m = useContext(Plaats);
  const nieuw = useMemo(() => (transform ? keer(m, transform) : m), [m, transform]);
  const binnen = transform ? <Plaats.Provider value={nieuw}>{children}</Plaats.Provider> : children;
  return opacity === undefined || opacity >= 1 ? <>{binnen}</> : <SvgG opacity={opacity}>{binnen}</SvgG>;
}

/** `vorm` is een tekst waar de punten uit volgen, zodat een stilstaande vorm maar een keer berekend wordt. */
const Vorm = memo(function Vorm({ d, open, fill, stroke, strokeWidth = 1, strokeDasharray, strokeLinecap, opacity }: Verf & { d: string; open?: boolean }) {
  const m = useContext(Plaats);
  const delen = useMemo(() => {
    const vormen = padPunten(d);
    const uit: { kleur: string; d: string; licht: string; donker: string }[] = [];
    if (fill && fill !== 'none' && !open) uit.push({ kleur: fill, ...rijen(gevuld(vormen.map((v) => v.pts), m, BLOKJE), BLOKJE, true) });
    if (stroke && stroke !== 'none') {
      const streep = strokeDasharray ? strokeDasharray.split(/[\s,]+/).map(Number) : null;
      const alles = new Set<number>();
      for (const v of vormen) gelijnd(v.dicht ? [...v.pts, v.pts[0]] : v.pts, m, BLOKJE, strokeWidth, strokeLinecap === 'round', streep).forEach((k) => alles.add(k));
      uit.push({ kleur: stroke, ...rijen(alles, BLOKJE, strokeWidth >= 5 && !streep) });
    }
    return uit;
  }, [d, open, fill, stroke, strokeWidth, strokeDasharray, strokeLinecap, m]);
  return (
    <>
      {delen.map((v, i) => (v.d ? (
        <SvgG key={i} opacity={opacity}>
          <SvgPath d={v.d} fill={v.kleur} />
          {v.licht ? <SvgPath d={v.licht} fill={mix(v.kleur, '#FFFFFF', 0.32)} /> : null}
          {v.donker ? <SvgPath d={v.donker} fill={shade(v.kleur, 0.72)} /> : null}
        </SvgG>
      ) : null))}
    </>
  );
});
const alsPad = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join('L')}Z`;

export function Rect({ x = 0, y = 0, width, height, rx = 0, ...verf }: Verf & { x?: number; y?: number; width: number; height: number; rx?: number }) {
  return width > 0 && height > 0 ? <Vorm d={alsPad(rechthoek(x, y, width, height, rx))} {...verf} /> : null;
}
export function Ellipse({ cx, cy, rx, ry, ...verf }: Verf & { cx: number; cy: number; rx: number; ry: number }) {
  // Nooit kleiner dan een blokje: anders verdwijnt een oogje tussen twee rijen.
  const [a, b] = [Math.max(1.15, rx), Math.max(1.15, ry)];
  return <Vorm d={alsPad(ovaal(cx, cy, a, b))} {...verf} />;
}
export function Circle({ r, ...rest }: Verf & { cx: number; cy: number; r: number }) {
  return <Ellipse rx={r} ry={r} {...rest} />;
}
export function Line({ x1, y1, x2, y2, ...verf }: Verf & { x1: number; y1: number; x2: number; y2: number }) {
  return <Vorm open d={`M${x1.toFixed(2)},${y1.toFixed(2)}L${x2.toFixed(2)},${y2.toFixed(2)}`} {...verf} />;
}
export function Polyline({ points, ...verf }: Verf & { points: string }) {
  return points ? <Vorm open d={`M${points.trim().split(/\s+/).join('L')}`} {...verf} /> : null;
}
export const Path = Vorm;

/** Het ruitjesblad van vroeger: de muur van het lab achter het beeld heeft nu haar eigen panelen. */
export function Grid(_: { step: number; color: string; opacity?: number }) {
  return null;
}

/** Een stukje muur van twaalf op tien: drie rijen bakstenen met witte voegen, recht op het raster. */
export function Muurtje({ x, y }: { x: number; y: number }) {
  const [a, b] = [Math.round(x / BLOKJE) * BLOKJE, Math.round(y / BLOKJE) * BLOKJE];
  const steen = (dx: number, dy: number, w: number) => `M${a + dx},${b + dy}h${w}v2h${-w}z`;
  return (
    <SvgG>
      <SvgPath d={`M${a - 6},${b - 4}h12v10h-12z`} fill={PIXEL.white} />
      <SvgPath d={steen(-6, -4, 6) + steen(2, -4, 4) + steen(-6, 0, 2) + steen(-2, 0, 6) + steen(-6, 4, 6) + steen(2, 4, 4)} fill={PIXEL.brick} />
    </SvgG>
  );
}

/** De vloer van het lab: houten planken of stalen platen, met naden. */
export const Vloer = memo(function Vloer({ y, soort }: { y: number; soort: 'hout' | 'staal' }) {
  const kleur = soort === 'hout' ? PIXEL.wood : PIXEL.steel;
  const naden = vloerNaden(soort, 0, y, SCENE_W, SCENE_H - y, BLOKJE);
  return (
    <SvgG>
      <SvgPath d={`M0,${y}h${SCENE_W}V${SCENE_H}H0z`} fill={kleur} />
      <SvgPath d={naden.donker} fill={shade(kleur, 0.84)} />
      <SvgPath d={naden.licht} fill={mix(kleur, '#FFFFFF', 0.22)} />
    </SvgG>
  );
});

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
