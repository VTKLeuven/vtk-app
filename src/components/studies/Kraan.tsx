import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  type DerivedValue,
} from 'react-native-reanimated';

import {
  CRANE_WORK,
  craneArm,
  craneCable,
  craneGift,
  craneHook,
  craneMast,
  cranePallet,
  craneTrolley,
  type CranePart,
  type Look,
  type Sprite,
} from '../../blokken/sprites';

/**
 * De kraan die echt bouwt (20 december 2026, feedback #45: "dat de kraan 'effectief' aan het
 * bouwen is"). Zolang je teller loopt, haalt ze achteraan een pallet bakstenen, draait ze die
 * boven je werf, laat ze hem op het dak zakken, en draait ze leeg terug; op het dak raken de
 * bakstenen ondertussen op. Pauzeer je, dan valt ze stil waar ze was.
 *
 * De stukken komen uit `scripts/blokken/kraan.py`. Wat achteraan staat (de mast, en de haak
 * zolang ze daar laag hangt), komt onder het gebouw; de rest hangt hoger dan elk blokje van
 * de werf en komt er dus bovenop (zie de uitleg in `kraan.py`).
 */

/** Waar een blokje van het perceel (60 bij 36) in het beeld ligt: de linkerbovenhoek van zijn twee bij twee pixels, van links en van onderen. */
const col = (x: number, y: number) => {
  'worklet';
  return x - y + 36;
};
const rowTop = (x: number, y: number, z: number) => {
  'worklet';
  return 49 - Math.floor((x + y) / 2) + z;
};
/** Waar een stuk komt als zijn ankerblokje op (x, y, z) ligt, in pixels van links en van onderen. */
const place = (part: { ax: number; ay: number; h: number }, x: number, y: number, z: number) => {
  'worklet';
  return { left: col(x, y) - part.ax, bottom: rowTop(x, y, z) + part.ay - part.h };
};

/** Een lus duurt zestien seconden. */
const CYCLE = 16;
/** De grond van het perceel, waar de pallets achteraan staan. */
const GROUND = 2;
/** De haak met drie lagen hangt zes blokjes boven de onderkant van haar pallet. */
const LOADED = 6;

type Pose = {
  /** Welk beeld van de giek (een index in `CRANE_WORK.angles`). */
  arm: number;
  /** Het blokje waar de kabel hangt. */
  x: number;
  y: number;
  /** De bovenkant van de haak. */
  hook: number;
  /** Hoeveel lagen er aan de haak hangen; -1 is een lege haak. */
  load: number;
  /** Hangt de haak achteraan laag, en dus achter het gebouw? */
  under: boolean;
  /** Hoeveel lagen er nog op het dak liggen (0 is enkel de pallet), of -1. */
  roof: number;
  /** Staat de volgende pallet achteraan klaar? */
  supply: boolean;
};

function ease(share: number) {
  'worklet';
  const s = Math.min(1, Math.max(0, share));
  return s * s * (3 - 2 * s);
}

/** Waar alles is op `t` seconden in de lus. */
function poseAt(t: number, z: number, stop: [number, number, number]): Pose {
  'worklet';
  const [restArm, restR] = CRANE_WORK.rest;
  const [cx, cy] = CRANE_WORK.center;
  const [stopArm, stopR, roofZ] = stop;
  const high = z - 3;
  let swing = 0;
  let hook = high;
  let load = 3;
  let under = false;
  if (t < 0.8) swing = 0;
  else if (t < 3.8) swing = ease((t - 0.8) / 3);
  else if (t < 6) {
    swing = 1;
    hook = high + (roofZ + LOADED - high) * ease((t - 3.8) / 2.2);
  } else if (t < 6.8) {
    swing = 1;
    hook = roofZ + LOADED;
    load = -1;
  } else if (t < 8.6) {
    swing = 1;
    hook = roofZ + LOADED + (high - roofZ - LOADED) * ease((t - 6.8) / 1.8);
    load = -1;
  } else if (t < 11.6) {
    swing = 1 - ease((t - 8.6) / 3);
    load = -1;
  } else if (t < 13.4) {
    hook = high + (GROUND + LOADED - high) * ease((t - 11.6) / 1.8);
    load = -1;
    under = true;
  } else if (t < 14.2) {
    hook = GROUND + LOADED;
    under = true;
  } else {
    hook = GROUND + LOADED + (high - GROUND - LOADED) * ease((t - 14.2) / 1.8);
    under = true;
  }
  const arm = Math.round(restArm + (stopArm - restArm) * swing);
  const radius = Math.round(restR + (stopR - restR) * swing);
  const angle = (CRANE_WORK.angles[arm] * Math.PI) / 180;
  const roof = t < 6 ? -1 : t < 7.8 ? 3 : t < 9.4 ? 2 : t < 11 ? 1 : t < 12.4 ? 0 : -1;
  return {
    arm,
    x: Math.round(cx + radius * Math.cos(angle)) - 1,
    y: Math.round(cy + radius * Math.sin(angle)) - 1,
    hook: Math.round(hook),
    load,
    under,
    roof,
    supply: t >= 4 && t < 13.4,
  };
}

