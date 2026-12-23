import * as Haptics from 'expo-haptics';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw, Zap } from 'lucide-react-native';
import { useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { t } from '../../../i18n';
import { PixelSprite } from '../../../pixel/PixelSprite';
import { ROBOT } from '../../../pixel/sprites';
import { makeRng, type Rng } from '../../../spel/random';
import { COLORS, PIXEL, SPACING } from '../../../theme/tokens';
import { StatusLine, useStopwatch } from './common';
import type { GameProps } from './types';

const SIZE = 7;
/** Eén arm van het kruis met de pijlen, in punten. */
const ARM = 54;
const PUZZLES = 3;
/** Zoveel zetten heeft de kortste oplossing minstens, per puzzel. */
const MIN_MOVES = [3, 4, 5];
const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

type Puzzle = { walls: Set<number>; start: number; dock: number; best: number };

/** Rij tot er iets in de weg staat: een muur of de rand. */
function slide(walls: Set<number>, from: number, [dx, dy]: [number, number]): number {
  let x = from % SIZE;
  let y = Math.floor(from / SIZE);
  for (;;) {
    const [nx, ny] = [x + dx, y + dy];
    if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE || walls.has(ny * SIZE + nx)) return y * SIZE + x;
    [x, y] = [nx, ny];
  }
}

/** De kortste weg in zetten, of -1. */
function shortest(walls: Set<number>, start: number, dock: number): number {
  const seen = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length) {
    const cell = queue.shift() as number;
    if (cell === dock) return seen.get(cell) as number;
    for (const dir of DIRS) {
      const next = slide(walls, cell, dir);
      if (!seen.has(next)) {
        seen.set(next, (seen.get(cell) as number) + 1);
        queue.push(next);
      }
    }
  }
  return -1;
}

function makePuzzle(rng: Rng, min: number): Puzzle {
  for (;;) {
    const cells = rng.shuffle(Array.from({ length: SIZE * SIZE }, (_, index) => index));
    const walls = new Set(cells.slice(0, rng.int(7, 11)));
    const [start, dock] = cells.slice(12, 14);
    const best = shortest(walls, start, dock);
    if (best >= min && best <= min + 4) return { walls, start, dock, best };
  }
}

/**
 * Robot: hij rijdt in een rechte lijn tot hij ergens tegen botst, ook over zijn
 * laadpaal heen. Breng hem erheen, drie puzzels na elkaar, elk wat langer. Vegen
 * of op een pijl tikken. Je tijd telt over de drie samen.
 */
