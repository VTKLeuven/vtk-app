import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { t } from '../../i18n';
import { GRAPHS, gateDepth, ohmText, type Cell, type LogicNode, type Network, type Visual } from '../../spel/rounds';
import { FONTS, PIXEL } from '../../theme/tokens';

/**
 * De tekening bij een opgave van een snel spelletje. Alles in het palet van de
 * pixelart (`PIXEL`), op een eigen tegel: zo leest het ook in het donkere thema.
 */
export function RoundVisual({ visual, compact = false }: { visual: Visual; compact?: boolean }) {
  switch (visual.type) {
    case 'big':
      return (
        <View style={styles.plate}>
          <Text
            style={[styles.big, visual.mono && styles.mono]}
            adjustsFontSizeToFit
            numberOfLines={1}
            accessibilityLabel={visual.text}
          >
            {visual.text}
          </Text>
        </View>
      );
    case 'circuit':
      return <Circuit root={visual.root} />;
    case 'network':
      return <NetworkView root={visual.root} />;
    case 'matrix':
      return <MatrixView rows={visual.rows} />;
    case 'pulley':
      return <Pulley strands={visual.strands} mass={visual.mass} />;
    case 'shape':
      return <ShapeView cells={visual.cells} tone={visual.tone} compact={compact} />;
    case 'graph':
      return <Graph fn={visual.fn} />;
    case 'gears':
      return <Gears teeth={visual.teeth} rpm={visual.rpm} />;
    case 'lever':
      return <Lever weight={visual.weight} left={visual.left} right={visual.right} />;
  }
}

// ── Logica: een schakeling ────────────────────────────────────────────────────

const ROW = 36;
const COL = 82;
const GATE_W = 50;
const GATE_H = 30;
const IN_X = 6;
const IN_W = 26;

type Placed = { node: LogicNode; x: number; y: number; w: number };

/**
 * Een schakeling van links naar rechts: de ingangen onder elkaar in de eerste
 * kolom, elke poort in de kolom van haar diepte, de uitgang rechts. Een poort
 * staat op de hoogte van het midden van haar ingangen, en draden lopen haaks.
 */
