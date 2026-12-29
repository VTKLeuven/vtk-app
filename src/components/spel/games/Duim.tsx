import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { t } from '../../../i18n';
import { mercator, midden } from '../../../spel/landen/kaart';
import { BEKEND, land, landZoeker, metLidwoord } from '../../../spel/landen/landen';
import { doelvlag, lifter, pijl, wegje } from '../../../spel/blok/nieuwA';
import { blank, blokLijn, fillRect } from '../../../spel/blok/blok';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { useScreenSize } from '../../../layout';
import { Bolletjes, Knop, TypBlad, Typveld, Uitslag, useKlaar, useKrap, tril, type Melding } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { PixKaart } from '../blok/PixKaart';
import { Confetti, Kom, Stempel, useTelOp, Vlag } from '../blok/sfeer';

const W = WORLDS.duim;
const START = 'BE';

/** Voor elk land: hoeveel grenzen je minstens over moet vanuit `van`, zonder door `dicht` te gaan. */
export function grenzen(van: string, dicht?: string): Map<string, number> {
  const uit = new Map([[van, 0]]);
  const rij = [van];
  for (const c of rij) for (const b of land(c).buren) {
    if (uit.has(b) || b === dicht || !land(b)) continue;
    uit.set(b, (uit.get(c) as number) + 1);
    rij.push(b);
  }
  return uit;
}

/**
 * Welk land er dicht kan: het ligt op elke kortste weg naar `doel` (dus zonder omweg geraak je er
 * niet), of is er geen zo'n land, op een van de kortste. Er blijft altijd een weg over, met
 * hoogstens vier grenzen extra.
 */
export function sluitbaar(doel: string): string[] {
  const [heen, terug] = [grenzen(START), grenzen(doel)];
  const kort = heen.get(doel) as number;
  const op = [...heen.keys()].filter((c) => c !== START && c !== doel && (heen.get(c) as number) + (terug.get(c) ?? 99) === kort);
  const om = op.map((c) => ({ c, d: grenzen(START, c).get(doel) ?? 99 })).filter((q) => q.d <= kort + 4);
  const echt = om.filter((q) => q.d > kort);
  return (echt.length ? echt : om).map((q) => q.c);
}

/**
 * Duim omhoog: je lift van België naar een ver land. Elke lift brengt je één grens verder, dus
 * typ telkens een buurland van waar je staat. Eén land op de gewone weg is dicht, dus je moet
 * eromheen. Hoe minder omweg, hoe meer punten.
 */
