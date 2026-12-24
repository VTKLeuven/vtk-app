import * as Haptics from 'expo-haptics';
import { Check, Flag, SlidersHorizontal, X } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { formatValue, TUNE_TEXT, tunePoints, type TuneRound } from '../../../spel/robotica';
import { DT, type Run } from '../../../spel/roboticaSim';
import { TUNINGS, tuneFor } from '../../../spel/roboticaTuning';
import { useScreenSize } from '../../../layout';
import { FONTS, PIXEL, PLAY } from '../../../theme/tokens';
import { LabChip, LabFrame } from './RoboticaFrame';
import { PAUSE, SPEED } from './RoboticaParts';
import { Scene, SCENE_TILES, Scope } from './RoboticaScenes';
import { Verdict } from './RoboticaVerdict';

/**
 * Zelf afstellen in Robotdokter: schuifjes in plaats van vier keuzes. Elke stand is
 * meteen een nieuwe simulatie: de scoop tekent het hele verloop, de doelen kleuren
 * groen of rood, en laat je los, dan speelt de robot het opnieuw. Inleveren kan
 * zodra alles groen is; opgeven toont een stand die werkt. Zie `roboticaTuning.ts`.
 */

type Step = 'tune' | 'done';

export function TuneRoundView({
  round,
  hud,
  last,
  onScore,
  onNext,
}: {
  round: TuneRound;
  hud: ReactNode;
  last: boolean;
  onScore: (points: number) => void;
  onNext: () => void;
}) {
  const tuning = TUNINGS.find((entry) => entry.id === round.tuning)!;
  const text = TUNE_TEXT[round.tuning];
  const [values, setValues] = useState(() => tuning.sliders.map((slider) => slider.start));
  const [restart, setRestart] = useState(0);
  const [stage, setStage] = useState<Step>('tune');
  const [gaveUp, setGaveUp] = useState(false);
  const [gained, setGained] = useState(0);
  const result = tuneFor(tuning, values);
  const passing = useRef(result.pass);

  // Een tikje in je hand zodra alle doelen groen staan.
  useEffect(() => {
    if (result.pass && !passing.current && stage === 'tune') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    passing.current = result.pass;
  }, [result.pass, stage]);

  const setValue = (slider: number, next: number) => setValues((current) => (current[slider] === next ? current : current.map((value, index) => (index === slider ? next : value))));

  const submit = () => {
    if (stage !== 'tune') return;
    const quit = !result.pass;
    const points = tunePoints(result, quit);
    if (quit) {
      setGaveUp(true);
      setValues(tuning.sliders.map((slider) => slider.reference));
    }
    setGained(points);
    onScore(points);
    setStage('done');
    setRestart((value) => value + 1);
    void Haptics.notificationAsync(quit ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Success);
  };

  return (
    <LabFrame
      hud={hud}
      tile={PIXEL.tiles[SCENE_TILES[result.run.scene]]}
      chip={<LabChip icon={<SlidersHorizontal size={14} color={PLAY.accent} strokeWidth={2.5} />}>{t('Zelf afstellen', 'Tune it')}</LabChip>}
      corner={
        stage === 'tune' ? (
          <Pressable
            accessibilityRole="button"
            onPress={submit}
            hitSlop={6}
            style={({ pressed }) => [styles.submit, result.pass ? styles.submitReady : styles.submitQuit, pressed && styles.submitPressed]}
          >
            {result.pass ? <Check size={16} color={PIXEL.navy} strokeWidth={3} /> : <Flag size={15} color={PIXEL.navy} strokeWidth={2.5} />}
            <Text style={styles.submitText}>{result.pass ? t('Inleveren', 'Submit') : t('Opgeven', 'Give up')}</Text>
          </Pressable>
        ) : null
      }
      scene={(width, stripH) => (
        <View>
          <TuneStage run={result.run} restart={restart} width={width} stripH={stripH} labels={text.scope} />
          {stage === 'done' ? (
            <Verdict
              good={!gaveUp}
              points={gaveUp ? null : gained}
              last={last}
              onNext={onNext}
              width={width}
              stripH={stripH}
              title={gaveUp ? t('Zo kan het', 'This works') : t('Afgesteld!', 'Tuned!')}
            />
          ) : null}
        </View>
      )}
    >
      <View style={styles.text}>
        <Text style={styles.title}>{text.title}</Text>
        <Text style={styles.task} accessibilityLiveRegion="polite">
          {stage === 'done' ? text.note : text.task}
        </Text>
      </View>

      <View style={styles.goals} accessibilityLiveRegion="polite">
        {result.goals.map((goal) => (
          <View key={goal.id} style={[styles.goal, goal.met ? styles.goalMet : styles.goalOpen]}>
            <View style={[styles.goalIcon, { backgroundColor: goal.met ? PIXEL.green : PIXEL.red }]}>
              {goal.met ? <Check size={10} color={PIXEL.white} strokeWidth={4} /> : <X size={10} color={PIXEL.white} strokeWidth={4} />}
            </View>
            <Text style={styles.goalText}>{text.goals[goal.id]}</Text>
          </View>
        ))}
      </View>

      <View style={styles.sliders}>
        {tuning.sliders.map((slider, index) => (
          <TuneSlider
            key={slider.key}
            label={text.sliders[slider.key]?.label ?? slider.key}
            unit={text.sliders[slider.key]?.unit}
            values={slider.values}
            digits={slider.digits}
            index={values[index]}
            disabled={stage !== 'tune'}
            onChange={(next) => setValue(index, next)}
            onRelease={() => setRestart((value) => value + 1)}
          />
        ))}
      </View>
    </LabFrame>
  );
}