function Circuit({ root }: { root: LogicNode }) {
  const depth = gateDepth(root);
  const placed: Placed[] = [];
  const wires: { from: Placed; to: Placed; index: number }[] = [];
  let leaf = 0;
  const place = (node: LogicNode, level: number): Placed => {
    if (node.kind === 'in') {
      const spot = { node, x: IN_X, y: 10 + leaf * ROW + ROW / 2, w: IN_W };
      leaf += 1;
      placed.push(spot);
      return spot;
    }
    const children = node.inputs.map((input) => place(input, level + 1));
    const y = children.reduce((sum, child) => sum + child.y, 0) / children.length;
    const column = depth - 1 - level;
    const w = node.gate === 'NOT' ? 38 : GATE_W;
    const spot = { node, x: 58 + column * COL + (GATE_W - w) / 2, y, w };
    placed.push(spot);
    children.forEach((child, index) => wires.push({ from: child, to: spot, index }));
    return spot;
  };
  const out = place(root, 0);
  const width = 58 + depth * COL + 6;
  const height = leaf * ROW + 20;
  const pin = (spot: Placed, index: number) => {
    const count = spot.node.kind === 'gate' ? spot.node.inputs.length : 1;
    return count === 1 ? spot.y : spot.y + (index === 0 ? -8 : 8);
  };
  const shown = Math.min(320, width);
  const describe = (node: LogicNode): string =>
    node.kind === 'in' ? `${node.name}=${node.value}` : `${node.gate}(${node.inputs.map(describe).join(', ')})`;
  return (
    <View style={styles.plate} accessible accessibilityLabel={describe(root)}>
      <Svg width={shown} height={(height * shown) / width} viewBox={`0 0 ${width} ${height}`}>
        {wires.map(({ from, to, index }, number) => {
          const startX = from.x + from.w;
          const endY = pin(to, index);
          const bend = to.x - 10 - index * 8;
          // Een draad die een 1 draagt, is niet anders getekend: dat zou het antwoord verklappen.
          return (
            <Path
              key={number}
              d={`M${startX},${from.y} H${bend} V${endY} H${to.x}`}
              fill="none"
              stroke={PIXEL.ink}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
          );
        })}
        <Line x1={out.x + out.w} y1={out.y} x2={width - 22} y2={out.y} stroke={PIXEL.ink} strokeWidth={2.5} />
        <SvgText x={width - 12} y={out.y + 7} fontSize={20} fontWeight="700" fill={PIXEL.red} textAnchor="middle">
          ?
        </SvgText>
        {placed.map((spot, number) =>
          spot.node.kind === 'in' ? (
            <G key={number}>
              <Rect
                x={spot.x}
                y={spot.y - 13}
                width={IN_W}
                height={26}
                rx={6}
                fill={spot.node.value ? PIXEL.yellow : PIXEL.white}
                stroke={PIXEL.ink}
                strokeWidth={2.5}
              />
              <SvgText x={spot.x + IN_W / 2} y={spot.y + 6} fontSize={16} fontWeight="700" fill={PIXEL.ink} textAnchor="middle">
                {String(spot.node.value)}
              </SvgText>
            </G>
          ) : (
            <G key={number}>
              <Rect
                x={spot.x}
                y={spot.y - GATE_H / 2}
                width={spot.w}
                height={GATE_H}
                rx={9}
                fill={spot.node.gate === 'NOT' ? PIXEL.violet : PIXEL.blue}
                stroke={PIXEL.ink}
                strokeWidth={2.5}
              />
              <SvgText x={spot.x + spot.w / 2} y={spot.y + 5} fontSize={12} fontWeight="700" fill={PIXEL.white} textAnchor="middle">
                {spot.node.gate}
              </SvgText>
            </G>
          ),
        )}
      </Svg>
    </View>
  );
}

// ── Vervangweerstand: een netwerk ─────────────────────────────────────────────

const R_W = 66;
const R_H = 44;
const PAD = 14;

function netSize(node: Network): { w: number; h: number } {
  if (node.kind === 'r') return { w: R_W, h: R_H };
  const sizes = node.parts.map(netSize);
  if (node.kind === 'series') return { w: sizes.reduce((sum, size) => sum + size.w, 0), h: Math.max(...sizes.map((size) => size.h)) };
  return { w: Math.max(...sizes.map((size) => size.w)) + PAD * 2, h: sizes.reduce((sum, size) => sum + size.h, 0) };
}

