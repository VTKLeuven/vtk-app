import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, PIXEL } from '../../../theme/tokens';
import { StatusLine, useStopwatch } from './common';
import type { GameProps } from './types';

const SIZE = 3;
const EMPTY = 0;
const SOLVED = [1, 2, 3, 4, 5, 6, 7, 8, EMPTY];

function neighbours(index: number): number[] {
  const x = index % SIZE;
  const y = Math.floor(index / SIZE);
  const out: number[] = [];
  if (y > 0) out.push(index - SIZE);
  if (y < SIZE - 1) out.push(index + SIZE);
  if (x > 0) out.push(index - 1);
  if (x < SIZE - 1) out.push(index + 1);
  return out;
}

const isSolved = (tiles: number[]) => tiles.every((tile, index) => tile === SOLVED[index]);

/**
 * Magazijn: schuif de kisten tot ze van 1 tot 8 staan, met het lege vak
 * rechtsonder. Het zaadje schuift vanuit de oplossing een paar honderd keer
 * willekeurig, dus elke opstelling is op te lossen. Je tijd telt.
 */
export function Magazijn({ seed, onDone }: GameProps) {
  const start = useMemo(() => {
    const rng = makeRng(seed);
    let tiles = [...SOLVED];
    let blank = tiles.indexOf(EMPTY);
    let previous = -1;
    for (let step = 0; step < 200 || isSolved(tiles); step += 1) {
      const options = neighbours(blank).filter((cell) => cell !== previous);
      const cell = rng.pick(options);
      tiles = [...tiles];
      [tiles[blank], tiles[cell]] = [tiles[cell], tiles[blank]];
      previous = blank;
      blank = cell;
    }
    return tiles;
  }, [seed]);
  const [tiles, setTiles] = useState(start);
  const [moves, setMoves] = useState(0);
  const watch = useStopwatch();
  const done = useRef(false);

  const slide = (index: number) => {
    if (done.current) return;
    const blank = tiles.indexOf(EMPTY);
    if (!neighbours(blank).includes(index)) return;
    const next = [...tiles];
    [next[blank], next[index]] = [next[index], next[blank]];
    setTiles(next);
    setMoves((value) => value + 1);
    void Haptics.selectionAsync();
    if (isSolved(next)) {
      done.current = true;
      const time = watch.stop();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => onDone(time), 600);
    }
  };

  return (
    <View>
      <StatusLine elapsed={watch.elapsed} extra={t(`${moves} keer geschoven`, `${moves} moves`)} />
      <View style={styles.floor}>
        {Array.from({ length: SIZE }, (_, row) => (
          <View key={row} style={styles.row}>
            {tiles.slice(row * SIZE, row * SIZE + SIZE).map((tile, column) => {
              const index = row * SIZE + column;
              if (tile === EMPTY) return <View key="leeg" style={styles.empty} />;
              return (
                <Pressable
                  key={tile}
                  accessibilityRole="button"
                  accessibilityLabel={t(`Kist ${tile}`, `Crate ${tile}`)}
                  onPress={() => slide(index)}
                  style={({ pressed }) => [styles.crate, tile === SOLVED[index] && styles.crateHome, pressed && styles.pressed]}
                >
                  <View style={styles.plank} />
                  <Text style={styles.number}>{tile}</Text>
                  <View style={styles.plank} />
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
  floor: {
    aspectRatio: 1,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: PIXEL.ink,
    backgroundColor: PIXEL.stone,
    padding: 6,
    gap: 6,
  },
  row: { flex: 1, flexDirection: 'row', gap: 6 },
  empty: { flex: 1 },
  crate: {
    flex: 1,
    borderRadius: 6,
    borderWidth: 3,
    borderColor: PIXEL.ink,
    backgroundColor: PIXEL.wood,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  crateHome: { backgroundColor: PIXEL.orange },
  pressed: { opacity: 0.85 },
  plank: { alignSelf: 'stretch', height: 3, marginHorizontal: 6, backgroundColor: PIXEL.ink, opacity: 0.35 },
  number: { fontFamily: FONTS.bold, fontSize: 34, color: PIXEL.ink },
});
