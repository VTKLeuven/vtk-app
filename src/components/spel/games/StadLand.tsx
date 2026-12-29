import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { kaal, letters, maakZoeker, type Zoeker } from '../../../spel/landen/antwoord';
import steden from '../../../data/spel/steden.json';
import * as B from '../../../spel/blok/nieuwB';
import { LANDEN } from '../../../spel/landen/landen';
import { BEROEPEN, DIEREN, ETEN, OP_KOT } from '../../../spel/stadland';
import { BEROEPEN_EN, dierenEn, etenEn, opKotEn, STEDEN_EN, TIPS_EN } from '../../../spel/stadland.en';
import { makeRng } from '../../../spel/random';
import { IS_EN, t } from '../../../i18n';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore, HudTimeBar } from '../wereld/Hud';
import { Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Knop, TypBlad, Typveld, Uitslag, useAftellen, useKlaar, useKrap, tril, type Melding } from '../blok/basis';
import { Letterblok, Schrift } from '../blok/decor';
import { Pix } from '../blok/Pix';
import { Confetti, Kom, useTelOp } from '../blok/sfeer';

const W = WORLDS.stadland;
const MS = 75_000;
const RONDES = 3;
/** Letters waarvoor elke categorie genoeg mogelijkheden heeft. Even veel in elke taal, dus elk zaadje trekt dezelfde plaatsen. */
const LETTERS = t('ABCDGHKLMNOPRSTVZ', 'ABCDGHKLMNFPRSTEI').split('');
const uit = (lijst: string) => lijst.split(';').flatMap((a) => a.split('/')).map((a) => a.trim());
/** `tips` is waaruit we na afloop een voorbeeld kiezen; zonder is dat de hele lijst. */
type Vak = { k: string; naam: string; hulp: string; lijst: () => string[]; tips?: () => string[] };
const VAKKEN: Vak[] = [
  { k: 'stad', naam: t('Stad', 'City'), hulp: t('Een stad, gemeente of dorp', 'A city, town or village'), lijst: () => (IS_EN ? `${STEDEN_EN}; ${steden as string}` : (steden as string)).split('; ') },
  { k: 'land', naam: t('Land', 'Country'), hulp: t('Een land', 'A country'), lijst: () => LANDEN.flatMap((l) => [l.n, ...l.a]), tips: IS_EN ? () => LANDEN.map((l) => l.n) : undefined },
  { k: 'pint', naam: t('Eten of drinken', 'Food or drink'), hulp: t('Iets om te eten of te drinken', 'Something to eat or drink'), lijst: () => uit(IS_EN ? etenEn() : ETEN) },
  { k: 'dier', naam: t('Dier', 'Animal'), hulp: t('Een dier', 'An animal'), lijst: () => uit(IS_EN ? dierenEn() : DIEREN) },
  { k: 'beroep', naam: t('Beroep', 'Job'), hulp: t('Een beroep', 'A job'), lijst: () => uit(IS_EN ? BEROEPEN_EN : BEROEPEN) },
  { k: 'kot', naam: t('Iets op kot', 'In your room'), hulp: t('Iets dat op een kot ligt of staat', 'Something in a student room'), lijst: () => uit(IS_EN ? opKotEn() : OP_KOT) },
];

/**
 * Stad, land, pint: het spel van op de bus, met een letter en zes vakjes. Een antwoord wordt
 * meteen nagekeken, zodat je weet of het telt. Zes op zes geeft je resterende tijd als bonus.
 */
