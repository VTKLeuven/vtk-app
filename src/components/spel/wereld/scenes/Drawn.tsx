import { GRAPHS, gateDepth, ohmText, type Cell, type LogicNode, type Network } from '../../../../spel/rounds';
import { kist, tandwiel, touw, vakjes, Vel, weerstand, wiel } from '../../../../spel/blok/snel';
import { shade as tint } from '../../../../spel/blok/blok';
import { Pix } from '../../blok/Pix';
import { T, fitText } from '../svg';
import { Tekening } from './Tekening';
import type { SceneProps } from './types';

/**
 * De getekende voorwerpen in blokjes: de printplaat, de oscilloscoop, de tandwielen, de wip, het
 * weerstandsnetwerk, de takel en de blokkenvorm. De maten zijn die van de gladde versie.
 */

// ── Logica: een printplaat ────────────────────────────────────────────────────

const ROW = 58;
const COL = 104;
const CHIP_H = 44;
const IN_X = 30;
const METAL = '#C9D2DC';
const COPPER = '#E9BE5A';

type Placed = { node: LogicNode; x: number; y: number; w: number };

/** Een draad die een 1 draagt, is niet anders getekend: dat zou het antwoord verklappen. */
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
  const s = Math.min(w / (width + 24), h / (height + 16));
  const teken = (v: Vel) => {
    v.schaal(s, (w - width * s) / 2, (h - height * s) / 2);
    v.blok(-6, -2, width + 12, height, '#0A4A38', { dik: 4, rond: 3, vlek: 17 });
    for (const [x, y] of [[4, 8], [width - 4, 8], [4, height - 12], [width - 4, height - 12]]) { v.ring(x, y, 7, 3, COPPER); }
    v.r(26, 5, width - 52, 2, '#1E8A68');
    v.r(26, height - 11, width - 52, 2, '#1E8A68');
    for (const { from, to, index } of wires) {
      const endY = pinY(to, index);
      const bend = to.x - 22 - (index === 0 ? 0 : 8);
      const pts: [number, number][] = [[from.x + from.w, from.y], [bend, from.y], [bend, endY], [to.x, endY]];
      v.pad(pts.map(([x, y]) => [x, y + 3]), '#06301F', 6);
      v.pad(pts, COPPER, 5);
    }
    v.l(out.x + out.w, out.y, width - 30, out.y, COPPER, 5);
    v.knop(width - 30, out.y, 26, METAL);
    v.c(width - 30, out.y, 20, '#5E1F1B');
    v.ring(width - 30, out.y, 20, 17, '#7E2C26');
    for (const spot of placed) {
      const { node } = spot;
      if (node.kind === 'in') {
        if (node.value) v.gloed(spot.x, spot.y, 33, '#FFD23F', 0.6);
        v.knop(spot.x, spot.y, 23, METAL);
        v.knop(spot.x, spot.y, 18, node.value ? '#FFD23F' : '#33404F');
        continue;
      }
      node.inputs.forEach((_, index) => v.r(spot.x - 9, pinY(spot, index) - 4, 12, 8, (i, j) => (j === v.Y(pinY(spot, index) - 4) ? '#F1F4F8' : METAL)));
      v.r(spot.x + spot.w - 3, spot.y - 4, 12, 8, METAL);
      v.blok(spot.x, spot.y - CHIP_H / 2, spot.w, CHIP_H - 4, '#1F2636', { dik: 3, rond: 1 });
      v.c(spot.x + 8, spot.y - CHIP_H / 2 + 8, 3, '#4A566F');
    }
  };
  return (
    <Tekening id={`print:${describeCircuit(visual.root)}`} w={w} h={h} px={2} teken={teken} viewBox={`-12 -8 ${width + 24} ${height + 16}`}>
      <T x={width - 30} y={out.y + 9} s={25} c="#FFFFFF">
        ?
      </T>
      {placed.map(({ node, ...spot }, number) =>
        node.kind === 'in' ? (
          <T key={number} x={spot.x} y={spot.y + 8} s={22} c={node.value ? '#1D2742' : '#FFFFFF'}>
            {String(node.value)}
          </T>
        ) : (
          <T key={number} x={spot.x + spot.w / 2} y={spot.y + 7} s={node.gate.length > 3 ? 16 : 18} c="#FFFFFF">
            {node.gate}
          </T>
        ),
      )}
    </Tekening>
  );
}

