import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, PIXEL, SPACING } from '../../../theme/tokens';
import type { GameProps } from './types';

const BLOCK_H = 26;
const VISIBLE = 9;
const AREA_H = 460;

type Block = { x: number; w: number };

/**
 * Torenkraan: een balk zwaait heen en weer; tik om hem te laten zakken. Wat
 * buiten de balk eronder steekt, valt eraf, dus je toren wordt smaller. Valt er
 * niets meer op, dan is het gedaan. Elke balk gaat iets sneller. Het zaadje
 * kiest langs welke kant en hoe snel elke balk vertrekt.
 */
export function Kraan({ seed, onDone }: GameProps) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const [width, setWidth] = useState(0);
  const [stack, setStack] = useState<Block[]>([]);
  const [x, setX] = useState(0);
  const [fallen, setFallen] = useState<Block | null>(null);
  const motion = useRef({ x: 0, dir: 1, speed: 0.14, last: 0 });
  const done = useRef(false);

  const top = stack[stack.length - 1];
  const blockW = top ? top.w : width * 0.62;

  // Een nieuwe balk vertrekt aan een kant die het zaadje kiest.
  useEffect(() => {
    if (!width || stack.length === 0) return;
    const fromLeft = rng.next() < 0.5;
    motion.current.x = fromLeft ? 0 : width - blockW;
    motion.current.dir = fromLeft ? 1 : -1;
    motion.current.speed = (0.12 + stack.length * 0.011 + rng.next() * 0.03) * (width / 340);
    motion.current.last = 0;
  }, [stack.length, width, blockW, rng]);

  useEffect(() => {
    if (!width || stack.length === 0) return;
    let frame = 0;
    const tick = (now: number) => {
      const state = motion.current;
      if (state.last) {
        const dt = Math.min(40, now - state.last);
        state.x += state.dir * state.speed * dt;
        if (state.x <= 0) {
          state.x = 0;
          state.dir = 1;
        } else if (state.x >= width - blockW) {
          state.x = width - blockW;
          state.dir = -1;
        }
        setX(state.x);
      }
      state.last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [width, blockW, stack.length]);

  const drop = () => {
    if (done.current || !top) return;
    const position = motion.current.x;
    const left = Math.max(position, top.x);
    const right = Math.min(position + blockW, top.x + top.w);
    let overlap = right - left;
    if (overlap <= 1) {
      done.current = true;
      setFallen({ x: position, w: blockW });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTimeout(() => onDone(stack.length - 1), 700);
      return;
    }
    // Bijna perfect telt als perfect: dan blijft de balk even breed.
    let placedX = left;
    if (Math.abs(position - top.x) < 4) {
      placedX = top.x;
      overlap = top.w;
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const cut = position < top.x ? { x: position, w: top.x - position } : { x: top.x + top.w, w: position + blockW - (top.x + top.w) };
      setFallen(cut);
    }
    setStack([...stack, { x: placedX, w: overlap }]);
  };

  // De eerste balk ligt klaar zodra we de breedte kennen.
  const onLayout = (event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    setWidth(measured);
    if (stack.length === 0) {
      const w = measured * 0.62;
      setStack([{ x: (measured - w) / 2, w }]);
    }
  };
  const shown = stack.slice(-VISIBLE);
  const height = stack.length - 1;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(`Laat de balk zakken. Hoogte ${height}.`, `Drop the beam. Height ${height}.`)}
      onPressIn={drop}
      style={styles.area}
      onLayout={onLayout}
    >
      <Text style={styles.height}>{height}</Text>
      {width ? (
        <>
          {/* De kabel van de kraan, met de balk eraan. */}
          <View style={[styles.cable, { left: x + blockW / 2 - 1, height: AREA_H - (shown.length + 1) * BLOCK_H - 40 }]} />
          <Beam style={{ left: x, width: blockW, bottom: shown.length * BLOCK_H + 10 }} />
          {shown.map((block, index) => (
            <Beam key={stack.length - shown.length + index} style={{ left: block.x, width: block.w, bottom: index * BLOCK_H }} base={index === 0 && stack.length <= VISIBLE} />
          ))}
          {fallen ? <Beam key={`f${stack.length}`} style={{ left: fallen.x, width: fallen.w, bottom: shown.length * BLOCK_H - 30, opacity: 0.35 }} /> : null}
        </>
      ) : null}
    </Pressable>
  );
}

function Beam({ style, base = false }: { style: object; base?: boolean }) {
  return (
    <View style={[styles.beam, base && styles.base, style]}>
      <View style={styles.beamLine} />
    </View>
  );
}

const styles = StyleSheet.create({
  area: {
    height: AREA_H,
    borderRadius: 24,
    backgroundColor: PIXEL.tiles.sky,
    overflow: 'hidden',
  },
  height: { position: 'absolute', top: SPACING.md, right: SPACING.lg, fontFamily: FONTS.bold, fontSize: 32, color: PIXEL.ink },
  cable: { position: 'absolute', top: 0, width: 2, backgroundColor: PIXEL.ink },
  beam: {
    position: 'absolute',
    height: BLOCK_H - 2,
    backgroundColor: PIXEL.brick,
    borderWidth: 2,
    borderColor: PIXEL.ink,
    borderRadius: 3,
    justifyContent: 'center',
  },
  base: { backgroundColor: PIXEL.slate },
  beamLine: { height: 2, marginHorizontal: 4, backgroundColor: PIXEL.brick2 },
});
