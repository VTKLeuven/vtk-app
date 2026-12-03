import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng, type Rng } from '../../../spel/random';
import { FONTS, PIXEL } from '../../../theme/tokens';
import { StatusLine, useStopwatch } from './common';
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
  return (
    <View>
      <StatusLine elapsed={watch.elapsed} extra={t(`nog ${empty} leeg`, `${empty} empty`)} />
      <View style={styles.board}>
        {Array.from({ length: SIZE }, (_, row) => (
          <View key={row} style={styles.row}>
            {Array.from({ length: SIZE }, (_, column) => {
              const cell = row * SIZE + column;
              const value = grid[cell];
              const given = start[cell] !== null;
              return (
                <Pressable
                  key={cell}
                  accessibilityRole="button"
                  accessibilityLabel={t(
                    `Rij ${row + 1}, kolom ${column + 1}: ${value === null ? 'leeg' : value}${given ? ', gegeven' : ''}`,
                    `Row ${row + 1}, column ${column + 1}: ${value === null ? 'empty' : value}${given ? ', given' : ''}`,
                  )}
                  onPress={() => tap(cell)}
                  style={[
                    styles.cell,
                    value === 1 && styles.one,
                    value === 0 && styles.zero,
                    given && styles.given,
                    wrong.has(cell) && styles.wrong,
                  ]}
                >
                  {value === null ? null : <Text style={[styles.digit, given && styles.digitGiven]}>{value}</Text>}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    aspectRatio: 1,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: PIXEL.ink,
    backgroundColor: PIXEL.ink,
    padding: 4,
    gap: 4,
  },
  row: { flex: 1, flexDirection: 'row', gap: 4 },
  cell: { flex: 1, borderRadius: 8, backgroundColor: PIXEL.tiles.fog, alignItems: 'center', justifyContent: 'center' },
  zero: { backgroundColor: PIXEL.white },
  one: { backgroundColor: PIXEL.yellow },
  given: { opacity: 1 },
  wrong: { borderWidth: 3, borderColor: PIXEL.red },
  digit: { fontFamily: FONTS.semibold, fontSize: 24, color: PIXEL.slate },
  digitGiven: { fontFamily: FONTS.bold, color: PIXEL.ink },
});
