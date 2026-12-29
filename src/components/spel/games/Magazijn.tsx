import * as Haptics from 'expo-haptics';
import { memo, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { gevaarRand, heftruck, kist, rekken, vloer } from '../../../spel/blok/machines';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Pix, PixDoek } from '../blok/Pix';
import { Glide } from '../wereld/Glide';
import { Hud, HudClock, HudInfo } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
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
      backdrop={<PixDoek id="magazijn-rekken" maak={rekken} px={3} />}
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
              <View style={[styles.sign, { marginTop: 8 + Math.max(0, rest - 130) * 0.3 }]}>
                <Text style={styles.note}>{t('Van 1 tot 8, het lege vak rechtsonder', '1 to 8, with the gap at the bottom right')}</Text>
              </View>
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
  const n = Math.round(side / 2);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Pix id={`magazijn-rand:${n}`} maak={() => gevaarRand(n)} px={side / n} />
    </View>
  );
});

/** Een houten kist; staat ze op haar plaats, dan is het hout warmer en krijgt ze een groen vinkje. */
const Crate = memo(function Crate({ tile, size, home }: { tile: number; size: number; home: boolean }) {
  const n = Math.round(size / 2);
  return (
    <View pointerEvents="none" style={[styles.wood, { width: size, height: size }]}>
      <Pix id={`magazijn-kist:${n}:${home ? 1 : 0}`} maak={() => kist(n, home)} px={size / n} style={styles.planks} />
      <Text style={[styles.number, { fontSize: size * 0.57, lineHeight: size * 0.7, marginTop: -size * 0.05 }]} allowFontScaling={false}>
        {String(tile)}
      </Text>
    </View>
  );
});

const Forklift = memo(function Forklift({ w }: { w: number }) {
  const W = Math.ceil(w / 3);
  return (
    <View pointerEvents="none" style={styles.forklift}>
      <Pix id={`magazijn-vloer:${W}`} maak={() => vloer(W, 22)} px={3} />
      <View style={styles.truck}>
        <Pix id="magazijn-truck" maak={heftruck} px={2.5} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  scene: { justifyContent: 'flex-start' },
  note: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 22, color: '#1D2742', textAlign: 'center' },
  sign: { backgroundColor: '#F4F6FA', borderRadius: 4, borderBottomWidth: 3, borderBottomColor: '#B4BCC8', paddingHorizontal: 14, paddingTop: 5, paddingBottom: 4, marginBottom: 6 },
  floor: { borderRadius: 3, overflow: 'hidden', padding: EDGE },
  crate: { flex: 1, padding: 3 },
  pressed: { opacity: 0.85 },
  wood: { alignItems: 'center', justifyContent: 'center' },
  planks: { position: 'absolute', left: 0, top: 0 },
  number: { fontFamily: FONTS.bold, color: '#3E2410', textAlign: 'center' },
  forklift: { position: 'absolute', bottom: 0, left: 0, right: 0 },
  truck: { position: 'absolute', bottom: 10, left: 0, right: 0, alignItems: 'center' },
});
