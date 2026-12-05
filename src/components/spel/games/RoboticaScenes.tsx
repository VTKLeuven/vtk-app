import { memo, useMemo } from 'react';
import Svg, { Circle, Ellipse, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { t } from '../../../i18n';
import { FIX_NAMES } from '../../../spel/robotica';
import {
  DT,
  lineY,
  type ArmRun,
  type BalanceRun,
  type DroneRun,
  type FixId,
  type GantryRun,
  type GripperRun,
  type LineRun,
  type Pole,
  type RoverRun,
  type Run,
} from '../../../spel/roboticaSim';
import { FONTS, PIXEL, type PixelTile } from '../../../theme/tokens';
import { BeamScene, CartPoleScene, ConveyorScene, SliderScene, WaiterScene } from './RoboticaMachines';
import { at, clamp, deg, Grid, INK, Meter, SCENE_H, SCENE_W, Spark } from './RoboticaParts';

export { SCENE_H, SCENE_W } from './RoboticaParts';

/**
 * De beelden van Robotdokter: per soort robot een tekening in SVG die een
 * simulatie (`roboticaSim.ts`) beeld per beeld afspeelt, in de pixelstijl van de
 * andere spelletjes (inktranden, de kleuren van `PIXEL`, een pastel tegel). Alles
 * staat in een vak van 320 op 180; de oscilloscoop eronder tekent wat er gemeten
 * werd.
 */

/** De pastel tegel achter elke soort robot. */
export const SCENE_TILES: Record<Run['scene'], PixelTile> = {
  arm: 'fog',
  drone: 'sky',
  rover: 'fog',
  gantry: 'sand',
  gripper: 'peach',
  balance: 'lilac',
  line: 'mint',
  waiter: 'rose',
  beam: 'sage',
  conveyor: 'periwinkle',
  slider: 'yellow',
  cartpole: 'sky',
};

type SceneProps = {
  run: Run;
  /** Het beeld van de simulatie dat nu getoond wordt. */
  k: number;
  /** Seconden sinds het begin, ook na het einde: voor wat blijft bewegen (propellers, rimpels). */
  time: number;
  /** De fout, als dit een ingreep is: de balansrobot schuift zijn polen van daar. */
  base: Run | null;
};

export const Scene = memo(function Scene({ run, k, time, base, width }: SceneProps & { width: number }) {
  return (
    <Svg width={width} height={(width * SCENE_H) / SCENE_W} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}>
      {run.scene === 'arm' ? <ArmScene run={run} k={k} time={time} /> : null}
      {run.scene === 'drone' ? <DroneScene run={run} k={k} time={time} /> : null}
      {run.scene === 'rover' ? <RoverScene run={run} k={k} time={time} /> : null}
      {run.scene === 'gantry' ? <GantryScene run={run} k={k} /> : null}
      {run.scene === 'gripper' ? <GripperScene run={run} k={k} time={time} /> : null}
      {run.scene === 'balance' ? <BalanceScene run={run} k={k} time={time} base={base?.scene === 'balance' ? base : null} /> : null}
      {run.scene === 'line' ? <LineScene run={run} k={k} /> : null}
      {run.scene === 'waiter' ? <WaiterScene run={run} k={k} time={time} /> : null}
      {run.scene === 'beam' ? <BeamScene run={run} k={k} time={time} /> : null}
      {run.scene === 'conveyor' ? <ConveyorScene run={run} k={k} time={time} /> : null}
      {run.scene === 'slider' ? <SliderScene run={run} k={k} /> : null}
      {run.scene === 'cartpole' ? <CartPoleScene run={run} k={k} /> : null}
      {run.idle ? <IdlePart fix={run.idle} time={time} spot={IDLE_SPOT[run.scene] ?? { y: 34 }} /> : null}
    </Svg>
  );
});

/** Waar het stille onderdeel staat: links onder het label, behalve waar de robot daar komt. */
const IDLE_SPOT: Partial<Record<Run['scene'], { y: number; right?: boolean }>> = {
  slider: { y: 60 },
  gantry: { y: 4, right: true },
  drone: { y: 100, right: true },
};

/** Onderdelen die iets meten of schatten; de rest grijpt in op de motor. */
const SEES: ReadonlySet<FixId> = new Set(['encoder', 'resolution', 'imu', 'current', 'vo', 'kalman']);

/**
 * Een ingreep die hier niets verandert: de robot doet exact hetzelfde als zonder.
 * Het onderdeel zit er wel, onder het label van de proef, met een lampje dat
 * stand-by knippert en nooit gaat branden. Zo zie je dat het meedeed.
 */
function IdlePart({ fix, time, spot }: { fix: FixId; time: number; spot: { y: number; right?: boolean } }) {
  const name = FIX_NAMES[fix];
  const state = SEES.has(fix) ? t('ziet de fout niet', "can't see the fault") : t('grijpt niet in', 'never steps in');
  // Twee regels: smal genoeg om naast de robot te passen.
  const width = 34 + Math.max(name.length * 5.4, state.length * 4.5);
  const blink = time % 1.4 < 0.1;
  const { y } = spot;
  const left = spot.right ? SCENE_W - 8 - width : 8;
  return (
    <G>
      <Rect x={left} y={y} width={width} height={30} rx={10} fill={PIXEL.white} stroke={INK} strokeWidth={1.5} />
      <Circle cx={left + 13} cy={y + 15} r={5} fill={blink ? PIXEL.orange : PIXEL.white2} stroke={INK} strokeWidth={1.2} />
      {blink ? <Circle cx={left + 13} cy={y + 15} r={8} fill={PIXEL.orange} opacity={0.3} /> : null}
      <SvgText x={left + 24} y={y + 13} fontSize={9.5} fontFamily={FONTS.bold} fill={INK}>
        {name}
      </SvgText>
      <SvgText x={left + 24} y={y + 24} fontSize={8.5} fontFamily={FONTS.semibold} fill={PIXEL.slate}>
        {state}
      </SvgText>
    </G>
  );
}