export function Duim({ seed, onDone }: GameProps) {
  const ritten = useMemo(() => {
    const rng = makeRng(seed);
    const d = grenzen(START);
    const kies = (van: number, tot: number, niet: string[]) => rng.pick(BEKEND.filter((c) => c !== 'RU' &&  (d.get(c) ?? 0) >= van && (d.get(c) ?? 0) <= tot && !niet.includes(c) && sluitbaar(c).length > 0));
    const a = kies(3, 3, []);
    const b = kies(4, 5, [a]);
    const toe: string[] = [];
    return [a, b, kies(6, 8, [a, b])].map((doel) => {
      const kan = sluitbaar(doel);
      const nieuw = kan.filter((c) => !toe.includes(c));
      const dicht = rng.pick(nieuw.length ? nieuw : kan);
      toe.push(dicht);
      return { doel, dicht };
    });
  }, [seed]);
  const [rit, setRit] = useState(0);
  const [route, setRoute] = useState<string[]>([START]);
  const [mis, setMis] = useState(0);
  const [tips, setTips] = useState(0);
  const [tip, setTip] = useState<string | null>(null);
  const [melding, setMelding] = useState<Melding>(null);
  const [bijna, setBijna] = useState<{ id: string; naam: string } | null>(null);
  const smal = useScreenSize().width < 350;
  const [einde, setEinde] = useState<{ punten: number; op: boolean } | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const krap = useKrap();
  const { doel, dicht } = ritten[rit];
  const hier = route[route.length - 1];
  const naarDoel = useMemo(() => grenzen(doel, dicht), [doel, dicht]);
  const kortst = naarDoel.get(START) ?? 1;
  const totaal = scores.reduce((a, b) => a + b, 0);
  const toon = useTelOp(totaal);
  const waard = (stappen: number, m = mis) => Math.max(10, Math.round((100 * kortst) / Math.max(kortst, stappen)) - 8 * m - 12 * tips);

  const nogWaard = waard(Math.max(kortst, route.length - 1 + (naarDoel.get(hier) ?? 0)));

  const stop = (punten: number, op: boolean) => {
    setEinde({ punten, op });
    setScores([...scores, punten]);
    if (op) tril.fout();
    else tril.juist();
  };
  const ga = (c: string) => {
    setBijna(null);
    if (c === hier) {
      setMelding({ tekst: t('Daar sta je al.', 'You are already there.'), soort: 'info' });
      return;
    }
    if (c === dicht) {
      setMelding({ tekst: t(`${metLidwoord(c, true)} is dicht. Zoek een weg errond.`, `${metLidwoord(c, true)} is closed. Find a way around it.`), soort: 'fout' });
      tril.fout();
      return;
    }
    if (!land(hier).buren.includes(c)) {
      setMis(mis + 1);
      setMelding({ tekst: t(`${metLidwoord(c, true)} grenst niet aan ${metLidwoord(hier)}. Min 8 punten.`, `${metLidwoord(c, true)} has no border with ${metLidwoord(hier)}. Minus 8 points.`), soort: 'fout' });
      tril.fout();
      return;
    }
    const next = [...route, c];
    setRoute(next);
    setTip(null);
    if (c === doel) {
      stop(waard(next.length - 1), false);
      return;
    }
    const voor = naarDoel.get(hier) ?? 0;
    const na = naarDoel.get(c) ?? 0;
    setMelding({ tekst:
        na < voor
          ? t(`Goeie lift! Nog minstens ${na} ${na === 1 ? 'grens' : 'grenzen'}.`, `Nice ride! At least ${na} more ${na === 1 ? 'border' : 'borders'}.`)
          : na === voor
            ? t(`Kan ook. Nog altijd ${na} ${na === 1 ? 'grens' : 'grenzen'} te gaan.`, `Works too. Still ${na} ${na === 1 ? 'border' : 'borders'} to go.`)
            : t(`Oei, dat is de verkeerde kant op. Nog ${na} grenzen.`, `Oops, that is the wrong way. ${na} borders to go.`), soort: na < voor ? 'goed' : 'info' });
    tril.tik();
  };
  const antwoord = (tekst: string) => {
    const r = landZoeker.zoek(tekst);
    setBijna(null);
    setMelding(null);
    if (!r) setMelding({ tekst: t(`"${tekst.trim()}" kennen we niet als land. Dit kost je niks.`, `We don't know "${tekst.trim()}" as a country. No points lost.`), soort: 'info' });
    else if (r.soort === 'bijna') setBijna(r);
    else ga(r.id);
  };
  const hulp = () => {
    const goed = land(hier).buren.find((b) => (naarDoel.get(b) ?? 99) < (naarDoel.get(hier) ?? 0));
    if (!goed || tip) return;
    setTips(tips + 1);
    setTip(goed);
    setMelding({ tekst: t('Het gele land is een goede volgende stap. Welk is het?', 'The yellow country is a good next step. Which one is it?'), soort: 'info' });
  };
  const kortsteWeg = useMemo(() => {
    const uit = [START];
    while (uit[uit.length - 1] !== doel) {
      const nu = uit[uit.length - 1];
      uit.push(land(nu).buren.find((b) => (naarDoel.get(b) ?? 99) < (naarDoel.get(nu) ?? 0)) as string);
    }
    return uit;
  }, [doel, naarDoel]);
  const kleuren = useMemo(() => {
    const k: Record<string, string> = {};
    route.forEach((c) => (k[c] = '#8CC9A0'));
    if (einde?.op) kortsteWeg.forEach((c) => (k[c] = k[c] ?? '#F9D98A'));
    k[dicht] = '#8B92A3';
    k[doel] = '#F2938A';
    if (tip) k[tip] = '#FFD23F';
    k[hier] = hier === doel ? '#5DB57C' : '#8DB9E8';
    return k;
  }, [route, doel, dicht, tip, hier, einde, kortsteWeg]);

  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="wegje" maak={wegje} />}
      hud={
        <Hud>
          <Bolletjes van={3} uitslagen={scores.map((v) => v / 100)} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        einde ? (
          <>
            <Uitslag goed={!einde.op} titel={einde.op ? t('Je belt naar huis om je te komen halen', 'You call home to come and get you') : t(`Aangekomen in ${metLidwoord(doel)}!`, `You made it to ${metLidwoord(doel)}!`)} punten={`+${einde.punten}`}>
              {!einde.op && route.length - 1 <= kortst ? t(`Over ${kortst} grenzen, korter kan niet.`, `Across ${kortst} borders, it can't be shorter.`) : `${einde.op ? t('Zo kon het', 'This was a way') : t(`Je ging over ${route.length - 1} grenzen. Het kon over ${kortst}`, `You crossed ${route.length - 1} borders. ${kortst} was possible`)}: ${kortsteWeg.map((c) => land(c).n).join(', ')}.`}
            </Uitslag>
            <Knop
              tekst={rit >= 2 ? t('Bekijk je score', 'See your score') : t('Volgende rit', 'Next ride')}
              onPress={() => {
                if (rit >= 2) {
                  klaar(totaal);
                  return;
                }
                setRit(rit + 1);
                setRoute([START]);
                setMis(0);
                setTips(0);
                setTip(null);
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
            <Kom key={doel} y={-46} schaal={1}>
              <Bord
                c={doel}
                klein={krap}
                dicht={einde ? null : dicht}
                rechts={
                  einde
                    ? einde.op
                      ? t('niet gehaald', 'not reached')
                      : t('gehaald!', 'made it!')
                    : route.length === 1
                      ? t(`over ${kortst} grenzen`, `across ${kortst} borders`)
                      : t(`nog ${naarDoel.get(hier)} te gaan`, `${naarDoel.get(hier)} to go`)
                }
              />
            </Kom>
            {einde ? null : (
              <>
                {krap ? null : (<View style={s.stand}>
                  <View style={s.plaatje}>
                    <Vlag c={hier} w={28} />
                    <Text style={s.waar} numberOfLines={1}>
                      {smal ? '' : t('Je staat in ', 'You are in ')}
                      <Text style={s.vet}>{metLidwoord(hier)}</Text>
                    </Text>
                  </View>
                  <Text style={s.waard}>{t(`${nogWaard} punten waard`, `worth ${nogWaard} points`)}</Text>
                </View>)}
                <Typveld plaats={t(`Een buurland van ${metLidwoord(hier)}`, `A neighbour of ${metLidwoord(hier)}`)} onAntwoord={antwoord} melding={melding} meldingKleur={W.ink} meldingVlak bedoel={bijna?.naam} onBedoel={() => bijna && ga(bijna.id)} zoeker={landZoeker} />
              </>
            )}
          </>
        }
      >
        <View style={s.kaartrand}>
          <Measure style={s.kaartvak}>
            {(w, h) => h < 50 ? null : <Kaart w={w} h={h} kleuren={kleuren} route={route} doel={doel} dicht={dicht} alles={einde !== null} weg={einde?.op ? kortsteWeg : null} />}
          </Measure>
          {einde && !einde.op ? <Stempel tekst={t('GEHAALD', 'MADE IT')} kleur="#157F4B" maat={26} na={250} style={s.stempel} /> : null}
        </View>
        {einde ? null : (
          <View style={s.knoppen}>
            <Pressable accessibilityRole="button" onPress={hulp} style={s.klein}>
              <Text style={s.kleinTekst}>{t('Hint (min 12)', 'Hint (minus 12)')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => stop(0, true)} style={s.klein}>
              <Text style={s.kleinTekst}>{t('Geef deze rit op', 'Give up this ride')}</Text>
            </Pressable>
          </View>
        )}
        {einde && !einde.op ? <Confetti key={rit} zaad={rit + 3} /> : null}
      </TypBlad>
    </Stage>
  );
}

/** Een groen bord boven de autostrade, met waar je naartoe wil. */
function Bord({ c, rechts, klein, dicht }: { c: string; rechts: string; klein: boolean; dicht: string | null }) {
  const naam = metLidwoord(c, true);
  return (
    <View>
      {klein ? null : (
        <View style={s.palen}>
          <View style={s.paal} />
          <View style={s.paal} />
        </View>
      )}
      <View style={[s.bord, klein && s.bordKlein]}>
        <View style={[s.bordIn, klein && s.bordInKlein]}>
          <Vlag c={c} w={klein ? 34 : 58} hoek={4} />
          <View style={s.vul}>
            <Text accessibilityRole="header" style={[s.doel, naam.length > 15 && s.doelLang, klein && s.doelKlein]} numberOfLines={2} adjustsFontSizeToFit>
              {naam}
            </Text>
            <Text style={s.rechts}>{rechts}</Text>
          </View>
          <Svg width={klein ? 26 : 38} height={klein ? 26 : 38} viewBox="0 0 40 40">
            <Path d="M8,32 L30,10 M12,8 H32 V28" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="square" fill="none" />
          </Svg>
        </View>
      </View>
      {dicht ? (
        <View style={[s.dicht, klein && s.dichtKlein]}>
          <Pix id="verboden" maak={verboden} px={klein ? 1.5 : 2} />
          <Text style={s.dichtTekst} numberOfLines={1} adjustsFontSizeToFit>
            {t(`${metLidwoord(dicht, true)} is dicht, rij errond`, `${metLidwoord(dicht, true)} is closed, go around`)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Het ronde bord "verboden in te rijden". */
function verboden() {
  const im = blank(13, 13);
  for (let y = 0; y < 13; y += 1)
    for (let x = 0; x < 13; x += 1) {
      const d = Math.hypot(x - 6, y - 6);
      if (d > 6.4) continue;
      fillRect(im, x, y, 1, 1, d > 5.5 ? '#FFFFFF' : y >= 5 && y <= 7 && x >= 3 && x <= 9 ? '#FFFFFF' : x + y > 15 ? '#B3221B' : '#D8332A');
    }
  return im;
}

/** De wegenkaart volgt jou: je ziet waar je staat en wat errond ligt, en een pijl wijst naar het doel. Op het einde zie je de hele rit. */
function Kaart({ w, h, kleuren, route, doel, dicht, alles, weg }: { w: number; h: number; kleuren: Record<string, string>; route: string[]; doel: string; dicht: string; alles: boolean; weg: string[] | null }) {
  const hier = route[route.length - 1];
  const m = useMemo(() => {
    if (alles) {
      const m = [...new Set([START, doel, ...route, ...(weg ?? [])])].map(midden);
      const [z, n] = [Math.min(...m.map((q) => q[0])), Math.max(...m.map((q) => q[0]))];
      const [ww, o] = [Math.min(...m.map((q) => q[1])), Math.max(...m.map((q) => q[1]))];
      return mercator({ west: ww - 9, oost: o + 9, zuid: Math.max(-52, z - 6), noord: Math.min(74, n + 6) }, w, h);
    }
    const [la, lo] = midden(hier);
    const [dla, dlo] = midden(doel);
    const dicht = Math.abs(dlo - lo) < 44 && Math.abs(dla - la) < 30;
    // Is het doel nog ver, dan schuift het beeld al een stukje die kant op.
    const f = dicht ? 0.5 : Math.min(0.5, 11 / Math.hypot(dla - la, dlo - lo));
    const c: [number, number] = [la + (dla - la) * f, lo + (dlo - lo) * f];
    const r = dicht ? Math.max(13, Math.abs(dlo - lo) / 2 + 9, Math.abs(dla - la) / 2 + 6) : 19;
    return mercator({ west: c[1] - r, oost: c[1] + r, zuid: Math.max(-50, c[0] - r * 0.62), noord: Math.min(74, c[0] + r * 0.62) }, w, h);
  }, [hier, doel, w, h, alles, route, weg]);
  const pt = (c: string) => {
    const [lat, lon] = midden(c);
    return m.p(lon, lat);
  };
  const [dx, dy] = pt(doel);
  const [hx, hy] = pt(hier);
  const [tx, ty] = pt(dicht);
  const lijn = (r: string[], dik: number, om = 0) => blokLijn(r.map(pt), 2, dik, om);
  const uit = dx < 12 || dx > w - 12 || dy < 30 || dy > h - 12;
  const wijs = Math.round((Math.atan2(dy - hy, dx - hx) * 12) / Math.PI) * 15 + 90;
  const lp = h < 130 ? 1 : 1.5;
  const hoek = Math.atan2(dy - hy, dx - hx);
  const t = Math.min(...[Math.cos(hoek) > 0 ? (w - 34 - hx) / Math.cos(hoek) : (34 - hx) / Math.cos(hoek), Math.sin(hoek) > 0 ? (h - 34 - hy) / Math.sin(hoek) : (34 - hy) / Math.sin(hoek)].map((v) => (Number.isFinite(v) && v > 0 ? v : 9999)));
  return (
    <View style={{ width: w, height: h }}>
      <PixKaart p={m.p} w={w} h={h} px={2} stijl={{ basis: '#EFE3BF', kleur: kleuren, zee: '#8CC6E2', zee2: '#A9D8EC', grens: 0.78 }} />
      <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
        {weg ? <Path d={lijn(weg, 3, 3)} fill="#C46A00" /> : null}
        <Path d={lijn(route, 5)} fill="#FFFFFF" />
        <Path d={lijn(route, 3)} fill="#D8332A" />
        {route.slice(0, -1).map((c) => {
          const [x, y] = pt(c);
          return <Path key={c} d={`M${x - 5},${y - 5}h10v10h-10z`} fill="#FFFFFF" stroke="#D8332A" strokeWidth={3} />;
        })}
      </Svg>
      <Pix id="verboden" maak={verboden} px={2} style={{ position: 'absolute', left: tx - 13, top: ty - 13 }} />
      {uit ? <Pix id={`pijl${wijs}`} maak={() => pijl(wijs)} px={2} style={{ position: 'absolute', left: hx + Math.cos(hoek) * t - 25, top: hy + Math.sin(hoek) * t - 25 }} /> : <Pix id="doelvlag" maak={doelvlag} px={2} style={{ position: 'absolute', left: dx - 4, top: dy - 37 }} />}
      {alles && hier === doel ? null : (
        <Kom key={hier} y={-26} schaal={0.7} style={{ position: 'absolute', left: hx - 17 * lp, top: hy - 41 * lp }}>
          <Pix id="lifter" maak={lifter} px={lp} />
        </Kom>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  palen: { position: 'absolute', left: 44, right: 44, top: -14, height: 24, flexDirection: 'row', justifyContent: 'space-between' },
  paal: { width: 11, backgroundColor: '#8D97A6', borderRightWidth: 4, borderRightColor: '#6B7585' },
  bord: { borderRadius: 12, padding: 4, backgroundColor: '#0E7747', boxShadow: '0px 4px 0px #084A2B, 0px 12px 20px rgba(10, 40, 30, 0.32)' },
  bordKlein: { borderRadius: 10, padding: 3 },
  bordIn: { flexDirection: 'row', alignItems: 'center', gap: 13, borderRadius: 8, borderWidth: 2.5, borderColor: '#FFFFFF', paddingHorizontal: 13, paddingVertical: 10 },
  bordInKlein: { paddingVertical: 4, borderWidth: 2 },
  dicht: { alignSelf: 'center', maxWidth: '94%', marginTop: 5, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8, borderWidth: 2, borderColor: '#D8332A', backgroundColor: '#FFFFFF', paddingLeft: 5, paddingRight: 12, paddingVertical: 3 },
  dichtKlein: { marginTop: 3, paddingVertical: 1 },
  dichtTekst: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 15, color: '#8E1B14' },
  vul: { flex: 1 },
  doel: { fontFamily: FONTS.bold, fontSize: 27, lineHeight: 31, color: '#FFFFFF' },
  doelLang: { fontSize: 22, lineHeight: 26 },
  doelKlein: { fontSize: 19, lineHeight: 23 },
  rechts: { fontFamily: FONTS.semibold, fontSize: 15, color: '#D9F2E4' },
  stand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  plaatje: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.88)', paddingHorizontal: 8, paddingVertical: 7 },
  waar: { flex: 1, fontFamily: FONTS.medium, fontSize: 14.5, letterSpacing: -0.1, color: W.ink },
  vet: { fontFamily: FONTS.bold },
  waard: { fontFamily: FONTS.bold, fontSize: 13, color: '#4A3300', backgroundColor: '#FFD23F', borderRadius: 12, overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 11 },
  kaartrand: { flex: 1, marginTop: 6, marginHorizontal: 12, borderRadius: 10, padding: 7, backgroundColor: '#FFFDF6', boxShadow: '0px 3px 0px #D6CBB0, 0px 14px 26px rgba(20, 40, 20, 0.35)' },
  kaartvak: { borderRadius: 5, overflow: 'hidden', backgroundColor: '#A6D3E6' },
  stempel: { position: 'absolute', right: 18, bottom: 18, backgroundColor: 'rgba(255,253,246,0.9)' },
  knoppen: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingTop: 10 },
  klein: { minHeight: 44, justifyContent: 'center', borderRadius: 22, backgroundColor: '#FFFFFF', paddingHorizontal: 18, boxShadow: '0px 3px 0px rgba(10, 30, 20, 0.28)' },
  kleinTekst: { fontFamily: FONTS.semibold, fontSize: 15, color: W.ink },
});
