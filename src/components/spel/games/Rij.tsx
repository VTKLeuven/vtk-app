import { Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { BEKEND, duizend, getal, km, land, LEUVEN, type Land } from '../../../spel/landen/landen';
import { meetlat, muur } from '../../../spel/blok/nieuwA';
import { makeRng } from '../../../spel/random';
import { FONTS, PLAY, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Knop, Uitslag, useKlaar, tril, Vraag } from '../blok/basis';
import { PixDoek } from '../blok/Pix';
import { Confetti, Kom, Vlag, Zweef } from '../blok/sfeer';

const W = WORLDS.rij;
const PER_REEKS = 5;

type Maat = { k: string; vraag: string; boven: string; onder: string; van: (l: Land) => number | undefined; toon: (v: number, l: Land) => string; /** Zo ver moeten twee landen minstens uit elkaar liggen. */ gat: (a: number, b: number) => boolean };
const komma = (v: number, d = 1) => v.toFixed(d).replace('.', t(',', '.'));
const keer = (f: number) => (a: number, b: number) => Math.max(a, b) / Math.min(a, b) >= f;
const plus = (n: number) => (a: number, b: number) => Math.abs(a - b) >= n;
const MATEN: Maat[] = [
  { k: 'opp', vraag: t('Van klein naar groot', 'From small to large'), boven: t('klein', 'small'), onder: t('groot', 'large'), van: (l) => l.km2, toon: (v) => `${duizend(Math.round(v))} km²`, gat: keer(1.35) },
  { k: 'inw', vraag: t('Van weinig naar veel inwoners', 'From few to many people'), boven: t('weinig', 'few'), onder: t('veel', 'many'), van: (l) => l.inwoners, toon: (v) => getal(v), gat: keer(1.35) },
  { k: 'noord', vraag: t('Welke hoofdstad ligt het noordelijkst?', 'Which capital is furthest north?'), boven: t('noord', 'north'), onder: t('zuid', 'south'), van: (l) => -l.plek[0], toon: (v, l) => `${l.hoofdstad}, ${komma(Math.abs(v), 0)}° ${v <= 0 ? t('noord', 'north') : t('zuid', 'south')}`, gat: plus(2.5) },
  { k: 'ver', vraag: t('Van dicht bij Leuven naar ver weg', 'How far is it from Leuven?'), boven: t('dichtbij', 'close'), onder: t('ver', 'far'), van: (l) => km(LEUVEN, l.plek), toon: (v, l) => `${l.hoofdstad}, ${duizend(Math.round(v / 10) * 10)} km`, gat: keer(1.18) },
  { k: 'leef', vraag: t('Waar worden mensen het oudst?', 'Where do people live longest?'), boven: t('jong', 'young'), onder: t('oud', 'old'), van: (l) => l.x.leef, toon: (v) => t(`gemiddeld ${komma(v)} jaar`, `${komma(v)} years on average`), gat: plus(2.2) },
  { k: 'bbp', vraag: t('Van arm naar rijk', 'From poor to rich'), boven: t('arm', 'poor'), onder: t('rijk', 'rich'), van: (l) => l.x.bbp, toon: (v) => t(`${duizend(Math.round(v / 100) * 100)} dollar per persoon`, `$${duizend(Math.round(v / 100) * 100)} per person`), gat: keer(1.4) },
  { k: 'bos', vraag: t('Hoeveel van het land is bos?', 'How much of the country is forest?'), boven: t('weinig', 'little'), onder: t('veel', 'a lot'), van: (l) => l.x.bos, toon: (v) => `${komma(v, 0)}% ${t('bos', 'forest')}`, gat: plus(6) },
  { k: 'kind', vraag: t('Van weinig naar veel kinderen', 'From few to many children'), boven: t('weinig', 'few'), onder: t('veel', 'many'), van: (l) => l.x.kind, toon: (v) => `${komma(v)} ${t('per vrouw', 'per woman')}`, gat: plus(0.35) },
  { k: 'dicht', vraag: t('Waar wonen ze het dichtst op elkaar?', 'Where are people most packed in?'), boven: t('ruim', 'roomy'), onder: t('vol', 'full'), van: (l) => l.x.dicht, toon: (v) => `${duizend(Math.round(v))} per km²`, gat: keer(1.5) },
];

/**
 * Op een rij: er ligt al een land, en je schuift er telkens één bij op de juiste plaats. Hoe
 * langer de rij, hoe krapper de gaten. Leg je er een fout, dan schuift ze zelf naar haar plaats.
 */
export function Rij({ seed, onDone }: GameProps) {
  const reeksen = useMemo(() => {
    const rng = makeRng(seed);
    const eerst = rng.pick(['opp', 'inw']);
    const maten = [MATEN.find((m) => m.k === eerst) as Maat, ...rng.shuffle(MATEN.filter((m) => m.k !== eerst)).slice(0, 2)];
    const op = new Set<string>();
    return maten.map((m) => {
      const uit: Land[] = [];
      for (const c of rng.shuffle(BEKEND)) {
        const l = land(c);
        const v = m.van(l);
        if (v === undefined || op.has(c) || uit.some((q) => !m.gat(m.van(q) as number, v))) continue;
        uit.push(l);
        if (uit.length === PER_REEKS + 1) break;
      }
      uit.forEach((l) => op.add(l.c));
      return { m, landen: uit };
    });
  }, [seed]);
  const [reeks, setReeks] = useState(0);
  const { m, landen } = reeksen[reeks];
  const [lijst, setLijst] = useState<Land[]>(() => [landen[0]]);
  const [n, setN] = useState(1);
  const [laatst, setLaatst] = useState<{ c: string; goed: boolean } | null>(null);
  const [juist, setJuist] = useState(0);
  const [hier, setHier] = useState(0);
  const klaar = useKlaar(onDone);
  const nieuw = landen[n];
  const waarde = (l: Land) => m.van(l) as number;

  const leg = (plek: number) => {
    if (!nieuw) return;
    const goed = (plek === 0 || waarde(lijst[plek - 1]) <= waarde(nieuw)) && (plek === lijst.length || waarde(lijst[plek]) >= waarde(nieuw));
    setLijst([...lijst, nieuw].sort((a, b) => waarde(a) - waarde(b)));
    setLaatst({ c: nieuw.c, goed });
    if (goed) {
      setJuist(juist + 1);
      setHier(hier + 1);
      tril.juist();
    } else tril.fout();
    setN(n + 1);
  };

  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="rijmuur" maak={muur} />}
      hud={
        <Hud>
          <HudScore value={`${reeks + 1}`} unit={t('van 3 reeksen', 'of 3 rows')} grow />
          <HudScore value={juist} unit={t('juist', 'correct')} />
        </Hud>
      }
      panel={
        nieuw ? (
          <View style={s.nieuw}>
            <Text style={s.nieuwKop}>{laatst ? (laatst.goed ? t('Juist! En waar komt deze?', 'Correct! And where does this one go?') : t('Fout, zo ligt het juist. En deze?', 'Wrong, it goes here. And this one?')) : t('Waar komt dit land?', 'Where does this country go?')}</Text>
            <Kom key={nieuw.c} y={34}>
              <Zweef hoog={5}>
                <View style={s.kaart}>
                  <Vlag c={nieuw.c} w={64} />
                  <View style={{ flex: 1 }}>
                    <Text style={[s.naamGroot, nieuw.n.length > 17 && { fontSize: 18, lineHeight: 23 }]} numberOfLines={2} adjustsFontSizeToFit>
                      {nieuw.n}
                    </Text>
                    <Text style={s.tipje}>{t('Tik op een plusje', 'Tap a plus')}</Text>
                  </View>
                </View>
              </Zweef>
            </Kom>
          </View>
        ) : (
          <>
            <Uitslag goed={hier >= 3} titel={hier === PER_REEKS ? t('Alles juist!', 'All correct!') : t(`${hier} van de ${PER_REEKS} juist`, `${hier} of ${PER_REEKS} correct`)} />
            <Knop
              tekst={reeks >= 2 ? t('Bekijk je score', 'See your score') : t('Volgende reeks', 'Next row')}
              onPress={() => {
                if (reeks >= 2) {
                  klaar(juist);
                  return;
                }
                setReeks(reeks + 1);
                setLijst([reeksen[reeks + 1].landen[0]]);
                setN(1);
                setLaatst(null);
                setHier(0);
              }}
            />
          </>
        )
      }
    >
      <View style={s.scene}>
        <Vraag kleur="#FFFFFF">{m.vraag}</Vraag>
        <Measure style={s.vlak}>
          {(w, h) => {
            const gaten = nieuw ? lijst.length + 1 : 0;
            const kaart = Math.min(64, (h - gaten * 34 - 56) / lijst.length - 6);
            const gat = nieuw ? Math.min(86, (h - 56 - lijst.length * (kaart + 6)) / gaten) : 0;
            return (
              <View style={{ width: Math.min(w, 460) }}>
                <PixDoek id="meetlat" maak={(_b, hh) => meetlat(hh)} px={3} style={s.lat} />
                <Text style={s.rand}>{m.boven}</Text>
                {lijst.map((l, i) => (
                  <View key={l.c}>
                    {nieuw ? <Gat h={gat} onPress={() => leg(i)} label={i === 0 ? t(`Voor ${l.n}`, `Before ${l.n}`) : t(`Tussen ${lijst[i - 1].n} en ${l.n}`, `Between ${lijst[i - 1].n} and ${l.n}`)} /> : null}
                    <Kom y={laatst?.c === l.c ? 40 : 0} schaal={laatst?.c === l.c ? 1.06 : 1} style={s.regel}>
                      <View style={[s.pin, laatst?.c === l.c && { backgroundColor: laatst.goed ? PLAY.good : PLAY.bad }]} />
                      <View style={[s.rij, { height: kaart }, laatst?.c === l.c && { boxShadow: `0px 0px 0px 3px ${laatst.goed ? PLAY.good : PLAY.bad}, 0px 5px 10px rgba(50, 8, 10, 0.35)` }]}>
                        <Vlag c={l.c} w={Math.min(54, (kaart - 10) * 1.33)} />
                        <View style={s.tekst}>
                          <Text style={[s.naam, l.n.length > 15 && { fontSize: kaart < 46 ? 13 : 15 }, kaart < 46 && l.n.length > 19 && { fontSize: 11.5 }]} numberOfLines={1} adjustsFontSizeToFit>
                            {l.n}
                          </Text>
                          {kaart >= 46 ? <Text style={s.waarde} numberOfLines={1}>{m.toon(waarde(l), l)}</Text> : null}
                        </View>
                        {kaart < 46 ? <Text style={s.waarde} numberOfLines={1}>{m.toon(waarde(l), l).split(', ').pop()}</Text> : null}
                      </View>
                    </Kom>
                  </View>
                ))}
                {nieuw ? <Gat h={gat} onPress={() => leg(lijst.length)} label={t(`Na ${lijst[lijst.length - 1].n}`, `After ${lijst[lijst.length - 1].n}`)} /> : null}
                <Text style={s.rand}>{m.onder}</Text>
              </View>
            );
          }}
        </Measure>
        {!nieuw && hier === PER_REEKS ? <Confetti key={reeks} zaad={reeks + 1} /> : null}
      </View>
    </Stage>
  );
}