// ── Robotarm ────────────────────────────────────────────────────────────────────

function ArmScene({ run, k, time }: { run: ArmRun; k: number; time: number }) {
  const sx = 96;
  const sy = 126;
  const length = 92;
  const tip = (theta: number) => [sx + length * Math.cos(theta), sy - length * Math.sin(theta)] as const;
  const theta = at(run.angle, k);
  const [tx, ty] = tip(theta);
  const [gx, gy] = tip(run.target);
  const effort = at(run.effort, k);
  const maxed = Math.abs(effort) > 0.99;
  // Het spoor van de grijper: de laatste halve seconde, steeds vager.
  const trail = [];
  for (let back = 24; back > 0; back -= 3) {
    const [ax, ay] = tip(at(run.angle, k - back));
    const [bx, by] = tip(at(run.angle, k - back + 3));
    trail.push(<Line key={back} x1={ax} y1={ay} x2={bx} y2={by} stroke={PIXEL.orange} strokeWidth={4} strokeLinecap="round" opacity={0.6 * (1 - back / 27)} />);
  }
  const integ = run.integ ? at(run.integ, k) : null;
  const buzz = run.buzz ? at(run.buzz, k) : 0;
  const heat = run.heat ? at(run.heat, k) : null;
  return (
    <G>
      <Grid step={20} color={PIXEL.white} opacity={0.6} />
      <Rect x={0} y={158} width={SCENE_W} height={22} fill={PIXEL.steel} />
      <Rect x={0} y={158} width={SCENE_W} height={3} fill={PIXEL.steel2} />
      {/* Het doel: de arm in stippellijn en een vizier waar de grijper moet komen. */}
      <Line x1={sx} y1={sy} x2={gx} y2={gy} stroke={PIXEL.yellow} strokeWidth={13} strokeLinecap="round" opacity={0.45} />
      <Line x1={sx} y1={sy} x2={gx} y2={gy} stroke={PIXEL.gold} strokeWidth={2} strokeDasharray="5 4" />
      <Circle cx={gx} cy={gy} r={11} fill="none" stroke={PIXEL.gold} strokeWidth={2.5} strokeDasharray="4 3" />
      <Line x1={gx - 16} y1={gy} x2={gx + 16} y2={gy} stroke={PIXEL.gold} strokeWidth={2} />
      <Line x1={gx} y1={gy - 16} x2={gx} y2={gy + 16} stroke={PIXEL.gold} strokeWidth={2} />
      {trail}
      {/* De sokkel met de motor. */}
      <Path d={`M${sx - 30},158 L${sx - 22},${sy + 8} L${sx + 22},${sy + 8} L${sx + 30},158 Z`} fill={PIXEL.slate} stroke={INK} strokeWidth={2} />
      <Rect x={sx - 10} y={sy + 16} width={20} height={6} fill={maxed ? PIXEL.red : PIXEL.green} />
      {/* De arm. */}
      <Line x1={sx} y1={sy} x2={tx} y2={ty} stroke={INK} strokeWidth={16} strokeLinecap="round" />
      <Line x1={sx} y1={sy} x2={tx} y2={ty} stroke={PIXEL.orange} strokeWidth={11} strokeLinecap="round" />
      <Line x1={sx + Math.cos(theta) * 14} y1={sy - Math.sin(theta) * 14} x2={tx - Math.cos(theta) * 14} y2={ty + Math.sin(theta) * 14} stroke={PIXEL.yellow} strokeWidth={3} strokeLinecap="round" opacity={0.8} />
      <Circle cx={sx} cy={sy} r={12} fill={PIXEL.steel} stroke={INK} strokeWidth={2} />
      <Circle cx={sx} cy={sy} r={4} fill={INK} />
      {/* Een zoemende motor: trillende boogjes naast het gewricht. */}
      {buzz > 0.15
        ? [1, 2, 3].map((ring) => (
            <Path
              key={ring}
              d={`M${sx - 16 - ring * 6},${sy - 8 - ring * 2} q-5,${8 + ring * 2} 0,${16 + ring * 4}`}
              fill="none"
              stroke={PIXEL.red}
              strokeWidth={2}
              strokeLinecap="round"
              opacity={Math.min(1, buzz * 1.4) * (Math.floor(time * 24 + ring) % 2 ? 1 : 0.35)}
            />
          ))
        : null}
      {/* De grijper aan het uiteinde. */}
      <G transform={`translate(${tx} ${ty}) rotate(${-deg(theta)})`}>
        <Rect x={2} y={-9} width={8} height={18} fill={PIXEL.steel2} stroke={INK} strokeWidth={2} />
        <Path d="M10,-9 L19,-11 L19,-5 L12,-4 Z" fill={PIXEL.steel} stroke={INK} strokeWidth={1.5} />
        <Path d="M10,9 L19,11 L19,5 L12,4 Z" fill={PIXEL.steel} stroke={INK} strokeWidth={1.5} />
      </G>
      {run.load ? (
        <G>
          <Line x1={tx} y1={ty + 6} x2={tx} y2={ty + 20} stroke={INK} strokeWidth={2} />
          <Rect x={tx - 13} y={ty + 20} width={26} height={18} rx={3} fill={PIXEL.brick} stroke={INK} strokeWidth={2} />
          <SvgText x={tx} y={ty + 33} fontSize={9} fontFamily={FONTS.bold} fill={PIXEL.white} textAnchor="middle">
            5 kg
          </SvgText>
        </G>
      ) : null}
      {/* Wat de motor geeft, en de integrator waar ze ertoe doet. */}
      <Meter x={292} label="u" value={Math.abs(effort)} color={maxed ? PIXEL.red : Math.abs(effort) > 0.8 ? PIXEL.orange : PIXEL.green} blink={maxed ? time : null} />
      {integ !== null ? <Meter x={266} label="∫e" value={Math.abs(integ)} color={PIXEL.violet} blink={null} /> : null}
      {heat !== null ? <Meter x={266} label="°C" value={heat} color={heat > 0.7 ? PIXEL.red : heat > 0.4 ? PIXEL.orange : PIXEL.green} blink={heat > 0.85 ? time : null} /> : null}
    </G>
  );
}

