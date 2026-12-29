import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { maakRij, REGELS, type Gast } from '../../../spel/wipper';
import { club, gastBeeld, gastSleutel, nachtstraat, portier } from '../../../spel/blok/nieuwA';
import { makeRng } from '../../../spel/random';
import { useScreenSize } from '../../../layout';
import { t } from '../../../i18n';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage, useKeyHeight } from '../wereld/Stage';
import type { GameProps } from './types';
import { Bolletjes, Knop, Uitslag, useKlaar, tril } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { Confetti, isRustig, Kom, Teken, useTelOp } from '../blok/sfeer';

const W = WORLDS.wipper;
const PER = 7;
const NACHTEN = 4;
const JA = { key: '#35C27E', keyInk: '#062E1A', keyEdge: '#1D8A55' };
const NEE = { key: '#FF7A6B', keyInk: '#4A0E07', keyEdge: '#C24335' };

/**
 * De buitenwipper: hij laat sommige mensen binnen en andere niet, en hij zegt niet waarom. Kijk
 * naar wie al binnen is en wie buiten staat, zoek de regel, en zeg van elke gast wat er gebeurt.
 * Elke juiste gok op rij is meer waard, dus wie de regel snel ziet, scoort het best.
 */
export function Wipper({ seed, onDone }: GameProps) {
  const nachten = useMemo(() => {
    const rng = makeRng(seed);
    const van = (g: number, n: number) => rng.shuffle(REGELS.filter((r) => r.graad === g)).slice(0, n);
    return [...van(1, 1), ...van(2, 2), ...van(3, 1)].slice(0, NACHTEN).map((regel) => ({ regel, ...maakRij(rng, regel, PER) }));
  }, [seed]);
  const [nacht, setNacht] = useState(0);
  const [i, setI] = useState(0);
  /** Heel even zien wat er met de gast gebeurt, voor de volgende voor de deur staat. */
  const [toont, setToont] = useState<{ goed: boolean; binnen: boolean } | null>(null);
  const [reeks, setReeks] = useState(0);
  const [juist, setJuist] = useState(0);
  const [score, setScore] = useState(0);
  const [per, setPer] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const toon = useTelOp(score, 400);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const n = nachten[nacht];
  const gast = n.gasten[i];
  const gezien = [...n.voorbeelden, ...n.gasten.slice(0, i)];
  const binnen = gezien.filter(n.regel.ok);
  const buiten = gezien.filter((g) => !n.regel.ok(g));
  const zeg = (ja: boolean) => {
    if (toont) return;
    const echt = n.regel.ok(gast);
    const goed = ja === echt;
    const keer = goed ? reeks + 1 : 0;
    setReeks(keer);
    setScore(score + (goed ? 10 + 5 * Math.min(4, keer - 1) : 0));
    setJuist(juist + (goed ? 1 : 0));
    setToont({ goed, binnen: echt });
    if (goed) tril.juist();
    else tril.fout();
    if (i + 1 >= PER) setPer([...per, (juist + (goed ? 1 : 0)) / PER]);
    timer.current = setTimeout(() => {
      setToont(null);
      setI(i + 1);
    }, goed ? 900 : 1400);
  };
  const hoogte = useKeyHeight(74, 60);
  const groot = useScreenSize().height > 740;
  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="nachtstraat" maak={nachtstraat} />}
      hud={
        <Hud>
          <Bolletjes van={NACHTEN} uitslagen={per} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        gast ? (
          <>
            <Text style={[s.vraag, toont && { color: toont.goed ? '#7DF0B2' : '#FFA79C' }]} accessibilityLiveRegion="polite">
              {toont ? `${toont.goed ? t('Juist', 'Right') : t('Mis', 'Wrong')}, ${toont.binnen ? t('die mag binnen', 'this one gets in') : t('die blijft buiten', 'this one stays out')}!` : reeks > 1 ? t(`${reeks} juist op rij. Mag deze binnen?`, `${reeks} right in a row. Does this one get in?`) : t('Mag deze binnen?', 'Does this one get in?')}
            </Text>
            <View style={s.knoppen}>
              <Knop tekst={t('Binnen', 'In')} tone={JA} hoogte={hoogte} maat={22} disabled={toont !== null} onPress={() => zeg(true)} style={s.half} />
              <Knop tekst={t('Buiten', 'Out')} tone={NEE} hoogte={hoogte} maat={22} disabled={toont !== null} onPress={() => zeg(false)} style={s.half} />
            </View>
          </>
        ) : (
          <>
            <Uitslag goed={juist >= 5} titel={`"${n.regel.t}."`}>{t(`Dat was de regel. Je had ${juist} van de ${PER} gasten juist.`, `That was the rule. You got ${juist} of the ${PER} guests right.`)}</Uitslag>
            <Knop
              tekst={nacht + 1 >= NACHTEN ? t('Bekijk je score', 'See your score') : t('Volgende nacht, andere regel', 'Next night, new rule')}
              onPress={() => {
                if (nacht + 1 >= NACHTEN) {
                  klaar(score);
                  return;
                }
                setNacht(nacht + 1);
                setI(0);
                setReeks(0);
                setJuist(0);
              }}
            />
          </>
        )
      }
    >
      <View style={s.scene}>
        <Rij titel={t('Mochten binnen', 'Got in')} gasten={binnen} binnen groot={groot} />
        <Rij titel={t('Moesten buiten blijven', 'Had to stay out')} gasten={buiten} groot={groot} />
        <Measure>
          {(w, h) => {
            const px = Math.max(1, Math.min(3, Math.floor((h / 138) * 2) / 2));
            // De mensen staan vooraan, dus iets groter dan de gevel.
            const mens = Math.max(1.5, Math.min(3, px + 0.5));
            const deur = 66 * mens;
            return (
              <View style={{ width: w, height: h }}>
                <Pix id="club" maak={club} px={px} style={[s.club, { left: Math.min(-10 * px, (w - 126 * px) / 2 - 20) }]} />
                <Pix id="portier" maak={portier} px={mens} style={{ position: 'absolute', left: w * 0.62 - 35 * mens, bottom: 2 }} />
                {gast ? (
                  <Gastje key={`${nacht}-${i}`} weg={toont} h={deur * 0.8} x={w * 0.8}>
                    <Pix id={gastSleutel(gast)} maak={() => gastBeeld(gast)} px={mens} />
                  </Gastje>
                ) : null}
                {toont ? (
                  <Kom y={0} schaal={1.8} style={[s.teken, { left: w * 0.8 - 32, bottom: deur * 0.3 }]}>
                    <Teken goed={toont.goed} maat={64} />
                  </Kom>
                ) : null}
              </View>
            );
          }}
        </Measure>
        {!gast && juist >= 6 ? <Confetti key={nacht} zaad={nacht + 9} /> : null}
      </View>
    </Stage>
  );
}

