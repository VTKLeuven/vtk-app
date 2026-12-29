import * as Haptics from 'expo-haptics';
import { CornerDownLeft } from 'lucide-react-native';
import { t } from '../../../i18n';
import { useScreenSize } from '../../../layout';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { midden, pad, ringen, vasteland, type Projectie } from '../../../spel/landen/kaart';
import type { Zoeker } from '../../../spel/landen/antwoord';
import { FONTS, PLAY, type GameWorld } from '../../../theme/tokens';
import { Key, type KeyTone } from '../wereld/Key';
import { Kom, Teken, Vlag } from './sfeer';

export { Vlag };

// ── Tijd ──────────────────────────────────────────────────────────────────────

/** Telt af zolang `loopt`; een nieuwe `ronde` begint opnieuw. `opNul` komt precies één keer. */
export function useAftellen(ms: number, ronde: number, loopt: boolean, opNul: () => void) {
  const [over, setOver] = useState(ms);
  const nul = useRef(opNul);
  const rest = useRef(ms);
  const vorige = useRef(ronde);
  useEffect(() => {
    nul.current = opNul;
  });
  useEffect(() => {
    if (vorige.current !== ronde) {
      vorige.current = ronde;
      rest.current = ms;
      setOver(ms);
    }
    if (!loopt) return;
    const einde = Date.now() + rest.current;
    const timer = setInterval(() => {
      rest.current = Math.max(0, einde - Date.now());
      setOver(rest.current);
      if (rest.current <= 0) {
        clearInterval(timer);
        nul.current();
      }
    }, 100);
    return () => clearInterval(timer);
  }, [ms, ronde, loopt]);
  return { over, deel: over / ms, seconden: Math.ceil(over / 1000), overNu: () => rest.current };
}

/** `onDone` hoort precies één keer te komen, ook als iemand twee keer tikt. */
export function useKlaar(onDone: (score: number) => void) {
  const gedaan = useRef(false);
  return (score: number) => {
    if (gedaan.current) return;
    gedaan.current = true;
    onDone(Math.round(score));
  };
}

export const tril = {
  juist: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  fout: () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  tik: () => void Haptics.selectionAsync(),
};

// ── Knoppen en tekst ──────────────────────────────────────────────────────────

export const GEEL: KeyTone = { key: PLAY.accent, keyInk: PLAY.onAccent, keyEdge: '#C9981A' };
/** Een knop die nog niet kan: rustig en leesbaar, nooit een flets geel. */
export const UIT: KeyTone = { key: '#D5DAE5', keyInk: '#66708A', keyEdge: '#B4BBCB' };
export const WIT: KeyTone = { key: '#FFFFFF', keyInk: '#1D2742', keyEdge: '#C3CBDB' };

export function Knop({
  tekst,
  onPress,
  tone = GEEL,
  hoogte = 58,
  maat = 19,
  disabled,
  state,
  style,
  links,
}: {
  tekst: string;
  onPress: () => void;
  tone?: KeyTone;
  hoogte?: number;
  maat?: number;
  disabled?: boolean;
  state?: 'good' | 'bad';
  style?: StyleProp<ViewStyle>;
  links?: ReactNode;
}) {
  const uit = !!disabled && !state;
  return (
    <Key label={tekst} tone={uit ? UIT : tone} height={hoogte} onPress={onPress} disabled={disabled} state={state} style={style}>
      {uit ? null : <View style={s.glans} />}
      <View style={s.knop}>
        {links}
        <Text style={[s.knopTekst, { fontSize: maat, color: state ? '#FFFFFF' : uit ? UIT.keyInk : tone.keyInk }]} numberOfLines={2} adjustsFontSizeToFit>
          {tekst}
        </Text>
      </View>
    </Key>
  );
}

/** De grote vraag bovenaan. */
export function Vraag({ children, kleur, klein, style }: { children: ReactNode; kleur: string; klein?: boolean; style?: StyleProp<TextStyle> }) {
  return (
    <Text accessibilityRole="header" style={[s.vraag, klein && s.vraagKlein, { color: kleur }, style]}>
      {children}
    </Text>
  );
}

