import * as Haptics from 'expo-haptics';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { t } from '../../../i18n';
import { makeRng } from '../../../spel/random';
import { FONTS, PLAY, WORLDS } from '../../../theme/tokens';
import { Hud, HudHearts, HudScore } from '../wereld/Hud';
import { Key } from '../wereld/Key';
import { Measure, Stage, useKeyHeight } from '../wereld/Stage';
import { Part, type PartKey } from '../wereld/parts';
import { C, R, shade } from '../wereld/svg';
import type { GameProps } from './types';

const PARTS: { key: PartKey; tint: string; name: string }[] = [
  { key: 'moer', tint: '#DCE6F7', name: t('Moeren', 'Nuts') },
  { key: 'vijs', tint: '#FFF3C4', name: t('Vijzen', 'Screws') },
  { key: 'chip', tint: '#D3EBD9', name: t('Chips', 'Chips') },
  { key: 'tandwiel', tint: '#FBE0CF', name: t('Tandwielen', 'Cogs') },
];

const LIVES = 3;
/** Hoogstens één tik per halve seconde, zodat lukraak tikken niet loont. De klok van het volgende onderdeel wacht zolang. */
const ANSWER_GAP_MS = 500;

/** Hoe lang je hebt voor het volgende onderdeel: eerst rustig, daarna steeds sneller. */
const timeFor = (sorted: number) => Math.max(650, 2200 - sorted * 45);

/**
 * Sorteerband: een onderdeel komt voorbij; tik op de bak waar het in hoort voor
 * de tijd op is. Fout of te laat kost een leven; na drie stopt de band. Welke
 * onderdelen in welke volgorde komen, kiest het zaadje.
 */
export function Sorteerband({ seed, onDone }: GameProps) {
  const rng = useMemo(() => makeRng(seed), [seed]);
  const bins = useMemo(() => rng.shuffle(PARTS), [rng]);
  const [part, setPart] = useState(() => rng.int(0, PARTS.length - 1));
  const [sorted, setSorted] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [left, setLeft] = useState(1);
  const [miss, setMiss] = useState(false);
  const startedAt = useRef(0);
  const done = useRef(false);
  const state = useRef({ sorted: 0, lives: LIVES });
  const lockedUntil = useRef(0);

  const next = (good: boolean, wait = 0) => {
    if (done.current) return;
    if (good) {
      state.current.sorted += 1;
      setSorted(state.current.sorted);
      void Haptics.selectionAsync();
    } else {
      state.current.lives -= 1;
      setLives(state.current.lives);
      setMiss(true);
      setTimeout(() => setMiss(false), 250);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      if (state.current.lives <= 0) {
        done.current = true;
        setTimeout(() => onDone(state.current.sorted), 500);
        return;
      }
    }
    setPart(rng.int(0, PARTS.length - 1));
    startedAt.current = Date.now() + wait;
  };

  const tap = (good: boolean) => {
    const now = Date.now();
    if (now < lockedUntil.current) return;
    lockedUntil.current = now + ANSWER_GAP_MS;
    next(good, ANSWER_GAP_MS);
  };

  // Een klok per onderdeel; loopt ze af, dan telt het als fout.
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });
  useEffect(() => {
    startedAt.current = Date.now();
    const timer = setInterval(() => {
      const fraction = 1 - (Date.now() - startedAt.current) / timeFor(state.current.sorted);
      setLeft(Math.min(1, Math.max(0, fraction)));
      if (fraction <= 0) nextRef.current(false);
    }, 50);
    return () => clearInterval(timer);
  }, []);

  const current = PARTS[part];
  const keyHeight = useKeyHeight(112, 88);
  return (
    <Stage
      world={WORLDS.sorteerband}
      flash={miss ? 'bad' : null}
      hud={
        <Hud>
          <HudScore value={sorted} unit={t('gesorteerd', 'sorted')} grow />
          <HudHearts lives={lives} of={LIVES} />
        </Hud>
      }
      panel={
        <View style={styles.bins}>
          {bins.map((bin) => (
            <Key
              key={bin.key}
              label={bin.name}
              tone={{ key: bin.tint, keyInk: '#1D2742', keyEdge: shade(bin.tint, -0.24) }}
              height={keyHeight}
              onPressIn={() => tap(bin.key === current.key)}
              style={styles.bin}
            >
              {/* De bovenrand van de bak. */}
              <View style={[styles.lip, { backgroundColor: shade(bin.tint, -0.34) }]} />
              <Part kind={bin.key} size={keyHeight * 0.5} />
              <Text style={styles.binText}>{bin.name}</Text>
            </Key>
          ))}
        </View>
      }
    >
      <Measure>
        {(w, h) => (
          <View style={{ width: w, height: h }} accessible accessibilityLabel={current.name}>
            <Belt w={w} h={h} />
            <TravellingPart kind={current.key} w={w} h={h} left={left} />
          </View>
        )}
      </Measure>
    </Stage>
  );
}

