import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { t } from '../../../i18n';
import { robinson } from '../../../spel/landen/kaart';
import { duizend, land, landZoeker, LEUVEN, metLidwoord, richting, vlieg } from '../../../spel/landen/landen';
import { afstand, bekendeOplossingen, oplossingen, VOORWAARDEN } from '../../../spel/voorwaarden';
import { nachtlucht, vliegmachine } from '../../../spel/blok/nieuwA';
import { blokLijn } from '../../../spel/blok/blok';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore, HudTimeBar } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Knop, TypBlad, Typveld, Uitslag, useAftellen, useKlaar, useKrap, tril, type Melding } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { PixKaart } from '../blok/PixKaart';
import { Confetti, isRustig, Kom, useTelOp, Vlag } from '../blok/sfeer';

const W = WORLDS.ver;
const LUCHT = nachtlucht(['#0A3145', '#0D4356', '#0F5262', '#12616E', '#16707A'], '#23868A');
const RONDES = 6;
const MS = 30_000;
/** Opdrachten die op elkaar lijken: hoogstens één van elk per spel. */
const SOORT = (id: string) => (/^b[A-Z]$/.test(id) ? 'letter' : /^t[a-z]{3}$/.test(id) ? 'taal' : ['kort', 'lang', 'zondera', 'metoo', 'metk', 'land'].includes(id) ? 'naam' : ['zonderrood', 'metgroen', 'metblauw'].includes(id) ? 'vlag' : ['geenburen', 'eenbuur', 'veelburen', 'geenzee'].includes(id) ? 'grens' : ['klein', 'groot', 'weinig', 'veel', 'minder'].includes(id) ? 'maat' : 'rest');

/**
 * Zo ver mogelijk: typ een land dat bij de opdracht past, en zo ver mogelijk van Leuven ligt. Je
 * score is gewoon het aantal kilometer. Eén antwoord per ronde, dus denk even na: Frankrijk is
 * juist, maar Fiji is beter.
 */
