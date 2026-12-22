import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import type { RoundMaker } from '../../../spel/rounds';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING } from '../../../theme/tokens';
import { RoundVisual } from '../Visuals';
import type { GameProps } from './types';

const DURATION_MS = 60_000;
/** Drie seconden en niet twee (intake #53): anders haalde blind tikken meer dan echt proberen. */
const PENALTY_MS = 3_000;
/** Hoogstens één antwoord per halve seconde: zo snel leest niemand een opgave, en blijven tikken op één hoek loont niet. */
const ANSWER_GAP_MS = 500;

/**
 * Een snel spelletje: een minuut, telkens een opgave met vier (of twee) knoppen,
 * met tekst of met een tekening (`optionVisuals`).
 * Juist telt één; fout kost drie seconden, en er telt hoogstens één antwoord per halve
 * seconde. De opgaven komen uit `make` met het zaadje, dus wie hetzelfde zaadje speelt, krijgt dezelfde reeks.
 */
export function QuickFire({ seed, onDone, make }: GameProps & { make: RoundMaker }) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const [level, setLevel] = useState(0);
  const [round, setRound] = useState(() => make(rng, 0));
  const [score, setScore] = useState(0);
  const [flash, setFlash] = useState<'good' | 'bad' | null>(null);
  const [left, setLeft] = useState(DURATION_MS);
  const deadline = useRef(0);
  const scoreRef = useRef(0);
  const finished = useRef(false);
  const locked = useRef(false);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    deadline.current = Date.now() + DURATION_MS;
    const timer = setInterval(() => {
      const remaining = deadline.current - Date.now();
      setLeft(Math.max(0, remaining));
      if (remaining <= 0 && !finished.current) {
        finished.current = true;
        clearInterval(timer);
        doneRef.current(scoreRef.current);
      }
    }, 100);
    return () => clearInterval(timer);
  }, []);

  const pick = (index: number) => {
    if (finished.current || locked.current) return;
    locked.current = true;
    setTimeout(() => {
      locked.current = false;
    }, ANSWER_GAP_MS);
    const good = index === round.answer;
    if (good) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      void Haptics.selectionAsync();
    } else {
      deadline.current -= PENALTY_MS;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
    setFlash(good ? 'good' : 'bad');
    setTimeout(() => setFlash(null), 180);
    const next = level + 1;
    setLevel(next);
    setRound(make(rng, next));
  };

  const seconds = Math.ceil(left / 1000);
  return (
    <View style={styles.root}>
      <View style={styles.status}>
        <Text style={styles.score} accessibilityLabel={t(`${score} juist`, `${score} correct`)}>
          {score}
        </Text>
        <View style={styles.timeTrack} accessibilityLabel={t(`Nog ${seconds} seconden`, `${seconds} seconds left`)}>
          <View style={[styles.timeFill, { width: `${(left / DURATION_MS) * 100}%` }, left < 10_000 && styles.timeLow]} />
        </View>
        <Text style={styles.seconds}>{seconds}s</Text>
      </View>
      <View style={[styles.visual, flash === 'good' && styles.flashGood, flash === 'bad' && styles.flashBad]}>
        <RoundVisual visual={round.visual} />
      </View>
      <Text style={styles.prompt}>{round.prompt}</Text>
      <View style={styles.options}>
        {round.options.map((option, index) => (
          <Pressable
            key={`${level}:${index}`}
            accessibilityRole="button"
            accessibilityLabel={option}
            onPress={() => pick(index)}
            style={({ pressed }) => [
              styles.option,
              round.options.length === 2 && styles.optionWide,
              round.optionVisuals && styles.optionVisual,
              pressed && styles.optionPressed,
            ]}
          >
            {round.optionVisuals ? (
              <RoundVisual visual={round.optionVisuals[index]} compact />
            ) : (
              <Text style={styles.optionText} adjustsFontSizeToFit numberOfLines={1}>
                {option}
              </Text>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.md },
  status: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  score: { fontFamily: FONTS.bold, fontSize: 28, color: COLORS.strong, minWidth: 44 },
  timeTrack: { flex: 1, height: 10, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash, overflow: 'hidden' },
  timeFill: { height: '100%', borderRadius: RADIUS.pill, backgroundColor: PIXEL.green },
  timeLow: { backgroundColor: PIXEL.red },
  seconds: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.muted, minWidth: 34, textAlign: 'right' },
  visual: { borderRadius: 22, borderWidth: 3, borderColor: 'transparent' },
  flashGood: { borderColor: PIXEL.green },
  flashBad: { borderColor: PIXEL.red },
  prompt: { fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.ink, textAlign: 'center' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  option: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 60,
    borderRadius: 18,
    backgroundColor: COLORS.raised,
    borderWidth: 1,
    borderColor: COLORS.line2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  optionWide: { minHeight: 90 },
  optionVisual: { minHeight: 104, backgroundColor: PIXEL.tiles.fog, borderColor: 'transparent' },
  optionPressed: { backgroundColor: COLORS.wash },
  optionText: { fontFamily: FONTS.semibold, fontSize: 18, color: COLORS.ink },
});