/** Waar de pallet ligt bij een hoek en afstand, zoals in `poseAt`. */
function spotOf(arm: number, radius: number) {
  const [cx, cy] = CRANE_WORK.center;
  const angle = (CRANE_WORK.angles[arm] * Math.PI) / 180;
  return { x: Math.round(cx + radius * Math.cos(angle)) - 1, y: Math.round(cy + radius * Math.sin(angle)) - 1 };
}

/**
 * De werf met de kraan die bouwt. `z` en `stop` komen uit `craneWorkAt`. `working`: de kraan
 * beweegt; anders staat ze stil waar ze was. Wie minder beweging vraagt, ziet ze stil.
 */
export function CraneSite({
  building,
  z,
  stop,
  look,
  width,
  working,
  gift,
  label,
}: {
  building: Sprite;
  z: number;
  stop: [number, number, number];
  look: Look;
  width: number;
  working: boolean;
  /** In de kerstperiode hangt er een cadeautje aan de haak in plaats van een pallet: welk van de drie. */
  gift?: number;
  label?: string;
}) {
  const still = useReducedMotion();
  const clock = useSharedValue(0);
  const { setActive } = useFrameCallback((frame) => {
    clock.value = (clock.value + Math.min(100, frame.timeSincePreviousFrame ?? 0) / 1000) % CYCLE;
  }, false);
  useFocusEffect(
    useCallback(() => {
      if (!working || still) {
        setActive(false);
        return;
      }
      setActive(true);
      return () => setActive(false);
    }, [working, still, setActive]),
  );
  const pose = useDerivedValue(() => poseAt(clock.value, z, stop));

  const scale = width / building.w;
  const [restArm, restR] = CRANE_WORK.rest;
  const [cx, cy] = CRANE_WORK.center;
  const arms = useMemo(() => {
    const from = Math.min(restArm, stop[0]);
    const to = Math.max(restArm, stop[0]);
    return Array.from({ length: to - from + 1 }, (_, index) => ({ index: from + index, part: craneArm(from + index, look) }));
  }, [restArm, stop, look]);
  const mast = craneMast(look);
  const trolley = craneTrolley(look);
  const cable = craneCable(look);
  const hooks = [0, 1, 2, 3].map((layers) => craneHook(layers, look));
  const pallets = [0, 1, 2, 3].map((layers) => cranePallet(layers, look));

  const present = gift === undefined ? null : craneGift(gift, look);

  // De giek hangt op het midden van de mast; dat is het hoogste van de hele werf.
  const top = Math.max(building.h, ...arms.map(({ part }) => rowTop(cx - 1, cy - 1, z) + part.ay));
  const mastAt = place(mast, cx - 1, cy - 1, 0);
  const mastClip = rowTop(cx - 1, cy - 1, z - 1) - mastAt.bottom;
  const roofSpot = spotOf(stop[0], stop[1]);
  const supplySpot = spotOf(restArm, restR);

  return (
    <View
      style={{ width, height: top * scale }}
      accessible={Boolean(label)}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
    >
      {/* Achteraan: de mast, de pallet die klaarstaat, en de haak zolang ze daar laag hangt. */}
      <View style={[styles.clip, { left: mastAt.left * scale, bottom: mastAt.bottom * scale, width: mast.w * scale, height: mastClip * scale }]}>
        <PartImage part={mast} scale={scale} style={{ left: 0, bottom: 0 }} />
      </View>
      <Shown pose={pose} field="supply" equals={1}>
        {present ? (
          <Placed part={present} scale={scale} x={supplySpot.x - 2} y={supplySpot.y - 2} z={GROUND} />
        ) : (
          <Placed part={pallets[3]} scale={scale} x={supplySpot.x - 1} y={supplySpot.y - 1} z={GROUND} />
        )}
      </Shown>
      <Hook pose={pose} under z={z} scale={scale} cable={cable} hooks={hooks} present={present} />

      <Image source={{ uri: building.uri }} style={[styles.part, { left: 0, bottom: 0, width, height: building.h * scale }]} contentFit="fill" />

      {/* Erboven: wat er op het dak ligt, de haak, de kat en de giek. */}
      {pallets.map((part, layers) => (
        <Shown key={`dak-${layers}`} pose={pose} field="roof" equals={layers}>
          {!present ? (
            <Placed part={part} scale={scale} x={roofSpot.x - 1} y={roofSpot.y - 1} z={stop[2]} />
          ) : layers > 0 ? (
            <Placed part={present} scale={scale} x={roofSpot.x - 2} y={roofSpot.y - 2} z={stop[2]} />
          ) : null}
        </Shown>
      ))}
      <Hook pose={pose} under={false} z={z} scale={scale} cable={cable} hooks={hooks} present={present} />
      <Moving pose={pose} part={trolley} scale={scale} z={z - 1} />
      {arms.map(({ index, part }) => (
        <Shown key={`giek-${index}`} pose={pose} field="arm" equals={index}>
          <Placed part={part} scale={scale} x={cx - 1} y={cy - 1} z={z} />
        </Shown>
      ))}
    </View>
  );
}

