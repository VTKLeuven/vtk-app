import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import * as B from '../../../spel/blok/nieuwB';
import { t } from '../../../i18n';
import { FONTS } from '../../../theme/tokens';
import { Pix, PixDoek, PixPas } from './Pix';
import { isRustig, Kom, Zweef } from './sfeer';

/** Het decor van de vier typspellen, in blokjes: Natte vinger, Diepboren, Stad land pint en De top 10. */

// ── Natte vinger ──────────────────────────────────────────────────────────────

/** Een winderige dag op het veld, met een weerhaan op het dak. */
export const Wei = () => <PixDoek id="wei" maak={B.wei} />;

/** De natte vinger zelf, met de wind erlangs. */
export function Hand({ h }: { h: number }) {
  const px = Math.max(1.5, Math.min(3.5, Math.floor((h / 82) * 2) / 2));
  const b = 41 * px;
  return (
    <View style={{ width: b * 2.1, height: h, alignItems: 'center', justifyContent: 'flex-end' }}>
      <Zweef hoog={3} graden={0} ms={1300}>
        <Pix id="vinger" maak={B.vinger} px={px} />
      </Zweef>
      {[[0, 0.14, 20, 900], [0.1, 0.36, 15, 1150], [0.02, 0.6, 22, 1000], [0.62, 0.2, 20, 1080], [0.72, 0.42, 14, 940]].map(([x, y, l, ms]) => (
        <Wind key={`${x}${y}`} x={x * b * 2.1} y={y * h} l={l} ms={ms} />
      ))}
      {[[0.34, 0.05, 700], [0.52, 0.02, 950]].map(([x, y, ms]) => (
        <Zweef key={x} hoog={5} ms={ms} style={{ position: 'absolute', left: x * b * 2.1, top: y * h }}>
          <Pix id="druppel" maak={B.druppel} px={px} />
        </Zweef>
      ))}
    </View>
  );
}

function Wind({ x, y, l, ms }: { x: number; y: number; l: number; ms: number }) {
  const [t] = useState(() => new Animated.Value(isRustig() ? 0.5 : 0));
  useEffect(() => {
    if (isRustig()) return;
    const lus = Animated.loop(Animated.timing(t, { toValue: 1, duration: ms * 1.6, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    lus.start();
    return () => lus.stop();
  }, [t, ms]);
  return (
    <Animated.View style={{ position: 'absolute', left: x, top: y, opacity: t.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [0, 0.95, 0.95, 0] }), transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-14, 26] }) }] }}>
      <Pix id={`wind${l}`} maak={() => B.wind(l)} px={3} />
    </Animated.View>
  );
}

const PX = 3;
const STREEP = [
  { f: 0.1, t: '' },
  { f: 0.2, t: '5x' },
  { f: 0.5, t: '2x' },
  { f: 1, t: t('juist', 'right') },
  { f: 2, t: '2x' },
  { f: 5, t: '5x' },
  { f: 10, t: '' },
];

