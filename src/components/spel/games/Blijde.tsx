import * as Haptics from 'expo-haptics';
import { Minus, Plus } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { t } from '../../../i18n';
import { useScreenSize } from '../../../layout';
import { makeRng } from '../../../spel/random';
import { avond, blijdeArm, inslag, kei, onderstel, pijlpunt, toren, veld } from '../../../spel/blok/puzzels';
import { blokLijn } from '../../../spel/blok/blok';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Pix, PixDoek } from '../blok/Pix';
import { Hud, HudInfo, HudScore } from '../wereld/Hud';
import { Key } from '../wereld/Key';
import { Measure, Stage } from '../wereld/Stage';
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
      backdrop={<PixDoek id="avond" maak={avond} px={4} />}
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
/** Een pixel van het veld in punten. */
const PX = 2;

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
  const tw = Math.round(Math.max(12, EDGE * 2 * scale) / PX);
  const bull = Math.max(3, Math.round((BULL * 2 * scale) / PX));
  const line = (path: [number, number][]) => blokLijn(path.map(([px, py]) => [toX(px), toY(py)]), 3, 1, 3);
  // De arm spant naar achter terwijl je inhoudt; in stappen, zodat elke stand maar een keer getekend wordt.
  const arm = Math.round((-48 - (charging ? power * 62 : trail ? -70 : 0)) / 4) * 4;
  const [px, py] = [ORIGIN - 2, ground - 44];
  const tip: [number, number] = [ORIGIN + Math.cos(rad) * 62, ground - 40 - Math.sin(rad) * 62];
  const at = (cx: number, cy: number, n: number) => ({ position: 'absolute' as const, left: cx - (n * PX) / 2, top: cy - (n * PX) / 2 });
  const head = trail?.[trail.length - 1];
  const groen = Math.ceil(w / 3);
  return (
    <View style={{ width: w, height: h }}>
      <View style={[styles.grass, { top: ground - 12, height: h - ground + 12 }]}>
        <Pix id={`veld:${groen}:${Math.ceil((h - ground) / 3)}`} maak={() => veld(groen * 3, Math.ceil((h - ground) / 3) + 4, 4)} px={3} style={{ marginLeft: -w }} />
      </View>
      {/* De toren: de rand is de hele breedte, de roos het gele vlak in het midden. */}
      <Pix id={`toren:${tw}:${bull}`} maak={() => toren(tw, bull)} px={PX} style={{ position: 'absolute', left: x - (tw / 2 + 2) * PX, top: ground - 37 * PX - 28 * PX + 4 }} />
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {/* De vorige worp als stippellijn, zodat je kan bijsturen. */}
        {last ? <Path d={line(last.path)} fill="#7E2C1C" /> : null}
        {trail ? <Path d={line(trail)} fill="#7E2C1C" /> : null}
        {/* De richting waarin je werpt. */}
        <Path d={blokLijn([[ORIGIN, ground - 40], tip], PX, 2)} fill="#C8372D" />
      </Svg>
      {last && toX(last.landing) < w + 6 ? <Pix id={`inslag:${last.points > 0}`} maak={() => inslag(last.points > 0)} px={1.5} style={{ position: 'absolute', left: toX(last.landing) - 8, top: ground - 8 }} /> : null}
      <Pix id={`pijlpunt:${angle}`} maak={() => pijlpunt(-angle)} px={PX} style={at(tip[0], tip[1], 13)} />
      {/* De blijde. */}
      <Pix id="onderstel" maak={onderstel} px={PX} style={{ position: 'absolute', left: px - 20.5 * PX, top: py - 3.5 * PX }} />
      <Pix id={`arm:${arm}:${trail ? 0 : 1}`} maak={() => blijdeArm(arm, !trail)} px={PX} style={at(px, py, 55)} />
      {head ? <Pix id="kei" maak={kei} px={PX} style={at(toX(head[0]), toY(head[1]), 9)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grass: { position: 'absolute', left: 0, right: 0 },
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
  powerTrack: { flex: 1, height: 24, borderRadius: 4, padding: 4, backgroundColor: '#2B1B15' },
  powerFill: { height: 16, borderRadius: 1, borderTopWidth: 4, borderTopColor: '#FFB27A', backgroundColor: '#FF8A3D' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { width: 58 },
  angle: { minWidth: 56, textAlign: 'center', fontFamily: FONTS.bold, fontSize: 27, color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  fire: { flex: 1, marginLeft: 6 },
  fireBusy: { opacity: 0.55 },
  fireText: { fontFamily: FONTS.bold, fontSize: 23, color: '#0E1A36' },
});
