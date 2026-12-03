import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, PIXEL, SPACING } from '../../../theme/tokens';
import type { GameProps } from './types';

const BLOCK_H = 28;
const VISIBLE = 8;
const AREA_H = 480;
const GROUND = 30;
/** Van de bovenkant tot onder de giek. */
const JIB_Y = 30;
const JIB_H = 18;
const MAST_X = 6;
const MAST_W = 18;
/** Hoe hoog de nieuwe verdieping boven de toren hangt. */
const HANG = 44;

type Block = { x: number; w: number };
type Fall = { x: number; w: number; bottom: number; id: number };

/**
 * Torenkraan: de kraan brengt een verdieping die heen en weer zwaait; tik om ze
 * te lossen. Wat buiten de verdieping eronder steekt, valt eraf, dus je gebouw
 * wordt smaller. Valt er niets meer op, dan is het gedaan. Elke verdieping gaat
 * iets sneller. Het zaadje kiest langs welke kant en hoe snel ze vertrekt.
 *
 * Het decor: een giek met loopkat over de hele breedte, een mast links, de stad
 * achteraan en de grond onderaan. Zodra het gebouw hoger is dan het scherm,
 * schuift alles mee en zie je enkel nog lucht.
 */
export function Kraan({ seed, onDone }: GameProps) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const [width, setWidth] = useState(0);
  const [stack, setStack] = useState<Block[]>([]);
  const [x, setX] = useState(0);
  const [falls, setFalls] = useState<Fall[]>([]);
  const [perfect, setPerfect] = useState(0);
  const [over, setOver] = useState(false);
  const motion = useRef({ x: 0, dir: 1, speed: 0.14, last: 0 });
  const done = useRef(false);

  const top = stack[stack.length - 1];
  const blockW = top ? top.w : width * 0.6;

  // Een nieuwe verdieping vertrekt aan een kant die het zaadje kiest.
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

  const shown = stack.slice(-VISIBLE);
  const onGround = stack.length <= VISIBLE;
  const base = onGround ? GROUND : 0;
  const hangBottom = base + shown.length * BLOCK_H + HANG;

  const drop = () => {
    if (done.current || !top) return;
    const position = motion.current.x;
    const left = Math.max(position, top.x);
    const right = Math.min(position + blockW, top.x + top.w);
    let overlap = right - left;
    const id = Date.now();
    if (overlap <= 1) {
      done.current = true;
      setOver(true);
      setFalls((current) => [...current, { x: position, w: blockW, bottom: hangBottom, id }]);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setTimeout(() => onDone(stack.length - 1), 900);
      return;
    }
    // Bijna perfect telt als perfect: dan blijft de verdieping even breed.
    let placedX = left;
    if (Math.abs(position - top.x) < 4) {
      placedX = top.x;
      overlap = top.w;
      setPerfect(id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const cut = position < top.x ? { x: position, w: top.x - position } : { x: top.x + top.w, w: position + blockW - (top.x + top.w) };
      const bottom = base + Math.min(shown.length, VISIBLE) * BLOCK_H;
      setFalls((current) => [...current.slice(-3), { ...cut, bottom, id }]);
    }
    setStack([...stack, { x: placedX, w: overlap }]);
  };

  // De fundering ligt klaar zodra we de breedte kennen.
  const onLayout = (event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    setWidth(measured);
    if (stack.length === 0) {
      const w = measured * 0.6;
      setStack([{ x: (measured - w) / 2, w }]);
    }
  };
  const height = stack.length - 1;
  const hookX = x + blockW / 2;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(`Los de verdieping. Hoogte ${height}.`, `Release the floor. Height ${height}.`)}
      onPressIn={drop}
      style={styles.area}
      onLayout={onLayout}
    >
      {width ? (
        <>
          <Clouds width={width} seed={seed} />
          {onGround ? <Skyline width={width} /> : null}
          {onGround ? <View style={styles.ground} /> : null}
          <Mast />
          {shown.map((block, index) => {
            const number = stack.length - shown.length + index;
            return <Floor key={number} index={number} style={{ left: block.x, width: block.w, bottom: base + index * BLOCK_H }} />;
          })}
          {falls.map((fall) => (
            <Falling key={fall.id} fall={fall} />
          ))}
          {/* De kabel van de loopkat naar de haak, en de verdieping aan twee stroppen. */}
          <View style={[styles.cable, { left: hookX - 1, top: JIB_Y + JIB_H, height: AREA_H - hangBottom - BLOCK_H - (JIB_Y + JIB_H) - 14 }]} />
          <View style={[styles.hook, { left: hookX - 6, top: AREA_H - hangBottom - BLOCK_H - 16 }]} />
          <Svg style={[styles.slings, { left: x, width: blockW, top: AREA_H - hangBottom - BLOCK_H - 10 }]} height={10} width={blockW}>
            <Line x1={blockW / 2} y1={0} x2={4} y2={10} stroke={PIXEL.ink} strokeWidth={1.5} />
            <Line x1={blockW / 2} y1={0} x2={blockW - 4} y2={10} stroke={PIXEL.ink} strokeWidth={1.5} />
          </Svg>
          {over ? null : <Floor index={stack.length} style={{ left: x, width: blockW, bottom: hangBottom }} />}
          <Jib width={width} />
          <View style={[styles.trolley, { left: hookX - 10 }]} />
          <View style={styles.badge}>
            <Text style={styles.height}>{height}</Text>
            <Text style={styles.heightLabel}>{t('hoog', 'high')}</Text>
          </View>
          {perfect ? <Perfect key={perfect} /> : null}
        </>
      ) : null}
    </Pressable>
  );
}

