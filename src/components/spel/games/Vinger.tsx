import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { duizend } from '../../../spel/landen/landen';
import { VINGER } from '../../../spel/vinger';
import { makeRng } from '../../../spel/random';
import { IS_EN, t } from '../../../i18n';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { useScreenSize } from '../../../layout';
import { Bolletjes, Knop, TypBlad, Uitslag, useKlaar, useKrap, tril } from '../blok/basis';
import { Hand, Meetlat, Wei } from '../blok/decor';
import { Confetti, Kom, useTelOp } from '../blok/sfeer';

const W = WORLDS.vinger;
const RONDES = 6;
/** De grootste maat staat er enkel als er een vraag is die ze nodig heeft, maar dan wel altijd: anders verklapt ze iets. */
const MATEN = [
  { t: t('gewoon', 'as is'), f: 1 },
  { t: t('duizend', '×1,000'), f: 1e3 },
  { t: t('miljoen', 'million'), f: 1e6 },
  { t: t('miljard', 'billion'), f: 1e9 },
  { t: t('biljoen', 'trillion'), f: 1e12 },
].filter((m) => m.f < 1e12 || VINGER.some((q) => q.a >= m.f));

/** De komma van een Nederlands getal; in het Engels blijft het een punt. */
const komma = (n: number) => (IS_EN ? String(n) : String(n).replace('.', ','));

/** Een getal voluit in woorden, zonder afronding die een schatter in de war brengt. */
export function groot(n: number): string {
  const k = (v: number) => komma(Number(v.toPrecision(3)));
  if (n >= 1e12) return `${n >= 1e15 ? duizend(Math.round(n / 1e12)) : k(n / 1e12)} ${t('biljoen', 'trillion')}`;
  if (n >= 1e9) return `${k(n / 1e9)} ${t('miljard', 'billion')}`;
  if (n >= 1e6) return `${k(n / 1e6)} ${t('miljoen', 'million')}`;
  if (n >= 100 || Number.isInteger(n)) return duizend(Math.round(n));
  return komma(Math.round(n * 10) / 10);
}

/** Hoeveel keer te hoog of te laag, in een zin. */
function ernaast(f: number, hoog: boolean): string {
  const keer = f > 1000 ? t('meer dan duizend', 'more than a thousand') : komma(Number(f.toPrecision(2)));
  return t(`Je zat ${keer} keer te ${hoog ? 'hoog' : 'laag'}.`, `You were ${keer} times too ${hoog ? 'high' : 'low'}.`);
}

/** Wie er dubbel of half zo ver naast zit krijgt nog de helft; een factor vijf is nul. */
export function punten(gok: number, echt: number): number {
  if (gok <= 0) return 0;
  const naast = Math.abs(Math.log10(gok / echt));
  return naast < 0.01 ? 100 : Math.max(0, Math.round(100 * (1 - naast / 0.7)));
}

/**
 * Natte vinger: niemand weet het juiste getal, dus gok je. Hoe dichter, hoe meer punten, en je
 * wordt afgerekend op de verhouding: 50 in plaats van 100 is even fout als 200.
 */