/** De kaart na een beurt: wat het was, en waarom. Ze schuift binnen, met een vinkje of een kruisje. */
export function Uitslag({ goed, titel, children, punten }: { goed: boolean | null; titel: string; children?: ReactNode; punten?: string }) {
  return (
    <Kom key={titel} y={40} schaal={0.98}>
      <View style={s.uitslag} accessibilityLiveRegion="polite">
        <View style={s.uitslagKop}>
          {goed === null ? null : <Teken goed={goed} />}
          <Text style={s.uitslagTitel}>{titel}</Text>
          {punten ? (
            <View style={[s.punten, { backgroundColor: goed ? '#DDF5E8' : goed === false ? '#FCE3E0' : '#E9EDF4' }]}>
              <Text style={[s.uitslagPunten, { color: goed ? '#0F6B3F' : goed === false ? '#A3231B' : '#4A5570' }]}>{punten}</Text>
            </View>
          ) : null}
        </View>
        {typeof children === 'string' ? <Text style={s.uitslagTekst}>{children}</Text> : children}
      </View>
    </Kom>
  );
}

// ── Typen ─────────────────────────────────────────────────────────────────────

/** Hoe hoog het toetsenbord staat. In de browser schuift het venster zelf, dus daar nul. */
export function useToetsenbord(): number {
  const [h, setH] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const op = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (e) => setH(e.endCoordinates.height));
    const neer = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setH(0));
    return () => {
      op.remove();
      neer.remove();
    };
  }, []);
  return h;
}

/** Is er weinig hoogte over, meestal omdat het toetsenbord open staat? Dan tonen we het decor kleiner. */
export function useKrap(grens = 540): boolean {
  const kb = useToetsenbord();
  const { height } = useScreenSize();
  return height - kb < grens;
}

export type Melding = { tekst: string; soort: 'goed' | 'fout' | 'info' } | null;

export type VeldStijl = { bg: string; ink: string; vaag: string; rand: string; schaduw: string; knop: string; knopInk: string; hoek?: number };
export const PAPIER: VeldStijl = { bg: '#FFFFFF', ink: '#1D2742', vaag: '#747E96', rand: 'rgba(14,26,54,0.10)', schaduw: 'rgba(8,14,32,0.24)', knop: PLAY.accent, knopInk: PLAY.onAccent };

/**
 * Het typveld van elk typspel. Het staat altijd bovenaan, zodat het toetsenbord nooit over je
 * antwoord schuift, en het blijft open tussen twee antwoorden. Met `zoeker` krijg je vanaf drie
 * letters hoogstens drie namen om op te tikken. Bij twijfel vraagt het "Bedoel je ...?".
 */
