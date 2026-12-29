import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { maakZoeker } from '../../../spel/landen/antwoord';
import { landZoeker } from '../../../spel/landen/landen';
import { TOP10, type Top10 as Lijst } from '../../../spel/top10';
import { makeRng } from '../../../spel/random';
import { t } from '../../../i18n';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudHearts, HudScore, HudTimeBar } from '../wereld/Hud';
import { Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Knop, TypBlad, Typveld, Uitslag, useAftellen, useKlaar, useKrap, tril, Vraag, type Melding } from '../blok/basis';
import { Klap, Lampenbord, Studio } from '../blok/decor';
import { Confetti, useTelOp } from '../blok/sfeer';

const W = WORLDS.top10;
const MS = 90_000;
const LEVENS = 3;

function zoekerVoor(l: Lijst) {
  if (l.soort === 'land') return landZoeker;
  return maakZoeker(l.items.map((it, i) => ({ id: String(i), namen: [it.n, ...(it.a ?? '').split('/').map((q) => q.trim()).filter(Boolean)] })), { tikfout: !l.exact });
}

/**
 * De top 10: vul de lijst aan door te typen. Je mag drie keer mis zijn en je hebt anderhalve
 * minuut. Daarna zie je wat je vergeten bent, en dat is altijd iets stoms.
 */
