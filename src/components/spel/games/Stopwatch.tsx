import * as Haptics from 'expo-haptics';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G } from 'react-native-svg';

import { IS_EN, t } from '../../../i18n';
import { useScreenSize } from '../../../layout';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudInfo, HudScore } from '../wereld/Hud';
import { Key } from '../wereld/Key';
import { Measure, Stage } from '../wereld/Stage';
import { C, L, R } from '../wereld/svg';
import type { GameProps } from './types';

const ROUNDS = 3;
/** Zolang zie je de klok lopen; daarna tel je zelf. */
const VISIBLE_MS = 1000;

type Phase = 'ready' | 'running' | 'shown';

const secondsText = (ms: number) => {
  const text = (ms / 1000).toFixed(2);
  return `${IS_EN ? text : text.replace('.', ',')} s`;
};

/**
 * Stopwatch: stop de klok op de gevraagde tijd. Je ziet ze de eerste seconde
 * lopen, daarna niet meer. Drie keer; wat je er samen naast zit, is je score
 * (minder is beter). De tijden komen uit het zaadje.
 */
export function Stopwatch({ seed, onDone }: GameProps) {
  const targets = useMemo(() => {
    const rng = makeRng(seed);
    return Array.from({ length: ROUNDS }, () => rng.int(300, 900) * 10);
  }, [seed]);
  const [phase, setPhase] = useState<Phase>('ready');
  const [offs, setOffs] = useState<{ time: number; off: number }[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(0);
  const done = useRef(false);

  useEffect(() => {
    if (phase !== 'running') return;
    const timer = setInterval(() => {
      const now = Date.now() - started.current;
      setElapsed(now);
      if (now > VISIBLE_MS) clearInterval(timer);
    }, 30);
    return () => clearInterval(timer);
  }, [phase]);

  const round = offs.length;
  const target = targets[Math.min(round, ROUNDS - 1)];

  const press = () => {
    if (done.current) return;
    if (phase === 'ready') {
      started.current = Date.now();
      setElapsed(0);
      setPhase('running');
      void Haptics.selectionAsync();
      return;
    }
    if (phase === 'running') {
      const time = Date.now() - started.current;
      const all = [...offs, { time, off: Math.abs(time - target) }];
      setOffs(all);
      setPhase('shown');
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      if (all.length >= ROUNDS) {
        done.current = true;
        setTimeout(() => onDone(all.reduce((sum, entry) => sum + entry.off, 0)), 1600);
      }
      return;
    }
    setPhase('ready');
  };

  const last = offs[offs.length - 1];
  const clock = phase === 'running' ? (elapsed <= VISIBLE_MS ? secondsText(elapsed) : '?,?? s') : phase === 'shown' && last ? secondsText(last.time) : secondsText(0);
  const button = phase === 'ready' ? t('Start', 'Start') : phase === 'running' ? t('Stop', 'Stop') : round >= ROUNDS ? t('Klaar', 'Done') : t('Volgende', 'Next');
  const total = offs.reduce((sum, entry) => sum + entry.off, 0);

  const world = WORLDS.stopwatch;
  const at = Math.min(round + (phase === 'shown' ? 0 : 1), ROUNDS);
  const small = useScreenSize().height < 720;
  return (
    <Stage
      world={world}
      hud={
        <Hud>
          <HudScore value={at} unit={t(`van ${ROUNDS}`, `of ${ROUNDS}`)} label={t(`Ronde ${at} van ${ROUNDS}`, `Round ${at} of ${ROUNDS}`)} grow />
          <HudInfo>{t(`Samen ${total} ms ernaast`, `${total} ms off in total`)}</HudInfo>
        </Hud>
      }
      panel={
        <>
          <Text style={[styles.target, small && styles.targetSmall]}>{t(`Stop op ${secondsText(target)}`, `Stop at ${secondsText(target)}`)}</Text>
          <Key
            label={button}
            tone={phase === 'running' ? STOP : START}
            height={small ? 88 : 116}
            disabled={phase === 'shown' && round >= ROUNDS}
            onPressIn={press}
          >
            <Text style={[styles.button, { color: phase === 'running' ? STOP.keyInk : START.keyInk }]}>{button}</Text>
          </Key>
        </>
      }
    >
      <Measure>
        {(w, h) => (
          <View style={{ width: w, height: h }}>
            <Dial w={w} h={h} />
            <View style={[styles.face, { top: dial(w, h).cy - dial(w, h).r * 0.27 }]}>
              <Text style={[styles.clock, { fontSize: dial(w, h).r * 0.27, lineHeight: dial(w, h).r * 0.44, marginBottom: dial(w, h).r * 0.06 }]} accessibilityLiveRegion="polite">
                {clock}
              </Text>
              <Text style={[styles.off, last && last.off < 100 && styles.offGood]}>
                {phase === 'shown' && last ? t(`${last.off} ms ernaast`, `${last.off} ms off`) : ' '}
              </Text>
            </View>
          </View>
        )}
      </Measure>
    </Stage>
  );
}

const START = { key: '#FFD23F', keyInk: '#0E1A36', keyEdge: '#C9981A' };
const STOP = { key: '#0E1A36', keyInk: '#FFD23F', keyEdge: '#050B1A' };

/** Waar de stopwatch in haar vlak staat: het venster met de cijfers ligt daar precies op. */
function dial(w: number, h: number) {
  const r = Math.min(w - 40, h - 62, 460) / 2;
  return { cx: w / 2, cy: (h + 44) / 2, r };
}

/** De stopwatch zelf. Geen cijfers rondom: die zouden iets beweren wat er niet te lezen valt. */
const Dial = memo(function Dial({ w, h }: { w: number; h: number }) {
  const { cx, cy, r } = dial(w, h);
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <C x={cx} y={cy} r={r * 1.5} c="#F76B52" />
      <C x={cx} y={cy + 9} r={r} c="#A32A17" o={0.6} />
      <R x={cx - r * 0.14} y={cy - r - 26} w={r * 0.28} h={34} c="#8792A8" r={6} />
      <R x={cx - r * 0.21} y={cy - r - 42} w={r * 0.42} h={28} c="#DDE3EC" r={9} />
      <R x={cx - r * 0.21} y={cy - r - 24} w={r * 0.42} h={10} c="#A4AEBF" r={5} />
      <G rotation={40} originX={cx} originY={cy}>
        <R x={cx - 13} y={cy - r - 14} w={26} h={24} c="#8792A8" r={5} />
        <R x={cx - 19} y={cy - r - 24} w={38} h={19} c="#DDE3EC" r={7} />
      </G>
      <C x={cx} y={cy} r={r} c="#D3DAE4" />
      <C x={cx} y={cy} r={r * 0.9} c="#1D2742" />
      <C x={cx} y={cy} r={r * 0.865} c="#FFFDF6" />
      {Array.from({ length: 60 }, (_, index) => {
        const angle = (index * Math.PI) / 30;
        const [outer, inner] = [r * 0.82, r * (index % 5 === 0 ? 0.71 : 0.77)];
        return <L key={index} x1={cx + outer * Math.cos(angle)} y1={cy + outer * Math.sin(angle)} x2={cx + inner * Math.cos(angle)} y2={cy + inner * Math.sin(angle)} c="#1D2742" w={index % 5 === 0 ? 4 : 1.8} />;
      })}
      <R x={cx - r * 0.57} y={cy - r * 0.27} w={r * 1.14} h={r * 0.44} c="#1D2742" r={r * 0.1} />
    </Svg>
  );
});

const styles = StyleSheet.create({
  face: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  clock: { fontFamily: FONTS.bold, color: '#FFD23F', fontVariant: ['tabular-nums'] },
  off: { fontFamily: FONTS.bold, fontSize: 18, color: '#B3261E' },
  offGood: { color: '#17734A' },
  target: { fontFamily: FONTS.bold, fontSize: 32, lineHeight: 40, color: '#1D2742', textAlign: 'center' },
  targetSmall: { fontSize: 25, lineHeight: 30 },
  button: { fontFamily: FONTS.bold, fontSize: 38 },
});
