import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';


import { t } from '../../../i18n';
import * as B from '../../../spel/blok/nieuwB';
import { land } from '../../../spel/landen/landen';
import { STELLINGEN } from '../../../spel/zever';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore, HudTimeBar } from '../wereld/Hud';
import { Measure, Stage, useKeyHeight } from '../wereld/Stage';
import type { GameProps } from './types';

import { Knop, Uitslag, useAftellen, useKlaar, tril } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { Confetti, isRustig, Kom, Stempel, useTelOp, Vlag } from '../blok/sfeer';

const W = WORLDS.zever;
const RONDES = 12;
const MS = 14_000;
const ECHT = { key: '#35C27E', keyInk: '#062E1A', keyEdge: '#1D8A55' };
const ONZIN = { key: '#FF7A6B', keyInk: '#4A0E07', keyEdge: '#C24335' };

/**
 * Echt of zever: straffe uitspraken over landen. Klopt het, of zit iemand te zeveren? Wie snel
 * is, krijgt tot 50 punten extra. Na elke stelling lees je hoe het echt zit, zonder dat de klok loopt.
 */
export function Zever({ seed, onDone }: GameProps) {
  const rondes = useMemo(() => {
    const rng = makeRng(seed);
    // Ongeveer de helft is zever, zodat altijd hetzelfde tikken niet loont.
    const onwaar = rng.int(5, 7);
    return rng.shuffle([...rng.shuffle(STELLINGEN.filter((x) => !x.w)).slice(0, onwaar), ...rng.shuffle(STELLINGEN.filter((x) => x.w)).slice(0, RONDES - onwaar)]);
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [antwoord, setAntwoord] = useState<{ goed: boolean; punten: number; telaat: boolean } | null>(null);
  const [score, setScore] = useState(0);
  const klaar = useKlaar(onDone);
  const x = rondes[ronde];
  const klok = useAftellen(MS, ronde, antwoord === null, () => sluit(null));
  function sluit(zegt: boolean | null) {
    if (antwoord) return;
    const goed = zegt === x.w;
    const punten = goed ? 100 + Math.round((50 * klok.overNu()) / MS) : 0;
    setAntwoord({ goed, punten, telaat: zegt === null });
    setScore(score + punten);
    if (goed) tril.juist();
    else tril.fout();
  }
  const toon = useTelOp(score);
  const hoogte = useKeyHeight(96, 78);
  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="kamer" maak={B.kamer} />}
      hud={
        <Hud>
          <HudTimeBar fraction={klok.deel} seconds={klok.seconden} low={klok.over < 4000} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        antwoord ? (
          <>
            <Uitslag goed={antwoord.goed} titel={`${antwoord.telaat ? t('Te laat', 'Too late') : antwoord.goed ? t('Juist', 'Correct') : t('Mis', 'Wrong')}, ${x.w ? t('dat is echt waar', "that's a fact") : t('dat is zever', "that's a fib")}`} punten={antwoord.goed ? `+${antwoord.punten}` : undefined}>
              {x.u}
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgende', 'Next')}
              onPress={() => {
                if (ronde + 1 >= RONDES) {
                  klaar(score);
                  return;
                }
                setAntwoord(null);
                setRonde(ronde + 1);
              }}
            />
          </>
        ) : (
          <View style={s.keuzes}>
            <Knop tekst={t('Echt', 'Fact')} tone={ECHT} hoogte={hoogte} maat={26} onPress={() => sluit(true)} style={s.keuze} />
            <Knop tekst={t('Zever', 'Fib')} tone={ONZIN} hoogte={hoogte} maat={26} onPress={() => sluit(false)} style={s.keuze} />
          </View>
        )
      }
    >
      <View style={s.scene}>
        <View style={s.kast}>
          <Measure>{(w, h) => <Meter w={w} h={h} stand={antwoord ? (x.w ? -1 : 1) : 0} onrust={klok.over < 4000 ? 2 : 1} />}</Measure>
        </View>
        <View style={s.rol}>
          <Kom key={ronde} y={-70} schaal={1} style={s.papier}>
            <Gaatjes />
            <View style={s.inhoud}>
              <View style={s.kopje}>
                <Vlag c={x.c} w={44} />
                <Text style={s.land} numberOfLines={2}>
                  {land(x.c).n}
                </Text>
                <Text style={s.teller}>{`${ronde + 1}/${RONDES}`}</Text>
              </View>
              <View style={s.midden}>
                <Text style={[s.stelling, x.v.length > 88 && { fontSize: 20, lineHeight: 27 }]} accessibilityRole="header">
                  {x.v}
                </Text>
              </View>
              <Krabbel woest={!!antwoord && !x.w} />
              {antwoord ? <Stempel tekst={x.w ? t('ECHT', 'FACT') : t('ZEVER', 'FIB')} kleur={x.w ? '#128052' : '#C92F24'} graden={x.w ? -8 : 7} maat={38} style={s.stempel} /> : null}
            </View>
            <Gaatjes />
          </Kom>
        </View>
        {antwoord?.goed ? <Confetti key={ronde} zaad={ronde + 1} /> : null}
      </View>
    </Stage>
  );
}

