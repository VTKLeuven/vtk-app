import { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { t } from '../../../i18n';
import { mercator, midden, vasteland, type Kader, type Ring } from '../../../spel/landen/kaart';
import { duizend, km, metLidwoord } from '../../../spel/landen/landen';
import { lijst } from '../../../spel/blok/nieuwA';
import { blokLijn, noise, plaat } from '../../../spel/blok/blok';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Bolletjes, Knop, Uitslag, useKlaar, tril, Vraag } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { PixKaart } from '../blok/PixKaart';
import { Confetti, useTelOp, Vlag } from '../blok/sfeer';

const W = WORLDS.puzzelstuk;
const PX = 2;

type Streek = { naam: string; kader: Kader; landen: string[] };
const STREKEN: Record<string, Streek> = {
  europa: { naam: t('Europa', 'Europe'), kader: { west: -13, oost: 42, zuid: 34, noord: 66 }, landen: 'PL DE ES FR IT RO UA SE FI HU GR BG BY RS AT CZ PT IE LT LV'.split(' ') },
  afrika: { naam: t('Afrika', 'Africa'), kader: { west: -20, oost: 53, zuid: -36, noord: 38 }, landen: 'DZ LY EG SD TD NE ML MR NG ET KE TZ CD AO ZM MZ NA BW ZA MG SO CM MA SS ZW GH CI SN GA CF'.split(' ') },
  zuidamerika: { naam: t('Zuid-Amerika', 'South America'), kader: { west: -84, oost: -33, zuid: -56, noord: 14 }, landen: 'BR AR PE CO VE BO PY EC UY GY SR CL'.split(' ') },
  azie: { naam: t('Azië', 'Asia'), kader: { west: 32, oost: 142, zuid: -11, noord: 55 }, landen: 'IN CN MN KZ IR SA PK AF TH MM VN JP IQ YE UZ TR TM OM LA KH NP BD'.split(' ') },
  wereld: { naam: t('de hele wereld', 'the whole world'), kader: { west: -170, oost: 180, zuid: -56, noord: 76 }, landen: 'US BR AU IN CN CA AR DZ MX SA KZ IR CD MN GL'.split(' ') },
};
const VOLGORDE = ['wereld', 'zuidamerika', 'europa', 'afrika', 'azie', 'wereld', 'europa', 'afrika'];

const naam = (c: string) => (c === 'GL' ? t('Groenland', 'Greenland') : metLidwoord(c));

/**
 * Puzzelstuk: een land is uit de kaart gevallen. Sleep het terug naar zijn plaats. De kaart heeft
 * geen grenzen, en het stuk wordt groter of kleiner terwijl je sleept: op een platte kaart lijkt
 * wat ver van de evenaar ligt groter dan het is.
 */
