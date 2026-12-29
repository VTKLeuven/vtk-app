import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';


import { t } from '../../../i18n';
import * as B from '../../../spel/blok/nieuwB';
import { BEKEND, land, LANDEN, landZoeker, metLidwoord } from '../../../spel/landen/landen';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Bolletjes, Knop, TypBlad, Typveld, Uitslag, useKlaar, tril, WIT, type Melding } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { Confetti, Kom, useTelOp, Vlag } from '../blok/sfeer';

const W = WORLDS.pixelvlag;
const RONDES = 5;
/** In hoeveel blokken je de vlag ziet, en wat ze dan waard is. */
const STAPPEN: { cols: number; rows: number; punten: number }[] = [
  { cols: 3, rows: 3, punten: 100 },
  { cols: 6, rows: 4, punten: 80 },
  { cols: 10, rows: 7, punten: 60 },
  { cols: 16, rows: 12, punten: 40 },
  { cols: 26, rows: 20, punten: 25 },
  { cols: 60, rows: 45, punten: 10 },
];
/** Vlaggen die tot het einde hetzelfde blijven als een andere: beide tellen als juist. */
const GELIJK: Record<string, string[]> = { TD: ['RO'], RO: ['TD'], ID: ['MC'], MC: ['ID'] };

/**
 * Pixelvlag: een vlag in negen blokken. Typ welk land het is; bij elke misser worden de blokken
 * kleiner. Zoals Almadle, maar dan met vlaggen.
 */