/** Een verdieping: baksteen met een rij ramen, sommige met licht aan. De fundering is beton. */
function Floor({ index, style }: { index: number; style: object }) {
  const windows = Array.from({ length: 24 }, (_, slot) => slot);
  return (
    <View style={[styles.floor, index === 0 && styles.foundation, style]}>
      {index === 0 ? null : (
        <View style={styles.windows}>
          {windows.map((slot) => (
            <View key={slot} style={[styles.window, (index * 7 + slot * 3) % 5 === 0 && styles.windowLit]} />
          ))}
        </View>
      )}
    </View>
  );
}

/** Een afgesneden stuk dat naar beneden tuimelt en verdwijnt. */
function Falling({ fall }: { fall: Fall }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 750, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
  }, [progress]);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 320] });
  const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', fall.x < 100 ? '-40deg' : '40deg'] });
  const opacity = progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.floor, { left: fall.x, width: fall.w, bottom: fall.bottom, opacity, transform: [{ translateY }, { rotate }] }]}
    />
  );
}

function Perfect() {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 900, useNativeDriver: true }).start();
  }, [progress]);
  const opacity = progress.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] });
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [8, -12] });
  return (
    <Animated.Text pointerEvents="none" style={[styles.perfect, { opacity, transform: [{ translateY }] }]}>
      {t('Perfect!', 'Perfect!')}
    </Animated.Text>
  );
}

/** De giek over de hele breedte: twee gele balken met een vakwerk ertussen. */
function Jib({ width }: { width: number }) {
  const step = 16;
  const zigzag: string[] = [];
  for (let px = 0; px <= width; px += step) zigzag.push(`${px},${(px / step) % 2 === 0 ? JIB_H - 3 : 3}`);
  return (
    <Svg style={[styles.jib, { width }]} width={width} height={JIB_H} pointerEvents="none">
      <Path d={`M${zigzag.join(' L')}`} fill="none" stroke={PIXEL.gold} strokeWidth={2.5} />
      <Rect x={0} y={0} width={width} height={4} fill={PIXEL.yellow} stroke={PIXEL.ink} strokeWidth={1.5} />
      <Rect x={0} y={JIB_H - 4} width={width} height={4} fill={PIXEL.yellow} stroke={PIXEL.ink} strokeWidth={1.5} />
    </Svg>
  );
}

/** De mast links, met de cabine net onder de giek. */
function Mast() {
  const height = AREA_H - JIB_Y;
  const cross: string[] = [];
  for (let py = 0; py <= height; py += MAST_W) cross.push(`M0,${py} L${MAST_W},${py + MAST_W} M${MAST_W},${py} L0,${py + MAST_W}`);
  return (
    <>
      <Svg style={[styles.mast, { height }]} width={MAST_W} height={height} pointerEvents="none">
        <Path d={cross.join(' ')} stroke={PIXEL.gold} strokeWidth={1.5} />
        <Rect x={0} y={0} width={3} height={height} fill={PIXEL.yellow} stroke={PIXEL.ink} strokeWidth={1} />
        <Rect x={MAST_W - 3} y={0} width={3} height={height} fill={PIXEL.yellow} stroke={PIXEL.ink} strokeWidth={1} />
      </Svg>
      <View style={styles.cab}>
        <View style={styles.cabWindow} />
      </View>
    </>
  );
}

/** Een paar wolken, op een plaats die het zaadje kiest. */
function Clouds({ width, seed }: { width: number; seed: number }) {
  const clouds = useMemo(() => {
    const rng = makeRng(seed ^ 0x5bd1e995);
    return Array.from({ length: 3 }, (_, index) => ({ left: rng.int(30, Math.max(40, width - 110)), top: 70 + index * 60 + rng.int(0, 30), w: rng.int(56, 92) }));
  }, [seed, width]);
  return (
    <>
      {clouds.map((cloud, index) => (
        <View key={index} pointerEvents="none" style={[styles.cloud, { left: cloud.left, top: cloud.top, width: cloud.w }]}>
          <View style={[styles.cloudPuff, { left: cloud.w * 0.2, width: cloud.w * 0.45 }]} />
        </View>
      ))}
    </>
  );
}

