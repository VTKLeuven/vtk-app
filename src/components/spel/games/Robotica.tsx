import * as Haptics from 'expo-haptics';
import {
  Activity,
  Camera,
  Check,
  ChevronsUp,
  Compass,
  Crosshair,
  Disc3,
  FastForward,
  Funnel,
  Gauge,
  Play,
  ShieldCheck,
  Sigma,
  SlidersHorizontal,
  Spline,
  Timer,
  Waves,
  X,
  Zap,
  ZoomIn,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { t } from '../../../i18n';
import { FIX_NAMES, makeRounds, pointsFor, ROUNDS, runFor, SCENARIO_TEXT, type QuizRound } from '../../../spel/robotica';
import { DT, type FixId, type Run } from '../../../spel/roboticaSim';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING } from '../../../theme/tokens';
import { PAUSE, SPEED } from './RoboticaParts';
import { Scene, SCENE_H, SCENE_TILES, SCENE_W, Scope, SCOPE_H } from './RoboticaScenes';
import { PlayRoundView } from './RoboticaPlay';
import { TuneRoundView } from './RoboticaTune';
import { Verdict } from './RoboticaVerdict';
import type { GameProps } from './types';

/**
 * Robotdokter: acht rondes. In een opgave doet een robot iets mis: eerst zie je de
 * fout in een lus, met de oscilloscoop eronder; dan kies je een van vier ingrepen,
 * en de simulatie speelt opnieuw met jouw keuze. Twee keer stel je zelf af met
 * schuifjes (`RoboticaTune.tsx`), en drie keer ben je zelf de robot
 * (`RoboticaPlay.tsx`). Zie `src/spel/robotica.ts`.
 */

const FIX_ICONS: Record<FixId, LucideIcon> = {
  pid: SlidersHorizontal,
  d: Activity,
  i: Sigma,
  antiwindup: ShieldCheck,
  kalman: Waves,
  imu: Compass,
  vo: Camera,
  encoder: Disc3,
  current: Zap,
  poles: Crosshair,
  kp: ChevronsUp,
  ki: ChevronsUp,
  kd: ChevronsUp,
  resolution: ZoomIn,
  faster: Gauge,
  profile: Spline,
  filter: Funnel,
  rate: Timer,
  feedforward: FastForward,
};

export function Robotica({ seed, onDone }: GameProps) {
  const rounds = useMemo(() => makeRounds(seed), [seed]);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<(number | null)[]>([]);
  const [width, setWidth] = useState(0);
  const finished = useRef(false);

  const round = rounds[index];
  const score = results.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  const last = index + 1 >= rounds.length;

  const record = (points: number) =>
    setResults((current) => {
      const next = [...current];
      next[index] = points;
      return next;
    });

  const next = () => {
    if (last) {
      if (finished.current) return;
      finished.current = true;
      onDone(score);
      return;
    }
    setIndex(index + 1);
  };

  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);

  return (
    <View style={styles.root} onLayout={onLayout}>
      <View style={styles.status}>
        <Text style={styles.round}>{t(`Ronde ${index + 1} van ${ROUNDS}`, `Round ${index + 1} of ${ROUNDS}`)}</Text>
        <View style={styles.dots} accessible={false}>
          {rounds.map((entry, at) => (
            <View
              key={at}
              style={[
                styles.dot,
                entry.kind === 'tune' && styles.dotTune,
                entry.kind !== 'tune' && entry.kind !== 'quiz' && styles.dotPlay,
                at === index && styles.dotNow,
                results[at] != null && ((results[at] ?? 0) > 0 ? styles.dotGood : styles.dotBad),
              ]}
            />
          ))}
        </View>
        <Text style={styles.score} accessibilityLabel={t(`${score} punten`, `${score} points`)}>
          {score}
        </Text>
      </View>
      {round.kind === 'quiz' ? (
        <QuizRoundView key={index} round={round} width={width} last={last} onScore={record} onNext={next} />
      ) : round.kind === 'tune' ? (
        <TuneRoundView key={index} round={round} width={width} last={last} onScore={record} onNext={next} />
      ) : (
        <PlayRoundView key={index} round={round} width={width} last={last} onScore={record} onNext={next} />
      )}
    </View>
  );
}

type Step = 'fault' | 'test' | 'done';

