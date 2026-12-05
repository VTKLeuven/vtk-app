import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Svg, { Circle, G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { IS_EN, t } from '../../../i18n';
import { BAL, balancePoints, ghostRun, makeBalance, startState, stepBalance, steadiness, type BalState } from '../../../spel/roboticaBalance';
import { CELLS, localizePoints, makeLocalize, MAX_MOVES, move as moveBelief, sense, stepTo, uniform, type Move } from '../../../spel/roboticaLocalize';
import {
  ARM,
  canGrasp,
  carriedBlock,
  clampToReach,
  collision,
  elbowOf,
  flipTarget,
  inBin,
  makeReach,
  moveToward,
  REACH,
  sideOf,
  solutionPath,
  solveIk,
  tipOf,
  turn,
  type Point,
  type Pose,
  type ReachLevel,
} from '../../../spel/roboticaReach';
import { FONTS, PIXEL } from '../../../theme/tokens';
import { CART, CartBody, cartJoints } from './RoboticaMachines';
import { clamp, deg, Grid, INK, SCENE_H, SCENE_W, Spark } from './RoboticaParts';

/**
 * De drie doe-rondes van Robotdokter (december 2026), zonder React Native: de
 * tekeningen en de spellogica, zodat de app (`RoboticaPlay.tsx`) en de werkbank in
 * de browser exact hetzelfde spelen. Waar je op tikt of sleept, beslist de schil.
 *
 * - Waar is de robot? (`roboticaLocalize.ts`): een Bayesfilter in een gang.
 * - Breng het blok (`roboticaReach.ts`): inverse kinematica, met omklappen.
 * - Wees zelf de regelaar (`roboticaBalance.ts`): een slinger op een kar, met de hand.
 */

export const STRIP_H = 58;
const ease = (f: number) => (f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f));
const lerp = (a: number[], b: number[], f: number) => a.map((value, index) => value + (b[index] - value) * f);
const decimal = (value: number, digits = 1) => (IS_EN ? value.toFixed(digits) : value.toFixed(digits).replace('.', ','));

const seconds = () => Date.now() / 1000;

/**
 * Een klok in seconden, hoogstens 30 beelden per seconde, tot `until` (of altijd, bij
 * null). `onFrame` rekent per beeld verder, buiten de render, en ziet altijd de
 * laatste versie van zichzelf.
 */