/** De gaatjes langs de rand van kettingpapier. */
const Gaatjes = memo(function Gaatjes() {
  return (
    <View style={s.gaatjes}>
      {Array.from({ length: 14 }, (_, i) => (
        <View key={i} style={s.gat} />
      ))}
    </View>
  );
});

/** De lijn die de naald op het papier tekent: rustig, of helemaal van slag bij zever. */
function Krabbel({ woest }: { woest: boolean }) {
  return <Measure style={s.krabbel}>{(w) => <Pix id={`krabbel${Math.floor(w / 2)}${woest}`} maak={() => B.krabbel(Math.floor(w / 2), woest)} px={2} />}</Measure>;
}

/** De kast van de leugendetector: de wijzer trilt zolang je twijfelt en slaat uit naar het antwoord. */
function Meter({ w, h, stand, onrust }: { w: number; h: number; stand: -1 | 0 | 1; onrust: number }) {
  const [kol, rij] = [Math.floor(w / 3), Math.max(34, Math.floor(h / 3))];
  const v = B.vensterMaat(kol, rij);
  const [hoek, setHoek] = useState(0);
  useEffect(() => {
    if (isRustig()) return;
    let n = 0;
    const timer = setInterval(() => {
      n += 1;
      // Zonder antwoord zwaait hij wat; met een antwoord schiet hij door en komt hij tot rust.
      setHoek(stand === 0 ? [-6, -2, 4, 8, 5, -1, -7, -3, 2, 7, 1, -5][n % 12] * onrust * 0.8 : stand * (40 + Math.max(0, 16 - n) * (n % 2 ? 1 : -0.8)));
      if (stand !== 0 && n > 16) clearInterval(timer);
    }, onrust > 1 ? 80 : 130);
    return () => clearInterval(timer);
  }, [stand, onrust]);
  const g = Math.round((isRustig() ? stand * 40 : hoek) / 2) * 2;
  return (
    <View style={{ width: kol * 3, height: rij * 3 }} accessible={false}>
      <Pix id={`detector${kol}x${rij}`} maak={() => B.detector(kol, rij)} px={3} />
      <Pix id={`naald${kol}x${rij}:${g}`} maak={() => B.naald(kol, rij, g)} px={3} style={{ position: 'absolute', left: v.x * 3, top: v.y * 3 }} />
    </View>
  );
}

const s = StyleSheet.create({
  scene: { flex: 1, paddingTop: 14, paddingHorizontal: 18 },
  kast: { flexBasis: 176, flexShrink: 1, minHeight: 118, zIndex: 2 },
  rol: { flexGrow: 1, flexShrink: 0, flexBasis: 230, marginTop: -21, marginLeft: 26, marginRight: 38, overflow: 'hidden', zIndex: 3 },
  papier: { flex: 1, marginBottom: 18, flexDirection: 'row', backgroundColor: '#FFFEFA', borderTopWidth: 6, borderTopColor: '#CFC8DE', boxShadow: '0px 4px 0px #CBBFE6' },
  gaatjes: { width: 18, paddingVertical: 12, alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'rgba(106, 63, 181, 0.07)' },
  gat: { width: 6, height: 6, backgroundColor: '#5B36A4' },
  krabbel: { flexGrow: 0, flexShrink: 0, flexBasis: 28 },
  inhoud: { flex: 1, paddingHorizontal: 12, paddingTop: 22, paddingBottom: 12, gap: 8 },
  kopje: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  land: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: '#4C4468' },
  teller: { fontFamily: FONTS.semibold, fontSize: 14, color: '#6E6690', fontVariant: ['tabular-nums'] },
  midden: { flex: 1, justifyContent: 'center' },
  stelling: { fontFamily: FONTS.bold, fontSize: 23, lineHeight: 30, letterSpacing: -0.3, color: '#231A3D' },
  stempel: { position: 'absolute', right: 6, bottom: 26, backgroundColor: 'rgba(255,254,250,0.82)' },
  keuzes: { flexDirection: 'row', gap: 12 },
  keuze: { flex: 1 },
});
