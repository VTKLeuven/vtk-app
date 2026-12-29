import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { kristal, labotafel, laserBord, laserkast, ontvanger, spiegel } from '../../../spel/blok/puzzels';
import { blokLijn } from '../../../spel/blok/blok';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Pix, PixDoek } from '../blok/Pix';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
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
      backdrop={<PixDoek id="labotafel" maak={labotafel} px={4} />}
      hud={
        <Hud>
          <HudClock elapsed={watch.elapsed} />
          <HudInfo>{t(`${found} van 2 kristallen`, `${found} of 2 crystals`)}</HudInfo>
        </Hud>
      }
      panel={
        <View style={styles.legend}>
          <View style={styles.legendRow}>
            <Gem r={8} on={found === 2} />
            <Text style={styles.legendText}>{t('2 kristallen', '2 crystals')}</Text>
            <View style={styles.legendSecond}>
              <Receiver r={7} on={win} />
            </View>
            <Text style={styles.legendText}>{t('dan de ontvanger', 'then the receiver')}</Text>
          </View>
          <Text style={styles.hint}>{t('Tik op een spiegel om hem te draaien', 'Tap a mirror to rotate it')}</Text>
        </View>
      }
    >
      <Measure>
        {(w, h) => {
          // Een vak is een even aantal pixels van twee punten, zodat de straal op een pixel ligt.
          const size = Math.floor(Math.min((w - 8) / (W + 2), (h - 8) / (H + 2), 74) / 4) * 4;
          const n = size / PX;
          const center = (x: number, y: number): [number, number] => [(x + 1.5) * size, (y + 1.5) * size];
          const points = beam.points.map(([x, y]) => center(x, y));
          const [ex, ey] = center(exitX, exitY);
          const [, ly] = center(0, level.start);
          return (
            <View style={{ width: size * (W + 2), height: size * (H + 2) }}>
              <Pix id={`laserbord:${n}:${[...level.mirrors.keys(), ...mirrors.keys()].join('.')}`} maak={() => laserBord(W, H, n, RAND, new Set(mirrors.keys()))} px={PX} style={{ position: 'absolute', left: size - RAND * PX, top: size - RAND * PX }} />
              {level.crystals.map((crystal) => {
                const [cx, cy] = center(crystal % W, Math.floor(crystal / W));
                const r = Math.floor(n * 0.32);
                return (
                  <View key={crystal} style={[styles.spot, { left: cx - size / 2, top: cy - size / 2, width: size, height: size }]}>
                    <Gem r={r} on={lit.has(crystal)} />
                  </View>
                );
              })}
              <View style={[styles.spot, { left: ex - size / 2, top: ey - size / 2, width: size, height: size }]}>
                <Receiver r={Math.floor(n * 0.4)} on={win} />
              </View>
              <Svg width={size * (W + 2)} height={size * (H + 2)} style={StyleSheet.absoluteFill}>
                {[
                  { dik: 9, c: '#FF3B3B', o: 0.16 },
                  { dik: 5, c: '#FF3B3B', o: 0.34 },
                  { dik: 3, c: '#FF5148', o: 1 },
                  { dik: 1, c: '#FFE3DD', o: 1 },
                ].map((ray) => (
                  <Path key={ray.dik} d={blokLijn(points, PX, ray.dik)} fill={ray.c} opacity={ray.o} />
                ))}
              </Svg>
              {[...mirrors.entries()].map(([cell, mirror]) => {
                const [cx, cy] = center(cell % W, Math.floor(cell / W));
                return <Pix key={cell} id={`spiegel:${n}:${mirror}`} maak={() => spiegel(n, mirror)} px={PX} style={{ position: 'absolute', left: cx - size / 2, top: cy - size / 2 }} />;
              })}
              {/* De laser links. */}
              <Pix id={`laserkast:${n}`} maak={() => laserkast(n + 2, Math.round(n * 0.76))} px={PX} style={{ position: 'absolute', left: -4, top: ly - Math.round(n * 0.38) * PX }} />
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

/** Een pixel van het bord in punten, en het kader errond in pixels. */
const PX = 2;
const RAND = 4;

function Gem({ r, on }: { r: number; on: boolean }) {
  return <Pix id={`kristal:${r}:${on}`} maak={() => kristal(on, r)} px={PX} />;
}

function Receiver({ r, on }: { r: number; on: boolean }) {
  return <Pix id={`ontvanger:${r}:${on}`} maak={() => ontvanger(r, on)} px={PX} />;
}

const styles = StyleSheet.create({
  spot: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  overlay: { position: 'absolute' },
  overlayRow: { flexDirection: 'row' },
  legend: { alignItems: 'center', gap: 8, paddingBottom: 6 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendSecond: { marginLeft: 14 },
  legendText: { fontFamily: FONTS.semibold, fontSize: 16, color: '#E3E9F8' },
  hint: { fontFamily: FONTS.semibold, fontSize: 15, color: '#AFBEE2' },
});
