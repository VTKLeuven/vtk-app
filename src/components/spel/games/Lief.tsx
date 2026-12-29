import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Heart, X } from 'lucide-react-native';

import { t } from '../../../i18n';
import { vasteland } from '../../../spel/landen/kaart';
import { land, landZoeker, metLidwoord } from '../../../spel/landen/landen';
import { PROFIELEN } from '../../../spel/lief';
import { hartjes, onbekend, portret } from '../../../spel/blok/nieuwA';
import { plaat } from '../../../spel/blok/blok';
import { makeRng } from '../../../spel/random';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Bolletjes, Knop, silhouetPad, thuis, TypBlad, Typveld, Uitslag, useKlaar, tril, Vraag, type Melding } from '../blok/basis';
import { Pix, PixDoek, PixPas } from '../blok/Pix';
import { Confetti, Kom, useTelOp, Vlag, Zweef } from '../blok/sfeer';

const W = WORLDS.lief;
const RONDES = 5;
const PUNTEN = [100, 75, 50, 30, 15];

/**
 * Land zoekt lief: een datingprofiel van een land. Elke hint maakt het makkelijker en minder
 * waard; de laatste is de foto, dus de vorm van het land.
 */
export function Lief({ seed, onDone }: GameProps) {
  const profielen = useMemo(() => makeRng(seed).shuffle(PROFIELEN).slice(0, RONDES), [seed]);
  const [ronde, setRonde] = useState(0);
  const [hint, setHint] = useState(0);
  const [fout, setFout] = useState<string[]>([]);
  const [melding, setMelding] = useState<Melding>(null);
  const [bijna, setBijna] = useState<{ id: string; naam: string } | null>(null);
  const [einde, setEinde] = useState<number | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const rol = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const p = profielen[ronde];
  const totaal = scores.reduce((a, b) => a + b, 0);

  const stop = (punten: number) => {
    setEinde(punten);
    setScores([...scores, punten]);
    if (punten) tril.juist();
    else tril.fout();
  };
  const verder = (m: Melding) => {
    if (hint >= PUNTEN.length - 1) {
      stop(0);
      return;
    }
    setHint(hint + 1);
    setMelding(m);
  };
  const probeer = (c: string) => {
    setBijna(null);
    if (c === p.c) {
      stop(PUNTEN[hint]);
      return;
    }
    if (fout.includes(c)) {
      setMelding({ tekst: t(`${land(c).n} had je al geprobeerd.`, `You already tried ${metLidwoord(c)}.`), soort: 'info' });
      return;
    }
    setFout([...fout, c]);
    tril.fout();
    verder({ tekst: `${metLidwoord(c, true)}? ${t('Au. Hier is nog een hint.', "Ouch. Here's another hint.")}`, soort: 'fout' });
  };
  const antwoord = (tekst: string) => {
    const r = landZoeker.zoek(tekst);
    setBijna(null);
    setMelding(null);
    if (!r) setMelding({ tekst: t(`"${tekst.trim()}" kennen we niet als land. Dit kost je niks.`, `"${tekst.trim()}" isn't a country we know. No charge.`), soort: 'info' });
    else if (r.soort === 'bijna') setBijna(r);
    else probeer(r.id);
  };
  const open = einde !== null;
  const toon = useTelOp(totaal);
  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="hartjes" maak={hartjes} />}
      hud={
        <Hud>
          <Bolletjes van={RONDES} uitslagen={scores.map((v) => v / 100)} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        open ? (
          <>
            <Uitslag goed={einde > 0} titel={einde > 0 ? t(`Een match met ${metLidwoord(p.c)}!`, `A match with ${metLidwoord(p.c)}!`) : t(`Het was ${metLidwoord(p.c)}`, `It was ${metLidwoord(p.c)}`)} punten={`+${einde}`}>
              {einde === 100 ? t('Na één hint. Liefde op het eerste gezicht.', 'After one hint. Love at first sight.') : einde > 0 ? t(`Gevonden na ${hint + 1} hints.`, `Found after ${hint + 1} hints.`) : t('Er zijn nog 196 andere vissen in de zee.', 'There are 196 other fish in the sea.')}
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgend profiel', 'Next profile')}
              onPress={() => {
                if (ronde + 1 >= RONDES) {
                  klaar(totaal);
                  return;
                }
                setRonde(ronde + 1);
                setHint(0);
                setFout([]);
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
          open ? null : (
            <>
              <Vraag kleur="#FFFFFF" klein>{t(`Welk land is dit? Nu ${PUNTEN[hint]} punten waard`, `Which country? Now worth ${PUNTEN[hint]} points`)}</Vraag>
              <Typveld plaats={t('Typ een land', 'Type a country')} onAntwoord={antwoord} melding={melding} meldingKleur="#FFFFFF" bedoel={bijna?.naam} onBedoel={() => bijna && probeer(bijna.id)} zoeker={landZoeker} verberg={fout} />
            </>
          )
        }
      >
        <Measure style={s.vak}>
          {(w, h) => {
            const foto = Math.max(74, Math.min(h * 0.44, h - 190, 250));
            return (
              <Kom key={ronde} y={60} schaal={0.94} draai="0deg" style={[s.kaart, { width: Math.min(w - 32, 460), maxHeight: h - 12 }]}>
                <View style={[s.foto, { height: foto }]}>
                  <PixDoek key={open ? 'dag' : 'avond'} id={`portret${open ? 1 : 0}`} maak={portret(open)} px={3} />
                  {open ? (
                    <Zweef hoog={4} graden={1.6} style={s.hart}>
                      <Vlag c={p.c} w={Math.min(150, (foto - 44) * 1.25)} hoek={8} />
                    </Zweef>
                  ) : hint >= 4 ? (
                    vasteland(p.c).length ? (
                      <Kom y={0} schaal={0.6} style={s.hart}>
                        <LandBlok c={p.c} w={Math.min(w - 90, 260)} h={foto - 34} />
                      </Kom>
                    ) : (
                      <Text style={s.klein}>{t('Te klein voor op de foto', 'Too small for the photo')}</Text>
                    )
                  ) : (
                    <View style={[s.hart, { justifyContent: 'flex-end' }]}>
                        <PixPas id="onbekend" maak={onbekend} w={w} h={foto - 10} max={5} />
                    </View>
                  )}
                </View>
                <View style={s.wie}>
                  <View style={s.kopTekst}>
                    <Text style={s.naam} numberOfLines={1} adjustsFontSizeToFit>
                      {open ? land(p.c).n : t('Geheim land', 'Top secret')}
                    </Text>
                    <Text style={s.sub} numberOfLines={1}>
                      {open ? t(`Woont in ${land(p.c).hoofdstad}`, `Lives in ${land(p.c).hoofdstad}`) : hint >= 4 ? t('Dit ben ik, van boven', 'This is me, from above') : t('Foto volgt na 4 hints', 'Photo after 4 hints')}
                    </Text>
                  </View>
                  {open ? null : (
                    <Pressable accessibilityRole="button" onPress={() => verder(null)} style={({ pressed }) => [s.meer, pressed && { transform: [{ translateY: 3 }], boxShadow: '0px 1px 0px #7C0A32' }]}>
                      {hint >= PUNTEN.length - 1 ? <X size={18} color="#FFFFFF" strokeWidth={3.4} /> : <Heart size={18} color="#FFFFFF" fill="#FFFFFF" />}
                      <Text style={s.meerTekst}>{hint >= PUNTEN.length - 1 ? t('Opgeven', 'Give up') : hint === 3 ? t('Toon foto', 'Show photo') : t('Nog een hint', 'Another hint')}</Text>
                    </Pressable>
                  )}
                </View>
                <ScrollView ref={rol} style={s.rol} contentContainerStyle={s.hints} keyboardShouldPersistTaps="always" onContentSizeChange={() => rol.current?.scrollToEnd({ animated: true })}>
                  {p.h.slice(0, open ? 4 : hint + 1).map((zin) => (
                    <Kom key={zin} x={-24} y={6} style={s.hint}>
                      <Text style={s.hintTekst}>{zin}</Text>
                    </Kom>
                  ))}
                </ScrollView>
              </Kom>
            );
          }}
        </Measure>
        {einde ? <Confetti key={ronde} zaad={ronde + 1} kleuren={['#FF4D7D', '#FFFFFF', '#FFB3C7', '#FFD23F']} /> : null}
      </TypBlad>
    </Stage>
  );
}

/** De vorm van een land als een blokje met een roze rand. */
function LandBlok({ c, w, h }: { c: string; w: number; h: number }) {
  const maak = () => {
    const { p } = silhouetPad(c, w - 6, h - 12);
    const rs = thuis(c).map((r) => r.map(([lon, lat]) => p(lon, lat).map((v) => v / 2 + 1) as [number, number]));
    return plaat(rs, Math.ceil(w / 2), Math.ceil(h / 2) - 4, '#FFFFFF', 3, '#C2185B', '#FFD3E0');
  };
  return <Pix id={`vorm:${c}:${Math.round(w)}:${Math.round(h)}`} maak={maak} px={2} />;
}

const s = StyleSheet.create({
  vak: { justifyContent: 'flex-start' },
  kaart: { backgroundColor: '#FFFFFF', borderRadius: 28, overflow: 'hidden', boxShadow: '0px 16px 36px rgba(110, 8, 50, 0.38)' },
  foto: { overflow: 'hidden' },
  hart: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  klein: { ...StyleSheet.absoluteFill, textAlign: 'center', textAlignVertical: 'center', marginTop: 26, fontFamily: FONTS.bold, fontSize: 17, color: '#FFFFFF' },
  wie: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10 },
  kopTekst: { flex: 1, minWidth: 0 },
  naam: { fontFamily: FONTS.bold, fontSize: 23, lineHeight: 28, letterSpacing: -0.4, color: '#2B1220' },
  sub: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19, color: '#7A5767' },
  hints: { gap: 8, paddingHorizontal: 14, paddingBottom: 16 },
  hint: { alignSelf: 'flex-start', maxWidth: '96%', backgroundColor: '#FFE6ED', borderRadius: 18, borderBottomLeftRadius: 5, paddingHorizontal: 14, paddingVertical: 10 },
  hintTekst: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 22, color: '#3A1526' },
  rol: { flexGrow: 0, flexShrink: 1 },
  meer: { minHeight: 46, borderRadius: 23, flexDirection: 'row', gap: 7, backgroundColor: '#D11453', paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 4px 0px #7C0A32' },
  meerTekst: { fontFamily: FONTS.bold, fontSize: 15, color: '#FFFFFF' },
});
