import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { IS_EN, t } from '../../../i18n';
import { robinson } from '../../../spel/landen/kaart';
import { land, metLidwoord } from '../../../spel/landen/landen';
import { handel, PRODUCTEN, type Product } from '../../../spel/producten';
import { container, haven } from '../../../spel/blok/nieuwA';
import { makeRng } from '../../../spel/random';
import { useScreenSize } from '../../../layout';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage, useKeyHeight } from '../wereld/Stage';
import type { GameProps } from './types';
import { Bolletjes, Knop, Uitslag, useKlaar, tril, Vraag, WIT } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { PixKaart } from '../blok/PixKaart';
import { Confetti, Kom, Stempel, useTelOp, Vlag } from '../blok/sfeer';

const RONDES = 8;
/** Zonder tip, met de landen erbij, en met ook de kopers erbij. */
const PUNTEN = [100, 60, 30];
const W = WORLDS.douane;
const TINT = ['#B8431A', '#D9632B', '#EB8C4C', '#F4B27D', '#F9D2B0'];
const tint = (deel: number) => TINT[deel >= 25 ? 0 : deel >= 14 ? 1 : deel >= 8 ? 2 : deel >= 4 ? 3 : 4];

/**
 * Douanecontrole: een verzegelde container, en enkel de vrachtbrief: een kaart met waar dit
 * product wereldwijd vandaan komt, donkerder naarmate een land er meer van verkoopt. Raad wat
 * erin zit. Een tip toont de landen met hun aandeel, een tweede wie het koopt; elke tip kost punten.
 */
