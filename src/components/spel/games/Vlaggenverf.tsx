import { useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';


import { t } from '../../../i18n';
import * as B from '../../../spel/blok/nieuwB';
import { metLidwoord } from '../../../spel/landen/landen';
import { raakt, VERF, VERFVLAGGEN, type Verf } from '../../../spel/verf';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Bolletjes, Knop, Uitslag, useKlaar, tril, Vraag } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { Confetti, Kom, Stempel, useTelOp, Vlag } from '../blok/sfeer';

const W = WORLDS.vlaggenverf;
const RONDES = 7;

/**
 * Vlaggenverf: de lijnen van een vlag staan al op het doek, jij kiest de kleuren. Kies een pot en
 * tik op een vlak. De volgorde is wat het moeilijk maakt: Rusland of Slovenië, Mali of Guinee.
 */
export function Vlaggenverf({ seed, onDone }: GameProps) {
  const rondes = useMemo(() => {
    const rng = makeRng(seed);
    const van = (g: number, n: number) => rng.shuffle(VERFVLAGGEN.filter((x) => x.graad === g)).slice(0, n);
    return [...van(1, 2), ...van(2, 3), ...van(3, 2)].map((vlag) => {
      const nodig = [...new Set(vlag.vlakken.map((b) => b.k))];
      const rest = rng.shuffle((Object.keys(VERF) as Verf[]).filter((k) => !nodig.includes(k)));
      return { vlag, potten: rng.shuffle([...nodig, ...rest.slice(0, 6 - nodig.length)]) };
    });
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [pot, setPot] = useState<Verf | null>(null);
  const [verf, setVerf] = useState<(Verf | null)[]>([]);
  const [klaarMet, setKlaarMet] = useState<number | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const { vlag, potten } = rondes[ronde];
  const totaal = scores.reduce((a, b) => a + b, 0);
  const op = vlag.vlakken.map((_, i) => verf[i] ?? null);
  const aantal = vlag.vlakken.filter((b, i) => b.k === op[i]).length;
  const vol = op.every((k) => k !== null);

  const toon = useTelOp(totaal);
  const [schud] = useState(() => new Animated.Value(0));

  const tik = (x: number, y: number) => {
    if (klaarMet !== null) return;
    if (!pot) {
      // Zonder verf kan je niet schilderen: de potten zwaaien.
      Animated.sequence([-9, 8, -6, 4, 0].map((v) => Animated.timing(schud, { toValue: v, duration: 60, useNativeDriver: true }))).start();
      return;
    }
    for (let i = vlag.vlakken.length - 1; i >= 0; i -= 1) {
      if (raakt(vlag.vlakken[i], x, y)) {
        const next = [...op];
        next[i] = pot;
        setVerf(next);
        tril.tik();
        return;
      }
    }
  };
  const kijkNa = () => {
    const juist = vlag.vlakken.filter((b, i) => b.k === op[i]).length;
    const punten = Math.round((100 * juist) / vlag.vlakken.length);
    setKlaarMet(punten);
    setScores([...scores, punten]);
    if (punten === 100) tril.juist();
    else tril.fout();
  };

  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="atelier" maak={B.atelier} />}
      hud={
        <Hud>
          <Bolletjes van={RONDES} uitslagen={scores.map((q) => q / 100)} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        klaarMet !== null ? (
          <>
            <Uitslag goed={klaarMet === 100} titel={klaarMet === 100 ? t('Helemaal juist!', 'All correct!') : klaarMet > 0 ? t(`${aantal} van de ${vlag.vlakken.length} vlakken juist`, `${aantal} of ${vlag.vlakken.length} parts correct`) : t('Oei, geen enkel vlak juist', 'Oops, not a single part correct')} punten={`+${klaarMet}`}>
              <View style={s.echt}>
                <Vlag c={vlag.c} w={76} />
                <Text style={s.echtTekst}>{t(`Dit is de echte vlag van ${metLidwoord(vlag.c)}.`, `This is the real flag of ${metLidwoord(vlag.c)}.`)}</Text>
              </View>
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgende vlag', 'Next flag')}
              onPress={() => {
                if (ronde + 1 >= RONDES) {
                  klaar(totaal);
                  return;
                }
                setRonde(ronde + 1);
                setVerf([]);
                setPot(null);
                setKlaarMet(null);
              }}
            />
          </>
        ) : (
          <>
            <Text style={s.hint}>{pot ? t(`Tik op een vlak om het ${VERF[pot].naam} te maken`, `Tap a part to paint it ${VERF[pot].naam}`) : t('Kies eerst een pot verf', 'Pick a pot of paint first')}</Text>
            <Animated.View style={[s.potten, { transform: [{ translateX: schud }] }]}>
              {potten.map((k) => (
                <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: pot === k }} accessibilityLabel={VERF[k].naam} onPress={() => setPot(k)} style={[s.pot, pot === k && s.potAan]}>
                  <Pix id={`pot${k}`} maak={() => B.verfpot(VERF[k].hex)} px={2.5} />
                </Pressable>
              ))}
            </Animated.View>
            <Knop tekst={t('Klaar', 'Done')} onPress={kijkNa} disabled={!vol} />
          </>
        )
      }
    >
      <View style={s.scene}>
        <Vraag kleur={W.ink}>{t(`De vlag van ${metLidwoord(vlag.c)}`, `The flag of ${metLidwoord(vlag.c)}`)}</Vraag>
        {vlag.noot ? <Text style={s.noot}>{vlag.noot}</Text> : null}
        <Measure>
          {(w, h) => {
            const px = Math.max(2, Math.floor((Math.min(w - 40, (h - 96) * 1.5, 440) / B.DOEK_W) * 2) / 2);
            const [bw, bh] = [B.DOEK_W * px, B.DOEK_H * px];
            const [kol, rij] = [Math.floor(w / 3), Math.floor((h + 12) / 3)];
            return (
              <View style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center' }}>
                <Pix id={`ezel${kol}x${rij}:${bw}`} maak={() => B.ezel(kol, rij, Math.ceil(bw / 3) + 6, Math.ceil(bh / 3) + 6)} px={3} style={s.ezel} />
                <Kom key={ronde} y={-30} schaal={0.96} style={s.doek}>
                  <View
                    accessibilityLabel={t('Het doek', 'The canvas')}
                    onStartShouldSetResponder={() => true}
                    onResponderRelease={(e: GestureResponderEvent) => tik((e.nativeEvent.locationX / bw) * 90, (e.nativeEvent.locationY / bw) * 90)}
                    style={{ width: bw, height: bh, overflow: 'hidden' }}
                  >
                    <View pointerEvents="none">
                      <Pix id={`doek${vlag.c}:${op.join()}:${klaarMet}`} maak={() => B.verfdoek(vlag.vlakken, op, vlag.vlakken.map((b, i) => klaarMet !== null && op[i] !== b.k))} px={px} />
                    </View>
                  </View>
                  {klaarMet === 100 ? <Stempel tekst={t('PERFECT', 'PERFECT')} kleur="#157F4B" maat={26} style={s.stempel} /> : null}
                </Kom>
              </View>
            );
          }}
        </Measure>
        {klaarMet === 100 ? <Confetti key={ronde} zaad={ronde + 1} /> : null}
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  scene: { flex: 1, paddingTop: 14, paddingHorizontal: 14, gap: 4 },
  noot: { fontFamily: FONTS.medium, fontSize: 14, color: '#5D4632', textAlign: 'center' },
  doek: { padding: 6, backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#D8CDB8', boxShadow: '0px 5px 0px #A9977A' },
  ezel: { position: 'absolute', left: 0, top: 0 },
  stempel: { position: 'absolute', right: 6, bottom: 2, backgroundColor: 'rgba(255,255,255,0.86)' },
  hint: { fontFamily: FONTS.bold, fontSize: 16, color: '#FFFFFF', textAlign: 'center' },
  potten: { flexDirection: 'row', justifyContent: 'space-between' },
  pot: { width: 56, height: 66, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  potAan: { backgroundColor: '#FFF6E2', transform: [{ translateY: -7 }], boxShadow: '0px 5px 0px #3C220C' },
  echt: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  echtTekst: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21, color: '#34405E' },
});
