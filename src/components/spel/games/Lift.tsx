import { useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import * as B from '../../../spel/blok/nieuwB';
import { BEKEND, duizend, getal, land, landZoeker, metLidwoord, type Werelddeel } from '../../../spel/landen/landen';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Bolletjes, Knop, TypBlad, Typveld, Uitslag, useKlaar, useKrap, tril, type Melding } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { Confetti, Kom, useTelOp, useVeer, Vlag } from '../blok/sfeer';

const W = WORLDS.lift;
const RONDES = 4;
const MIN = 3;
const MAX = 6;
type Lading = { max: number; delen: Werelddeel[] | null; waar: string };
const LADINGEN: Lading[][] = [
  [{ max: 60e6, delen: ['EU'], waar: t('uit Europa', 'from Europe') }, { max: 100e6, delen: ['EU'], waar: t('uit Europa', 'from Europe') }],
  [{ max: 100e6, delen: ['AF'], waar: t('uit Afrika', 'from Africa') }, { max: 200e6, delen: ['AF'], waar: t('uit Afrika', 'from Africa') }],
  [{ max: 100e6, delen: ['ZA', 'NA'], waar: t('uit Amerika, noord of zuid', 'from the Americas') }, { max: 250e6, delen: ['AS'], waar: t('uit Azië', 'from Asia') }],
  [{ max: 500e6, delen: null, waar: t('van overal', 'from anywhere') }, { max: 1000e6, delen: null, waar: t('van overal', 'from anywhere') }],
];
const KLEUR = ['#D8433A', '#2F6CB3', '#2E9B5B', '#8E4FC1', '#E9871E', '#12877F'];

const PX = 3;
/** Zoals we het tonen, zodat de som op het bord klopt met de getallen erboven. */
const mensen = (c: string) => {
  const n = land(c).inwoners;
  return n >= 1e8 ? Math.round(n / 1e6) * 1e6 : n >= 1e6 ? Math.round(n / 1e5) * 1e5 : n;
};

/**
 * Volle lift: stop hele landen in een lift tot hij zo vol mogelijk zit. Eén land te veel en hij
 * zakt door. Je ziet pas hoeveel inwoners een land heeft als het binnen is.
 */