// ── Drone ───────────────────────────────────────────────────────────────────────

function DroneScene({ run, k, time }: { run: DroneRun; k: number; time: number }) {
  const toX = (meters: number) => 190 + meters * 55;
  const x = toX(at(run.x, k));
  const y = 78 + Math.sin(time * 3) * 2;
  const tilt = at(run.tilt, k);
  const estimate = at(run.estimate, k);
  const hit = run.hitAt !== null && k >= run.hitAt;
  const wall = toX(run.wall) - 22;
  return (
    <G>
      {/* Een hal: een bakstenen muur links, een vloer met het platform. */}
      <Rect x={0} y={0} width={wall} height={SCENE_H} fill={PIXEL.brick} />
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((row) => (
        <G key={row}>
          <Line x1={0} y1={row * 20} x2={wall} y2={row * 20} stroke={PIXEL.brick2} strokeWidth={2} />
          <Line x1={row % 2 ? wall / 2 : wall / 4} y1={row * 20} x2={row % 2 ? wall / 2 : wall / 4} y2={row * 20 + 20} stroke={PIXEL.brick2} strokeWidth={2} />
        </G>
      ))}
      <Line x1={wall} y1={0} x2={wall} y2={SCENE_H} stroke={INK} strokeWidth={2} />
      <Rect x={wall} y={160} width={SCENE_W - wall} height={20} fill={PIXEL.stone} />
      <Line x1={wall} y1={160} x2={SCENE_W} y2={160} stroke={INK} strokeWidth={2} />
      <Ellipse cx={toX(0)} cy={163} rx={30} ry={5} fill={PIXEL.yellow} stroke={INK} strokeWidth={2} />
      <SvgText x={toX(0)} y={166.5} fontSize={8} fontFamily={FONTS.bold} fill={INK} textAnchor="middle">
        H
      </SvgText>
      {/* De schaduw volgt de drone over de vloer. */}
      <Ellipse cx={x} cy={163} rx={22} ry={3} fill={INK} opacity={0.15} />
      {/* De luchtstroom onder de rotors. */}
      {[0, 1, 2, 3].map((index) => {
        const phase = (time * 1.6 + index / 4) % 1;
        return (
          <Line
            key={index}
            x1={x - 26 + (index % 2) * 52}
            y1={y + 10 + phase * 50}
            x2={x - 26 + (index % 2) * 52}
            y2={y + 18 + phase * 50}
            stroke={PIXEL.white}
            strokeWidth={2}
            strokeLinecap="round"
            opacity={0.8 * (1 - phase)}
          />
        );
      })}
      {/* Wat de drone denkt: recht. */}
      <G transform={`translate(${x} ${y}) rotate(${deg(estimate)})`} opacity={0.9}>
        <Line x1={-38} y1={-4} x2={38} y2={-4} stroke={PIXEL.blue} strokeWidth={2} strokeDasharray="4 3" />
        <Rect x={-16} y={-8} width={32} height={14} rx={4} fill="none" stroke={PIXEL.blue} strokeWidth={2} strokeDasharray="4 3" />
      </G>
      <G transform={`translate(${x} ${y}) rotate(${deg(tilt)})`}>
        <Line x1={-34} y1={-4} x2={34} y2={-4} stroke={INK} strokeWidth={4} strokeLinecap="round" />
        {[-34, 34].map((side, index) => {
          const spin = Math.abs(Math.cos(time * 38 + index * 1.3));
          return (
            <G key={side}>
              <Rect x={side - 4} y={-10} width={8} height={7} fill={PIXEL.slate} stroke={INK} strokeWidth={1.5} />
              <Ellipse cx={side} cy={-12} rx={3 + spin * 13} ry={2.4} fill={PIXEL.white2} stroke={INK} strokeWidth={1} opacity={0.9} />
            </G>
          );
        })}
        <Rect x={-16} y={-8} width={32} height={14} rx={4} fill={PIXEL.navy} stroke={INK} strokeWidth={2} />
        <Rect x={-10} y={-4} width={20} height={4} rx={1} fill={PIXEL.yellow} />
        <Circle cx={12} cy={3} r={2} fill={Math.floor(time * 4) % 2 ? PIXEL.green : PIXEL.red} />
      </G>
      {hit ? <Spark x={wall + 2} y={y} size={10} /> : null}
      {/* Twee kunstmatige horizonten: wat de drone denkt, en hoe hij echt hangt. */}
      <Horizon x={232} y={26} angle={estimate} label={t('denkt', 'thinks')} />
      <Horizon x={284} y={26} angle={tilt} label={t('echt', 'real')} />
    </G>
  );
}

function Horizon({ x, y, angle, label }: { x: number; y: number; angle: number; label: string }) {
  const r = 17;
  // Drie keer zo scheef getekend als echt: anders zie je tien graden niet.
  const shown = deg(angle) * 3;
  return (
    <G>
      <Circle cx={x} cy={y} r={r + 3} fill={PIXEL.navy} stroke={INK} strokeWidth={2} />
      <G transform={`translate(${x} ${y}) rotate(${shown})`}>
        <Path d={`M${-r},0 A${r},${r} 0 0 1 ${r},0 Z`} fill={PIXEL.blue} />
        <Path d={`M${-r},0 A${r},${r} 0 0 0 ${r},0 Z`} fill={PIXEL.wood} />
        <Line x1={-r} y1={0} x2={r} y2={0} stroke={PIXEL.white} strokeWidth={2} />
      </G>
      <Line x1={x - 11} y1={y} x2={x - 4} y2={y} stroke={PIXEL.yellow} strokeWidth={3} strokeLinecap="round" />
      <Line x1={x + 4} y1={y} x2={x + 11} y2={y} stroke={PIXEL.yellow} strokeWidth={3} strokeLinecap="round" />
      <Circle cx={x} cy={y} r={2} fill={PIXEL.yellow} />
      <Rect x={x - 21} y={y + r + 3} width={42} height={13} rx={6} fill={PIXEL.white} stroke={INK} strokeWidth={1.5} />
      <SvgText x={x} y={y + r + 13} fontSize={8.5} fontFamily={FONTS.bold} fill={INK} textAnchor="middle">
        {label}
      </SvgText>
    </G>
  );
}