/** Een houten meetlat met het juiste getal in het midden, en jouw gok ernaast. */
export function Meetlat({ w, h, gok, echt, jij, juist }: { w: number; h: number; gok: number; echt: number; jij: string; juist: string }) {
  const kol = Math.floor(Math.min(w - 28, 460) / PX / 2) * 2;
  const b = kol * PX;
  const x0 = (w - b) / 2;
  const x = (f: number) => x0 + b / 2 + Math.max(-1.12, Math.min(1.12, Math.log10(f))) * (b / 2 - 26) / 1.12;
  const y = Math.max(74, h / 2 - 26);
  const gx = x(gok / echt);
  const buiten = Math.abs(Math.log10(gok / echt)) > 1.12;
  const vlag = (naam: string, tekst: string, px: number, kleur: string, ink: string, boven: boolean) => (
    <Kom key={naam} na={boven ? 0 : 260} y={boven ? -50 : 50} style={{ position: 'absolute', left: Math.max(4, Math.min(w - 164, px - 80)), top: boven ? y - 62 : y + 70, width: 160, alignItems: 'center' }}>
      <View style={[s.kaartje, { backgroundColor: kleur }]}>
        <Text style={[s.kaartjeKlein, { color: ink }]}>{naam}</Text>
        <Text style={[s.kaartjeGroot, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit>
          {tekst}
        </Text>
      </View>
    </Kom>
  );
  return (
    <View style={{ width: w, height: h }}>
      <Pix id={`lat${kol}`} maak={() => B.meetlat(kol, Math.round(26 / PX), STREEP.map(({ f }) => Math.round((x(f) - x0) / PX)), Math.round(kol / 2))} px={PX} style={{ position: 'absolute', left: x0, top: y }} />
      <Pix id="pijlneer" maak={() => B.pijl('#157F4B', 'neer')} px={PX} style={{ position: 'absolute', left: x(1) - 3.5 * PX, top: y - 5 * PX }} />
      {buiten ? (
        <Pix id={`pijl${gok > echt}`} maak={() => B.pijl('#1D2742', gok > echt ? 'rechts' : 'links')} px={PX} style={{ position: 'absolute', left: gx + (gok > echt ? -2 : -10), top: y + 58 }} />
      ) : (
        <Pix id="pijlop" maak={() => B.pijl('#1D2742', 'op')} px={PX} style={{ position: 'absolute', left: gx - 3.5 * PX, top: y + 61 }} />
      )}
      {STREEP.map(({ f, t: tekst }) => (
        <Text key={f} style={[s.streep, { top: y + 25, left: x(f) - 40 }, f === 1 && { fontFamily: FONTS.bold }]}>
          {tekst}
        </Text>
      ))}
      <Text style={[s.kant, { left: x0 + 4, top: y - 24 }]}>{t('te laag', 'too low')}</Text>
      <Text style={[s.kant, { right: x0 + 4, top: y - 24 }]}>{t('te hoog', 'too high')}</Text>
      {vlag(t('Juist', 'Answer'), juist, x(1), '#157F4B', '#FFFFFF', true)}
      {vlag(t('Jouw gok', 'Your guess'), jij, gx, '#1D2742', '#FFFFFF', false)}
    </View>
  );
}

// ── Diepboren ─────────────────────────────────────────────────────────────────

export type Laag = { naam: string; punten: number; kleur: string; ink: string };

export const BoorLucht = () => <PixDoek id="boorlucht" maak={B.boorLucht} />;

/** De boortoren op het gras, en de put eronder. De punt van de boor staat midden in je laag. */
export function Bodem({ w, h, diep, gaf, lagen }: { w: number; h: number; diep: number; gaf: { naam: string; laag: number }[]; lagen: Laag[] }) {
  const lucht = Math.floor(Math.min(84, h * 0.2) / 3) * 3;
  const laag = (h - lucht) / 5;
  const [kol, rij] = [Math.ceil(w / 3), Math.ceil(h / 3)];
  const doel = diep < 0 ? 6 : (diep + 0.66) * laag;
  const [zak] = useState(() => new Animated.Value(0));
  const [draai] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(zak, { toValue: doel, duration: isRustig() ? 0 : 800, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start();
    if (!isRustig()) Animated.sequence(Array.from({ length: 14 }, (_, i) => Animated.timing(draai, { toValue: i % 2 ? 1.4 : -1.4, duration: 55, useNativeDriver: true })).concat(Animated.timing(draai, { toValue: 0, duration: 40, useNativeDriver: true }))).start();
  }, [doel, zak, draai]);
  const bx = 54;
  return (
    <View style={{ width: w, height: h, overflow: 'hidden' }}>
      <Pix id={`grond${kol}x${rij}:${lucht}`} maak={() => B.grond(kol, rij, lucht / 3, laag / 3)} px={3} style={s.grond} />
      {lagen.map((l, i) => (
        <View key={l.naam} style={[s.laag, { top: lucht + i * laag, height: laag }]}>
          <View style={s.laagKop}>
            <View style={[s.pil, diep === i && s.pilAan]}>
              <Text style={[s.pilTekst, diep === i && { color: '#1D2742' }]}>{`${l.naam} ${l.punten}`}</Text>
            </View>
          </View>
          {laag > 44 && gaf.some((g) => g.laag === i) ? (
            <Text style={s.laagGaf} numberOfLines={1}>
              {gaf.filter((g) => g.laag === i).map((g) => g.naam).join(', ')}
            </Text>
          ) : null}
        </View>
      ))}
      <Animated.View style={[s.put, { left: bx - 15, top: lucht - 3, height: zak }]}>
        <View style={s.putRand} />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', left: bx - 6, top: lucht - 45, width: 12, height: Animated.add(zak, 0), backgroundColor: '#8D97A8', borderLeftWidth: 3, borderRightWidth: 3, borderLeftColor: '#D9DFE8', borderRightColor: '#5E6980' }} />
      <Animated.View style={{ position: 'absolute', left: bx - 20, top: lucht - 46, transform: [{ translateY: zak }] }}>
        <Animated.View style={{ transform: [{ translateX: draai }] }}>
          <Pix id="boorkop" maak={B.boorkop} px={2} />
        </Animated.View>
      </Animated.View>
      <Pix id="boortoren" maak={B.boortoren} px={2} style={{ position: 'absolute', left: bx - 36, top: lucht - 66 }} />
      <Pix id="motor" maak={B.motor} px={2} style={{ position: 'absolute', left: bx + 38, top: lucht - 42 }} />
    </View>
  );
}

/** Met het toetsenbord open is er geen plaats voor de grond: dan vijf blokjes naast elkaar. */
export function BoorBalk({ diep, lagen }: { diep: number; lagen: Laag[] }) {
  return (
    <View style={s.balk}>
      {lagen.map((l, i) => (
        <View key={l.naam} style={[s.blokje, { backgroundColor: l.kleur }, i === diep && s.blokjeNu]}>
          <Text style={[s.blokjeNaam, { color: l.ink }]} numberOfLines={1} adjustsFontSizeToFit>
            {l.naam}
          </Text>
          <Text style={[s.blokjePunten, { color: l.ink }]}>{l.punten}</Text>
        </View>
      ))}
    </View>
  );
}

// ── Stad, land, pint ──────────────────────────────────────────────────────────

/** Een ruitjesschrift op een houten tafel. */
export function Schrift() {
  const { top } = useSafeAreaInsets();
  const y = Math.round((top + 40) / 4);
  return <PixDoek id={`schrift${y}`} maak={(w, h) => B.schrift(w, h, y)} />;
}

/** De letter, als een houten blok uit een speelgoeddoos. */
export function Letterblok({ letter, maat }: { letter: string; maat: number }) {
  return (
    <Kom key={letter} y={-60} schaal={0.7}>
      <PixPas id={`blok${letter}`} maak={() => B.letterblok(letter)} w={maat} h={maat} />
    </Kom>
  );
}

// ── De top 10 ─────────────────────────────────────────────────────────────────

/** Een tv-studio: donker, met spots en het publiek onderaan. */
export const Studio = () => <PixDoek id="studio" maak={B.studio} />;

/** Het bord met de lampjes rondom; ze knipperen om de beurt. */
export function Lampenbord({ children, snel, smal = false }: { children: ReactNode; snel: boolean; /** Zonder lampjes, als er bijna geen plaats is. */ smal?: boolean }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (isRustig()) return;
    const lus = Animated.loop(Animated.sequence([0, 1].map((v) => Animated.sequence([Animated.timing(t, { toValue: v, duration: 60, useNativeDriver: true }), Animated.delay(snel ? 160 : 620)]))));
    lus.start();
    return () => lus.stop();
  }, [t, snel]);
  const lampen = (aan: 0 | 1) => (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, aan ? { opacity: t } : null]}>
      <PixDoek id={`lampen${aan}`} maak={(w, h) => B.lampen(w, h, aan)} px={3} />
    </Animated.View>
  );
  return (
    <View style={[s.bord, smal && s.bordSmal]}>
      {smal ? null : lampen(0)}
      {smal ? null : lampen(1)}
      <View style={[s.bordIn, smal && { padding: 3 }]}>{children}</View>
    </View>
  );
}

