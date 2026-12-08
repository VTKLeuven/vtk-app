import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

/** Zo lang blijft de regel stilstaan aan elk uiteinde, zodat je het begin en het einde kan lezen. */
const PAUSE_MS = 1600;
/** Punten per seconde: rustig genoeg om mee te lezen. */
const SPEED = 28;

/**
 * Eén regel tekst die, als ze niet past, langzaam naar haar einde schuift en terug
 * (december 2026, "bouwt KBC, het paleis, aan Elektrotechniek" in Nu bezig). Wat past,
 * staat gewoon stil. Met "verminder beweging" aan schuift er niets en loopt de tekst
 * over twee regels.
 *
 * De `ScrollView` meet de echte breedte van de tekst en knipt af wat buiten valt; zelf
 * scrollen kan je er niet in, het schuiven doet de animatie.
 */
export function MarqueeText({ children, style }: { children: string; style?: StyleProp<TextStyle> }) {
  const still = useReducedMotion();
  const [box, setBox] = useState(0);
  const [text, setText] = useState(0);
  const shift = useSharedValue(0);
  const overflow = Math.ceil(text - box);

  useEffect(() => {
    cancelAnimation(shift);
    shift.value = 0;
    if (still || box === 0 || overflow <= 1) return;
    const duration = Math.max(1200, (overflow / SPEED) * 1000);
    const easing = Easing.inOut(Easing.quad);
    shift.value = withRepeat(
      withSequence(
        withDelay(PAUSE_MS, withTiming(-overflow, { duration, easing })),
        withDelay(PAUSE_MS, withTiming(0, { duration, easing })),
      ),
      -1,
    );
    return () => cancelAnimation(shift);
  }, [still, box, overflow, shift]);

  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: shift.value }] }));

  if (still) {
    return (
      <Text style={style} numberOfLines={2}>
        {children}
      </Text>
    );
  }
  return (
    <ScrollView
      horizontal
      scrollEnabled={false}
      showsHorizontalScrollIndicator={false}
      style={styles.box}
      onLayout={(event) => setBox(event.nativeEvent.layout.width)}
      onContentSizeChange={(width) => setText(width)}
      accessible
      accessibilityLabel={children}
    >
      <Animated.View style={moving}>
        <Text style={style} numberOfLines={1}>
          {children}
        </Text>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  box: { flexGrow: 0, flexShrink: 1 },
});
