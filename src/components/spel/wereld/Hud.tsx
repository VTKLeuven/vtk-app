import { ChevronLeft, Heart } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { IS_EN, t } from '../../../i18n';
import { FONTS, PLAY } from '../../../theme/tokens';
import { useStop } from './play';

/**
 * De speelbalk: in elk spel dezelfde navy capsule bovenaan, zoals de tabbalk maar dan boven.
 * Links de gele knop om te stoppen, daarnaast de tijd, de score, je levens of je zetten.
 */
export function Hud({ children }: { children: ReactNode }) {
  const stop = useStop();
  return (
    <View style={styles.bar}>
      {stop ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Stoppen', 'Stop')}
          hitSlop={6}
          onPress={stop}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}
        >
          <ChevronLeft size={24} color={PLAY.onAccent} strokeWidth={3} />
        </Pressable>
      ) : (
        <View style={styles.noBack} />
      )}
      {children}
    </View>
  );
}

/**
 * Hoeveel tijd er nog is van een minuut (of van een vraag). Onder de tien seconden rood.
 * `penalty` toont even hoeveel seconden een fout antwoord kostte.
 */
export function HudTimeBar({ fraction, seconds, low, penalty = null }: { fraction: number; seconds: number; low: boolean; penalty?: number | null }) {
  return (
    <View style={styles.time} accessible accessibilityLabel={t(`Nog ${seconds} seconden`, `${seconds} seconds left`)}>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(0, Math.min(1, fraction)) * 100}%` }, (low || penalty !== null) && styles.fillLow]} />
      </View>
      <Text style={[styles.seconds, (low || penalty !== null) && styles.secondsLow]}>{penalty !== null ? `−${penalty} s` : `${seconds} s`}</Text>
    </View>
  );
}

/** Een getal met zijn eenheid: "7 juist", "12 hoog". */
export function HudScore({ value, unit, label, grow = false }: { value: number | string; unit?: string; label?: string; grow?: boolean }) {
  return (
    <View style={[styles.score, grow && styles.grow]} accessible accessibilityLabel={label ?? (unit ? `${value} ${unit}` : String(value))}>
      <Text style={styles.value}>{value}</Text>
      {unit ? (
        <Text style={styles.unit} numberOfLines={1}>
          {unit}
        </Text>
      ) : null}
    </View>
  );
}

/** Een klok die oploopt, voor een puzzel. */
export function HudClock({ elapsed }: { elapsed: number }) {
  const plain = (elapsed / 1000).toFixed(1);
  const text = `${IS_EN ? plain : plain.replace('.', ',')} s`;
  return (
    <Text style={[styles.value, styles.clock]} accessibilityLabel={t(`Tijd: ${text}`, `Time: ${text}`)} numberOfLines={1}>
      {text}
    </Text>
  );
}

export function HudInfo({ children }: { children: string }) {
  return (
    <Text style={styles.info} numberOfLines={2}>
      {children}
    </Text>
  );
}

export function HudHearts({ lives, of }: { lives: number; of: number }) {
  return (
    <View style={styles.hearts} accessible accessibilityLabel={t(`Nog ${lives} levens`, `${lives} lives left`)}>
      {Array.from({ length: of }, (_, index) => (
        <Heart key={index} size={21} color={index < lives ? PLAY.bad : PLAY.hudTrack} fill={index < lives ? PLAY.bad : PLAY.hudTrack} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 56,
    borderRadius: 28,
    paddingLeft: 6,
    paddingRight: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: PLAY.hud,
    borderWidth: 1,
    borderColor: PLAY.hudLine,
    boxShadow: '0px 8px 22px rgba(8, 14, 32, 0.28)',
  },
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: PLAY.accent, alignItems: 'center', justifyContent: 'center', paddingRight: 2 },
  noBack: { width: 6 },
  pressed: { opacity: 0.8 },
  time: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: PLAY.hudTrack, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: PLAY.accent },
  fillLow: { backgroundColor: PLAY.bad },
  seconds: { minWidth: 38, textAlign: 'right', fontFamily: FONTS.bold, fontSize: 15, color: PLAY.hudInk, fontVariant: ['tabular-nums'] },
  secondsLow: { color: '#FF9C94' },
  score: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  grow: { flex: 1 },
  clock: { flexGrow: 1, flexShrink: 0 },
  value: { fontFamily: FONTS.bold, fontSize: 25, color: PLAY.accent, fontVariant: ['tabular-nums'] },
  unit: { fontFamily: FONTS.semibold, fontSize: 13, color: PLAY.hudSoft },
  info: { flexShrink: 1, maxWidth: '62%', textAlign: 'right', fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 17, color: PLAY.hudSoft },
  hearts: { flexDirection: 'row', gap: 4 },
});