export function Puzzelstuk({ seed, onDone }: GameProps) {
  const rondes = useMemo(() => {
    const rng = makeRng(seed);
    const op = new Set<string>();
    return VOLGORDE.map((k) => {
      const c = rng.pick(STREKEN[k].landen.filter((x) => !op.has(x)));
      op.add(c);
      return { streek: STREKEN[k], c };
    });
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [vast, setVast] = useState<{ km: number; punten: number } | null>(null);
  const [plek, setPlek] = useState<[number, number] | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const { streek, c } = rondes[ronde];
  const totaal = scores.reduce((a, b) => a + b, 0);

  const toon = useTelOp(totaal);
  const leg = () => {
    if (!plek || vast) return;
    const d = km(plek, midden(c));
    // Een vinger is geen naald: tot 120 km is het gewoon juist. Daarna halveert het elke 650 km.
    const punten = Math.round(100 * Math.pow(0.5, Math.max(0, d - 120) / 650));
    setVast({ km: d, punten });
    setScores([...scores, punten]);
    if (punten >= 50) tril.juist();
    else tril.fout();
  };
  const verder = () => {
    if (ronde + 1 >= rondes.length) {
      klaar(totaal);
      return;
    }
    setRonde(ronde + 1);
    setVast(null);
    setPlek(null);
  };

  return (
    <Stage
      world={W}
      hud={
        <Hud>
          <Bolletjes van={rondes.length} uitslagen={scores.map((v) => v / 100)} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        vast ? (
          <>
            <Uitslag goed={vast.punten >= 50 ? true : vast.punten >= 35 ? null : false} titel={vast.punten >= 97 ? t('Past perfect!', 'A perfect fit!') : vast.punten >= 70 ? t('Heel dichtbij', 'Very close') : vast.punten >= 35 ? t('Niet slecht', 'Not bad') : t('Dat was een eind ernaast', 'That was way off')} punten={`+${vast.punten}`}>
              {vast.punten >= 97 ? t(`Precies waar ${naam(c)} hoort.`, `Exactly where ${naam(c)} belongs.`) : t(`Je zat er ${duizend(Math.round(vast.km / 10) * 10)} km naast. Op de kaart zie je waar het hoort.`, `You were ${duizend(Math.round(vast.km / 10) * 10)} km off. The map shows where it belongs.`)}
            </Uitslag>
            <Knop tekst={ronde + 1 >= rondes.length ? t('Bekijk je score', 'See your score') : t('Volgende stuk', 'Next piece')} onPress={verder} />
          </>
        ) : (
          <>
            <View style={s.kop}>
              {c === 'GL' ? null : <Vlag c={c} w={40} />}
              <Vraag kleur={W.ink} style={{ flexShrink: 1 }}>{t(`Waar ligt ${naam(c)}?`, `Where is ${naam(c)}?`)}</Vraag>
            </View>
            <Text style={s.hint}>{plek ? t('Nog wat schuiven mag. Zit het goed?', 'You can still move it. Is it right?') : t('Sleep het gele stuk naar zijn plaats.', 'Drag the yellow piece to its place.')}</Text>
            <Knop tekst={t('Hier hoort het', 'It goes here')} onPress={leg} disabled={!plek} />
          </>
        )
      }
    >
      <View style={s.hudRuimte} />
      <Measure>{(w, h) => <Bord key={ronde} w={w} h={h} c={c} kader={streek.kader} plek={plek} setPlek={setPlek} vast={vast !== null} />}</Measure>
      {vast && vast.punten >= 90 ? <Confetti key={ronde} zaad={ronde + 1} /> : null}
    </Stage>
  );
}

/** Een land als verschuiving in km rond zijn midden, zodat het overal even groot blijft in het echt. */
function stuk(c: string) {
  const [lat0, lon0] = midden(c);
  const cos = Math.cos((lat0 * Math.PI) / 180);
  const r = vasteland(c).map(([lon, lat]) => [(lon - lon0) * cos, lat - lat0] as [number, number]);
  return (lat: number, lon: number): Ring => {
    const k = Math.max(0.12, Math.cos((lat * Math.PI) / 180));
    return r.map(([x, y]) => [lon + x / k, Math.max(-83, Math.min(83, lat + y))]);
  };
}

function Bord({ w, h, c, kader, plek, setPlek, vast }: { w: number; h: number; c: string; kader: Kader; plek: [number, number] | null; setPlek: (p: [number, number]) => void; vast: boolean }) {
  const proj = useMemo(() => mercator(kader, w - 36, h - 36), [kader, w, h]);
  const vorm = useMemo(() => stuk(c), [c]);
  // Het stuk begint onderaan in het midden, los van de kaart.
  const begin = useMemo<[number, number]>(() => proj.terug(w / 2, h * 0.8), [proj, w, h]);
  const nu = plek ?? begin;
  const [cx, cy] = proj.p(nu[1], nu[0]);
  const start = useRef({ x: 0, y: 0 });
  const live = useRef({ cx, cy, vast, proj, setPlek });
  live.current = { cx, cy, vast, proj, setPlek };
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => !live.current.vast,
      onMoveShouldSetPanResponder: () => !live.current.vast,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        start.current = { x: live.current.cx, y: live.current.cy };
      },
      // Relatief slepen: je vinger ligt naast het stuk, nooit erop.
      onPanResponderMove: (_, g) => {
        const x = Math.max(4, Math.min(w - 4, start.current.x + g.dx));
        const y = Math.max(4, Math.min(h - 4, start.current.y + g.dy));
        live.current.setPlek(live.current.proj.terug(x, y));
      },
    }),
  );
  // Naast de kaart (onderaan, waar het stuk begint) is er geen breedtegraad: dan tekenen we het los.
  const k = proj.s / Math.cos((Math.max(-50, Math.min(74, nu[0])) * Math.PI) / 180);
  // Het stuk wordt groter en kleiner in kleine stapjes, zodat we niet bij elke beweging hertekenen.
  const trap = Math.round(Math.log(k) * 24);
  const maat = Math.exp(trap / 24);
  const [stukX, stukY] = useMemo(() => {
    const q = vorm(0, 0);
    return [Math.min(...q.map((v) => v[0])), Math.max(...q.map((v) => v[1]))];
  }, [vorm]);
  const maakStuk = () => {
    const q = vorm(0, 0).map(([x, y]) => [((x - stukX) * maat) / PX, ((stukY - y) * maat) / PX] as [number, number]);
    const [bw, bh] = [Math.ceil(Math.max(...q.map((v) => v[0]))) + 1, Math.ceil(Math.max(...q.map((v) => v[1]))) + 1];
    return plaat([q], bw, bh, (x, y) => (noise(x >> 1, y >> 1, 6) % 9 === 0 ? '#F7BE2E' : '#FFD04A'), 1, '#A56C06', '#FFE88F');
  };
  const echt = midden(c);
  const [ex, ey] = proj.p(echt[1], echt[0]);
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }} {...pan.panHandlers}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <PixKaart p={proj.p} w={w} h={h} px={PX} stijl={{ basis: '#F1DDB0', kleur: vast ? { [c]: '#35C27E' } : undefined, zee: '#3E93C4', zee2: '#5AABD6', grens: 1, hoog: 3, stippen: false }} />
        {vast ? (
          <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
            <Path d={blokLijn([[cx, cy], [ex, ey]], 3, 1, 2)} fill="#0E2E44" />
            <Path d={`M${ex - 6},${ey - 6}h12v12h-12z`} fill="#FFFFFF" />
            <Path d={`M${ex - 4},${ey - 4}h8v8h-8z`} fill="#0B4A2C" />
          </Svg>
        ) : null}
        {/* Plat op de kaart, zonder schaduw: waar je het ziet, daar ligt het. */}
        <Pix id={`stuk:${c}:${trap}`} maak={maakStuk} px={PX} style={{ position: 'absolute', left: cx + stukX * maat, top: cy - stukY * maat, opacity: vast ? 0.7 : 0.94 }} />
        <PixDoek id="puzzellijst" maak={lijst} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hudRuimte: { height: 10 },
  hint: { fontFamily: FONTS.medium, fontSize: 15, color: '#FFFFFF', textAlign: 'center', marginTop: -6 },
  kop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
});