function Gat({ h, onPress, label }: { h: number; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={{ top: 3, bottom: 3 }} style={[s.gat, { height: h }]}>
      {({ pressed }) => (
        <>
          <View style={[s.plus, pressed && { transform: [{ scale: 1.2 }] }]}>
            <Plus size={19} color="#5A1410" strokeWidth={3.6} />
          </View>
          <View style={[s.gleuf, pressed && { backgroundColor: 'rgba(255, 210, 63, 0.6)' }]} />
        </>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  scene: { flex: 1, paddingTop: 12, paddingHorizontal: 14, gap: 8 },
  vlak: { justifyContent: 'flex-start' },
  lat: { right: undefined, width: 39 },
  rand: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 26, color: '#FFFFFF', marginLeft: 54 },
  regel: { flexDirection: 'row', alignItems: 'center', marginVertical: 3 },
  pin: { width: 18, height: 18, borderRadius: 2, marginLeft: 10, marginRight: 8, backgroundColor: '#FFFFFF', borderWidth: 4, borderColor: '#5A1410' },
  gat: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  plus: { width: 32, height: 32, borderRadius: 16, marginLeft: 3, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 0px #C9B7A0' },
  gleuf: { flex: 1, height: 14, borderRadius: 7, marginLeft: 1, backgroundColor: 'rgba(60, 6, 14, 0.38)', boxShadow: 'inset 0px 2px 3px rgba(30, 0, 6, 0.5)' },
  rij: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFDF8', borderRadius: 13, paddingLeft: 8, paddingRight: 12, boxShadow: '0px 4px 0px #E2D2BF, 0px 8px 14px rgba(50, 8, 10, 0.3)' },
  tekst: { flexShrink: 1, flexGrow: 1, minWidth: 0 },
  naam: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 21, color: '#2A1210' },
  waarde: { fontFamily: FONTS.semibold, fontSize: 13.5, lineHeight: 18, color: '#A02A24' },
  nieuw: { gap: 10, paddingBottom: 6 },
  nieuwKop: { fontFamily: FONTS.bold, fontSize: 17, color: '#FFFFFF', textAlign: 'center' },
  kaart: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FFFDF8', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, boxShadow: '0px 5px 0px #E2D2BF, 0px 14px 24px rgba(30, 0, 6, 0.5)' },
  naamGroot: { fontFamily: FONTS.bold, fontSize: 24, lineHeight: 29, letterSpacing: -0.4, color: '#2A1210' },
  tipje: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19, color: '#7A5A54' },
});
