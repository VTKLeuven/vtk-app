import * as Haptics from 'expo-haptics';
import { memo, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Glide } from '../wereld/Glide';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import { C, L, R, shade, T } from '../wereld/svg';
import { useStopwatch } from './common';
import type { GameProps } from './types';

const SIZE = 3;
const EMPTY = 0;
const SOLVED = [1, 2, 3, 4, 5, 6, 7, 8, EMPTY];

function neighbours(index: number): number[] {
  const x = index % SIZE;
  const y = Math.floor(index / SIZE);
  const out: number[] = [];
  if (y > 0) out.push(index - SIZE);
  if (y < SIZE - 1) out.push(index + SIZE);
  if (x > 0) out.push(index - 1);
  if (x < SIZE - 1) out.push(index + 1);
  return out;
}

const isSolved = (tiles: number[]) => tiles.every((tile, index) => tile === SOLVED[index]);

/**
 * Magazijn: schuif de kisten tot ze van 1 tot 8 staan, met het lege vak
 * rechtsonder. Het zaadje schuift vanuit de oplossing een paar honderd keer
 * willekeurig, dus elke opstelling is op te lossen. Je tijd telt.
 */
export function Magazijn({ seed, onDone }: GameProps) {
  const start = useMemo(() => {
    const rng = makeRng(seed);
    let tiles = [...SOLVED];
    let blank = tiles.indexOf(EMPTY);
    let previous = -1;
    for (let step = 0; step < 200 || isSolved(tiles); step += 1) {
      const options = neighbours(blank).filter((cell) => cell !== previous);
      const cell = rng.pick(options);
      tiles = [...tiles];
      [tiles[blank], tiles[cell]] = [tiles[cell], tiles[blank]];
      previous = blank;
      blank = cell;
    }
    return tiles;
  }, [seed]);
  const [tiles, setTiles] = useState(start);
  const [moves, setMoves] = useState(0);
  const watch = useStopwatch();
  const done = useRef(false);

  const slide = (index: number) => {
    if (done.current) return;
    const blank = tiles.indexOf(EMPTY);
    if (!neighbours(blank).includes(index)) return;
    const next = [...tiles];
    [next[blank], next[index]] = [next[index], next[blank]];
    setTiles(next);
    setMoves((value) => value + 1);
    void Haptics.selectionAsync();
    if (isSolved(next)) {
      done.current = true;
      const time = watch.stop();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setTimeout(() => onDone(time), 600);
    }
  };

  return (
    <Stage
      world={WORLDS.magazijn}
      bleed
      hud={
        <Hud>
          <HudClock elapsed={watch.elapsed} />
          <HudInfo>{t(`${moves} keer geschoven`, `${moves} moves`)}</HudInfo>
        </Hud>
      }
    >
      <Measure style={styles.scene}>
        {(w, h) => {
          const side = Math.min(w - 24, h - 90, 480);
          const inner = side - EDGE * 2;
          const cell = inner / SIZE;
          const rest = h - side - 70;
          return (
            <>
              <Text style={[styles.note, { marginTop: 12 + Math.max(0, rest - 130) * 0.3 }]}>
                {t('Van 1 tot 8, het lege vak rechtsonder', '1 to 8, with the gap at the bottom right')}
              </Text>
              <View style={[styles.floor, { width: side, height: side }]}>
                <Hazard side={side} />
                <View style={{ width: inner, height: inner }}>
                  {/* Een vaste volgorde per kist: zo schuift ze naar haar nieuwe vak. */}
                  {SOLVED.filter((tile) => tile !== EMPTY).map((tile) => {
                    const index = tiles.indexOf(tile);
                    return (
                      <Glide key={tile} x={(index % SIZE) * cell} y={Math.floor(index / SIZE) * cell} w={cell} h={cell}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t(`Kist ${tile}`, `Crate ${tile}`)}
                          onPress={() => slide(index)}
                          style={({ pressed }) => [styles.crate, pressed && styles.pressed]}
                        >
                          <Crate tile={tile} size={cell - 6} home={tile === SOLVED[index]} />
                        </Pressable>
                      </Glide>
                    );
                  })}
                </View>
              </View>
              {rest > 120 ? <Forklift w={w} /> : null}
            </>
          );
        }}
      </Measure>
    </Stage>
  );
}

