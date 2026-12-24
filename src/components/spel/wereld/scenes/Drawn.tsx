import type { ReactNode } from 'react';
import Svg, { ClipPath, Defs, G, Path, Polyline, RadialGradient, Rect, Stop } from 'react-native-svg';

import { GRAPHS, gateDepth, ohmText, type Cell, type LogicNode, type Network } from '../../../../spel/rounds';
import { C, L, R, T, fitText, shade } from '../svg';
import type { SceneProps } from './types';

/**
 * De getekende voorwerpen: de printplaat, de oscilloscoop, de tandwielen, de wip, het
 * weerstandsnetwerk, de takel en de blokkenvorm. Alles schaalt naar de plaats die er is.
 */

// ── Logica: een printplaat ────────────────────────────────────────────────────

const ROW = 58;
const COL = 104;
const CHIP_H = 44;
const IN_X = 30;
const METAL = '#C9D2DC';
const COPPER = '#E9BE5A';

type Placed = { node: LogicNode; x: number; y: number; w: number };

export function BoardBackdrop() {
  // Vaste sporen: het toeval hoort bij de tekening, niet bij het spel.
  const traces = [
    [-20, 118, 90, 40], [250, 160, 60, 70], [40, 214, 70, 30], [210, 260, 90, 60], [-10, 330, 60, 80], [280, 372, 40, 60],
    [60, 430, 120, 30], [-20, 500, 70, 90], [230, 540, 100, 40], [30, 610, 60, 60], [190, 670, 80, 80], [-10, 740, 110, 40], [250, 790, 70, 60],
  ];
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
      {traces.map(([x, y, a, b], index) => (
        <G key={index}>
          <Path d={`M${x},${y} h${a} l18,18 h${b}`} stroke="#12694F" strokeWidth={7} strokeLinecap="round" fill="none" />
          <C x={x} y={y} r={7} c="#12694F" />
        </G>
      ))}
    </Svg>
  );
}

/**
 * Een schakeling van links naar rechts: de ingangen onder elkaar als lampen, elke poort in de
 * kolom van haar diepte, de uitgang rechts. Een poort staat op het midden van haar ingangen, en
 * elke draad eindigt op een pootje. Een draad die een 1 draagt, is niet anders getekend: dat zou
 * het antwoord verklappen.
 */
