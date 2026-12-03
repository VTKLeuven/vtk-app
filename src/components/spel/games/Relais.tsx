import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { PixelSprite } from '../../../pixel/PixelSprite';
import { BULB } from '../../../pixel/sprites';
import { makeRng } from '../../../spel/random';
import { FONTS, PIXEL, SPACING } from '../../../theme/tokens';
import type { GameProps } from './types';

const ROUNDS = 5;
const EARLY_PENALTY = 1000;

const BULB_OFF = { ...BULB, colors: { ...BULB.colors, y: PIXEL.steel, w: PIXEL.white2 } };

type Phase = 'wait' | 'go' | 'early' | 'shown';

/**
 * Relais: tik zodra het lampje aangaat. Vijf keer; je gemiddelde telt. Wie te
 * vroeg tikt, krijgt die ronde een seconde. Het wachten voor het lampje komt uit
 * het zaadje, dus een vriend wacht bij een uitdaging even lang.
 */
export function Relais({ seed, onDone }: GameProps) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const [phase, setPhase] = useState<Phase>('wait');
  const [times, setTimes] = useState<number[]>([]);
  const lit = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = useRef(false);

  useEffect(() => {
    if (phase !== 'wait') return;
    const delay = 1200 + rng.int(0, 2800);
    timer.current = setTimeout(() => {
      lit.current = Date.now();
      setPhase('go');
    }, delay);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [phase, times.length, rng]);

  const record = (value: number, next: Phase) => {
    const all = [...times, value];
    setTimes(all);
    setPhase(next);
    setTimeout(() => {
      if (all.length >= ROUNDS) {
        if (done.current) return;
        done.current = true;
        onDone(Math.round(all.reduce((sum, time) => sum + time, 0) / all.length));
      } else {
        setPhase('wait');
      }
    }, 900);
  };

  const tap = () => {
    if (phase === 'wait') {
      if (timer.current) clearTimeout(timer.current);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      record(EARLY_PENALTY, 'early');
    } else if (phase === 'go') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      record(Date.now() - lit.current, 'shown');
    }
  };

  const last = times[times.length - 1];
  const label =
    phase === 'wait'
      ? t('Wacht op het lampje...', 'Wait for the light...')
      : phase === 'go'
        ? t('NU!', 'NOW!')
        : phase === 'early'
          ? t('Te vroeg! Een seconde erbij.', 'Too early! One second added.')
          : `${last} ms`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={tap}
      style={[styles.area, phase === 'go' && styles.areaGo, phase === 'early' && styles.areaEarly]}
    >
      <Text style={styles.round}>{t(`Ronde ${Math.min(times.length + 1, ROUNDS)} van ${ROUNDS}`, `Round ${Math.min(times.length + 1, ROUNDS)} of ${ROUNDS}`)}</Text>
      <PixelSprite sprite={phase === 'go' ? BULB : BULB_OFF} size={140} />
      <Text style={styles.label}>{label}</Text>
      <View style={styles.times}>
        {times.map((time, index) => (
          <Text key={index} style={styles.time}>
            {`${time} ms`}
          </Text>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  area: {
    minHeight: 440,
    borderRadius: 24,
    backgroundColor: PIXEL.tiles.fog,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.lg,
    padding: SPACING.lg,
  },
  areaGo: { backgroundColor: PIXEL.tiles.yellow },
  areaEarly: { backgroundColor: PIXEL.tiles.rose },
  round: { fontFamily: FONTS.semibold, fontSize: 14, color: PIXEL.slate },
  label: { fontFamily: FONTS.bold, fontSize: 24, color: PIXEL.ink, textAlign: 'center' },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, justifyContent: 'center' },
  time: { fontFamily: FONTS.medium, fontSize: 13, color: PIXEL.slate },
});
