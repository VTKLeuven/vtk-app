import * as Haptics from 'expo-haptics';
import { Minus, Plus } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

import { t } from '../../../i18n';
import { PixelSprite } from '../../../pixel/PixelSprite';
import { TREBUCHET } from '../../../pixel/sprites';
import { makeRng } from '../../../spel/random';
import { COLORS, FONTS, PIXEL, SPACING } from '../../../theme/tokens';
import type { GameProps } from './types';

const SHOTS = 10;
const G = 9.81;
/** Het veld in meter, van de blijde tot de rechterrand. */
const FIELD = 330;
const V_MIN = 18;
const V_MAX = 57;
/** Een volle zwaai van zwak naar sterk en terug. */
const CHARGE_MS = 1600;
const FIELD_H = 260;
const GROUND = 34;
const ORIGIN = 46;
/** Midden in de roos en de rand, in meter van het midden van de toren. */
const BULL = 4;
const EDGE = 12;
/** Zo veel sneller dan echt vliegt de steen over het scherm. */
const SPEED_UP = 3.2;

type Shot = { landing: number; points: number; path: [number, number][] };

/**
 * Blijde: kies de hoek, houd ingedrukt om op te spannen (de kracht zwaait heen en
 * weer) en laat los om te werpen. Tien worpen, telkens op een toren op een afstand
 * die het zaadje kiest. Midden in de roos is drie punten, de rand één. Zonder wind
 * en zonder luchtweerstand: een zuivere parabool, zoals in de les.
 */
