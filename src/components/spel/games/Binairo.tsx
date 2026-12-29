import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng, type Rng } from '../../../spel/random';
import { binaBlok, binaBord, bitjes } from '../../../spel/blok/puzzels';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Pix, PixDoek } from '../blok/Pix';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import { useStopwatch } from './common';
import type { GameProps } from './types';

const SIZE = 6;
const HALF = SIZE / 2;
type Grid = (0 | 1 | null)[];

const line = (grid: Grid, index: number, row: boolean) =>
  Array.from({ length: SIZE }, (_, step) => grid[row ? index * SIZE + step : step * SIZE + index]);

/** Klopt deze rij of kolom tot nu toe: niet meer dan de helft van elk, en nooit drie op rij. */
function lineOk(cells: (0 | 1 | null)[]): boolean {
  if (cells.filter((cell) => cell === 0).length > HALF || cells.filter((cell) => cell === 1).length > HALF) return false;
  for (let step = 2; step < SIZE; step += 1) {
    const [a, b, c] = [cells[step - 2], cells[step - 1], cells[step]];
    if (a !== null && a === b && b === c) return false;
  }
  return true;
}

/** Twee volle rijen (of kolommen) mogen niet gelijk zijn. */
function uniqueOk(grid: Grid, row: boolean): boolean {
  const full = Array.from({ length: SIZE }, (_, index) => line(grid, index, row))
    .filter((cells) => cells.every((cell) => cell !== null))
    .map((cells) => cells.join(''));
  return new Set(full).size === full.length;
}

/** Klopt het rooster rond een cel nog? */
function okAt(grid: Grid, cell: number): boolean {
  const row = Math.floor(cell / SIZE);
  const column = cell % SIZE;
  return lineOk(line(grid, row, true)) && lineOk(line(grid, column, false)) && uniqueOk(grid, true) && uniqueOk(grid, false);
}

/** Hoeveel oplossingen er zijn, tot `limit`. */
function countSolutions(grid: Grid, limit: number): number {
  const cell = grid.indexOf(null);
  if (cell < 0) return 1;
  let total = 0;
  for (const value of [0, 1] as const) {
    grid[cell] = value;
    if (okAt(grid, cell)) total += countSolutions(grid, limit - total);
    grid[cell] = null;
    if (total >= limit) break;
  }
  return total;
}

function fillRandom(grid: Grid, rng: Rng): boolean {
  const cell = grid.indexOf(null);
  if (cell < 0) return true;
  for (const value of rng.shuffle([0, 1] as const)) {
    grid[cell] = value;
    if (okAt(grid, cell) && fillRandom(grid, rng)) return true;
  }
  grid[cell] = null;
  return false;
}

/**
 * Zoveel cijfers blijven er staan. Met de helft minder is ze nog altijd uniek,
 * maar dan moet je gokken; zo lukt het met redeneren, op een telefoon, in een paar
 * minuten.
 */
const GIVENS = 12;

/** Een volle oplossing, en dan cijfers weg zolang er maar één oplossing blijft. */
function makePuzzle(seed: number): Grid {
  const rng = makeRng(seed);
  const solution: Grid = new Array(SIZE * SIZE).fill(null);
  fillRandom(solution, rng);
  const puzzle = [...solution];
  for (const cell of rng.shuffle(Array.from({ length: SIZE * SIZE }, (_, index) => index))) {
    if (puzzle.filter((entry) => entry !== null).length <= GIVENS) break;
    const keep = puzzle[cell];
    puzzle[cell] = null;
    if (countSolutions([...puzzle], 2) !== 1) puzzle[cell] = keep;
  }
  return puzzle;
}

/** Welke cellen nu een regel breken: drie op rij, of te veel van één soort. */
function conflicts(grid: Grid): Set<number> {
  const out = new Set<number>();
  for (let index = 0; index < SIZE; index += 1) {
    for (const row of [true, false]) {
      const cells = line(grid, index, row);
      const at = (step: number) => (row ? index * SIZE + step : step * SIZE + index);
      for (let step = 2; step < SIZE; step += 1) {
        const [a, b, c] = [cells[step - 2], cells[step - 1], cells[step]];
        if (a !== null && a === b && b === c) [step - 2, step - 1, step].forEach((s) => out.add(at(s)));
      }
      for (const value of [0, 1] as const) {
        if (cells.filter((cell) => cell === value).length > HALF) cells.forEach((cell, step) => cell === value && out.add(at(step)));
      }
    }
  }
  return out;
}

