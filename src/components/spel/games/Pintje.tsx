import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';


import { t } from '../../../i18n';
import * as B from '../../../spel/blok/nieuwB';
import { land, metLidwoord } from '../../../spel/landen/landen';
import { BESTELLINGEN, BUURTEN, type Bestelling } from '../../../spel/pintje';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore, HudTimeBar } from '../wereld/Hud';
import { Measure, Stage, useKeyHeight } from '../wereld/Stage';
import type { GameProps } from './types';
import { Knop, Uitslag, useAftellen, useKlaar, tril } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { Confetti, Kom, useTelOp, Vlag } from '../blok/sfeer';

const W = WORLDS.pintje;
const RONDES = 10;
const MS = 15_000;

/**
 * Een pintje, alstublieft: iemand bestelt een pintje in zijn eigen taal. In welk land zit je op
 * café? De foute keuzes zijn landen die erop lijken, dus kijk naar de rare letters.
 */
export function Pintje({ seed, onDone }: GameProps) {
  const rondes = useMemo(() => {
    const rng = makeRng(seed);
    const van = (g: number, n: number) => rng.shuffle(BESTELLINGEN.filter((b) => b.graad === g)).slice(0, n);
    return [...van(1, 3), ...van(2, 4), ...van(3, 3)].map((b) => {
      const niet = new Set([b.c, ...(b.ook ?? '').split(' ')]);
      const dicht = rng.shuffle([...new Set(BUURTEN.filter((r) => r.split(' ').includes(b.c)).flatMap((r) => r.split(' ')))].filter((c) => !niet.has(c)));
      const rest = rng.shuffle(BESTELLINGEN.map((q) => q.c).filter((c) => !niet.has(c) && !dicht.includes(c)));
      return { b, keuzes: rng.shuffle([b.c, ...[...dicht, ...rest].slice(0, 3)]) };
    });
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [antwoord, setAntwoord] = useState<{ goed: boolean; punten: number; c: string | null } | null>(null);
  const [score, setScore] = useState(0);
  const klaar = useKlaar(onDone);
  const { b, keuzes } = rondes[ronde];
  const klok = useAftellen(MS, ronde, antwoord === null, () => sluit(null));
  function sluit(c: string | null) {
    if (antwoord) return;
    const goed = c === b.c;
    const punten = goed ? 100 + Math.round((50 * klok.overNu()) / MS) : 0;
    setAntwoord({ goed, punten, c });
    setScore(score + punten);
    if (goed) tril.juist();
    else tril.fout();
  }
  const toon = useTelOp(score);
  const hoogte = useKeyHeight(74, 62);
  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="kroeg" maak={B.kroeg} />}
      hud={
        <Hud>
          <HudTimeBar fraction={klok.deel} seconds={klok.seconden} low={klok.over < 4000} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        antwoord ? (
          <>
            <Uitslag goed={antwoord.goed} titel={antwoord.goed ? t(`Santé! Je zit in ${land(b.c).n}`, `Cheers! You're in ${metLidwoord(b.c)}`) : t(`Nee, je zit in ${land(b.c).n}`, `No, you're in ${metLidwoord(b.c)}`)} punten={antwoord.goed ? `+${antwoord.punten}` : undefined}>
              {uitleg(b)}
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Nog eentje', 'One more')}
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
          <>
            <Text style={s.vraag}>{t('In welk land zit je op café?', 'Which country is this bar in?')}</Text>
            <View style={s.keuzes}>
              {keuzes.map((c) => (
                <Knop key={c} tekst={land(c).n} tone={W} hoogte={hoogte} maat={17} onPress={() => sluit(c)} style={s.keuze} links={<Vlag c={c} w={38} hoek={4} />} />
              ))}
            </View>
          </>
        )
      }
    >
      <View style={s.scene}>
        <Kom key={ronde} y={26} style={s.ballonVak}>
          <View style={s.ballon} accessible accessibilityLabel={b.z}>
            <Text style={[s.zin, b.z.length > 22 && s.zinLang]}>{b.z}</Text>
          </View>
          <View style={s.punt} />
        </Kom>
        <Measure style={s.toog}>{(w, h) => <Toog w={w} h={h} vol={antwoord ? (antwoord.goed ? 1 : 1 - klok.deel) : 1 - klok.deel} loopt={!antwoord} gehad={ronde} land={antwoord ? b.c : null} />}</Measure>
        {antwoord?.goed ? <Confetti key={ronde} zaad={ronde + 1} kleuren={['#FFD23F', '#FFFFFF', '#F2A83B', '#FFF1C9']} /> : null}
      </View>
    </Stage>
  );
}

function uitleg(b: Bestelling) {
  const taal = t(`Dat was ${b.taal}.`, `That was ${b.taal}.`);
  return b.zeg ? `${taal} ${t('Je zegt het zo', 'You say it like this')}: "${b.zeg}".` : taal;
}

/** De toog met de cafébaas en de tapkraan. Het glas loopt vol zolang de klok loopt: vol is te laat. */
function Toog({ w, h, vol, loopt, gehad, land: c }: { w: number; h: number; vol: number; loopt: boolean; gehad: number; land: string | null }) {
  const px = Math.max(1.5, Math.min(4, Math.floor((h / B.TOOG_H) * 2) / 2));
  const kol = Math.ceil(w / px);
  const m = B.glasPlek(kol);
  const n = Math.round(vol * B.GLAS_N);
  return (
    <View style={{ width: w, height: h, justifyContent: 'flex-end', overflow: 'hidden' }} accessible={false}>
      <View style={{ height: B.TOOG_H * px }}>
        <Pix id={`toog${kol}:${loopt}:${gehad}`} maak={() => B.toog(kol, loopt, gehad)} px={px} />
        {loopt ? <View style={{ position: 'absolute', left: m * px, top: 39 * px, width: 2 * px, height: Math.max(0, 25 - n) * px, backgroundColor: '#F7B52C' }} /> : null}
        <Pix id={`pint${n}`} maak={() => B.pint(n)} px={px} style={{ position: 'absolute', left: (m - 11) * px, top: 33 * px }} />
      </View>
      {c ? (
        <Kom y={-24} schaal={0.6} style={{ position: 'absolute', left: (m + 13) * px, bottom: 20 * px }}>
          <View style={s.viltje}>
            <Vlag c={c} w={60} />
          </View>
        </Kom>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  scene: { flex: 1, paddingTop: 58, gap: 14 },
  ballonVak: { marginHorizontal: 18 },
  ballon: { backgroundColor: '#FFFDF6', borderRadius: 6, paddingHorizontal: 18, paddingVertical: 22, alignItems: 'center', boxShadow: '0px 4px 0px #C9B88E' },
  zin: { fontFamily: FONTS.bold, fontSize: 29, lineHeight: 40, color: '#1D2742', textAlign: 'center' },
  zinLang: { fontSize: 25, lineHeight: 35 },
  punt: { position: 'absolute', bottom: -8, left: '20%', width: 22, height: 14, backgroundColor: '#FFFDF6', boxShadow: '0px 4px 0px #C9B88E' },
  toog: { justifyContent: 'flex-end' },
  viltje: { width: 84, height: 72, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFF7E2', borderWidth: 4, borderColor: '#C8372D', boxShadow: '0px 4px 0px #8F1C14' },
  vraag: { fontFamily: FONTS.bold, fontSize: 19, color: '#FFFFFF', textAlign: 'center' },
  keuzes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  keuze: { flexBasis: '46%', flexGrow: 1 },
});
