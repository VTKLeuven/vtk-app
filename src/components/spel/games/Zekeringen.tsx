import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { PIXEL } from '../../../theme/tokens';
import { StatusLine, useStopwatch } from './common';
import type { GameProps } from './types';

const SIZE = 4;

/** Een schakelaar zet zichzelf en zijn buren (boven, onder, links, rechts) om. */
function press(lights: boolean[], index: number): boolean[] {
  const x = index % SIZE;
  const y = Math.floor(index / SIZE);
  return lights.map((on, cell) => {
    const cx = cell % SIZE;
    const cy = Math.floor(cell / SIZE);
    const hit = (cx === x && cy === y) || (Math.abs(cx - x) + Math.abs(cy - y) === 1);
    return hit ? !on : on;
  });
}

/**
 * Zekeringkast: zet alle lampen aan. Een schakelaar zet zichzelf en zijn buren om.
 * Het zaadje vertrekt van alles aan en drukt willekeurig: zo is elke kast op te
 * lossen. Je tijd telt tot alles brandt.
 */
export function Zekeringen({ seed, onDone }: GameProps) {
  const start = useMemo(() => {
    const rng = makeRng(seed);
    for (;;) {
      let lights = new Array<boolean>(SIZE * SIZE).fill(true);
      const presses = rng.shuffle(Array.from({ length: SIZE * SIZE }, (_, index) => index)).slice(0, rng.int(5, 9));
      for (const index of presses) lights = press(lights, index);
      // Sommige combinaties heffen elkaar op; dan opnieuw.
      if (lights.filter(Boolean).length <= SIZE * SIZE - 4) return lights;
    }
  }, [seed]);
  const [lights, setLights] = useState(start);
  const [moves, setMoves] = useState(0);
  const watch = useStopwatch();
  const done = useRef(false);

  const flip = (index: number) => {
    if (done.current) return;
    const next = press(lights, index);
    setLights(next);
    setMoves((value) => value + 1);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (next.every(Boolean)) {
      done.current = true;
      const time = watch.stop();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => onDone(time), 600);
    }
  };

  const on = lights.filter(Boolean).length;
  return (
    <View>
      <StatusLine elapsed={watch.elapsed} extra={t(`${on} van ${SIZE * SIZE} aan, ${moves} zetten`, `${on} of ${SIZE * SIZE} on, ${moves} moves`)} />
      <View style={styles.box}>
        {Array.from({ length: SIZE }, (_, row) => (
          <View key={row} style={styles.row}>
            {lights.slice(row * SIZE, row * SIZE + SIZE).map((lit, column) => {
              const index = row * SIZE + column;
              return (
                <Pressable
                  key={index}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: lit }}
                  accessibilityLabel={t(`Schakelaar ${index + 1}`, `Switch ${index + 1}`)}
                  onPress={() => flip(index)}
                  style={styles.cell}
                >
                  <Fuse lit={lit} />
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Een lampje boven een hendel, in pixels. Aan: geel en de hendel omhoog. */
function Fuse({ lit }: { lit: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 12 12">
      <Rect x={0} y={0} width={12} height={12} fill={lit ? PIXEL.tiles.yellow : PIXEL.slate2} />
      <Rect x={4} y={1} width={4} height={1} fill={PIXEL.ink} />
      <Rect x={3} y={2} width={6} height={3} fill={PIXEL.ink} />
      <Rect x={4} y={2} width={4} height={3} fill={lit ? PIXEL.yellow : PIXEL.steel2} />
      {lit ? <Rect x={4} y={2} width={1} height={1} fill={PIXEL.white} /> : null}
      <Rect x={4} y={5} width={4} height={1} fill={PIXEL.ink} />
      <Rect x={3} y={7} width={6} height={4} fill={PIXEL.ink} />
      <Rect x={4} y={8} width={4} height={2} fill={PIXEL.steel} />
      <Rect x={5} y={lit ? 6 : 9} width={2} height={2} fill={lit ? PIXEL.green : PIXEL.red} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  box: {
    aspectRatio: 1,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: PIXEL.ink,
    backgroundColor: PIXEL.ink,
    gap: 3,
    padding: 3,
  },
  row: { flex: 1, flexDirection: 'row', gap: 3 },
  cell: { flex: 1, borderRadius: 6, overflow: 'hidden' },
});
