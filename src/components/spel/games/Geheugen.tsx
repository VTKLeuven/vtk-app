import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { COLORS, FONTS, PIXEL, SPACING } from '../../../theme/tokens';
import type { GameProps } from './types';

const LIVES = 3;

type Phase = 'show' | 'input' | 'won' | 'lost';

/**
 * Geheugenchip: een paar cellen lichten even op; tik ze daarna allemaal aan. Lukt
 * het, dan komt er één cel bij. Een fout kost een leven en geeft een nieuw patroon
 * van dezelfde grootte; drie fouten en het is gedaan. De score is hoeveel rondes je
 * haalde. Vanaf zeven cellen wordt de chip vijf op vijf.
 */
export function Geheugen({ seed, onDone }: GameProps) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const [count, setCount] = useState(3);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [attempt, setAttempt] = useState(0);
  const size = count >= 7 ? 5 : 4;
  // Een nieuw patroon voor elke poging; het zaadje maakt de reeks voor iedereen gelijk.
  const pattern = useMemo(
    () => new Set(rng.shuffle(Array.from({ length: size * size }, (_, index) => index)).slice(0, count)),
    // `attempt` vraagt bewust een nieuw patroon.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rng, size, count, attempt],
  );
  const [phase, setPhase] = useState<Phase>('show');
  const [found, setFound] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<number | null>(null);

  useEffect(() => {
    if (phase !== 'show') return;
    const timer = setTimeout(() => setPhase('input'), 900 + count * 150);
    return () => clearTimeout(timer);
  }, [phase, count, attempt]);

  const next = (won: boolean) => {
    setTimeout(() => {
      setFound(new Set());
      setWrong(null);
      if (won) setCount((value) => value + 1);
      setAttempt((value) => value + 1);
      setPhase('show');
    }, won ? 500 : 1100);
  };

  const tap = (cell: number) => {
    if (phase !== 'input' || found.has(cell)) return;
    if (pattern.has(cell)) {
      const all = new Set(found).add(cell);
      setFound(all);
      void Haptics.selectionAsync();
      if (all.size === pattern.size) {
        setScore((value) => value + 1);
        setPhase('won');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        next(true);
      }
      return;
    }
    setWrong(cell);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    const left = lives - 1;
    setLives(left);
    setPhase('lost');
    if (left <= 0) {
      setTimeout(() => onDone(score), 1200);
      return;
    }
    next(false);
  };

  const status =
    phase === 'show' ? t('Onthoud...', 'Remember...') : phase === 'input' ? t(`Tik de ${count} cellen aan`, `Tap the ${count} cells`) : phase === 'won' ? t('Juist!', 'Right!') : t('Mis', 'Missed');

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.score}>{t(`${score} rondes`, `${score} rounds`)}</Text>
        <Text style={styles.lives} accessibilityLabel={t(`${lives} levens`, `${lives} lives`)}>
          {Array.from({ length: LIVES }, (_, index) => (index < lives ? '●' : '○')).join(' ')}
        </Text>
      </View>
      <Text style={styles.status}>{status}</Text>
      <View style={styles.board}>
        {Array.from({ length: size }, (_, row) => (
          <View key={row} style={styles.row}>
            {Array.from({ length: size }, (_, column) => {
              const cell = row * size + column;
              const lit = phase === 'show' || phase === 'lost' ? pattern.has(cell) : false;
              return (
                <Pressable
                  key={cell}
                  accessibilityRole="button"
                  accessibilityLabel={t(`Cel ${cell + 1}`, `Cell ${cell + 1}`)}
                  onPressIn={() => tap(cell)}
                  style={[
                    styles.cell,
                    lit && styles.lit,
                    found.has(cell) && styles.found,
                    wrong === cell && styles.wrong,
                  ]}
                />
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.sm },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  score: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.strong },
  lives: { fontFamily: FONTS.bold, fontSize: 18, color: PIXEL.red, letterSpacing: 2 },
  status: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink, textAlign: 'center' },
  board: {
    aspectRatio: 1,
    borderRadius: 20,
    backgroundColor: PIXEL.leaf,
    borderWidth: 3,
    borderColor: PIXEL.ink,
    padding: 10,
    gap: 8,
  },
  row: { flex: 1, flexDirection: 'row', gap: 8 },
  cell: { flex: 1, borderRadius: 6, backgroundColor: PIXEL.navy, borderWidth: 2, borderColor: PIXEL.ink },
  lit: { backgroundColor: PIXEL.yellow },
  found: { backgroundColor: PIXEL.green },
  wrong: { backgroundColor: PIXEL.red },
});