export function Douane({ seed, onDone }: GameProps) {
  const rondes = useMemo(() => {
    const rng = makeRng(seed);
    const kop = (p: Product) => handel(p.k).x[0][1];
    // Eerst producten met een duidelijke koploper, daarna alles door elkaar.
    const makkelijk = rng.shuffle(PRODUCTEN.filter((p) => kop(p) >= 28)).slice(0, 3);
    const rest = rng.shuffle(PRODUCTEN.filter((p) => !makkelijk.includes(p))).slice(0, RONDES - 3);
    return [...makkelijk, ...rest].map((p, i) => {
      const zelfde = rng.shuffle(PRODUCTEN.filter((q) => q !== p && q.groep === p.groep));
      const ander = rng.shuffle(PRODUCTEN.filter((q) => q !== p && q.groep !== p.groep));
      // Hoe verder, hoe meer de foute keuzes op het juiste antwoord lijken.
      const uit = i < 2 ? 1 : i < 5 ? 2 : 3;
      return { p, keuzes: rng.shuffle([p, ...zelfde.slice(0, uit), ...ander.slice(0, 3 - uit)]) };
    });
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [tips, setTips] = useState(0);
  const [keuze, setKeuze] = useState<Product | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const { p, keuzes } = rondes[ronde];
  const h = handel(p.k);
  const totaal = scores.reduce((a, b) => a + b, 0);
  const kleur = useMemo(() => Object.fromEntries(h.x.map(([c, d]) => [c, tint(d)])), [h]);
  const hoogte = useKeyHeight(66, 56);
  const hoog = useScreenSize().height > 740;

  const kies = (q: Product) => {
    if (keuze) return;
    setKeuze(q);
    const goed = q === p;
    setScores([...scores, goed ? PUNTEN[tips] : 0]);
    if (goed) tril.juist();
    else tril.fout();
  };
  const verder = () => {
    if (ronde + 1 >= RONDES) {
      klaar(totaal);
      return;
    }
    setRonde(ronde + 1);
    setTips(0);
    setKeuze(null);
  };
  const goed = keuze === p;
  const toon = useTelOp(totaal);
  const [kop, koper, deel] = [metLidwoord(h.x[0][0], true), metLidwoord(h.m[0][0], true), Math.round(h.x[0][1])];
  const zin = t(`${kop} verkoopt ${deel}% van wat er wereldwijd verhandeld wordt. ${koper} koopt het meest.`, `${kop} sells ${deel}% of what gets traded worldwide. ${koper} buys the most.`);

  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="haven" maak={haven} />}
      hud={
        <Hud>
          <Bolletjes van={RONDES} uitslagen={scores.map((v) => v / 100)} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        keuze ? (
          <>
            <Uitslag goed={goed} titel={goed ? t(`Klopt: ${p.n.toLowerCase()}!`, `Correct: ${p.n.toLowerCase()}!`) : t(`Nee, geen ${keuze.n.toLowerCase()} maar ${p.n.toLowerCase()}`, `No, not ${keuze.n.toLowerCase()} but ${p.n.toLowerCase()}`)} punten={goed ? `+${PUNTEN[tips]}` : undefined}>
              {p.weet ? `${zin} ${p.weet}` : zin}
            </Uitslag>
            <Knop tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgende container', 'Next container')} onPress={verder} />
          </>
        ) : (
          <>
            <Vraag kleur={W.ink} klein>
              {t('Wat zit er in de container?', "What's in the container?")}
            </Vraag>
            <View style={s.keuzes}>
              {keuzes.map((q) => (
                <Knop key={q.k} tekst={q.n} tone={WIT} hoogte={hoogte} maat={17} onPress={() => kies(q)} style={s.keuze} />
              ))}
            </View>
            <Knop
              tekst={tips === 0 ? t('Tip: toon de landen (dan nog 60 punten)', 'Hint: show the countries (60 points left)') : tips === 1 ? t('Tip: wie koopt het? (dan nog 30 punten)', 'Hint: who buys it? (30 points left)') : t('Geen tips meer', 'No more hints')}
              hoogte={48}
              maat={15}
              disabled={tips >= 2}
              onPress={() => {
                setTips(tips + 1);
                tril.tik();
              }}
            />
          </>
        )
      }
    >
      <View style={s.scene}>
        {tips === 0 && !keuze ? (
          <Kom key={ronde} y={-120} schaal={1}>
            <Pix id="container" maak={() => container()} px={hoog ? 2 : 1.5} style={s.container} />
          </Kom>
        ) : null}
        <Kom key={`brief${ronde}`} y={50} draai="-0.6deg" style={s.brief}>
          <View style={s.kop}>
            <View>
              <Text style={s.titel}>{t('Vrachtbrief', 'Waybill')}</Text>
              <Text style={s.nummer}>{t(`Container ${ronde + 1} van ${RONDES}`, `Container ${ronde + 1} of ${RONDES}`)}</Text>
            </View>
            <Streepjescode zaad={seed + ronde} />
          </View>
          <Measure>{(w, hh) => <Kaartje w={w} h={hh} kleur={kleur} />}</Measure>
          <View style={s.legende}>
            <Text style={s.legendeTekst}>{t('verkoopt weinig', 'sells a little')}</Text>
            {[...TINT].reverse().map((k) => (
              <View key={k} style={[s.blokje, { backgroundColor: k }]} />
            ))}
            <Text style={s.legendeTekst}>{t('veel', 'a lot')}</Text>
          </View>
          {tips > 0 || keuze ? <Rij titel={t('Verkopers', 'Sellers')} rij={h.x.slice(0, 5)} /> : null}
          {tips > 1 || keuze ? <Rij titel={t('Kopers', 'Buyers')} rij={h.m.slice(0, 5)} /> : null}
          {keuze ? <Stempel tekst={goed ? t('GOEDGEKEURD', 'APPROVED') : t('FOUT', 'WRONG')} kleur={goed ? '#157F4B' : '#C5281C'} graden={-10} maat={goed ? 25 : 34} style={s.stempel} /> : null}
        </Kom>
        {goed && keuze ? <Confetti key={ronde} zaad={ronde + 1} /> : null}
      </View>
    </Stage>
  );
}