export function Circuit({ visual, w, h }: SceneProps<'circuit'>) {
  const depth = gateDepth(visual.root);
  const placed: Placed[] = [];
  const wires: { from: Placed; to: Placed; index: number }[] = [];
  let leaf = 0;
  const place = (node: LogicNode, level: number): Placed => {
    if (node.kind === 'in') {
      const spot = { node, x: IN_X, y: 22 + leaf * ROW + ROW / 2, w: 0 };
      leaf += 1;
      placed.push(spot);
      return spot;
    }
    const children = node.inputs.map((input) => place(input, level + 1));
    const y = children.reduce((sum, child) => sum + child.y, 0) / children.length;
    const gw = node.gate === 'NOT' ? 52 : 62;
    const spot = { node, x: 88 + (depth - 1 - level) * COL + (62 - gw) / 2, y, w: gw };
    placed.push(spot);
    children.forEach((child, index) => wires.push({ from: child, to: spot, index }));
    return spot;
  };
  const out = place(visual.root, 0);
  const width = 88 + (depth - 1) * COL + 62 + 78;
  const height = leaf * ROW + 44;
  const pinY = (spot: Placed, index: number) => (spot.node.kind === 'gate' && spot.node.inputs.length > 1 ? spot.y + (index === 0 ? -12 : 12) : spot.y);
  return (
    <Svg width={w} height={h} viewBox={`-12 -8 ${width + 24} ${height + 16}`} preserveAspectRatio="xMidYMid meet">
      <R x={-6} y={4} w={width + 12} h={height} c="#083C2D" r={24} />
      <R x={-6} y={-2} w={width + 12} h={height} c="#0A4A38" r={24} />
      <Rect x={-2} y={2} width={width + 4} height={height - 8} rx={20} fill="none" stroke="#1E8A68" strokeWidth={2} />
      {wires.map(({ from, to, index }, number) => {
        const endY = pinY(to, index);
        const bend = to.x - 22 - (index === 0 ? 0 : 8);
        return <Path key={number} d={`M${from.x + from.w},${from.y} H${bend} V${endY} H${to.x}`} fill="none" stroke={COPPER} strokeWidth={5} strokeLinejoin="round" />;
      })}
      <L x1={out.x + out.w} y1={out.y} x2={width - 30} y2={out.y} c={COPPER} w={5} />
      <C x={width - 30} y={out.y} r={25} c={METAL} />
      <C x={width - 30} y={out.y} r={20} c="#5E1F1B" />
      <T x={width - 30} y={out.y + 9} s={25} c="#FFFFFF">
        ?
      </T>
      {placed.map((spot, number) => {
        const { node } = spot;
        if (node.kind === 'in') {
          return (
            <G key={number}>
              {node.value ? <C x={spot.x} y={spot.y} r={28} c="#FFD23F" o={0.28} /> : null}
              <C x={spot.x} y={spot.y} r={22} c={METAL} />
              <C x={spot.x} y={spot.y} r={18} c={node.value ? '#FFD23F' : '#33404F'} />
              <T x={spot.x} y={spot.y + 8} s={22} c={node.value ? '#1D2742' : '#FFFFFF'}>
                {String(node.value)}
              </T>
            </G>
          );
        }
        return (
          <G key={number}>
            {node.inputs.map((_, index) => (
              <R key={index} x={spot.x - 9} y={pinY(spot, index) - 4} w={12} h={8} c={METAL} r={2} />
            ))}
            <R x={spot.x + spot.w - 3} y={spot.y - 4} w={12} h={8} c={METAL} r={2} />
            <R x={spot.x} y={spot.y - CHIP_H / 2} w={spot.w} h={CHIP_H} c="#1B2130" r={7} />
            <R x={spot.x} y={spot.y - CHIP_H / 2} w={spot.w} h={6} c="#39435A" r={3} />
            <T x={spot.x + spot.w / 2} y={spot.y + 7} s={node.gate.length > 3 ? 16 : 18} c="#FFFFFF">
              {node.gate}
            </T>
          </G>
        );
      })}
    </Svg>
  );
}

export function describeCircuit(node: LogicNode): string {
  return node.kind === 'in' ? `${node.name}=${node.value}` : `${node.gate}(${node.inputs.map(describeCircuit).join(', ')})`;
}

// ── Grafieken: een oscilloscoop ───────────────────────────────────────────────

const RANGE = 3;

