import { useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import * as B from '../../../spel/blok/nieuwB';
import { KLIEKJES } from '../../../spel/kliekjes';
import { makeRng } from '../../../spel/random';
import { t } from '../../../i18n';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudHearts, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import { fitText } from '../wereld/svg';
import type { GameProps } from './types';
import { Knop, Uitslag, useKlaar, tril, Vraag, WIT } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { Confetti, Kom, useTelOp } from '../blok/sfeer';

const W = WORLDS.kliekjes;
const LEVENS = 4;
/** De kleur van een kliekje: het bakje, het deksel en de rand. */
const KLEUR = [
  ['#FFE08A', '#F2B31B', '#B57F06'],
  ['#B9E8B4', '#4DB25A', '#2A7A37'],
  ['#B5D8FA', '#3F8FDD', '#1F5E9E'],
  ['#EBC4F3', '#B45CC9', '#7B2F8E'],
] as const;

/**
 * Kliekjes: zestien woorden, vier groepjes van vier. Sommige woorden passen bij twee kliekjes,
 * en dat is de bedoeling. Vier keer mis en het is gedaan.
 */
export function Kliekjes({ seed, onDone }: GameProps) {
  const { groepen, start } = useMemo(() => {
    const rng = makeRng(seed);
    const puzzel = rng.pick(KLIEKJES);
    return { groepen: puzzel, start: rng.shuffle(puzzel.flatMap((k) => k.woorden)) };
  }, [seed]);
  const [woorden, setWoorden] = useState(start);
  const [keuze, setKeuze] = useState<string[]>([]);
  const [open, setOpen] = useState<number[]>([]);
  const [zelf, setZelf] = useState(0);
  const [mis, setMis] = useState(0);
  const [gokken, setGokken] = useState<string[]>([]);
  const [zeg, setZeg] = useState(t('Zoek vier woorden die bij elkaar horen.', 'Find four words that belong together.'));
  const [keren, setKeren] = useState(0);
  const [schud] = useState(() => new Animated.Value(0));
  const klaar = useKlaar(onDone);
  const einde = open.length === 4;
  const score = zelf * 150 + (zelf === 4 ? (LEVENS - mis) * 100 : 0);

  const toon = useTelOp(score);
  const tik = (w: string) => {
    if (keuze.includes(w)) setKeuze(keuze.filter((k) => k !== w));
    else if (keuze.length < 4) {
      setKeuze([...keuze, w]);
      tril.tik();
    }
  };
  const kijk = () => {
    const sleutel = [...keuze].sort().join('|');
    if (gokken.includes(sleutel)) {
      setZeg(t('Dat groepje had je al geprobeerd.', 'You already tried that group.'));
      return;
    }
    setGokken([...gokken, sleutel]);
    const raak = groepen.map((g) => keuze.filter((k) => (g.woorden as string[]).includes(k)).length);
    const g = raak.indexOf(4);
    if (g >= 0) {
      const rest = woorden.filter((w) => !keuze.includes(w));
      setWoorden(rest);
      setKeuze([]);
      setOpen([...open, g]);
      setZelf(zelf + 1);
      setZeg(rest.length ? t(`Ja! Nog ${rest.length / 4} te gaan.`, `Yes! ${rest.length / 4} to go.`) : '');
      tril.juist();
      return;
    }
    tril.fout();
    Animated.sequence([-8, 8, -6, 4, 0].map((x) => Animated.timing(schud, { toValue: x, duration: 55, useNativeDriver: true }))).start();
    const n = mis + 1;
    setMis(n);
    if (n >= LEVENS) {
      setOpen([...open, ...groepen.map((_, i) => i).filter((i) => !open.includes(i))]);
      setWoorden([]);
      setKeuze([]);
      return;
    }
    setZeg(Math.max(...raak) === 3 ? t('Bijna! Drie van de vier horen samen.', 'Close! Three of the four belong together.') : t('Nee, die horen niet samen.', "No, those don't belong together."));
  };
  const hussel = () => {
    setWoorden(makeRng(seed + 1000 + keren).shuffle(woorden));
    setKeren(keren + 1);
  };

  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="koelkast" maak={B.koelkast} />}
      hud={
        <Hud>
          <HudScore value={toon} unit={t('punten', 'points')} grow />
          <HudHearts lives={LEVENS - mis} of={LEVENS} />
        </Hud>
      }
      panel={
        einde ? (
          <>
            <Uitslag goed={zelf === 4} titel={zelf === 4 ? (mis === 0 ? t('Zonder één fout!', 'Not a single mistake!') : t('Alle kliekjes gevonden', 'All leftovers sorted')) : t(`${zelf} van de 4 gevonden`, `${zelf} of the 4 found`)} punten={`+${score}`} />
            <Knop tekst={t('Bekijk je score', 'See your score')} onPress={() => klaar(score)} />
          </>
        ) : (
          <>
            <Text style={s.zeg} accessibilityLiveRegion="polite">
              {zeg}
            </Text>
            <View style={s.knoppen}>
              <Knop tekst={t('Husselen', 'Shuffle')} onPress={hussel} tone={WIT} style={s.half} />
              {keuze.length ? <Knop tekst={t('Wis', 'Clear')} onPress={() => setKeuze([])} tone={WIT} style={s.klein} /> : null}
              <Knop tekst={t('Kijk na', 'Check')} onPress={kijk} disabled={keuze.length < 4} style={s.half} />
            </View>
          </>
        )
      }
    >
      <View style={s.scene}>
        <Vraag kleur={W.ink} klein>
          {einde ? t('Zo zat het in elkaar', 'This is how it fit together') : t('Maak vier groepjes van vier', 'Make four groups of four')}
        </Vraag>
        <Measure style={s.vlak}>
          {(w, h) => {
            const gat = 9;
            // Alles in hele pixels van drie punten, anders wordt een bokaal wazig.
            const kol = Math.floor((Math.min(w - 8, 460) - gat * 3) / 12);
            const cw = kol * 3;
            const breed = cw * 4 + gat * 3;
            const rij3 = Math.max(18, Math.floor(Math.min(98, (h - 4 * 15 - 8) / 4) / 3));
            const ch = rij3 * 3;
            const plank = <Pix id={`rooster${breed}`} maak={() => B.rooster(breed / 3 + 4)} px={3} style={s.plank} />;
            const maat = Math.max(10.5, Math.min(...woorden.map((q) => fitText(q, cw - 10, 16.5, 0.6)), 16.5));
            const rijen = Array.from({ length: Math.ceil(woorden.length / 4) }, (_, i) => woorden.slice(i * 4, i * 4 + 4));
            return (
              <View style={{ width: breed }}>
                {open.map((g) => (
                  <View key={g} style={{ height: ch + 15, justifyContent: 'flex-end' }}>
                    <Kom y={-26} schaal={0.9} style={[s.schotel, { height: ch }]}>
                      <Pix id={`doos${breed}x${ch}:${g}`} maak={() => B.doos(breed / 3, rij3, KLEUR[g])} px={3} style={s.vol} />
                      <Text style={s.balkNaam} numberOfLines={1} adjustsFontSizeToFit>
                        {groepen[g].naam}
                      </Text>
                      <Text style={s.balkTekst} numberOfLines={2}>
                        {groepen[g].woorden.join(', ')}
                      </Text>
                    </Kom>
                    {plank}
                  </View>
                ))}
                <Animated.View style={{ transform: [{ translateX: schud }] }}>
                  {rijen.map((rij) => (
                    <View key={rij[0]} style={{ height: ch + 15, justifyContent: 'flex-end' }}>
                      <View style={[s.raster, { gap: gat }]}>
                        {rij.map((q) => {
                          const aan = keuze.includes(q);
                          return (
                            <Pressable key={q} accessibilityRole="button" accessibilityState={{ selected: aan }} accessibilityLabel={q} onPress={() => tik(q)} style={[s.bak, { width: cw, height: ch }, aan && s.bakAan]}>
                              <Pix id={`bokaal${kol}x${rij3}${aan}`} maak={() => B.bokaal(kol, rij3, aan)} px={3} style={s.vol} />
                              <View style={s.etiket}>
                                <Text style={[s.woordTekst, { fontSize: maat }]} numberOfLines={1}>
                                  {q}
                                </Text>
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>
                      {plank}
                    </View>
                  ))}
                </Animated.View>
              </View>
            );
          }}
        </Measure>
        {einde && zelf === 4 ? <Confetti zaad={7} aantal={40} /> : null}
      </View>
    </Stage>
  );
}

const s = StyleSheet.create({
  scene: { flex: 1, paddingTop: 12, paddingHorizontal: 18, gap: 4 },
  vlak: { justifyContent: 'center' },
  vol: { position: 'absolute', left: 0, top: 0 },
  raster: { flexDirection: 'row' },
  plank: { marginLeft: -6 },
  bak: { alignItems: 'center', justifyContent: 'center', paddingTop: 15 },
  bakAan: { transform: [{ translateY: -9 }] },
  etiket: { alignSelf: 'stretch', marginHorizontal: 5, height: 33, alignItems: 'center', justifyContent: 'center' },
  woordTekst: { fontFamily: FONTS.bold, letterSpacing: -0.3, color: '#16303F' },
  schotel: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingTop: 14, gap: 2 },
  balkNaam: { fontFamily: FONTS.bold, fontSize: 18, letterSpacing: -0.2, color: '#1A1E26' },
  balkTekst: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 19, color: '#262B35', textAlign: 'center' },
  zeg: { fontFamily: FONTS.semibold, fontSize: 16, color: '#FFFFFF', textAlign: 'center' },
  knoppen: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  klein: { width: 74 },
});
