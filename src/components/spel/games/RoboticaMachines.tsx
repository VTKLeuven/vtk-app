import { useMemo } from 'react';
import { Circle, Ellipse, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { DT, type BeamRun, type CartPoleRun, type ConveyorRun, type SliderRun, type WaiterRun } from '../../../spel/roboticaSim';
import { FONTS, PIXEL } from '../../../theme/tokens';
import { at, clamp, deg, Grid, INK, SCENE_H, SCENE_W, Spark } from './RoboticaParts';

/**
 * De tweede reeks scènes van Robotdokter (december 2026): de ober met een glas,
 * de bal op de balk, de grijper boven de band, de camera op een rail, en de kar met
 * een of twee slingers voor het afstellen. Zelfde vak en stijl als `RoboticaScenes.tsx`.
 */

// ── Ober met een glas water ─────────────────────────────────────────────────────

export function WaiterScene({ run, k, time }: { run: WaiterRun; k: number; time: number }) {
  const floor = 152;
  const toX = (meters: number) => 46 + meters * 104;
  const x = toX(at(run.x, k));
  const slosh = at(run.slosh, k);
  const level = at(run.level, k);
  const spilled = run.spillAt !== null && k >= run.spillAt;
  const since = run.spillAt !== null && spilled ? (k - run.spillAt) * DT : 0;
  const spillX = run.spillAt !== null ? toX(at(run.x, run.spillAt)) : x;
  const worried = Math.abs(slosh) > run.limit * 0.6;
  const wheel = (at(run.x, k) * 104) / 7;
  const goal = toX(run.target);
  // Het glas, en het water erin: het oppervlak kantelt met het klotsen.
  const gx = x + 6;
  const bottom = 90;
  const rim = 30;
  const half = 9;
  const fill = 5 + level * 17;
  const rise = Math.tan(clamp(slosh, -1.2, 1.2)) * half;
  const hl = clamp(fill - rise, 0, rim);
  const hr = clamp(fill + rise, 0, rim);
  const highSide = rise < 0 ? -1 : 1;
  return (
    <G>
      <Grid step={20} color={PIXEL.white} opacity={0.55} />
      <Rect x={0} y={floor} width={SCENE_W} height={SCENE_H - floor} fill={PIXEL.wood} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((plank) => (
        <Line key={plank} x1={plank * 46 + 20} y1={floor} x2={plank * 46 + 20} y2={SCENE_H} stroke={INK} strokeWidth={1} opacity={0.25} />
      ))}
      <Line x1={0} y1={floor} x2={SCENE_W} y2={floor} stroke={INK} strokeWidth={2} />
      {/* De tafel, met een vlag waar de ober moet stoppen. */}
      <Rect x={goal + 20} y={96} width={62} height={7} rx={2} fill={PIXEL.wood} stroke={INK} strokeWidth={2} />
      <Rect x={goal + 26} y={103} width={6} height={floor - 103} fill={PIXEL.wood} stroke={INK} strokeWidth={1.5} />
      <Rect x={goal + 70} y={103} width={6} height={floor - 103} fill={PIXEL.wood} stroke={INK} strokeWidth={1.5} />
      <Line x1={goal} y1={floor} x2={goal} y2={floor - 34} stroke={INK} strokeWidth={2} />
      <Path d={`M${goal},${floor - 34} l14,5 l-14,5 z`} fill={PIXEL.yellow} stroke={INK} strokeWidth={1.5} />
      {/* Het gemorste water op de vloer. */}
      {spilled ? <Ellipse cx={spillX + 10} cy={floor + 3} rx={6 + Math.min(1, since) * 22} ry={2.5 + Math.min(1, since) * 2} fill={PIXEL.water} opacity={0.85} /> : null}
      {/* De ober: wielen, een romp met een scherm als gezicht, een arm met een dienblad. */}
      {[-11, 11].map((offset) => (
        <G key={offset} transform={`translate(${x + offset} ${floor - 7}) rotate(${deg(wheel)})`}>
          <Circle cx={0} cy={0} r={7} fill={INK} />
          <Line x1={-4} y1={0} x2={4} y2={0} stroke={PIXEL.steel} strokeWidth={2} />
        </G>
      ))}
      <Rect x={x - 19} y={floor - 24} width={38} height={12} rx={4} fill={PIXEL.slate} stroke={INK} strokeWidth={2} />
      <Rect x={x - 15} y={100} width={30} height={30} rx={6} fill={PIXEL.yellow} stroke={INK} strokeWidth={2} />
      <Rect x={x - 10} y={106} width={20} height={13} rx={3} fill={PIXEL.navy} />
      <Circle cx={x - 4} cy={111} r={1.8} fill={PIXEL.white} />
      <Circle cx={x + 4} cy={111} r={1.8} fill={PIXEL.white} />
      {worried ? <Circle cx={x} cy={116} r={1.8} fill={PIXEL.white} /> : <Path d={`M${x - 3},115 q3,3 6,0`} stroke={PIXEL.white} strokeWidth={1.4} fill="none" />}
      <Line x1={x + 12} y1={104} x2={x + 16} y2={93} stroke={INK} strokeWidth={4} strokeLinecap="round" />
      <Rect x={x - 6} y={bottom} width={30} height={4} rx={2} fill={PIXEL.steel} stroke={INK} strokeWidth={1.5} />
      {/* Het water, dan het glas erover. */}
      <Path
        d={`M${gx - half + 1},${bottom} L${gx + half - 1},${bottom} L${gx + half},${bottom - hr} L${gx - half},${bottom - hl} Z`}
        fill={PIXEL.water}
        opacity={0.9}
      />
      <Line x1={gx - half} y1={bottom - hl} x2={gx + half} y2={bottom - hr} stroke={PIXEL.white} strokeWidth={1.5} opacity={0.9} />
      <Path d={`M${gx - half - 1},${bottom - rim} L${gx - half + 1},${bottom} L${gx + half - 1},${bottom} L${gx + half + 1},${bottom - rim}`} fill="none" stroke={INK} strokeWidth={2} />
      <Line x1={gx - half + 3} y1={bottom - rim + 4} x2={gx - half + 4} y2={bottom - 6} stroke={PIXEL.white} strokeWidth={1.5} opacity={0.8} />
      {/* Klotst het over de rand, dan vliegen er druppels. */}
      {spilled && since < 0.9
        ? [0, 1, 2, 3, 4].map((drop) => {
            const t = since + drop * 0.04;
            const dx = highSide * (6 + drop * 5) * t * 3;
            const dy = -18 * t * 3 + 160 * t * t;
            return <Circle key={drop} cx={gx + highSide * half + dx} cy={Math.min(floor, bottom - rim + dy)} r={2.2} fill={PIXEL.water} stroke={INK} strokeWidth={0.8} />;
          })
        : null}
      {worried && !spilled ? <SvgText x={gx} y={bottom - rim - 6 + Math.sin(time * 14) * 1.5} fontSize={11} fontFamily={FONTS.bold} fill={PIXEL.red} textAnchor="middle">!</SvgText> : null}
    </G>
  );
}