function QuizRoundView({
  round,
  width,
  last,
  onScore,
  onNext,
}: {
  round: QuizRound;
  width: number;
  last: boolean;
  onScore: (points: number) => void;
  onNext: () => void;
}) {
  const [stage, setStage] = useState<Step>('fault');
  const [picked, setPicked] = useState<number | null>(null);
  // Na een fout antwoord kan je de juiste oplossing laten spelen.
  const [replay, setReplay] = useState(false);
  const [gained, setGained] = useState(0);
  // Wanneer de opgave verscheen, voor de snelheidsbonus.
  const shownAt = useRef(0);
  const skip = useRef<(() => void) | null>(null);

  useEffect(() => {
    shownAt.current = Date.now();
  }, []);

  const text = SCENARIO_TEXT[round.scenario];
  const fault = runFor(round.scenario, null);
  const pickedFix = picked !== null ? round.options[picked] : null;
  const correctFix = round.options[round.answer];
  const shownFix = replay ? correctFix : stage === 'fault' ? null : pickedFix;
  const run = shownFix ? runFor(round.scenario, shownFix) : fault;
  const correct = picked === round.answer;

  const choose = (option: number) => {
    if (stage !== 'fault') return;
    void Haptics.selectionAsync();
    setPicked(option);
    setStage('test');
  };

  const onEnd = () => {
    if (stage !== 'test' || picked === null) return;
    const ms = Date.now() - shownAt.current;
    const good = picked === round.answer;
    const points = pointsFor(good, ms);
    setGained(points);
    onScore(points);
    setStage('done');
    void Haptics.notificationAsync(good ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  };

  const why = shownFix ? text.why[shownFix] : null;

  return (
    <>
      <Shaker trigger={stage === 'done' && !correct && !replay ? 1 : 0}>
        <View style={[styles.card, { backgroundColor: PIXEL.tiles[SCENE_TILES[run.scene]] }]}>
          {width ? (
            <Stage
              key={stage === 'fault' ? 'fout' : shownFix}
              run={run}
              base={shownFix ? fault : null}
              loop={stage === 'fault'}
              onEnd={onEnd}
              width={width}
              skip={skip}
              labels={text.scope}
            />
          ) : (
            <View style={{ height: (SCENE_H / SCENE_W) * 320 + SCOPE_H }} />
          )}
          {stage === 'test' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Doorspoelen naar het einde', 'Skip to the end')}
              onPress={() => skip.current?.()}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <View style={styles.chipRow} pointerEvents="none">
            <View style={[styles.chip, stage === 'fault' ? styles.chipFault : styles.chipFix]}>
              {stage === 'fault' ? <X size={12} color={PIXEL.white} strokeWidth={3} /> : <Play size={11} color={PIXEL.yellow} fill={PIXEL.yellow} />}
              <Text style={styles.chipText} numberOfLines={1}>
                {stage === 'fault' ? text.robot : t(`Met ${FIX_NAMES[shownFix!]}`, `With ${FIX_NAMES[shownFix!]}`)}
              </Text>
            </View>
          </View>
          {stage === 'done' ? <Verdict key={String(replay)} good={replay ? true : correct} points={replay ? null : gained} last={last} onNext={onNext} width={width} /> : null}
        </View>
      </Shaker>

      <View style={styles.text}>
        {stage === 'done' && why ? (
          <>
            <Text style={styles.why} accessibilityLiveRegion="polite">
              {why}
            </Text>
            {!correct && !replay ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setReplay(true)} style={styles.replay}>
                <Play size={13} color={COLORS.strong} fill={COLORS.strong} />
                <Text style={styles.replayText}>{t(`Bekijk ${FIX_NAMES[correctFix]}`, `Watch ${FIX_NAMES[correctFix]}`)}</Text>
              </Pressable>
            ) : null}
          </>
        ) : (
          <>
            <Text style={styles.symptom}>{text.symptom}</Text>
            <Text style={styles.ask}>
              {stage === 'test' ? t('Testen... tik op het beeld om door te spoelen', 'Testing... tap the picture to skip ahead') : t('Wat lost het op?', 'What fixes it?')}
            </Text>
          </>
        )}
      </View>

      <View style={styles.options}>
        {round.options.map((fix, option) => {
          const Icon = FIX_ICONS[fix];
          const isAnswer = option === round.answer;
          const isPicked = option === picked;
          const reveal = stage === 'done';
          return (
            <Pressable
              key={fix}
              accessibilityRole="button"
              accessibilityLabel={FIX_NAMES[fix]}
              accessibilityState={{ disabled: stage !== 'fault', selected: isPicked }}
              disabled={stage !== 'fault'}
              onPress={() => choose(option)}
              style={({ pressed }) => [
                styles.option,
                pressed && styles.optionPressed,
                stage === 'test' && isPicked && styles.optionTesting,
                reveal && isAnswer && styles.optionRight,
                reveal && isPicked && !isAnswer && styles.optionWrong,
                reveal && !isAnswer && !isPicked && styles.optionDim,
                stage === 'test' && !isPicked && styles.optionDim,
              ]}
            >
              <View
                style={[
                  styles.optionIcon,
                  stage === 'test' && isPicked && styles.optionIconTesting,
                  reveal && isAnswer && { backgroundColor: PIXEL.green },
                  reveal && isPicked && !isAnswer && { backgroundColor: PIXEL.red },
                ]}
              >
                {reveal && isAnswer ? (
                  <Check size={16} color={PIXEL.white} strokeWidth={3} />
                ) : reveal && isPicked ? (
                  <X size={16} color={PIXEL.white} strokeWidth={3} />
                ) : (
                  <Icon size={16} color={stage === 'test' && isPicked ? PIXEL.navy : PIXEL.ink} />
                )}
              </View>
              <Text
                style={[styles.optionText, reveal && (isAnswer || isPicked) && styles.optionTextOnTile, stage === 'test' && isPicked && styles.optionTextTesting]}
                numberOfLines={2}
                adjustsFontSizeToFit
              >
                {FIX_NAMES[fix]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

/** Speelt een simulatie af: in een lus (de fout) of één keer (een ingreep). */
function Stage({
  run,
  base,
  loop,
  onEnd,
  width,
  skip,
  labels,
}: {
  run: Run;
  base: Run | null;
  loop: boolean;
  onEnd: () => void;
  width: number;
  skip: React.RefObject<(() => void) | null>;
  labels: { actual: string; estimate?: string; target?: string; limit?: string };
}) {
  const [clock, setClock] = useState({ k: 0, time: 0 });
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    onEndRef.current = onEnd;
  }, [onEnd]);

  useEffect(() => {
    const duration = ((run.samples - 1) * DT) / SPEED;
    let start = Date.now();
    let last = 0;
    let ended = false;
    let frame = 0;
    skip.current = () => {
      if (!ended) start = Math.min(start, Date.now() - duration * 1000);
    };
    const tick = () => {
      const now = Date.now();
      const elapsed = (now - start) / 1000;
      // Hoogstens 30 beelden per seconde: genoeg voor het oog, zuinig voor de batterij.
      if (now - last >= 32) {
        last = now;
        const time = loop ? elapsed % (duration + PAUSE) : elapsed;
        const k = Math.min(run.samples - 1, Math.round((time * SPEED) / DT));
        setClock({ k, time });
        if (!loop && !ended && elapsed >= duration) {
          ended = true;
          onEndRef.current();
        }
      }
      // Na het einde draait het nog even door (propellers, rimpels), dan stopt het.
      if (loop || elapsed < duration + 6) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      skip.current = null;
    };
  }, [run, loop, skip]);

  return (
    <View>
      <Scene run={run} k={clock.k} time={clock.time} base={base} width={width} />
      <Scope run={run} k={clock.k} width={width} labels={labels} />
    </View>
  );
}

/** Schudt even als het mislukt. */
function Shaker({ trigger, children }: { trigger: number; children: React.ReactNode }) {
  const [shake] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!trigger) return;
    shake.setValue(0);
    Animated.timing(shake, { toValue: 1, duration: 420, easing: Easing.linear, useNativeDriver: true }).start();
  }, [trigger, shake]);
  const translateX = shake.interpolate({ inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1], outputRange: [0, 9, -8, 6, -3, 0] });
  return <Animated.View style={{ transform: [{ translateX }] }}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  root: { gap: SPACING.sm + 2 },
  status: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  round: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.muted },
  dots: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 2, backgroundColor: COLORS.wash },
  dotTune: { borderRadius: 1, transform: [{ rotate: '45deg' }] },
  dotPlay: { borderRadius: 4 },
  dotNow: { backgroundColor: COLORS.strong },
  dotGood: { backgroundColor: PIXEL.green },
  dotBad: { backgroundColor: PIXEL.red },
  score: { fontFamily: FONTS.bold, fontSize: 24, color: COLORS.strong, minWidth: 48, textAlign: 'right', fontVariant: ['tabular-nums'] },
  card: { borderRadius: 22, overflow: 'hidden' },
  chipRow: { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: RADIUS.pill, maxWidth: '70%' },
  chipFault: { backgroundColor: PIXEL.red },
  chipFix: { backgroundColor: PIXEL.navy },
  chipText: { fontFamily: FONTS.bold, fontSize: 12, color: PIXEL.white },
  text: { minHeight: 62, gap: 3 },
  symptom: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  ask: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.muted },
  why: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19, color: COLORS.ink },
  replay: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 },
  replayText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong, textDecorationLine: 'underline' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  option: {
    flexBasis: '48%',
    flexGrow: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: COLORS.raised,
    borderWidth: 1,
    borderColor: COLORS.line2,
  },
  optionPressed: { backgroundColor: COLORS.wash },
  optionTesting: { backgroundColor: PIXEL.navy, borderColor: PIXEL.navy },
  optionRight: { backgroundColor: PIXEL.tiles.mint, borderColor: PIXEL.green, borderWidth: 2 },
  optionWrong: { backgroundColor: PIXEL.tiles.rose, borderColor: PIXEL.red, borderWidth: 2 },
  optionDim: { opacity: 0.45 },
  optionIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: PIXEL.tiles.yellow, alignItems: 'center', justifyContent: 'center' },
  optionIconTesting: { backgroundColor: PIXEL.yellow },
  optionText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  optionTextOnTile: { color: PIXEL.ink },
  optionTextTesting: { color: PIXEL.white },
});
