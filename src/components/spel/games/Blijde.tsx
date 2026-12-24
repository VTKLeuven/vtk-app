import * as Haptics from 'expo-haptics';
import { Minus, Plus } from 'lucide-react-native';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G as Group, LinearGradient, Path, Polyline, Rect, Stop } from 'react-native-svg';

import { t } from '../../../i18n';
import { useScreenSize } from '../../../layout';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudInfo, HudScore } from '../wereld/Hud';
import { Key } from '../wereld/Key';
import { Measure, Stage } from '../wereld/Stage';
import { C, L, R } from '../wereld/svg';
import type { GameProps } from './types';

const SHOTS = 10;
const G = 9.81;
/** Het veld in meter, van de blijde tot de rechterrand. */
const FIELD = 330;
const V_MIN = 18;
const V_MAX = 57;
/** Een volle zwaai van zwak naar sterk en terug. */
const CHARGE_MS = 1600;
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
  const world = WORLDS.blijde;
  const small = useScreenSize().height < 720;
  const missed = last ? Math.round(Math.abs(last.landing - targets[shots.length - 1])) : 0;
  return (
    <Stage
      world={world}
      backdrop={<Sky />}
      hud={
        <Hud>
          <HudScore value={score} unit={t('punten', 'points')} grow />
          <HudInfo>{t(`Worp ${Math.min(shot + 1, SHOTS)} van ${SHOTS}`, `Shot ${Math.min(shot + 1, SHOTS)} of ${SHOTS}`)}</HudInfo>
        </Hud>
      }
      panel={
        <>
          <View style={styles.powerRow}>
            <Text style={styles.powerLabel}>{t('Kracht', 'Power')}</Text>
            <View style={styles.powerTrack} accessible accessibilityLabel={t(`Kracht ${Math.round(power * 100)}%`, `Power ${Math.round(power * 100)}%`)}>
              <View style={[styles.powerFill, { width: `${power * 100}%` }]} />
            </View>
          </View>
          <View style={styles.controls}>
            <Key label={t('Lagere hoek', 'Lower angle')} tone={STONE} height={58} onPress={() => setAngle((value) => Math.max(20, value - 5))} style={styles.round}>
              <Minus size={26} color={STONE.keyInk} strokeWidth={3} />
            </Key>
            <Text style={styles.angle}>{`${angle}°`}</Text>
            <Key label={t('Hogere hoek', 'Higher angle')} tone={STONE} height={58} onPress={() => setAngle((value) => Math.min(75, value + 5))} style={styles.round}>
              <Plus size={26} color={STONE.keyInk} strokeWidth={3} />
            </Key>
            <Key
              label={t('Houd ingedrukt om op te spannen, laat los om te werpen', 'Hold to wind up, let go to throw')}
              tone={charging ? { ...world, key: '#FF8A3D', keyEdge: '#B4551A' } : world}
              height={small ? 74 : 88}
              disabled={busy}
              onPressIn={onPressIn}
              onPressOut={onPressOut}
              style={[styles.fire, busy && styles.fireBusy]}
            >
              <Text style={styles.fireText}>{charging ? t('Loslaten!', 'Let go!') : t('Houd in', 'Hold')}</Text>
            </Key>
          </View>
        </>
      }
    >
      <Measure>
        {(w, h) => (
          <>
            <Field w={w} h={h} target={target} angle={angle} last={flight ? null : (last ?? null)} trail={flight} charging={charging} power={power} />
            {last && !flight ? (
              <Text style={[styles.result, last.points === 3 && styles.resultBull, last.points === 0 && styles.resultMiss]}>
                {last.points === 3
                  ? t('In de roos! +3', 'Bullseye! +3')
                  : last.points === 1
                    ? t('Raak, +1', 'Hit, +1')
                    : t(`Mis, ${missed} m ernaast`, `Miss, ${missed} m off`)}
              </Text>
            ) : null}
          </>
        )}
      </Measure>
    </Stage>
  );
}

const STONE = { key: '#F0E6CC', keyInk: '#4A3228', keyEdge: '#C2AE84' };
const WOOD = '#7A4A22';

/**
 * Het veld op schaal: 330 meter in de breedte, en de hoogte met dezelfde schaal, zodat een worp
 * van 75 graden ook echt zo steil gaat. De toren is zo breed als wat er telt (24 m).
 */