function useFrames(until: number | null, onFrame?: (now: number) => void): number {
  const [now, setNow] = useState(seconds);
  const callback = useRef(onFrame);
  useEffect(() => {
    callback.current = onFrame;
  });
  useEffect(() => {
    let frame = 0;
    let last = 0;
    const tick = () => {
      const time = Date.now();
      if (time - last >= 32) {
        last = time;
        callback.current?.(time / 1000);
        setNow(time / 1000);
      }
      if (until === null || time / 1000 < until) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [until]);
  return now;
}

// ═══ Waar is de robot? ══════════════════════════════════════════════════════════

const CELL_W = 25;
const CELL_X0 = 10;
const cellX = (cell: number) => CELL_X0 + CELL_W * cell + CELL_W / 2;
/** Het vak onder een plaats in het beeld, of null naast de gang. */
export const cellAt = (x: number) => {
  const cell = Math.floor((x - CELL_X0) / CELL_W);
  return cell >= 0 && cell < CELLS ? cell : null;
};

const MOVE_S = 0.35;
const SENSE_S = 0.5;

type Anim = { from: number[]; moved: number[]; to: number[]; start: number; step: Move | null };

export function useLocalizeGame(seed: number) {
  const level = useMemo(() => makeLocalize(seed), [seed]);
  const first = useMemo(() => sense(uniform(), level.doors, level.doors[level.start]), [level]);
  const [truth, setTruth] = useState(level.start);
  const [belief, setBelief] = useState(first);
  const [anim, setAnim] = useState<Anim>(() => ({ from: uniform(), moved: uniform(), to: first, start: seconds(), step: null }));
  const [moves, setMoves] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [revealAt, setRevealAt] = useState<number | null>(null);
  const settled = anim.start + (anim.step === null ? 0 : MOVE_S) + SENSE_S;
  const now = useFrames(Math.max(settled + SENSE_S * 0.7, revealAt === null ? 0 : revealAt + 1.6));
  const animating = now < settled;
  const elapsed = Math.max(0, now - anim.start);
  // Eerst schuift het geloof mee met de stap, dan weegt de meting het.
  const shown =
    elapsed < MOVE_S && anim.step !== null
      ? lerp(anim.from, anim.moved, ease(elapsed / MOVE_S))
      : lerp(anim.moved, anim.to, ease((elapsed - (anim.step === null ? 0 : MOVE_S)) / SENSE_S));
  const senseT = (elapsed - (anim.step === null ? 0 : MOVE_S)) / SENSE_S;
  const flash = senseT > 0 && senseT < 1.6 ? Math.sin(Math.min(1, senseT / 1.6) * Math.PI) : null;
  const done = revealAt !== null;
  const correct = done && selected === truth;

  const step = useCallback(
    (direction: Move) => {
      if (done || moves >= MAX_MOVES || animating) return false;
      const next = stepTo(truth, direction);
      const moved = moveBelief(belief, direction);
      const sensed = sense(moved, level.doors, level.doors[next]);
      setTruth(next);
      setBelief(sensed);
      setAnim({ from: belief, moved, to: sensed, start: seconds(), step: direction });
      setMoves((value) => value + 1);
      setSelected(null);
      return true;
    },
    [animating, belief, done, level, moves, truth],
  );

  const confirm = useCallback(() => {
    if (done || selected === null) return null;
    setRevealAt(seconds());
    return localizePoints(level, moves, selected === truth);
  }, [done, level, moves, selected, truth]);

  return {
    level,
    truth,
    belief,
    shown,
    flash,
    reading: level.doors[truth],
    moves,
    movesLeft: MAX_MOVES - moves,
    selected,
    select: (cell: number | null) => (done ? undefined : setSelected(cell)),
    step,
    confirm,
    done,
    correct,
    revealT: revealAt === null ? null : Math.max(0, now - revealAt),
    busy: animating,
  };
}

/** Een robotje van de gang: vol, of als schim van wat de robot gelooft. */
function MiniRobot({ x, y, opacity, solid = false }: { x: number; y: number; opacity: number; solid?: boolean }) {
  return (
    <G opacity={opacity}>
      <Line x1={x} y1={y - 16} x2={x} y2={y - 21} stroke={INK} strokeWidth={1.5} />
      <Circle cx={x} cy={y - 22} r={2} fill={solid ? PIXEL.red : PIXEL.orange} />
      <Rect x={x - 7.5} y={y - 16} width={15} height={13} rx={3.5} fill={solid ? PIXEL.yellow : PIXEL.white} stroke={INK} strokeWidth={1.5} />
      <Rect x={x - 5} y={y - 13} width={10} height={4.5} rx={1.5} fill={PIXEL.navy} />
      <Circle cx={x - 2.2} cy={y - 10.8} r={1} fill={PIXEL.yellow} />
      <Circle cx={x + 2.2} cy={y - 10.8} r={1} fill={PIXEL.yellow} />
      <Circle cx={x - 4} cy={y - 1} r={2.8} fill={INK} />
      <Circle cx={x + 4} cy={y - 1} r={2.8} fill={INK} />
    </G>
  );
}

/** Een deurtje of een stukje muur, klein: wat een robot op die plek zou zien. */
function SeenIcon({ x, y, door, match, opacity }: { x: number; y: number; door: boolean; match: boolean; opacity: number }) {
  return (
    <G opacity={opacity}>
      <Circle cx={x} cy={y} r={8} fill={match ? PIXEL.green : PIXEL.red} stroke={INK} strokeWidth={1.2} />
      {door ? (
        <G>
          <Rect x={x - 3} y={y - 5} width={6} height={10} rx={1} fill={PIXEL.wood} stroke={PIXEL.white} strokeWidth={1} />
          <Circle cx={x + 1.5} cy={y} r={0.9} fill={PIXEL.yellow} />
        </G>
      ) : (
        <G>
          <Rect x={x - 4.5} y={y - 4} width={9} height={8} fill={PIXEL.brick} stroke={PIXEL.white} strokeWidth={1} />
          <Line x1={x - 4.5} y1={y} x2={x + 4.5} y2={y} stroke={PIXEL.white} strokeWidth={0.8} />
          <Line x1={x} y1={y - 4} x2={x} y2={y} stroke={PIXEL.white} strokeWidth={0.8} />
        </G>
      )}
    </G>
  );
}

export function LocalizeScene({
  doors,
  shown,
  flash,
  reading,
  selected,
  truth,
  revealT,
  width,
}: {
  doors: boolean[];
  shown: number[];
  flash: number | null;
  reading: boolean;
  selected: number | null;
  truth: number;
  revealT: number | null;
  width: number;
}) {
  const floor = 128;
  const top = Math.max(...shown);
  const correct = selected === truth;
  const seen = reading ? t('ziet een deur', 'sees a door') : t('ziet een muur', 'sees a wall');
  const hudX = 312 - (36 + seen.length * 5.9);
  return (
    <Svg width={width} height={(width * SCENE_H) / SCENE_W} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}>
      <Rect x={0} y={0} width={SCENE_W} height={floor} fill={PIXEL.cream} />
      <Grid step={20} color={PIXEL.white} opacity={0.6} />
      <Rect x={0} y={floor - 5} width={SCENE_W} height={5} fill={PIXEL.wood} />
      <Rect x={0} y={floor} width={SCENE_W} height={SCENE_H - floor} fill={PIXEL.stone} />
      {Array.from({ length: CELLS + 1 }, (_, cell) => (
        <Line key={cell} x1={CELL_X0 + cell * CELL_W} y1={floor} x2={CELL_X0 + cell * CELL_W} y2={SCENE_H} stroke={INK} strokeWidth={1} opacity={0.18} />
      ))}
      {/* De muren aan het einde van de gang. */}
      <Rect x={0} y={0} width={CELL_X0} height={SCENE_H} fill={PIXEL.slate} />
      <Rect x={CELL_X0 + CELLS * CELL_W} y={0} width={CELL_X0} height={SCENE_H} fill={PIXEL.slate} />
      {doors.map((door, cell) =>
        door ? (
          <G key={cell}>
            <Rect x={cellX(cell) - 9} y={68} width={18} height={floor - 68} rx={2} fill={PIXEL.wood} stroke={INK} strokeWidth={1.5} />
            <Rect x={cellX(cell) - 6} y={73} width={12} height={20} rx={1} fill="none" stroke={INK} strokeWidth={0.8} opacity={0.5} />
            <Rect x={cellX(cell) - 6} y={98} width={12} height={24} rx={1} fill="none" stroke={INK} strokeWidth={0.8} opacity={0.5} />
            <Circle cx={cellX(cell) + 5} cy={97} r={1.6} fill={PIXEL.gold} />
          </G>
        ) : null,
      )}
      {selected !== null ? (
        <G>
          <Rect x={CELL_X0 + selected * CELL_W + 1} y={floor} width={CELL_W - 2} height={SCENE_H - floor} fill={PIXEL.yellow} opacity={0.55} />
          <Path d={`M${cellX(selected) - 7},48 l14,0 l-7,10 z`} fill={PIXEL.yellow} stroke={INK} strokeWidth={1.5} />
        </G>
      ) : null}
      {/* Wat de robot gelooft: een schim per vak, zo vol als hij er zeker van is. */}
      {shown.map((p, cell) => (
        <MiniRobot key={cell} x={cellX(cell)} y={156} opacity={revealT !== null ? 0.12 : 0.06 + 0.94 * (p / top)} />
      ))}
      {flash !== null && revealT === null
        ? doors.map((door, cell) => (
            <SeenIcon key={cell} x={cellX(cell)} y={114} door={door} match={door === reading} opacity={flash * (0.35 + 0.65 * (shown[cell] / top))} />
          ))
        : null}
      {/* Na je keuze: waar hij echt stond. */}
      {revealT !== null ? (
        <G>
          <MiniRobot x={cellX(truth)} y={156 - 60 * (1 - ease(revealT / 0.45)) + (revealT > 0.45 && revealT < 0.65 ? -3 * Math.sin(((revealT - 0.45) / 0.2) * Math.PI) : 0)} opacity={1} solid />
          {revealT > 0.5 ? (
            correct ? (
              <G>
                <Spark x={cellX(truth)} y={112} size={10 + 4 * Math.sin(revealT * 8)} color={PIXEL.yellow} />
                <Circle cx={cellX(truth)} cy={112} r={10} fill={PIXEL.green} stroke={INK} strokeWidth={1.5} />
                <Path d={`M${cellX(truth) - 5},112 l3.5,3.5 l6.5,-7`} stroke={PIXEL.white} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </G>
            ) : (
              <G>
                <Circle cx={cellX(truth)} cy={140} r={16} fill="none" stroke={PIXEL.green} strokeWidth={2.5} />
                {selected !== null ? (
                  <G>
                    <Circle cx={cellX(selected)} cy={112} r={10} fill={PIXEL.red} stroke={INK} strokeWidth={1.5} />
                    <Path d={`M${cellX(selected) - 4},108 l8,8 M${cellX(selected) + 4},108 l-8,8`} stroke={PIXEL.white} strokeWidth={2.5} strokeLinecap="round" />
                  </G>
                ) : null}
              </G>
            )
          ) : null}
        </G>
      ) : null}
      {/* Wat de sensor nu ziet. */}
      <G>
        <Rect x={hudX} y={8} width={312 - hudX} height={24} rx={12} fill={PIXEL.navy} stroke={INK} strokeWidth={1.5} />
        <SeenIcon x={hudX + 14} y={20} door={reading} match opacity={1} />
        <SvgText x={hudX + 27} y={24} fontSize={10} fontFamily={FONTS.bold} fill={PIXEL.yellow}>
          {seen}
        </SvgText>
        {flash !== null ? <Rect x={hudX} y={8} width={312 - hudX} height={24} rx={12} fill="none" stroke={PIXEL.yellow} strokeWidth={2} opacity={flash} /> : null}
      </G>
    </Svg>
  );
}

/** Onder de gang: het geloof als staafjes, zoals een histogram in een echte robot. */
export function BeliefStrip({ shown, selected, truth, revealed, width }: { shown: number[]; selected: number | null; truth: number; revealed: boolean; width: number }) {
  const pad = (CELL_X0 / SCENE_W) * width;
  const cell = (CELL_W / SCENE_W) * width;
  const top = Math.max(...shown);
  const best = shown.indexOf(top);
  const height = STRIP_H - 18;
  return (
    <Svg width={width} height={STRIP_H}>
      <Rect x={0} y={0} width={width} height={STRIP_H} fill={PIXEL.navy} />
      <SvgText x={8} y={11} fontSize={8.5} fontFamily={FONTS.semibold} fill={PIXEL.white2}>
        {t('wat de robot gelooft', 'what the robot believes')}
      </SvgText>
      <SvgText x={width - 8} y={11} fontSize={8.5} fontFamily={FONTS.bold} fill={PIXEL.yellow} textAnchor="end">
        {`${Math.round(top * 100)}%`}
      </SvgText>
      {shown.map((p, index) => {
        const h = Math.max(1.5, (p / top) * height * (top > 0.999 ? 1 : 0.92));
        const x = pad + index * cell + 2;
        const highlight = revealed ? index === truth : index === selected;
        return (
          <G key={index}>
            <Rect x={x} y={STRIP_H - 4 - h} width={cell - 4} height={h} rx={2} fill={revealed && index === truth ? PIXEL.green : PIXEL.yellow} opacity={index === best ? 1 : 0.75} />
            {highlight ? <Rect x={x - 1} y={14} width={cell - 2} height={STRIP_H - 17} rx={3} fill="none" stroke={PIXEL.white} strokeWidth={1.5} /> : null}
          </G>
        );
      })}
    </Svg>
  );
}

// ═══ Breng het blok ═════════════════════════════════════════════════════════════

const FLIP_S = 0.8;
/** Hoe snel de arm de oplossing toont, in radialen per seconde. */
const SHOW_SPEED = 2.6;

type Flip = { from: Pose; to: Pose; start: number; back: boolean };
type Show = { frames: { pose: Pose; carrying: boolean }[]; start: number };

export function reachPoints(time: number, bumps: number): number {
  return 100 + Math.max(0, Math.round(50 * clamp((40 - time) / 28, 0, 1)) - 6 * bumps);
}

/** De weg van de oplossing als beelden: gelijkmatig in de gewrichten, met omklappen ertussen. */
function showFrames(index: number): Show['frames'] | null {
  const path = solutionPath(index);
  if (!path) return null;
  const frames: Show['frames'] = [];
  const add = (poses: Pose[], carrying: boolean) => {
    for (let i = 1; i < poses.length; i += 1) {
      const from = poses[i - 1];
      const to = poses[i];
      const da = turn(from.a, to.a);
      const span = Math.max(Math.abs(da), Math.abs(to.b - from.b));
      const count = Math.max(1, Math.ceil(span / (SHOW_SPEED / 30)));
      for (let k = 1; k <= count; k += 1) frames.push({ pose: { a: from.a + (da * k) / count, b: from.b + ((to.b - from.b) * k) / count }, carrying });
    }
  };
  frames.push({ pose: path.pick[0], carrying: false });
  add(path.pick, false);
  for (let k = 0; k < 10; k += 1) frames.push({ pose: path.pick[path.pick.length - 1], carrying: true });
  add(path.place, true);
  return frames;
}

type ArmGame = {
  pose: Pose;
  carrying: boolean;
  graspAt: number | null;
  deliveredAt: number | null;
  hit: { index: number; at: number } | null;
  bumps: number;
  /** Raakt de arm nu iets? Een botsing telt pas opnieuw na loslaten. */
  touching: boolean;
  flip: Flip | null;
  show: Show | null;
  startAt: number;
  doneAt: number | null;
  dragged: boolean;
  anchor: { finger: Point; tip: Point } | null;
};

const freshArm = (level: ReachLevel, now: number): ArmGame => ({
  pose: level.start,
  carrying: false,
  graspAt: null,
  deliveredAt: null,
  hit: null,
  bumps: 0,
  touching: false,
  flip: null,
  show: null,
  startAt: now,
  doneAt: null,
  dragged: false,
  anchor: null,
});

export function useReachGame(index: number) {
  const level = useMemo(() => makeReach(index), [index]);
  const [view, setView] = useState<ArmGame>(() => freshArm(level, seconds()));
  const game = useRef<ArmGame | null>(null);
  const get = () => (game.current ??= { ...view });
  const publish = (next: ArmGame) => {
    game.current = next;
    setView({ ...next });
  };

  /** Een botsing: rood licht, en een tel erbij zolang hij er niet al tegenaan lag. */
  const strike = (g: ArmGame, obstacle: number, now: number) => {
    g.hit = { index: obstacle, at: now };
    if (!g.touching) g.bumps += 1;
    g.touching = true;
  };

  /** Na elke beweging: pakt hij het blok, of laat hij het in de bak vallen? */
  const settle = (g: ArmGame, now: number) => {
    const tip = tipOf(g.pose);
    if (!g.carrying && canGrasp(level, tip)) {
      g.carrying = true;
      g.graspAt = now;
    } else if (g.carrying && inBin(level, tip)) {
      g.carrying = false;
      g.deliveredAt = now;
      g.doneAt = now;
    }
  };

  const until = view.doneAt === null ? null : view.show ? view.show.start + view.show.frames.length / 30 + 3 : view.doneAt + 2.5;
  const time = useFrames(until, (now) => {
    const g = game.current;
    if (!g) return;
    // Omklappen loopt beeld per beeld, en keert terug waar de arm iets raakt.
    if (g.flip) {
      const flip = g.flip;
      const f = clamp((now - flip.start) / FLIP_S, 0, 1);
      const da = turn(flip.from.a, flip.to.a);
      const wanted = { a: flip.from.a + da * ease(f), b: flip.from.b + (flip.to.b - flip.from.b) * ease(f) };
      const { pose, hit } = moveToward(level, g.pose, wanted, g.carrying);
      g.pose = pose;
      if (hit !== -1 && !flip.back) {
        strike(g, hit, now);
        g.flip = { from: pose, to: flip.from, start: now, back: true };
      } else if (f >= 1) {
        g.flip = null;
        g.touching = false;
      }
      publish(g);
      return;
    }
    // De oplossing tonen, na opgeven.
    if (g.show && g.deliveredAt === null) {
      const k = Math.floor((now - g.show.start) * 30);
      if (k < 0) return;
      const current = g.show.frames[Math.min(k, g.show.frames.length - 1)];
      g.pose = current.pose;
      if (current.carrying && !g.carrying) {
        g.carrying = true;
        g.graspAt = now;
      }
      if (k >= g.show.frames.length - 1 && g.deliveredAt === null) {
        g.carrying = false;
        g.deliveredAt = now;
      }
      publish(g);
    }
  });

  const busy = view.doneAt !== null || view.show !== null;

  return {
    level,
    pose: view.pose,
    carrying: view.carrying,
    bumps: view.bumps,
    elapsed: (view.doneAt ?? time) - view.startAt,
    done: view.doneAt !== null,
    delivered: view.deliveredAt !== null && view.show === null,
    shown: view.show !== null,
    grip: view.graspAt === null || !view.carrying ? 0 : clamp((time - view.graspAt) / 0.25, 0, 1),
    dropT: view.deliveredAt === null ? null : time - view.deliveredAt,
    hit: view.hit && time - view.hit.at < 0.45 ? { index: view.hit.index, strength: 1 - (time - view.hit.at) / 0.45 } : null,
    hint: !view.dragged && !busy,
    flipping: view.flip !== null,
    time,
    dragStart: (finger: Point) => {
      const g = get();
      if (g.doneAt !== null || g.flip) return;
      g.anchor = { finger, tip: tipOf(g.pose) };
      g.dragged = true;
      publish(g);
    },
    dragMove: (finger: Point) => {
      const g = get();
      if (g.doneAt !== null || g.flip || !g.anchor) return;
      const now = seconds();
      const wanted = clampToReach({ x: g.anchor.tip.x + finger.x - g.anchor.finger.x, y: g.anchor.tip.y + finger.y - g.anchor.finger.y });
      const target = solveIk(wanted, sideOf(g.pose));
      if (!target) return;
      const { pose, hit } = moveToward(level, g.pose, target, g.carrying);
      g.pose = pose;
      if (hit !== -1) {
        strike(g, hit, now);
        // Tegen iets aan: je vinger stuurt verder vanaf waar de grijper bleef staan.
        g.anchor = { finger, tip: tipOf(pose) };
      } else {
        g.touching = false;
      }
      const holding = g.carrying;
      settle(g, now);
      if (holding !== g.carrying) g.anchor = { finger, tip: tipOf(pose) };
      publish(g);
    },
    dragEnd: () => {
      const g = get();
      g.anchor = null;
      g.touching = false;
      publish(g);
    },
    flip: () => {
      const g = get();
      if (g.doneAt !== null || g.flip) return false;
      const target = flipTarget(g.pose);
      if (!target) return false;
      g.flip = { from: g.pose, to: target, start: seconds(), back: false };
      g.anchor = null;
      publish(g);
      return true;
    },
    giveUp: () => {
      const g = get();
      if (g.doneAt !== null) return;
      const frames = showFrames(index);
      g.flip = null;
      g.anchor = null;
      g.doneAt = seconds();
      if (frames) {
        g.carrying = false;
        g.graspAt = null;
        g.deliveredAt = null;
        g.pose = level.start;
        g.show = { frames, start: seconds() + 0.4 };
      }
      publish(g);
    },
    points: () => {
      const g = get();
      return reachPoints((g.doneAt ?? seconds()) - g.startAt, g.bumps);
    },
  };
}

function Arm({ pose, grip, carrying, ghost = false, blocked = false }: { pose: Pose; grip: number; carrying: boolean; ghost?: boolean; blocked?: boolean }) {
  const base = ARM.base;
  const elbow = elbowOf(pose);
  const tip = tipOf(pose);
  const ux = (tip.x - elbow.x) / ARM.fore;
  const uy = (tip.y - elbow.y) / ARM.fore;
  const nx = -uy;
  const ny = ux;
  const open = carrying ? 7.5 - 0.5 * grip : 9 - 2 * grip;
  if (ghost) {
    const color = blocked ? PIXEL.red : PIXEL.navy;
    return (
      <G opacity={0.35}>
        <Polyline points={`${base.x},${base.y} ${elbow.x},${elbow.y} ${tip.x},${tip.y}`} fill="none" stroke={color} strokeWidth={4} strokeDasharray="4 4" strokeLinecap="round" />
        <Circle cx={elbow.x} cy={elbow.y} r={4} fill="none" stroke={color} strokeWidth={2} />
      </G>
    );
  }
  const finger = (side: number) => {
    const px = tip.x - ux * 2 + nx * open * side;
    const py = tip.y - uy * 2 + ny * open * side;
    return <Line key={side} x1={px} y1={py} x2={px + ux * 9 - nx * side * 2 * grip} y2={py + uy * 9 - ny * side * 2 * grip} stroke={INK} strokeWidth={3.5} strokeLinecap="round" />;
  };
  return (
    <G>
      <Line x1={base.x} y1={base.y} x2={elbow.x} y2={elbow.y} stroke={INK} strokeWidth={12} strokeLinecap="round" />
      <Line x1={base.x} y1={base.y} x2={elbow.x} y2={elbow.y} stroke={PIXEL.orange} strokeWidth={8} strokeLinecap="round" />
      <Line x1={base.x} y1={base.y} x2={elbow.x} y2={elbow.y} stroke={PIXEL.yellow} strokeWidth={2} strokeLinecap="round" opacity={0.8} />
      <Line x1={elbow.x} y1={elbow.y} x2={tip.x - ux * 2} y2={tip.y - uy * 2} stroke={INK} strokeWidth={10} strokeLinecap="round" />
      <Line x1={elbow.x} y1={elbow.y} x2={tip.x - ux * 2} y2={tip.y - uy * 2} stroke={PIXEL.orange} strokeWidth={6} strokeLinecap="round" />
      <Line x1={tip.x - ux * 2 - nx * 10} y1={tip.y - uy * 2 - ny * 10} x2={tip.x - ux * 2 + nx * 10} y2={tip.y - uy * 2 + ny * 10} stroke={INK} strokeWidth={4} strokeLinecap="round" />
      {finger(1)}
      {finger(-1)}
      <Circle cx={elbow.x} cy={elbow.y} r={6} fill={PIXEL.steel} stroke={INK} strokeWidth={2} />
      <Circle cx={base.x} cy={base.y} r={8} fill={PIXEL.slate} stroke={INK} strokeWidth={2} />
      <Circle cx={base.x} cy={base.y} r={3} fill={PIXEL.yellow} />
    </G>
  );
}

function Block({ x, y }: { x: number; y: number }) {
  const s = ARM.block;
  return (
    <G>
      <Rect x={x} y={y} width={s} height={s} rx={2} fill={PIXEL.yellow} stroke={INK} strokeWidth={1.5} />
      <Rect x={x + 3} y={y + 3} width={s - 6} height={3} rx={1} fill={PIXEL.gold} />
      <Circle cx={x + s / 2} cy={y + s - 4.5} r={1.8} fill={INK} />
    </G>
  );
}

export function ReachScene({
  level,
  pose,
  carrying,
  grip,
  hit,
  dropT,
  hint,
  time,
  width,
}: {
  level: ReachLevel;
  pose: Pose;
  carrying: boolean;
  grip: number;
  hit: { index: number; strength: number } | null;
  dropT: number | null;
  hint: boolean;
  time: number;
  width: number;
}) {
  const tip = tipOf(pose);
  const other = flipTarget(pose);
  const half = ARM.block / 2;
  const { crate, wall, bin } = level;
  // Waar het blok is: op tafel, in de grijper, of vallend in de bak.
  let block: Point;
  if (carrying) {
    const rect = carriedBlock(tip);
    block = { x: rect.x, y: rect.y };
  } else if (dropT !== null) {
    const from = carriedBlock(tip);
    const floorY = ARM.table - ARM.block - 1;
    const fall = Math.min(floorY, from.y + 0.5 * 600 * dropT * dropT);
    block = { x: from.x, y: dropT > 0 ? fall : from.y };
  } else {
    block = { x: level.block.x - half, y: level.block.y - half };
  }
  const flashOn = (index: number) => (hit && hit.index === index ? hit.strength : 0);
  const crateIndex = level.obstacles.indexOf(crate);
  const wallIndex = level.obstacles.indexOf(wall);
  return (
    <Svg width={width} height={(width * SCENE_H) / SCENE_W} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}>
      <Grid step={20} color={PIXEL.white} opacity={0.55} />
      {/* Hoe ver de grijper kan. */}
      <Circle cx={ARM.base.x} cy={ARM.base.y} r={REACH.max} fill="none" stroke={PIXEL.white} strokeWidth={1.5} strokeDasharray="3 5" opacity={0.9} />
      <Rect x={ARM.base.x - 7} y={ARM.base.y + 6} width={14} height={ARM.table - ARM.base.y - 6} fill={PIXEL.steel2} stroke={INK} strokeWidth={1.5} />
      <Rect x={0} y={ARM.table} width={SCENE_W} height={SCENE_H - ARM.table} fill={PIXEL.wood} />
      <Line x1={0} y1={ARM.table} x2={SCENE_W} y2={ARM.table} stroke={INK} strokeWidth={2} />
      {/* De krat. */}
      <G>
        <Rect x={crate.x} y={crate.y} width={crate.w} height={crate.h} rx={2} fill={PIXEL.copper} stroke={INK} strokeWidth={1.5} />
        <Line x1={crate.x + 3} y1={crate.y + 3} x2={crate.x + crate.w - 3} y2={crate.y + crate.h - 3} stroke={PIXEL.wood} strokeWidth={3} />
        <Line x1={crate.x + crate.w - 3} y1={crate.y + 3} x2={crate.x + 3} y2={crate.y + crate.h - 3} stroke={PIXEL.wood} strokeWidth={3} />
        <Rect x={crate.x} y={crate.y} width={crate.w} height={crate.h} rx={2} fill="none" stroke={INK} strokeWidth={1.5} />
        {flashOn(crateIndex) ? <Rect x={crate.x} y={crate.y} width={crate.w} height={crate.h} rx={2} fill={PIXEL.red} opacity={0.7 * flashOn(crateIndex)} /> : null}
      </G>
      {/* De muur. */}
      <G>
        <Rect x={wall.x} y={wall.y} width={wall.w} height={wall.h} fill={PIXEL.brick} stroke={INK} strokeWidth={1.5} />
        {Array.from({ length: Math.floor(wall.h / 7) }, (_, row) => (
          <Line key={row} x1={wall.x} y1={wall.y + 7 * (row + 1)} x2={wall.x + wall.w} y2={wall.y + 7 * (row + 1)} stroke={PIXEL.brick2} strokeWidth={1} />
        ))}
        {flashOn(wallIndex) ? <Rect x={wall.x} y={wall.y} width={wall.w} height={wall.h} fill={PIXEL.red} opacity={0.8 * flashOn(wallIndex)} /> : null}
      </G>
      {/* De bak: wat erin moet, licht op als je het blok draagt. */}
      <G>
        <Rect x={bin.x} y={bin.rim} width={bin.w} height={ARM.table - bin.rim} fill={carrying ? PIXEL.tiles.mint : PIXEL.white2} opacity={0.9} />
        <Rect x={bin.x} y={bin.rim} width={3} height={ARM.table - bin.rim} fill={PIXEL.slate} stroke={INK} strokeWidth={1} />
        <Rect x={bin.x + bin.w - 3} y={bin.rim} width={3} height={ARM.table - bin.rim} fill={PIXEL.slate} stroke={INK} strokeWidth={1} />
        {carrying ? <Path d={`M${bin.x + bin.w / 2 - 6},${bin.rim - 18 + 3 * Math.sin(time * 6)} l12,0 l-6,8 z`} fill={PIXEL.green} stroke={INK} strokeWidth={1.2} /> : null}
      </G>
      {/* Tegen de tafel, het plafond of een wand van de bak: die licht rood op. */}
      {[0, 1, 2, 3].map((obstacle) => {
        if (!flashOn(obstacle)) return null;
        const rect = level.obstacles[obstacle];
        const y = Math.max(0, rect.y);
        return <Rect key={obstacle} x={Math.max(0, rect.x)} y={y} width={Math.min(SCENE_W, rect.w)} height={Math.min(rect.y + rect.h, SCENE_H) - y || 4} fill={PIXEL.red} opacity={0.7 * flashOn(obstacle)} />;
      })}
      {/* De andere oplossing voor dezelfde plaats: daar komt de elleboog als je omklapt. */}
      {other && dropT === null ? <Arm pose={other} grip={0} carrying={false} ghost blocked={collision(level, other, carrying) !== -1} /> : null}
      {!carrying ? <Block x={block.x} y={block.y} /> : null}
      <Arm pose={pose} grip={grip} carrying={carrying} />
      {carrying ? <Block x={block.x} y={block.y} /> : null}
      {dropT !== null && dropT > 0.25 && dropT < 1.2 ? <Spark x={block.x + half} y={ARM.table - 4} size={6 + 6 * (dropT - 0.25)} color={PIXEL.green} /> : null}
      {hint ? (
        <G>
          <Circle cx={tip.x} cy={tip.y} r={10 + 4 * Math.sin(time * 5)} fill={PIXEL.yellow} opacity={0.35} />
          <Circle cx={tip.x} cy={tip.y} r={5} fill="none" stroke={INK} strokeWidth={1.5} />
        </G>
      ) : null}
    </Svg>
  );
}

