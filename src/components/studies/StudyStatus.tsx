import { Image } from 'expo-image';
import { useEffect } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import {
  STATUS_FRAMES,
  STATUS_GAP,
  STATUS_H,
  STATUS_W,
  STATUS_X,
  STATUS_Y,
  statusFrameMs,
  statusTile,
  useStatusStrip,
  type StudyTier,
} from '../../blokken/status';

/**
 * Hoe lang iemand vandaag al studeerde, rond zijn avatar (`src/blokken/status.ts`). De
 * avatar zelf (`children`) blijft staan; bij een avatar uit de winkel of een tekening ligt
 * de gekleurde tegel er precies over, bij een figuur of een foto enkel de buitenkant.
 *
 * Het beeld steekt uit de doos van de avatar, vooral naar boven: wie dit gebruikt, laat
 * daar plaats (`statusOverflow`). Zolang iemand bezig is, beweegt het; wie stopte, houdt
 * zijn trede tot de dag om is, maar dan stil.
 */
export function StudyStatus({
  tier,
  live,
  size,
  avatar,
  drawing,
  children,
}: {
  tier: StudyTier;
  live: boolean;
  size: number;
  /** De avatar uit de winkel of `tekening`, zoals in het lid; anders is er geen tegel. */
  avatar?: string | null;
  drawing?: string | null;
  children: React.ReactNode;
}) {
  const still = useReducedMotion();
  const moving = live && !still && tier > 0;
  const frames = moving ? STATUS_FRAMES : 1;
  const unit = size / 20;
  // Een gehele vergroting dicht bij de schermpixels, zodat de blokjes niet uitvloeien.
  const scale = Math.max(2, Math.min(6, Math.round(unit * PixelRatio.get())));
  const source = statusTile(avatar, drawing);
  const uri = useStatusStrip(source, tier, frames, scale);

  const frame = useSharedValue(0);
  const ms = statusFrameMs(tier);
  useEffect(() => {
    cancelAnimation(frame);
    frame.value = 0;
    if (moving) frame.value = withRepeat(withTiming(STATUS_FRAMES, { duration: STATUS_FRAMES * ms, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(frame);
  }, [moving, ms, frame]);
  const step = (STATUS_W + STATUS_GAP) * unit;
  const strip = useAnimatedStyle(() => ({
    transform: [{ translateX: -Math.min(STATUS_FRAMES - 1, Math.floor(frame.value)) * step }],
  }));

  return (
    <View style={{ width: size, height: size }}>
      {children}
      {tier > 0 && uri ? (
        <View
          pointerEvents="none"
          style={[
            styles.window,
            { left: -STATUS_X * unit, top: -STATUS_Y * unit, width: STATUS_W * unit, height: STATUS_H * unit },
          ]}
        >
          <Animated.View style={[{ width: frames * step, height: STATUS_H * unit }, strip]}>
            <Image source={{ uri }} contentFit="fill" style={StyleSheet.absoluteFill} />
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

/** Hoever de status buiten een avatar van `size` uitsteekt, om er plaats voor te laten. */
export function statusOverflow(size: number) {
  const unit = size / 20;
  return { top: STATUS_Y * unit, side: STATUS_X * unit, bottom: (STATUS_H - STATUS_Y - 20) * unit };
}

const styles = StyleSheet.create({
  window: { position: 'absolute', overflow: 'hidden' },
});
