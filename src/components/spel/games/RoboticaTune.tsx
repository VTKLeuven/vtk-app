import * as Haptics from 'expo-haptics';
import { Check, Flag, SlidersHorizontal, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { formatValue, TUNE_TEXT, tunePoints, type TuneRound } from '../../../spel/robotica';
import { DT, type Run } from '../../../spel/roboticaSim';
import { TUNINGS, tuneFor } from '../../../spel/roboticaTuning';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING } from '../../../theme/tokens';
import { PAUSE, SPEED } from './RoboticaParts';
import { Scene, SCENE_H, SCENE_TILES, SCENE_W, Scope, SCOPE_H } from './RoboticaScenes';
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
  width,
  last,
  onScore,
  onNext,
}: {
  round: TuneRound;
  width: number;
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
    <>
      <View style={[styles.card, { backgroundColor: PIXEL.tiles[SCENE_TILES[result.run.scene]] }]}>
        {width ? <TuneStage run={result.run} restart={restart} width={width} labels={text.scope} /> : <View style={{ height: (SCENE_H / SCENE_W) * 320 + SCOPE_H }} />}
        <View style={styles.chipRow} pointerEvents="box-none">
          <View style={styles.chip} pointerEvents="none">
            <SlidersHorizontal size={12} color={PIXEL.yellow} strokeWidth={2.5} />
            <Text style={styles.chipText}>{t('Zelf afstellen', 'Tune it')}</Text>
          </View>
          {stage === 'tune' ? (
            <Pressable
              accessibilityRole="button"
              onPress={submit}
              hitSlop={6}
              style={({ pressed }) => [styles.submit, result.pass ? styles.submitReady : styles.submitQuit, pressed && styles.submitPressed]}
            >
              {result.pass ? <Check size={14} color={PIXEL.ink} strokeWidth={3} /> : <Flag size={13} color={PIXEL.ink} strokeWidth={2.5} />}
              <Text style={styles.submitText}>{result.pass ? t('Inleveren', 'Submit') : t('Opgeven', 'Give up')}</Text>
            </Pressable>
          ) : null}
        </View>
        {stage === 'done' ? (
          <Verdict
            good={!gaveUp}
            points={gaveUp ? null : gained}
            last={last}
            onNext={onNext}
            width={width}
            title={gaveUp ? t('Zo kan het', 'This works') : t('Afgesteld!', 'Tuned!')}
          />
        ) : null}
      </View>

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
    </>
  );
}

/** Speelt de huidige afstelling in een lus; loslaten begint ze opnieuw. */
function TuneStage({ run, restart, width, labels }: { run: Run; restart: number; width: number; labels: { actual: string; target?: string; limit?: string } }) {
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
      <Scope run={run} k={clock.k} width={width} labels={labels} full />
    </View>
  );
}

const THUMB = 22;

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
        style={styles.track}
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
              <View key={step} pointerEvents="none" style={[styles.tick, { left: THUMB / 2 - 1.5 + (step / Math.max(1, last)) * (width - THUMB) }]} />
            ))
          : null}
        <View pointerEvents="none" style={[styles.thumb, { left: fraction * Math.max(0, width - THUMB) }]} />
      </View>
      <Text style={styles.sliderValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, overflow: 'hidden' },
  chipRow: { position: 'absolute', top: 8, left: 8, right: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: PIXEL.navy },
  chipText: { fontFamily: FONTS.bold, fontSize: 12, color: PIXEL.yellow },
  submit: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: RADIUS.pill, borderWidth: 2, borderColor: PIXEL.ink },
  submitReady: { backgroundColor: PIXEL.yellow },
  submitQuit: { backgroundColor: PIXEL.white },
  submitPressed: { opacity: 0.8 },
  submitText: { fontFamily: FONTS.bold, fontSize: 13, color: PIXEL.ink },
  text: { gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.ink },
  task: { fontFamily: FONTS.medium, fontSize: 13.5, lineHeight: 18, color: COLORS.muted },
  goals: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 4, paddingRight: 9, paddingVertical: 3, borderRadius: RADIUS.pill },
  goalMet: { backgroundColor: PIXEL.tiles.mint },
  goalOpen: { backgroundColor: PIXEL.tiles.rose },
  goalIcon: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  goalText: { fontFamily: FONTS.semibold, fontSize: 12, color: PIXEL.ink },
  sliders: { gap: 2, marginTop: -2 },
  slider: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  sliderDone: { opacity: 0.6 },
  sliderLabel: { width: 82, fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.ink },
  track: { flex: 1, height: 36, justifyContent: 'center' },
  rail: { height: 6, borderRadius: 3, backgroundColor: COLORS.wash, overflow: 'hidden' },
  railFill: { height: 6, backgroundColor: COLORS.strong },
  tick: { position: 'absolute', top: 16.5, width: 3, height: 3, borderRadius: 1.5, backgroundColor: COLORS.muted, opacity: 0.6 },
  thumb: {
    position: 'absolute',
    top: (36 - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: COLORS.raised,
    borderWidth: 3,
    borderColor: COLORS.strong,
  },
  sliderValue: { width: 58, textAlign: 'right', fontFamily: FONTS.bold, fontSize: 13.5, color: COLORS.strong, fontVariant: ['tabular-nums'] },
});