/** Een paneel dat omklapt: andere `key`, nieuwe klap. */
export function Klap({ children, na = 0, vast = false }: { children: ReactNode; na?: number; /** Zonder beweging, voor wat er al stond. */ vast?: boolean }) {
  const [t] = useState(() => new Animated.Value(vast || isRustig() ? 1 : 0));
  useEffect(() => {
    if (!vast && !isRustig()) Animated.timing(t, { toValue: 1, delay: na, duration: 380, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }).start();
  }, [t, na, vast]);
  return <Animated.View style={[s.klap, { transform: [{ perspective: 500 }, { rotateX: t.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) }] }]}>{children}</Animated.View>;
}

const s = StyleSheet.create({
  grond: { position: 'absolute', left: 0, top: 0 },
  kaartje: { minWidth: 92, maxWidth: 160, alignItems: 'center', borderRadius: 4, paddingHorizontal: 12, paddingVertical: 5, boxShadow: '0px 3px 0px rgba(10, 40, 30, 0.35)' },
  kaartjeKlein: { fontFamily: FONTS.semibold, fontSize: 12, opacity: 0.85 },
  kaartjeGroot: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 23 },
  streep: { position: 'absolute', width: 80, textAlign: 'center', fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 16, color: '#4A2F08' },
  kant: { position: 'absolute', fontFamily: FONTS.bold, fontSize: 14, color: '#0B2C40' },
  laag: { position: 'absolute', left: 102, right: 70, justifyContent: 'center', gap: 2 },
  laagKop: { flexDirection: 'row' },
  pil: { backgroundColor: '#2B1B2E', paddingHorizontal: 9, paddingVertical: 3 },
  pilAan: { backgroundColor: '#FFD23F' },
  pilTekst: { fontFamily: FONTS.bold, fontSize: 14, lineHeight: 18, color: '#FFFFFF' },
  laagGaf: { alignSelf: 'flex-start', maxWidth: '100%', marginTop: 3, fontFamily: FONTS.bold, fontSize: 14, lineHeight: 18, color: '#1D2742', backgroundColor: '#FFF6DF', paddingHorizontal: 8, paddingVertical: 1 },
  put: { position: 'absolute', width: 30, backgroundColor: '#1E130C', borderLeftWidth: 3, borderLeftColor: '#120A05', overflow: 'hidden' },
  putRand: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 3, backgroundColor: '#4A3222' },
  balk: { flexDirection: 'row', gap: 5, paddingHorizontal: 14, alignItems: 'flex-end', flex: 1, paddingBottom: 8 },
  blokje: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderTopWidth: 3, borderTopColor: 'rgba(255,255,255,0.35)', borderBottomWidth: 4, borderBottomColor: 'rgba(0,0,0,0.3)' },
  blokjeNu: { height: 56, borderWidth: 3, borderTopWidth: 3, borderBottomWidth: 4, borderColor: '#FFD23F', borderTopColor: '#FFE88F', borderBottomColor: '#C9981A' },
  blokjeNaam: { fontFamily: FONTS.semibold, fontSize: 12 },
  blokjePunten: { fontFamily: FONTS.bold, fontSize: 16, lineHeight: 19 },
  bord: { flexGrow: 1, flexShrink: 1, padding: 17, backgroundColor: '#0C0A2C', boxShadow: '0px 4px 0px #4A3206' },
  bordSmal: { padding: 3, backgroundColor: '#D09A26' },
  bordIn: { flex: 1, backgroundColor: '#0C0A2C' },
  klap: { flex: 1 },
});
