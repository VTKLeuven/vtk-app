import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { letters, maakZoeker, zelfdeWoord, type Treffer, type Zoeker } from '../../../spel/landen/antwoord';
import { BOOR, type BoorVraag } from '../../../spel/boor';
import { BOOR_EN } from '../../../spel/boor.en';
import { makeRng } from '../../../spel/random';
import { IS_EN, t } from '../../../i18n';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore, HudTimeBar } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Knop, TypBlad, Typveld, Uitslag, useAftellen, useKlaar, useKrap, tril, type Melding } from '../blok/basis';
import { Bodem, BoorBalk, BoorLucht } from '../blok/decor';
import { Confetti, Kom, useTelOp } from '../blok/sfeer';

type Gaf = { id: string; naam: string; laag: number };

const W = WORLDS.boor;
const VRAGEN = IS_EN ? BOOR_EN : BOOR;
const RONDES = 6;
const MS = 25_000;
export const LAGEN = [
  { naam: t('Gras', 'Grass'), punten: 10, kleur: '#6DB04C', ink: '#12331A' },
  { naam: t('Klei', 'Clay'), punten: 25, kleur: '#C1814C', ink: '#2B1507' },
  { naam: t('Zand', 'Sand'), punten: 50, kleur: '#E8C470', ink: '#3A2A08' },
  { naam: t('Steenkool', 'Coal'), punten: 75, kleur: '#4A4453', ink: '#FFFFFF' },
  { naam: t('Diamant', 'Diamond'), punten: 100, kleur: '#2E5F9E', ink: '#FFFFFF' },
];

/** Vragen op klank of spelling: een letter anders is daar een ander woord, geen tikfout. */
const OP_DE_LETTER = ['lijk', 'pint'];
/** Wie dit bij de treinvraag typt, krijgt geen punten en ook geen fout. */
const LIEVER_NIET = /zelfmoord|zelfdoding|suicid|springer|gesprongen|jumper|jumped|killedhimself|killedherself|killthemselves/;

function zoekerVoor(q: BoorVraag) {
  return maakZoeker(q.lagen.flatMap((laag, l) => laag.split(';').map((a) => a.trim()).filter(Boolean).map((a, i) => ({ id: `${l}:${i}`, namen: a.split('/').map((n) => n.trim()).filter(Boolean) }))), { tikfout: !OP_DE_LETTER.includes(q.id), gelijk: true });
}

/** Hoeveel, hoe groot of hoe oud: "halve avocado" en "blik cola" zijn gewoon avocado en cola. */
const VULSEL = IS_EN
  ? /(^|\s)(((bottle|can|tin|jar|pot|pack|packet|bag|box|carton|tub|tube|bowl|plate|glass|cup|pint|slice|piece|bit|pair|set|bunch|bar|kind|type|sort|lot|half)s? of)|old|new|fresh|big|large|small|little|half|whole|full|empty|leftover|some|any|my|your|the|an?)(?=\s+\S)/gi
  : /(^|\s)(oude?|nieuwe?|verse?|grote?|kleine?|halve?|volle?|lekkere?|beetje|wat|stuk(je)?|fles(je|sen)?|blik(je|jes)?|pot(je)?|pak(je)?|zak(je|jes)?|bak(je)?|bord(je)?|bus|tube|glas|reep|mijn|jouw|je)(?=\s+\S)/gi;