/** Onder het beeld: de twee gewrichten in graden, en aan welke kant de elleboog staat. */
export function JointStrip({ pose, elapsed, bumps, width }: { pose: Pose; elapsed: number; bumps: number; width: number }) {
  // Tussen -180° en 180°: de schouder draait rond, maar een wijzer heeft geen 205°.
  const wrap = (value: number) => ((((Math.round(value) + 180) % 360) + 360) % 360) - 180;
  const a = wrap(deg(pose.a));
  const b = wrap(deg(pose.b));
  const dial = (cx: number, value: number, label: string) => (
    <G>
      <Circle cx={cx} cy={34} r={14} fill={PIXEL.win} stroke={PIXEL.white2} strokeWidth={1} />
      <Line x1={cx} y1={34} x2={cx + 12 * Math.cos((value * Math.PI) / 180)} y2={34 - 12 * Math.sin((value * Math.PI) / 180)} stroke={PIXEL.yellow} strokeWidth={2.5} strokeLinecap="round" />
      <Circle cx={cx} cy={34} r={2} fill={PIXEL.yellow} />
      <SvgText x={cx + 20} y={30} fontSize={8.5} fontFamily={FONTS.semibold} fill={PIXEL.white2}>
        {label}
      </SvgText>
      <SvgText x={cx + 20} y={43} fontSize={12} fontFamily={FONTS.bold} fill={PIXEL.white}>
        {`${value}°`}
      </SvgText>
    </G>
  );
  return (
    <Svg width={width} height={STRIP_H}>
      <Rect x={0} y={0} width={width} height={STRIP_H} fill={PIXEL.navy} />
      {dial(22, a, t('schouder', 'shoulder'))}
      {dial(Math.min(width * 0.36, 130), b, t('elleboog', 'elbow'))}
      <SvgText x={width - 10} y={30} fontSize={8.5} fontFamily={FONTS.semibold} fill={PIXEL.white2} textAnchor="end">
        {bumps === 1 ? t('1 botsing', '1 bump') : t(`${bumps} botsingen`, `${bumps} bumps`)}
      </SvgText>
      <SvgText x={width - 10} y={44} fontSize={12} fontFamily={FONTS.bold} fill={PIXEL.yellow} textAnchor="end">
        {`${decimal(elapsed)} s`}
      </SvgText>
    </Svg>
  );
}

