import { Check, X } from 'lucide-react-native';
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { vlagBeeld } from '../../../spel/blok/kaartbeeld';
import { makeRng } from '../../../spel/random';
import { FONTS } from '../../../theme/tokens';
import { Pix } from './Pix';

/**
 * Wat de spelletjes hun afwerking geeft: licht, diepte, scherpe vlaggen en beweging. Alle
 * animaties gebruiken enkel transform en opacity, en staan stil bij "minder beweging".
 */

// ── Beweging ──────────────────────────────────────────────────────────────────

let rustig = false;
void AccessibilityInfo.isReduceMotionEnabled?.().then((v) => {
  rustig = v;
});
export const isRustig = () => rustig;

/** Komt binnen: een beetje van onder (of `van`) en met een veertje. Geef een andere `key` om het opnieuw te doen. */
export function Kom({ children, na = 0, y = 18, x = 0, schaal = 0.96, draai, style }: { children: ReactNode; na?: number; y?: number; x?: number; schaal?: number; draai?: string; style?: StyleProp<ViewStyle> }) {
  const [t] = useState(() => new Animated.Value(rustig ? 1 : 0));
  useEffect(() => {
    if (rustig) return;
    Animated.spring(t, { toValue: 1, delay: na, friction: 7, tension: 70, useNativeDriver: true }).start();
  }, [t, na]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) },
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [x, 0] }) },
            { scale: t.interpolate({ inputRange: [0, 1], outputRange: [schaal, 1] }) },
            { rotate: draai ?? '0deg' },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Blijft zachtjes op en neer gaan (of wiegen met `graden`). */