// ── Rover (van bovenaf) ─────────────────────────────────────────────────────────

function RoverBody({ x, y, heading, ghost, wheelPhase }: { x: number; y: number; heading: number; ghost?: boolean; wheelPhase: number }) {
  const dash = ghost ? '4 3' : undefined;
  return (
    <G transform={`translate(${x} ${y}) rotate(${-deg(heading)})`} opacity={ghost ? 0.85 : 1}>
      {[-1, 1].map((side) => (
        <G key={side}>
          <Rect x={-10} y={side * 11 - 4} width={20} height={8} rx={2} fill={ghost ? 'none' : INK} stroke={ghost ? PIXEL.blue : INK} strokeWidth={ghost ? 2 : 1} strokeDasharray={dash} />
          {!ghost
            ? [0, 1, 2].map((tread) => (
                <Line
                  key={tread}
                  x1={-8 + ((tread * 7 + wheelPhase) % 18)}
                  y1={side * 11 - 3}
                  x2={-8 + ((tread * 7 + wheelPhase) % 18)}
                  y2={side * 11 + 3}
                  stroke={PIXEL.slate}
                  strokeWidth={2}
                />
              ))
            : null}
        </G>
      ))}
      <Rect x={-13} y={-8} width={26} height={16} rx={4} fill={ghost ? 'none' : PIXEL.yellow} stroke={ghost ? PIXEL.blue : INK} strokeWidth={2} strokeDasharray={dash} />
      {!ghost ? (
        <G>
          <Rect x={4} y={-5} width={6} height={10} rx={2} fill={INK} />
          <Circle cx={7} cy={-2} r={1.2} fill={PIXEL.water} />
          <Circle cx={7} cy={2} r={1.2} fill={PIXEL.water} />
        </G>
      ) : null}
    </G>
  );
}

function RoverScene({ run, k, time }: { run: RoverRun; k: number; time: number }) {
  const scale = 85;
  const toX = (meters: number) => 22 + meters * scale;
  const toY = (meters: number) => 90 - meters * scale;
  const wallTop = toY(run.halfWidth);
  const wallBottom = toY(-run.halfWidth);
  const x = at(run.x, k);
  const y = at(run.y, k);
  const slip = at(run.slip, k);
  const real = useMemo(() => run.x.map((value, index) => `${toX(value).toFixed(1)},${toY(run.y[index]).toFixed(1)}`), [run]);
  const ghost = useMemo(() => run.ghostX.map((value, index) => `${toX(value).toFixed(1)},${toY(run.ghostY[index]).toFixed(1)}`), [run]);
  const docked = run.dock !== null && Math.abs(at(run.x, k) - run.dock) < 0.06 && k > 10;
  const hit = run.hitAt !== null && k >= run.hitAt;
  return (
    <G>
      <Rect x={0} y={wallTop} width={SCENE_W} height={wallBottom - wallTop} fill={PIXEL.white} />
      {/* Vloertegels van een halve meter. */}
      {Array.from({ length: 8 }, (_, index) => (
        <Line key={index} x1={toX(index * 0.5)} y1={wallTop} x2={toX(index * 0.5)} y2={wallBottom} stroke={PIXEL.white2} strokeWidth={1.5} />
      ))}
      <Line x1={0} y1={90} x2={SCENE_W} y2={90} stroke={PIXEL.white2} strokeWidth={1.5} />
      <Rect x={0} y={0} width={SCENE_W} height={wallTop} fill={PIXEL.slate} />
      <Rect x={0} y={wallBottom} width={SCENE_W} height={SCENE_H - wallBottom} fill={PIXEL.slate} />
      {/* Gele strepen langs de muren, zoals in een fabriekshal. */}
      {[wallTop - 3, wallBottom + 3].map((edge) => (
        <G key={edge}>
          <Line x1={0} y1={edge} x2={SCENE_W} y2={edge} stroke={INK} strokeWidth={6} />
          <Line x1={0} y1={edge} x2={SCENE_W} y2={edge} stroke={PIXEL.yellow} strokeWidth={6} strokeDasharray="7 7" />
        </G>
      ))}
      {run.dock === null ? <Line x1={toX(0)} y1={90} x2={toX(run.length)} y2={90} stroke={PIXEL.gold} strokeWidth={2.5} strokeDasharray="8 6" /> : null}
      {run.puddle ? (
        <G>
          <Ellipse
            cx={toX((run.puddle[0] + run.puddle[1]) / 2)}
            cy={92}
            rx={((run.puddle[1] - run.puddle[0]) / 2) * scale + 6}
            ry={34}
            fill={PIXEL.water}
            stroke={PIXEL.blue}
            strokeWidth={2}
            opacity={0.85}
          />
          {[0, 1, 2].map((ring) => {
            const phase = (time * 0.6 + ring / 3) % 1;
            return (
              <Ellipse
                key={ring}
                cx={toX(1.35 + ring * 0.15)}
                cy={84 + ring * 8}
                rx={6 + phase * 22}
                ry={3 + phase * 10}
                fill="none"
                stroke={PIXEL.white}
                strokeWidth={1.5}
                opacity={1 - phase}
              />
            );
          })}
        </G>
      ) : null}
      {run.dock !== null ? (
        <G>
          <Rect x={toX(run.dock) + 16} y={74} width={18} height={32} rx={3} fill={docked ? PIXEL.green : PIXEL.navy} stroke={INK} strokeWidth={2} />
          <Path
            d={`M${toX(run.dock) + 27},79 l-6,11 h5 l-3,11 l8,-13 h-5 l3,-9 z`}
            fill={docked && Math.floor(time * 4) % 2 ? PIXEL.white : PIXEL.yellow}
          />
        </G>
      ) : null}
      <Polyline points={ghost.slice(0, k + 1).join(' ')} fill="none" stroke={PIXEL.blue} strokeWidth={2} strokeDasharray="5 4" opacity={0.8} />
      <Polyline points={real.slice(0, k + 1).join(' ')} fill="none" stroke={PIXEL.orange} strokeWidth={3} strokeLinecap="round" opacity={0.9} />
      <RoverBody x={toX(at(run.ghostX, k))} y={toY(at(run.ghostY, k))} heading={at(run.ghostHeading, k)} ghost wheelPhase={0} />
      {/* Doorslaande wielen: spatten achter de rover. */}
      {slip > 0
        ? [0, 1, 2, 3, 4].map((drop) => {
            const phase = (time * 3 + drop / 5) % 1;
            return (
              <Circle
                key={drop}
                cx={toX(x) - 16 - phase * 22}
                cy={toY(y) + (drop % 2 ? -11 : 11) + Math.sin(drop * 2.1) * 6 * phase}
                r={2.2 * (1 - phase) + 0.6}
                fill={PIXEL.blue}
                opacity={1 - phase}
              />
            );
          })
        : null}
      <RoverBody x={toX(x)} y={toY(y)} heading={at(run.heading, k)} wheelPhase={(k * DT * 60 * (1 + slip * 2)) % 18} />
      {hit ? <Spark x={toX(x) + 8} y={y < 0 ? wallBottom : wallTop} size={9} /> : null}
    </G>
  );
}

