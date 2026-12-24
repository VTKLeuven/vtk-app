import * as Haptics from 'expo-haptics';
import { memo, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng, type Rng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import { C, L, R } from '../wereld/svg';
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
                          <PipeTile mask={mask} water={won} />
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

const COPPER = { edge: '#7E3E1C', body: '#CF7842', light: '#F3B48A', flange: '#A4582D' };
const WATER = { edge: '#1D4E86', body: '#3E9BE6', light: '#BFE4FF', flange: '#2F6FB4' };

/** Een vak van 72 op 72 met een stuk koperen buis; een eindstuk krijgt een rode kraan. */
const PipeTile = memo(function PipeTile({ mask, water }: { mask: number; water: boolean }) {
  const c = water ? WATER : COPPER;
  const ends = [N, E, S, W].filter((bit) => mask & bit);
  const at: Record<number, string> = { [N]: '36,0', [E]: '72,36', [S]: '36,72', [W]: '0,36' };
  const straight = mask === (N | S) || mask === (E | W);
  const paths =
    ends.length === 2 && !straight ? [`M${at[ends[0]]} Q36,36 ${at[ends[1]]}`] : straight ? [`M${at[ends[0]]} L${at[ends[1]]}`] : ends.map((bit) => `M${at[bit]} L36,36`);
  return (
    <Svg width="100%" height="100%" viewBox="0 0 72 72">
      <R x={0} y={0} w={72} h={72} c="#F7FBFA" />
      <R x={0} y={66} w={72} h={6} c="#DDE8E5" />
      {paths.map((d) => (
        <Path key={`a${d}`} d={d} fill="none" stroke={c.edge} strokeWidth={30} />
      ))}
      {ends.length > 2 ? <C x={36} y={36} r={15} c={c.edge} /> : null}
      {paths.map((d) => (
        <Path key={`b${d}`} d={d} fill="none" stroke={c.body} strokeWidth={24} />
      ))}
      {ends.length > 2 ? <C x={36} y={36} r={12} c={c.body} /> : null}
      {paths.map((d) => (
        <G key={`c${d}`} transform="translate(-4 -4)">
          <Path d={d} fill="none" stroke={c.light} strokeWidth={6} strokeLinecap="round" />
        </G>
      ))}
      {/* De flens waar een buis het vak verlaat: zo zie je of twee stukken op elkaar passen. */}
      {mask & N ? <R x={17} y={0} w={38} h={8} c={c.flange} r={2} /> : null}
      {mask & S ? <R x={17} y={64} w={38} h={8} c={c.flange} r={2} /> : null}
      {mask & W ? <R x={0} y={17} w={8} h={38} c={c.flange} r={2} /> : null}
      {mask & E ? <R x={64} y={17} w={8} h={38} c={c.flange} r={2} /> : null}
      {ends.length === 1 ? (
        <>
          <C x={36} y={39} r={20} c="#7A1F18" />
          <C x={36} y={36} r={20} c="#D83A2E" />
          <C x={36} y={36} r={13} c="#F7FBFA" />
          <R x={18} y={32.5} w={36} h={7} c="#D83A2E" />
          <R x={32.5} y={18} w={7} h={36} c="#D83A2E" />
          <C x={36} y={36} r={6} c="#7A1F18" />
        </>
      ) : null}
    </Svg>
  );
});

/** De ketel onderaan, enkel sfeer. Klopt alles, dan slaan de meters uit. */
function Boiler({ w, h, hot }: { w: number; h: number; hot: boolean }) {
  const body = Math.min(w - 60, 420);
  const x = (w - body) / 2;
  const cy = h * 0.44;
  return (
    <Svg width={w} height={h} style={styles.boiler}>
      <R x={-400} y={h * 0.62} w={w + 800} h={h} c="#8FA8A3" />
      <R x={x} y={6} w={body} h={h} c="#2F6F8F" r={34} />
      <R x={x} y={6} w={body} h={22} c="#4B8FB2" r={11} />
      <R x={x + body * 0.17} y={6} w={8} h={h} c="#235870" />
      <R x={x + body * 0.81} y={6} w={8} h={h} c="#235870" />
      {[0.37, 0.63].map((part, index) => {
        const cx = x + body * part;
        const angle = (((hot ? 60 : index ? -30 : -60) - 90) * Math.PI) / 180;
        return (
          <G key={part}>
            <C x={cx} y={cy} r={32} c="#C9D2DC" />
            <C x={cx} y={cy} r={26} c="#FFFFFF" />
            <Path d={`M${cx - 17},${cy + 10} A20,20 0 1 1 ${cx + 17},${cy + 10}`} fill="none" stroke="#D7DEE6" strokeWidth={5} />
            <L x1={cx} y1={cy} x2={cx + 18 * Math.cos(angle)} y2={cy + 18 * Math.sin(angle)} c="#C8372D" w={4} />
            <C x={cx} y={cy} r={4.5} c="#1D2742" />
          </G>
        );
      })}
    </Svg>
  );
}

const styles = StyleSheet.create({
  scene: { justifyContent: 'flex-start' },
  board: { borderRadius: 20, backgroundColor: '#A9C0BB', gap: 4, padding: 8 },
  row: { flex: 1, flexDirection: 'row', gap: 4 },
  cell: { flex: 1, borderRadius: 9, overflow: 'hidden' },
  note: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 22, color: '#1F4340', textAlign: 'center', marginTop: 14 },
  boiler: { position: 'absolute', bottom: 0 },
});