export function Typveld({
  plaats,
  onAntwoord,
  melding,
  bedoel,
  onBedoel,
  zoeker,
  verberg,
  kleur,
  uit = false,
  numeriek = false,
  meldingKleur,
  meldingVlak,
  leeg,
  stijl = PAPIER,
}: {
  plaats: string;
  onAntwoord: (tekst: string) => void;
  melding?: Melding;
  /** De naam waarnaar we vragen bij een bijna juist antwoord. */
  bedoel?: string | null;
  onBedoel?: () => void;
  zoeker?: Zoeker;
  /** Welke namen niet meer in de aanvulling komen (al gebruikt). */
  verberg?: string[];
  kleur?: string;
  uit?: boolean;
  numeriek?: boolean;
  meldingKleur?: string;
  /** Een wit vlakje achter de melding, voor waar er een tekening achter zit. */
  meldingVlak?: boolean;
  /** Wat er onder het veld staat zolang er niks te melden is. */
  leeg?: ReactNode;
  /** Het materiaal van het veld, zodat het bij de wereld van het spel past. */
  stijl?: VeldStijl;
}) {
  const [tekst, setTekst] = useState('');
  const veld = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [schud] = useState(() => new Animated.Value(0));
  const mis = melding?.soort === 'fout' ? melding : null;
  useEffect(() => {
    if (!mis) return;
    Animated.sequence([-9, 8, -6, 4, 0].map((x) => Animated.timing(schud, { toValue: x, duration: 55, useNativeDriver: true }))).start();
  }, [mis, schud]);
  const stuur = (getypt: string) => {
    if (!getypt.trim() || uit) return;
    onAntwoord(getypt);
    setTekst('');
    veld.current?.focus();
  };
  const hulp = zoeker && !uit ? zoeker.aanvullen(tekst, 5).filter((k) => !verberg?.includes(k.id)).slice(0, 3) : [];
  return (
    <View style={s.typ}>
      <Animated.View style={[s.veld, { backgroundColor: kleur ?? stijl.bg, borderColor: stijl.rand, borderRadius: stijl.hoek ?? 18, boxShadow: `0px 5px 0px ${stijl.schaduw}`, transform: [{ translateX: schud }] }, uit && { opacity: 0.55 }]}>
        <TextInput
          ref={veld}
          value={tekst}
          onChangeText={setTekst}
          onSubmitEditing={() => stuur(tekst)}
          submitBehavior="submit"
          autoFocus
          autoCorrect={false}
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          editable={!uit}
          keyboardType={numeriek ? 'decimal-pad' : 'default'}
          inputMode={numeriek ? 'decimal' : 'text'}
          returnKeyType="done"
          enterKeyHint="send"
          placeholder={plaats}
          placeholderTextColor={stijl.vaag}
          accessibilityLabel={plaats}
          style={[s.invoer, { color: stijl.ink }]}
          maxLength={48}
        />
        <Pressable accessibilityRole="button" accessibilityLabel={t('Antwoorden', 'Answer')} onPress={() => stuur(tekst)} style={({ pressed }) => [s.enter, { backgroundColor: tekst.trim() ? stijl.knop : 'transparent', borderColor: tekst.trim() ? stijl.knop : stijl.rand, borderRadius: Math.max(4, (stijl.hoek ?? 18) - 5) }, pressed && { opacity: 0.8 }]}>
          <CornerDownLeft size={22} color={tekst.trim() ? stijl.knopInk : stijl.vaag} strokeWidth={3} />
        </Pressable>
      </Animated.View>
      <View style={s.onder}>
        {hulp.length > 0 ? (
          hulp.map((k) => (
            <Pressable key={k.id} accessibilityRole="button" onPress={() => stuur(k.naam)} style={({ pressed }) => [s.chip, pressed && { opacity: 0.8 }]}>
              <Text style={s.chipTekst} numberOfLines={1}>
                {k.naam}
              </Text>
            </Pressable>
          ))
        ) : bedoel ? (
          <Pressable accessibilityRole="button" onPress={onBedoel} style={({ pressed }) => [s.chip, s.bedoel, pressed && { opacity: 0.8 }]}>
            <Text style={s.chipTekst} numberOfLines={1}>{t(`Bedoel je ${bedoel}?`, `Do you mean ${bedoel}?`)}</Text>
          </Pressable>
        ) : melding ? (
          <Text style={[s.melding, { color: meldingKleur ?? '#FFFFFF' }, meldingVlak && s.meldingVlak]} numberOfLines={2} accessibilityLiveRegion="polite">
            {melding.tekst}
          </Text>
        ) : (leeg ?? null)}
      </View>
    </View>
  );
}

/** Rondjes in de speelbalk: hoe ver je zit, en hoe elke beurt ging. */
export function Bolletjes({ van, uitslagen }: { van: number; uitslagen: (number | null)[] }) {
  return (
    <View style={s.bolletjes} accessible accessibilityLabel={t(`Ronde ${Math.min(van, uitslagen.length + 1)} van ${van}`, `Round ${Math.min(van, uitslagen.length + 1)} of ${van}`)}>
      {Array.from({ length: van }, (_, i) => {
        const u = uitslagen[i];
        const c = u === undefined ? (i === uitslagen.length ? PLAY.accent : PLAY.hudTrack) : u === null || u < 0.2 ? PLAY.bad : u >= 0.75 ? PLAY.good : '#F2A33A';
        return <View key={i} style={[s.bol, { backgroundColor: c }]} />;
      })}
    </View>
  );
}

/** Het land zonder gebieden ver overzee: Frans-Guyana hoort niet op de tekening van Frankrijk, Alaska wel bij de VS. */
export function thuis(c: string) {
  const [groot, ...rest] = ringen(c);
  if (!groot) return [];
  const dicht = (r: typeof groot) => r.some(([x, y]) => groot.some(([a, b]) => Math.hypot((((x - a + 540) % 360) - 180) * Math.cos((y * Math.PI) / 180), y - b) < 8.1));
  return [groot, ...rest.filter(dicht)];
}

