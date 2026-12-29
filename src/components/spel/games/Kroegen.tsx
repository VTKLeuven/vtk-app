import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { besteRoute, CAFES, RIVIER, STRATEN, wandel, type Cafe } from '../../../spel/kroegen';
import { duizend } from '../../../spel/landen/landen';
import { kroeg, nachtstraat, nummer, stadsplan } from '../../../spel/blok/nieuwA';
import { blokLijn } from '../../../spel/blok/blok';
import { makeRng } from '../../../spel/random';
import { t } from '../../../i18n';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Bolletjes, Knop, Uitslag, useKlaar, tril } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { Confetti, isRustig, Kom, useTelOp } from '../blok/sfeer';

const W = WORLDS.kroegen;
/** Hoeveel cafés per tocht, en hoe ver ze minstens uit elkaar liggen (anders tik je naast). */
const TOCHTEN = [
  { n: 6, straal: 850 },
  { n: 8, straal: 1100 },
  { n: 10, straal: 1500 },
];
const UITEEN = 125;
const PX = 2;

/**
 * Kroegentocht: loop langs alle cafés met zo weinig mogelijk stappen. Je kiest zelf de volgorde,
 * de app wandelt de kortste weg door de echte straten van Leuven. Je mag zo vaak terug als je wil.
 */
export function Kroegen({ seed, onDone }: GameProps) {
  const tochten = useMemo(() => {
    const rng = makeRng(seed);
    return TOCHTEN.map(({ n, straal }) => {
      let cafes: Cafe[] = [];
      for (let keer = 0; keer < 60 && cafes.length < n; keer += 1) {
        const start = rng.pick(CAFES.filter((c) => Math.hypot(c.x, c.y) < 900));
        cafes = [start];
        for (const c of rng.shuffle(CAFES)) {
          if (cafes.length < n && Math.hypot(c.x - start.x, c.y - start.y) < straal && cafes.every((q) => Math.hypot(q.x - c.x, q.y - c.y) > UITEEN)) cafes.push(c);
        }
      }
      const loop = cafes.map((c) => wandel(c.knoop));
      const d = loop.map((l) => cafes.map((c) => l.m(c.knoop)));
      return { cafes, loop, d, best: besteRoute(d) };
    });
  }, [seed]);
  const [tocht, setTocht] = useState(0);
  const [route, setRoute] = useState([0]);
  const [uit, setUit] = useState<number | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const { cafes, loop, d, best } = tochten[tocht];
  const totaal = scores.reduce((a, b) => a + b, 0);
  const toon = useTelOp(totaal);
  const meters = route.slice(1).reduce((s, c, i) => s + d[route[i]][c], 0);
  const vol = route.length === cafes.length;
  const hier = cafes[route[route.length - 1]];
  const rond = (m: number) => duizend(Math.round(m / 10) * 10);

  const tik = (i: number) => {
    if (uit !== null) return;
    const at = route.indexOf(i);
    // Op een café tikken waar je al was, brengt je naar daar terug.
    if (at >= 0) setRoute(route.slice(0, at + 1));
    else setRoute([...route, i]);
    tril.tik();
  };
  const stop = () => {
    const p = Math.round((100 * best.m) / Math.max(best.m, meters));
    setUit(p);
    setScores([...scores, p]);
    if (p >= 95) tril.juist();
  };
  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="avond" maak={nachtstraat} />}
      hud={
        <Hud>
          <Bolletjes van={TOCHTEN.length} uitslagen={scores.map((q) => (q - 60) / 40)} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        uit !== null ? (
          <>
            <Uitslag goed={uit >= 90} titel={uit === 100 ? t('Korter kan niet!', "Can't be shorter!") : t(`${rond(meters)} meter, kortst is ${rond(best.m)}`, `${rond(meters)} metres, shortest is ${rond(best.m)}`)} punten={`+${uit}`}>
              {uit === 100 ? t(`${rond(meters)} meter langs ${cafes.length} cafés. Meer tijd over voor de pinten.`, `${rond(meters)} metres past ${cafes.length} pubs. More time left for the pints.`) : `${t('De blauwe lijn is de kortste tocht', 'The blue line is the shortest route')}: ${best.volgorde.map((i) => cafes[i].naam).join(', ')}.`}
            </Uitslag>
            <Knop
              tekst={tocht + 1 >= TOCHTEN.length ? t('Bekijk je score', 'See your score') : t('Volgende tocht', 'Next crawl')}
              onPress={() => {
                if (tocht + 1 >= TOCHTEN.length) {
                  klaar(totaal);
                  return;
                }
                setTocht(tocht + 1);
                setRoute([0]);
                setUit(null);
              }}
            />
          </>
        ) : (
          <>
            <View style={s.stand}>
              <View style={s.vul}>
                <Text style={s.cafe} numberOfLines={1}>
                  {hier.naam}
                </Text>
                <Text style={s.sub}>{route.length === 1 ? t('Hier begin je. Terugkeren hoeft niet.', 'You start here. No need to come back.') : t(`Café ${route.length} van ${cafes.length}`, `Pub ${route.length} of ${cafes.length}`)}</Text>
              </View>
              <Text style={s.meter}>{`${rond(meters)} m`}</Text>
            </View>
            <View style={s.knoppen}>
              <Knop tekst={t('Eentje terug', 'Undo')} onPress={() => setRoute(route.slice(0, -1))} disabled={route.length < 2} tone={W} style={s.half} />
              <Knop tekst={t('Klaar', 'Done')} onPress={stop} disabled={!vol} style={s.half} />
            </View>
          </>
        )
      }
    >
      <View style={s.scene}>
        <Kom key={tocht} y={-16} schaal={1}>
          <Text accessibilityRole="header" style={s.neon}>{t(`${cafes.length} cafés, zo kort mogelijk`, `${cafes.length} pubs, as short as possible`)}</Text>
        </Kom>
        <View style={s.lijst}>
          <Measure style={s.vak}>{(w, h) => <Plan key={tocht} w={w} h={h} cafes={cafes} route={route} pad={(a, b) => loop[a].pad(cafes[b].knoop)} best={uit !== null && uit < 100 ? best.volgorde : null} tik={tik} klaar={uit !== null} />}</Measure>
        </View>
        {uit !== null && uit >= 95 ? <Confetti key={tocht} zaad={tocht + 6} /> : null}
      </View>
    </Stage>
  );
}

