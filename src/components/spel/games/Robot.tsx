import * as Haptics from 'expo-haptics';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from 'lucide-react-native';
import { useNavigation } from 'expo-router';
import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { t } from '../../../i18n';
import { useScreenSize } from '../../../layout';
import { makeRng, type Rng } from '../../../spel/random';
import { robotje, robotVloer, werkplaats } from '../../../spel/blok/puzzels';
import { WORLDS } from '../../../theme/tokens';
import { Pix, PixDoek } from '../blok/Pix';
import { Glide } from '../wereld/Glide';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { Key } from '../wereld/Key';
import { Measure, Stage } from '../wereld/Stage';
import { useStopwatch } from './common';
import type { GameProps } from './types';

const SIZE = 7;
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
  const small = useScreenSize().height < 720;
  const size = small ? 58 : 74;
  const arm = (place: 'up' | 'left' | 'right' | 'down') => {
    const { dir, Icon, label } = arrows.find((item) => item.place === place) as (typeof arrows)[number];
    return (
      <Key label={label} tone={ARROW} height={size} onPress={() => move(dir)} style={{ width: size * 1.12 }}>
        <Icon size={size * 0.46} color="#0E1A36" strokeWidth={3} />
      </Key>
    );
  };
  const place = (cell: number) => t(`rij ${Math.floor(cell / SIZE) + 1}, kolom ${(cell % SIZE) + 1}`, `row ${Math.floor(cell / SIZE) + 1}, column ${(cell % SIZE) + 1}`);

  return (
    <Stage
      world={WORLDS.robot}
      backdrop={<PixDoek id="werkplaats" maak={werkplaats} px={3} />}
      hud={
        <Hud>
          <HudClock elapsed={watch.elapsed} />
          <HudInfo>
            {t(`puzzel ${index + 1} van ${PUZZLES}\n${moves} zetten (kan in ${puzzle.best})`, `puzzle ${index + 1} of ${PUZZLES}\n${moves} moves (can be done in ${puzzle.best})`)}
          </HudInfo>
        </Hud>
      }
      panel={
        <View style={styles.controls}>
          <View style={styles.side} />
          <View style={styles.pad}>
            {arm('up')}
            <View style={[styles.padRow, { gap: size * 1.12 + 12 }]}>
              {arm('left')}
              {arm('right')}
            </View>
            {arm('down')}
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
              <RotateCcw size={24} color="#FFFFFF" strokeWidth={2.5} />
            </Pressable>
          </View>
        </View>
      }
    >
      <Measure>
        {(w, h) => {
          // Een vak is een heel aantal pixels van twee punten.
          const cell = Math.floor((Math.min(w - 20, h - 24, 560) - 16) / SIZE / PX) * PX;
          const side = cell * SIZE;
          return (
            <View
              style={styles.board}
              onTouchStart={onStart}
              onTouchEnd={onEnd}
              accessible
              accessibilityLabel={t(`Robot op ${place(position)}. Laadpaal op ${place(puzzle.dock)}.`, `Robot at ${place(position)}. Charger at ${place(puzzle.dock)}.`)}
            >
              <View style={{ width: side, height: side }} pointerEvents="none">
                <Floor puzzle={puzzle} cell={cell} />
                <Glide key={index} x={(position % SIZE) * cell} y={Math.floor(position / SIZE) * cell} w={cell} h={cell}>
                  <Bot size={cell} />
                </Glide>
              </View>
            </View>
          );
        }}
      </Measure>
    </Stage>
  );
}

const ARROW = { key: '#FFD23F', keyInk: '#0E1A36', keyEdge: '#C9981A' };

/** Een pixel van het bord, en het kader errond, in punten en pixels. */
const PX = 2;
const KADER = 5;

/** De vloer met de kisten en de laadpaal. */
const Floor = memo(function Floor({ puzzle, cell }: { puzzle: Puzzle; cell: number }) {
  const walls = [...puzzle.walls].sort((a, b) => a - b);
  return <Pix id={`robotvloer:${cell}:${walls.join('.')}:${puzzle.dock}`} maak={() => robotVloer(SIZE, cell / PX, KADER, walls, puzzle.dock)} px={PX} style={styles.floor} />;
});

const Bot = memo(function Bot({ size }: { size: number }) {
  const px = size >= 64 ? 2.5 : size >= 48 ? 2 : size >= 40 ? 1.5 : 1;
  return (
    <View style={{ width: size - PX, height: size - PX, alignItems: 'center', justifyContent: 'flex-end' }}>
      <Pix id="robotje" maak={robotje} px={px} style={{ marginTop: -8, marginBottom: 1 }} />
    </View>
  );
});

const styles = StyleSheet.create({
  board: { padding: KADER * PX, paddingBottom: KADER * PX + 8 },
  floor: { position: 'absolute', left: -KADER * PX, top: -KADER * PX },
  controls: { flexDirection: 'row', alignItems: 'flex-end' },
  side: { flex: 1, alignItems: 'center' },
  pad: { alignItems: 'center', gap: 0 },
  padRow: { flexDirection: 'row', marginVertical: -8 },
  reset: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#264A63', alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
});