function Kaartje({ w, h, kleur }: { w: number; h: number; kleur: Record<string, string> }) {
  const p = useMemo(() => robinson(w, h).p, [w, h]);
  return (
    <View style={{ width: w, height: h }}>
      <PixKaart p={p} w={w} h={h} px={1.5} stijl={{ basis: '#C3CFD6', kleur, hoog: 1 }} />
    </View>
  );
}

function Rij({ titel, rij }: { titel: string; rij: [string, number][] }) {
  return (
    <View style={s.rij}>
      <Text style={s.rijTitel}>{titel}</Text>
      <View style={s.landen}>
      {rij.map(([c, d]) => (
        <View key={c} style={s.land} accessible accessibilityLabel={`${land(c).n} ${Math.round(d)} ${t('procent', 'per cent')}`}>
          <Vlag c={c} w={30} hoek={3} />
          <Text style={s.landNaam} numberOfLines={1}>
            {KORT[c] ?? land(c).n}
          </Text>
          <Text style={s.deel}>{Math.round(d)}%</Text>
        </View>
      ))}
      </View>
    </View>
  );
}

function Streepjescode({ zaad }: { zaad: number }) {
  const d = useMemo(() => {
    const rng = makeRng(zaad);
    let uit = '';
    for (let x = 0; x < 74; ) {
      const b = 1 + rng.int(0, 2);
      uit += `M${x},0 h${b} v26 h${-b}z`;
      x += b + 1 + rng.int(0, 2);
    }
    return uit;
  }, [zaad]);
  return (
    <Svg width={76} height={26}>
      <Path d={d} fill="#17324A" />
    </Svg>
  );
}

const KORT: Record<string, string> = IS_EN ? { US: 'US', GB: 'UK', AE: 'UAE', SA: 'Saudi A.', NZ: 'N. Zealand', ZA: 'S. Africa', DO: 'Dom. Rep.', PG: 'Papua', KR: 'S. Korea', MH: 'Marshall' } : { US: 'VS', GB: 'VK', AE: 'Emiraten', SA: 'Saoedi-A.', NZ: 'N-Zeeland', ZA: 'Zuid-Afr.', DO: 'Dom. Rep.', PG: 'Papoea', KR: 'Z-Korea', MH: 'Marshall' };

const s = StyleSheet.create({
  scene: { flex: 1, paddingTop: 8, paddingHorizontal: 14, paddingBottom: 16, gap: 10 },
  container: { alignSelf: 'center', marginBottom: -22 },
  brief: { flex: 1, backgroundColor: '#FFFBEF', borderRadius: 4, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 10, gap: 6, boxShadow: '0px 3px 0px #D8CBA8, 0px 16px 30px rgba(5, 22, 34, 0.45)' },
  kop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 2, borderBottomColor: '#17324A', paddingBottom: 8 },
  titel: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 23, letterSpacing: -0.3, color: '#17324A' },
  nummer: { fontFamily: FONTS.medium, fontSize: 13, lineHeight: 17, color: '#5C6B7C' },
  legende: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  legendeTekst: { fontFamily: FONTS.medium, fontSize: 13, color: '#4C5A6C', marginHorizontal: 4 },
  blokje: { width: 20, height: 10, borderRadius: 2 },
  stempel: { position: 'absolute', right: 18, top: '24%', backgroundColor: '#FFFBEF' },
  rij: { gap: 3, borderTopWidth: 1, borderTopColor: '#E3DCC8', paddingTop: 6 },
  landen: { flexDirection: 'row', gap: 2 },
  rijTitel: { marginLeft: 4, fontFamily: FONTS.bold, fontSize: 12, color: '#17324A' },
  land: { flex: 1, minWidth: 0, alignItems: 'center', gap: 1 },
  landNaam: { fontFamily: FONTS.medium, fontSize: 11, letterSpacing: -0.2, color: '#34405E' },
  deel: { fontFamily: FONTS.bold, fontSize: 13, color: '#17324A' },
  keuzes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  keuze: { flexBasis: '46%', flexGrow: 1 },
});
