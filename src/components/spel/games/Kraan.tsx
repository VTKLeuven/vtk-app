import * as Haptics from 'expo-haptics';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudInfo, HudScore } from '../wereld/Hud';
import { Stage } from '../wereld/Stage';
import { C, L, R, shade } from '../wereld/svg';
import type { GameProps } from './types';

const VISIBLE = 8;
const GROUND = 64;
/** Van de bovenkant tot boven de giek. */
const JIB_Y = 34;
const JIB_H = 24;
const MAST_W = 24;
/** Hoe hoog de nieuwe verdieping boven de toren hangt. */
const HANG = 44;
/** Het veld waarin de verdieping zwaait: het scherm min een marge aan elke kant. */
const MARGIN = 16;
const BRICK = '#C4553A';
const STEEL = '#1D2742';

type Block = { x: number; w: number };
type Fall = { x: number; w: number; bottom: number; id: number };

/**
 * Torenkraan: de kraan brengt een verdieping die heen en weer zwaait; tik om ze
 * te lossen. Wat buiten de verdieping eronder steekt, valt eraf, dus je gebouw
 * wordt smaller. Valt er niets meer op, dan is het gedaan. Elke verdieping gaat
 * iets sneller. Het zaadje kiest langs welke kant en hoe snel ze vertrekt.
 *
 * Het decor is het hele scherm: een giek met loopkat over de hele breedte, een mast
 * links, Leuven achteraan en de grond onderaan. Zodra het gebouw hoger is dan het
 * scherm, schuift alles mee en zie je enkel nog lucht. Hoe hoog een verdieping
 * getekend wordt, volgt het scherm; voor het spel telt enkel de breedte.
 */