/** Wat er in het Engels achteraan bij hangt: "cheddar cheese" is cheddar, "samurai sauce" is samurai. */
const STAART: Record<string, RegExp> = {
  kaas: /\s+cheeses?$/i,
  bier: /\s+(beer|ale|pils|lager)$/i,
  pasta: /\s+pastas?$/i,
  frituur: /\s+(sauce|burger)$/i,
  fruit: /\s+fruits?$/i,
  ijs: /\s+(ice ?cream|flavou?r|sorbet|gelato)$/i,
  cocktail: /\s+cocktail$/i,
  schoen: /\s+(shoe|boot|heel)s?$/i,
  station: /\s+((railway|train) )?station$/i,
  spel: /\s+((card|board|dice) )?game$/i,
  auto: /\s+cars?$/i,
  programmeertaal: /\s+(programming )?(language|code)$/i,
  disney: /\s+(movie|film)$/i,
  hemel: /\s+(planet|moon|comet|asteroid)$/i,
  wetenschapper: /(['\u2019]?s)?\s+((first|second|third) )?(law|theorem|constant|number|equation|principle|effect|scale|diagram|unit)s?$/i,
};
/** Eerst letterlijk, en anders nog eens zonder de woorden die er niet toe doen. */
function zoekIn(zoeker: Zoeker, id: string, tekst: string): Treffer {
  const r = zoeker.zoek(tekst);
  // Klein of leeg maakt bij handbagage net wel uit: een klein flesje mag mee.
  if (r?.soort === 'juist' || (id === 'handbagage' && /(^|\s)(klein|small|little|tiny|mini)/i.test(tekst))) return r;
  const kort = tekst
    .replace(VULSEL, ' ')
    .replace(/op de (sporen|rails)/i, 'op het spoor')
    .replace(/\bon (the )?(tracks|rails?|line|railway)$/i, 'on the track')
    .trim();
  const staart = IS_EN && STAART[id] ? kort.replace(STAART[id], '') : kort;
  for (const poging of [kort, staart]) {
    const r2 = poging && poging !== tekst.trim() ? zoeker.zoek(poging) : null;
    if (r2?.soort === 'juist') return r2;
  }
  return r;
}

/** Banaan en bananen zijn hetzelfde antwoord, banaan en kiwi niet, ook al staan ze samen in de lijst. */
function zelfde(a: string, b: string): boolean {
  const [x, y] = [letters(a), letters(b)];
  return x === y || zelfdeWoord(x, y);
}

/**
 * Diepboren: geef een antwoord waar bijna niemand aan denkt. Wat iedereen zegt, blijft in het
 * gras steken; iets zeldzaams boort tot bij de diamant. Je mag blijven typen zolang de tijd
 * loopt: je diepste antwoord telt.
 */
export function Boor({ seed, onDone }: GameProps) {
  const vragen = useMemo(() => makeRng(seed).shuffle(VRAGEN).slice(0, RONDES), [seed]);
  const [ronde, setRonde] = useState(0);
  const [gaf, setGaf] = useState<Gaf[]>([]);
  const [melding, setMelding] = useState<Melding>(null);
  const [bijna, setBijna] = useState<{ id: string; vorm: string } | null>(null);
  const [einde, setEinde] = useState(false);
  const [score, setScore] = useState(0);
  const klaar = useKlaar(onDone);
  const krap = useKrap();
  const toon = useTelOp(score);
  const q = vragen[ronde];
  const zoeker = useMemo(() => zoekerVoor(q), [q]);
  const diepst = gaf.reduce<Gaf | null>((a, b) => (!a || b.laag > a.laag ? b : a), null);
  const stop = (g = diepst) => {
    setEinde(true);
    setBijna(null);
    setScore(score + (g ? LAGEN[g.laag].punten : 0));
  };
  const klok = useAftellen(MS, ronde, !einde, () => stop());

  const zet = (id: string, naam: string) => {
    setBijna(null);
    const laag = Number(id.split(':')[0]);
    if (gaf.some((g) => g.id === id && zelfde(g.naam, naam))) {
      setMelding({ tekst: t(`"${naam}" had je al.`, `You already had "${naam}".`), soort: 'info' });
      return;
    }
    const nieuw = { id, naam, laag };
    setGaf([...gaf, nieuw]);
    tril.juist();
    if (laag === LAGEN.length - 1) {
      stop(nieuw);
      return;
    }
    setMelding({ tekst: !diepst || laag > diepst.laag ? t(`${LAGEN[laag].naam}, ${LAGEN[laag].punten} punten. Kan je dieper?`, `${LAGEN[laag].naam}, ${LAGEN[laag].punten} points. Can you go deeper?`) : t('Ook juist, maar niet dieper.', 'Also right, but no deeper.'), soort: 'goed' });
  };
  const antwoord = (tekst: string) => {
    setBijna(null);
    setMelding(null);
    if (q.id === 'trein' && LIEVER_NIET.test(letters(tekst))) {
      setMelding({ tekst: t('Dat laten we hier liever buiten. Probeer iets anders.', "We'd rather leave that one out. Try again."), soort: 'info' });
      return;
    }
    const r = zoekIn(zoeker, q.id, tekst);
    if (!r) setMelding({ tekst: t(`"${tekst.trim()}" kennen we niet. Probeer iets anders.`, `We don't know "${tekst.trim()}". Try again.`), soort: 'fout' });
    else if (r.soort === 'bijna') setBijna(r);
    else zet(r.id, r.vorm);
  };
  const beste = useMemo(() => {
    // `tip` is met de hand gekozen, dus daar hoeft niets kort te zijn.
    if (q.tip) return makeRng(seed + ronde).shuffle(q.tip.split('; ')).slice(0, 2);
    const eersten = (l: number) => q.lagen[l].split(';').map((a) => a.split('/')[0].trim()).filter(Boolean);
    return makeRng(seed + ronde).shuffle(eersten(4)).sort((a, b) => a.length - b.length).slice(0, 2).map((a) => a[0].toUpperCase() + a.slice(1));
  }, [q, seed, ronde]);

  return (
    <Stage
      world={W}
      bleed
      backdrop={<BoorLucht />}
      hud={
        <Hud>
          <HudTimeBar fraction={klok.deel} seconds={klok.seconden} low={klok.over < 6000} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        einde ? (
          <>
            <Uitslag goed={diepst ? (diepst.laag >= 2 ? true : null) : false} titel={diepst ? t(`${LAGEN[diepst.laag].naam} met "${diepst.naam}"`, `${LAGEN[diepst.laag].naam} with "${diepst.naam}"`) : t('Niks gevonden', 'Found nothing')} punten={`+${diepst ? LAGEN[diepst.laag].punten : 0}`}>
              {diepst?.laag === LAGEN.length - 1 ? t('Daar denkt bijna niemand aan. Straf!', 'Hardly anyone thinks of that. Impressive!') : t(`Diamant was bijvoorbeeld: ${beste.join(' of ')}.`, `Diamond would have been: ${beste.join(' or ')}.`)}
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgende vraag', 'Next question')}
              onPress={() => {
                if (ronde + 1 >= RONDES) {
                  klaar(score);
                  return;
                }
                setRonde(ronde + 1);
                setGaf([]);
                setMelding(null);
                setEinde(false);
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
                <Text style={s.teller}>{t(`Vraag ${ronde + 1} van ${RONDES}`, `Question ${ronde + 1} of ${RONDES}`)}</Text>
                <Text accessibilityRole="header" style={[s.vraag, (krap || q.v.length > 60) && s.vraagKlein]}>
                  {q.v}
                </Text>
                {q.let ? <Text style={s.let}>{q.let}</Text> : null}
              </View>
            </Kom>
            {einde ? null : (
              <>
                <Typveld plaats={t('Iets waar niemand aan denkt', 'Something nobody thinks of')} onAntwoord={antwoord} melding={melding} meldingKleur={W.ink} meldingVlak bedoel={bijna?.vorm} onBedoel={() => bijna && zet(bijna.id, bijna.vorm)} />
                <Pressable accessibilityRole="button" onPress={() => stop()} style={[s.stop, diepst && s.stopAan]}>
                  <Text style={s.stopTekst}>{diepst ? t(`Stop met ${LAGEN[diepst.laag].punten} punten`, `Stop with ${LAGEN[diepst.laag].punten} points`) : t('Geen idee, volgende', 'No idea, next')}</Text>
                </Pressable>
              </>
            )}
          </>
        }
      >
        <Measure>{(w, h) => (h < 60 ? null : h < 230 ? <View style={{ width: w, height: h }}><BoorBalk diep={diepst ? diepst.laag : -1} lagen={LAGEN} /></View> : <Bodem key={ronde} w={w} h={h} diep={diepst ? diepst.laag : -1} gaf={gaf} lagen={LAGEN} />)}</Measure>
        {einde && diepst?.laag === LAGEN.length - 1 ? <Confetti key={ronde} zaad={ronde + 8} kleuren={['#C9F1FF', '#7FD0F2', '#FFFFFF', '#FFD23F']} /> : null}
      </TypBlad>
    </Stage>
  );
}

const s = StyleSheet.create({
  kaart: { borderRadius: 18, backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 11, gap: 2, boxShadow: '0px 4px 0px #BCD6E3, 0px 12px 22px rgba(20, 60, 90, 0.2)' },
  kaartKrap: { paddingVertical: 6 },
  teller: { fontFamily: FONTS.semibold, fontSize: 13, color: '#4A6478', textAlign: 'center' },
  vraag: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 27, color: W.ink, textAlign: 'center' },
  vraagKlein: { fontSize: 19, lineHeight: 23 },
  let: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19, color: '#34505F', textAlign: 'center' },
  stop: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.9)', paddingHorizontal: 20, boxShadow: '0px 3px 0px rgba(20, 60, 90, 0.25)' },
  stopAan: { backgroundColor: '#FFD23F', boxShadow: '0px 3px 0px #C9981A' },
  stopTekst: { fontFamily: FONTS.bold, fontSize: 15, color: '#17324A' },
});