function Plan({ w, h, cafes, route, pad, best, tik, klaar }: { w: number; h: number; cafes: Cafe[]; route: number[]; pad: (a: number, b: number) => [number, number][]; best: number[] | null; tik: (i: number) => void; klaar: boolean }) {
  const beeld = useMemo(() => {
    // Ook de straten ertussen moeten in beeld, dus tellen alle wandelingen mee voor het kader.
    const alles = cafes.flatMap((_, i) => cafes.flatMap((__, j) => (j > i ? pad(i, j) : []))).concat(cafes.map((c) => [c.x, c.y]));
    const xs = alles.map((q) => q[0]);
    const ys = alles.map((q) => q[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min((w - 56) / (x1 - x0), (h - 86) / (y1 - y0));
    const px = (x: number) => w / 2 + (x - (x0 + x1) / 2) * k;
    const py = (y: number) => h / 2 + 16 + (y - (y0 + y1) / 2) * k;
    const lijn = (p: number[]) => {
      const q: [number, number][] = [];
      for (let i = 0; i < p.length; i += 2) q.push([px(p[i]) / PX, py(p[i + 1]) / PX]);
      return q;
    };
    const ziet = (p: number[]) => {
      for (let i = 0; i < p.length; i += 2) if (px(p[i]) > -20 && px(p[i]) < w + 20 && py(p[i + 1]) > -20 && py(p[i + 1]) < h + 20) return true;
      return false;
    };
    const maak = () => stadsplan(Math.ceil(w / PX), Math.ceil(h / PX), STRATEN.filter((q) => ziet(q.lijn)).map((q) => ({ d: lijn(q.lijn), klasse: q.klasse })), RIVIER.map(lijn));
    return { px, py, maak, id: `leuven:${cafes.map((c) => c.naam).join()}:${Math.round(w)}x${Math.round(h)}` };
    // `pad` hoort bij `cafes` en verandert enkel mee.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cafes, w, h]);
  const { px, py } = beeld;
  const weg = (r: number[], dik: number) => r.slice(1).map((b, i) => blokLijn(pad(r[i], b).map(([x, y]) => [px(x), py(y)] as [number, number]), PX, dik)).join('');
  return (
    <View
      style={{ width: w, height: h }}
      accessibilityLabel={t('Kaart van Leuven', 'Map of Leuven')}
      onStartShouldSetResponder={() => true}
      onResponderRelease={(e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        const ver = cafes.map((c) => Math.hypot(px(c.x) - x, py(c.y) - y));
        const i = ver.indexOf(Math.min(...ver));
        if (ver[i] < 40) tik(i);
      }}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Pix id={beeld.id} maak={beeld.maak} px={PX} />
        <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
          {best ? <Path d={weg(best, 7)} fill="#0C1638" /> : null}
          {best ? <Path d={weg(best, 5)} fill="#39C6FF" /> : null}
          <Path d={weg(route, 4)} fill="#5A3405" />
          <Path d={weg(route, 2)} fill="#FFD23F" />
        </Svg>
        {[...cafes.keys()].sort((a, b) => cafes[a].y - cafes[b].y).map((i) => {
          const at = route.indexOf(i);
          const [x, y] = [px(cafes[i].x), py(cafes[i].y)];
          return (
            <View key={cafes[i].naam} testID={`kroeg${i}`} style={{ position: 'absolute', left: x - 25, top: y - 32, width: 50, alignItems: 'center' }}>
              <Pix id={`kroeg${at < 0 ? 0 : 1}`} maak={() => kroeg(at >= 0)} px={2} />
              {at < 0 ? null : <Pix id={`nr${at}:${at === route.length - 1 ? 1 : 0}`} maak={() => nummer(at + 1, at === route.length - 1)} px={2} style={s.nummer} />}
            </View>
          );
        })}
      </View>
      {klaar ? null : <Puls key={route.length} x={px(cafes[route[route.length - 1]].x)} y={py(cafes[route[route.length - 1]].y)} />}
    </View>
  );
}

/** Waar je nu staat, met een ring die uitdijt. */
function Puls({ x, y }: { x: number; y: number }) {
  const [ring] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (isRustig()) return;
    const lus = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    lus.start();
    return () => lus.stop();
  }, [ring]);
  return <Animated.View pointerEvents="none" style={[s.puls, { left: x - 22, top: y - 22, opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.7] }) }] }]} />;
}

