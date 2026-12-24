import * as Haptics from 'expo-haptics';
import { memo, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Path, Pattern, Polyline, Rect } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import { C, R } from '../wereld/svg';
import { useStopwatch } from './common';
import type { GameProps } from './types';

const W = 6;
const H = 7;
/** `/` en `\`. */
type Mirror = 0 | 1;
type Level = {
  start: number;
  mirrors: Map<number, Mirror>;
  crystals: number[];
  /** De plek net buiten het rooster waar de ontvanger staat, als `x,y`. */
  exit: string;
};

/** `/` stuurt rechts naar boven, `\` rechts naar beneden. */
function reflect(mirror: Mirror, dx: number, dy: number): [number, number] {
  return mirror === 0 ? [-dy, -dx] : [dy, dx];
}

/** Volg de straal vanaf de laser links: de cellen die ze raakt, en waar ze eruit gaat. */
function trace(level: Level, mirrors: Map<number, Mirror>): { cells: number[]; exit: string | null; points: [number, number][] } {
  let x = 0;
  let y = level.start;
  let dx = 1;
  let dy = 0;
  const cells: number[] = [];
  const points: [number, number][] = [[-1, y]];
  for (let step = 0; step < 200; step += 1) {
    if (x < 0 || y < 0 || x >= W || y >= H) {
      points.push([x, y]);
      return { cells, exit: `${x},${y}`, points };
    }
    const cell = y * W + x;
    cells.push(cell);
    const mirror = mirrors.get(cell);
    if (mirror !== undefined) {
      points.push([x, y]);
      [dx, dy] = reflect(mirror, dx, dy);
    }
    x += dx;
    y += dy;
  }
  return { cells, exit: null, points };
}

function solved(level: Level, mirrors: Map<number, Mirror>): boolean {
  const beam = trace(level, mirrors);
  return beam.exit === level.exit && level.crystals.every((crystal) => beam.cells.includes(crystal));
}

/**
 * Een pad van de laser naar de rand, met spiegels waar het afslaat, twee kristallen
 * op het pad, en een paar spiegels ernaast om je op het verkeerde been te zetten.
 * Daarna staat elke spiegel willekeurig; omdat het pad er was, is het op te lossen.
 */
function makeLevel(seed: number): { level: Level; scrambled: Map<number, Mirror> } {
  const rng = makeRng(seed);
  for (;;) {
    const start = rng.int(1, H - 2);
    const mirrors = new Map<number, Mirror>();
    const visited = new Set<number>();
    let [x, y, dx, dy] = [0, start, 1, 0];
    let exit: string | null = null;
    for (let step = 0; step < 60; step += 1) {
      const cell = y * W + x;
      visited.add(cell);
      if (step > 0 && rng.next() < 0.4 && mirrors.size < 6) {
        const turn: [number, number] = rng.next() < 0.5 ? [-dy, dx] : [dy, -dx];
        const mirror: Mirror = reflect(0, dx, dy)[0] === turn[0] && reflect(0, dx, dy)[1] === turn[1] ? 0 : 1;
        mirrors.set(cell, mirror);
        [dx, dy] = turn;
      }
      const [nx, ny] = [x + dx, y + dy];
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) {
        exit = `${nx},${ny}`;
        break;
      }
      if (visited.has(ny * W + nx)) break;
      [x, y] = [nx, ny];
    }
    if (!exit || mirrors.size < 3 || visited.size < 9 || exit === `-1,${start}`) continue;
    const plain = [...visited].filter((cell) => !mirrors.has(cell) && cell !== start * W);
    if (plain.length < 2) continue;
    const crystals = rng.shuffle(plain).slice(0, 2);
    const level: Level = { start, mirrors, crystals, exit };
    // Lokspiegels buiten het pad.
    const free = rng.shuffle(Array.from({ length: W * H }, (_, index) => index).filter((cell) => !visited.has(cell)));
    const decoys = free.slice(0, rng.int(3, 5));
    const scrambled = new Map<number, Mirror>();
    for (const cell of [...mirrors.keys(), ...decoys]) scrambled.set(cell, rng.next() < 0.5 ? 0 : 1);
    if (solved(level, scrambled)) continue;
    return { level, scrambled };
  }
}