// ── Bal op een balk ─────────────────────────────────────────────────────────────

export function BeamScene({ run, k, time }: { run: BeamRun; k: number; time: number }) {
  const cx = 168;
  const cy = 100;
  const scale = 250;
  const r = 9;
  const angle = at(run.angle, k);
  const meters = at(run.x, k);
  const fell = run.fellAt !== null && k >= run.fellAt;
  // Het lampje van de regelaar: kort aan na elke berekening.
  const lastTick = useMemo(() => {
    const out: number[] = [];
    let last = -99;
    run.ticks.forEach((tick, index) => {
      if (tick) last = index;
      out.push(last);
    });
    return out;
  }, [run]);
  const lit = k - at(lastTick, k) <= 2;
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const along = meters * scale;
  let bx = cx + along * ca + (r + 4) * sa;
  let by = cy + along * sa - (r + 4) * ca;
  if (fell && run.fellAt !== null) {
    const t = (k - run.fellAt) * DT;
    bx += Math.sign(meters) * 60 * t;
    by = Math.min(162 - r, by + 500 * t * t);
  }
  const spin = deg(along / r);
  const end = 138;
  const link = { x: cx - 84 * ca, y: cy - 84 * sa };
  return (
    <G>
      <Grid step={20} color={PIXEL.white} opacity={0.55} />
      <Rect x={0} y={162} width={SCENE_W} height={SCENE_H - 162} fill={PIXEL.steel} />
      <Line x1={0} y1={162} x2={SCENE_W} y2={162} stroke={INK} strokeWidth={2} />
      {/* De voet en de servo die de balk kantelt. */}
      <Path d={`M${cx - 18},162 L${cx},${cy + 4} L${cx + 18},162 Z`} fill={PIXEL.slate} stroke={INK} strokeWidth={2} />
      <Rect x={cx - 104} y={128} width={30} height={34} rx={4} fill={PIXEL.slate2} stroke={INK} strokeWidth={2} />
      <Circle cx={cx - 89} cy={136} r={4} fill={PIXEL.steel} stroke={INK} strokeWidth={1.5} />
      <Line x1={cx - 89} y1={136} x2={link.x} y2={link.y + 4} stroke={INK} strokeWidth={3} strokeLinecap="round" />
      {/* De balk. */}
      <G transform={`translate(${cx} ${cy}) rotate(${deg(angle)})`}>
        <Rect x={-end} y={-4} width={end * 2} height={8} rx={3} fill={PIXEL.wood} stroke={INK} strokeWidth={2} />
        {[-1, 1].map((side) => (
          <Rect key={side} x={side * end - (side > 0 ? 6 : 0)} y={-12} width={6} height={12} rx={1.5} fill={PIXEL.brick} stroke={INK} strokeWidth={1.5} />
        ))}
        <Line x1={0} y1={-4} x2={0} y2={-10} stroke={PIXEL.yellow} strokeWidth={2} />
      </G>
      <Circle cx={cx} cy={cy} r={4} fill={PIXEL.steel} stroke={INK} strokeWidth={1.5} />
      {/* De bal, die rolt. */}
      <G transform={`translate(${bx} ${by}) rotate(${spin})`}>
        <Circle cx={0} cy={0} r={r} fill={PIXEL.orange} stroke={INK} strokeWidth={2} />
        <Line x1={-r + 2} y1={0} x2={r - 2} y2={0} stroke={PIXEL.cream} strokeWidth={1.5} />
        <Circle cx={-3} cy={-3} r={2} fill={PIXEL.white} opacity={0.7} />
      </G>
      {fell ? <Spark x={bx} y={162 - 2} size={8} /> : null}
      {/* De regelaar: hoe vaak hij rekent, en een lampje bij elke keer. */}
      {/* Bovenaan in het midden: links staat het label van de proef, en daar en rechts komen de uiteinden van de balk. */}
      <Rect x={123} y={10} width={74} height={36} rx={8} fill={PIXEL.navy} stroke={INK} strokeWidth={2} />
      <Circle cx={139} cy={28} r={7} fill={lit ? PIXEL.yellow : PIXEL.win} />
      {lit ? <Circle cx={139} cy={28} r={11} fill={PIXEL.yellow} opacity={0.3} /> : null}
      <SvgText x={171} y={33} fontSize={13} fontFamily={FONTS.bold} fill={PIXEL.white} textAnchor="middle">
        {`${run.hz} Hz`}
      </SvgText>
      {/* De sensor die de bal ziet: een straal langs de balk. */}
      <Line x1={cx - end * ca} y1={cy - end * sa - 16} x2={fell ? cx - end * ca : bx - r * ca} y2={fell ? cy - end * sa - 16 : by} stroke={PIXEL.red} strokeWidth={1} strokeDasharray="2 3" opacity={0.6 + 0.3 * Math.sin(time * 20)} />
    </G>
  );
}