const s = StyleSheet.create({
  scene: { flex: 1, paddingTop: 12, paddingBottom: 12, gap: 10 },
  neon: { fontFamily: FONTS.bold, fontSize: 23, lineHeight: 29, color: '#FFE4F0', textAlign: 'center', textShadowColor: '#8E1F57', textShadowRadius: 0, textShadowOffset: { width: 0, height: 3 } },
  lijst: { flex: 1, marginHorizontal: 12, borderRadius: 8, padding: 4, backgroundColor: '#FF6FAE', boxShadow: '0px 4px 0px #B23C74' },
  nummer: { position: 'absolute', top: -14 },
  vak: { borderRadius: 4, overflow: 'hidden', backgroundColor: '#131B40' },
  puls: { position: 'absolute', width: 44, height: 44, borderRadius: 4, borderWidth: 3, borderColor: '#FFE9B0' },
  stand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  vul: { flex: 1 },
  cafe: { fontFamily: FONTS.bold, fontSize: 20, color: '#FFFFFF' },
  sub: { fontFamily: FONTS.medium, fontSize: 15, color: '#D5DCEC' },
  meter: { fontFamily: FONTS.bold, fontSize: 24, color: '#FFD23F', fontVariant: ['tabular-nums'] },
  knoppen: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
});
