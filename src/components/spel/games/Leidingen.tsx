import * as Haptics from 'expo-haptics';
import { memo, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng, type Rng } from '../../../spel/random';
import { buisVak, ketel, stookMuur } from '../../../spel/blok/machines';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Pix, PixDoek } from '../blok/Pix';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import { useStopwatch } from './common';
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
    <Stage
      world={WORLDS.leidingen}
      bleed
      backdrop={<PixDoek id="leiding-muur" maak={stookMuur} px={4} />}
      hud={
        <Hud>
          <HudClock elapsed={watch.elapsed} />
          <HudInfo>{t(`${moves} keer gedraaid`, `${moves} turns`)}</HudInfo>
        </Hud>
      }
    >
      <Measure style={styles.scene}>
        {(w, h) => {
          const side = Math.min(w - 24, h - 86, 520);
          const rest = h - side - 86;
          const cell = (side - 32) / SIZE;
          return (
            <>
              <View style={[styles.board, { width: side, height: side, marginTop: 16 + Math.max(0, rest - 120) * 0.3 }]}>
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
                          <PipeTile mask={mask} water={won} side={cell} />
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
              <Text style={styles.note}>{t('Sluit alles aan, zonder open einde', 'Connect everything, with no open ends')}</Text>
              {rest > 110 ? <Boiler w={w} h={Math.min(150, rest - 10)} hot={won} /> : null}
            </>
          );
        }}
      </Measure>
    </Stage>
  );
}

/** Een vak van 28 op 28 blokjes met een stuk koperen buis; een eindstuk krijgt een rode kraan. */
const PipeTile = memo(function PipeTile({ mask, water, side }: { mask: number; water: boolean; side: number }) {
  return (
    <View pointerEvents="none">
      <Pix id={`leiding:${mask}:${water ? 1 : 0}`} maak={() => buisVak(mask, water)} px={side / 28} />
    </View>
  );
});

/** De ketel onderaan, enkel sfeer. Klopt alles, dan slaan de meters uit. */
function Boiler({ w, h, hot }: { w: number; h: number; hot: boolean }) {
  const [W, H] = [Math.ceil(w / 3), Math.ceil(h / 3)];
  return (
    <View pointerEvents="none" style={styles.boiler}>
      {[false, true].map((state) => (
        <View key={String(state)} style={[state && styles.hot, { opacity: state === hot ? 1 : 0 }]}>
          <Pix id={`leiding-ketel:${W}x${H}:${state ? 1 : 0}`} maak={() => ketel(W, H, state)} px={3} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { justifyContent: 'flex-start' },
  board: { borderRadius: 6, backgroundColor: '#5E7F79', gap: 4, padding: 8, boxShadow: 'inset 0px 3px 0px #7FA09A, inset 0px -3px 0px #44605B, 0px 5px 0px rgba(31, 67, 64, 0.35)' },
  row: { flex: 1, flexDirection: 'row', gap: 4 },
  cell: { flex: 1, borderRadius: 2, overflow: 'hidden' },
  note: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 22, color: '#1F4340', textAlign: 'center', marginTop: 14 },
  boiler: { position: 'absolute', bottom: 0, left: 0 },
  hot: { position: 'absolute', left: 0, top: 0 },
});