// ── Portaalrobot ────────────────────────────────────────────────────────────────

function GantryScene({ run, k }: { run: GantryRun; k: number }) {
  const toX = (meters: number) => 30 + meters * 80;
  const x = toX(at(run.x, k));
  const cmd = toX(at(run.cmd, k));
  const fall = 0.35 / DT;
  const carrying = run.drops.filter((drop) => drop.at <= k).length < run.slots.length;
  return (
    <G>
      <Grid step={16} color={PIXEL.white} opacity={0.5} />
      {/* De rails en de staanders. */}
      <Rect x={10} y={22} width={300} height={10} fill={PIXEL.slate} stroke={INK} strokeWidth={2} />
      <Rect x={10} y={32} width={10} height={130} fill={PIXEL.slate2} stroke={INK} strokeWidth={2} />
      <Rect x={300} y={32} width={10} height={130} fill={PIXEL.slate2} stroke={INK} strokeWidth={2} />
      <Rect x={0} y={160} width={SCENE_W} height={20} fill={PIXEL.wood} />
      <Line x1={0} y1={160} x2={SCENE_W} y2={160} stroke={INK} strokeWidth={2} />
      {/* De vakken, met wat er al in viel. */}
      {run.slots.map((slot, index) => {
        const cx = toX(slot);
        const half = (run.slotWidth / 2) * 80;
        const drop = run.drops[index];
        const landed = drop && k >= drop.at + fall;
        const good = drop && Math.abs(drop.x - slot) < 0.1;
        return (
          <G key={slot}>
            <Path d={`M${cx - half - 4},128 V160 H${cx + half + 4} V128`} fill="none" stroke={INK} strokeWidth={4} />
            <Path d={`M${cx - half - 4},128 V160 H${cx + half + 4} V128`} fill="none" stroke={PIXEL.steel} strokeWidth={2} />
            <SvgText x={cx} y={174} fontSize={10} fontFamily={FONTS.bold} fill={PIXEL.white} textAnchor="middle">
              {String(index + 1)}
            </SvgText>
            {landed ? <Circle cx={cx} cy={118} r={6} fill={good ? PIXEL.green : PIXEL.red} stroke={INK} strokeWidth={1.5} /> : null}
          </G>
        );
      })}
      {run.drops.map((drop, index) => {
        if (k < drop.at) return null;
        const progress = clamp((k - drop.at) / fall, 0, 1);
        const slot = run.slots[index];
        const good = Math.abs(drop.x - slot) < 0.1;
        const bx = toX(drop.x);
        const half = (run.slotWidth / 2) * 80;
        // Naast het vak blijft een blok scheef op de rand liggen.
        const offRight = drop.x > slot;
        const restY = good ? 141 : 120;
        const restAngle = good ? 0 : offRight ? -24 : 24;
        const y = 76 + (restY - 76) * progress * progress;
        const restX = good ? bx : toX(slot) + (offRight ? half + 2 : -half - 2);
        const cx = bx + (restX - bx) * progress;
        return (
          <G key={drop.at} transform={`translate(${cx} ${y}) rotate(${restAngle * progress})`}>
            <Rect x={-9} y={-9} width={18} height={18} rx={2} fill={PIXEL.blue} stroke={INK} strokeWidth={2} />
            <Rect x={-5} y={-5} width={6} height={4} fill={PIXEL.water} />
          </G>
        );
      })}
      {/* Waar de motor denkt dat hij staat. */}
      <Rect x={cmd - 16} y={34} width={32} height={16} rx={3} fill="none" stroke={PIXEL.blue} strokeWidth={2} strokeDasharray="4 3" />
      <Rect x={x - 16} y={34} width={32} height={16} rx={3} fill={PIXEL.orange} stroke={INK} strokeWidth={2} />
      <Circle cx={x - 7} cy={42} r={3} fill={INK} />
      <Circle cx={x + 7} cy={42} r={3} fill={INK} />
      <Line x1={x} y1={50} x2={x} y2={64} stroke={INK} strokeWidth={2} />
      <Path d={`M${x - 12},64 H${x + 12} V70 H${x + 9} V66 H${x - 9} V70 H${x - 12} Z`} fill={PIXEL.steel} stroke={INK} strokeWidth={1.5} />
      {carrying ? (
        <G>
          <Rect x={x - 9} y={67} width={18} height={18} rx={2} fill={PIXEL.blue} stroke={INK} strokeWidth={2} />
          <Rect x={x - 5} y={71} width={6} height={4} fill={PIXEL.water} />
        </G>
      ) : null}
    </G>
  );
}