/** De stad achteraan: daken, een kerktoren en de toren van de bib. */
function Skyline({ width }: { width: number }) {
  const h = 90;
  const w = width;
  const d = [
    `M0,${h}`,
    `V${h - 30} H${w * 0.1} V${h - 44} H${w * 0.18} V${h - 26} H${w * 0.26}`,
    // De kerktoren, met een spits.
    `V${h - 58} L${w * 0.29},${h - 82} L${w * 0.32},${h - 58} V${h - 34} H${w * 0.44} V${h - 48} H${w * 0.52} V${h - 30}`,
    // De toren van de bib, met zijn kroontje.
    `H${w * 0.66} V${h - 70} H${w * 0.675} V${h - 78} H${w * 0.715} V${h - 70} H${w * 0.73} V${h - 36}`,
    `H${w * 0.82} V${h - 50} H${w * 0.9} V${h - 28} H${w} V${h} Z`,
  ].join(' ');
  return (
    <Svg style={[styles.skyline, { bottom: GROUND }]} width={width} height={h} pointerEvents="none">
      <Path d={d} fill={PIXEL.steel} opacity={0.45} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  area: {
    height: AREA_H,
    borderRadius: 24,
    backgroundColor: PIXEL.tiles.sky,
    overflow: 'hidden',
  },
  ground: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: GROUND,
    backgroundColor: PIXEL.grass,
    borderTopWidth: 3,
    borderTopColor: PIXEL.leaf,
  },
  skyline: { position: 'absolute', left: 0 },
  cloud: { position: 'absolute', height: 16, borderRadius: 8, backgroundColor: PIXEL.white, opacity: 0.9 },
  cloudPuff: { position: 'absolute', top: -9, height: 18, borderRadius: 9, backgroundColor: PIXEL.white },
  jib: { position: 'absolute', left: 0, top: JIB_Y },
  mast: { position: 'absolute', left: MAST_X, top: JIB_Y + JIB_H },
  cab: {
    position: 'absolute',
    left: MAST_X + MAST_W - 2,
    top: JIB_Y + JIB_H,
    width: 26,
    height: 22,
    borderRadius: 3,
    backgroundColor: PIXEL.yellow,
    borderWidth: 2,
    borderColor: PIXEL.ink,
    padding: 3,
  },
  cabWindow: { flex: 1, backgroundColor: PIXEL.water, borderRadius: 2 },
  trolley: {
    position: 'absolute',
    top: JIB_Y + JIB_H - 4,
    width: 20,
    height: 9,
    borderRadius: 2,
    backgroundColor: PIXEL.slate,
    borderWidth: 1.5,
    borderColor: PIXEL.ink,
  },
  cable: { position: 'absolute', width: 2, backgroundColor: PIXEL.ink },
  hook: { position: 'absolute', width: 12, height: 8, borderRadius: 2, backgroundColor: PIXEL.red, borderWidth: 1.5, borderColor: PIXEL.ink },
  slings: { position: 'absolute' },
  floor: {
    position: 'absolute',
    height: BLOCK_H - 2,
    backgroundColor: PIXEL.brick,
    borderWidth: 2,
    borderColor: PIXEL.ink,
    borderTopWidth: 4,
    borderTopColor: PIXEL.brick2,
    borderRadius: 2,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  foundation: { backgroundColor: PIXEL.slate, borderTopColor: PIXEL.slate2 },
  windows: { flexDirection: 'row', gap: 8, paddingHorizontal: 6 },
  window: { width: 8, height: 11, backgroundColor: PIXEL.white2, borderWidth: 1, borderColor: PIXEL.ink },
  windowLit: { backgroundColor: PIXEL.yellow },
  badge: {
    position: 'absolute',
    top: JIB_Y + JIB_H + 14,
    right: SPACING.lg,
    alignItems: 'center',
    backgroundColor: PIXEL.white,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: PIXEL.ink,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  height: { fontFamily: FONTS.bold, fontSize: 28, color: PIXEL.ink, fontVariant: ['tabular-nums'] },
  heightLabel: { fontFamily: FONTS.semibold, fontSize: 11, color: PIXEL.slate, marginTop: -4 },
  perfect: {
    position: 'absolute',
    alignSelf: 'center',
    top: 150,
    fontFamily: FONTS.bold,
    fontSize: 24,
    color: PIXEL.green,
  },
});