export function Oscilloscope({ visual, w, h }: SceneProps<'graph'>) {
  const side = Math.min(w - 28, h - 26, 430);
  const x = (w - side) / 2;
  const y = (h - side) / 2 - 2;
  const sx = x + 24;
  const sy = y + 24;
  const s = side - 48;
  const toX = (value: number) => sx + ((value + RANGE) / (2 * RANGE)) * s;
  const toY = (value: number) => sy + s - ((value + RANGE) / (2 * RANGE)) * s;
  // In stukken: een functie die even niet bestaat (1/x rond 0), breekt de lijn.
  const segments: string[] = [];
  let current: string[] = [];
  let previous = 0;
  for (let step = 0; step <= 240; step += 1) {
    const vx = -RANGE + (step / 240) * 2 * RANGE;
    const vy = GRAPHS[visual.fn].f(vx);
    // Een sprong (tan, de trap) breekt ook.
    const broken = !Number.isFinite(vy) || Math.abs(vy) > RANGE * 1.6 || (current.length > 0 && Math.abs(previous - vy) > RANGE * 0.6);
    if (broken) {
      if (current.length > 1) segments.push(current.join(' '));
      current = [];
    }
    if (!Number.isFinite(vy) || Math.abs(vy) > RANGE * 1.6) continue;
    previous = vy;
    current.push(`${toX(vx).toFixed(1)},${toY(vy).toFixed(1)}`);
  }
  if (current.length > 1) segments.push(current.join(' '));
  return (
    <Svg width={w} height={h}>
      <Defs>
        <RadialGradient id="scherm" cx="50%" cy="50%" r="70%">
          <Stop offset="0" stopColor="#12433A" />
          <Stop offset="1" stopColor="#08231F" />
        </RadialGradient>
        <ClipPath id="glas">
          <Rect x={sx} y={sy} width={s} height={s} rx={14} />
        </ClipPath>
      </Defs>
      <R x={x} y={y + 8} w={side} h={side} c="#8D9388" r={30} />
      <R x={x} y={y} w={side} h={side} c="#E1E4DA" r={30} />
      <R x={x + 13} y={y + 13} w={side - 26} h={side - 26} c="#2B312C" r={22} />
      <Rect x={sx} y={sy} width={s} height={s} rx={14} fill="url(#scherm)" />
      <G clipPath="url(#glas)">
        {[-2, -1, 1, 2].map((tick) => (
          <G key={tick}>
            <L x1={toX(tick)} y1={sy} x2={toX(tick)} y2={sy + s} c="#2B6E5E" w={1.3} />
            <L x1={sx} y1={toY(tick)} x2={sx + s} y2={toY(tick)} c="#2B6E5E" w={1.3} />
          </G>
        ))}
        <L x1={sx} y1={toY(0)} x2={sx + s} y2={toY(0)} c="#9FE8CC" w={2.5} />
        <L x1={toX(0)} y1={sy} x2={toX(0)} y2={sy + s} c="#9FE8CC" w={2.5} />
        {[-2, -1, 1, 2].map((tick) => (
          <G key={tick}>
            <L x1={toX(tick)} y1={toY(0) - 5} x2={toX(tick)} y2={toY(0) + 5} c="#9FE8CC" w={2.5} />
            <L x1={toX(0) - 5} y1={toY(tick)} x2={toX(0) + 5} y2={toY(tick)} c="#9FE8CC" w={2.5} />
          </G>
        ))}
        {segments.map((points, index) => (
          <G key={index}>
            <Polyline points={points} fill="none" stroke="#5CF2A6" strokeWidth={15} opacity={0.18} strokeLinecap="round" strokeLinejoin="round" />
            <Polyline points={points} fill="none" stroke="#7DFFBE" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          </G>
        ))}
      </G>
    </Svg>
  );
}

// ── Tandwielen ────────────────────────────────────────────────────────────────

/** Een tandwiel met zijn echte aantal tanden; `offset` draait het in stappen van een tand. */
function gearPath(cx: number, cy: number, r: number, teeth: number, offset: number): string {
  const m = (2 * r) / teeth;
  const ro = r + m * 0.9;
  const ri = r - m * 1.1;
  const parts: string[] = [];
  for (let index = 0; index < teeth; index += 1) {
    const a = (2 * Math.PI * (index + offset)) / teeth;
    const p = (2 * Math.PI) / teeth;
    for (const [radius, part] of [[ri, -0.32], [ro, -0.16], [ro, 0.16], [ri, 0.32]]) {
      parts.push(`${parts.length ? 'L' : 'M'}${(cx + radius * Math.cos(a + part * p)).toFixed(1)},${(cy + radius * Math.sin(a + part * p)).toFixed(1)}`);
    }
  }
  return `${parts.join('')}Z`;
}

const BRASS = ['#E9EDF2', '#D8A33A', '#C98A5A'];

/**
 * De wielen op ware verhouding: evenveel tanden per centimeter, dus ze grijpen echt in elkaar.
 * Het aantal tanden staat eronder, want op een wiel van tien tanden naast een van zestig is
 * geen plaats.
 */