export function Zweef({ children, hoog = 5, graden = 0, ms = 2200, style }: { children: ReactNode; hoog?: number; graden?: number; ms?: number; style?: StyleProp<ViewStyle> }) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (rustig) return;
    const lus = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(t, { toValue: 0, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    lus.start();
    return () => lus.stop();
  }, [t, ms]);
  return (
    <Animated.View
      style={[
        style,
        {
          transform: [
            { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [hoog / 2, -hoog / 2] }) },
            { rotate: t.interpolate({ inputRange: [0, 1], outputRange: [`${-graden}deg`, `${graden}deg`] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Een waarde die met een veertje naar `naar` gaat; `driver` native, dus enkel voor transform en opacity. */
export function useVeer(naar: number, { friction = 7, tension = 60 }: { friction?: number; tension?: number } = {}) {
  const [v] = useState(() => new Animated.Value(naar));
  useEffect(() => {
    if (rustig) v.setValue(naar);
    else Animated.spring(v, { toValue: naar, friction, tension, useNativeDriver: true }).start();
  }, [naar, v, friction, tension]);
  return v;
}

/** Telt op naar de nieuwe score in plaats van te springen. */
export function useTelOp(naar: number, ms = 600): number {
  const [n, setN] = useState(naar);
  const nu = useRef(naar);
  useEffect(() => {
    const van = nu.current;
    if (van === naar) return;
    const begin = Date.now();
    const timer = setInterval(() => {
      const f = rustig ? 1 : Math.min(1, (Date.now() - begin) / ms);
      nu.current = Math.round(van + (naar - van) * (1 - (1 - f) ** 3));
      setN(nu.current);
      if (f >= 1) clearInterval(timer);
    }, 32);
    return () => clearInterval(timer);
  }, [naar, ms]);
  return n;
}

const SNIPPERS = ['#FFD23F', '#FF5A4F', '#35C27E', '#3E8BFF', '#FFFFFF', '#B06CFF'];

/** Confetti, één keer, uit het midden bovenaan. Voor een echt goed antwoord, niet voor elk antwoord. */
export function Confetti({ zaad = 1, aantal = 26, kleuren = SNIPPERS }: { zaad?: number; aantal?: number; kleuren?: string[] }) {
  const [t] = useState(() => new Animated.Value(0));
  const stukken = useMemo(() => {
    const rng = makeRng(zaad);
    return Array.from({ length: aantal }, (_, i) => ({ x: (rng.next() - 0.5) * 340, op: 60 + rng.next() * 150, neer: 260 + rng.next() * 260, d: 360 + rng.next() * 900, w: 6 + Math.floor(rng.next() * 3) * 2, h: 8 + rng.next() * 8, k: kleuren[i % kleuren.length], rond: i % 5 === 0 }));
  }, [zaad, aantal, kleuren]);
  useEffect(() => {
    if (rustig) return;
    Animated.timing(t, { toValue: 1, duration: 1500, easing: Easing.linear, useNativeDriver: true }).start();
  }, [t]);
  if (rustig) return null;
  return (
    <View pointerEvents="none" style={s.confetti}>
      {stukken.map((c, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: c.w,
            height: c.w,
            borderRadius: 0,
            backgroundColor: c.k,
            opacity: t.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: t.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, c.x * 0.75, c.x] }) },
              { translateY: t.interpolate({ inputRange: [0, 0.18, 0.35, 0.6, 1], outputRange: [0, -c.op * 0.8, -c.op, -c.op * 0.3, c.neer] }) },
              { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${c.d}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** Een inktstempel die neerknalt. */
export function Stempel({ tekst, kleur, graden = -9, maat = 30, na = 0, style }: { tekst: string; kleur: string; graden?: number; maat?: number; na?: number; style?: StyleProp<ViewStyle> }) {
  const [t] = useState(() => new Animated.Value(rustig ? 1 : 0));
  useEffect(() => {
    if (!rustig) Animated.timing(t, { toValue: 1, delay: na, duration: 190, easing: Easing.in(Easing.quad), useNativeDriver: true }).start();
  }, [t, na]);
  return (
    <Animated.View
      pointerEvents="none"
      style={[s.stempel, { borderColor: kleur, opacity: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.9, 0.9] }), transform: [{ rotate: `${graden}deg` }, { scale: t.interpolate({ inputRange: [0, 1], outputRange: [2.4, 1] }) }] }, style]}
    >
      <View style={[s.stempelIn, { borderColor: kleur }]}>
        <Text style={{ fontFamily: FONTS.bold, fontSize: maat, lineHeight: maat * 1.15, color: kleur, letterSpacing: 0.5 }} numberOfLines={1}>
          {tekst}
        </Text>
      </View>
    </Animated.View>
  );
}

// ── Vlaggen ───────────────────────────────────────────────────────────────────

/** Een vlag in pixels, zoals alles uit de stad. */
export const Vlag = memo(function Vlag({ c, w, style }: { c: string; w: number; hoek?: number; glans?: boolean; style?: StyleProp<ViewStyle> }) {
  const h = (w * 3) / 4;
  const kol = Math.round(w / (w < 40 ? 1.5 : 2));
  const px = w / kol;
  return (
    <View style={[{ width: w + 4, height: h + 4, padding: 2, backgroundColor: '#1D2742' }, style]} accessible={false}>
      <Pix id={`vlag${c}:${kol}`} maak={() => vlagBeeld(c, kol)} px={px} style={{ width: w, height: h }} />
    </View>
  );
});

// ── Teken: juist of fout ──────────────────────────────────────────────────────

export function Teken({ goed, maat = 34 }: { goed: boolean; maat?: number }) {
  const I = goed ? Check : X;
  return (
    <View style={{ width: maat, height: maat, borderRadius: maat / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: goed ? '#1FA765' : '#E2443A', boxShadow: `0px ${maat * 0.08}px 0px ${goed ? '#0F7142' : '#9C241C'}` }}>
      <I size={maat * 0.62} color="#FFFFFF" strokeWidth={3.6} />
    </View>
  );
}

const s = StyleSheet.create({
  confetti: { position: 'absolute', left: '50%', top: '32%', width: 0, height: 0, zIndex: 20 },
  stempel: { borderWidth: 4, borderRadius: 12, padding: 3, alignSelf: 'center' },
  stempelIn: { borderWidth: 1.5, borderRadius: 7, paddingHorizontal: 12, paddingVertical: 3 },
});