// ═══ Wees zelf de regelaar ══════════════════════════════════════════════════════

export type BalancePhase = 'ready' | 'countdown' | 'run' | 'retry' | 'done';
const TRACE_HZ = 30;
const TRACE_EVERY = Math.round(1 / TRACE_HZ / BAL.dt);
type BalView = { phase: BalancePhase; attempt: number; phaseAt: number; state: BalState; trace: { x: number[]; theta: number[] } };

export function useBalanceGame(seed: number) {
  const level = useMemo(() => makeBalance(seed), [seed]);
  const ghost = useMemo(() => ghostRun(level), [level]);
  const [view, setView] = useState<BalView>(() => ({ phase: 'ready', attempt: 1, phaseAt: seconds(), state: startState(level), trace: { x: [], theta: [] } }));
  const sim = useRef<{ view: BalView; target: number; anchor: number; last: number; carry: number } | null>(null);
  const get = () => (sim.current ??= { view, target: 0, anchor: 0, last: 0, carry: 0 });
  const publish = (next: BalView) => {
    get().view = next;
    setView(next);
  };

  const time = useFrames(view.phase === 'ready' || view.phase === 'retry' ? 0 : null, (now) => {
    const s = sim.current;
    if (!s) return;
    const { phase, phaseAt } = s.view;
    if (phase === 'countdown' && now - phaseAt >= BAL.countdown) {
      s.last = now;
      s.carry = 0;
      publish({ ...s.view, phase: 'run', phaseAt: now });
      return;
    }
    if (phase !== 'run') return;
    // De natuurkunde loopt op echte tijd, in vaste stapjes; om de vier stapjes een punt.
    const elapsed = Math.min(0.1, now - s.last) + s.carry;
    s.last = now;
    let steps = Math.floor(elapsed / BAL.dt);
    s.carry = elapsed - steps * BAL.dt;
    let state = s.view.state;
    const x = [...s.view.trace.x];
    const theta = [...s.view.trace.theta];
    while (steps > 0 && state.fellAt === null && state.time < BAL.duration - 1e-9) {
      if (state.count % TRACE_EVERY === 0) {
        x.push(state.x);
        theta.push(state.theta);
      }
      state = stepBalance(state, s.target, level);
      steps -= 1;
    }
    const over = state.fellAt !== null || state.time >= BAL.duration - 1e-9;
    if (over) {
      x.push(state.x);
      theta.push(state.theta);
    }
    const next: BalView = { ...s.view, state, trace: { x, theta } };
    if (over) {
      next.phase = state.fellAt !== null && s.view.attempt === 1 ? 'retry' : 'done';
      next.phaseAt = now;
    }
    publish(next);
  });

  const { phase, phaseAt, state, trace } = view;
  // Na afloop: jouw poging en de regelaar samen, in een lus met een tel pauze.
  const loop = Math.max(trace.theta.length, ghost.theta.length) + TRACE_HZ;
  const replayK = phase === 'done' ? Math.floor((Math.max(0, time - phaseAt) * TRACE_HZ) % loop) : null;

  return {
    level,
    ghost,
    phase,
    attempt: view.attempt,
    state,
    trace,
    replayK,
    countdown: phase === 'countdown' ? clamp(Math.ceil(BAL.countdown - (time - phaseAt)), 1, BAL.countdown) : null,
    remaining: phase === 'run' ? Math.max(0, BAL.duration - state.time) : null,
    time,
    points: () => balancePoints(get().view.state),
    steadiness: () => steadiness(get().view.state),
    begin: () => {
      const s = get();
      if (s.view.phase !== 'ready' && s.view.phase !== 'retry') return;
      s.target = 0;
      publish({ phase: 'countdown', attempt: s.view.phase === 'retry' ? 2 : 1, phaseAt: seconds(), state: startState(level), trace: { x: [], theta: [] } });
    },
    /** Slepen: hoeveel meter de vinger verschoof sinds het begin van de veeg. */
    dragStart: () => {
      const s = get();
      s.anchor = s.target;
    },
    dragMove: (meters: number) => {
      const s = get();
      if (s.view.phase !== 'run') return;
      s.target = clamp(s.anchor + meters, -BAL.track - 0.05, BAL.track + 0.05);
    },
  };
}