type PoseValue = DerivedValue<Pose>;

function PartImage({ part, scale, style }: { part: CranePart; scale: number; style: { left?: number; top?: number; bottom?: number } }) {
  return <Image source={{ uri: part.uri }} style={[styles.part, style, { width: part.w * scale, height: part.h * scale }]} contentFit="fill" />;
}

/** Een stuk dat stilstaat, met zijn ankerblokje op (x, y, z). */
function Placed({ part, scale, x, y, z }: { part: CranePart; scale: number; x: number; y: number; z: number }) {
  const at = place(part, x, y, z);
  return <PartImage part={part} scale={scale} style={{ left: at.left * scale, bottom: at.bottom * scale }} />;
}

/** Enkel te zien wanneer `field` van de pose gelijk is aan `equals` (een ja telt als 1). */
function Shown({
  pose,
  field,
  equals,
  children,
}: {
  pose: PoseValue;
  field: 'arm' | 'roof' | 'supply';
  equals: number;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => ({ opacity: Number(pose.value[field]) === equals ? 1 : 0 }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {children}
    </Animated.View>
  );
}

/** De kat: ze rijdt mee waar de kabel hangt. */
function Moving({ pose, part, scale, z }: { pose: PoseValue; part: CranePart; scale: number; z: number }) {
  const style = useAnimatedStyle(() => {
    const at = place(part, pose.value.x, pose.value.y, z);
    return { left: at.left * scale, bottom: at.bottom * scale };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.part, { width: part.w * scale, height: part.h * scale }, style]}>
      <Image source={{ uri: part.uri }} style={StyleSheet.absoluteFill} contentFit="fill" />
    </Animated.View>
  );
}

/**
 * De kabel en de haak, met wat eraan hangt. Er zijn er twee: een onder het gebouw, voor als ze
 * achteraan laag hangt, en een erboven; telkens is er een te zien (`under`).
 */
function Hook({
  pose,
  under,
  z,
  scale,
  cable,
  hooks,
  present,
}: {
  pose: PoseValue;
  under: boolean;
  z: number;
  scale: number;
  cable: CranePart;
  hooks: CranePart[];
  present: CranePart | null;
}) {
  const line = useAnimatedStyle(() => {
    const { x, y, hook } = pose.value;
    const bottom = rowTop(x, y, hook);
    const height = Math.max(0, rowTop(x, y, z - 3) - bottom);
    return { opacity: pose.value.under === under ? 1 : 0, left: (col(x, y) - cable.ax) * scale, bottom: bottom * scale, height: height * scale };
  });
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.clip, { width: cable.w * scale }, line]}>
        <PartImage part={cable} scale={scale} style={{ left: 0, top: 0 }} />
      </Animated.View>
      {present ? (
        <>
          <HookImage pose={pose} under={under} part={present} layers={3} scale={scale} back={1} drop={LOADED} />
          <HookImage pose={pose} under={under} part={hooks[0]} layers={null} scale={scale} />
        </>
      ) : (
        hooks.map((part, layers) => (
          <HookImage key={layers} pose={pose} under={under} part={part} layers={layers === 0 ? -1 : layers} scale={scale} />
        ))
      )}
    </>
  );
}

/** `layers`: bij welke lading dit beeld hoort, of `null` voor altijd. `back` en `drop`: hoeveel blokjes achter en onder de haak het hangt. */
function HookImage({
  pose,
  under,
  part,
  layers,
  scale,
  back = 0,
  drop = 0,
}: {
  pose: PoseValue;
  under: boolean;
  part: CranePart;
  layers: number | null;
  scale: number;
  back?: number;
  drop?: number;
}) {
  const style = useAnimatedStyle(() => {
    const { x, y, hook, load } = pose.value;
    const at = place(part, x - back, y - back, hook - drop);
    return { opacity: pose.value.under === under && (layers === null || load === layers) ? 1 : 0, left: at.left * scale, bottom: at.bottom * scale };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.part, { width: part.w * scale, height: part.h * scale }, style]}>
      <Image source={{ uri: part.uri }} style={StyleSheet.absoluteFill} contentFit="fill" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  part: { position: 'absolute' },
  clip: { position: 'absolute', overflow: 'hidden' },
});