/** Tekent een deel met linksboven op (x, y); de draad komt binnen en gaat buiten op halve hoogte. */
function netDraw(node: Network, x: number, y: number, out: ReactNode[]): void {
  const { w, h } = netSize(node);
  const cy = y + h / 2;
  const wire = (x1: number, y1: number, x2: number, y2: number) =>
    out.push(<Line key={out.length} x1={x1} y1={y1} x2={x2} y2={y2} stroke={PIXEL.ink} strokeWidth={2.5} strokeLinecap="round" />);
  if (node.kind === 'r') {
    wire(x, cy, x + 14, cy);
    wire(x + w - 14, cy, x + w, cy);
    out.push(<Rect key={out.length} x={x + 14} y={cy - 8} width={w - 28} height={16} rx={3} fill={PIXEL.brick} stroke={PIXEL.ink} strokeWidth={2.5} />);
    out.push(
      <SvgText key={out.length} x={x + w / 2} y={cy - 13} fontSize={12} fontWeight="700" fill={PIXEL.ink} textAnchor="middle">
        {ohmText(node.ohm)}
      </SvgText>,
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

function NetworkView({ root }: { root: Network }) {
  const { w, h } = netSize(root);
  const margin = 30;
  const width = w + margin * 2;
  const height = h + 8;
  const parts: ReactNode[] = [];
  netDraw(root, margin, 4, parts);
  const cy = 4 + h / 2;
  const shown = Math.min(320, width * 1.3);
  const describe = (node: Network): string =>
    node.kind === 'r'
      ? ohmText(node.ohm)
      : `${node.kind === 'series' ? t('in serie', 'in series') : t('parallel', 'parallel')} (${node.parts.map(describe).join(', ')})`;
  return (
    <View style={styles.plate} accessible accessibilityLabel={describe(root)}>
      <Svg width={shown} height={(height * shown) / width} viewBox={`0 0 ${width} ${height}`}>
        <Line x1={10} y1={cy} x2={margin} y2={cy} stroke={PIXEL.ink} strokeWidth={2.5} />
        <Line x1={width - margin} y1={cy} x2={width - 10} y2={cy} stroke={PIXEL.ink} strokeWidth={2.5} />
        {parts}
        <Circle cx={10} cy={cy} r={5} fill={PIXEL.yellow} stroke={PIXEL.ink} strokeWidth={2.5} />
        <Circle cx={width - 10} cy={cy} r={5} fill={PIXEL.yellow} stroke={PIXEL.ink} strokeWidth={2.5} />
        <SvgText x={10} y={cy + 22} fontSize={13} fontWeight="700" fill={PIXEL.ink} textAnchor="middle">
          A
        </SvgText>
        <SvgText x={width - 10} y={cy + 22} fontSize={13} fontWeight="700" fill={PIXEL.ink} textAnchor="middle">
          B
        </SvgText>
      </Svg>
    </View>
  );
}

// ── Determinant: een matrix ───────────────────────────────────────────────────

function MatrixView({ rows }: { rows: number[][] }) {
  const text = (value: number) => (value < 0 ? `−${-value}` : String(value));
  return (
    <View style={styles.plate} accessible accessibilityLabel={rows.map((row) => row.map(text).join(' ')).join('; ')}>
      <View style={styles.matrix}>
        <View style={[styles.bracket, styles.bracketLeft]} />
        <View style={styles.matrixRows}>
          {rows.map((row, y) => (
            <View key={y} style={styles.matrixRow}>
              {row.map((value, x) => (
                <Text key={x} style={[styles.matrixCell, rows.length === 3 && styles.matrixCellSmall]}>
                  {text(value)}
                </Text>
              ))}
            </View>
          ))}
        </View>
        <View style={[styles.bracket, styles.bracketRight]} />
      </View>
    </View>
  );
}

// ── Takel ─────────────────────────────────────────────────────────────────────

/**
 * Een takel: een vaste blok aan de balk, een losse blok aan de last, en `strands`
 * touwen ertussen. Het vrije einde loopt rechts naar beneden, naar je hand.
 */
function Pulley({ strands, mass }: { strands: number; mass: number }) {
  const center = 120;
  const gap = 13;
  const xs = Array.from({ length: strands }, (_, index) => center + (index - (strands - 1) / 2) * gap);
  const left = xs[0] - 12;
  const right = xs[xs.length - 1] + 12;
  const topY = 34;
  const bottomY = 118;
  const sheaves = (count: number, y: number) =>
    Array.from({ length: count }, (_, index) => {
      const cx = left + ((index + 0.5) * (right - left)) / count;
      return <Circle key={index} cx={cx} cy={y} r={7} fill={PIXEL.steel} stroke={PIXEL.ink} strokeWidth={2} />;
    });
  return (
    <View
      style={styles.plate}
      accessible
      accessibilityLabel={t(`${mass} kg aan een takel met ${strands} touwen naar de onderste blok`, `${mass} kg on a pulley with ${strands} ropes to the lower block`)}
    >
      <Svg width={260} height={210} viewBox="0 0 260 210">
        <Rect x={30} y={4} width={200} height={10} fill={PIXEL.slate} stroke={PIXEL.ink} strokeWidth={2} />
        <Line x1={center} y1={14} x2={center} y2={topY - 10} stroke={PIXEL.ink} strokeWidth={3} />
        {xs.map((x, index) => (
          <Line key={index} x1={x} y1={topY + 10} x2={x} y2={bottomY - 10} stroke={PIXEL.wood} strokeWidth={3} />
        ))}
        {/* Het vrije einde: over de bovenste blok, naar beneden naar je hand. */}
        <Path d={`M${right},${topY} H${right + 34} V178`} fill="none" stroke={PIXEL.wood} strokeWidth={3} />
        <Path d={`M${right + 26},168 L${right + 34},182 L${right + 42},168`} fill="none" stroke={PIXEL.red} strokeWidth={3} strokeLinejoin="round" />
        <SvgText x={right + 52} y={160} fontSize={16} fontWeight="700" fill={PIXEL.red} textAnchor="start">
          F
        </SvgText>
        <Rect x={left} y={topY - 10} width={right - left} height={20} rx={8} fill={PIXEL.slate} stroke={PIXEL.ink} strokeWidth={2.5} />
        {sheaves(Math.ceil(strands / 2), topY)}
        <Rect x={left} y={bottomY - 10} width={right - left} height={20} rx={8} fill={PIXEL.slate} stroke={PIXEL.ink} strokeWidth={2.5} />
        {sheaves(Math.floor(strands / 2) || 1, bottomY)}
        <Line x1={center} y1={bottomY + 10} x2={center} y2={bottomY + 26} stroke={PIXEL.ink} strokeWidth={3} />
        <Rect x={center - 34} y={bottomY + 26} width={68} height={42} rx={4} fill={PIXEL.brick} stroke={PIXEL.ink} strokeWidth={2.5} />
        <SvgText x={center} y={bottomY + 53} fontSize={15} fontWeight="700" fill={PIXEL.white} textAnchor="middle">
          {`${mass} kg`}
        </SvgText>
      </Svg>
    </View>
  );
}

// ── Draaien: een vorm ─────────────────────────────────────────────────────────

function ShapeView({ cells, tone = 'violet', compact }: { cells: Cell[]; tone?: 'violet' | 'blue'; compact: boolean }) {
  const columns = Math.max(...cells.map(([x]) => x)) + 1;
  const rows = Math.max(...cells.map(([, y]) => y)) + 1;
  const cell = compact ? Math.min(14, 64 / Math.max(columns, rows)) : 26;
  const svg = (
    <Svg width={columns * cell + 4} height={rows * cell + 4}>
      {cells.map(([x, y], index) => (
        <Rect
          key={index}
          x={2 + x * cell}
          y={2 + y * cell}
          width={cell}
          height={cell}
          fill={tone === 'violet' ? PIXEL.violet : PIXEL.blue}
          stroke={PIXEL.ink}
          strokeWidth={compact ? 1.5 : 2.5}
        />
      ))}
    </Svg>
  );
  if (compact) return svg;
  return (
    <View style={styles.plate} accessible accessibilityLabel={t('Een vorm uit vakjes', 'A shape made of squares')}>
      {svg}
    </View>
  );
}

function Graph({ fn }: { fn: keyof typeof GRAPHS }) {
  const size = 220;
  const range = 3;
  const toX = (x: number) => ((x + range) / (2 * range)) * size;
  const toY = (y: number) => size - ((y + range) / (2 * range)) * size;
  // In stukken: een functie die even niet bestaat (1/x rond 0), breekt de lijn.
  const segments: string[] = [];
  let current: string[] = [];
  for (let step = 0; step <= 240; step += 1) {
    const x = -range + (step / 240) * 2 * range;
    const y = GRAPHS[fn].f(x);
    if (!Number.isFinite(y) || Math.abs(y) > range * 1.6) {
      if (current.length > 1) segments.push(current.join(' '));
      current = [];
      continue;
    }
    // Een sprong (tan, de trap) breekt ook.
    if (current.length > 0) {
      const previous = Number(current[current.length - 1].split(',')[1]);
      if (Math.abs(previous - toY(y)) > size * 0.3) {
        if (current.length > 1) segments.push(current.join(' '));
        current = [];
      }
    }
    current.push(`${toX(x).toFixed(1)},${toY(y).toFixed(1)}`);
  }
  if (current.length > 1) segments.push(current.join(' '));
  return (
    <View style={styles.plate} accessible accessibilityLabel={t('Een grafiek', 'A graph')}>
      <Svg width={size} height={size}>
        {[-2, -1, 1, 2].map((tick) => (
          <G key={tick}>
            <Line x1={toX(tick)} y1={0} x2={toX(tick)} y2={size} stroke={PIXEL.white2} strokeWidth={1} />
            <Line x1={0} y1={toY(tick)} x2={size} y2={toY(tick)} stroke={PIXEL.white2} strokeWidth={1} />
          </G>
        ))}
        <Line x1={0} y1={toY(0)} x2={size} y2={toY(0)} stroke={PIXEL.ink} strokeWidth={2} />
        <Line x1={toX(0)} y1={0} x2={toX(0)} y2={size} stroke={PIXEL.ink} strokeWidth={2} />
        {segments.map((points, index) => (
          <Polyline key={index} points={points} fill="none" stroke={PIXEL.red} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
        ))}
      </Svg>
    </View>
  );
}

/** Een tandwiel als pixelachtig wiel: tanden rondom, de straal volgt het aantal tanden. */
function gearPath(cx: number, cy: number, radius: number, teeth: number): string {
  const count = Math.max(8, Math.round(teeth / 2));
  const parts: string[] = [];
  for (let index = 0; index < count * 2; index += 1) {
    const angle = (index / (count * 2)) * Math.PI * 2;
    const next = ((index + 1) / (count * 2)) * Math.PI * 2;
    const r = index % 2 === 0 ? radius + 5 : radius;
    parts.push(`${index === 0 ? 'M' : 'L'}${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
    parts.push(`L${(cx + r * Math.cos(next)).toFixed(1)},${(cy + r * Math.sin(next)).toFixed(1)}`);
  }
  return `${parts.join(' ')} Z`;
}

function Gears({ teeth, rpm }: { teeth: number[]; rpm: number }) {
  const radii = teeth.map((count) => 14 + count * 0.55);
  const width = radii.reduce((sum, r) => sum + r * 2 + 6, 0) + 10;
  let x = 5;
  const centers = radii.map((r) => {
    const cx = x + r + 3;
    x += r * 2 + 6;
    return cx;
  });
  const height = Math.max(...radii) * 2 + 50;
  const label = teeth.map((count) => t(`${count} tanden`, `${count} teeth`)).join(', ');
  return (
    <View style={styles.plate} accessible accessibilityLabel={t(`${label}; het eerste draait ${rpm} tpm`, `${label}; the first turns at ${rpm} rpm`)}>
      <Svg width={Math.min(300, width)} height={height * (Math.min(300, width) / width)} viewBox={`0 0 ${width} ${height}`}>
        {teeth.map((count, index) => (
          <G key={index}>
            <Path d={gearPath(centers[index], height / 2 - 8, radii[index], count)} fill={index === 0 ? PIXEL.gold : PIXEL.steel} stroke={PIXEL.ink} strokeWidth={2.5} />
            <Circle cx={centers[index]} cy={height / 2 - 8} r={radii[index] * 0.55} fill={PIXEL.white} stroke={PIXEL.ink} strokeWidth={2} />
            <SvgText x={centers[index]} y={height / 2 - 2} fontSize={14} fontWeight="700" fill={PIXEL.ink} textAnchor="middle">
              {String(count)}
            </SvgText>
          </G>
        ))}
        <SvgText x={centers[0]} y={height - 4} fontSize={13} fontWeight="700" fill={PIXEL.ink} textAnchor="middle">
          {`${rpm} tpm`}
        </SvgText>
        <SvgText x={centers[centers.length - 1]} y={height - 4} fontSize={15} fontWeight="700" fill={PIXEL.red} textAnchor="middle">
          ?
        </SvgText>
      </Svg>
    </View>
  );
}

function Lever({ weight, left, right }: { weight: number; left: number; right: number }) {
  const unit = 18;
  const pivot = 140;
  const beamY = 60;
  return (
    <View
      style={styles.plate}
      accessible
      accessibilityLabel={t(
        `${weight} kg op ${left} m links van het steunpunt, rechts op ${right} m`,
        `${weight} kg at ${left} m left of the pivot, right side at ${right} m`,
      )}
    >
      <Svg width={280} height={130} viewBox="0 0 280 130">
        <Rect x={pivot - 6 * unit - 6} y={beamY - 4} width={12 * unit + 12} height={8} fill={PIXEL.wood} stroke={PIXEL.ink} strokeWidth={2} />
        <Path d={`M${pivot - 18},${beamY + 40} L${pivot},${beamY + 4} L${pivot + 18},${beamY + 40} Z`} fill={PIXEL.yellow} stroke={PIXEL.ink} strokeWidth={2.5} />
        {Array.from({ length: 13 }, (_, index) => (
          <Rect key={index} x={pivot + (index - 6) * unit - 1} y={beamY + 4} width={2} height={4} fill={PIXEL.ink} />
        ))}
        <Line x1={pivot - left * unit} y1={beamY + 4} x2={pivot - left * unit} y2={beamY + 24} stroke={PIXEL.ink} strokeWidth={2} />
        <Rect x={pivot - left * unit - 18} y={beamY + 24} width={36} height={28} rx={4} fill={PIXEL.slate} stroke={PIXEL.ink} strokeWidth={2} />
        <SvgText x={pivot - left * unit} y={beamY + 43} fontSize={13} fontWeight="700" fill={PIXEL.white} textAnchor="middle">
          {`${weight} kg`}
        </SvgText>
        <Line x1={pivot + right * unit} y1={beamY + 4} x2={pivot + right * unit} y2={beamY + 24} stroke={PIXEL.ink} strokeWidth={2} />
        <Rect x={pivot + right * unit - 18} y={beamY + 24} width={36} height={28} rx={4} fill={PIXEL.white} stroke={PIXEL.red} strokeWidth={2.5} strokeDasharray="4 3" />
        <SvgText x={pivot + right * unit} y={beamY + 44} fontSize={16} fontWeight="700" fill={PIXEL.red} textAnchor="middle">
          ?
        </SvgText>
        <SvgText x={pivot - (left * unit) / 2} y={beamY - 12} fontSize={12} fontWeight="700" fill={PIXEL.ink} textAnchor="middle">
          {`${left} m`}
        </SvgText>
        <SvgText x={pivot + (right * unit) / 2} y={beamY - 12} fontSize={12} fontWeight="700" fill={PIXEL.ink} textAnchor="middle">
          {`${right} m`}
        </SvgText>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  // Een eigen, vaste tegel: de tekeningen hebben hun eigen kleuren, ook in het donker.
  plate: {
    alignSelf: 'stretch',
    minHeight: 150,
    borderRadius: 20,
    backgroundColor: PIXEL.tiles.fog,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    gap: 6,
  },
  big: { fontFamily: FONTS.bold, fontSize: 44, color: PIXEL.ink, letterSpacing: -0.5 },
  mono: { letterSpacing: 4 },
  caption: { fontFamily: FONTS.medium, fontSize: 12, color: PIXEL.slate },
  matrix: { flexDirection: 'row', alignItems: 'stretch' },
  bracket: { width: 10, borderColor: PIXEL.ink, borderTopWidth: 3, borderBottomWidth: 3 },
  bracketLeft: { borderLeftWidth: 3 },
  bracketRight: { borderRightWidth: 3 },
  matrixRows: { paddingHorizontal: 10, paddingVertical: 4, gap: 2 },
  matrixRow: { flexDirection: 'row' },
  matrixCell: { minWidth: 56, textAlign: 'center', fontFamily: FONTS.bold, fontSize: 32, color: PIXEL.ink, fontVariant: ['tabular-nums'] },
  matrixCellSmall: { minWidth: 48, fontSize: 28 },
});
