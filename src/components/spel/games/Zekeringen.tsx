import * as Haptics from 'expo-haptics';
import { Zap } from 'lucide-react-native';
import { memo, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { bakstenen, kastPlaat, zekering } from '../../../spel/blok/machines';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Pix, PixDoek } from '../blok/Pix';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import { useStopwatch } from './common';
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
    <Stage
      world={WORLDS.zekeringen}
      backdrop={<PixDoek id="zekering-muur" maak={bakstenen} px={3} />}
      hud={
        <Hud>
          <HudClock elapsed={watch.elapsed} />
          <HudInfo>{t(`${on} van ${SIZE * SIZE} aan, ${moves} zetten`, `${on} of ${SIZE * SIZE} on, ${moves} moves`)}</HudInfo>
        </Hud>
      }
    >
      <Measure>
        {(w, h) => {
          const width = Math.min(w - 24, 440);
          const cellW = (width - 32 - 12 - 18) / SIZE;
          const cellH = Math.min(cellW * 1.6, (h - 28 - 82 - 12 - 18) / SIZE);
          return (
            <View style={[styles.cabinet, { width }]}>
              <PixDoek id="zekering-kast" maak={kastPlaat} px={3} />
              <View style={styles.label}>
                <Zap size={20} color="#0E1A36" fill="#0E1A36" />
                <Text style={styles.labelText}>{t('Zet alle lampen aan', 'Turn all the lights on')}</Text>
              </View>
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
                          style={({ pressed }) => [styles.cell, { width: cellW, height: cellH }, pressed && styles.pressed]}
                        >
                          <Fuse lit={lit} w={cellW} h={cellH} />
                        </Pressable>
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

/** Een lampje boven een schakelaar. Aan: geel licht en de hendel groen, omhoog. */
const Fuse = memo(function Fuse({ lit, w, h }: { lit: boolean; w: number; h: number }) {
  const [W, H] = [Math.round(w / 2), Math.round(h / 2)];
  return (
    <View pointerEvents="none">
      <Pix id={`zekering:${lit ? 1 : 0}:${W}x${H}`} maak={() => zekering(lit, W, H)} px={2} style={{ width: w, height: h }} />
    </View>
  );
});

const styles = StyleSheet.create({
  cabinet: {
    borderRadius: 4,
    backgroundColor: '#C8CFD9',
    borderTopWidth: 8,
    borderTopColor: '#E9EDF3',
    borderBottomWidth: 12,
    borderBottomColor: '#96A0B0',
    padding: 16,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
    boxShadow: '0px 8px 0px rgba(28, 17, 11, 0.6)',
  },
  label: { height: 40, borderRadius: 4, marginHorizontal: 6, backgroundColor: '#FFD23F', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  labelText: { fontFamily: FONTS.bold, fontSize: 17, color: '#0E1A36' },
  box: { borderRadius: 4, backgroundColor: '#5C6A85', padding: 6, gap: 6, boxShadow: 'inset 0px 3px 0px #46536D' },
  row: { flexDirection: 'row', gap: 6 },
  cell: { borderRadius: 3, backgroundColor: '#F4F6FA', overflow: 'hidden' },
  pressed: { opacity: 0.82 },
});