export function Ver({ seed, onDone }: GameProps) {
  const rondes = useMemo(() => {
    const rng = makeRng(seed);
    const op = new Map<string, number>();
    return rng
      .shuffle(VOORWAARDEN.filter((v) => bekendeOplossingen(v).length >= 4))
      .filter((v) => {
        const soort = SOORT(v.id);
        const n = op.get(soort) ?? 0;
        if (n >= (soort === 'letter' ? 2 : 1)) return false;
        op.set(soort, n + 1);
        return true;
      })
      .slice(0, RONDES);
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [gekozen, setGekozen] = useState<{ c: string | null } | null>(null);
  const [gehad, setGehad] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [melding, setMelding] = useState<Melding>(null);
  const [bijna, setBijna] = useState<{ id: string; naam: string } | null>(null);
  const [log, setLog] = useState<(string | null)[]>([]);
  const klaar = useKlaar(onDone);
  const krap = useKrap();
  const toon = useTelOp(score, 1100);
  const v = rondes[ronde];
  const klok = useAftellen(MS, ronde, gekozen === null, () => {
    setGekozen({ c: null });
    setLog([...log, null]);
    setBijna(null);
    tril.fout();
  });
  const verste = oplossingen(v).filter((l) => !gehad.includes(l.c) || l.c === gekozen?.c)[0];
  const afgerond = (c: string) => Math.round(afstand(land(c)));

  const probeer = (c: string) => {
    setBijna(null);
    if (gehad.includes(c)) {
      setMelding({ tekst: t(`${land(c).n} heb je al gebruikt.`, `You already used ${metLidwoord(c)}.`), soort: 'info' });
      return;
    }
    if (!v.kan(land(c))) {
      setMelding({ tekst: v.nee(land(c)), soort: 'fout' });
      tril.fout();
      return;
    }
    setMelding(null);
    setGekozen({ c });
    setLog([...log, c]);
    setGehad([...gehad, c]);
    setScore(score + afgerond(c));
    tril.juist();
  };
  const antwoord = (tekst: string) => {
    const r = landZoeker.zoek(tekst);
    setBijna(null);
    setMelding(null);
    if (!r) setMelding({ tekst: t(`"${tekst.trim()}" kennen we niet als land.`, `"${tekst.trim()}" isn't a country we know.`), soort: 'info' });
    else if (r.soort === 'bijna') setBijna(r);
    else probeer(r.id);
  };
  const c = gekozen?.c ?? null;
  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="verlucht" maak={LUCHT} />}
      hud={
        <Hud>
          <HudTimeBar fraction={klok.deel} seconds={klok.seconden} low={klok.over < 7000} />
          <HudScore value={duizend(toon)} unit="km" />
        </Hud>
      }
      panel={
        gekozen ? (
          <>
            <Uitslag goed={c ? (afgerond(c) > 0.5 * afstand(verste) ? true : null) : false} titel={c ? t(`${land(c).n}, juist!`, `${land(c).n}, correct!`) : t('Te laat', 'Too late')} punten={c ? `+${duizend(afgerond(c))} km` : '0 km'}>
              {c === verste.c ? t('Verder kan niet. Straf!', "You can't get any further. Impressive!") : t(`Het verste was ${metLidwoord(verste.c)}, op ${duizend(afgerond(verste.c))} km.`, `The furthest was ${metLidwoord(verste.c)}, ${duizend(afgerond(verste.c))} km away.`)}
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgende opdracht', 'Next task')}
              onPress={() => {
                if (ronde + 1 >= RONDES) {
                  klaar(score);
                  return;
                }
                setRonde(ronde + 1);
                setGekozen(null);
                setMelding(null);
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
            <Kom key={ronde} x={120} y={0} schaal={1}>
              <View style={s.kaart}>
                <View style={[s.links, krap && s.krap]}>
                  <View style={s.regel}>
                    <Text style={s.label}>{t(`VLUCHT ${ronde + 1} VAN ${RONDES}`, `FLIGHT ${ronde + 1} OF ${RONDES}`)}</Text>
                    <Svg width={18} height={18} viewBox="0 0 24 24">
                      <Path d={VLIEGTUIG} fill="#0E6E74" transform="rotate(90 12 12)" />
                    </Svg>
                  </View>
                  <Text accessibilityRole="header" style={[s.opdracht, krap && s.opdrachtKrap]}>{`${t('Een land', 'A country')} ${v.v}`}</Text>
                  {krap ? null : <Text style={s.uitleg}>{gekozen ? (c ? t(`Leuven naar ${land(c).n}`, `Leuven to ${metLidwoord(c)}`) : t('Niet vertrokken', 'Never took off')) : t('Zo ver mogelijk van Leuven. Je eerste juiste land telt.', 'As far from Leuven as possible. Your first correct country counts.')}</Text>}
                </View>
                <View style={s.naad}>
                  <View style={[s.hap, { top: -9 }]} />
                  <View style={[s.hap, { bottom: -9 }]} />
                </View>
                <View style={s.strook}>
                  {c ? <Vlag c={c} w={krap ? 34 : 50} /> : <Text style={s.vraagteken}>?</Text>}
                  <Text style={s.km}>{c ? `${duizend(afgerond(c))} km` : gekozen ? '0 km' : t('hoeveel km', 'how many km')}</Text>
                </View>
              </View>
            </Kom>
            {gekozen ? null : <Typveld plaats={t('Typ een land', 'Type a country')} onAntwoord={antwoord} melding={melding} bedoel={bijna?.naam} onBedoel={() => bijna && probeer(bijna.id)} zoeker={landZoeker} verberg={gehad} />}
          </>
        }
      >
        <Measure style={s.vak}>{(w, h) => <Wereld w={w} h={h} c={c} verste={gekozen ? verste.c : null} past={gekozen ? oplossingen(v).map((l) => l.c) : []} />}</Measure>
        {gekozen ? (
          <View style={s.legende}>
            <View style={s.blokje} />
            <Text style={s.leg}>{t('Dit was allemaal juist', 'All of these were correct')}</Text>
          </View>
        ) : null}
        {krap ? null : (
          <View style={s.logboek}>
            {Array.from({ length: RONDES }, (_, i) => (
              <View key={i} style={s.vakje}>
                {log[i] ? (
                  <Kom schaal={1.7} y={0}>
                    <Vlag c={log[i] as string} w={48} />
                  </Kom>
                ) : (
                  <View style={[s.leeg, i === ronde && s.nu]}>
                    <Text style={s.leegTekst}>{log[i] === null ? '-' : i + 1}</Text>
                  </View>
                )}
                <Text style={s.vakKm}>{log[i] ? duizend(afgerond(log[i] as string)) : log[i] === null ? '0' : ' '}</Text>
              </View>
            ))}
          </View>
        )}
        {c && c === verste.c ? <Confetti key={ronde} zaad={ronde + 5} /> : null}
      </TypBlad>
    </Stage>
  );
}

const VLIEGTUIG = 'M12,1.5 c1.1,0 1.7,1.5 1.7,3.2 V9 L22,14.4 V16.8 L13.7,14.2 V18.6 L16.2,20.6 V22.4 L12,21.2 L7.8,22.4 V20.6 L10.3,18.6 V14.2 L2,16.8 V14.4 L10.3,9 V4.7 C10.3,3 10.9,1.5 12,1.5z';

function Wereld({ w, h, c, verste, past }: { w: number; h: number; c: string | null; verste: string | null; past: string[] }) {
  const p = useMemo(() => {
    // De hele wereld rond, met ook de eilanden in de Stille Oceaan erop.
    const b = w * 0.845;
    const q = robinson(b, h - 8).p;
    return (lon: number, lat: number): [number, number] => {
      const [x, y] = q(lon, lat);
      return [x + (w - b) / 2, y];
    };
  }, [w, h]);
  const sleutel = past.join();
  const kleur = useMemo(() => {
    const k: Record<string, string> = {};
    if (sleutel) sleutel.split(',').forEach((x) => (k[x] = '#8FE3B4'));
    if (verste) k[verste] = '#FFFFFF';
    if (c) k[c] = '#FFD23F';
    return k;
  }, [sleutel, verste, c]);
  const [lx, ly] = p(LEUVEN[1], LEUVEN[0]);
  return (
    <View style={{ width: w, height: h }}>
      <PixKaart p={p} w={w} h={h} px={1.5} stijl={{ basis: '#2E9E94', kleur, zee: '#0C3A4E', zee2: '#134B62', grens: 0.72 }} style={s.zee} />
      {verste && verste !== c ? <Vlucht key={`v${verste}`} p={p} doel={verste} w={w} h={h} kleur="#FFFFFF" stil /> : null}
      {c ? <Vlucht key={c} p={p} doel={c} w={w} h={h} kleur="#FFD23F" /> : null}
      <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={`M${lx - 5},${ly - 5}h10v10h-10z`} fill="#FFFFFF" />
        <Path d={`M${lx - 3},${ly - 3}h6v6h-6z`} fill="#E4483A" />
      </Svg>
    </View>
  );
}

/** Een lichtspoor van Leuven naar een land, met een vliegtuig ervoor dat er echt naartoe vliegt. */
function Vlucht({ p, doel, w, h, kleur, stil = false }: { p: (lon: number, lat: number) => [number, number]; doel: string; w: number; h: number; kleur: string; stil?: boolean }) {
  const [deel, setDeel] = useState(stil || isRustig() ? 1 : 0);
  useEffect(() => {
    if (stil || isRustig()) return;
    const begin = Date.now();
    let los = 0;
    const stap = () => {
      const f = Math.min(1, (Date.now() - begin) / 1200);
      setDeel(1 - (1 - f) ** 2);
      if (f < 1) los = requestAnimationFrame(stap);
    };
    los = requestAnimationFrame(stap);
    return () => cancelAnimationFrame(los);
  }, [stil]);
  const punten = useMemo(() => {
    const plek = land(doel).plek;
    const d = afstand(land(doel));
    const r = richting(LEUVEN, plek);
    return Array.from({ length: 61 }, (_, i) => {
      const [lat, lon] = vlieg(LEUVEN, r, (d * i) / 60);
      // De kaart begint bij 166 graden west, zodat Rusland en Kiribati niet doormidden gaan.
      return p(lon < -166 ? lon + 360 : lon, lat);
    });
  }, [p, doel]);
  const n = Math.max(1, Math.round(deel * 60));
  const stukken: [number, number][][] = [[]];
  punten.slice(0, n + 1).forEach((q, i) => {
    if (i && Math.abs(q[0] - punten[i - 1][0]) > w / 2) stukken.push([]);
    stukken[stukken.length - 1].push(q);
  });
  const pad = (dik: number, om = 0) => stukken.map((q) => blokLijn(q, 1.5, dik, om)).join('');
  const [x, y] = punten[n];
  const [vx, vy] = punten[n - 1];
  const neus = Math.round((Math.atan2(y - vy, x - vx) * 180) / Math.PI / 15) * 15 + 90;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width={w} height={h}>
        {stil ? null : <Path d={pad(4)} fill="#0B3F4C" />}
        <Path d={pad(stil ? 1 : 2, stil ? 3 : 0)} fill={kleur} />
        {stil ? <Path d={`M${x - 4},${y - 4}h8v8h-8z`} fill="#FFFFFF" stroke="#0B3F4C" strokeWidth={1.5} /> : null}
      </Svg>
      {stil ? null : <Pix id={`vlieg${neus}`} maak={() => vliegmachine(neus)} px={1.5} style={{ position: 'absolute', left: x - 17, top: y - 17 }} />}
    </View>
  );
}

const s = StyleSheet.create({
  kaart: { flexDirection: 'row', borderRadius: 16, backgroundColor: '#FFFDF5', boxShadow: '0px 4px 0px #C9C2AE, 0px 14px 24px rgba(2, 20, 30, 0.4)' },
  links: { flex: 1, paddingHorizontal: 15, paddingTop: 11, paddingBottom: 13, gap: 3 },
  krap: { paddingTop: 7, paddingBottom: 8, gap: 0 },
  regel: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  label: { fontFamily: FONTS.bold, fontSize: 12, letterSpacing: 1, color: '#0E6E74' },
  opdracht: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 26, color: '#12303B' },
  opdrachtKrap: { fontSize: 17, lineHeight: 21 },
  uitleg: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 18, color: '#4B636C' },
  naad: { width: 0, marginVertical: 11, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: '#CFC7B1' },
  hap: { position: 'absolute', left: -11, width: 20, height: 20, borderRadius: 10, backgroundColor: '#0B394B', marginVertical: -11 },
  strook: { width: 104, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 6 },
  vraagteken: { fontFamily: FONTS.bold, fontSize: 30, lineHeight: 34, color: '#0E6E74' },
  km: { fontFamily: FONTS.bold, fontSize: 14, color: '#12303B', fontVariant: ['tabular-nums'] },
  zee: { borderRadius: 8 },
  vak: { paddingHorizontal: 6 },
  legende: { flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center', paddingBottom: 8 },
  blokje: { width: 14, height: 14, borderRadius: 4, backgroundColor: '#8FE3B4' },
  leg: { fontFamily: FONTS.medium, fontSize: 14, color: '#FFFFFF' },
  logboek: { flexDirection: 'row', justifyContent: 'center', gap: 9, paddingBottom: 14, paddingHorizontal: 12 },
  vakje: { alignItems: 'center', gap: 4 },
  leeg: { width: 48, height: 36, borderRadius: 4, borderWidth: 1.6, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' },
  nu: { borderStyle: 'solid', borderColor: '#FFD23F', backgroundColor: 'rgba(255,210,63,0.16)' },
  leegTekst: { fontFamily: FONTS.bold, fontSize: 14, color: '#FFFFFF' },
  vakKm: { fontFamily: FONTS.semibold, fontSize: 12, color: '#FFFFFF', fontVariant: ['tabular-nums'] },
});
