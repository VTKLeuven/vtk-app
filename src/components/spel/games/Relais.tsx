import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, PLAY, WORLDS } from '../../../theme/tokens';
import { Hud, HudInfo, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import { C, R } from '../wereld/svg';
import type { GameProps } from './types';

const ROUNDS = 5;
const EARLY_PENALTY = 1000;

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

  const on = phase === 'go';
  const world = on ? { ...WORLDS.relais, bg: '#FFC91F', floor: '#FFC91F', bar: 'dark' as const } : phase === 'early' ? { ...WORLDS.relais, bg: '#4A1420', floor: '#4A1420' } : WORLDS.relais;
  const ink = on ? '#0E1A36' : '#FFFFFF';
  const round = Math.min(times.length + 1, ROUNDS);
  return (
    <Stage
      world={world}
      hud={
        <Hud>
          <HudScore value={round} unit={t(`van ${ROUNDS}`, `of ${ROUNDS}`)} label={t(`Ronde ${round} van ${ROUNDS}`, `Round ${round} of ${ROUNDS}`)} grow />
          <HudInfo>{t('Tik zodra het lampje brandt', 'Tap when the light comes on')}</HudInfo>
        </Hud>
      }
    >
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPressIn={tap} style={styles.area}>
        <Measure>{(w, h) => <Bulb w={w} h={h} on={on} broken={phase === 'early'} />}</Measure>
        <View style={styles.message}>
          <Text style={[styles.label, on && styles.now, phase === 'shown' && styles.time, { color: ink }]} adjustsFontSizeToFit numberOfLines={on ? 1 : 2}>
            {label}
          </Text>
        </View>
        <View style={styles.times}>
          {Array.from({ length: ROUNDS }, (_, index) => {
            const time = times[index];
            const early = time === EARLY_PENALTY;
            return (
              <View key={index} style={[styles.slot, { borderColor: on ? '#0E1A36' : '#4A5674' }, time !== undefined && { backgroundColor: early ? PLAY.bad : on ? '#0E1A36' : '#FFD23F', borderColor: 'transparent' }]}>
                <Text style={[styles.slotText, { color: time === undefined ? ink : on && !early ? '#FFD23F' : '#0E1A36' }, time === undefined && styles.slotEmpty]}>
                  {time ?? index + 1}
                </Text>
                {time !== undefined ? <Text style={[styles.slotUnit, { color: on && !early ? '#FFD23F' : '#0E1A36' }]}>ms</Text> : null}
              </View>
            );
          })}
        </View>
      </Pressable>
    </Stage>
  );
}

/** De bouwlamp aan haar snoer: uit in een donkere kamer, of aan. */
function Bulb({ w, h, on, broken }: { w: number; h: number; on: boolean; broken: boolean }) {
  const cage = on ? '#B47B10' : '#26304A';
  const metal = on ? '#7A5208' : '#2F3950';
  return (
    <Svg width={w} height={h} viewBox="95 60 200 380" preserveAspectRatio="xMidYMax meet">
      <R x={191} y={-600} w={8} h={780} c={on ? '#8A5A00' : '#05080F'} />
      {on ? (
        <>
          <C x={195} y={344} r={230} c="#FFFFFF" o={0.2} />
          <C x={195} y={344} r={160} c="#FFFFFF" o={0.32} />
        </>
      ) : null}
      <R x={171} y={168} w={48} h={34} c={metal} r={6} />
      <Path d="M120,250 q8,-54 75,-54 q67,0 75,54z" fill={on ? '#B47B10' : '#4A5674'} />
      <Path d="M120,250 q8,-54 75,-54 q-50,8 -56,54z" fill={on ? '#E0A62B' : '#6A779A'} />
      <R x={110} y={246} w={170} h={16} c={metal} r={8} />
      <Path d="M137,262 C120,310 112,346 130,384 A72,72 0 0 0 260,384 C278,346 270,310 253,262Z" fill={on ? '#FFF3C2' : broken ? '#5B3140' : '#3B4763'} />
      <Path
        d="M172,264 V320 L182,346 L195,320 L208,346 L218,320 V264"
        fill="none"
        stroke={on ? '#FF9E1B' : '#141B2D'}
        strokeWidth={on ? 8 : 4}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <Path d="M142,290 q-14,46 0,78" fill="none" stroke="#FFFFFF" strokeWidth={7} strokeLinecap="round" opacity={on ? 0.9 : 0.24} />
      <Path d="M150,262 q-18,90 6,146 M240,262 q18,90 -6,146 M118,336 h154" fill="none" stroke={cage} strokeWidth={5} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1, paddingHorizontal: 16 },
  message: { height: 132, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: FONTS.bold, fontSize: 27, lineHeight: 34, textAlign: 'center' },
  now: { fontSize: 96, lineHeight: 112 },
  time: { fontSize: 54, lineHeight: 64, fontVariant: ['tabular-nums'] },
  times: { flexDirection: 'row', gap: 8, width: '100%', maxWidth: 480, alignSelf: 'center' },
  slot: { flex: 1, height: 58, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  slotText: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 21, fontVariant: ['tabular-nums'] },
  slotEmpty: { opacity: 0.75 },
  slotUnit: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 14 },
});