// ── Grijper boven een lopende band ──────────────────────────────────────────────

export function ConveyorScene({ run, k, time }: { run: ConveyorRun; k: number; time: number }) {
  const toX = (meters: number) => 24 + meters * 118;
  const beltY = 124;
  const gx = toX(at(run.x, k));
  const boxM = at(run.box, k);
  const drop = at(run.drop, k);
  const grabbed = run.grabAt !== null && k >= run.grabAt;
  const missed = run.missAt !== null && k >= run.missAt;
  const closed = grabbed || missed;
  const clawY = 44 + drop * 56;
  const aligned = Math.abs(at(run.x, k) - boxM) < 0.03;
  const travel = run.speed * Math.min(time, (run.samples - 1) * DT);
  const dash = (travel * 118) % 18;
  const box = grabbed ? { x: gx, y: clawY + 2 } : { x: toX(boxM), y: beltY - 24 };
  return (
    <G>
      <Grid step={20} color={PIXEL.white} opacity={0.55} />
      <Rect x={0} y={162} width={SCENE_W} height={SCENE_H - 162} fill={PIXEL.steel} />
      {/* De band, met rollen en strepen die meelopen. */}
      <Rect x={8} y={beltY} width={304} height={14} rx={7} fill={INK} />
      {Array.from({ length: 18 }, (_, index) => {
        const x = 14 + ((index * 18 + dash) % 300);
        return <Line key={index} x1={x} y1={beltY + 2} x2={x + 7} y2={beltY + 2} stroke={PIXEL.steel2} strokeWidth={2} />;
      })}
      {[16, 304].map((x) => (
        <G key={x} transform={`translate(${x} ${beltY + 7}) rotate(${deg((travel * 118) / 7)})`}>
          <Circle cx={0} cy={0} r={6} fill={PIXEL.steel} stroke={INK} strokeWidth={1.5} />
          <Line x1={-4} y1={0} x2={4} y2={0} stroke={INK} strokeWidth={1.5} />
        </G>
      ))}
      {[80, 160, 240].map((x) => (
        <Rect key={x} x={x - 3} y={beltY + 14} width={6} height={162 - beltY - 14} fill={PIXEL.slate} stroke={INK} strokeWidth={1.5} />
      ))}
      {/* De dozen erachter lopen gewoon mee. */}
      {[1, 2].map((index) => {
        const x = toX(0.35 + travel - index * 1.15);
        return x > -20 ? <Crate key={index} x={x} y={beltY - 24} faded /> : null;
      })}
      <Crate x={box.x} y={box.y} />
      {/* De portaal: rail, wagentje, stang en klauw. */}
      <Rect x={6} y={12} width={308} height={10} rx={3} fill={PIXEL.slate} stroke={INK} strokeWidth={2} />
      <Rect x={gx - 16} y={8} width={32} height={18} rx={4} fill={PIXEL.orange} stroke={INK} strokeWidth={2} />
      <Rect x={gx - 3} y={26} width={6} height={clawY - 26} fill={PIXEL.steel2} stroke={INK} strokeWidth={1.5} />
      <Rect x={gx - 12} y={clawY - 4} width={24} height={6} rx={2} fill={PIXEL.slate} stroke={INK} strokeWidth={1.5} />
      {[-1, 1].map((side) => (
        <Path
          key={side}
          d={`M${gx + side * 10},${clawY + 2} L${gx + side * (closed ? 13 : 17)},${clawY + 18} L${gx + side * (closed ? 9 : 13)},${clawY + 20}`}
          fill="none"
          stroke={INK}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {/* Een laser naar de band: groen als de klauw boven de doos hangt. */}
      {!closed ? (
        <Line x1={gx} y1={clawY + 20} x2={gx} y2={beltY} stroke={aligned ? PIXEL.green : PIXEL.red} strokeWidth={1.5} strokeDasharray="3 3" opacity={0.85} />
      ) : null}
      {missed && run.missAt !== null && (k - run.missAt) * DT < 0.5 ? <Spark x={gx} y={clawY + 22} size={9} color={PIXEL.red} /> : null}
    </G>
  );
}

function Crate({ x, y, faded }: { x: number; y: number; faded?: boolean }) {
  return (
    <G opacity={faded ? 0.75 : 1}>
      <Rect x={x - 13} y={y} width={26} height={24} rx={3} fill={faded ? PIXEL.stone : PIXEL.yellow} stroke={INK} strokeWidth={2} />
      <Line x1={x - 13} y1={y + 8} x2={x + 13} y2={y + 8} stroke={INK} strokeWidth={1.5} />
      <Rect x={x - 4} y={y} width={8} height={8} fill={faded ? PIXEL.wood : PIXEL.brick} opacity={0.8} />
    </G>
  );
}

// ── Camera op een rail voor een timelapse ───────────────────────────────────────

export function SliderScene({ run, k }: { run: SliderRun; k: number }) {
  const toX = (meters: number) => 52 + (meters / run.length) * 236;
  const x = toX(at(run.x, k));
  const v = at(run.v, k);
  const taken = run.shots.filter((shot) => shot.at <= k);
  const flash = taken.length > 0 && k - taken[taken.length - 1].at < 3;
  const turn = deg(at(run.x, k) * 90);
  const needle = (clamp(v / (2 * run.vref), 0, 1) - 0.5) * Math.PI;
  return (
    <G>
      <Grid step={20} color={PIXEL.white} opacity={0.5} />
      {/* De filmstrook: elke foto toont de zon waar de camera ze zag. Gelijke stapjes is een vloeiende timelapse. */}
      <Rect x={8} y={6} width={304} height={50} rx={6} fill={INK} />
      {Array.from({ length: 25 }, (_, index) => (
        <G key={index}>
          <Rect x={14 + index * 12} y={9} width={5} height={4} rx={1} fill={PIXEL.slate} />
          <Rect x={14 + index * 12} y={49} width={5} height={4} rx={1} fill={PIXEL.slate} />
        </G>
      ))}
      {run.shots.map((shot, index) => {
        const left = 14 + index * 24.5;
        const shown = shot.at <= k;
        const sun = left + 4 + (shot.x / run.length) * 13;
        return (
          <G key={shot.at}>
            <Rect x={left} y={16} width={21} height={30} rx={2} fill={shown ? PIXEL.water : PIXEL.slate2} />
            {shown ? (
              <G>
                <Circle cx={sun} cy={25} r={3.5} fill={PIXEL.yellow} />
                <Path d={`M${left},46 L${left + 7},36 L${left + 12},41 L${left + 17},33 L${left + 21},38 L${left + 21},46 Z`} fill={PIXEL.leaf} />
              </G>
            ) : null}
          </G>
        );
      })}
      {/* De rail, met een streepje waar elke foto genomen werd. */}
      <Rect x={40} y={128} width={260} height={9} rx={3} fill={PIXEL.steel} stroke={INK} strokeWidth={2} />
      <Rect x={34} y={122} width={10} height={20} rx={2} fill={PIXEL.slate} stroke={INK} strokeWidth={1.5} />
      <Rect x={296} y={122} width={10} height={20} rx={2} fill={PIXEL.slate} stroke={INK} strokeWidth={1.5} />
      {taken.map((shot) => (
        <Line key={shot.at} x1={toX(shot.x)} y1={140} x2={toX(shot.x)} y2={148} stroke={PIXEL.orange} strokeWidth={2.5} strokeLinecap="round" />
      ))}
      {/* De wagen met de camera. */}
      <Rect x={x - 17} y={118} width={34} height={10} rx={3} fill={PIXEL.slate2} stroke={INK} strokeWidth={2} />
      <Rect x={x - 13} y={96} width={26} height={20} rx={4} fill={PIXEL.navy} stroke={INK} strokeWidth={2} />
      <Rect x={x - 6} y={92} width={10} height={5} rx={1.5} fill={PIXEL.slate} stroke={INK} strokeWidth={1.5} />
      <Circle cx={x} cy={106} r={6} fill={PIXEL.slate} stroke={PIXEL.steel} strokeWidth={2} />
      <Circle cx={x} cy={106} r={2.5} fill={PIXEL.water} />
      {flash ? <Circle cx={x + 8} cy={96} r={9} fill={PIXEL.white} opacity={0.85} /> : null}
      {/* De motor met de encoderschijf: weinig sleuven is een grove meting. */}
      <G transform={`translate(22 158) rotate(${turn})`}>
        <Circle cx={0} cy={0} r={14} fill={PIXEL.cream} stroke={INK} strokeWidth={2} />
        {Array.from({ length: run.slots }, (_, index) => {
          const a = (index / run.slots) * Math.PI * 2;
          return <Line key={index} x1={Math.cos(a) * 7} y1={Math.sin(a) * 7} x2={Math.cos(a) * 12.5} y2={Math.sin(a) * 12.5} stroke={INK} strokeWidth={run.slots > 20 ? 1 : 3} />;
        })}
        <Circle cx={0} cy={0} r={3} fill={INK} />
      </G>
      {/* De snelheidsmeter: de naald hoort rechtop te staan. */}
      <Path d="M262,164 A26,26 0 0 1 314,164" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <Path d="M262,164 A26,26 0 0 1 314,164" fill="none" stroke={PIXEL.white} strokeWidth={2.5} strokeLinecap="round" />
      <Line x1={288} y1={138} x2={288} y2={143} stroke={PIXEL.green} strokeWidth={3} />
      <Line x1={288} y1={164} x2={288 + Math.sin(needle) * 22} y2={164 - Math.cos(needle) * 22} stroke={PIXEL.red} strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx={288} cy={164} r={3.5} fill={INK} />
    </G>
  );
}

// ── Een kar met een of twee slingers ────────────────────────────────────────────

/** Waar de rail ligt en hoeveel beeldpunten een meter is, voor de kar met slinger. */
export const CART = { railY: 150, scale: 124 };

/** De scharnieren van de slingers, van de kar naar boven. */
export function cartJoints(cx: number, angles: number[], lengths: number[]): { x: number; y: number }[] {
  const joints = [{ x: cx, y: CART.railY - 24 }];
  angles.forEach((angle, index) => {
    const from = joints[index];
    const length = lengths[index] * CART.scale;
    joints.push({ x: from.x + Math.sin(angle) * length, y: from.y - Math.cos(angle) * length });
  });
  return joints;
}

/** De kar met haar slingers; doorschijnend is het de schim van een regelaar. */
export function CartBody({
  cx,
  angles,
  lengths,
  fell,
  spin,
  ghost = false,
}: {
  cx: number;
  angles: number[];
  lengths: number[];
  fell: boolean;
  spin: number;
  ghost?: boolean;
}) {
  const railY = CART.railY;
  const joints = cartJoints(cx, angles, lengths);
  const top = joints[joints.length - 1];
  return (
    <G opacity={ghost ? 0.38 : 1}>
      {[-14, 14].map((offset) => (
        <G key={offset} transform={`translate(${cx + offset} ${railY - 4}) rotate(${deg(spin)})`}>
          <Circle cx={0} cy={0} r={6} fill={INK} />
          <Line x1={-3.5} y1={0} x2={3.5} y2={0} stroke={PIXEL.steel} strokeWidth={2} />
        </G>
      ))}
      <Rect x={cx - 25} y={railY - 26} width={50} height={18} rx={5} fill={ghost ? PIXEL.white : PIXEL.yellow} stroke={INK} strokeWidth={2} />
      <Rect x={cx - 18} y={railY - 21} width={14} height={8} rx={2} fill={PIXEL.navy} />
      <Circle cx={cx + 12} cy={railY - 17} r={2.5} fill={fell ? PIXEL.red : PIXEL.green} />
      {angles.map((_, index) => {
        const a = joints[index];
        const b = joints[index + 1];
        return (
          <G key={index}>
            <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={INK} strokeWidth={8} strokeLinecap="round" />
            <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={index === 0 ? PIXEL.steel : PIXEL.steel2} strokeWidth={4.5} strokeLinecap="round" />
            <Circle cx={a.x} cy={a.y} r={4.5} fill={PIXEL.steel} stroke={INK} strokeWidth={2} />
          </G>
        );
      })}
      <Circle cx={top.x} cy={top.y} r={9} fill={ghost ? PIXEL.white : PIXEL.orange} stroke={INK} strokeWidth={2} />
      {ghost ? null : <Circle cx={top.x - 3} cy={top.y - 3} r={2.5} fill={PIXEL.white} opacity={0.7} />}
    </G>
  );
}

export function CartPoleScene({ run, k }: { run: CartPoleRun; k: number }) {
  const railY = CART.railY;
  const scale = CART.scale;
  const toX = (meters: number) => 160 + meters * scale;
  const cx = toX(at(run.x, k));
  const angles = run.angles[clamp(k, 0, run.angles.length - 1)];
  const effort = at(run.effort, k);
  const fell = run.fellAt !== null && k >= run.fellAt;
  const off = run.offAt !== null && k >= run.offAt;
  const spin = (at(run.x, k) * scale) / 5;
  const left = toX(-run.track) - 30;
  const right = toX(run.track) + 30;
  const top = cartJoints(cx, angles, run.lengths).at(-1)!;
  const pushing = k >= run.pushAt - 6 && k <= run.pushAt + 6;
  const hitSide = off ? Math.sign(at(run.x, k)) : 0;
  return (
    <G>
      <Grid step={20} color={PIXEL.white} opacity={0.5} />
      <Rect x={0} y={railY + 8} width={SCENE_W} height={SCENE_H - railY - 8} fill={PIXEL.steel} />
      {/* De rail, met een buffer aan elk einde. */}
      <Rect x={left} y={railY - 2} width={right - left} height={6} rx={3} fill={PIXEL.slate} stroke={INK} strokeWidth={1.5} />
      {[-1, 1].map((side) => (
        <Rect
          key={side}
          x={(side < 0 ? left : right) - 5}
          y={railY - 16}
          width={10}
          height={22}
          rx={3}
          fill={hitSide === side ? PIXEL.red : PIXEL.brick}
          stroke={INK}
          strokeWidth={1.5}
        />
      ))}
      <Line x1={toX(0)} y1={railY + 8} x2={toX(0)} y2={railY + 16} stroke={INK} strokeWidth={2} />
      {/* Wat de motor vraagt: een pijl onder de kar. */}
      {Math.abs(effort) > 0.02 ? (
        <G>
          <Line x1={cx} y1={railY + 16} x2={cx + effort * 44} y2={railY + 16} stroke={Math.abs(effort) > 0.99 ? PIXEL.red : PIXEL.navy} strokeWidth={4} strokeLinecap="round" />
          <Path
            d={`M${cx + effort * 44 + Math.sign(effort) * 6},${railY + 16} l${-Math.sign(effort) * 7},-5 l0,10 z`}
            fill={Math.abs(effort) > 0.99 ? PIXEL.red : PIXEL.navy}
          />
        </G>
      ) : null}
      <CartBody cx={cx} angles={angles} lengths={run.lengths} fell={fell} spin={spin} />
      {/* De tik die alles in gang zet. */}
      {pushing ? (
        <G>
          <Line x1={top.x - 40} y1={top.y} x2={top.x - 14} y2={top.y} stroke={PIXEL.red} strokeWidth={3} strokeLinecap="round" />
          <Path d={`M${top.x - 12},${top.y} l-8,-5 l0,10 z`} fill={PIXEL.red} />
          <Spark x={top.x - 10} y={top.y} size={5} color={PIXEL.red} />
        </G>
      ) : null}
      {fell ? <Spark x={top.x} y={top.y} size={10} /> : null}
      {off ? <Spark x={hitSide < 0 ? left + 6 : right - 6} y={railY - 10} size={9} /> : null}
    </G>
  );
}