export function Lift({ seed, onDone }: GameProps) {
  const rondes = useMemo(() => {
    const rng = makeRng(seed);
    return LADINGEN.map((l) => rng.pick(l));
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [in_, setIn] = useState<string[]>([]);
  const [melding, setMelding] = useState<Melding>(null);
  const [bijna, setBijna] = useState<{ id: string; naam: string } | null>(null);
  const [einde, setEinde] = useState<{ punten: number; stuk: boolean; op?: string[] } | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const krap = useKrap();
  const l = rondes[ronde];
  const som = in_.reduce((a, c) => a + mensen(c), 0);
  const totaal = scores.reduce((a, b) => a + b, 0);
  const toon = useTelOp(totaal);

  const sluit = (lijst: string[]) => {
    const samen = lijst.reduce((a, c) => a + mensen(c), 0);
    const stuk = samen > l.max;
    const punten = stuk ? 0 : Math.round((100 * samen) / l.max);
    setEinde({ punten, stuk });
    setScores([...scores, punten]);
    if (stuk) tril.fout();
    else tril.juist();
  };
  /** Weet je er geen meer, dan tonen we welke bekende landen er nog goed bij konden. */
  const geefOp = () => {
    const over = MIN - in_.length;
    const lijst = BEKEND.filter((c) => !in_.includes(c) && mensen(c) > l.max / 40 && som + mensen(c) <= l.max && (!l.delen || land(c).delen.some((d) => l.delen?.includes(d)))).slice(0, 45);
    let best: string[] = [];
    let vol = 0;
    const zoek = (van: number, gekozen: string[], samen: number) => {
      if (gekozen.length === over) {
        if (samen > vol) {
          vol = samen;
          best = gekozen;
        }
        return;
      }
      for (let i = van; i < lijst.length; i += 1) if (samen + mensen(lijst[i]) <= l.max) zoek(i + 1, [...gekozen, lijst[i]], samen + mensen(lijst[i]));
    };
    zoek(0, [], som);
    setBijna(null);
    setEinde({ punten: 0, stuk: false, op: best });
    setScores([...scores, 0]);
    tril.fout();
  };
  const stap = (c: string) => {
    setBijna(null);
    if (in_.includes(c)) {
      setMelding({ tekst: t(`${land(c).n} zit er al in.`, `${metLidwoord(c, true)} is already in.`), soort: 'info' });
      return;
    }
    if (l.delen && !land(c).delen.some((d) => l.delen?.includes(d))) {
      setMelding({ tekst: t(`${land(c).n} kan niet mee: enkel landen ${l.waar}.`, `${metLidwoord(c, true)} can't come: only countries ${l.waar}.`), soort: 'fout' });
      return;
    }
    const next = [...in_, c];
    setIn(next);
    const samen = som + mensen(c);
    setMelding({ tekst: `${land(c).n}: ${getal(mensen(c))} ${t('mensen', 'people')}.`, soort: 'goed' });
    tril.tik();
    if (samen > l.max || next.length >= MAX) sluit(next);
  };
  const antwoord = (tekst: string) => {
    const r = landZoeker.zoek(tekst);
    setBijna(null);
    setMelding(null);
    if (!r) setMelding({ tekst: t(`"${tekst.trim()}" kennen we niet als land.`, `"${tekst.trim()}" isn't a country we know.`), soort: 'info' });
    else if (r.soort === 'bijna') setBijna(r);
    else stap(r.id);
  };
  const nog = MIN - in_.length;
  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="lobby" maak={B.lobby} />}
      hud={
        <Hud>
          <Bolletjes van={RONDES} uitslagen={scores.map((v) => v / 100)} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        einde ? (
          <>
            <Uitslag goed={einde.stuk || einde.op ? false : einde.punten >= 80 ? true : null} titel={einde.op ? t('De lift vertrekt zonder jou', 'The lift leaves without you') : einde.stuk ? t('Te zwaar! De lift zakt door', 'Too heavy! The lift gives way') : t(`De lift is ${einde.punten}% vol`, `The lift is ${einde.punten}% full`)} punten={`+${einde.punten}`}>
              {einde.op ? (einde.op.length ? t(`${opsom(einde.op.map((c) => land(c).n))} ${einde.op.length > 1 ? 'konden' : 'kon'} er nog mooi bij.`, `There was still room for ${opsom(einde.op.map((c) => metLidwoord(c)))}.`) : t('Daar kon echt bijna niks meer bij.', 'There really was hardly any room left.')) : einde.stuk ? t(`${getal(som)} mensen, en er mochten er maar ${getal(l.max)} in.`, `${getal(som)} people, and it only holds ${getal(l.max)}.`) : `${t(`${getal(som)} van de ${getal(l.max)} mensen.`, `${getal(som)} of ${getal(l.max)} people.`)} ${einde.punten >= 95 ? t('Er kan geen kat meer bij.', "You couldn't squeeze in a cat.") : einde.punten >= 80 ? t('Mooi gevuld.', 'Nicely packed.') : t('Er was nog wat plaats.', 'There was still some room.')}`}
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgende lift', 'Next lift')}
              onPress={() => {
                if (ronde + 1 >= RONDES) {
                  klaar(totaal);
                  return;
                }
                setRonde(ronde + 1);
                setIn([]);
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
            <Kom key={ronde} y={-20} schaal={1}>
              <View style={[s.plaat, krap && s.plaatKrap]}>
                <Text accessibilityRole="header" style={[s.max, krap && s.maxKrap]}>{`Max. ${getal(l.max)} ${t('mensen', 'people')}`}</Text>
                <Text style={s.regel}>{t(`Vul de lift met ${MIN} tot ${MAX} landen ${l.waar}`, `Load ${MIN} to ${MAX} countries ${l.waar}`)}</Text>
              </View>
            </Kom>
            {einde ? null : (
              <>
                <Typveld plaats={t('Welk land stapt in?', 'Which country gets in?')} onAntwoord={antwoord} melding={melding} meldingKleur={W.ink} bedoel={bijna?.naam} onBedoel={() => bijna && stap(bijna.id)} zoeker={landZoeker} verberg={in_} />
                {nog > 0 ? null : <Knop tekst={t('Deuren dicht', 'Close the doors')} onPress={() => sluit(in_)} hoogte={50} maat={17} />}
              </>
            )}
          </>
        }
      >
        {krap ? (
          <View style={s.balkvak}>
            <Teller som={som} max={l.max} />
            <View style={s.balk}>
              {in_.map((c, i) => (
                <View key={c} style={{ width: `${Math.min(100, (100 * mensen(c)) / l.max)}%`, backgroundColor: KLEUR[i] }} />
              ))}
            </View>
          </View>
        ) : (
          <View style={s.onder}>
            <Measure style={s.schacht}>{(w, h) => (h < 150 ? null : <Kooi key={ronde} w={w} h={h} deel={som / l.max} landen={in_} max={l.max} som={som} stuk={einde?.stuk ?? false} dicht={einde !== null && !einde.stuk} />)}</Measure>
            <View style={s.lijst}>
              <View style={s.bord}>
                <Text style={s.bordKop}>{t('IN DE LIFT', 'IN THE LIFT')}</Text>
                {in_.length === 0 ? <Text style={s.leeg}>{t('Nog niemand. Wie stapt er als eerste in?', 'Nobody yet. Who gets in first?')}</Text> : null}
                {in_.map((c, i) => (
                  <Kom key={c} x={30} y={0} style={s.rij}>
                    <View style={[s.stip, { backgroundColor: KLEUR[i] }]} />
                    <Vlag c={c} w={22} hoek={2} />
                    <View style={s.vul}>
                      <Text style={[s.naam, land(c).n.length > 8 && { fontSize: land(c).n.length > 11 ? 11 : 12.5 }]} numberOfLines={2}>
                        {land(c).n}
                      </Text>
                      <Text style={s.aantal}>{getal(mensen(c))}</Text>
                    </View>
                  </Kom>
                ))}
                {in_.length > 0 ? <Text style={[s.som, som > l.max && { color: '#FF9C8F' }]}>{`${t('Samen', 'Together')}\n${getal(som)}`}</Text> : null}
              </View>
              {!einde && nog > 0 ? (
                <Pressable accessibilityRole="button" onPress={geefOp} style={s.opgeven}>
                  <Text style={s.opgevenTekst}>{t('Ik weet er geen meer', "I'm out of ideas")}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        )}
        {einde && !einde.stuk && einde.punten >= 90 ? <Confetti key={ronde} zaad={ronde + 2} /> : null}
      </TypBlad>
    </Stage>
  );
}

const opsom = (n: string[]) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} ${t('en', 'and')} ${n[n.length - 1]}`);

/** De cijfers boven de deur, zoals het verdiep in een echte lift. */
function Teller({ som, max }: { som: number; max: number }) {
  const n = som / 1e6;
  const te = som > max;
  return (
    <View style={s.teller}>
      <Text style={[s.cijfer, te && { color: '#FF5A4F' }]}>{n >= 100 || n === 0 ? Math.round(n) : n.toFixed(1).replace('.', t(',', '.'))}</Text>
      <Text style={s.eenheid}>{t(`van de ${max / 1e6} miljoen`, `of ${duizend(max / 1e6)} million`)}</Text>
    </View>
  );
}

/** De lift: een messing kast met een wijzerplaat, en een menigte die de kooi vult. De bovenste rij is vol. */
function Kooi({ w, h, deel, landen, max, som, stuk, dicht }: { w: number; h: number; deel: number; landen: string[]; max: number; som: number; stuk: boolean; dicht: boolean }) {
  const [W2, H2] = [Math.floor(w / PX), Math.floor(h / PX)];
  const m = B.liftMaat(W2, H2);
  const toe = useVeer(dicht ? 1 : 0, { friction: 9, tension: 40 });
  const popjes: string[] = [];
  let tot = 0;
  landen.forEach((c, i) => {
    tot += mensen(c);
    const n = Math.min(m.plaats + m.per, Math.max(popjes.length + 1, Math.round((m.plaats * tot) / max)));
    while (popjes.length < n) popjes.push(KLEUR[i]);
  });
  const half = Math.ceil(m.kw / 2);
  const deur = (links: boolean) => (
    <Animated.View style={{ position: 'absolute', top: 0, left: (links ? 0 : m.kw - half) * PX, transform: [{ translateX: toe.interpolate({ inputRange: [0, 1], outputRange: [(links ? -1 : 1) * (half - 2) * PX, 0] }) }] }}>
      <Pix id={`deur${half}x${m.kh}${links}`} maak={() => B.liftdeur(half, m.kh, links)} px={PX} />
    </Animated.View>
  );
  return (
    <View style={{ width: w, height: h }}>
      <Pix id={`lift${W2}x${H2}:${landen.map((_, i) => popjes.filter((k) => k === KLEUR[i]).length)}:${deel.toFixed(2)}:${stuk}`} maak={() => B.lift(W2, H2, popjes, deel, stuk)} px={PX} />
      <View pointerEvents="none" style={{ position: 'absolute', left: m.x * PX, top: m.y * PX, width: m.kw * PX, height: m.kh * PX, overflow: 'hidden' }}>
        {deur(true)}
        {deur(false)}
      </View>
      <View pointerEvents="none" style={[s.tellerPlek, { bottom: h - m.y * PX + 3 }]} accessible accessibilityLabel={t(`${getal(som)} van de ${getal(max)} mensen`, `${getal(som)} of ${getal(max)} people`)} />
    </View>
  );
}

const s = StyleSheet.create({
  plaat: { alignItems: 'center', gap: 1, borderRadius: 4, backgroundColor: '#3A2412', borderWidth: 3, borderColor: '#E0B04F', paddingHorizontal: 14, paddingVertical: 9, boxShadow: '0px 4px 0px #9C6F22' },
  plaatKrap: { paddingVertical: 4 },
  max: { fontFamily: FONTS.bold, fontSize: 23, lineHeight: 29, color: '#FFE3A3' },
  maxKrap: { fontSize: 18, lineHeight: 22 },
  regel: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 20, color: '#FFFFFF', textAlign: 'center' },
  balkvak: { flex: 1, justifyContent: 'center', gap: 6, paddingHorizontal: 16 },
  balk: { height: 18, overflow: 'hidden', flexDirection: 'row', backgroundColor: '#FFFFFF', borderWidth: 3, borderColor: '#9C6F22' },
  teller: { alignSelf: 'center', backgroundColor: '#FFF6DF', borderWidth: 3, borderColor: '#9C6F22', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 7 },
  cijfer: { fontFamily: FONTS.bold, fontSize: 24, color: '#3A2412', fontVariant: ['tabular-nums'] },
  eenheid: { fontFamily: FONTS.semibold, fontSize: 15, color: '#3A2412' },
  tellerPlek: { position: 'absolute', left: 0, right: 0, height: 50 },
  onder: { flex: 1, flexDirection: 'row', paddingHorizontal: 10, paddingTop: 4, paddingBottom: 6 },
  schacht: { flex: 1.35 },
  lijst: { flex: 1, justifyContent: 'center', gap: 10 },
  bord: { gap: 7, borderRadius: 4, backgroundColor: '#241C1A', borderWidth: 4, borderColor: '#E0B04F', padding: 8, minHeight: 170, boxShadow: '0px 4px 0px #9C6F22' },
  bordKop: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 1.4, color: '#E9C879', textAlign: 'center' },
  leeg: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21, color: '#F4EBDD' },
  rij: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stip: { width: 6, height: 27 },
  vul: { flex: 1 },
  naam: { fontFamily: FONTS.bold, fontSize: 14, color: '#FFFFFF' },
  aantal: { fontFamily: FONTS.medium, fontSize: 13, color: '#E4D8C6' },
  som: { fontFamily: FONTS.bold, fontSize: 14, color: '#FFD98A', borderTopWidth: 1.5, borderTopColor: 'rgba(255,255,255,0.25)', paddingTop: 6 },
  opgeven: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#FFFFFF', paddingHorizontal: 8, boxShadow: '0px 3px 0px #C9AE7A' },
  opgevenTekst: { fontFamily: FONTS.semibold, fontSize: 14, color: W.ink, textAlign: 'center' },
});