export function describeCircuit(node: LogicNode): string {
  return node.kind === 'in' ? `${node.name}=${node.value}` : `${node.gate}(${node.inputs.map(describeCircuit).join(', ')})`;
}

// ── Grafieken: een oscilloscoop ───────────────────────────────────────────────

const RANGE = 3;

export function Oscilloscope({ visual, w, h }: SceneProps<'graph'>) {
  const voet = h > w * 1.08 ? 46 : 0;
  const side = Math.min(w - 28, h - 30 - voet, 430);
  const x = (w - side) / 2;
  const y = (h - side - voet) / 2 - 2;
  const sx = x + 24;
  const sy = y + 24;
  const s = side - 48;
  const toX = (value: number) => sx + ((value + RANGE) / (2 * RANGE)) * s;
  const toY = (value: number) => sy + s - ((value + RANGE) / (2 * RANGE)) * s;
  // In stukken: een functie die even niet bestaat (1/x rond 0), breekt de lijn.
  const segments: [number, number][][] = [];
  let current: [number, number][] = [];
  let previous = 0;
  for (let step = 0; step <= 240; step += 1) {
    const vx = -RANGE + (step / 240) * 2 * RANGE;
    const vy = GRAPHS[visual.fn].f(vx);
    // Een sprong (tan, de trap) breekt ook.
    const broken = !Number.isFinite(vy) || Math.abs(vy) > RANGE * 1.6 || (current.length > 0 && Math.abs(previous - vy) > RANGE * 0.6);
    if (broken) {
      if (current.length > 1) segments.push(current);
      current = [];
    }
    if (!Number.isFinite(vy) || Math.abs(vy) > RANGE * 1.6) continue;
    previous = vy;
    current.push([toX(vx), toY(vy)]);
  }
  if (current.length > 1) segments.push(current);
  const teken = (v: Vel) => {
    v.blok(x, y, side, side + voet, '#E1E4DA', { dik: 4, rond: 4, vlek: 23 });
    v.r(x + 12, y + 12, side - 24, side - 24, '#23282A', 3);
    v.r(x + 14, y + side - 15, side - 28, 3, '#F4F6EF');
    const [cx, cy] = [v.X(sx + s / 2), v.Y(sy + s / 2)];
    const R = v.M(s) / 2;
    v.r(sx, sy, s, s, (i, j) => {
      const d = Math.hypot(i - cx, j - cy) / R;
      return d < 0.55 || (d < 0.75 && (i + j) % 2) ? '#12433A' : d < 1 || (d < 1.18 && (i + j) % 2) ? '#0D342D' : '#08231F';
    }, 2);
    for (const t of [-2, -1, 1, 2]) {
      v.r(toX(t), sy, 1, s, (_, j) => (j % 3 ? '#2B6E5E' : '#174A3F'));
      v.r(sx, toY(t), s, 1, (i) => (i % 3 ? '#2B6E5E' : '#174A3F'));
    }
    v.r(toX(0) - 1, sy, 2, s, '#8FDCBE');
    v.r(sx, toY(0) - 1, s, 2, '#8FDCBE');
    for (const t of [-2, -1, 1, 2]) {
      v.r(toX(t) - 1, toY(0) - 6, 2, 12, '#8FDCBE');
      v.r(toX(0) - 6, toY(t) - 1, 12, 2, '#8FDCBE');
    }
    const [bx0, by0, bx1, by1] = [v.X(sx), v.Y(sy), v.X(sx + s), v.Y(sy + s)];
    const glas = (c: string, raster: boolean) => (pts: [number, number][], dik: number) => {
      const o = v.punt.bind(v);
      v.punt = (i, j, k) => { if (i >= bx0 && i < bx1 && j >= by0 && j < by1 && (!raster || (i + j) % 2 === 0)) o(i, j, k); };
      v.pad(pts, c, dik);
      v.punt = o;
    };
    for (const p of segments) glas('#2F9A6E', true)(p, 14);
    for (const p of segments) glas('#7DFFBE', false)(p, 5);
    v.r(sx + 8, sy + 6, 26, 3, '#2C6A5C');
    v.r(sx + 6, sy + 8, 3, 20, '#2C6A5C');
    if (voet) {
      const ky = y + side + voet / 2 - 8;
      for (const [q, c] of [[0.14, '#4F5B6E'], [0.29, '#4F5B6E'], [0.84, '#E4572E']] as const) {
        v.c(x + side * q, ky + 3, 15, '#A9AEA2');
        v.knop(x + side * q, ky, 14, c);
        v.r(x + side * q - 1, ky - 12, 3, 11, '#FFFFFF');
      }
      for (let i = 0; i < 6; i += 1) v.r(x + side * 0.44 + i * 14, ky - 9, 6, 18, (_, j) => (j === v.Y(ky - 9) ? '#6D7468' : '#A9AEA2'));
    }
  };
  return <Tekening id={`scoop:${visual.fn}`} w={w} h={h} px={2} teken={teken} />;
}

