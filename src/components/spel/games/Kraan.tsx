import * as Haptics from 'expo-haptics';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { DIEP, giek, haak, kraanLucht, kraanWolk, leuven, loopkat, mast, stroppen, verdieping, werf } from '../../../spel/blok/machines';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Pix, PixDoek } from '../blok/Pix';
import { Hud, HudInfo, HudScore } from '../wereld/Hud';
import { Stage } from '../wereld/Stage';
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
const STEEL = '#1D2742';
/** Een blokje van de kraan en het gebouw, in punten. */
const PX = 2;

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
      backdrop={<PixDoek id="kraan-lucht" maak={kraanLucht} px={4} />}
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
              <View style={[styles.cable, { left: hookX - 2, top: JIB_Y + JIB_H, height: Math.max(0, hangTop - (JIB_Y + JIB_H) - 28) }]} />
              <View style={[styles.hook, { left: hookX - 9, top: hangTop - 32 }]}>
                <Pix id="kraan-haak" maak={haak} px={PX} />
              </View>
              <View style={[styles.slings, { left: x, top: hangTop - 18 }]}>
                <Pix id={`kraan-strop:${Math.round(blockW / PX)}`} maak={() => stroppen(Math.max(2, Math.round(blockW / PX)))} px={PX} />
              </View>
              {over ? null : <Floor index={stack.length} x={x} w={blockW} h={blockH} bottom={hangBottom} />}
              <Jib width={width} />
              <View style={[styles.trolley, { left: hookX - 18 }]}>
                <Pix id="kraan-loopkat" maak={loopkat} px={PX} />
              </View>
              {perfect ? <Perfect key={perfect} /> : null}
            </>
          ) : null}
        </View>
      </Pressable>
    </Stage>
  );
}

/** Een verdieping: baksteen met een rij ramen, sommige met licht aan. De fundering is beton. */
const Floor = memo(function Floor({ index, x, w, h, bottom }: { index: number; x: number; w: number; h: number; bottom: number }) {
  return (
    <View style={[styles.floor, { left: x, width: w, height: h, bottom }]}>
      <FloorDrawing index={index} w={w} h={h} />
    </View>
  );
});

/** De voorkant vult het vak; het dak en de zijkant steken er rechtsboven uit. */
function FloorDrawing({ index, w, h }: { index: number; w: number; h: number }) {
  const [W, H] = [Math.max(1, Math.round(w / PX)), Math.ceil(h / PX)];
  return (
    <View pointerEvents="none" style={styles.drawing}>
      <Pix id={`kraan-vloer:${index}:${W}x${H}`} maak={() => verdieping(index, W, H)} px={PX} style={{ width: w + DIEP * PX }} />
    </View>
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
  const full = Math.ceil((width + MARGIN * 2 + 80) / PX);
  return (
    <View pointerEvents="none" style={[styles.jib, { left: -MARGIN - 40 }]}>
      <Pix id={`kraan-giek:${full}`} maak={() => giek(full, (MARGIN + 40 + MAST_W / 2) / PX)} px={PX} />
    </View>
  );
});

/** De mast links, met de cabine net onder de giek. */
const Mast = memo(function Mast({ height }: { height: number }) {
  const h = Math.max(1, Math.ceil(height / PX));
  return (
    <View pointerEvents="none" style={styles.mast}>
      <Pix id={`kraan-mast:${h}`} maak={() => mast(h)} px={PX} />
    </View>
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
      {clouds.map((cloud, index) => {
        const b = Math.round(cloud.w / 4);
        return (
          <View key={index} pointerEvents="none" style={[styles.cloud, { left: cloud.left, top: cloud.top }]}>
            <Pix id={`kraan-wolk:${b}`} maak={() => kraanWolk(b)} px={4} />
          </View>
        );
      })}
    </>
  );
});

/** Leuven achteraan (het stadhuis en de toren van de bib), en de werf ervoor. */
const Ground = memo(function Ground({ width }: { width: number }) {
  const W = Math.ceil((width + MARGIN * 2) / 3);
  return (
    <>
      <View pointerEvents="none" style={[styles.skyline, { bottom: GROUND - 2 }]}>
        <Pix id={`kraan-leuven:${W}`} maak={() => leuven(W)} px={3} />
      </View>
      <View pointerEvents="none" style={[styles.skyline, { bottom: GROUND - 63 }]}>
        <Pix id={`kraan-werf:${W}`} maak={() => werf(W)} px={3} />
      </View>
    </>
  );
});

const styles = StyleSheet.create({
  hint: { flex: 1, alignItems: 'flex-start' },
  area: { flex: 1 },
  field: { flex: 1, marginHorizontal: MARGIN },
  skyline: { position: 'absolute', left: -MARGIN },
  cloud: { position: 'absolute' },
  jib: { position: 'absolute', top: 0 },
  mast: { position: 'absolute', left: 0, top: JIB_Y },
  trolley: { position: 'absolute', top: JIB_Y + JIB_H - 8 },
  cable: { position: 'absolute', width: 4, backgroundColor: STEEL },
  hook: { position: 'absolute' },
  slings: { position: 'absolute' },
  floor: { position: 'absolute' },
  drawing: { position: 'absolute', left: 0, bottom: 0 },
  perfect: {
    position: 'absolute',
    alignSelf: 'center',
    top: 130,
    fontFamily: FONTS.bold,
    fontSize: 32,
    color: '#0E1A36',
  },
});