// ── Grijper ─────────────────────────────────────────────────────────────────────

function GripperScene({ run, k, time }: { run: GripperRun; k: number; time: number }) {
  const cx = 150;
  const table = 150;
  const half = 22;
  const gap = at(run.gap, k);
  const lift = at(run.lift, k) * 34;
  const force = at(run.force, k);
  const cracked = run.crackAt !== null && k >= run.crackAt;
  const since = cracked && run.crackAt !== null ? (k - run.crackAt) * DT : 0;
  const squeeze = cracked ? 0 : Math.max(0, 1 - gap) * 0.25;
  const eggY = table - 28 - (cracked ? 0 : lift);
  const inner = gap * half;
  const fingerTop = 60 - lift;
  return (
    <G>
      <Grid step={20} color={PIXEL.white} opacity={0.5} />
      <Rect x={0} y={table} width={SCENE_W} height={SCENE_H - table} fill={PIXEL.wood} />
      <Line x1={0} y1={table} x2={SCENE_W} y2={table} stroke={INK} strokeWidth={2} />
      {/* De arm erboven. */}
      <Rect x={cx - 6} y={0} width={12} height={fingerTop - 18} fill={PIXEL.slate} stroke={INK} strokeWidth={2} />
      <Rect x={cx - 46} y={fingerTop - 20} width={92} height={14} rx={3} fill={PIXEL.orange} stroke={INK} strokeWidth={2} />
      {cracked ? (
        <G>
          {/* De dooier loopt uit over de tafel. */}
          <Ellipse cx={cx} cy={table - 2} rx={18 + Math.min(1, since * 2) * 30} ry={4 + Math.min(1, since * 2) * 3} fill={PIXEL.white} stroke={INK} strokeWidth={1.5} />
          <Ellipse cx={cx + 4} cy={table - 3} rx={8 + Math.min(1, since * 2) * 6} ry={4} fill={PIXEL.yellow} stroke={PIXEL.gold} strokeWidth={1} />
          <Path d={`M${cx - 26},${table - 2} q4,-16 12,-14 l3,4 l4,-6 l3,5 l-2,11 z`} fill={PIXEL.cream} stroke={INK} strokeWidth={1.5} />
          <Path d={`M${cx + 30},${table - 2} q-2,-14 -10,-13 l-3,5 l-4,-4 l-1,12 z`} fill={PIXEL.cream} stroke={INK} strokeWidth={1.5} />
          {since < 0.5
            ? [0, 1, 2, 3, 4, 5].map((bit) => {
                const angle = (bit / 6) * Math.PI * 2;
                const r = 10 + since * 90;
                return <Rect key={bit} x={cx + Math.cos(angle) * r} y={eggY + Math.sin(angle) * r * 0.6} width={4} height={4} fill={PIXEL.cream} stroke={INK} strokeWidth={1} />;
              })
            : null}
        </G>
      ) : (
        <G>
          <Ellipse cx={cx} cy={eggY} rx={half * (1 - squeeze)} ry={28 * (1 + squeeze * 0.4)} fill={PIXEL.cream} stroke={INK} strokeWidth={2} />
          <Ellipse cx={cx - 7} cy={eggY - 10} rx={4} ry={7} fill={PIXEL.white} opacity={0.8} />
          {force > 1 ? <Path d={`M${cx - 4},${eggY - 18} l4,6 l-3,5 l4,6`} fill="none" stroke={INK} strokeWidth={1.5} /> : null}
        </G>
      )}
      {/* De vingers. */}
      {[-1, 1].map((side) => {
        const edge = cx + side * inner;
        const outer = edge + side * 10;
        return (
          <Path
            key={side}
            d={`M${Math.min(edge, outer)},${fingerTop - 6} H${Math.max(edge, outer)} V${fingerTop + 70} H${Math.min(edge, outer)} Z`}
            fill={PIXEL.steel}
            stroke={INK}
            strokeWidth={2}
          />
        );
      })}
      {/* Wat de motor voelt: de stroom, en dus de kracht. */}
      <Meter x={286} label="I" value={force / 2} color={force > 1.4 ? PIXEL.red : force > 0.7 ? PIXEL.orange : PIXEL.green} blink={force > 1.3 ? time : null} />
      <Line x1={283} y1={30 + 112 - (1.4 / 2) * 112} x2={305} y2={30 + 112 - (1.4 / 2) * 112} stroke={PIXEL.red} strokeWidth={2} strokeDasharray="3 2" />
    </G>
  );
}

// ── Balansrobot ─────────────────────────────────────────────────────────────────