/**
 * Laser: tik op een spiegel om hem een kwartslag te draaien. De straal moet langs
 * beide kristallen en in de ontvanger eindigen. Je tijd telt.
 */
export function Laser({ seed, onDone }: GameProps) {
  const { level, scrambled } = useMemo(() => makeLevel(seed), [seed]);
  const [mirrors, setMirrors] = useState(scrambled);
  const watch = useStopwatch();
  const done = useRef(false);
  const beam = trace(level, mirrors);
  const lit = new Set(beam.cells);
  const win = beam.exit === level.exit && level.crystals.every((crystal) => lit.has(crystal));

  const flip = (cell: number) => {
    if (done.current || !mirrors.has(cell)) return;
    const next = new Map(mirrors);
    next.set(cell, mirrors.get(cell) === 0 ? 1 : 0);
    setMirrors(next);
    void Haptics.selectionAsync();
    if (solved(level, next)) {
      done.current = true;
      const time = watch.stop();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => onDone(time), 700);
    }
  };

  const [exitX, exitY] = level.exit.split(',').map(Number);
  const found = level.crystals.filter((crystal) => lit.has(crystal)).length;

  return (
    <Stage
      world={WORLDS.laser}
      backdrop={<Bench />}
      hud={
        <Hud>
          <HudClock elapsed={watch.elapsed} />
          <HudInfo>{t(`${found} van 2 kristallen`, `${found} of 2 crystals`)}</HudInfo>
        </Hud>
      }
      panel={
        <View style={styles.legend}>
          <View style={styles.legendRow}>
            <Svg width={30} height={32} viewBox="0 0 34 34">
              <Gem x={17} y={16} r={15} on={found === 2} />
            </Svg>
            <Text style={styles.legendText}>{t('2 kristallen', '2 crystals')}</Text>
            <Svg width={32} height={32} viewBox="0 0 34 34" style={styles.legendSecond}>
              <Receiver x={17} y={17} r={16} on={win} />
            </Svg>
            <Text style={styles.legendText}>{t('dan de ontvanger', 'then the receiver')}</Text>
          </View>
          <Text style={styles.hint}>{t('Tik op een spiegel om hem te draaien', 'Tap a mirror to rotate it')}</Text>
        </View>
      }
    >
      <Measure>
        {(w, h) => {
          const size = Math.min((w - 8) / (W + 2), (h - 8) / (H + 2), 74);
          const center = (x: number, y: number): [number, number] => [(x + 1.5) * size, (y + 1.5) * size];
          const points = beam.points.map(([x, y]) => center(x, y).join(',')).join(' ');
          const [ex, ey] = center(exitX, exitY);
          const [, ly] = center(0, level.start);
          return (
            <View style={{ width: size * (W + 2), height: size * (H + 2) }}>
              <Svg width={size * (W + 2)} height={size * (H + 2)}>
                <R x={size - 5} y={size - 5} w={size * W + 10} h={size * H + 10} c="#0A1024" r={12} />
                {Array.from({ length: W * H }, (_, cell) => (
                  <R key={cell} x={size * ((cell % W) + 1) + 1.5} y={size * (Math.floor(cell / W) + 1) + 1.5} w={size - 3} h={size - 3} c={mirrors.has(cell) ? '#26345F' : '#18223F'} r={7} />
                ))}
                {level.crystals.map((crystal) => {
                  const [cx, cy] = center(crystal % W, Math.floor(crystal / W));
                  return <Gem key={crystal} x={cx} y={cy} r={size * 0.32} on={lit.has(crystal)} />;
                })}
                <Receiver x={ex} y={ey} r={size * 0.38} on={win} />
                {[
                  { w: 0.42, c: '#FF3B3B', o: 0.16 },
                  { w: 0.25, c: '#FF3B3B', o: 0.3 },
                  { w: 0.12, c: '#FF5148', o: 1 },
                  { w: 0.04, c: '#FFE3DD', o: 1 },
                ].map((ray) => (
                  <Polyline key={ray.w} points={points} fill="none" stroke={ray.c} strokeWidth={size * ray.w} strokeLinejoin="round" strokeLinecap="round" opacity={ray.o} />
                ))}
                {[...mirrors.entries()].map(([cell, mirror]) => {
                  const [cx, cy] = center(cell % W, Math.floor(cell / W));
                  const half = size * 0.46;
                  return (
                    <G key={cell} rotation={mirror === 0 ? -45 : 45} originX={cx} originY={cy}>
                      <R x={cx - half} y={cy - size * 0.02} w={half * 2} h={size * 0.15} c="#4C8FC4" r={3} />
                      <R x={cx - half} y={cy - size * 0.1} w={half * 2} h={size * 0.14} c="#A9DBFA" r={3} />
                      <R x={cx - half} y={cy - size * 0.1} w={half * 2} h={size * 0.05} c="#FFFFFF" r={2} />
                    </G>
                  );
                })}
                {/* De laser links. */}
                <R x={-10} y={ly - size * 0.38} w={size * 0.9 + 4} h={size * 0.76} c="#C8372D" r={8} />
                <R x={-10} y={ly - size * 0.38} w={size * 0.9 + 4} h={size * 0.18} c="#EE6A5C" r={5} />
                <R x={size * 0.8} y={ly - size * 0.16} w={size * 0.18} h={size * 0.32} c="#C9D2DC" r={3} />
                <C x={size * 0.4} y={ly + size * 0.1} r={size * 0.09} c="#FFD23F" />
              </Svg>
              <View style={[styles.overlay, { left: size, top: size, width: size * W, height: size * H }]}>
                {Array.from({ length: H }, (_, row) => (
                  <View key={row} style={styles.overlayRow}>
                    {Array.from({ length: W }, (_, column) => {
                      const cell = row * W + column;
                      return (
                        <Pressable
                          key={cell}
                          disabled={!mirrors.has(cell)}
                          accessibilityRole="button"
                          accessibilityLabel={t(`Spiegel in rij ${row + 1}, kolom ${column + 1}`, `Mirror in row ${row + 1}, column ${column + 1}`)}
                          accessibilityElementsHidden={!mirrors.has(cell)}
                          onPress={() => flip(cell)}
                          style={{ width: size, height: size }}
                        />
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
          );
        }}
      </Measure>
    </Stage>
  );
}

function Gem({ x, y, r, on }: { x: number; y: number; r: number; on: boolean }) {
  const [light, body, dark] = on ? ['#FFF0B0', '#FFD23F', '#D99F12'] : ['#E3E9F8', '#9AA8CC', '#66759E'];
  return (
    <>
      {on ? <C x={x} y={y} r={r * 1.35} c="#FFD23F" o={0.25} /> : null}
      <Path d={`M${x - r},${y - r * 0.34} L${x - r * 0.54},${y - r * 0.94} H${x + r * 0.54} L${x + r},${y - r * 0.34} L${x},${y + r * 1.06}Z`} fill={body} />
      <Path d={`M${x - r},${y - r * 0.34} L${x - r * 0.54},${y - r * 0.94} H${x + r * 0.54} L${x + r},${y - r * 0.34}Z`} fill={light} />
      <Path d={`M${x + r},${y - r * 0.34} L${x},${y + r * 1.06} L${x + r * 0.27},${y - r * 0.34}Z`} fill={dark} />
    </>
  );
}

function Receiver({ x, y, r, on }: { x: number; y: number; r: number; on: boolean }) {
  return (
    <>
      <C x={x} y={y} r={r} c="#C9D2DC" />
      <C x={x} y={y} r={r * 0.7} c={on ? '#35C27E' : '#223059'} />
      <C x={x - r * 0.24} y={y - r * 0.24} r={r * 0.24} c={on ? '#D6FFE9' : '#8CC8F0'} />
    </>
  );
}

/** Het optische bord achteraan: een plaat met gaatjes. */
const Bench = memo(function Bench() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <Pattern id="gaatjes" width={42} height={42} patternUnits="userSpaceOnUse">
          <Circle cx={21} cy={21} r={2.4} fill="#26314F" />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="#141C33" />
      <Rect width="100%" height="100%" fill="url(#gaatjes)" />
    </Svg>
  );
});

const styles = StyleSheet.create({
  overlay: { position: 'absolute' },
  overlayRow: { flexDirection: 'row' },
  legend: { alignItems: 'center', gap: 8, paddingBottom: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendSecond: { marginLeft: 14 },
  legendText: { fontFamily: FONTS.semibold, fontSize: 16, color: '#E3E9F8' },
  hint: { fontFamily: FONTS.semibold, fontSize: 15, color: '#AFBEE2' },
});
