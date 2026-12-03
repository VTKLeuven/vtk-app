import * as Haptics from 'expo-haptics';
import { Heart } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { PixelSprite, type Sprite } from '../../../pixel/PixelSprite';
import { CHIP, COG, NUT, SCREW } from '../../../pixel/sprites';
import { makeRng } from '../../../spel/random';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING } from '../../../theme/tokens';
import type { GameProps } from './types';

const PARTS: { key: string; sprite: Sprite; name: string }[] = [
  { key: 'moer', sprite: NUT, name: t('Moeren', 'Nuts') },
  { key: 'vijs', sprite: SCREW, name: t('Vijzen', 'Screws') },
  { key: 'chip', sprite: CHIP, name: t('Chips', 'Chips') },
  { key: 'tandwiel', sprite: COG, name: t('Tandwielen', 'Cogs') },
];

const LIVES = 3;
/** Hoogstens één tik per halve seconde, zodat lukraak tikken niet loont. De klok van het volgende onderdeel wacht zolang. */
const ANSWER_GAP_MS = 500;

/** Hoe lang je hebt voor het volgende onderdeel: eerst rustig, daarna steeds sneller. */
const timeFor = (sorted: number) => Math.max(650, 2200 - sorted * 45);

/**
 * Sorteerband: een onderdeel komt voorbij; tik op de bak waar het in hoort voor
 * de tijd op is. Fout of te laat kost een leven; na drie stopt de band. Welke
 * onderdelen in welke volgorde komen, kiest het zaadje.
 */
export function Sorteerband({ seed, onDone }: GameProps) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const bins = useMemo(() => rng.shuffle(PARTS), [rng]);
  const [part, setPart] = useState(() => rng.int(0, PARTS.length - 1));
  const [sorted, setSorted] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [left, setLeft] = useState(1);
  const [miss, setMiss] = useState(false);
  const startedAt = useRef(0);
  const done = useRef(false);
  const state = useRef({ sorted: 0, lives: LIVES });
  const lockedUntil = useRef(0);

  const next = (good: boolean, wait = 0) => {
    if (done.current) return;
    if (good) {
      state.current.sorted += 1;
      setSorted(state.current.sorted);
      void Haptics.selectionAsync();
    } else {
      state.current.lives -= 1;
      setLives(state.current.lives);
      setMiss(true);
      setTimeout(() => setMiss(false), 250);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (state.current.lives <= 0) {
        done.current = true;
        setTimeout(() => onDone(state.current.sorted), 500);
        return;
      }
    }
    setPart(rng.int(0, PARTS.length - 1));
    startedAt.current = Date.now() + wait;
  };

  const tap = (good: boolean) => {
    const now = Date.now();
    if (now < lockedUntil.current) return;
    lockedUntil.current = now + ANSWER_GAP_MS;
    next(good, ANSWER_GAP_MS);
  };

  // Een klok per onderdeel; loopt ze af, dan telt het als fout.
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });
  useEffect(() => {
    startedAt.current = Date.now();
    const timer = setInterval(() => {
      const fraction = 1 - (Date.now() - startedAt.current) / timeFor(state.current.sorted);
      setLeft(Math.min(1, Math.max(0, fraction)));
      if (fraction <= 0) nextRef.current(false);
    }, 50);
    return () => clearInterval(timer);
  }, []);

  const current = PARTS[part];
  return (
    <View style={styles.root}>
      <View style={styles.status}>
        <Text style={styles.score}>{sorted}</Text>
        <View style={styles.lives} accessibilityLabel={t(`Nog ${lives} levens`, `${lives} lives left`)}>
          {Array.from({ length: LIVES }, (_, index) => (
            <Heart key={index} size={20} color={PIXEL.red} fill={index < lives ? PIXEL.red : 'transparent'} />
          ))}
        </View>
      </View>
      <View style={[styles.belt, miss && styles.beltMiss]} accessible accessibilityLabel={current.name}>
        <PixelSprite sprite={current.sprite} size={110} />
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${left * 100}%` }]} />
        </View>
      </View>
      <View style={styles.bins}>
        {bins.map((bin) => (
          <Pressable
            key={bin.key}
            accessibilityRole="button"
            accessibilityLabel={bin.name}
            onPressIn={() => tap(bin.key === current.key)}
            style={({ pressed }) => [styles.bin, pressed && styles.binPressed]}
          >
            <PixelSprite sprite={bin.sprite} size={40} />
            <Text style={styles.binText}>{bin.name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.md },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  score: { fontFamily: FONTS.bold, fontSize: 28, color: COLORS.strong },
  lives: { flexDirection: 'row', gap: 4 },
  belt: {
    height: 230,
    borderRadius: 24,
    backgroundColor: PIXEL.tiles.peach,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.lg,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  beltMiss: { borderColor: PIXEL.red },
  track: { width: '70%', height: 8, borderRadius: RADIUS.pill, backgroundColor: 'rgba(29, 39, 66, 0.15)', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: PIXEL.ink, borderRadius: RADIUS.pill },
  bins: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  bin: {
    flexBasis: '48%',
    flexGrow: 1,
    height: 96,
    borderRadius: 18,
    backgroundColor: COLORS.raised,
    borderWidth: 1,
    borderColor: COLORS.line2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  binPressed: { backgroundColor: COLORS.wash },
  binText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
});