export function Vinger({ seed, onDone }: GameProps) {
  const vragen = useMemo(() => {
    const rng = makeRng(seed);
    const n = Math.floor(VINGER.length / 3);
    // De lijst staat per thema: Leuven en België, de wereld, techniek. Van elk twee.
    return rng.shuffle([0, 1, 2].flatMap((g) => rng.shuffle(VINGER.slice(g * n, (g + 1) * n)).slice(0, 2)));
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [tekst, setTekst] = useState('');
  const [maat, setMaat] = useState(1);
  const smal = useScreenSize().width < 350;
  const [gok, setGok] = useState<number | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const q = vragen[ronde];
  const totaal = scores.reduce((a, b) => a + b, 0);
  const toon = useTelOp(totaal);
  const krap = useKrap();
  const getypt = lees(tekst);
  const nu = getypt === null ? null : getypt * maat;
  const stuur = () => {
    if (nu === null || nu <= 0) return;
    const p = punten(nu, q.a);
    setGok(nu);
    setScores([...scores, p]);
    if (p >= 50) tril.juist();
    else tril.fout();
  };
  const p = scores[ronde] ?? 0;
  const f = gok ? Math.max(gok / q.a, q.a / gok) : 1;
  return (
    <Stage
      world={W}
      bleed
      backdrop={<Wei />}
      hud={
        <Hud>
          <Bolletjes van={RONDES} uitslagen={scores.map((v) => v / 100)} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        gok !== null ? (
          <>
            <Uitslag goed={p >= 50} titel={`${groot(q.a)} ${q.e}`} punten={`+${p}`}>
              {`${f < 1.03 ? t('Er pal op.', 'Spot on.') : f < 1.4 ? t(`Je zat er ${Math.round((f - 1) * 100)}% naast.`, `You were ${Math.round((f - 1) * 100)}% off.`) : ernaast(f, gok > q.a)} ${q.uit}`}
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgende vraag', 'Next question')}
              onPress={() => {
                if (ronde + 1 >= RONDES) {
                  klaar(totaal);
                  return;
                }
                setRonde(ronde + 1);
                setTekst('');
                setMaat(1);
                setGok(null);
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
            <Kom key={ronde} y={-22} schaal={1}>
              <View style={[s.kaart, krap && s.kaartKrap]}>
                <Text accessibilityRole="header" style={[s.vraag, (krap || q.v.length > 70) && s.vraagKlein]}>
                  {q.v}
                </Text>
                {krap || gok !== null ? null : <Text style={s.uitleg}>{t('Hoe dichter, hoe meer punten. Meer dan 5 keer ernaast is nul.', 'The closer, the more points. More than 5 times off is zero.')}</Text>}
              </View>
            </Kom>
            {gok !== null ? null : (
              <>
                <View style={s.veld}>
                  <TextInput
                    value={tekst}
                    onChangeText={(nieuw) => setTekst(nieuw.replace(/[^0-9.,\s]/g, ''))}
                    onSubmitEditing={stuur}
                    autoFocus
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                    placeholder={t('Jouw gok', 'Your guess')}
                    placeholderTextColor="#79839B"
                    accessibilityLabel={t('Jouw gok', 'Your guess')}
                    maxLength={24}
                    style={s.invoer}
                  />
                  <Text style={s.eenheid} numberOfLines={1}>
                    {q.e}
                  </Text>
                </View>
                <View style={s.maten} accessibilityRole="radiogroup">
                  {MATEN.map((m) => (
                    <Pressable key={m.t} accessibilityRole="radio" accessibilityState={{ selected: maat === m.f }} onPress={() => setMaat(m.f)} style={[s.maat, maat === m.f && s.maatAan]}>
                      <Text style={[s.maatTekst, smal && { fontSize: 12.5 }, maat === m.f && { color: '#FFFFFF' }]}>{m.t}</Text>
                    </Pressable>
                  ))}
                </View>
                <Knop tekst={nu ? t(`Ik gok ${groot(nu)}`, `My guess: ${groot(nu)}`) : t('Typ een getal', 'Type a number')} onPress={stuur} disabled={!nu} />
              </>
            )}
          </>
        }
      >
        {gok !== null ? <Measure>{(w, h) => (h < 60 ? null : <Meetlat w={w} h={h} gok={gok} echt={q.a} jij={groot(gok)} juist={groot(q.a)} />)}</Measure> : <Measure style={s.onder}>{(w, h) => (h > 130 ? <Hand h={Math.min(h * 0.86, 290)} /> : null)}</Measure>}
        {gok !== null && p >= 85 ? <Confetti key={ronde} zaad={ronde + 2} /> : null}
      </TypBlad>
    </Stage>
  );
}

/**
 * "1.500", "1500" en "1 500" zijn duizendvijfhonderd; "1,5" en "1.5" zijn anderhalf. In het
 * Engels scheidt de komma de duizendtallen, dus "1,234.5" en "2.375" zijn daar gewone kommagetallen.
 */
export function lees(getypt: string): number | null {
  const kaal = getypt.replace(/\s/g, '');
  if (!/\d/.test(kaal)) return null;
  if (IS_EN && /^[\d,]*\.\d*$/.test(kaal) && !/^\d{1,3}\.\d00$/.test(kaal)) return Number(kaal.replace(/,/g, '')) || 0;
  const n = /^\d{1,3}([.,]\d{3})+$/.test(kaal) ? kaal.replace(/[.,]/g, '') : kaal.replace(/\.(?=.*[.,])/g, '').replace(',', '.');
  const v = Number(n);
  return Number.isFinite(v) ? v : null;
}

const s = StyleSheet.create({
  kaart: { borderRadius: 18, backgroundColor: '#FFFFFF', paddingHorizontal: 18, paddingVertical: 14, gap: 5, boxShadow: '0px 4px 0px #BFDCE8, 0px 12px 24px rgba(10, 60, 90, 0.2)' },
  kaartKrap: { paddingVertical: 7 },
  vraag: { fontFamily: FONTS.bold, fontSize: 23, lineHeight: 29, color: '#0B2C40', textAlign: 'center' },
  vraagKlein: { fontSize: 19, lineHeight: 24 },
  uitleg: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19, color: '#3E5A6B', textAlign: 'center' },
  onder: { justifyContent: 'flex-end' },
  veld: { height: 62, borderRadius: 18, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10, boxShadow: '0px 5px 0px rgba(8, 44, 64, 0.22)' },
  invoer: { flex: 1, minWidth: 0, height: 62, fontFamily: FONTS.bold, fontSize: 27, color: '#0B2C40', padding: 0 },
  eenheid: { maxWidth: '46%', fontFamily: FONTS.semibold, fontSize: 16, color: '#4B5B6B' },
  maten: { flexDirection: 'row', gap: 5 },
  maat: { flex: 1, minHeight: 44, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 0px rgba(8, 44, 64, 0.22)' },
  maatAan: { backgroundColor: '#0B2C40' },
  maatTekst: { fontFamily: FONTS.semibold, fontSize: 14, color: '#0B2C40' },
});