export function Top10({ seed, onDone }: GameProps) {
  const lijsten = useMemo(() => {
    const rng = makeRng(seed);
    return rng.shuffle([rng.pick(TOP10.filter((l) => l.soort === 'land')), rng.pick(TOP10.filter((l) => l.soort === 'tekst'))]);
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [juist, setJuist] = useState<number[]>([]);
  const [mis, setMis] = useState<string[]>([]);
  const [melding, setMelding] = useState<Melding>(null);
  const [bijna, setBijna] = useState<{ id: string; naam: string } | null>(null);
  const [einde, setEinde] = useState<'tijd' | 'mis' | 'vol' | 'op' | null>(null);
  const [score, setScore] = useState(0);
  const klaar = useKlaar(onDone);
  const krap = useKrap(600);
  const heelKrap = useKrap(440);
  const toon = useTelOp(score, 300);
  const l = lijsten[ronde];
  const zoeker = useMemo(() => zoekerVoor(l), [l]);
  const klok = useAftellen(MS, ronde, einde === null, () => setEinde('tijd'));

  const plaats = (id: string) => (l.soort === 'land' ? l.items.findIndex((it) => it.c === id) : Number(id));
  const fout = (naam: string) => {
    if (mis.includes(naam.toLowerCase())) {
      setMelding({ tekst: t(`${naam} had je al geprobeerd.`, `You already tried ${naam}.`), soort: 'info' });
      return;
    }
    const next = [...mis, naam.toLowerCase()];
    setMis(next);
    setMelding({ tekst: t(`${naam} staat er niet bij.`, `${naam} isn't on it.`), soort: 'fout' });
    tril.fout();
    if (next.length >= LEVENS) setEinde('mis');
  };
  const zet = (id: string, naam: string) => {
    setBijna(null);
    const i = plaats(id);
    if (i < 0) {
      fout(naam);
      return;
    }
    if (juist.includes(i)) {
      setMelding({ tekst: t(`${naam} had je al.`, `You already had ${naam}.`), soort: 'info' });
      return;
    }
    const next = [...juist, i];
    setJuist(next);
    setScore(score + 1);
    setMelding({ tekst: t(`Ja, op ${i + 1}!`, `Yes, number ${i + 1}!`), soort: 'goed' });
    tril.juist();
    if (next.length === 10) setEinde('vol');
  };
  const antwoord = (tekst: string) => {
    setBijna(null);
    setMelding(null);
    const r = zoeker.zoek(tekst);
    if (!r && l.soort === 'land') setMelding({ tekst: t(`"${tekst.trim()}" kennen we niet als land. Dit kost je niks.`, `"${tekst.trim()}" isn't a country we know. No harm done.`), soort: 'info' });
    else if (!r) fout(tekst.trim()[0].toUpperCase() + tekst.trim().slice(1));
    else if (r.soort === 'bijna') setBijna(r);
    else zet(r.id, r.naam);
  };
  const titel = einde === 'vol' ? t('Alle tien! Zot.', 'All ten! Mad.') : einde === 'tijd' ? t(`Tijd op, ${juist.length} van de 10`, `Time's up, ${juist.length} out of 10`) : einde === 'mis' ? t(`Drie keer mis, ${juist.length} van de 10`, `Three mistakes, ${juist.length} out of 10`) : t(`${juist.length} van de 10`, `${juist.length} out of 10`);
  const opgeven = (
    <Pressable accessibilityRole="button" onPress={() => setEinde('op')} style={s.op}>
      <Text style={s.opTekst}>{t('Ik weet er geen meer', "I'm out of ideas")}</Text>
    </Pressable>
  );
  return (
    <Stage
      world={W}
      backdrop={<Studio />}
      hud={
        <Hud>
          <HudTimeBar fraction={klok.deel} seconds={klok.seconden} low={klok.over < 15000} />
          <HudHearts lives={LEVENS - mis.length} of={LEVENS} />
          <HudScore value={toon} />
        </Hud>
      }
      panel={
        einde ? (
          <>
            <Uitslag goed={juist.length >= 6 ? true : null} titel={titel}>
              {l.net}
            </Uitslag>
            <Knop
              tekst={ronde >= 1 ? t('Bekijk je score', 'See your score') : t('Volgende lijst', 'Next list')}
              onPress={() => {
                if (ronde >= 1) {
                  klaar(score);
                  return;
                }
                setRonde(1);
                setJuist([]);
                setMis([]);
                setMelding(null);
                setEinde(null);
              }}
            />
          </>
        ) : undefined
      }
    >
      <TypBlad
        world={W}
        doorzichtig
        boven={
          <>
            <Vraag kleur="#FFFFFF" klein>
              {l.v}
            </Vraag>
            {l.let && !einde && !heelKrap ? <Text style={s.let}>{l.let}</Text> : null}
            {einde ? null : (
              <>
                <Typveld leeg={krap ? opgeven : null} plaats={l.soort === 'land' ? t('Typ een land', 'Type a country') : t('Typ een antwoord', 'Type an answer')} onAntwoord={antwoord} melding={melding} bedoel={bijna?.naam} onBedoel={() => bijna && zet(bijna.id, bijna.naam)} zoeker={l.soort === 'land' ? landZoeker : undefined} />
                {krap ? null : opgeven}
              </>
            )}
          </>
        }
      >
        <View style={s.lijst}>
          <Lampenbord snel={einde === 'vol'} smal={krap && !einde}>
            <View style={krap && !einde ? s.twee : s.een}>
              {(krap && !einde ? [l.items.slice(0, 5), l.items.slice(5)] : [l.items]).map((kolom, k) => (
                <View key={k} style={s.kolom}>
                  {kolom.map((it, j) => {
                    const i = k * 5 + j;
                    const open = juist.includes(i);
                    const gemist = einde !== null && !open;
                    return (
                      <View key={it.n} style={s.plek}>
                        <Klap key={open ? 'open' : gemist ? 'gemist' : 'dicht'} vast={!open && !gemist} na={gemist ? 60 * i : 0}>
                          <View style={[s.rij, open && s.rijOpen, gemist && s.gemist]}>
                            <Text style={[s.nr, open && { color: '#1D2742' }]}>{i + 1}</Text>
                            {open || gemist ? (
                              <>
                                <Text style={[s.naam, (it.n.length > 22 || (krap && !einde && it.n.length > 10)) && { fontSize: 13 }, krap && !einde && it.n.length > 15 && { fontSize: 11 }, open && { color: '#1D2742' }]} numberOfLines={1} adjustsFontSizeToFit>
                                  {it.n}
                                </Text>
                                {krap && !einde ? null : (
                                  <Text style={[s.waarde, open && { color: '#4B3A00' }]} numberOfLines={1}>
                                    {it.w}
                                  </Text>
                                )}
                              </>
                            ) : (
                              <View style={s.streep} />
                            )}
                          </View>
                        </Klap>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>
          </Lampenbord>
        </View>
        {einde === 'vol' ? <Confetti key={ronde} zaad={ronde + 3} aantal={40} /> : null}
      </TypBlad>
    </Stage>
  );
}

const s = StyleSheet.create({
  let: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19, color: '#C9D3EC', textAlign: 'center' },
  op: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', borderRadius: 14, borderWidth: 2, borderColor: '#8C86D8', paddingHorizontal: 20 },
  opTekst: { fontFamily: FONTS.semibold, fontSize: 15, color: '#FFFFFF' },
  lijst: { flexShrink: 1, flexGrow: 1, maxHeight: 500, paddingHorizontal: 12, paddingTop: 2, paddingBottom: 6 },
  een: { flex: 1 },
  twee: { flex: 1, flexDirection: 'row', gap: 5 },
  kolom: { flex: 1, gap: 4 },
  plek: { flex: 1, minHeight: 15, maxHeight: 46 },
  rij: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: '#2B3FA6', paddingHorizontal: 11, borderTopWidth: 2, borderTopColor: '#5268D6', borderBottomWidth: 3, borderBottomColor: '#192868', overflow: 'hidden' },
  rijOpen: { backgroundColor: '#FFD23F', borderTopColor: '#FFEFA6', borderBottomColor: '#C9981A' },
  gemist: { backgroundColor: '#8E2540', borderTopColor: '#B84562', borderBottomColor: '#5A1226' },
  nr: { width: 22, fontFamily: FONTS.bold, fontSize: 16, color: '#FFFFFF' },
  streep: { flex: 1, height: 3, backgroundColor: 'rgba(255,255,255,0.18)', marginRight: 30 },
  naam: { flex: 1, fontFamily: FONTS.bold, fontSize: 16, color: '#FFFFFF' },
  waarde: { maxWidth: '50%', fontFamily: FONTS.semibold, fontSize: 13, color: '#FFFFFF' },
});