export function GearTrain({ visual, w, h }: SceneProps<'gears'>) {
  const { teeth, rpm } = visual;
  const total = teeth.reduce((sum, count) => sum + count, 0);
  const biggest = Math.max(...teeth);
  const labels = 108;
  const unit = Math.min((w - 44) / (2 * total), (h - labels - 40) / (2 * biggest), 4.2);
  const cy = (h - labels) / 2 + 6;
  let at = (w - 2 * total * unit) / 2;
  let offset = 0;
  const gears = teeth.map((count, index) => {
    const r = count * unit;
    const cx = at + r;
    at += 2 * r;
    if (index > 0) offset = count / 2 - offset - 0.5;
    return { count, r, cx, offset };
  });
  const last = gears.length - 1;
  const chipY = h - labels + 4;
  const tagY = h - 50;
  // De twee kaartjes met het toerental: onder hun wiel, maar nooit over elkaar of uit beeld.
  const clamp = (x: number, half: number) => Math.max(half + 6, Math.min(w - half - 6, x));
  const speedW = 34 + `${rpm} tpm`.length * 12;
  let firstX = clamp(gears[0].cx, speedW / 2);
  let lastX = clamp(gears[last].cx, 48);
  const missing = speedW / 2 + 48 + 14 - (lastX - firstX);
  if (missing > 0) {
    firstX = clamp(firstX - missing / 2, speedW / 2);
    lastX = clamp(Math.max(lastX + missing / 2, firstX + speedW / 2 + 62), 48);
  }
  return (
    <Svg width={w} height={h}>
      <C x={w / 2} y={cy} r={Math.min(w, h) * 0.54} c="#184A55" />
      <C x={w / 2} y={cy} r={Math.min(w, h) * 0.46} c="#133E48" />
      {gears.map((gear, index) => {
        const color = index === 0 ? BRASS[0] : index === last ? BRASS[1] : BRASS[2];
        const m = (2 * gear.r) / gear.count;
        const inner = gear.r - m * 1.1;
        return (
          <G key={index}>
            <Path d={gearPath(gear.cx, cy + 5, gear.r, gear.count, gear.offset)} fill={shade(color, -0.4)} />
            <Path d={gearPath(gear.cx, cy, gear.r, gear.count, gear.offset)} fill={color} />
            <C x={gear.cx} y={cy} r={inner * 0.88} c={shade(color, 0.16)} />
            <C x={gear.cx} y={cy + 1.5} r={inner * 0.8} c={color} />
            {gear.r > 46
              ? Array.from({ length: 6 }, (_, hole) => (
                  <C key={hole} x={gear.cx + Math.cos((hole * Math.PI) / 3 + 0.4) * inner * 0.52} y={cy + Math.sin((hole * Math.PI) / 3 + 0.4) * inner * 0.52} r={inner * 0.17} c="#0E2E36" />
                ))
              : null}
            <C x={gear.cx} y={cy} r={Math.max(4, inner * 0.22)} c={shade(color, -0.45)} />
            <C x={gear.cx} y={cy} r={Math.max(2, inner * 0.09)} c="#0E2E36" />
            {/* Van het wiel naar zijn aantal tanden. */}
            <L x1={gear.cx} y1={cy + gear.r + m + 5} x2={gear.cx} y2={chipY} c="#7FA9B2" w={2} />
            <R x={gear.cx - 20} y={chipY} w={40} h={30} c="#FFFFFF" r={9} />
            <T x={gear.cx} y={chipY + 21} s={18} c="#133E48">
              {String(gear.count)}
            </T>
          </G>
        );
      })}
      <TurnArrow x={gears[0].cx} y={cy} r={gears[0].r + (2 * gears[0].r) / gears[0].count + 13} />
      <L x1={gears[0].cx} y1={chipY + 30} x2={firstX} y2={tagY + 4} c="#FFD23F" w={3} />
      <L x1={gears[last].cx} y1={chipY + 30} x2={lastX} y2={tagY + 4} c="#FF8A6E" w={3} />
      <R x={firstX - speedW / 2} y={tagY} w={speedW} h={42} c="#FFD23F" r={14} />
      <T x={firstX} y={tagY + 28} s={20} c="#2A2005">
        {`${rpm} tpm`}
      </T>
      <R x={lastX - 48} y={tagY} w={96} h={42} c="#FF8A6E" r={14} />
      <T x={lastX} y={tagY + 28} s={20} c="#3A0E04">
        ? tpm
      </T>
    </Svg>
  );
}

function TurnArrow({ x, y, r }: { x: number; y: number; r: number }) {
  const point = (angle: number, radius = r) => [x + radius * Math.cos(angle), y + radius * Math.sin(angle)];
  const [ax, ay] = point(-2.4);
  const end = -1.0;
  const [bx, by] = point(end);
  const tip = point(end + 12 / r);
  const p1 = point(end, r + 8);
  const p2 = point(end, r - 8);
  return (
    <G>
      <Path d={`M${ax},${ay} A${r},${r} 0 0 1 ${bx},${by}`} stroke="#FFD23F" strokeWidth={5} strokeLinecap="round" fill="none" />
      <Path d={`M${tip.join(',')} L${p1.join(',')} L${p2.join(',')} Z`} fill="#FFD23F" />
    </G>
  );
}