/** De gele en zwarte rand rond het vak op de vloer. */
const EDGE = 14;

const Hazard = memo(function Hazard({ side }: { side: number }) {
  const stripes = Array.from({ length: Math.ceil(side / 14) + 2 }, (_, index) => `M${index * 28 - side},${side} L${index * 28},0 h14 L${index * 28 - side + 14},${side}z`);
  return (
    <Svg width={side} height={side} style={StyleSheet.absoluteFill}>
      <R x={0} y={0} w={side} h={side} c="#1D2742" />
      <Path d={stripes.join(' ')} fill="#FFD23F" />
      <R x={EDGE - 4} y={EDGE - 4} w={side - EDGE * 2 + 8} h={side - EDGE * 2 + 8} c="#4F5968" r={6} />
    </Svg>
  );
});

/** Een houten kist; staat ze op haar plaats, dan is het hout warmer en krijgt ze een groen vinkje. */
const Crate = memo(function Crate({ tile, size, home }: { tile: number; size: number; home: boolean }) {
  const wood = home ? '#E8A93E' : '#D09A5E';
  const light = shade(wood, 0.28);
  const dark = shade(wood, -0.2);
  return (
    <Svg width={size} height={size} viewBox="0 0 112 112">
      <R x={0} y={6} w={112} h={106} c="#5E3A1A" r={7} />
      <R x={0} y={0} w={112} h={106} c={wood} r={7} />
      {[27, 53, 79].map((y) => (
        <L key={y} x1={12} y1={y} x2={100} y2={y} c={shade(wood, -0.13)} w={3} />
      ))}
      <R x={0} y={91} w={112} h={15} c={dark} r={6} />
      <R x={0} y={0} w={15} h={106} c={shade(wood, 0.12)} r={6} />
      <R x={97} y={0} w={15} h={106} c={dark} r={6} />
      <R x={0} y={0} w={112} h={15} c={light} r={6} />
      {[7.5, 104.5].map((x) => [7.5, 98.5].map((y) => <C key={`${x}:${y}`} x={x} y={y} r={3} c="#6B4524" />))}
      <T x={56} y={76} s={64} c="#3E2410">
        {String(tile)}
      </T>
      {home ? (
        <>
          <C x={92} y={24} r={12} c="#1C8A57" />
          <Path d="M86.5,24 l4,4 l7,-8" fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : null}
    </Svg>
  );
});

const Forklift = memo(function Forklift({ w }: { w: number }) {
  const x = w / 2 - 88;
  return (
    <Svg width={w} height={150} style={styles.forklift}>
      <R x={-400} y={124} w={w + 800} h={30} c="#5C6675" />
      <R x={-400} y={124} w={w + 800} h={7} c="#FFD23F" />
      <R x={x + 116} y={62} w={50} h={48} c="#D09A5E" r={4} />
      <R x={x + 116} y={62} w={50} h={9} c="#E4B47C" r={4} />
      <R x={x + 104} y={6} w={8} h={112} c="#1D2742" r={2} />
      <R x={x + 104} y={110} w={66} h={6} c="#1D2742" r={2} />
      <Path d={`M${x + 28},62 V12 H${x + 72} L${x + 90},66`} fill="none" stroke="#1D2742" strokeWidth={7} strokeLinejoin="round" />
      <R x={x + 34} y={50} w={34} h={16} c="#1D2742" r={6} />
      <R x={x} y={62} w={96} h={48} c="#FFB01F" r={10} />
      <R x={x} y={97} w={96} h={13} c="#C97F0A" r={6} />
      {[22, 76].map((dx) => (
        <G key={dx}>
          <C x={x + dx} y={111} r={16} c="#1D2742" />
          <C x={x + dx} y={111} r={7} c="#C9D2DC" />
        </G>
      ))}
    </Svg>
  );
});

const styles = StyleSheet.create({
  scene: { justifyContent: 'flex-start' },
  note: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 22, color: '#1D2742', textAlign: 'center', marginBottom: 14 },
  floor: { borderRadius: 16, overflow: 'hidden', padding: EDGE },
  crate: { flex: 1, padding: 3 },
  pressed: { opacity: 0.85 },
  forklift: { position: 'absolute', bottom: 0 },
});
