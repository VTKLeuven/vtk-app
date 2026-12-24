import * as Haptics from 'expo-haptics';
import { Zap } from 'lucide-react-native';
import { memo, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { BrickBackdrop } from '../wereld/scenes/Drawn';
import { Measure, Stage } from '../wereld/Stage';
import { C, R } from '../wereld/svg';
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
      backdrop={<BrickBackdrop brick="#664E41" dark="#533E33" />}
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
  return (
    <Svg width={w} height={h} viewBox="0 0 76 118" preserveAspectRatio="xMidYMid meet">
      {lit ? <C x={38} y={29} r={28} c="#FFD23F" o={0.45} /> : null}
      <C x={38} y={29} r={20} c="#8792A8" />
      <C x={38} y={29} r={16} c={lit ? '#FFC21F' : '#2B3448'} />
      <C x={33} y={23} r={5} c="#FFFFFF" o={lit ? 0.95 : 0.25} />
      <R x={20} y={57} w={36} h={54} c="#1D2742" r={8} />
      {lit ? (
        <>
          <R x={24} y={61} w={28} h={28} c="#2FA36B" r={6} />
          <R x={24} y={61} w={28} h={7} c="#6FD6A0" r={4} />
          <R x={36.5} y={71} w={3} h={11} c="#FFFFFF" r={1} />
        </>
      ) : (
        <>
          <R x={24} y={79} w={28} h={28} c="#D83A2E" r={6} />
          <R x={24} y={100} w={28} h={7} c="#8E1F16" r={4} />
          <Circle cx={38} cy={90} r={5} fill="none" stroke="#FFFFFF" strokeWidth={2.5} />
        </>
      )}
    </Svg>
  );
});

const styles = StyleSheet.create({
  cabinet: {
    borderRadius: 22,
    backgroundColor: '#C8CFD9',
    borderTopWidth: 8,
    borderTopColor: '#E9EDF3',
    borderBottomWidth: 12,
    borderBottomColor: '#96A0B0',
    padding: 16,
    paddingTop: 10,
    paddingBottom: 12,
    gap: 10,
    boxShadow: '0px 12px 24px rgba(20, 12, 8, 0.45)',
  },
  label: { height: 40, borderRadius: 10, backgroundColor: '#FFD23F', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  labelText: { fontFamily: FONTS.bold, fontSize: 17, color: '#0E1A36' },
  box: { borderRadius: 14, backgroundColor: '#7F8A9C', padding: 6, gap: 6 },
  row: { flexDirection: 'row', gap: 6 },
  cell: { borderRadius: 10, backgroundColor: '#F4F6FA', borderBottomWidth: 4, borderBottomColor: '#CDD4DF', overflow: 'hidden' },
  pressed: { backgroundColor: '#DDE3EC' },
});