// ── Hefboom ───────────────────────────────────────────────────────────────────

export function Seesaw({ visual, w, h }: SceneProps<'lever'>) {
  const { weight, left, right } = visual;
  const u = Math.min((w - 20) / 13.2, 40);
  const px = w / 2;
  const hang = Math.min(44, h * 0.13);
  const bodyH = Math.min(66, h * 0.24);
  const by = Math.max(74, Math.min(h * 0.42, h - hang - bodyH - 40));
  const lx = px - left * u;
  const rx = px + right * u;
  // Op één meter hangt het gewicht vlak naast de paal: smaller, zodat het ernaast past.
  const width = (distance: number) => Math.min(54, distance === 1 ? 2 * (u - 7) : 54);
  const dim = by - 26;
  return (
    <Svg width={w} height={h}>
      <C x={px} y={by} r={Math.min(w * 0.4, h * 0.5)} c="#F58368" />
      {/* De paal en haar voet, op de grond. */}
      <R x={px - 5} y={by} w={10} h={h - by} c="#1D2742" r={3} />
      <Path d={`M${px - 44},${h} q4,-14 30,-16 h28 q26,2 30,16 z`} fill="#1D2742" />
      <R x={px - 6.4 * u} y={by + 5} w={12.8 * u} h={14} c="#7A4A22" r={7} />
      <R x={px - 6.4 * u} y={by - 5} w={12.8 * u} h={17} c="#FFD9A0" r={7} />
      <R x={px - 6.4 * u} y={by - 5} w={12.8 * u} h={5} c="#FFEBCB" r={3} />
      {Array.from({ length: 13 }, (_, index) => (
        <R key={index} x={px + (index - 6) * u - 1.5} y={by + 1} w={3} h={10} c="#7A4A22" r={1} />
      ))}
      <Path d={`M${px - 11},${by + 26} L${px},${by + 8} L${px + 11},${by + 26} Z`} fill="#FFD23F" />
      {[
        { x: lx, text: String(weight), given: true, ww: width(left) },
        { x: rx, text: '?', given: false, ww: width(right) },
      ].map((side) => {
        const top = by + 14 + hang;
        return (
          <G key={side.text + side.x}>
            <L x1={side.x} y1={by + 12} x2={side.x} y2={top - 6} c="#1D2742" w={3} />
            <Path d={`M${side.x - 8},${top + 3} v-3 a8,8 0 0 1 16,0 v3`} stroke={side.given ? '#2F62C9' : '#7A1F0C'} strokeWidth={5} fill="none" />
            <Rect
              x={side.x - side.ww / 2}
              y={top}
              width={side.ww}
              height={bodyH}
              rx={10}
              fill={side.given ? '#2F62C9' : '#FFF4E6'}
              stroke={side.given ? '#1F479B' : '#7A1F0C'}
              strokeWidth={3}
              strokeDasharray={side.given ? undefined : '6 5'}
            />
            <T x={side.x} y={top + bodyH * (side.given ? 0.48 : 0.7)} s={side.given ? Math.min(24, side.ww * 0.5) : Math.min(36, side.ww * 0.8)} c={side.given ? '#FFFFFF' : '#A32A10'}>
              {side.text}
            </T>
            {side.given ? (
              <T x={side.x} y={top + bodyH * 0.8} s={14} c="#DCE8FF">
                kg
              </T>
            ) : null}
          </G>
        );
      })}
      {[
        { from: lx, to: px, text: `${left} m` },
        { from: px, to: rx, text: `${right} m` },
      ].map((mark, index) => (
        <G key={index}>
          <L x1={mark.from + 2} y1={dim} x2={mark.to - 2} y2={dim} c="#5E1508" w={3} />
          <L x1={mark.from + 1} y1={dim - 8} x2={mark.from + 1} y2={dim + 8} c="#5E1508" w={3} />
          <L x1={mark.to - 1} y1={dim - 8} x2={mark.to - 1} y2={dim + 8} c="#5E1508" w={3} />
          <T x={(mark.from + mark.to) / 2 + (index ? 1 : -1) * (Math.abs(mark.to - mark.from) < 50 ? 8 : 0)} y={dim - 15} s={21} c="#5E1508">
            {mark.text}
          </T>
        </G>
      ))}
    </Svg>
  );
}

