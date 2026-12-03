import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { t } from '../../i18n';
import { GRAPHS, type Visual } from '../../spel/rounds';
import { FONTS, PIXEL } from '../../theme/tokens';

/**
 * De tekening bij een opgave van een snel spelletje. Alles in het palet van de
 * pixelart (`PIXEL`), op een eigen tegel: zo leest het ook in het donkere thema.
 */
export function RoundVisual({ visual }: { visual: Visual }) {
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
    case 'resistor':
      return <Resistor bands={visual.bands} />;
    case 'gate':
      return <Gate gate={visual.gate} a={visual.a} b={visual.b} />;
    case 'graph':
      return <Graph fn={visual.fn} />;
    case 'gears':
      return <Gears teeth={visual.teeth} rpm={visual.rpm} />;
    case 'lever':
      return <Lever weight={visual.weight} left={visual.left} right={visual.right} />;
  }
}

/** Zwart tot wit, 0 tot 9. */
const BAND_COLORS = ['#1D1D1F', '#7A5236', '#C8372D', '#E07A2E', '#FFD23F', '#2F9E6B', '#4F7FD0', '#7A5BC7', '#8E95A3', '#F4F5F7'];
const BAND_NAMES: [string, string][] = [
  ['zwart', 'black'], ['bruin', 'brown'], ['rood', 'red'], ['oranje', 'orange'], ['geel', 'yellow'],
  ['groen', 'green'], ['blauw', 'blue'], ['paars', 'violet'], ['grijs', 'grey'], ['wit', 'white'],
];

function Resistor({ bands }: { bands: number[] }) {
  const label = bands.map((band) => t(BAND_NAMES[band][0], BAND_NAMES[band][1])).join(', ');
  return (
    <View style={styles.plate} accessible accessibilityLabel={t(`Banden: ${label}`, `Bands: ${label}`)}>
      <Svg width={260} height={90} viewBox="0 0 26 9">
        <Rect x={0} y={4} width={26} height={1} fill={PIXEL.steel2} />
        <Rect x={5} y={1} width={16} height={7} fill={PIXEL.ink} />
        <Rect x={6} y={2} width={14} height={5} fill={PIXEL.stone} />
        {bands.map((band, index) => (
          <Rect key={index} x={8 + index * 3} y={2} width={2} height={5} fill={BAND_COLORS[band]} />
        ))}
        {/* De toleranteband, goud: zo weet je aan welke kant je begint. */}
        <Rect x={17} y={2} width={1} height={5} fill={PIXEL.gold} />
      </Svg>
      <Text style={styles.caption}>{t('Goud staat rechts', 'Gold is on the right')}</Text>
    </View>
  );
}

function Gate({ gate, a, b }: { gate: string; a: number; b: number }) {
  return (
    <View style={styles.plate} accessible accessibilityLabel={`${a} ${gate} ${b}`}>
      <Svg width={260} height={110} viewBox="0 0 260 110">
        <Line x1={40} y1={35} x2={95} y2={35} stroke={PIXEL.ink} strokeWidth={4} />
        <Line x1={40} y1={75} x2={95} y2={75} stroke={PIXEL.ink} strokeWidth={4} />
        <Line x1={175} y1={55} x2={220} y2={55} stroke={PIXEL.ink} strokeWidth={4} />
        <Rect x={95} y={15} width={80} height={80} rx={14} fill={PIXEL.blue} stroke={PIXEL.ink} strokeWidth={4} />
        <SvgText x={135} y={62} fontSize={20} fontWeight="700" fill={PIXEL.white} textAnchor="middle">
          {gate}
        </SvgText>
        <SvgText x={22} y={42} fontSize={22} fontWeight="700" fill={PIXEL.ink} textAnchor="middle">
          {String(a)}
        </SvgText>
        <SvgText x={22} y={82} fontSize={22} fontWeight="700" fill={PIXEL.ink} textAnchor="middle">
          {String(b)}
        </SvgText>
        <SvgText x={240} y={62} fontSize={22} fontWeight="700" fill={PIXEL.red} textAnchor="middle">
          ?
        </SvgText>
      </Svg>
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
});
