import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { bouwlamp, gloed, kamer, type LampStand } from '../../../spel/blok/machines';
import { FONTS, PLAY, WORLDS } from '../../../theme/tokens';
import { Pix, PixDoek } from '../blok/Pix';
import { Hud, HudInfo, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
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
  const stand: LampStand = on ? 'aan' : phase === 'early' ? 'stuk' : 'uit';
  const round = Math.min(times.length + 1, ROUNDS);
  return (
    <Stage
      world={world}
      backdrop={STANDEN.map((s) => (
        <PixDoek key={s} id={`relais-kamer:${s}`} maak={(w, h) => kamer(s, w, h)} px={4} style={{ opacity: s === stand ? 1 : 0 }} />
      ))}
      hud={
        <Hud>
          <HudScore value={round} unit={t(`van ${ROUNDS}`, `of ${ROUNDS}`)} label={t(`Ronde ${round} van ${ROUNDS}`, `Round ${round} of ${ROUNDS}`)} grow />
          <HudInfo>{t('Tik zodra het lampje brandt', 'Tap when the light comes on')}</HudInfo>
        </Hud>
      }
    >
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPressIn={tap} style={styles.area}>
        <Measure>{(w, h) => <Bulb w={w} h={h} stand={stand} />}</Measure>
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
              <View key={index} style={[styles.slot, { borderColor: on ? '#0E1A36' : '#4A5674', backgroundColor: on ? '#FFE48A' : '#141D31' }, time !== undefined && { backgroundColor: early ? PLAY.bad : on ? '#0E1A36' : '#FFD23F', borderColor: 'transparent' }]}>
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

/** Alle beelden staan altijd klaar, enkel de zichtbaarheid wisselt: zo gaat het licht meteen aan. */
const STANDEN: LampStand[] = ['uit', 'aan', 'stuk'];
const [LAMP_W, LAMP_H, GLOED] = [67, 91, 58];

/** De bouwlamp aan haar snoer: uit in een donkere kamer, of aan. */
function Bulb({ w, h, stand }: { w: number; h: number; stand: LampStand }) {
  const px = Math.max(1, Math.min(4, Math.floor(Math.min((w * 0.7) / LAMP_W, (h * 0.8) / LAMP_H) * 2) / 2));
  const [left, top] = [Math.round((w - LAMP_W * px) / 2), Math.round(h - LAMP_H * px - 6)];
  const on = stand === 'aan';
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[styles.lamp, { left: left + (LAMP_W / 2 - GLOED - 0.5) * px, top: top + (54 - GLOED) * px, opacity: on ? 1 : 0 }]}>
        <Pix id="relais-gloed" maak={() => gloed(GLOED)} px={px} />
      </View>
      <View style={[styles.cord, { left: left + 32 * px, width: px * 3, height: top + px, top: 0 }, { backgroundColor: on ? '#8A5A00' : '#05080F' }]} />
      {STANDEN.map((s) => (
        <View key={s} style={[styles.lamp, { left, top, opacity: s === stand ? 1 : 0 }]}>
          <Pix id={`relais-lamp:${s}`} maak={() => bouwlamp(s)} px={px} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1, paddingHorizontal: 16 },
  lamp: { position: 'absolute' },
  cord: { position: 'absolute' },
  message: { height: 132, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: FONTS.bold, fontSize: 27, lineHeight: 34, textAlign: 'center' },
  now: { fontSize: 96, lineHeight: 112 },
  time: { fontSize: 54, lineHeight: 64, fontVariant: ['tabular-nums'] },
  times: { flexDirection: 'row', gap: 8, width: '100%', maxWidth: 480, alignSelf: 'center' },
  slot: { flex: 1, height: 58, borderRadius: 5, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  slotText: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 21, fontVariant: ['tabular-nums'] },
  slotEmpty: { opacity: 0.75 },
  slotUnit: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 14 },
});