// ── Tandwielen ────────────────────────────────────────────────────────────────

const BRASS = ['#DDE3EA', '#D8A33A', '#C98A5A'];

/** De wielen op ware verhouding: evenveel tanden per centimeter, dus ze grijpen echt in elkaar. */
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
  const m = 2 * unit;
  const teken = (v: Vel) => {
    // De achterplaat waar de assen in zitten.
    const [x0, x1] = [gears[0].cx - 24, gears[last].cx + 24];
    v.blok(x0, cy - 22, x1 - x0, 44, '#2C5E6A', { dik: 3, rond: 3 });
    gears.forEach((gear, index) => {
      const c = index === 0 ? BRASS[0] : index === last ? BRASS[1] : BRASS[2];
      tandwiel(v, gear.cx, cy, gear.r, gear.count, gear.offset, c);
      for (let q = cy + gear.r + m + 9; q < chipY - 3; q += 8) v.r(gear.cx - 1, q, 3, 4, '#7FA9B2');
      v.blok(gear.cx - 21, chipY - 1, 42, 30, '#FFFFFF', { dik: 2, rond: 2 });
    });
    // De draaipijl boven het eerste wiel.
    const [gx, r] = [gears[0].cx, gears[0].r + m + 13];
    for (let a = -2.4; a <= -1.0; a += 0.02) v.r(gx + r * Math.cos(a) - 3, cy + r * Math.sin(a) - 3, 5, 5, '#FFD23F');
    const p = (a: number, q: number): [number, number] => [gx + q * Math.cos(a), cy + q * Math.sin(a)];
    v.poly([p(-1.0 + 15 / r, r), p(-1.02, r + 12), p(-1.02, r - 12)], '#FFD23F');
    v.l(gears[0].cx, chipY + 34, firstX, tagY, '#FFD23F', 3);
    v.l(gears[last].cx, chipY + 34, lastX, tagY, '#FF8A6E', 3);
    v.blok(firstX - speedW / 2, tagY, speedW, 40, '#FFD23F', { dik: 3, rond: 2 });
    v.blok(lastX - 48, tagY, 96, 40, '#FF8A6E', { dik: 3, rond: 2 });
  };
  return (
    <Tekening id={`wielen:${teeth.join('-')}:${rpm}`} w={w} h={h} px={m < 4.6 ? 1.5 : 2} teken={teken}>
      {gears.map((gear, index) => (
        <T key={index} x={gear.cx} y={chipY + 21} s={18} c="#133E48">
          {String(gear.count)}
        </T>
      ))}
      <T x={firstX} y={tagY + 28} s={20} c="#2A2005">
        {`${rpm} tpm`}
      </T>
      <T x={lastX} y={tagY + 28} s={20} c="#3A0E04">
        ? tpm
      </T>
    </Tekening>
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
  const top = by + 14 + hang;
  const kanten = [
    { x: lx, text: String(weight), given: true, ww: width(left) },
    { x: rx, text: '?', given: false, ww: width(right) },
  ];
  const teken = (v: Vel) => {
    // Het gras, de paal en haar voet.
    v.r(0, h - 13, w, 13, (i, j) => (j === v.Y(h - 13) ? (i % 3 ? '#8FC25E' : '#A6D473') : (i + j * 3) % 7 === 0 ? '#5F9440' : '#6FA84B'));
    v.r(px - 6, by, 12, h - by - 12, (i) => (i < v.X(px - 2) ? '#3D4C70' : i > v.X(px + 3) ? '#141C33' : '#26324F'));
    v.poly([[px - 48, h - 3], [px - 36, h - 18], [px + 36, h - 18], [px + 48, h - 3]], '#26324F');
    v.r(px - 36, h - 20, 72, 4, '#3D4C70');
    v.blok(px - 6.4 * u, by - 6, 12.8 * u, 17, '#F2C27E', { dik: 3, rond: 1 });
    const [bx, bw] = [v.X(px - 6.4 * u), v.Y(by - 6)];
    v.r(px - 6.4 * u + 3, by - 3, 12.8 * u - 6, 12, (i, j) => ((i - bx) % 37 === 0 ? '#C98F4C' : (j - bw) % 4 === 3 && (i * 7 + j) % 11 < 7 ? '#E2AF69' : '#F6CD90'));
    for (let i = -6; i <= 6; i += 1) v.r(px + i * u - 1.5, by - 1, 3, 9, '#7A4A22');
    v.poly([[px - 14, by + 28], [px, by + 6], [px + 14, by + 28]], '#C9981A');
    v.poly([[px - 11, by + 26], [px, by + 9], [px + 9, by + 26]], '#FFD23F');
    for (const k of kanten) {
      for (let q = by + 12; q < top - 8; q += 6) v.r(k.x - (Math.round((q - by) / 6) % 2 ? 3 : 1.5), q, Math.round((q - by) / 6) % 2 ? 6 : 3, 5, Math.round((q - by) / 6) % 2 ? '#1D2742' : '#46527A');
      v.ring(k.x, top - 1, 10, 5, k.given ? '#24489A' : '#7A1F0C');
      if (k.given) {
        v.blok(k.x - k.ww / 2, top, k.ww, bodyH, '#2F62C9', { dik: 3, rond: 2, vlek: 19 });
        v.r(k.x - k.ww / 2 + 4, top + bodyH - 8, k.ww - 8, 3, '#1F479B');
      } else {
        v.blok(k.x - k.ww / 2, top, k.ww, bodyH, '#FFF4E6', { dik: 3, rond: 2 });
        const [a, b, c, d] = [v.X(k.x - k.ww / 2), v.Y(top), v.X(k.x + k.ww / 2) - 1, v.Y(top + bodyH) - 1];
        for (let i = a; i <= c; i += 1) for (let j = b; j <= d; j += 1) if ((i === a || i === c || j === b || j === d) && (i + j) % 6 < 3) v.punt(i, j, '#7A1F0C');
      }
    }
    for (const [van, tot] of [[lx, px], [px, rx]]) {
      v.r(van + 1, dim - 1, tot - van - 2, 3, '#5E1508');
      v.r(van, dim - 9, 3, 18, '#5E1508');
      v.r(tot - 3, dim - 9, 3, 18, '#5E1508');
    }
  };
  return (
    <Tekening id={`wip:${weight}:${left}:${right}`} w={w} h={h} px={2} teken={teken}>
      {kanten.map((side) => (
        <T key={side.text + side.x} x={side.x} y={top + bodyH * (side.given ? 0.48 : 0.7)} s={side.given ? Math.min(24, side.ww * 0.5) : Math.min(36, side.ww * 0.8)} c={side.given ? '#FFFFFF' : '#A32A10'}>
          {side.text}
        </T>
      ))}
      <T x={lx} y={top + bodyH * 0.8} s={14} c="#DCE8FF">
        kg
      </T>
      {[
        { from: lx, to: px, text: `${left} m` },
        { from: px, to: rx, text: `${right} m` },
      ].map((mark, index) => (
        <T key={index} x={(mark.from + mark.to) / 2 + (index ? 1 : -1) * (Math.abs(mark.to - mark.from) < 50 ? 8 : 0)} y={dim - 15} s={21} c="#5E1508">
          {mark.text}
        </T>
      ))}
    </Tekening>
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

type Lijst = { draad: [number, number, number, number][]; r: { x: number; y: number; ohm: number }[] };
/** Legt een deel met linksboven op (x, y); de draad komt binnen en gaat buiten op halve hoogte. */
function netLeg(node: Network, x: number, y: number, uit: Lijst): void {
  const { w, h } = netSize(node);
  const cy = y + h / 2;
  const wire = (...d: [number, number, number, number]) => uit.draad.push(d);
  if (node.kind === 'r') {
    wire(x, cy, x + w, cy);
    uit.r.push({ x: x + w / 2, y: cy, ohm: node.ohm });
    return;
  }
  if (node.kind === 'series') {
    let cx = x;
    for (const part of node.parts) {
      const size = netSize(part);
      netLeg(part, cx, cy - size.h / 2, uit);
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
    netLeg(part, left, top, uit);
    if (left + size.w < right) wire(left + size.w, center, right, center);
    top += size.h;
  }
  wire(left, centers[0], left, centers[centers.length - 1]);
  wire(right, centers[0], right, centers[centers.length - 1]);
}

export function ResistorNetwork({ visual, w, h }: SceneProps<'network'>) {
  const size = netSize(visual.root);
  const margin = 46;
  const width = size.w + margin * 2;
  const uit: Lijst = { draad: [], r: [] };
  netLeg(visual.root, margin, 0, uit);
  const cy = size.h / 2;
  const scale = Math.min((w - 16) / width, (h - 12) / size.h, 1.5);
  const teken = (v: Vel) => {
    v.schaal(scale, 0, 0);
    const alle = [...uit.draad, [24, cy, margin, cy], [width - margin, cy, width - 24, cy]] as [number, number, number, number][];
    for (const [a, b, c, d] of alle) v.l(a, b + 4, c, d + 4, '#1B468F', 5);
    for (const d of alle) v.l(...d, '#FFFFFF', 4.5);
    for (const [a, b, c, d] of alle) if (a !== c) for (const x of [a, c]) if (alle.some((q) => q[0] === q[2] && q[0] === x && (b === d) && b > Math.min(q[1], q[3]) - 1 && b < Math.max(q[1], q[3]) + 1)) v.c(x, b, 6, '#FFD23F');
    for (const r of uit.r) weerstand(v, r.x, r.y, bands(r.ohm));
    for (const x of [23, width - 23]) {
      v.c(x, cy + 4, 21, '#163B7C');
      v.knop(x, cy, 21, '#FFD23F');
    }
  };
  return (
    <Tekening id={`net:${JSON.stringify(visual.root)}`} w={width * scale} h={size.h * scale} px={2} teken={teken} viewBox={`0 0 ${width} ${size.h}`}>
      {uit.r.map((r, index) => (
        <T key={index} x={r.x} y={r.y - 23} s={19} c="#FFFFFF">
          {ohmText(r.ohm)}
        </T>
      ))}
      {(['A', 'B'] as const).map((name, index) => (
        <T key={name} x={index ? width - 23 : 23} y={cy + 8} s={22} c="#1D2742">
          {name}
        </T>
      ))}
    </Tekening>
  );
}

// ── Takel ─────────────────────────────────────────────────────────────────────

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
  const handY = Math.max(top + 60, h - 66);
  const teken = (v: Vel) => {
    const block = (centers: number[], y: number, anchor: number | null) => {
      const spread = anchor === null ? centers : [...centers, anchor];
      const from = Math.min(...spread) - 12;
      v.blok(from, y - 11, Math.max(...spread) + 12 - from, 20, '#3B4A69', { dik: 2, rond: 2 });
    };
    const boog = (x: number, y: number, op: number) => { for (let a = 0; a <= Math.PI; a += 0.02) v.r(x + r * Math.cos(a) - 3, y + op * r * Math.sin(a) - 3, 6, 6, (i, j) => ((i + j) % 4 < 2 ? '#F6E2B4' : '#D9BC7E')); };
    // De balk: een stalen ligger met klinknagels.
    v.r(0, 0, w, 20, (i, j) => (j < 2 ? '#6B80A8' : j > v.Y(20) - 3 ? '#1C2740' : j > 2 && j < 5 && i % 12 < 2 ? '#8FA3C8' : '#3A4A6B'));
    for (const x of [upper[0], upper[upper.length - 1]]) v.r(x - 5, 18, 10, top - 18, (i) => (i === v.X(x - 5) ? '#4A5D80' : '#1C2740'));
    for (const x of lower) wiel(v, x, bottom, r);
    for (const x of upper) wiel(v, x, top, r);
    for (const x of xs.slice(0, n)) touw(v, x, top, bottom);
    for (const x of upper) boog(x, top, -1);
    for (const x of lower) boog(x, bottom, 1);
    touw(v, free, top, handY);
    block(upper, top, even ? xs[0] : null);
    block(lower, bottom, even ? null : xs[0]);
    for (const [ps, y] of [[upper, top], [lower, bottom]] as const) for (const x of ps) v.knop(x, y, 5.5, '#C9D2DC');
    v.c(xs[0], even ? top : bottom, 6, '#F6E2B4');
    const by = h - 14 - boxH;
    v.r(cx - 3, bottom + 9, 6, by - hook - bottom, '#C9D2DC');
    v.pad([[cx - half + 8, by], [cx, by - hook + 4], [cx + half - 8, by]], '#1C2740', 5);
    v.pad([[cx - half + 8, by - 1], [cx, by - hook + 3], [cx + half - 8, by - 1]], '#D9BC7E', 3);
    kist(v, cx - half, by, half * 2, boxH - 4);
    v.r(cx - half + 11, by + boxH / 2 - 17, half * 2 - 22, 32, '#7C4F25', 1);
    v.poly([[free - 16, handY - 2], [free + 16, handY - 2], [free, handY + 25]], '#FFFFFF');
    v.c(free + 34, handY - 10, 19, '#4A1C15');
    v.c(free + 34, handY - 12, 19, '#FFFFFF');
  };
  return (
    <Tekening id={`takel:${n}:${mass}`} w={w} h={h} px={2} teken={teken}>
      <T x={cx} y={h - 14 - boxH / 2 + 9} s={fitText(`${mass} kg`, half * 2 - 26, 26, 0.62)} c="#FFFFFF">
        {`${mass} kg`}
      </T>
      <T x={free + 34} y={handY - 5} s={21} c="#8E3B2E">
        F
      </T>
    </Tekening>
  );
}

// ── Draaien ───────────────────────────────────────────────────────────────────

/** Een vorm uit blokken, zo groot als ze in het vlak past. */
export function Blocks({ cells, w, h, color, max }: { cells: Cell[]; w: number; h: number; color: string; max: number }) {
  const columns = Math.max(...cells.map(([x]) => x)) + 1;
  const rows = Math.max(...cells.map(([, y]) => y)) + 1;
  const s = Math.min(max, w / columns, h / (rows + 0.16));
  const px = s > 36 ? 3 : s > 18 ? 2 : 1;
  const cel = Math.max(6, Math.floor(s / px));
  return <Pix id={`vorm:${JSON.stringify(cells)}:${cel}:${color}`} maak={() => vakjes(cells, cel, color)} px={px} />;
}

/** Het houten bakje waar de vorm in ligt. */
export function Bakje({ side }: { side: number }) {
  return (
    <Tekening
      id="bakje"
      w={side}
      h={side}
      px={3}
      teken={(v) => {
        v.blok(0, 0, side, side - 12, '#D9A05C', { dik: 4, rond: 3 });
        const y0 = v.Y(0);
        v.r(3, 3, side - 6, side - 18, (i, j) => ((j - y0) % 9 === 0 ? '#C08643' : (i * 5 + ((j / 9) | 0) * 7) % 23 === 0 ? tint('#D9A05C', 0.95) : '#DDA765'), 2);
        v.r(15, 15, side - 30, side - 42, '#C9AE74', 2);
        v.r(15, 19, side - 30, side - 46, (i, j) => ((i + j) % 2 && i % 8 === 0 ? '#F3E6BE' : '#FFF7DC'), 2);
      }}
    />
  );
}