/** Oppervlaktegetrouw: naar de polen toe worden de meridianen smaller. */
export function silhouetPad(c: string, w: number, h: number, enkelVasteland = false) {
  const rs = enkelVasteland ? [vasteland(c)] : thuis(c);
  const [, lon0] = midden(c);
  const plat: Projectie = (lon, lat) => {
    let d = lon - lon0;
    if (d < -180) d += 360;
    if (d > 180) d -= 360;
    return [d * Math.cos((lat * Math.PI) / 180) * 111.32, -lat * 110.57];
  };
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const r of rs) for (const [lon, lat] of r) {
    const [x, y] = plat(lon, lat);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const schaal = Math.min((w - 6) / (x1 - x0 || 1), (h - 6) / (y1 - y0 || 1));
  const p: Projectie = (lon, lat) => {
    const [x, y] = plat(lon, lat);
    return [w / 2 + (x - (x0 + x1) / 2) * schaal, h / 2 + (y - (y0 + y1) / 2) * schaal];
  };
  return { d: pad(rs, p), schaal, p };
}

/** Het blok bovenaan een typspel: vraag en typveld, met daaronder de rest van het scherm. */
export function TypBlad({ boven, children, world, doorzichtig = false }: { boven: ReactNode; children?: ReactNode; world: GameWorld; /** Laat de `backdrop` van het toneel zien. */ doorzichtig?: boolean }) {
  const kb = useToetsenbord();
  return (
    <View style={[s.blad, { paddingBottom: kb, backgroundColor: doorzichtig ? undefined : world.bg }]}>
      <View style={s.boven}>{boven}</View>
      <View style={s.rest}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  knop: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
  knopTekst: { fontFamily: FONTS.bold, textAlign: 'center', flexShrink: 1 },
  vraag: { fontFamily: FONTS.bold, fontSize: 23, lineHeight: 29, textAlign: 'center' },
  vraagKlein: { fontSize: 18, lineHeight: 24 },
  uitslag: { backgroundColor: '#FFFFFF', borderRadius: 20, paddingHorizontal: 16, paddingTop: 13, paddingBottom: 14, gap: 7, boxShadow: '0px 6px 0px rgba(8, 14, 32, 0.22), 0px 14px 30px rgba(8, 14, 32, 0.22)' },
  uitslagKop: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  punten: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  glans: { position: 'absolute', left: 0, right: 0, top: 0, height: 3, backgroundColor: 'rgba(255,255,255,0.38)' },
  uitslagTitel: { flex: 1, fontFamily: FONTS.bold, fontSize: 18, lineHeight: 23, color: '#1D2742' },
  uitslagPunten: { fontFamily: FONTS.bold, fontSize: 18, fontVariant: ['tabular-nums'] },
  uitslagTekst: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21, color: '#34405E' },
  typ: { gap: 4 },
  veld: { height: 56, borderRadius: 18, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, borderWidth: 1 },
  invoer: { flex: 1, minWidth: 0, height: 56, fontFamily: FONTS.bold, fontSize: 19, color: '#1D2742', padding: 0, outlineWidth: 0 },
  enter: { width: 46, height: 44, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  onder: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  chip: { flexShrink: 1, minHeight: 36, justifyContent: 'center', borderRadius: 18, backgroundColor: '#FFFFFF', paddingHorizontal: 14, borderWidth: 1, borderColor: 'rgba(14,26,54,0.16)' },
  bedoel: { backgroundColor: PLAY.accent, borderColor: PLAY.accent },
  chipTekst: { fontFamily: FONTS.semibold, fontSize: 15, color: '#1D2742' },
  melding: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, textAlign: 'center' },
  meldingVlak: { alignSelf: 'center', backgroundColor: 'rgba(255,255,255,0.88)', borderRadius: 10, overflow: 'hidden', paddingHorizontal: 11, paddingVertical: 3 },
  bolletjes: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  bol: { flex: 1, maxWidth: 26, height: 10, borderRadius: 5 },
  blad: { flex: 1 },
  boven: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  rest: { flex: 1, minHeight: 0 },
});