// ── Vervangweerstand: een netwerk ─────────────────────────────────────────────

const R_W = 104;
const R_H = 74;
const PAD = 16;
/** De kleurcode, zoals ze echt op zo'n weerstand staat. */
const BAND = ['#1A1A1A', '#7A4420', '#D33A2C', '#F08A24', '#FFD23F', '#3E9B4F', '#2F62C9', '#8A4FC2', '#8C8F96', '#F5F5F5'];
const GOLD = '#C99B2E';

function netSize(node: Network): { w: number; h: number } {
  if (node.kind === 'r') return { w: R_W, h: R_H };
  const sizes = node.parts.map(netSize);
  if (node.kind === 'series') return { w: sizes.reduce((sum, size) => sum + size.w, 0), h: Math.max(...sizes.map((size) => size.h)) };
  return { w: Math.max(...sizes.map((size) => size.w)) + PAD * 2, h: sizes.reduce((sum, size) => sum + size.h, 0) };
}

/** 60 Ω: blauw, zwart, zwart. 6 Ω: blauw, zwart, goud (maal een tiende). Het laatste goud is de tolerantie. */
function bands(ohm: number): string[] {
  return ohm >= 10 ? [BAND[Math.floor(ohm / 10)], BAND[ohm % 10], BAND[0], GOLD] : [BAND[ohm], BAND[0], GOLD, GOLD];
}

/** Tekent een deel met linksboven op (x, y); de draad komt binnen en gaat buiten op halve hoogte. */
function netDraw(node: Network, x: number, y: number, out: ReactNode[]): void {
  const { w, h } = netSize(node);
  const cy = y + h / 2;
  const wire = (x1: number, y1: number, x2: number, y2: number) => out.push(<L key={out.length} x1={x1} y1={y1} x2={x2} y2={y2} c="#FFFFFF" w={4.5} />);
  if (node.kind === 'r') {
    wire(x, cy, x + w, cy);
    const cx = x + w / 2;
    out.push(
      <G key={out.length}>
        <Path
          d={`M${cx - 36},${cy - 15} q4,-4 11,-1 q6,3 10,3 h30 q4,0 10,-3 q7,-3 11,1 v30 q-4,4 -11,1 q-6,-3 -10,-3 h-30 q-4,0 -10,3 q-7,3 -11,-1 z`}
          fill="#EBCB97"
        />
        {bands(node.ohm).map((color, index) => (
          <R key={index} x={cx - 21 + index * 11 + (index === 3 ? 4 : 0)} y={cy - 13} w={6} h={26} c={color} />
        ))}
      </G>,
    );
    out.push(
      <T key={out.length} x={cx} y={cy - 23} s={19} c="#FFFFFF">
        {ohmText(node.ohm)}
      </T>,
    );
    return;
  }
  if (node.kind === 'series') {
    let cx = x;
    for (const part of node.parts) {
      const size = netSize(part);
      netDraw(part, cx, cy - size.h / 2, out);
      cx += size.w;
    }
    return;
  }
  const left = x + PAD;
  const right = x + w - PAD;
  wire(x, cy, left, cy);
  wire(right, cy, x + w, cy);
  let top = y;
  const centers: number[] = [];
  for (const part of node.parts) {
    const size = netSize(part);
    const center = top + size.h / 2;
    centers.push(center);
    netDraw(part, left, top, out);
    if (left + size.w < right) wire(left + size.w, center, right, center);
    top += size.h;
  }
  wire(left, centers[0], left, centers[centers.length - 1]);
  wire(right, centers[0], right, centers[centers.length - 1]);
}

export function BlueprintBackdrop() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: 14 }, (_, index) => (
        <L key={`v${index}`} x1={index * 30} y1={0} x2={index * 30} y2={844} c="#3064BE" w={1.5} />
      ))}
      {Array.from({ length: 29 }, (_, index) => (
        <L key={`h${index}`} x1={0} y1={index * 30} x2={390} y2={index * 30} c="#3064BE" w={1.5} />
      ))}
    </Svg>
  );
}