function BalanceScene({ run, k, time, base }: { run: BalanceRun; k: number; time: number; base: BalanceRun | null }) {
  const floor = 160;
  const wheelR = 15;
  const x = 130 + at(run.x, k) * 70;
  const tilt = at(run.tilt, k);
  const fallen = run.fellAt !== null && k >= run.fellAt;
  const spin = (at(run.x, k) * 70) / wheelR;
  // De polen schuiven van die van de fout naar die van de ingreep.
  const move = base ? clamp(time / 0.8, 0, 1) : 1;
  const ease = move * move * (3 - 2 * move);
  const poles = run.poles.map((pole, index) => {
    const from = base?.poles[index] ?? pole;
    return { re: from.re + (pole.re - from.re) * ease, im: from.im + (pole.im - from.im) * ease };
  });
  return (
    <G>
      <Grid step={20} color={PIXEL.white} opacity={0.5} />
      <Rect x={0} y={floor} width={SCENE_W} height={SCENE_H - floor} fill={PIXEL.steel} />
      <Line x1={0} y1={floor} x2={SCENE_W} y2={floor} stroke={INK} strokeWidth={2} />
      <G transform={`translate(${x} ${floor - wheelR}) rotate(${deg(tilt)})`}>
        <Rect x={-8} y={-92} width={16} height={92} rx={4} fill={PIXEL.steel2} stroke={INK} strokeWidth={2} />
        <Rect x={-3} y={-80} width={6} height={60} rx={2} fill={PIXEL.yellow} opacity={0.8} />
        <Rect x={-19} y={-118} width={38} height={28} rx={7} fill={PIXEL.yellow} stroke={INK} strokeWidth={2} />
        {fallen ? (
          <G>
            {[-8, 8].map((eye) => (
              <G key={eye}>
                <Line x1={eye - 3} y1={-107} x2={eye + 3} y2={-101} stroke={INK} strokeWidth={2} />
                <Line x1={eye + 3} y1={-107} x2={eye - 3} y2={-101} stroke={INK} strokeWidth={2} />
              </G>
            ))}
          </G>
        ) : (
          <G>
            <Circle cx={-8} cy={-104} r={3} fill={INK} />
            <Circle cx={8} cy={-104} r={3} fill={INK} />
          </G>
        )}
        <Line x1={0} y1={-118} x2={0} y2={-126} stroke={INK} strokeWidth={2} />
        <Circle cx={0} cy={-128} r={3} fill={Math.floor(time * 3) % 2 ? PIXEL.red : PIXEL.yellow} />
      </G>
      <G transform={`translate(${x} ${floor - wheelR}) rotate(${deg(spin)})`}>
        <Circle cx={0} cy={0} r={wheelR} fill={INK} />
        <Circle cx={0} cy={0} r={wheelR - 5} fill={PIXEL.slate} />
        <Line x1={-wheelR + 5} y1={0} x2={wheelR - 5} y2={0} stroke={PIXEL.steel} strokeWidth={2} />
        <Line x1={0} y1={-wheelR + 5} x2={0} y2={wheelR - 5} stroke={PIXEL.steel} strokeWidth={2} />
      </G>
      <PolePlot poles={poles} ghost={base ? base.poles : null} />
    </G>
  );
}

/** Het s-vlak: links stabiel, rechts niet. */
function PolePlot({ poles, ghost }: { poles: Pole[]; ghost: Pole[] | null }) {
  const left = 224;
  const top = 10;
  const w = 88;
  const h = 70;
  const ox = left + w / 2;
  const oy = top + h / 2;
  const scale = 9;
  const px = (re: number) => clamp(ox + re * scale, left + 5, left + w - 5);
  const py = (im: number) => clamp(oy - im * scale, top + 5, top + h - 5);
  const cross = (pole: Pole, key: string, faded: boolean) => {
    const color = faded ? PIXEL.slate : pole.re > 0.05 ? PIXEL.red : pole.re > -0.05 ? PIXEL.orange : PIXEL.green;
    const cx = px(pole.re);
    const cy = py(pole.im);
    return (
      <G key={key} opacity={faded ? 0.7 : 1}>
        <Line x1={cx - 4} y1={cy - 4} x2={cx + 4} y2={cy + 4} stroke={color} strokeWidth={3} strokeLinecap="round" />
        <Line x1={cx + 4} y1={cy - 4} x2={cx - 4} y2={cy + 4} stroke={color} strokeWidth={3} strokeLinecap="round" />
      </G>
    );
  };
  return (
    <G>
      <Rect x={left} y={top} width={w} height={h} rx={8} fill={PIXEL.navy} stroke={INK} strokeWidth={2} />
      <Rect x={left + 2} y={top + 2} width={w / 2 - 2} height={h - 4} rx={6} fill={PIXEL.green} opacity={0.18} />
      <Rect x={ox} y={top + 2} width={w / 2 - 2} height={h - 4} rx={6} fill={PIXEL.red} opacity={0.18} />
      <Line x1={left + 4} y1={oy} x2={left + w - 4} y2={oy} stroke={PIXEL.steel2} strokeWidth={1} />
      <Line x1={ox} y1={top + 4} x2={ox} y2={top + h - 4} stroke={PIXEL.steel2} strokeWidth={1} />
      <SvgText x={left + 6} y={top + 12} fontSize={8} fontFamily={FONTS.bold} fill={PIXEL.white2}>
        s
      </SvgText>
      {ghost ? ghost.map((pole, index) => cross(pole, `g${index}`, true)) : null}
      {poles.map((pole, index) => cross(pole, `p${index}`, false))}
    </G>
  );
}

// ── Lijnvolger ──────────────────────────────────────────────────────────────────

function LineScene({ run, k }: { run: LineRun; k: number }) {
  const toX = (meters: number) => 14 + meters * 91;
  const toY = (meters: number) => 92 - meters * 150;
  const track = useMemo(() => {
    const points: string[] = [];
    for (let meters = -0.1; meters <= run.length + 0.1; meters += 0.04) points.push(`${toX(meters).toFixed(1)},${toY(lineY(meters)).toFixed(1)}`);
    return points.join(' ');
  }, [run]);
  const path = useMemo(() => run.x.map((value, index) => `${toX(value).toFixed(1)},${toY(run.y[index]).toFixed(1)}`), [run]);
  const x = toX(at(run.x, k));
  const y = toY(at(run.y, k));
  const off = Math.abs(at(run.y, k) - lineY(at(run.x, k)));
  return (
    <G>
      <Grid step={20} color={PIXEL.white} opacity={0.7} />
      <Polyline points={track} fill="none" stroke={INK} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <Polyline points={path.slice(0, k + 1).join(' ')} fill="none" stroke={PIXEL.orange} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <G transform={`translate(${x} ${y}) rotate(${-deg(at(run.heading, k))})`}>
        <Rect x={-9} y={-11} width={14} height={5} rx={1.5} fill={INK} />
        <Rect x={-9} y={6} width={14} height={5} rx={1.5} fill={INK} />
        <Rect x={-12} y={-8} width={22} height={16} rx={4} fill={PIXEL.yellow} stroke={INK} strokeWidth={2} />
        {/* De sensorbalk vooraan: rood naast de lijn, groen erop. */}
        <Rect x={10} y={-9} width={5} height={18} rx={2} fill={PIXEL.slate} stroke={INK} strokeWidth={1.5} />
        <Circle cx={12.5} cy={0} r={2.4} fill={off < 0.03 ? PIXEL.green : PIXEL.red} />
      </G>
    </G>
  );
}

