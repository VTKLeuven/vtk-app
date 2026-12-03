import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Rect } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng, type Rng } from '../../../spel/random';
import { PIXEL } from '../../../theme/tokens';
import { StatusLine, useStopwatch } from './common';
import type { GameProps } from './types';

const SIZE = 5;
/** Boven, rechts, onder, links: één bit per kant. */
const N = 1;
const E = 2;
const S = 4;
const W = 8;
const DIRS = [
  { bit: N, opposite: S, dx: 0, dy: -1 },
  { bit: E, opposite: W, dx: 1, dy: 0 },
  { bit: S, opposite: N, dx: 0, dy: 1 },
  { bit: W, opposite: E, dx: -1, dy: 0 },
];

/** Een kwartslag met de klok mee. */
const rotate = (mask: number) => ((mask << 1) | (mask >> 3)) & 15;

/** Een boom over het hele rooster: elk vak hangt eraan, zonder lus. */
function makeTree(rng: Rng): number[] {
  const cells = new Array<number>(SIZE * SIZE).fill(0);
  const seen = new Set<number>([0]);
  const stack = [0];
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const x = cell % SIZE;
    const y = Math.floor(cell / SIZE);
    const open = rng.shuffle(DIRS).filter((dir) => {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      return nx >= 0 && ny >= 0 && nx < SIZE && ny < SIZE && !seen.has(ny * SIZE + nx);
    });
    if (!open.length) {
      stack.pop();
      continue;
    }
    const dir = open[0];
    const next = (y + dir.dy) * SIZE + x + dir.dx;
    cells[cell] |= dir.bit;
    cells[next] |= dir.opposite;
    seen.add(next);
    stack.push(next);
  }
  return cells;
}

/** Opgelost: geen open einde, niets naar buiten, en alles hangt aan elkaar. */
function solved(cells: number[]): boolean {
  for (let cell = 0; cell < cells.length; cell += 1) {
    const x = cell % SIZE;
    const y = Math.floor(cell / SIZE);
    for (const dir of DIRS) {
      if (!(cells[cell] & dir.bit)) continue;
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) return false;
      if (!(cells[ny * SIZE + nx] & dir.opposite)) return false;
    }
  }
  const seen = new Set([0]);
  const queue = [0];
  while (queue.length) {
    const cell = queue.shift()!;
    const x = cell % SIZE;
    const y = Math.floor(cell / SIZE);
    for (const dir of DIRS) {
      if (!(cells[cell] & dir.bit)) continue;
      const next = (y + dir.dy) * SIZE + x + dir.dx;
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen.size === cells.length;
}

/**
 * Leidingen: elk vak is een stuk buis; tik om het een kwartslag te draaien. Het
 * zaadje legt een boom over het hele rooster en draait elk stuk willekeurig; je
 * tijd telt tot alles aan elkaar hangt zonder open einde.
 */
export function Leidingen({ seed, onDone }: GameProps) {
  const start = useMemo(() => {
    const rng = makeRng(seed);
    const tree = makeTree(rng);
    let cells = tree.map((mask) => {
      let out = mask;
      for (let turn = rng.int(0, 3); turn > 0; turn -= 1) out = rotate(out);
      return out;
    });
    // Toevallig al opgelost: draai het eerste stuk dat er anders van wordt.
    if (solved(cells)) {
      const index = cells.findIndex((mask) => rotate(mask) !== mask);
      cells = cells.map((mask, cell) => (cell === index ? rotate(mask) : mask));
    }
    return cells;
  }, [seed]);
  const [cells, setCells] = useState(start);
  const [moves, setMoves] = useState(0);
  const watch = useStopwatch();
  const done = useRef(false);
  const [won, setWon] = useState(false);

  const turn = (index: number) => {
    if (done.current) return;
    const next = cells.map((mask, cell) => (cell === index ? rotate(mask) : mask));
    setCells(next);
    setMoves((value) => value + 1);
    void Haptics.selectionAsync();
    if (solved(next)) {
      done.current = true;
      setWon(true);
      const time = watch.stop();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => onDone(time), 600);
    }
  };

  return (
    <View>
      <StatusLine elapsed={watch.elapsed} extra={t(`${moves} keer gedraaid`, `${moves} turns`)} />
      <View style={styles.board}>
        {Array.from({ length: SIZE }, (_, row) => (
          <View key={row} style={styles.row}>
            {cells.slice(row * SIZE, row * SIZE + SIZE).map((mask, column) => {
              const index = row * SIZE + column;
              return (
                <Pressable
                  key={index}
                  accessibilityRole="button"
                  accessibilityLabel={t(`Buis ${index + 1} draaien`, `Rotate pipe ${index + 1}`)}
                  onPress={() => turn(index)}
                  style={styles.cell}
                >
                  <PipeTile mask={mask} water={won} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

function PipeTile({ mask, water }: { mask: number; water: boolean }) {
  const color = water ? PIXEL.water : PIXEL.steel;
  // Een vak van 10 op 10: de buis is 4 breed, in het midden.
  return (
    <Svg width="100%" height="100%" viewBox="0 0 10 10">
      <Rect x={0} y={0} width={10} height={10} fill={PIXEL.tiles.mint} />
      {mask & N ? <Rect x={3} y={0} width={4} height={6} fill={PIXEL.ink} /> : null}
      {mask & S ? <Rect x={3} y={4} width={4} height={6} fill={PIXEL.ink} /> : null}
      {mask & E ? <Rect x={4} y={3} width={6} height={4} fill={PIXEL.ink} /> : null}
      {mask & W ? <Rect x={0} y={3} width={6} height={4} fill={PIXEL.ink} /> : null}
      {mask & N ? <Rect x={4} y={0} width={2} height={5} fill={color} /> : null}
      {mask & S ? <Rect x={4} y={5} width={2} height={5} fill={color} /> : null}
      {mask & E ? <Rect x={5} y={4} width={5} height={2} fill={color} /> : null}
      {mask & W ? <Rect x={0} y={4} width={5} height={2} fill={color} /> : null}
      <Rect x={4} y={4} width={2} height={2} fill={color} />
      {/* Een eindstuk krijgt een kraantje, zodat je ziet waar het stopt. */}
      {[N, E, S, W].includes(mask) ? <Circle cx={5} cy={5} r={1.6} fill={PIXEL.red} stroke={PIXEL.ink} strokeWidth={0.5} /> : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  board: {
    aspectRatio: 1,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: PIXEL.ink,
    backgroundColor: PIXEL.ink,
    gap: 2,
    padding: 2,
  },
  row: { flex: 1, flexDirection: 'row', gap: 2 },
  cell: { flex: 1 },
});