export function Robot({ seed, onDone }: GameProps) {
  const puzzles = useMemo(() => {
    const rng = makeRng(seed);
    return MIN_MOVES.map((min) => makePuzzle(rng, min));
  }, [seed]);
  const [index, setIndex] = useState(0);
  const [position, setPosition] = useState(puzzles[0].start);
  const [moves, setMoves] = useState(0);
  const watch = useStopwatch();
  const done = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const puzzle = puzzles[index];

  // Een veeg naar rechts over het bord was voor iOS ook de veeg terug, en die won: je
  // stond dan plots uit het spel. Zolang het spel er staat, kan terug enkel met de knop.
  const navigation = useNavigation();
  useLayoutEffect(() => {
    navigation.setOptions({ gestureEnabled: false });
    return () => navigation.setOptions({ gestureEnabled: true });
  }, [navigation]);

  const move = (dir: [number, number]) => {
    if (done.current) return;
    const next = slide(puzzle.walls, position, dir);
    if (next === position) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    setPosition(next);
    setMoves((value) => value + 1);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (next !== puzzle.dock) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (index + 1 >= PUZZLES) {
      done.current = true;
      const time = watch.stop();
      setTimeout(() => onDone(time), 600);
      return;
    }
    setTimeout(() => {
      setIndex(index + 1);
      setPosition(puzzles[index + 1].start);
      setMoves(0);
    }, 450);
  };

  const onStart = (event: GestureResponderEvent) => {
    touch.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY };
  };
  const onEnd = (event: GestureResponderEvent) => {
    const from = touch.current;
    touch.current = null;
    if (!from) return;
    const dx = event.nativeEvent.pageX - from.x;
    const dy = event.nativeEvent.pageY - from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? [1, 0] : [-1, 0]);
    else move(dy > 0 ? [0, 1] : [0, -1]);
  };

  // Als een kruis, zoals op een spelconsole: boven, links en rechts, onder.
  const arrows: { dir: [number, number]; Icon: typeof ArrowUp; label: string; place: 'up' | 'left' | 'right' | 'down' }[] = [
    { dir: [0, -1], Icon: ArrowUp, label: t('Naar boven', 'Up'), place: 'up' },
    { dir: [-1, 0], Icon: ArrowLeft, label: t('Naar links', 'Left'), place: 'left' },
    { dir: [1, 0], Icon: ArrowRight, label: t('Naar rechts', 'Right'), place: 'right' },
    { dir: [0, 1], Icon: ArrowDown, label: t('Naar beneden', 'Down'), place: 'down' },
  ];
  const arm = (place: 'up' | 'left' | 'right' | 'down') => {
    const entry = arrows.find((item) => item.place === place) as (typeof arrows)[number];
    const { dir, Icon, label } = entry;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => move(dir)} style={({ pressed }) => [styles.arm, styles[place], pressed && styles.armPressed]}>
        <Icon size={24} color={COLORS.onSelected} strokeWidth={2.5} />
      </Pressable>
    );
  };

  return (
    <View style={styles.root}>
      <StatusLine
        elapsed={watch.elapsed}
        extra={t(`puzzel ${index + 1} van ${PUZZLES}, ${moves} zetten (kan in ${puzzle.best})`, `puzzle ${index + 1} of ${PUZZLES}, ${moves} moves (can be done in ${puzzle.best})`)}
      />
      <View style={styles.board} onTouchStart={onStart} onTouchEnd={onEnd}>
        {Array.from({ length: SIZE }, (_, row) => (
          <View key={row} style={styles.row}>
            {Array.from({ length: SIZE }, (_, column) => {
              const cell = row * SIZE + column;
              const wall = puzzle.walls.has(cell);
              return (
                <View key={cell} style={[styles.cell, wall && styles.wall, cell === puzzle.dock && styles.dock]}>
                  {cell === position ? (
                    <PixelSprite sprite={ROBOT} size={34} />
                  ) : cell === puzzle.dock ? (
                    <Zap size={20} color={PIXEL.ink} fill={PIXEL.yellow} accessibilityLabel={t('Laadpaal', 'Charger')} />
                  ) : wall ? (
                    <View style={styles.crate} />
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.controls}>
        <View style={styles.side} />
        <View style={styles.pad}>
          <View style={styles.padRow}>
            <View style={styles.gap} />
            {arm('up')}
            <View style={styles.gap} />
          </View>
          <View style={styles.padRow}>
            {arm('left')}
            <View style={styles.hub}>
              <View style={styles.hubDot} />
            </View>
            {arm('right')}
          </View>
          <View style={styles.padRow}>
            <View style={styles.gap} />
            {arm('down')}
            <View style={styles.gap} />
          </View>
        </View>
        <View style={styles.side}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Opnieuw beginnen', 'Start over')}
            onPress={() => {
              if (done.current) return;
              setPosition(puzzle.start);
              setMoves(0);
            }}
            style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
          >
            <RotateCcw size={20} color={COLORS.strong} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.sm },
  board: {
    aspectRatio: 1,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: PIXEL.ink,
    backgroundColor: PIXEL.ink,
    padding: 3,
    gap: 3,
  },
  row: { flex: 1, flexDirection: 'row', gap: 3 },
  cell: { flex: 1, borderRadius: 5, backgroundColor: PIXEL.tiles.fog, alignItems: 'center', justifyContent: 'center' },
  wall: { backgroundColor: PIXEL.wood },
  crate: { width: '60%', height: '60%', borderWidth: 2, borderColor: PIXEL.ink, backgroundColor: PIXEL.brick, borderRadius: 2 },
  dock: { backgroundColor: PIXEL.tiles.yellow, borderWidth: 2, borderColor: PIXEL.gold },
  controls: { flexDirection: 'row', alignItems: 'center' },
  side: { flex: 1, alignItems: 'center' },
  pad: {},
  padRow: { flexDirection: 'row' },
  gap: { width: ARM, height: ARM },
  arm: { width: ARM, height: ARM, backgroundColor: COLORS.selected, alignItems: 'center', justifyContent: 'center' },
  armPressed: { opacity: 0.75 },
  up: { borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  down: { borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  left: { borderTopLeftRadius: 14, borderBottomLeftRadius: 14 },
  right: { borderTopRightRadius: 14, borderBottomRightRadius: 14 },
  hub: { width: ARM, height: ARM, backgroundColor: COLORS.selected, alignItems: 'center', justifyContent: 'center' },
  hubDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: COLORS.onSelected, opacity: 0.18 },
  reset: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.wash, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
});