export function ResistorNetwork({ visual, w, h }: SceneProps<'network'>) {
  const size = netSize(visual.root);
  const margin = 46;
  const width = size.w + margin * 2;
  const parts: ReactNode[] = [];
  netDraw(visual.root, margin, 0, parts);
  const cy = size.h / 2;
  const scale = Math.min((w - 16) / width, (h - 12) / size.h, 1.5);
  return (
    <Svg width={width * scale} height={size.h * scale} viewBox={`0 0 ${width} ${size.h}`}>
      <L x1={24} y1={cy} x2={margin} y2={cy} c="#FFFFFF" w={4.5} />
      <L x1={width - margin} y1={cy} x2={width - 24} y2={cy} c="#FFFFFF" w={4.5} />
      {parts}
      {(['A', 'B'] as const).map((name, index) => {
        const x = index ? width - 23 : 23;
        return (
          <G key={name}>
            <C x={x} y={cy + 3} r={20} c="#163B7C" />
            <C x={x} y={cy} r={20} c="#FFD23F" />
            <T x={x} y={cy + 8} s={22} c="#1D2742">
              {name}
            </T>
          </G>
        );
      })}
    </Svg>
  );
}

// ── Takel ─────────────────────────────────────────────────────────────────────

export function BrickBackdrop({ brick = '#97443A', dark = '#86372D' }: { brick?: string; dark?: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: 31 }, (_, row) =>
        Array.from({ length: 6 }, (_, column) => (
          <R key={`${row}:${column}`} x={-40 + column * 80 + (row % 2) * 40} y={row * 28} w={77} h={25} c={(row * 3 + column) % 5 ? brick : dark} r={2} />
        )),
      )}
    </Svg>
  );
}

const ROPE = '#F6E2B4';

/**
 * Een takel zoals hij echt geregen is: elk wiel zit tussen twee touwen, en er dragen er precies
 * `strands` de onderste blok. Bij een even aantal hangt het vaste einde boven, bij een oneven
 * aantal aan de onderste blok. Het vrije einde loopt over het laatste bovenste wiel naar je hand.
 */