export function Kraan({ seed, onDone }: GameProps) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const [width, setWidth] = useState(0);
  const [areaH, setAreaH] = useState(0);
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

  const blockH = Math.max(24, Math.min(46, (areaH - JIB_Y - JIB_H - 60 - HANG - GROUND) / (VISIBLE + 1)));
  const shown = stack.slice(-VISIBLE);
  const onGround = stack.length <= VISIBLE;
  const base = onGround ? GROUND : 0;
  const hangBottom = base + shown.length * blockH + HANG;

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
      const bottom = base + Math.min(shown.length, VISIBLE) * blockH;
      setFalls((current) => [...current.slice(-3), { ...cut, bottom, id }]);
    }
    setStack([...stack, { x: placedX, w: overlap }]);
  };

  // De fundering ligt klaar zodra we de breedte kennen.
  const onLayout = (event: LayoutChangeEvent) => {
    const measured = event.nativeEvent.layout.width;
    setWidth(measured);
    setAreaH(event.nativeEvent.layout.height);
    if (stack.length === 0) {
      const w = measured * 0.6;
      setStack([{ x: (measured - w) / 2, w }]);
    }
  };
  const height = stack.length - 1;
  const hookX = x + blockW / 2;

  const hangTop = areaH - hangBottom - blockH;

  return (
    <Stage
      world={WORLDS.kraan}
      bleed
      backdrop={<Sky />}
      hud={
        <Hud>
          <View style={styles.hint}>
            <HudInfo>{t('Tik om te lossen', 'Tap to release')}</HudInfo>
          </View>
          <HudScore value={height} unit={t('hoog', 'high')} />
        </Hud>
      }
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Los de verdieping. Hoogte ${height}.`, `Release the floor. Height ${height}.`)}
        onPressIn={drop}
        style={styles.area}
      >
        <View style={styles.field} onLayout={onLayout}>
          {width ? (
            <>
              <Clouds width={width} seed={seed} />
              {onGround ? <Ground width={width} /> : null}
              <Mast height={areaH - JIB_Y - (onGround ? GROUND : 0)} />
              {shown.map((block, index) => {
                const number = stack.length - shown.length + index;
                return <Floor key={number} index={number} x={block.x} w={block.w} h={blockH} bottom={base + index * blockH} />;
              })}
              {falls.map((fall) => (
                <Falling key={fall.id} fall={fall} h={blockH} drop={areaH * 0.6} />
              ))}
              {/* De kabel van de loopkat naar de haak, en de verdieping aan twee stroppen. */}
              <View style={[styles.cable, { left: hookX - 1.5, top: JIB_Y + JIB_H, height: Math.max(0, hangTop - (JIB_Y + JIB_H) - 28) }]} />
              <View style={[styles.hook, { left: hookX - 9, top: hangTop - 32 }]} />
              <Svg style={[styles.slings, { left: x, width: blockW, top: hangTop - 18 }]} height={20} width={blockW}>
                <Line x1={blockW / 2} y1={0} x2={Math.min(6, blockW / 4)} y2={20} stroke={STEEL} strokeWidth={2.5} />
                <Line x1={blockW / 2} y1={0} x2={blockW - Math.min(6, blockW / 4)} y2={20} stroke={STEEL} strokeWidth={2.5} />
              </Svg>
              {over ? null : <Floor index={stack.length} x={x} w={blockW} h={blockH} bottom={hangBottom} />}
              <Jib width={width} />
              <View style={[styles.trolley, { left: hookX - 18 }]}>
                <View style={styles.wheel} />
                <View style={styles.wheel} />
              </View>
              {perfect ? <Perfect key={perfect} /> : null}
            </>
          ) : null}
        </View>
      </Pressable>
    </Stage>
  );
}

const Sky = memo(function Sky() {
  return (
    <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="lucht" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#4FA3E0" />
          <Stop offset="0.55" stopColor="#A9D8F2" />
          <Stop offset="0.88" stopColor="#FDE9C9" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={100} height={100} fill="url(#lucht)" />
    </Svg>
  );
});

/** Een verdieping: baksteen met een rij ramen, sommige met licht aan. De fundering is beton. */
const Floor = memo(function Floor({ index, x, w, h, bottom }: { index: number; x: number; w: number; h: number; bottom: number }) {
  return (
    <View style={[styles.floor, { left: x, width: w, height: h, bottom }]}>
      <FloorDrawing index={index} w={w} h={h} />
    </View>
  );
});

function FloorDrawing({ index, w, h }: { index: number; w: number; h: number }) {
  if (index === 0) {
    return (
      <Svg width={w} height={h}>
        <R x={0} y={0} w={w} h={h} c="#8D93A0" />
        <R x={0} y={0} w={w} h={6} c="#C2C7D1" />
        <R x={0} y={h - 4} w={w} h={4} c="#6D7381" />
      </Svg>
    );
  }
  const count = Math.floor((w - 4) / 24);
  const pad = (w - count * 24) / 2;
  return (
    <Svg width={w} height={h}>
      <R x={0} y={0} w={w} h={h} c={BRICK} />
      <R x={w - Math.min(7, w)} y={0} w={7} h={h} c={shade(BRICK, -0.16)} />
      <R x={0} y={0} w={w} h={6} c="#F0E3CC" />
      <R x={0} y={h - 3} w={w} h={3} c={shade(BRICK, -0.32)} />
      {Array.from({ length: count }, (_, slot) => {
        const lit = (index * 7 + slot * 3) % 5 === 0;
        return (
          <G key={slot}>
            <R x={pad + slot * 24 + 5} y={11} w={14} h={h - 18} c={lit ? '#FFD23F' : '#25355C'} r={2} />
            <R x={pad + slot * 24 + 5} y={11} w={14} h={3} c={lit ? '#FFF0B0' : '#3F548A'} r={1} />
          </G>
        );
      })}
    </Svg>
  );
}

/** Een afgesneden stuk dat naar beneden tuimelt en verdwijnt. */
function Falling({ fall, h, drop }: { fall: Fall; h: number; drop: number }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(progress, { toValue: 1, duration: 750, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
  }, [progress]);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [0, drop] });
  const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', fall.x < 100 ? '-40deg' : '40deg'] });
  const opacity = progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.floor, { left: fall.x, width: fall.w, height: h, bottom: fall.bottom, opacity, transform: [{ translateY }, { rotate }] }]}
    >
      <FloorDrawing index={1} w={fall.w} h={h} />
    </Animated.View>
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

/** De giek over de hele breedte: twee gele balken met een vakwerk ertussen, en de trekstangen erboven. */
const Jib = memo(function Jib({ width }: { width: number }) {
  const full = width + MARGIN * 2 + 80;
  const steps = Math.ceil(full / JIB_H);
  const zigzag = Array.from({ length: steps * 2 + 1 }, (_, index) => `${(index * JIB_H) / 2},${JIB_Y + (index % 2 ? 3 : JIB_H - 3)}`);
  const mast = MARGIN + 40 + MAST_W / 2;
  return (
    <Svg style={[styles.jib, { left: -MARGIN - 40, width: full }]} width={full} height={JIB_Y + JIB_H} pointerEvents="none">
      <L x1={mast} y1={5} x2={mast + width * 0.6} y2={JIB_Y} c="#8A650F" w={2} />
      <L x1={mast} y1={5} x2={0} y2={JIB_Y} c="#8A650F" w={2} />
      <Path d={`M${mast - 15},${JIB_Y} L${mast},4 L${mast + 15},${JIB_Y}`} fill="none" stroke="#E0A919" strokeWidth={5} strokeLinejoin="round" />
      <Path d={`M${zigzag.join(' L')}`} fill="none" stroke="#D99F12" strokeWidth={3} />
      <R x={0} y={JIB_Y} w={full} h={5} c="#FFD23F" />
      <R x={0} y={JIB_Y + JIB_H - 5} w={full} h={5} c="#E0A919" />
    </Svg>
  );
});

/** De mast links, met de cabine net onder de giek. */
const Mast = memo(function Mast({ height }: { height: number }) {
  const h = Math.max(0, height);
  const cross = Array.from({ length: Math.ceil(h / MAST_W) }, (_, index) => {
    const y = index * MAST_W;
    return `M2,${y} L${MAST_W - 2},${y + MAST_W} M${MAST_W - 2},${y} L2,${y + MAST_W}`;
  });
  return (
    <Svg style={[styles.mast, { height: h }]} width={MAST_W + 34} height={h} pointerEvents="none">
      <Path d={cross.join(' ')} stroke="#D99F12" strokeWidth={2.5} />
      <R x={0} y={0} w={4.5} h={h} c="#FFD23F" />
      <R x={MAST_W - 4.5} y={0} w={4.5} h={h} c="#E0A919" />
      <R x={MAST_W} y={JIB_H + 2} w={30} h={32} c="#FFD23F" r={5} />
      <R x={MAST_W + 6} y={JIB_H + 8} w={19} h={14} c="#25355C" r={3} />
      <R x={MAST_W} y={JIB_H + 29} w={30} h={5} c="#C9921A" r={2} />
    </Svg>
  );
});

/** Een paar wolken, op een plaats die het zaadje kiest. */
const Clouds = memo(function Clouds({ width, seed }: { width: number; seed: number }) {
  const clouds = useMemo(() => {
    const rng = makeRng(seed ^ 0x5bd1e995);
    return Array.from({ length: 3 }, (_, index) => ({ left: rng.int(30, Math.max(40, width - 110)), top: 110 + index * 90 + rng.int(0, 40), w: rng.int(60, 100) }));
  }, [seed, width]);
  return (
    <>
      {clouds.map((cloud, index) => (
        <Svg key={index} pointerEvents="none" style={[styles.cloud, { left: cloud.left, top: cloud.top }]} width={cloud.w} height={cloud.w * 0.44} viewBox="0 0 94 41">
          <C x={24} y={24} r={15} c="#FFFFFF" />
          <C x={47} y={20} r={19} c="#FFFFFF" />
          <C x={72} y={25} r={14} c="#FFFFFF" />
          <R x={9} y={23} w={77} h={16} c="#FFFFFF" r={8} />
        </Svg>
      ))}
    </>
  );
});

/** Leuven achteraan (het stadhuis en de toren van de bib), en de grond eronder. */
const Ground = memo(function Ground({ width }: { width: number }) {
  const [far, near] = ['#B9CDD8', '#8FA9BC'];
  const base = 210;
  return (
    <>
      <Svg style={[styles.skyline, { bottom: GROUND, left: -MARGIN }]} width={width + MARGIN * 2} height={base} viewBox={`0 0 390 ${base}`} preserveAspectRatio="xMidYMax slice" pointerEvents="none">
        <Path d={`M-200,${base} V${base - 60} h180 v-10 h54 v-22 h30 v30 h26 v-44 l16,-22 l16,22 v36 h40 v-26 h34 v40 h36 v-52 h30 v30 h28 v-20 h34 v36 h266 V${base}Z`} fill={far} />
        <R x={22} y={base - 92} w={84} h={92} c={near} />
        <Path d={`M19,${base - 92} L32,${base - 124} H96 L109,${base - 92}Z`} fill={near} />
        {[0, 1, 2, 3].map((index) => (
          <Path key={index} d={`M${18 + index * 28},${base - 92} v-34 l4,-26 l4,26 v34z`} fill={near} />
        ))}
        {[0, 1, 2].map((row) =>
          [0, 1, 2, 3, 4, 5].map((column) => <R key={`${row}:${column}`} x={29 + column * 13} y={base - 32 - row * 27} w={7} h={16} c={far} r={3.5} />),
        )}
        <R x={262} y={base - 62} w={120} h={62} c={near} />
        <Path d={`M262,${base - 62} l14,-22 h92 l14,22z`} fill={near} />
        <R x={306} y={base - 172} w={34} h={172} c={near} />
        <R x={302} y={base - 176} w={42} h={7} c={near} />
        <Path d={`M310,${base - 176} v-14 q13,-6 13,-20 q0,14 13,20 v14z`} fill={near} />
        <C x={323} y={base - 150} r={9} c={far} />
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <R key={index} x={270 + index * 19} y={base - 38} w={10} h={26} c={far} r={5} />
        ))}
      </Svg>
      <View style={styles.ground} />
    </>
  );
});

const styles = StyleSheet.create({
  hint: { flex: 1, alignItems: 'flex-start' },
  area: { flex: 1 },
  field: { flex: 1, marginHorizontal: MARGIN },
  ground: { position: 'absolute', left: -1000, right: -1000, bottom: 0, height: GROUND, backgroundColor: '#6FAF57', borderTopWidth: 8, borderTopColor: '#8CC873' },
  skyline: { position: 'absolute' },
  cloud: { position: 'absolute', opacity: 0.9 },
  jib: { position: 'absolute', top: 0 },
  mast: { position: 'absolute', left: 0, top: JIB_Y },
  trolley: {
    position: 'absolute',
    top: JIB_Y + JIB_H - 6,
    width: 36,
    height: 13,
    borderRadius: 4,
    backgroundColor: STEEL,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  wheel: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#8792A8' },
  cable: { position: 'absolute', width: 3, backgroundColor: STEEL },
  hook: { position: 'absolute', width: 18, height: 15, borderRadius: 4, backgroundColor: '#C8372D' },
  slings: { position: 'absolute' },
  floor: { position: 'absolute', overflow: 'hidden' },
  perfect: {
    position: 'absolute',
    alignSelf: 'center',
    top: 130,
    fontFamily: FONTS.bold,
    fontSize: 32,
    color: '#0E1A36',
  },
});