// ── Oscilloscoop ────────────────────────────────────────────────────────────────

export const SCOPE_H = 58;
const SCOPE_PAD = 6;

function scopeY(value: number, min: number, max: number): number {
  return SCOPE_H - SCOPE_PAD - ((clamp(value, min, max) - min) / (max - min)) * (SCOPE_H - SCOPE_PAD * 2 - 10);
}

/** Een reeks als punten voor een `Polyline`, over de hele breedte. */
function scopePoints(series: number[], samples: number, width: number, min: number, max: number): string[] {
  return series.map((value, index) => {
    const x = SCOPE_PAD + (index / Math.max(1, samples - 1)) * (width - SCOPE_PAD * 2);
    return `${x.toFixed(1)},${scopeY(value, min, max).toFixed(1)}`;
  });
}

export const Scope = memo(function Scope({
  run,
  k,
  width,
  labels,
  full = false,
}: {
  run: Run;
  k: number;
  width: number;
  labels: { actual: string; estimate?: string; target?: string; limit?: string };
  /** Bij het afstellen: het hele verloop meteen, met de afspeelkop erover. */
  full?: boolean;
}) {
  const { scope, samples } = run;
  const pad = SCOPE_PAD;
  const toY = (value: number) => scopeY(value, scope.min, scope.max);
  const actual = useMemo(() => scopePoints(scope.actual, samples, width, scope.min, scope.max), [scope, samples, width]);
  const estimate = useMemo(
    () => (scope.estimate ? scopePoints(scope.estimate, samples, width, scope.min, scope.max) : null),
    [scope, samples, width],
  );
  const target = useMemo(() => {
    if (scope.target === undefined) return null;
    if (typeof scope.target === 'number') {
      const y = scopeY(scope.target, scope.min, scope.max).toFixed(1);
      return `${SCOPE_PAD},${y} ${width - SCOPE_PAD},${y}`;
    }
    return scopePoints(scope.target, samples, width, scope.min, scope.max).join(' ');
  }, [scope, samples, width]);
  const shown = clamp(k, 0, samples - 1);
  const head = actual[shown]?.split(',').map(Number) ?? [pad, SCOPE_H / 2];
  const legend: { color: string; text: string; dashed?: boolean }[] = [{ color: PIXEL.yellow, text: labels.actual }];
  // Enkel wat er ook getekend wordt: een legende zonder lijn verwart.
  if (labels.estimate && estimate) legend.push({ color: PIXEL.water, text: labels.estimate, dashed: true });
  if (labels.target && target) legend.push({ color: PIXEL.white2, text: labels.target, dashed: true });
  if (labels.limit && scope.limit !== undefined) legend.push({ color: PIXEL.red, text: labels.limit, dashed: true });
  let legendX = pad + 2;
  return (
    <Svg width={width} height={SCOPE_H}>
      <Rect x={0} y={0} width={width} height={SCOPE_H} fill={PIXEL.navy} />
      {[0.25, 0.5, 0.75].map((part) => (
        <Line key={part} x1={0} y1={SCOPE_H * part + 5} x2={width} y2={SCOPE_H * part + 5} stroke={PIXEL.win} strokeWidth={1} />
      ))}
      {[1, 2, 3, 4, 5, 6, 7].map((part) => (
        <Line key={part} x1={(width * part) / 8} y1={12} x2={(width * part) / 8} y2={SCOPE_H} stroke={PIXEL.win} strokeWidth={1} />
      ))}
      {scope.band ? (
        <Rect
          x={pad + (scope.band.from / Math.max(1, samples - 1)) * (width - pad * 2)}
          y={toY(scope.band.hi)}
          width={Math.max(0, (1 - scope.band.from / Math.max(1, samples - 1)) * (width - pad * 2))}
          height={Math.max(2, toY(scope.band.lo) - toY(scope.band.hi))}
          fill={PIXEL.green}
          opacity={0.35}
        />
      ) : null}
      {scope.limit !== undefined
        ? (scope.limitBoth ? [scope.limit, -scope.limit] : [scope.limit]).map((value) => (
            <Line key={value} x1={pad} y1={toY(value)} x2={width - pad} y2={toY(value)} stroke={PIXEL.red} strokeWidth={1.5} strokeDasharray="4 3" />
          ))
        : null}
      {target ? <Polyline points={target} fill="none" stroke={PIXEL.white2} strokeWidth={1.5} strokeDasharray="4 3" /> : null}
      {estimate ? <Polyline points={estimate.slice(0, shown + 1).join(' ')} fill="none" stroke={PIXEL.water} strokeWidth={1.5} strokeDasharray="3 2" /> : null}
      {full ? <Polyline points={actual.join(' ')} fill="none" stroke={PIXEL.yellow} strokeWidth={1.5} opacity={0.45} strokeLinejoin="round" /> : null}
      {/* De lijn gloeit: een brede, doorschijnende eronder. */}
      <Polyline points={actual.slice(0, shown + 1).join(' ')} fill="none" stroke={PIXEL.yellow} strokeWidth={5} opacity={0.25} strokeLinejoin="round" />
      <Polyline points={actual.slice(0, shown + 1).join(' ')} fill="none" stroke={PIXEL.yellow} strokeWidth={1.8} strokeLinejoin="round" />
      <Circle cx={head[0]} cy={head[1]} r={5} fill={PIXEL.yellow} opacity={0.3} />
      <Circle cx={head[0]} cy={head[1]} r={2.5} fill={PIXEL.white} />
      {legend.map((entry) => {
        const x = legendX;
        legendX += 16 + entry.text.length * 5.2;
        return (
          <G key={entry.text}>
            <Line x1={x} y1={8} x2={x + 9} y2={8} stroke={entry.color} strokeWidth={2} strokeDasharray={entry.dashed ? '3 2' : undefined} />
            <SvgText x={x + 12} y={11} fontSize={8.5} fontFamily={FONTS.semibold} fill={PIXEL.white2}>
              {entry.text}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
});
