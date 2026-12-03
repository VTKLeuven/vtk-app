import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { IS_EN, t } from '../../../i18n';
import { PixelSprite } from '../../../pixel/PixelSprite';
import { STOPWATCH } from '../../../pixel/sprites';
import { makeRng } from '../../../spel/random';
import { COLORS, FONTS, PIXEL, SPACING } from '../../../theme/tokens';
import type { GameProps } from './types';

const ROUNDS = 3;
/** Zolang zie je de klok lopen; daarna tel je zelf. */
const VISIBLE_MS = 1000;

type Phase = 'ready' | 'running' | 'shown';

const secondsText = (ms: number) => {
  const text = (ms / 1000).toFixed(2);
  return `${IS_EN ? text : text.replace('.', ',')} s`;
};

/**
 * Stopwatch: stop de klok op de gevraagde tijd. Je ziet ze de eerste seconde
 * lopen, daarna niet meer. Drie keer; wat je er samen naast zit, is je score
 * (minder is beter). De tijden komen uit het zaadje.
 */
export function Stopwatch({ seed, onDone }: GameProps) {
  const targets = useMemo(() => {
    const rng = makeRng(seed);
    return Array.from({ length: ROUNDS }, () => rng.int(300, 900) * 10);
  }, [seed]);
  const [phase, setPhase] = useState<Phase>('ready');
  const [offs, setOffs] = useState<{ time: number; off: number }[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(0);
  const done = useRef(false);

  useEffect(() => {
    if (phase !== 'running') return;
    const timer = setInterval(() => {
      const now = Date.now() - started.current;
      setElapsed(now);
      if (now > VISIBLE_MS) clearInterval(timer);
    }, 30);
    return () => clearInterval(timer);
  }, [phase]);

  const round = offs.length;
  const target = targets[Math.min(round, ROUNDS - 1)];

  const press = () => {
    if (done.current) return;
    if (phase === 'ready') {
      started.current = Date.now();
      setElapsed(0);
      setPhase('running');
      void Haptics.selectionAsync();
      return;
    }
    if (phase === 'running') {
      const time = Date.now() - started.current;
      const all = [...offs, { time, off: Math.abs(time - target) }];
      setOffs(all);
      setPhase('shown');
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (all.length >= ROUNDS) {
        done.current = true;
        setTimeout(() => onDone(all.reduce((sum, entry) => sum + entry.off, 0)), 1600);
      }
      return;
    }
    setPhase('ready');
  };

  const last = offs[offs.length - 1];
  const clock = phase === 'running' ? (elapsed <= VISIBLE_MS ? secondsText(elapsed) : '?,?? s') : phase === 'shown' && last ? secondsText(last.time) : secondsText(0);
  const button = phase === 'ready' ? t('Start', 'Start') : phase === 'running' ? t('Stop', 'Stop') : round >= ROUNDS ? t('Klaar', 'Done') : t('Volgende', 'Next');
  const total = offs.reduce((sum, entry) => sum + entry.off, 0);

  return (
    <View style={styles.root}>
      <View style={styles.face}>
        <Text style={styles.round}>{t(`Ronde ${Math.min(round + (phase === 'shown' ? 0 : 1), ROUNDS)} van ${ROUNDS}`, `Round ${Math.min(round + (phase === 'shown' ? 0 : 1), ROUNDS)} of ${ROUNDS}`)}</Text>
        <PixelSprite sprite={STOPWATCH} size={88} />
        <Text style={styles.target}>{t(`Stop op ${secondsText(target)}`, `Stop at ${secondsText(target)}`)}</Text>
        <Text style={styles.clock} accessibilityLiveRegion="polite">
          {clock}
        </Text>
        {phase === 'shown' && last ? (
          <Text style={[styles.off, last.off < 100 && styles.offGood]}>
            {t(`${last.off} ms ernaast`, `${last.off} ms off`)}
          </Text>
        ) : (
          <Text style={styles.off}> </Text>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={button}
        disabled={phase === 'shown' && round >= ROUNDS}
        onPressIn={press}
        style={({ pressed }) => [styles.button, phase === 'running' && styles.buttonStop, pressed && styles.pressed]}
      >
        <Text style={styles.buttonText}>{button}</Text>
      </Pressable>
      {offs.length > 0 ? <Text style={styles.total}>{t(`Samen ${total} ms ernaast`, `${total} ms off in total`)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.md },
  face: {
    borderRadius: 24,
    backgroundColor: PIXEL.tiles.mint,
    alignItems: 'center',
    paddingVertical: SPACING.lg,
    gap: SPACING.sm,
  },
  round: { fontFamily: FONTS.semibold, fontSize: 14, color: PIXEL.slate },
  target: { fontFamily: FONTS.semibold, fontSize: 18, color: PIXEL.ink },
  clock: { fontFamily: FONTS.bold, fontSize: 48, color: PIXEL.ink, fontVariant: ['tabular-nums'] },
  off: { fontFamily: FONTS.semibold, fontSize: 16, color: PIXEL.red },
  offGood: { color: PIXEL.green },
  button: { height: 72, borderRadius: 999, backgroundColor: COLORS.selected, alignItems: 'center', justifyContent: 'center' },
  buttonStop: { backgroundColor: PIXEL.red },
  pressed: { opacity: 0.85 },
  buttonText: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.onSelected },
  total: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.muted, textAlign: 'center' },
});