export function Blijde({ seed, onDone }: GameProps) {
  const targets = useMemo(() => {
    const rng = makeRng(seed);
    return Array.from({ length: SHOTS }, () => rng.int(90, 300));
  }, [seed]);
  const [width, setWidth] = useState(0);
  const [angle, setAngle] = useState(45);
  const [charging, setCharging] = useState(false);
  const [power, setPower] = useState(0);
  const [flight, setFlight] = useState<[number, number][] | null>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [finished, setFinished] = useState(false);
  const chargeStart = useRef(0);
  const done = useRef(false);

  // De kracht zwaait zolang je ingedrukt houdt.
  useEffect(() => {
    if (!charging) return;
    let frame = 0;
    const tick = () => {
      const phase = ((Date.now() - chargeStart.current) % CHARGE_MS) / CHARGE_MS;
      setPower(phase < 0.5 ? phase * 2 : 2 - phase * 2);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [charging]);

  const shot = shots.length;
  const target = targets[Math.min(shot, SHOTS - 1)];
  const score = shots.reduce((sum, entry) => sum + entry.points, 0);
  const busy = flight !== null || finished;

  const scale = width ? (width - ORIGIN - 10) / FIELD : 1;
  const toX = (meters: number) => ORIGIN + meters * scale;
  const toY = (meters: number) => FIELD_H - GROUND - meters * scale;

  const fire = (strength: number) => {
    const v = V_MIN + strength * (V_MAX - V_MIN);
    const rad = (angle * Math.PI) / 180;
    const vx = v * Math.cos(rad);
    const vy = v * Math.sin(rad);
    const duration = (2 * vy) / G;
    const landing = vx * duration;
    const path: [number, number][] = Array.from({ length: 41 }, (_, step) => {
      const time = (duration * step) / 40;
      return [vx * time, Math.max(0, vy * time - (G * time * time) / 2)];
    });
    const off = Math.abs(landing - target);
    const points = off <= BULL ? 3 : off <= EDGE ? 1 : 0;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    // De vlucht afspelen, sneller dan echt.
    const startedAt = Date.now();
    const realMs = (duration * 1000) / SPEED_UP;
    const step = () => {
      const progress = Math.min(1, (Date.now() - startedAt) / realMs);
      setFlight(path.slice(0, Math.max(2, Math.round(progress * 40) + 1)));
      if (progress < 1) {
        requestAnimationFrame(step);
        return;
      }
      setFlight(null);
      const all = [...shots, { landing, points, path }];
      setShots(all);
      void Haptics.notificationAsync(points > 0 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
      if (all.length >= SHOTS) {
        done.current = true;
        setFinished(true);
        setTimeout(() => onDone(all.reduce((sum, entry) => sum + entry.points, 0)), 1200);
      }
    };
    requestAnimationFrame(step);
  };

  const onPressIn = () => {
    if (busy) return;
    chargeStart.current = Date.now();
    setPower(0);
    setCharging(true);
  };
  const onPressOut = () => {
    if (!charging) return;
    setCharging(false);
    const phase = ((Date.now() - chargeStart.current) % CHARGE_MS) / CHARGE_MS;
    fire(phase < 0.5 ? phase * 2 : 2 - phase * 2);
  };

  const last = shots[shots.length - 1];
  const rad = (angle * Math.PI) / 180;
  const onLayout = (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width);
  const towerX = toX(target);
  const towerW = Math.max(12, EDGE * 2 * scale);
  const towerH = 56;
  const trail = flight;

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.score}>{t(`${score} punten`, `${score} points`)}</Text>
        <Text style={styles.shot}>{t(`Worp ${Math.min(shot + 1, SHOTS)} van ${SHOTS}`, `Shot ${Math.min(shot + 1, SHOTS)} of ${SHOTS}`)}</Text>
      </View>
      <View style={styles.field} onLayout={onLayout}>
        {width ? (
          <Svg width={width} height={FIELD_H}>
            <Rect x={0} y={FIELD_H - GROUND} width={width} height={GROUND} fill={PIXEL.grass} />
            <Rect x={0} y={FIELD_H - GROUND} width={width} height={3} fill={PIXEL.leaf} />
            {/* De toren: de rand is de hele breedte, de roos het gele vlak in het midden. */}
            <Rect x={towerX - towerW / 2} y={FIELD_H - GROUND - towerH} width={towerW} height={towerH} fill={PIXEL.stone} stroke={PIXEL.ink} strokeWidth={2} />
            {[0, 1, 2].map((index) => (
              <Rect
                key={index}
                x={towerX - towerW / 2 + (index * towerW) / 3 + 1}
                y={FIELD_H - GROUND - towerH - 7}
                width={towerW / 3 - 4}
                height={7}
                fill={PIXEL.stone}
                stroke={PIXEL.ink}
                strokeWidth={2}
              />
            ))}
            <Rect x={towerX - Math.max(3, BULL * scale)} y={FIELD_H - GROUND - towerH} width={Math.max(6, BULL * 2 * scale)} height={towerH} fill={PIXEL.yellow} opacity={0.8} />
            <Line x1={towerX} y1={FIELD_H - GROUND - towerH - 7} x2={towerX} y2={FIELD_H - GROUND - towerH - 30} stroke={PIXEL.ink} strokeWidth={2} />
            <Path d={`M${towerX},${FIELD_H - GROUND - towerH - 30} l14,5 l-14,5 z`} fill={PIXEL.red} />
            {/* De vorige worp als stippellijn, zodat je kan bijsturen. */}
            {last && !flight ? (
              <Polyline
                points={last.path.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' ')}
                fill="none"
                stroke={PIXEL.slate}
                strokeWidth={2}
                strokeDasharray="4 5"
                opacity={0.7}
              />
            ) : null}
            {last && !flight && last.landing * scale < width ? (
              <Circle cx={toX(last.landing)} cy={FIELD_H - GROUND} r={5} fill={last.points ? PIXEL.green : PIXEL.red} stroke={PIXEL.ink} strokeWidth={1.5} />
            ) : null}
            {trail ? (
              <>
                <Polyline points={trail.map(([x, y]) => `${toX(x)},${toY(y)}`).join(' ')} fill="none" stroke={PIXEL.slate} strokeWidth={2} strokeDasharray="4 5" />
                <Circle cx={toX(trail[trail.length - 1][0])} cy={toY(trail[trail.length - 1][1])} r={6} fill={PIXEL.steel2} stroke={PIXEL.ink} strokeWidth={2} />
              </>
            ) : null}
            {/* De richting waarin je werpt. */}
            <Line
              x1={ORIGIN}
              y1={FIELD_H - GROUND - 34}
              x2={ORIGIN + Math.cos(rad) * 44}
              y2={FIELD_H - GROUND - 34 - Math.sin(rad) * 44}
              stroke={PIXEL.red}
              strokeWidth={3}
              strokeDasharray="5 4"
              strokeLinecap="round"
            />
          </Svg>
        ) : null}
        <PixelSprite sprite={TREBUCHET} size={52} style={[styles.trebuchet, { bottom: GROUND - 2 }]} />
        {last && !flight ? (
          <Text style={[styles.result, last.points === 3 && styles.resultBull]}>
            {last.points === 3 ? t('In de roos! +3', 'Bullseye! +3') : last.points === 1 ? t('Raak, +1', 'Hit, +1') : t(`Mis, ${Math.round(Math.abs(last.landing - targets[shots.length - 1]))} m ernaast`, `Miss, ${Math.round(Math.abs(last.landing - targets[shots.length - 1]))} m off`)}
          </Text>
        ) : null}
      </View>
      <View style={styles.powerTrack} accessibilityLabel={t(`Kracht ${Math.round(power * 100)}%`, `Power ${Math.round(power * 100)}%`)}>
        <View style={[styles.powerFill, { width: `${power * 100}%` }]} />
      </View>
      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Lagere hoek', 'Lower angle')}
          onPress={() => setAngle((value) => Math.max(20, value - 5))}
          style={({ pressed }) => [styles.round, pressed && styles.pressed]}
        >
          <Minus size={22} color={COLORS.strong} />
        </Pressable>
        <Text style={styles.angle}>{`${angle}°`}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Hogere hoek', 'Higher angle')}
          onPress={() => setAngle((value) => Math.min(75, value + 5))}
          style={({ pressed }) => [styles.round, pressed && styles.pressed]}
        >
          <Plus size={22} color={COLORS.strong} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Houd ingedrukt om op te spannen, laat los om te werpen', 'Hold to wind up, let go to throw')}
          disabled={busy}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={({ pressed }) => [styles.fire, (pressed || charging) && styles.fireOn, busy && styles.fireBusy]}
        >
          <Text style={styles.fireText}>{charging ? t('Loslaten!', 'Let go!') : t('Houd in', 'Hold')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.sm },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  score: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.strong },
  shot: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.muted },
  field: { height: FIELD_H, borderRadius: 22, backgroundColor: PIXEL.tiles.sky, overflow: 'hidden' },
  trebuchet: { position: 'absolute', left: 8 },
  result: {
    position: 'absolute',
    top: SPACING.md,
    alignSelf: 'center',
    fontFamily: FONTS.bold,
    fontSize: 18,
    color: PIXEL.ink,
    backgroundColor: PIXEL.white,
    borderRadius: 12,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  resultBull: { color: PIXEL.green },
  powerTrack: { height: 12, borderRadius: 999, backgroundColor: COLORS.wash, overflow: 'hidden' },
  powerFill: { height: '100%', borderRadius: 999, backgroundColor: PIXEL.orange },
  controls: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  round: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.wash, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8 },
  angle: { minWidth: 48, textAlign: 'center', fontFamily: FONTS.bold, fontSize: 20, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  fire: { flex: 1, height: 56, borderRadius: 999, backgroundColor: COLORS.selected, alignItems: 'center', justifyContent: 'center' },
  fireOn: { backgroundColor: PIXEL.orange },
  fireBusy: { opacity: 0.5 },
  fireText: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.onSelected },
});
