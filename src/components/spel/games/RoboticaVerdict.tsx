import { ArrowRight, Check, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { FONTS, PIXEL, RADIUS } from '../../../theme/tokens';
import { SCENE_H, SCENE_W, STRIP_H } from './RoboticaParts';

/** Opgelost of niet, met vonken als het lukte. Onderaan het beeld, boven de scoop. */
export function Verdict({
  good,
  points,
  last,
  onNext,
  width,
  title,
  inline = false,
  stripH = STRIP_H,
}: {
  good: boolean;
  points: number | null;
  last: boolean;
  onNext: () => void;
  width: number;
  /** Een eigen titel; anders "Opgelost!" of "Niet opgelost". */
  title?: string;
  /**
   * Onder het beeld in plaats van erover, waar de knoppen stonden: in de doe-rondes
   * loopt er na afloop nog iets af dat je moet kunnen zien.
   */
  inline?: boolean;
  /** Hoe hoog de meetstrook eronder is: het oordeel staat er net boven. */
  stripH?: number;
}) {
  const [pop] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 6, tension: 120 }).start();
    if (good) Animated.timing(burst, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [good, pop, burst]);
  const center = inline ? { x: width / 2, y: 25 } : { x: width / 2, y: ((width * SCENE_H) / SCENE_W) * 0.45 };
  return (
    <View style={inline ? styles.inline : StyleSheet.absoluteFill} pointerEvents="box-none">
      {good
        ? SPARKS.map((spark, index) => (
            <Animated.View
              key={index}
              pointerEvents="none"
              style={[
                styles.spark,
                {
                  left: center.x - 4,
                  top: center.y - 4,
                  backgroundColor: spark.color,
                  opacity: burst.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }),
                  transform: [
                    { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(spark.angle) * spark.distance] }) },
                    { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(spark.angle) * spark.distance * 0.7] }) },
                    { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${spark.spin}deg`] }) },
                  ],
                },
              ]}
            />
          ))
        : null}
      <Animated.View
        style={[
          styles.verdict,
          inline ? styles.verdictInline : [styles.verdictOver, { bottom: stripH + 10 }],
          good ? styles.verdictGood : styles.verdictBad,
          { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] },
        ]}
        accessibilityLiveRegion="polite"
      >
        <View style={styles.verdictIcon}>{good ? <Check size={18} color={PIXEL.green} strokeWidth={3.5} /> : <X size={18} color={PIXEL.red} strokeWidth={3.5} />}</View>
        <View style={styles.verdictText}>
          <Text style={styles.verdictTitle}>{title ?? (good ? t('Opgelost!', 'Fixed!') : t('Niet opgelost', 'Not fixed'))}</Text>
          {points ? <Text style={styles.verdictPoints}>{`+${points}`}</Text> : null}
        </View>
        <Pressable accessibilityRole="button" onPress={onNext} hitSlop={6} style={({ pressed }) => [styles.nextButton, pressed && styles.nextPressed]}>
          <Text style={styles.nextText}>{last ? t('Klaar', 'Done') : t('Volgende', 'Next')}</Text>
          <ArrowRight size={16} color={PIXEL.ink} strokeWidth={2.5} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const SPARK_COLORS = [PIXEL.yellow, PIXEL.green, PIXEL.white, PIXEL.orange, PIXEL.water];
const SPARKS = Array.from({ length: 18 }, (_, index) => ({
  angle: (index / 18) * Math.PI * 2 + (index % 2) * 0.17,
  distance: 70 + (index % 3) * 26,
  spin: (index % 2 ? 1 : -1) * (90 + index * 20),
  color: SPARK_COLORS[index % SPARK_COLORS.length],
}));

const styles = StyleSheet.create({
  inline: { minHeight: 50 },
  verdict: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 8,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: 22,
    boxShadow: '0px 6px 16px rgba(8, 14, 32, 0.35)',
  },
  verdictOver: { position: 'absolute', left: 10, right: 10 },
  verdictInline: {},
  verdictGood: { backgroundColor: '#1C8A57' },
  verdictBad: { backgroundColor: '#C22B22' },
  verdictIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: PIXEL.white, alignItems: 'center', justifyContent: 'center' },
  verdictText: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  verdictTitle: { fontFamily: FONTS.bold, fontSize: 17, color: PIXEL.white },
  verdictPoints: { fontFamily: FONTS.bold, fontSize: 15, color: PIXEL.yellow },
  nextButton: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: PIXEL.yellow, borderRadius: RADIUS.pill, paddingHorizontal: 16, paddingVertical: 10 },
  nextPressed: { opacity: 0.8 },
  nextText: { fontFamily: FONTS.bold, fontSize: 15, color: PIXEL.ink },
  spark: { position: 'absolute', width: 8, height: 8, borderRadius: 1 },
});