export function StadLand({ seed, onDone }: GameProps) {
  const reeks = useMemo(() => makeRng(seed).shuffle(LETTERS).slice(0, RONDES), [seed]);
  const [ronde, setRonde] = useState(0);
  const [vak, setVak] = useState(0);
  const [vol, setVol] = useState<Record<string, string>>({});
  const [melding, setMelding] = useState<Melding>(null);
  const [bijna, setBijna] = useState<{ vorm: string } | null>(null);
  const [einde, setEinde] = useState<{ punten: number; bonus: number } | null>(null);
  const [score, setScore] = useState(0);
  const klaar = useKlaar(onDone);
  const krap = useKrap();
  const toon = useTelOp(score);
  const letter = reeks[ronde];
  const zoekers = useMemo(() => {
    const k = letter.toLowerCase();
    return Object.fromEntries(VAKKEN.map((v) => [v.k, maakZoeker(v.lijst().filter((n) => begint(n, k)).map((n) => ({ id: n, namen: [n] })), { gelijk: true })])) as Record<string, Zoeker>;
  }, [letter]);
  const stop = (n: number, over = 0) => {
    const bonus = n === VAKKEN.length ? Math.round(over / 1000) : 0;
    setEinde({ punten: n * 10 + bonus, bonus });
    setScore(score + n * 10 + bonus);
    setBijna(null);
  };
  const klok = useAftellen(MS, ronde, einde === null, () => stop(Object.keys(vol).length));
  const nu = VAKKEN[vak];

  const zet = (naam: string) => {
    setBijna(null);
    const next = { ...vol, [nu.k]: naam };
    setVol(next);
    tril.juist();
    const n = Object.keys(next).length;
    if (n === VAKKEN.length) {
      stop(n, klok.overNu());
      return;
    }
    setMelding({ tekst: `${naam[0].toUpperCase() + naam.slice(1)}, ${t('goed', 'nice')}!`, soort: 'goed' });
    for (let i = 1; i <= VAKKEN.length; i += 1) {
      const v = (vak + i) % VAKKEN.length;
      if (!next[VAKKEN[v].k]) {
        setVak(v);
        return;
      }
    }
  };
  const antwoord = (tekst: string) => {
    setBijna(null);
    setMelding(null);
    const r = begint(tekst, letter) ? zoekers[nu.k].zoek(tekst) : null;
    if (!r && letters(tekst)[0] !== letter.toLowerCase()) setMelding({ tekst: t(`Dat begint niet met een ${letter}.`, `That doesn't start with ${metAn(letter)}.`), soort: 'fout' });
    else if (!r) {
      setMelding({ tekst: t(`"${tekst.trim()}" kennen we niet. Iets anders?`, `We don't know "${tekst.trim()}". Something else?`), soort: 'fout' });
      tril.fout();
    } else if (r.soort === 'bijna') setBijna(r);
    else zet(r.vorm);
  };
  const n = Object.keys(vol).length;
  const tips = useMemo(() => {
    const rng = makeRng(seed + ronde * 7);
    const vanVak = (v: Vak) => v.tips?.() ?? (IS_EN ? uit(TIPS_EN[v.k as keyof typeof TIPS_EN]) : v.lijst());
    const kort = (v: Vak) => vanVak(v).filter((x) => begint(x, letter) && x.length < 14 && x.length > 3 && !x.includes(' '));
    return Object.fromEntries(VAKKEN.map((v) => [v.k, rng.pick(kort(v))])) as Record<string, string>;
  }, [seed, ronde, letter]);

  return (
    <Stage
      world={W}
      backdrop={<Schrift />}
      hud={
        <Hud>
          <HudTimeBar fraction={klok.deel} seconds={klok.seconden} low={klok.over < 15000} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        einde ? (
          <>
            <Uitslag goed={n >= 5 ? true : null} titel={n === 6 ? t('Zes op zes!', 'Six out of six!') : t(`${n} van de 6 met een ${letter}`, `${n} out of 6 with ${metAn(letter)}`)} punten={`+${einde.punten}`}>
              {einde.bonus ? t(`Met ${einde.bonus} punten bonus, want je had nog ${einde.bonus} seconden over.`, `Plus ${einde.bonus} bonus points, because you had ${einde.bonus} seconds left.`) : n < 6 ? t('In het rood zie je wat er nog kon.', 'In red: what you could have said.') : ''}
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgende letter', 'Next letter')}
              onPress={() => {
                if (ronde + 1 >= RONDES) {
                  klaar(score);
                  return;
                }
                setRonde(ronde + 1);
                setVak(0);
                setVol({});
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
            <View style={s.kop}>
              <Letterblok letter={letter} maat={krap ? 42 : 76} />
              <View style={s.vulsel}>
                <Text style={s.ronde}>{t(`Letter ${ronde + 1} van ${RONDES}`, `Letter ${ronde + 1} of ${RONDES}`)}</Text>
                <Text style={[s.hulp, krap && s.hulpKrap]} accessibilityRole="header">
                  {einde ? t(`Alles met een ${letter}`, `All six with ${metAn(letter)}`) : t(`${nu.hulp} met een ${letter}`, `${nu.hulp} with ${metAn(letter)}`)}
                </Text>
              </View>
            </View>
            {einde ? null : <Typveld plaats={`${letter}...`} onAntwoord={antwoord} melding={melding} meldingKleur={W.ink} bedoel={bijna?.vorm} onBedoel={() => bijna && zet(bijna.vorm)} />}
          </>
        }
      >
        <View style={s.blad}>
          {VAKKEN.map((v, i) => {
            const aan = i === vak && !einde;
            const gaf = vol[v.k];
            return (
              <Pressable key={v.k} accessibilityRole="button" accessibilityLabel={`${v.naam}: ${gaf ?? t('nog leeg', 'still empty')}`} disabled={einde !== null} onPress={() => setVak(i)} style={s.rij}>
                {aan ? (
                  <>
                    <View style={s.stift} />
                    <View style={s.stift2} />
                  </>
                ) : null}
                <Text style={[s.naam, aan && s.naamAan]} numberOfLines={1}>
                  {v.naam}
                </Text>
                <View style={s.lijn}>
                  {gaf ? (
                    <Kom key={gaf} x={-18} y={0}>
                      <Text style={s.antwoord} numberOfLines={1} adjustsFontSizeToFit>
                        {gaf[0].toUpperCase() + gaf.slice(1)}
                      </Text>
                    </Kom>
                  ) : (
                    <Text style={[s.antwoord, s.tip]} numberOfLines={1} adjustsFontSizeToFit>
                      {einde ? tips[v.k] : ''}
                    </Text>
                  )}
                </View>
                <View style={s.punt}>
                  {gaf ? (
                    <Kom y={0} schaal={2} na={120}>
                      <Pix id="vink" maak={B.vink} px={3} />
                    </Kom>
                  ) : einde ? (
                    <Pix id="kruisje" maak={B.kruisje} px={3} />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
          {einde || krap ? null : <Text style={s.weetniet}>{t('Geen idee? Tik op een ander vakje.', 'No idea? Tap another box.')}</Text>}
        </View>
        {einde && n === 6 ? <Confetti key={ronde} zaad={ronde + 4} /> : null}
      </TypBlad>
    </Stage>
  );
}

/** "a B" maar "an M": het lidwoord volgt hoe je de letter uitspreekt. */
const metAn = (letter: string) => `${'AEFHILMNORSX'.includes(letter) ? 'an' : 'a'} ${letter}`;

/** Of iets met die letter begint. Met en zonder lidwoord is goed: De Panne telt bij de D en bij de P. */
function begint(n: string, letter: string): boolean {
  const k = letter.toLowerCase();
  return letters(n)[0] === k || kaal(n)[0] === k;
}

const s = StyleSheet.create({
  kop: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 34, paddingRight: 14 },
  vulsel: { flex: 1 },
  ronde: { fontFamily: FONTS.semibold, fontSize: 14, color: '#4B567A' },
  hulp: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 26, color: W.ink },
  hulpKrap: { fontSize: 18, lineHeight: 22 },
  blad: { flexGrow: 1, flexShrink: 1, maxHeight: 430, marginLeft: 46, marginRight: 18 },
  rij: { flex: 1, minHeight: 24, maxHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8 },
  stift: { position: 'absolute', left: 0, right: 6, top: 3, bottom: 6, backgroundColor: '#FFE562' },
  stift2: { position: 'absolute', left: 6, right: 0, top: 6, bottom: 3, backgroundColor: '#FFE562' },
  naam: { width: 112, fontFamily: FONTS.medium, fontSize: 15, color: '#4B567A' },
  naamAan: { fontFamily: FONTS.bold, color: W.ink },
  lijn: { flex: 1, borderBottomWidth: 1.6, borderBottomColor: '#7F8FBB', borderStyle: 'solid', paddingBottom: 1 },
  antwoord: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 24, color: '#1C46B4' },
  tip: { color: '#C22B22', fontFamily: FONTS.medium },
  punt: { width: 28, alignItems: 'center' },
  weetniet: { fontFamily: FONTS.medium, fontSize: 14, color: '#4B567A', textAlign: 'center', paddingTop: 12 },
});