/** Meters per eenheid in het beeld: de schil rekent er een veeg mee om. */
export const BALANCE_SCALE = CART.scale;

export function BalanceScene({
  level,
  x,
  theta,
  effort,
  fell,
  ghost,
  runTime,
  countdown,
  remaining,
  held,
  width,
}: {
  level: { pushes: { at: number; impulse: number }[] };
  x: number;
  theta: number;
  effort: number;
  fell: boolean;
  ghost: { x: number; theta: number } | null;
  runTime: number | null;
  countdown: number | null;
  /** Hoeveel seconden je nog moet volhouden, tijdens je poging. */
  remaining: number | null;
  held: boolean;
  width: number;
}) {
  const railY = CART.railY;
  const toX = (meters: number) => SCENE_W / 2 + meters * CART.scale;
  const cx = toX(x);
  const left = toX(-BAL.track) - 30;
  const right = toX(BAL.track) + 30;
  const top = cartJoints(cx, [theta], [BAL.length]).at(-1)!;
  const bump = Math.abs(x) >= BAL.track - 1e-6 ? Math.sign(x) : 0;
  return (
    <Svg width={width} height={(width * SCENE_H) / SCENE_W} viewBox={`0 0 ${SCENE_W} ${SCENE_H}`}>
      <Grid step={20} color={PIXEL.white} opacity={0.5} />
      <Rect x={0} y={railY + 8} width={SCENE_W} height={SCENE_H - railY - 8} fill={PIXEL.steel} />
      <Rect x={left} y={railY - 2} width={right - left} height={6} rx={3} fill={PIXEL.slate} stroke={INK} strokeWidth={1.5} />
      {[-1, 1].map((side) => (
        <Rect key={side} x={(side < 0 ? left : right) - 5} y={railY - 16} width={10} height={22} rx={3} fill={bump === side ? PIXEL.red : PIXEL.brick} stroke={INK} strokeWidth={1.5} />
      ))}
      <Line x1={toX(0)} y1={railY + 8} x2={toX(0)} y2={railY + 16} stroke={INK} strokeWidth={2} />
      {Math.abs(effort) > 0.02 ? (
        <G>
          <Line x1={cx} y1={railY + 16} x2={cx + effort * 44} y2={railY + 16} stroke={Math.abs(effort) > 0.99 ? PIXEL.red : PIXEL.navy} strokeWidth={4} strokeLinecap="round" />
          <Path d={`M${cx + effort * 44 + Math.sign(effort) * 6},${railY + 16} l${-Math.sign(effort) * 7},-5 l0,10 z`} fill={Math.abs(effort) > 0.99 ? PIXEL.red : PIXEL.navy} />
        </G>
      ) : null}
      {ghost ? <CartBody cx={toX(ghost.x)} angles={[ghost.theta]} lengths={[BAL.length]} fell={false} spin={(ghost.x * CART.scale) / 5} ghost /> : null}
      <CartBody cx={cx} angles={[theta]} lengths={[BAL.length]} fell={fell} spin={(x * CART.scale) / 5} />
      {/* De klem die de slinger vasthoudt tot je mag. */}
      {held ? (
        <G>
          <Line x1={top.x} y1={8} x2={top.x} y2={top.y - 12} stroke={INK} strokeWidth={2} />
          <Path d={`M${top.x - 10},${top.y - 12} l20,0 M${top.x - 10},${top.y - 12} l0,10 M${top.x + 10},${top.y - 12} l0,10`} stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none" />
        </G>
      ) : null}
      {/* Een windstoot: hij komt aan, dan duwt hij. */}
      {runTime !== null
        ? level.pushes.map((push, index) => {
            const f = (runTime - (push.at - 0.6)) / 0.6;
            if (f < 0 || f > 1.3) return null;
            const side = -Math.sign(push.impulse);
            const reach = Math.min(1, f);
            const tipX = top.x + side * (14 + 50 * (1 - reach));
            return (
              <G key={index} opacity={f > 1 ? 1 - (f - 1) / 0.3 : 1}>
                {[-7, 0, 7].map((dy) => (
                  <Line key={dy} x1={tipX + side * (26 + Math.abs(dy))} y1={top.y + dy} x2={tipX + side * 6} y2={top.y + dy} stroke={PIXEL.white} strokeWidth={2} strokeLinecap="round" opacity={0.8} />
                ))}
                <Line x1={tipX + side * 30} y1={top.y} x2={tipX} y2={top.y} stroke={PIXEL.red} strokeWidth={3} strokeLinecap="round" />
                <Path d={`M${tipX - side * 2},${top.y} l${side * 8},-5 l0,10 z`} fill={PIXEL.red} />
                {f >= 1 ? <Spark x={top.x} y={top.y} size={6} color={PIXEL.red} /> : null}
              </G>
            );
          })
        : null}
      {fell ? <Spark x={top.x} y={top.y} size={10} /> : null}
      {remaining !== null ? (
        <G>
          <Rect x={SCENE_W - 66} y={36} width={58} height={22} rx={11} fill={PIXEL.navy} />
          <Rect x={SCENE_W - 62} y={52} width={50 * (remaining / BAL.duration)} height={3} rx={1.5} fill={PIXEL.yellow} />
          <SvgText x={SCENE_W - 37} y={49} fontSize={10.5} fontFamily={FONTS.bold} fill={PIXEL.white} textAnchor="middle">
            {`${Math.ceil(remaining)} s`}
          </SvgText>
        </G>
      ) : null}
      {countdown !== null ? (
        <G>
          <Circle cx={64} cy={74} r={24} fill={PIXEL.white} stroke={INK} strokeWidth={2} />
          <SvgText x={64} y={86} fontSize={32} fontFamily={FONTS.bold} fontWeight="700" fill={PIXEL.navy} textAnchor="middle">
            {String(countdown)}
          </SvgText>
        </G>
      ) : null}
    </Svg>
  );
}