const beltTop = (h: number) => h - Math.min(118, h * 0.34);

/**
 * Het onderdeel rijdt over de band terwijl de tijd loopt: aan het einde valt het eraf. Op de
 * zijkant van de band loopt de tijd ook als balk af, want zo lees je ze uit een ooghoek.
 */
function TravellingPart({ kind, w, h, left }: { kind: PartKey; w: number; h: number; left: number }) {
  const size = Math.min(150, h * 0.42);
  const from = size * 0.62;
  const to = w - 74 - size * 0.3;
  const x = from + (to - from) * (1 - left);
  const top = beltTop(h);
  return (
    <>
      <View style={[styles.part, { left: x - size / 2, top: top - size * 0.94, width: size, height: size }]}>
        <Part kind={kind} size={size} />
      </View>
      <View style={[styles.track, { top: top + 26, width: w - 96 }]}>
        <View style={[styles.fill, { width: `${left * 100}%` }, left < 0.3 && styles.fillLow]} />
      </View>
    </>
  );
}

const Belt = memo(function Belt({ w, h }: { w: number; h: number }) {
  const top = beltTop(h);
  const end = w - 44;
  const windows = Math.max(3, Math.floor(w / 125));
  const slot = w / windows;
  const winH = Math.min(96, h * 0.24);
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      {Array.from({ length: windows }, (_, index) => (
        <G key={index}>
          <R x={index * slot + 14} y={14} w={slot - 28} h={winH} c="#2F62A3" r={8} />
          <R x={index * slot + 20} y={20} w={slot - 40} h={winH - 12} c="#CBE5F7" r={4} />
          <R x={index * slot + slot / 2 - 2.5} y={20} w={5} h={winH - 12} c="#2F62A3" />
          <R x={index * slot + 20} y={14 + winH / 2 - 2.5} w={slot - 40} h={5} c="#2F62A3" />
        </G>
      ))}
      <R x={34} y={top + 60} w={20} h={h - top - 60} c="#1D2742" />
      <R x={end - 70} y={top + 60} w={20} h={h - top - 60} c="#1D2742" />
      <R x={-40} y={top} w={end + 40} h={70} c="#1D2742" r={35} />
      <R x={-40} y={top} w={end + 40} h={17} c="#4A5679" r={8.5} />
      {Array.from({ length: Math.floor((end - 20) / 52) }, (_, index) => (
        <G key={index}>
          <C x={22 + index * 52} y={top + 51} r={13} c="#8792A8" />
          <C x={22 + index * 52} y={top + 51} r={7.5} c="#C3CBD8" />
        </G>
      ))}
      {/* De goot aan het einde. */}
      <Path d={`M${end - 6},${top + 38} H${w + 2} V${h} h-38 q0,-40 -14,-46z`} fill="#C8372D" />
      <R x={end - 6} y={top + 38} w={w - end + 8} h={10} c="#E4604F" />
    </Svg>
  );
});

const styles = StyleSheet.create({
  bins: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  bin: { flexBasis: '46%', flexGrow: 1 },
  lip: { position: 'absolute', left: 0, right: 0, top: 0, height: 9 },
  binText: { fontFamily: FONTS.bold, fontSize: 16, color: '#1D2742', marginTop: 2 },
  part: { position: 'absolute' },
  track: { position: 'absolute', left: 14, height: 9, borderRadius: 5, backgroundColor: 'rgba(255, 255, 255, 0.18)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5, backgroundColor: '#FFD23F' },
  fillLow: { backgroundColor: PLAY.bad },
});