export function Pixelvlag({ seed, onDone }: GameProps) {
  const vlaggen = useMemo(() => {
    const rng = makeRng(seed);
    const bekend = rng.shuffle(BEKEND.filter((c) => c !== 'BE'));
    const rest = rng.shuffle(LANDEN.map((l) => l.c).filter((c) => !BEKEND.includes(c)));
    return [...bekend.slice(0, RONDES - 1), rest[0]];
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [stap, setStap] = useState(0);
  const [klaarMet, setKlaarMet] = useState<number | null>(null);
  const [fout, setFout] = useState<string[]>([]);
  const [melding, setMelding] = useState<Melding>(null);
  const [bijna, setBijna] = useState<{ id: string; naam: string } | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const c = vlaggen[ronde];
  const totaal = scores.reduce((a, b) => a + b, 0);

  const einde = (punten: number) => {
    setKlaarMet(punten);
    setScores([...scores, punten]);
    if (punten > 0) tril.juist();
    else tril.fout();
  };
  const mis = (tekst: string, id?: string) => {
    if (id) setFout([...fout, id]);
    if (stap + 1 >= STAPPEN.length) {
      einde(0);
      return;
    }
    setStap(stap + 1);
    setMelding({ tekst, soort: id ? 'fout' : 'info' });
    if (id) tril.fout();
  };
  const probeer = (id: string) => {
    setBijna(null);
    if (id === c || GELIJK[c]?.includes(id)) {
      einde(STAPPEN[stap].punten);
      return;
    }
    if (fout.includes(id)) {
      setMelding({ tekst: t(`${land(id).n} had je al geprobeerd.`, `You already tried ${metLidwoord(id)}.`), soort: 'info' });
      return;
    }
    mis(t(`Niet ${metLidwoord(id)}. De vlag wordt scherper.`, `Not ${metLidwoord(id)}. The flag gets sharper.`), id);
  };
  const antwoord = (tekst: string) => {
    const r = landZoeker.zoek(tekst);
    setMelding(null);
    if (!r) {
      setBijna(null);
      setMelding({ tekst: t(`"${tekst.trim()}" kennen we niet als land. Dit kost je niks.`, `"${tekst.trim()}" isn't a country we know. No charge.`), soort: 'info' });
    } else if (r.soort === 'bijna') setBijna(r);
    else probeer(r.id);
  };
  const toon = useTelOp(totaal);
  const { cols, rows } = klaarMet !== null ? STAPPEN[STAPPEN.length - 1] : STAPPEN[stap];

  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="stadion" maak={B.stadion} />}
      hud={
        <Hud>
          <Bolletjes van={RONDES} uitslagen={scores.map((v) => v / 100)} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        klaarMet !== null ? (
          <>
            <Uitslag goed={klaarMet > 0} titel={klaarMet > 0 ? t(`Ja, ${metLidwoord(c)}!`, `Yes, ${metLidwoord(c)}!`) : t(`Het was ${metLidwoord(c)}`, `It was ${metLidwoord(c)}`)} punten={klaarMet > 0 ? `+${klaarMet}` : undefined}>
              <View style={s.echt}>
                <Vlag c={c} w={72} />
                <Text style={s.echtTekst}>{`${klaarMet === 100 ? t('Uit negen blokken. Straf! ', 'From nine blocks. Impressive! ') : klaarMet > 0 ? t(`Gevonden na ${stap + 1} ${stap ? 'beurten' : 'beurt'}. `, `Found in ${stap + 1} ${stap ? 'turns' : 'turn'}. `) : ''}${t('De hoofdstad is', 'The capital is')} ${land(c).hoofdstad}.`}</Text>
              </View>
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgende vlag', 'Next flag')}
              onPress={() => {
                if (ronde + 1 >= RONDES) {
                  klaar(totaal);
                  return;
                }
                setRonde(ronde + 1);
                setStap(0);
                setKlaarMet(null);
                setFout([]);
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
          klaarMet !== null ? null : (
            <>
              <Typveld plaats={t('Welke vlag is dit?', 'Which flag is this?')} onAntwoord={antwoord} melding={melding} bedoel={bijna?.naam} onBedoel={() => bijna && probeer(bijna.id)} zoeker={landZoeker} verberg={fout} />
            </>
          )
        }
      >
        <Measure>
          {(w, h) => {
            const onder = klaarMet === null ? 116 : 8;
            const bw = Math.max(120, Math.min(w - 32, ((h - onder - 26) * 4) / 3, 440));
            return (
              <View style={s.midden}>
                <Scherm c={c} w={bw} cols={cols} rows={rows} />
                {klaarMet === null ? (
                  <>
                    <View style={s.lampen} accessible accessibilityLabel={t(`Nu ${STAPPEN[stap].punten} punten waard`, `Now worth ${STAPPEN[stap].punten} points`)}>
                      {STAPPEN.map((q, i) => (
                        <View key={q.punten} style={[s.lamp, i < stap && s.lampUit, i === stap && s.lampAan]}>
                          <Text style={[s.lampTekst, i === stap && { color: '#1A1400' }]}>{q.punten}</Text>
                        </View>
                      ))}
                    </View>
                    <Knop tekst={stap + 1 >= STAPPEN.length ? t('Geef op, toon het land', 'Give up, show the country') : t('Geen idee, maak scherper', 'No idea, make it sharper')} tone={WIT} hoogte={50} maat={16} onPress={() => mis(t('Oké, iets scherper.', 'Okay, a bit sharper.'))} style={{ minWidth: 250 }} />
                  </>
                ) : null}
              </View>
            );
          }}
        </Measure>
        {klaarMet && klaarMet >= 60 ? <Confetti key={ronde} zaad={ronde + 1} /> : null}
      </TypBlad>
    </Stage>
  );
}

/** Het grote scherm: de vlag uit blokjes, met een kast errond. */
function Scherm({ c, w, cols, rows }: { c: string; w: number; cols: number; rows: number }) {
  const { n, px } = B.blokMaat(w, cols);
  return (
    <View style={[s.kast, { width: w + 24 }]}>
      <View style={[s.kastIn, { height: (w * 3) / 4 }]}>
        <Kom key={cols} y={0} schaal={0.985}>
          <Pix id={`blokvlag${c}${cols}`} maak={() => B.blokvlag(c, cols, rows, n)} px={px} />
        </Kom>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  midden: { alignItems: 'center', gap: 14 },
  kast: { padding: 6, borderWidth: 6, borderTopColor: '#7E8FB4', borderLeftColor: '#5A6B92', borderRightColor: '#36425E', borderBottomColor: '#222C45', backgroundColor: '#070B17' },
  kastIn: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#070B17' },
  lampen: { flexDirection: 'row', gap: 6 },
  lamp: { minWidth: 42, height: 32, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: '#34477E' },
  lampUit: { backgroundColor: '#18244D', opacity: 0.8 },
  lampAan: { backgroundColor: '#FFD23F', boxShadow: '0px 4px 0px #C9981A', transform: [{ scale: 1.14 }] },
  lampTekst: { fontFamily: FONTS.bold, fontSize: 15, color: '#FFFFFF', fontVariant: ['tabular-nums'] },
  echt: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  echtTekst: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21, color: '#34405E' },
});