/** Onder het beeld: de hoek over de twaalf seconden, van jou en, na afloop, van de regelaar. */
export function BalanceStrip({
  trace,
  ghost,
  showGhost,
  cursor,
  width,
}: {
  trace: number[];
  ghost: number[];
  showGhost: boolean;
  cursor: number | null;
  width: number;
}) {
  const pad = 8;
  const total = BAL.duration * TRACE_HZ;
  const toX = (k: number) => pad + (k / total) * (width - pad * 2);
  const toY = (value: number) => 14 + (1 - (clamp(value, -1, 1) + 1) / 2) * (STRIP_H - 18);
  const line = (series: number[]) => series.map((value, k) => `${toX(k).toFixed(1)},${toY(value).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={STRIP_H}>
      <Rect x={0} y={0} width={width} height={STRIP_H} fill={PIXEL.navy} />
      {[-BAL.fall, BAL.fall].map((value) => (
        <Line key={value} x1={pad} y1={toY(value)} x2={width - pad} y2={toY(value)} stroke={PIXEL.red} strokeWidth={1.2} strokeDasharray="4 3" />
      ))}
      <Line x1={pad} y1={toY(0)} x2={width - pad} y2={toY(0)} stroke={PIXEL.win} strokeWidth={1} />
      {showGhost ? <Polyline points={line(ghost)} fill="none" stroke={PIXEL.water} strokeWidth={1.5} strokeDasharray="3 2" /> : null}
      <Polyline points={line(trace)} fill="none" stroke={PIXEL.yellow} strokeWidth={5} opacity={0.25} strokeLinejoin="round" />
      <Polyline points={line(trace)} fill="none" stroke={PIXEL.yellow} strokeWidth={1.8} strokeLinejoin="round" />
      {cursor !== null ? <Line x1={toX(cursor)} y1={14} x2={toX(cursor)} y2={STRIP_H - 2} stroke={PIXEL.white} strokeWidth={1} opacity={0.6} /> : null}
      <Line x1={pad + 2} y1={8} x2={pad + 11} y2={8} stroke={PIXEL.yellow} strokeWidth={2} />
      <SvgText x={pad + 14} y={11} fontSize={8.5} fontFamily={FONTS.semibold} fill={PIXEL.white2}>
        {t('jij', 'you')}
      </SvgText>
      {showGhost ? (
        <G>
          <Line x1={pad + 36} y1={8} x2={pad + 45} y2={8} stroke={PIXEL.water} strokeWidth={2} strokeDasharray="3 2" />
          <SvgText x={pad + 48} y={11} fontSize={8.5} fontFamily={FONTS.semibold} fill={PIXEL.white2}>
            LQR
          </SvgText>
        </G>
      ) : null}
      <Line x1={width - 62} y1={8} x2={width - 53} y2={8} stroke={PIXEL.red} strokeWidth={2} strokeDasharray="3 2" />
      <SvgText x={width - 50} y={11} fontSize={8.5} fontFamily={FONTS.semibold} fill={PIXEL.white2}>
        {t('valt', 'falls')}
      </SvgText>
    </Svg>
  );
}