/** Speelt de huidige afstelling in een lus; loslaten begint ze opnieuw. */
function TuneStage({ run, restart, width, stripH, labels }: { run: Run; restart: number; width: number; stripH: number; labels: { actual: string; target?: string; limit?: string } }) {
  const [clock, setClock] = useState({ k: 0, time: 0 });
  const samples = run.samples;
  useEffect(() => {
    const duration = ((samples - 1) * DT) / SPEED;
    const start = Date.now();
    let last = 0;
    let frame = 0;
    const tick = () => {
      const now = Date.now();
      if (now - last >= 32) {
        last = now;
        const time = ((now - start) / 1000) % (duration + PAUSE);
        setClock({ k: Math.min(samples - 1, Math.round((time * SPEED) / DT)), time });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [samples, restart]);
  return (
    <View>
      <Scene run={run} k={clock.k} time={clock.time} base={null} width={width} />
      <Scope run={run} k={clock.k} width={width} height={stripH} labels={labels} full />
    </View>
  );
}

const THUMB = 28;

/** Een schuifje met vaste standen: slepen of tikken, met een tikje per stand. */
function TuneSlider({
  label,
  unit,
  values,
  digits,
  index,
  disabled,
  onChange,
  onRelease,
}: {
  label: string;
  unit?: string;
  values: number[];
  digits: number;
  index: number;
  disabled: boolean;
  onChange: (index: number) => void;
  onRelease: () => void;
}) {
  const [width, setWidth] = useState(0);
  const height = useScreenSize().height < 720 ? 36 : 44;
  const start = useRef({ x: 0, index: 0 });
  const last = values.length - 1;
  const set = (next: number) => {
    const clamped = Math.max(0, Math.min(last, Math.round(next)));
    if (clamped === index) return;
    void Haptics.selectionAsync();
    onChange(clamped);
  };
  const fraction = last ? index / last : 0;
  const value = `${formatValue(values[index], digits)}${unit ? ` ${unit}` : ''}`;
  return (
    <View style={[styles.slider, disabled && styles.sliderDone]}>
      <Text style={styles.sliderLabel} numberOfLines={1}>
        {label}
      </Text>
      <View
        style={[styles.track, { height }]}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: value }}
        accessibilityState={{ disabled }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          if (disabled) return;
          set(index + (event.nativeEvent.actionName === 'increment' ? 1 : -1));
          onRelease();
        }}
        onStartShouldSetResponder={() => !disabled}
        onMoveShouldSetResponder={() => !disabled}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(event) => {
          const tapped = width ? Math.round(((event.nativeEvent.locationX - THUMB / 2) / Math.max(1, width - THUMB)) * last) : index;
          start.current = { x: event.nativeEvent.pageX, index: Math.max(0, Math.min(last, tapped)) };
          set(tapped);
        }}
        onResponderMove={(event) => set(start.current.index + ((event.nativeEvent.pageX - start.current.x) / Math.max(1, width - THUMB)) * last)}
        onResponderRelease={onRelease}
        onResponderTerminate={onRelease}
      >
        <View pointerEvents="none" style={styles.rail}>
          <View style={[styles.railFill, { width: THUMB / 2 + fraction * Math.max(0, width - THUMB) }]} />
        </View>
        {width
          ? values.map((_, step) => (
              <View key={step} pointerEvents="none" style={[styles.tick, { top: height / 2 - 1.5, left: THUMB / 2 - 1.5 + (step / Math.max(1, last)) * (width - THUMB) }]} />
            ))
          : null}
        <View pointerEvents="none" style={[styles.thumb, { top: (height - THUMB) / 2, left: fraction * Math.max(0, width - THUMB) }]} />
      </View>
      <Text style={styles.sliderValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  submit: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: 18, boxShadow: '0px 3px 8px rgba(8, 14, 32, 0.25)' },
  submitReady: { backgroundColor: PLAY.accent },
  submitQuit: { backgroundColor: '#FFFFFF' },
  submitPressed: { opacity: 0.8 },
  submitText: { fontFamily: FONTS.bold, fontSize: 14, color: PIXEL.navy },
  text: { gap: 3 },
  title: { fontFamily: FONTS.bold, fontSize: 16, color: '#FFFFFF' },
  task: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19, color: '#D5DCEC' },
  goals: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 5, paddingRight: 10, paddingVertical: 4, borderRadius: 999 },
  goalMet: { backgroundColor: '#CDEFDC' },
  goalOpen: { backgroundColor: '#F8D6D2' },
  goalIcon: { width: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  goalText: { fontFamily: FONTS.semibold, fontSize: 12.5, color: PIXEL.navy },
  sliders: { gap: 2 },
  slider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sliderDone: { opacity: 0.6 },
  sliderLabel: { width: 84, fontFamily: FONTS.semibold, fontSize: 14, color: '#FFFFFF' },
  track: { flex: 1, justifyContent: 'center' },
  rail: { height: 10, borderRadius: 5, backgroundColor: '#0B1430', overflow: 'hidden' },
  railFill: { height: 10, backgroundColor: PLAY.accent },
  tick: { position: 'absolute', width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#8E9AB5' },
  thumb: {
    position: 'absolute',
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 6,
    borderColor: PLAY.accent,
    boxShadow: '0px 2px 5px rgba(0, 0, 0, 0.4)',
  },
  sliderValue: { width: 60, textAlign: 'right', fontFamily: FONTS.bold, fontSize: 14, color: PLAY.accent, fontVariant: ['tabular-nums'] },
});