/**
 * Binaire puzzel: vul het rooster met nullen en enen. Per rij en kolom drie van
 * elk, nooit drie dezelfde naast elkaar, en geen twee rijen of kolommen gelijk.
 * Het zaadje maakt een puzzel met precies één oplossing. Tik om te wisselen:
 * leeg, 0, 1, leeg.
 */
export function Binairo({ seed, onDone }: GameProps) {
  const start = useMemo(() => makePuzzle(seed), [seed]);
  const [grid, setGrid] = useState<Grid>(start);
  const watch = useStopwatch();
  const done = useRef(false);
  const wrong = conflicts(grid);

  const tap = (cell: number) => {
    if (done.current || start[cell] !== null) return;
    const value = grid[cell];
    const next = [...grid];
    next[cell] = value === null ? 0 : value === 0 ? 1 : null;
    setGrid(next);
    void Haptics.selectionAsync();
    const full = next.every((entry) => entry !== null);
    if (full && conflicts(next).size === 0 && uniqueOk(next, true) && uniqueOk(next, false)) {
      done.current = true;
      const time = watch.stop();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => onDone(time), 600);
    }
  };

  const empty = grid.filter((cell) => cell === null).length;
  const rules = [
    t('Per rij en kolom drie van elk', 'Three of each per row and column'),
    t('Nooit drie dezelfde naast elkaar', 'Never three of the same in a row'),
    t('Geen twee rijen of kolommen gelijk', 'No two rows or columns the same'),
  ];
  return (
    <Stage
      world={WORLDS.binairo}
      backdrop={<PixDoek id="bitjes" maak={bitjes} px={4} />}
      hud={
        <Hud>
          <HudClock elapsed={watch.elapsed} />
          <HudInfo>{t(`nog ${empty} leeg`, `${empty} empty`)}</HudInfo>
        </Hud>
      }
    >
      <Measure>
        {(w, h) => {
          const cel = Math.floor((Math.min(w - 24, h - 130, 520) - RAND * 4 - (SIZE - 1) * GAT * 2) / SIZE / 2);
          const side = (RAND * 2 + SIZE * cel + (SIZE - 1) * GAT) * 2;
          const digit = side * 0.088;
          return (
            <>
              <View style={[styles.board, { width: side, height: side + 10 }]}>
                <Pix id={`binabord:${cel}`} maak={() => binaBord(SIZE, cel, GAT, RAND)} px={2} style={styles.under} />
                {Array.from({ length: SIZE }, (_, row) => (
                  <View key={row} style={styles.row}>
                    {Array.from({ length: SIZE }, (_, column) => {
                      const cell = row * SIZE + column;
                      const value = grid[cell];
                      const given = start[cell] !== null;
                      const color = value === 1 ? '#FFD23F' : '#F1F5FF';
                      return (
                        <Pressable
                          key={cell}
                          accessibilityRole="button"
                          accessibilityLabel={t(
                            `Rij ${row + 1}, kolom ${column + 1}: ${value === null ? 'leeg' : value}${given ? ', gegeven' : ''}`,
                            `Row ${row + 1}, column ${column + 1}: ${value === null ? 'empty' : value}${given ? ', given' : ''}`,
                          )}
                          onPress={() => tap(cell)}
                          style={[styles.cell, { width: cel * 2, height: cel * 2 }]}
                        >
                          {value === null ? null : <Pix id={`binablok:${cel}:${value}:${given}:${wrong.has(cell)}`} maak={() => binaBlok(cel, value, given, wrong.has(cell))} px={2} style={styles.under} />}
                          {value === null ? null : (
                            <Text style={[styles.digit, { fontSize: digit, lineHeight: digit * 1.25, color: given ? '#16224A' : color, marginBottom: given ? 5 : 0 }]}>{value}</Text>
                          )}
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
              <View style={styles.rules}>
                {rules.map((rule) => (
                  <View key={rule} style={styles.rule}>
                    <View style={styles.dot} />
                    <Text style={styles.ruleText}>{rule}</Text>
                  </View>
                ))}
              </View>
            </>
          );
        }}
      </Measure>
    </Stage>
  );
}

/** Het kader en de ruimte tussen twee vakken, in pixels van twee punten. */
const RAND = 7;
const GAT = 3;

const styles = StyleSheet.create({
  board: { padding: RAND * 2, gap: GAT * 2 },
  under: { position: 'absolute', left: 0, top: 0 },
  row: { flexDirection: 'row', gap: GAT * 2 },
  cell: { alignItems: 'center', justifyContent: 'center' },
  digit: { fontFamily: FONTS.bold },
  rules: { marginTop: 18, gap: 6 },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 8, height: 8, backgroundColor: '#1D2742' },
  ruleText: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22, color: '#1D2742' },
});