/** Een gast komt aangewandeld, en gaat daarna binnen of druipt af. */
function Gastje({ children, weg, h, x }: { children: ReactNode; weg: { binnen: boolean } | null; h: number; x: number }) {
  const [op] = useState(() => new Animated.Value(isRustig() ? 0 : 1));
  const [uit] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(op, { toValue: 0, friction: 8, tension: 50, useNativeDriver: true }).start();
  }, [op]);
  const heen = weg ? (weg.binnen ? -1 : 1) : 0;
  useEffect(() => {
    if (heen) Animated.timing(uit, { toValue: heen, delay: 380, duration: 480, useNativeDriver: true }).start();
  }, [heen, uit]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x - h * 0.28,
        bottom: 4,
        opacity: uit.interpolate({ inputRange: [-1, -0.6, 0, 1], outputRange: [0, 1, 1, 0] }),
        transform: [
          { translateX: Animated.add(op.interpolate({ inputRange: [0, 1], outputRange: [0, 150] }), uit.interpolate({ inputRange: [-1, 0, 1], outputRange: [-h * 0.7, 0, 160] })) },
          { scale: uit.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.82, 1, 1] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

/** Een rij polaroids: wie er binnen mocht, of niet. De nieuwste staat altijd in beeld. */
function Rij({ titel, gasten, binnen = false, groot }: { titel: string; gasten: Gast[]; binnen?: boolean; groot: boolean }) {
  const lijst = useRef<ScrollViewInstance>(null);
  return (
    <View style={[s.rij, { borderColor: binnen ? '#35C27E' : '#FF6B5E' }]}>
      <View style={[s.rijKop, { backgroundColor: binnen ? '#35C27E' : '#FF6B5E' }]}>
        <Text style={s.rijTitel}>{titel}</Text>
      </View>
      <ScrollView ref={lijst} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rijGasten} onContentSizeChange={() => lijst.current?.scrollToEnd({ animated: true })}>
        {gasten.map((g, i) => (
          <Kom key={i} y={26} schaal={0.7} draai={`${[-2, 1.4, -0.8, 2, -1.4][i % 5]}deg`} style={s.foto}>
            <View style={[s.beeld, groot && s.beeldGroot, { backgroundColor: binnen ? '#CFF3E0' : '#FFDAD5' }]}>
              <Pix id={gastSleutel(g)} maak={() => gastBeeld(g)} px={groot ? 1.5 : 1} />
            </View>
          </Kom>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  scene: { flex: 1, paddingTop: 12, gap: 10 },
  rij: { marginHorizontal: 12, borderRadius: 14, borderWidth: 2.5, backgroundColor: 'rgba(20, 11, 48, 0.72)', paddingTop: 11 },
  rijKop: { position: 'absolute', top: -9, left: 12, zIndex: 2, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2 },
  rijTitel: { fontFamily: FONTS.bold, fontSize: 13, color: '#150B2E' },
  rijGasten: { flexDirection: 'row', gap: 5, paddingHorizontal: 8, paddingBottom: 7, paddingTop: 5, minHeight: 96 },
  foto: { borderRadius: 4, backgroundColor: '#FFFFFF', padding: 3, paddingBottom: 5, boxShadow: '0px 3px 6px rgba(0, 0, 0, 0.35)' },
  beeld: { width: 44, height: 76, borderRadius: 2, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
  beeldGroot: { width: 66, height: 90 },
  club: { position: 'absolute', bottom: -6 },
  teken: { position: 'absolute' },
  vraag: { fontFamily: FONTS.bold, fontSize: 18, color: '#FFFFFF', textAlign: 'center' },
  knoppen: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
});