function Field({ w, h, target, angle, last, trail, charging, power }: { w: number; h: number; target: number; angle: number; last: Shot | null; trail: [number, number][] | null; charging: boolean; power: number }) {
  const scale = (w - ORIGIN - 10) / FIELD;
  const ground = h - GROUND;
  const toX = (meters: number) => ORIGIN + meters * scale;
  const toY = (meters: number) => ground - meters * scale;
  const rad = (angle * Math.PI) / 180;
  const x = toX(target);
  const tw = Math.max(12, EDGE * 2 * scale);
  const bull = Math.max(6, BULL * 2 * scale);
  const th = 74;
  const line = (path: [number, number][]) => path.map(([px, py]) => `${toX(px)},${toY(py)}`).join(' ');
  // De arm spant naar achter terwijl je inhoudt.
  const arm = -48 - (charging ? power * 62 : trail ? -70 : 0);
  return (
    <Svg width={w} height={h}>
      <Path d={`M-400,${ground} Q${w / 2},${ground - 18} ${w + 400},${ground - 4} V${h} H-400Z`} fill="#7BAA5E" />
      <Path d={`M-400,${ground + 7} Q${w / 2},${ground - 9} ${w + 400},${ground + 5} V${h} H-400Z`} fill="#5E8A48" />
      {/* De toren: de rand is de hele breedte, de roos het gele vlak in het midden. */}
      <R x={x - tw / 2} y={ground - th} w={tw} h={th + 4} c="#E3D3AE" />
      <R x={x + tw / 2 - tw * 0.2} y={ground - th} w={tw * 0.2} h={th + 4} c="#C2AE84" />
      <R x={x - bull / 2} y={ground - th} w={bull} h={th + 4} c="#FFC91F" />
      <R x={x - tw / 2 - 3} y={ground - th - 8} w={tw + 6} h={10} c="#EDE0C0" />
      {[0, 1, 2].map((index) => (
        <R key={index} x={x - tw / 2 - 3 + index * ((tw + 6) * 0.385)} y={ground - th - 16} w={(tw + 6) * 0.23} h={9} c="#EDE0C0" />
      ))}
      <L x1={x} y1={ground - th - 8} x2={x} y2={ground - th - 44} c="#4A3228" w={3} />
      <Path d={`M${x},${ground - th - 45} q12,-5 24,3 q-10,4 -24,13z`} fill="#C8372D" />
      {/* De vorige worp als stippellijn, zodat je kan bijsturen. */}
      {last ? <Polyline points={line(last.path)} fill="none" stroke="#7E2C1C" strokeWidth={3.5} strokeDasharray="1 9" strokeLinecap="round" /> : null}
      {last && toX(last.landing) < w + 6 ? (
        <Circle cx={toX(last.landing)} cy={ground} r={7} fill={last.points ? '#1C8A57' : '#C8372D'} stroke="#FFFFFF" strokeWidth={3} />
      ) : null}
      {/* De richting waarin je werpt. */}
      <L x1={ORIGIN} y1={ground - 40} x2={ORIGIN + Math.cos(rad) * 62} y2={ground - 40 - Math.sin(rad) * 62} c="#C8372D" w={4.5} />
      <Group rotation={-angle} originX={ORIGIN + Math.cos(rad) * 62} originY={ground - 40 - Math.sin(rad) * 62}>
        <Path d={`M${ORIGIN + Math.cos(rad) * 62 - 3},${ground - 40 - Math.sin(rad) * 62 - 9} l16,9 l-16,9z`} fill="#C8372D" />
      </Group>
      {/* De blijde. */}
      <R x={ORIGIN - 34} y={ground - 9} w={66} h={7} c={WOOD} r={3} />
      <Path d={`M${ORIGIN - 24},${ground - 8} L${ORIGIN - 2},${ground - 44} L${ORIGIN + 20},${ground - 8}`} fill="none" stroke={WOOD} strokeWidth={6.5} strokeLinejoin="round" />
      <Group rotation={arm} originX={ORIGIN - 2} originY={ground - 44}>
        <L x1={ORIGIN - 18} y1={ground - 44} x2={ORIGIN + 36} y2={ground - 44} c="#A8713C" w={6.5} />
        <R x={ORIGIN - 31} y={ground - 54} w={18} h={20} c="#5B6272" r={4} />
        {trail ? null : <C x={ORIGIN + 38} y={ground - 49} r={6} c="#6D7686" />}
      </Group>
      <C x={ORIGIN - 2} y={ground - 44} r={4.5} c="#2B2A2A" />
      {[-24, 22].map((dx) => (
        <Group key={dx}>
          <C x={ORIGIN + dx} y={ground - 2} r={8} c="#54361B" />
          <C x={ORIGIN + dx} y={ground - 2} r={3} c="#A8713C" />
        </Group>
      ))}
      {trail ? (
        <>
          <Polyline points={line(trail)} fill="none" stroke="#7E2C1C" strokeWidth={3.5} strokeDasharray="1 9" strokeLinecap="round" />
          <Circle cx={toX(trail[trail.length - 1][0])} cy={toY(trail[trail.length - 1][1])} r={8} fill="#6D7686" stroke="#3C4452" strokeWidth={2.5} />
        </>
      ) : null}
    </Svg>
  );
}

const Sky = memo(function Sky() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice">
      <Defs>
        <LinearGradient id="avond" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F4A65E" />
          <Stop offset="0.5" stopColor="#FAD9A0" />
          <Stop offset="0.75" stopColor="#FDEFCF" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={390} height={844} fill="url(#avond)" />
      <C x={108} y={350} r={40} c="#FFF6DC" />
      <Path d="M0,520 Q60,450 130,490 T270,460 T390,480 V844 H0Z" fill="#E2AE82" />
      <Path d="M0,580 Q90,510 190,560 T390,540 V844 H0Z" fill="#C98F72" />
    </Svg>
  );
});

const styles = StyleSheet.create({
  result: {
    position: 'absolute',
    top: 14,
    alignSelf: 'center',
    fontFamily: FONTS.bold,
    fontSize: 18,
    color: '#1D2742',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  resultBull: { color: '#17734A' },
  resultMiss: { color: '#A32A10' },
  powerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  powerLabel: { fontFamily: FONTS.bold, fontSize: 16, color: '#F0E6CC' },
  powerTrack: { flex: 1, height: 24, borderRadius: 12, padding: 4, backgroundColor: '#2B1B15' },
  powerFill: { height: 16, borderRadius: 8, backgroundColor: '#FF8A3D' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { width: 58 },
  angle: { minWidth: 56, textAlign: 'center', fontFamily: FONTS.bold, fontSize: 27, color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  fire: { flex: 1, marginLeft: 6 },
  fireBusy: { opacity: 0.55 },
  fireText: { fontFamily: FONTS.bold, fontSize: 23, color: '#0E1A36' },
});