export function Hoist({ visual, w, h }: SceneProps<'pulley'>) {
  const { strands: n, mass } = visual;
  const room = Math.min(w - 24, 460);
  const g = Math.min(62, (room - 58) / (n + 0.6), h * 0.17);
  const used = n * g + 58;
  const x0 = (w - used) / 2 + 8;
  const xs = Array.from({ length: n + 1 }, (_, index) => x0 + index * g);
  const free = xs[n];
  const cx = (xs[0] + xs[n - 1]) / 2;
  const even = n % 2 === 0;
  const top = 16 + 16 + g / 2;
  const boxH = Math.min(70, h * 0.2);
  const hook = 20;
  const bottom = h - 14 - boxH - hook - g / 2 - 14;
  const wheels = (start: number, end: number) => Array.from({ length: Math.max(0, Math.ceil((end - start) / 2)) }, (_, index) => (xs[start + index * 2] + xs[start + index * 2 + 1]) / 2);
  const upper = wheels(even ? 1 : 0, n);
  const lower = wheels(even ? 0 : 1, n - 1);
  const r = g / 2;
  const half = Math.min(72, free - cx - 16);
  const block = (centers: number[], y: number, anchor: number | null) => {
    const spread = anchor === null ? centers : [...centers, anchor];
    const from = Math.min(...spread) - 11;
    const to = Math.max(...spread) + 11;
    return <R x={from} y={y - 11} w={to - from} h={22} c="#33415C" r={11} />;
  };
  const wheel = (x: number, y: number) => (
    <G key={x}>
      <C x={x} y={y} r={r + 3} c="#C9981A" />
      <C x={x} y={y} r={r - 3} c="#FFD23F" />
      <C x={x} y={y} r={Math.max(3, r * 0.6)} c="#E9B920" />
    </G>
  );
  const pins = (centers: number[], y: number) => centers.map((x) => <C key={x} x={x} y={y} r={4.5} c="#C9D2DC" />);
  const handY = Math.max(top + 60, h - 66);
  return (
    <Svg width={w} height={h}>
      <R x={0} y={0} w={w} h={18} c="#2C3A52" />
      <R x={0} y={0} w={w} h={6} c="#4A5D80" />
      {/* De bovenste blok hangt vast aan de balk. */}
      {[upper[0], upper[upper.length - 1]].map((x, index) => (
        <R key={index} x={x - 4} y={14} w={8} h={top - 14} c="#1C2740" />
      ))}
      {lower.map((x) => wheel(x, bottom))}
      {upper.map((x) => wheel(x, top))}
      {/* De touwen die dragen, en het vrije einde. */}
      {xs.slice(0, n).map((x, index) => (
        <R key={index} x={x - 2.5} y={top} w={5} h={bottom - top} c={ROPE} />
      ))}
      {upper.map((x) => (
        <Path key={x} d={`M${x - r},${top} a${r},${r} 0 0 1 ${2 * r},0`} stroke={ROPE} strokeWidth={5} fill="none" />
      ))}
      {lower.map((x) => (
        <Path key={x} d={`M${x - r},${bottom} a${r},${r} 0 0 0 ${2 * r},0`} stroke={ROPE} strokeWidth={5} fill="none" />
      ))}
      <R x={free - 2.5} y={top} w={5} h={handY - top} c={ROPE} />
      {block(upper, top, even ? xs[0] : null)}
      {block(lower, bottom, even ? null : xs[0])}
      {pins(upper, top)}
      {pins(lower, bottom)}
      <C x={xs[0]} y={even ? top : bottom} r={5} c={ROPE} />
      {/* De last aan de onderste blok. */}
      <L x1={cx} y1={bottom + 8} x2={cx} y2={h - 14 - boxH - hook + 8} c="#C9D2DC" w={6} />
      <Path d={`M${cx - half + 8},${h - 14 - boxH} L${cx},${h - 14 - boxH - hook + 4} L${cx + half - 8},${h - 14 - boxH}`} stroke="#1C2740" strokeWidth={4} strokeLinejoin="round" fill="none" />
      <R x={cx - half} y={h - 14 - boxH} w={half * 2} h={boxH} c="#A8713C" r={6} />
      <R x={cx - half} y={h - 14 - boxH} w={half * 2} h={10} c="#C78E55" r={5} />
      <R x={cx - half} y={h - 24} w={half * 2} h={10} c="#7C4F25" r={4} />
      <T x={cx} y={h - 14 - boxH / 2 + 10} s={fitText(`${mass} kg`, half * 2 - 14, 28, 0.62)} c="#FFFFFF">
        {`${mass} kg`}
      </T>
      <Path d={`M${free - 14},${handY - 2} h28 l-14,24z`} fill="#FFFFFF" />
      <C x={free + 34} y={handY - 12} r={18} c="#FFFFFF" />
      <T x={free + 34} y={handY - 5} s={21} c="#8E3B2E">
        F
      </T>
    </Svg>
  );
}

// ── Draaien ───────────────────────────────────────────────────────────────────

/** Een vorm uit houten blokjes, zo groot als ze in het vlak past. */
export function Blocks({ cells, w, h, color, max }: { cells: Cell[]; w: number; h: number; color: string; max: number }) {
  const columns = Math.max(...cells.map(([x]) => x)) + 1;
  const rows = Math.max(...cells.map(([, y]) => y)) + 1;
  const s = Math.min(max, w / columns, h / (rows + 0.16));
  const dark = shade(color, -0.42);
  const light = shade(color, 0.32);
  return (
    <Svg width={columns * s} height={(rows + 0.16) * s}>
      {cells.map(([x, y]) => (
        <R key={`d${x}:${y}`} x={x * s} y={y * s + s * 0.15} w={s} h={s} c={dark} r={s * 0.12} />
      ))}
      {cells.map(([x, y]) => (
        <G key={`${x}:${y}`}>
          <R x={x * s + 0.75} y={y * s} w={s - 1.5} h={s} c={color} r={s * 0.12} />
          <R x={x * s + s * 0.13} y={y * s + s * 0.1} w={s * 0.74} h={s * 0.13} c={light} r={s * 0.06} />
        </G>
      ))}
    </Svg>
  );
}

export function RaysBackdrop() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
      {Array.from({ length: 22 }, (_, index) => (
        <L key={index} x1={-420 + index * 40} y1={0} x2={-120 + index * 40} y2={844} c="#FBCB30" w={14} />
      ))}
    </Svg>
  );
}
