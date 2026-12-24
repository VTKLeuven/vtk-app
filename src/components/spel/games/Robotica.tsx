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
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { FIX_NAMES, makeRounds, pointsFor, ROUNDS, runFor, SCENARIO_TEXT, type QuizRound } from '../../../spel/robotica';
import { DT, type FixId, type Run } from '../../../spel/roboticaSim';
import { FONTS, PIXEL, PLAY } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Key } from '../wereld/Key';
import { useKeyHeight } from '../wereld/Stage';
import { LAB_KEY, LAB_KEY_MAIN, LabChip, LabFrame } from './RoboticaFrame';
import { PAUSE, SPEED } from './RoboticaParts';
import { Scene, SCENE_TILES, Scope } from './RoboticaScenes';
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

  const hud = (
    <Hud>
      <View style={styles.dots} accessible accessibilityLabel={t(`Ronde ${index + 1} van ${ROUNDS}`, `Round ${index + 1} of ${ROUNDS}`)}>
        {rounds.map((entry, at) => {
          const result = results[at];
          return (
            <View
              key={at}
              style={[
                styles.dot,
                entry.kind === 'tune' && styles.dotTune,
                entry.kind !== 'tune' && entry.kind !== 'quiz' && styles.dotPlay,
                at === index && styles.dotNow,
                result != null && (result > 0 ? styles.dotGood : styles.dotBad),
              ]}
            />
          );
        })}
      </View>
      <HudScore value={score} unit={t('punten', 'points')} />
    </Hud>
  );

  return round.kind === 'quiz' ? (
    <QuizRoundView key={index} round={round} hud={hud} last={last} onScore={record} onNext={next} />
  ) : round.kind === 'tune' ? (
    <TuneRoundView key={index} round={round} hud={hud} last={last} onScore={record} onNext={next} />
  ) : (
    <PlayRoundView key={index} round={round} hud={hud} last={last} onScore={record} onNext={next} />
  );
}

type Step = 'fault' | 'test' | 'done';

function QuizRoundView({
  round,
  hud,
  last,
  onScore,
  onNext,
}: {
  round: QuizRound;
  hud: ReactNode;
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

  const keyHeight = useKeyHeight(74, 58);
  return (
    <LabFrame
      hud={hud}
      tile={PIXEL.tiles[SCENE_TILES[run.scene]]}
      chip={
        <LabChip fault={stage === 'fault'} icon={stage === 'fault' ? <X size={14} color="#FFFFFF" strokeWidth={3} /> : <Play size={12} color={PLAY.accent} fill={PLAY.accent} />}>
          {stage === 'fault' ? text.robot : t(`Met ${FIX_NAMES[shownFix!]}`, `With ${FIX_NAMES[shownFix!]}`)}
        </LabChip>
      }
      scene={(width, stripH) => (
        <Shaker trigger={stage === 'done' && !correct && !replay ? 1 : 0}>
          <Film
            key={stage === 'fault' ? 'fout' : shownFix}
            run={run}
            base={shownFix ? fault : null}
            loop={stage === 'fault'}
            onEnd={onEnd}
            width={width}
            stripH={stripH}
            skip={skip}
            labels={text.scope}
          />
          {stage === 'test' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Doorspoelen naar het einde', 'Skip to the end')}
              onPress={() => skip.current?.()}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          {stage === 'done' ? <Verdict key={String(replay)} good={replay ? true : correct} points={replay ? null : gained} last={last} onNext={onNext} width={width} stripH={stripH} /> : null}
        </Shaker>
      )}
    >
      <View style={styles.text}>
        {stage === 'done' && why ? (
          <>
            <Text style={styles.why} accessibilityLiveRegion="polite">
              {why}
            </Text>
            {!correct && !replay ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setReplay(true)} style={styles.replay}>
                <Play size={14} color={PLAY.accent} fill={PLAY.accent} />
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
          const testing = stage === 'test' && isPicked;
          return (
            <Key
              key={fix}
              label={FIX_NAMES[fix]}
              tone={testing ? LAB_KEY_MAIN : LAB_KEY}
              height={keyHeight}
              selected={isPicked}
              disabled={stage !== 'fault'}
              onPress={() => choose(option)}
              state={reveal && isAnswer ? 'good' : reveal && isPicked ? 'bad' : undefined}
              style={[styles.option, ((reveal && !isAnswer && !isPicked) || (stage === 'test' && !isPicked)) && styles.optionDim]}
            >
              <View style={styles.optionRow}>
                <View style={[styles.optionIcon, (testing || (reveal && (isAnswer || isPicked))) && styles.optionIconOn]}>
                  {reveal && isAnswer ? <Check size={20} color="#17734A" strokeWidth={3} /> : reveal && isPicked ? <X size={20} color="#B3261E" strokeWidth={3} /> : <Icon size={20} color={PIXEL.navy} strokeWidth={2.4} />}
                </View>
                <Text style={styles.optionText} numberOfLines={2} adjustsFontSizeToFit>
                  {FIX_NAMES[fix].replace('Laagdoorlaatfilter', 'Laagdoorlaat-\nfilter').replace('Bewegingsprofiel', 'Bewegings-\nprofiel')}
                </Text>
              </View>
            </Key>
          );
        })}
      </View>
    </LabFrame>
  );
}

/** Speelt een simulatie af: in een lus (de fout) of één keer (een ingreep). */
function Film({
  run,
  base,
  loop,
  onEnd,
  width,
  stripH,
  skip,
  labels,
}: {
  run: Run;
  base: Run | null;
  loop: boolean;
  onEnd: () => void;
  width: number;
  stripH: number;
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
      <Scope run={run} k={clock.k} width={width} height={stripH} labels={labels} />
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
  dots: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 3, backgroundColor: PLAY.hudTrack },
  dotTune: { width: 11, height: 11, borderRadius: 2, transform: [{ rotate: '45deg' }] },
  dotPlay: { borderRadius: 6 },
  dotNow: { backgroundColor: PLAY.accent },
  dotGood: { backgroundColor: PLAY.good },
  dotBad: { backgroundColor: PLAY.bad },
  text: { minHeight: 90, gap: 5 },
  symptom: { fontFamily: FONTS.semibold, fontSize: 15.5, lineHeight: 21, color: '#FFFFFF' },
  ask: { fontFamily: FONTS.semibold, fontSize: 14, color: PLAY.accent },
  why: { fontFamily: FONTS.medium, fontSize: 14.5, lineHeight: 19.5, color: '#FFFFFF' },
  replay: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 2 },
  replayText: { fontFamily: FONTS.bold, fontSize: 14.5, color: PLAY.accent, textDecorationLine: 'underline' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  option: { flexBasis: '46%', flexGrow: 1 },
  optionDim: { opacity: 0.45 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', paddingHorizontal: 3 },
  optionIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: PLAY.accent, alignItems: 'center', justifyContent: 'center' },
  optionIconOn: { backgroundColor: '#FFFFFF' },
  optionText: { flex: 1, fontFamily: FONTS.bold, fontSize: 14.5, lineHeight: 18, color: '#0E1A36' },
});
