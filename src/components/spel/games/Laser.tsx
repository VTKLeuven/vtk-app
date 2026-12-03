import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Rect } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { PIXEL } from '../../../theme/tokens';
import { StatusLine, useStopwatch } from './common';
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
  const [size, setSize] = useState(0);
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

  const onLayout = (event: LayoutChangeEvent) => setSize(event.nativeEvent.layout.width / (W + 2));
  const center = (x: number, y: number): [number, number] => [(x + 1.5) * size, (y + 1.5) * size];
  const [exitX, exitY] = level.exit.split(',').map(Number);
  const found = level.crystals.filter((crystal) => lit.has(crystal)).length;

  return (
    <View>
      <StatusLine elapsed={watch.elapsed} extra={t(`${found} van 2 kristallen`, `${found} of 2 crystals`)} />
      <View style={[styles.board, { aspectRatio: (W + 2) / (H + 2) }]} onLayout={onLayout}>
        {size ? (
          <>
            <Svg width={size * (W + 2)} height={size * (H + 2)}>
              <Rect x={size} y={size} width={size * W} height={size * H} fill={PIXEL.navy} />
              {Array.from({ length: W + 1 }, (_, index) => (
                <Line key={`v${index}`} x1={size * (index + 1)} y1={size} x2={size * (index + 1)} y2={size * (H + 1)} stroke={PIXEL.slate2} strokeWidth={1} />
              ))}
              {Array.from({ length: H + 1 }, (_, index) => (
                <Line key={`h${index}`} x1={size} y1={size * (index + 1)} x2={size * (W + 1)} y2={size * (index + 1)} stroke={PIXEL.slate2} strokeWidth={1} />
              ))}
              {level.crystals.map((crystal) => {
                const [cx, cy] = center(crystal % W, Math.floor(crystal / W));
                const r = size * 0.26;
                return (
                  <Polygon
                    key={crystal}
                    points={`${cx},${cy - r} ${cx + r},${cy} ${cx},${cy + r} ${cx - r},${cy}`}
                    fill={lit.has(crystal) ? PIXEL.yellow : PIXEL.steel2}
                    stroke={PIXEL.ink}
                    strokeWidth={2}
                  />
                );
              })}
              <Polyline
                points={beam.points.map(([x, y]) => center(x, y).join(',')).join(' ')}
                fill="none"
                stroke={PIXEL.red}
                strokeWidth={size * 0.12}
                strokeLinejoin="round"
                strokeLinecap="round"
                opacity={0.9}
              />
              {[...mirrors.entries()].map(([cell, mirror]) => {
                const [cx, cy] = center(cell % W, Math.floor(cell / W));
                const r = size * 0.36;
                return (
                  <Line
                    key={cell}
                    x1={cx - r}
                    y1={mirror === 0 ? cy + r : cy - r}
                    x2={cx + r}
                    y2={mirror === 0 ? cy - r : cy + r}
                    stroke={PIXEL.water}
                    strokeWidth={size * 0.14}
                    strokeLinecap="round"
                  />
                );
              })}
              {/* De laser links, de ontvanger aan de rand waar het pad eindigt. */}
              <Rect x={size * 0.15} y={size * (level.start + 1.2)} width={size * 0.85} height={size * 0.6} rx={4} fill={PIXEL.slate} stroke={PIXEL.ink} strokeWidth={2} />
              <Circle
                cx={center(exitX, exitY)[0]}
                cy={center(exitX, exitY)[1]}
                r={size * 0.32}
                fill={win ? PIXEL.green : PIXEL.white}
                stroke={PIXEL.ink}
                strokeWidth={3}
              />
            </Svg>
            <View style={[styles.overlay, { left: size, top: size, width: size * W, height: size * H }]}>
              {Array.from({ length: W * H }, (_, cell) => (
                <Pressable
                  key={cell}
                  disabled={!mirrors.has(cell)}
                  accessibilityRole="button"
                  accessibilityLabel={t(`Spiegel in rij ${Math.floor(cell / W) + 1}, kolom ${(cell % W) + 1}`, `Mirror in row ${Math.floor(cell / W) + 1}, column ${(cell % W) + 1}`)}
                  accessibilityElementsHidden={!mirrors.has(cell)}
                  onPress={() => flip(cell)}
                  style={{ width: size, height: size }}
                />
              ))}
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { width: '100%', borderRadius: 20, backgroundColor: PIXEL.tiles.rose, overflow: 'hidden' },
  overlay: { position: 'absolute', flexDirection: 'row', flexWrap: 'wrap' },
});
