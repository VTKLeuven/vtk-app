import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';


import * as B from '../../../spel/blok/nieuwB';
import { kant, pas, VORMEN, verdeling, type P2, type Vorm } from '../../../spel/snede';
import { makeRng } from '../../../spel/random';
import { IS_EN, t } from '../../../i18n';
import { FONTS, WORLDS } from '../../../theme/tokens';
import { Hud, HudScore } from '../wereld/Hud';
import { Measure, Stage } from '../wereld/Stage';
import type { GameProps } from './types';
import { Bolletjes, Knop, Uitslag, useKlaar, tril, Vraag } from '../blok/basis';
import { Pix, PixDoek } from '../blok/Pix';
import { Confetti, Kom, useTelOp, useVeer } from '../blok/sfeer';

const W = WORLDS.delen;
const RONDES = 6;
const PX = 3;
const rond = (n: number) => Math.round(n / PX) * PX;
type Snede = { a: P2; b: P2 };

/** Eén cijfer na de komma, in het Engels na de punt. */
const fmt = (n: number) => (IS_EN ? n.toFixed(1) : n.toFixed(1).replace('.', ','));

/** Een procent ernaast kost zes punten; een vijfde ernaast is niks meer waard. */
export function snedePunten(naast: number): number {
  return naast < 0.5 ? 100 : Math.max(0, Math.round(100 - 6 * naast));
}

/**
 * Eerlijk delen: snij een vorm met één rechte lijn in twee gelijke stukken. Trek de lijn met je
 * vinger, schuif ze nog wat bij, en snij. De laatste twee keer krijgt iemand maar een derde.
 */
export function Delen({ seed, onDone }: GameProps) {
  const rondes = useMemo(() => {
    const rng = makeRng(seed);
    const ding = rng.shuffle(VORMEN.filter((v) => v.id.length > 2)).slice(0, 4);
    const landen = rng.shuffle(VORMEN.filter((v) => v.id.length === 2)).slice(0, 2);
    const volg = [ding[0], ding[1], landen[0], ding[2], ding[3], landen[1]];
    return volg.map((v, i) => ({ v: draai(v, v.id.length === 2 ? 0 : rng.int(-35, 35)), doel: i < 4 ? 50 : 33.33 }));
  }, [seed]);
  const [ronde, setRonde] = useState(0);
  const [snede, setSnede] = useState<Snede | null>(null);
  const [uit, setUit] = useState<{ delen: [number, number]; punten: number } | null>(null);
  const [scores, setScores] = useState<number[]>([]);
  const klaar = useKlaar(onDone);
  const { v, doel } = rondes[ronde];
  const totaal = scores.reduce((a, b) => a + b, 0);
  const raakt = snede ? Math.min(...verdeling(v.pts, snede.a, snede.b)) > 0.5 : false;

  const snij = () => {
    if (!snede) return;
    const delen = verdeling(v.pts, snede.a, snede.b);
    const punten = snedePunten(Math.abs(Math.min(...delen) - doel));
    setUit({ delen, punten });
    setScores([...scores, punten]);
    if (punten >= 70) tril.juist();
    else tril.fout();
  };
  const toon = useTelOp(totaal);
  const klein = uit ? Math.min(...uit.delen) : 0;
  return (
    <Stage
      world={W}
      backdrop={<PixDoek id="keuken" maak={B.keuken} />}
      hud={
        <Hud>
          <Bolletjes van={RONDES} uitslagen={scores.map((q) => q / 100)} />
          <HudScore value={toon} unit={t('punten', 'points')} />
        </Hud>
      }
      panel={
        uit ? (
          <>
            <Uitslag goed={uit.punten >= 70} titel={doel === 50 ? t(`${fmt(100 - klein)}% en ${fmt(klein)}%`, `${fmt(100 - klein)}% and ${fmt(klein)}%`) : t(`${fmt(klein)}%, het moest 33,3% zijn`, `${fmt(klein)}%, it should have been 33.3%`)} punten={`+${uit.punten}`}>
              {uit.punten >= 97 ? t('Perfect gesneden. Niemand kan klagen.', 'Perfectly cut. Nobody can complain.') : uit.punten >= 70 ? t('Daar maakt niemand ruzie over.', 'Nobody will fight over that.') : uit.punten >= 30 ? t('Iemand kijkt een beetje sip.', 'Someone looks a bit sad.') : t('Dit wordt ruzie.', 'This will end in a fight.')}
            </Uitslag>
            <Knop
              tekst={ronde + 1 >= RONDES ? t('Bekijk je score', 'See your score') : t('Volgende', 'Next')}
              onPress={() => {
                if (ronde + 1 >= RONDES) {
                  klaar(totaal);
                  return;
                }
                setRonde(ronde + 1);
                setSnede(null);
                setUit(null);
              }}
            />
          </>
        ) : (
          <>
            <Text style={s.hint}>{!snede ? t('Trek met je vinger een lijn over de vorm', 'Draw a line across it with your finger') : raakt ? t('Versleep een bolletje om bij te sturen', 'Drag a dot to adjust') : t('Je mes raakt niks. Probeer nog eens.', 'Your knife hits nothing. Try again.')}</Text>
            <Knop tekst={t('Snij', 'Cut')} onPress={snij} disabled={!raakt} />
          </>
        )
      }
    >
      <View style={s.scene}>
        <Vraag kleur={W.ink}>{t(`Verdeel ${v.naam}`, `Divide ${v.naam}`)}</Vraag>
        <Text style={s.sub}>{doel === 50 ? t('in twee gelijke stukken', 'into two equal pieces') : t('zodat één stuk precies een derde is', 'so that one piece is exactly a third')}</Text>
        <Measure>{(w, h) => <Plank key={ronde} w={w} h={h} v={v} snede={snede} setSnede={setSnede} delen={uit?.delen ?? null} doel={doel} />}</Measure>
        {uit && uit.punten >= 90 ? <Confetti key={ronde} zaad={ronde + 1} /> : null}
      </View>
    </Stage>
  );
}

function draai(v: Vorm, graden: number): Vorm {
  const r = (graden * Math.PI) / 180;
  const q = v.pts.map(([x, y]) => [(x - 50) * Math.cos(r) - (y - 50) * Math.sin(r), (x - 50) * Math.sin(r) + (y - 50) * Math.cos(r)] as P2);
  return { ...v, pts: pas(q) };
}

function Plank({ w, h, v, snede, setSnede, delen, doel }: { w: number; h: number; v: Vorm; snede: Snede | null; setSnede: (s: Snede) => void; delen: [number, number] | null; doel: number }) {
  const open = delen !== null;
  const N = Math.floor(Math.min(w - 72, h - 84, 440) / PX);
  const maat = N * PX;
  const k = maat / 100;
  const [ox, oy] = [Math.round((w - maat) / 2), Math.round((h - maat) / 2 + 12)];
  const vorm = { position: 'absolute', left: ox - B.STUK_RAND * PX, top: oy - B.STUK_RAND * PX } as const;
  const [kol, rij] = [Math.floor(Math.min(w - 4, h * 1.05, 540) / PX), Math.floor(h / PX)];
  const id = `${v.id}:${N}:${v.pts[0].map((q) => q.toFixed(2))}`;
  const uiteen = useVeer(open ? 1 : 0, { friction: 5, tension: 60 });
  const live = useRef({ snede, open, k, ox, oy, setSnede });
  live.current = { snede, open, k, ox, oy, setSnede };
  const greep = useRef<{ x: number; y: number; vast: P2 | null }>({ x: 0, y: 0, vast: null });
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => !live.current.open,
      onMoveShouldSetPanResponder: () => !live.current.open,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        const l = live.current;
        const naar = (p: P2) => Math.hypot(l.ox + p[0] * l.k - x, l.oy + p[1] * l.k - y);
        // Dicht bij een bolletje: dat versleep je en het andere blijft staan. Anders een nieuwe lijn.
        const vast = l.snede && naar(l.snede.a) < 34 ? l.snede.b : l.snede && naar(l.snede.b) < 34 ? l.snede.a : null;
        greep.current = { x, y, vast };
      },
      onPanResponderMove: (_, g) => {
        const l = live.current;
        const { x, y, vast } = greep.current;
        const punt = (px: number, py: number): P2 => [(px - l.ox) / l.k, (py - l.oy) / l.k];
        const b = punt(x + g.dx, y + g.dy);
        const a = vast ?? punt(x, y);
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 6) l.setSnede({ a, b });
      },
    }),
  );
  const n = snede ? Math.hypot(snede.b[0] - snede.a[0], snede.b[1] - snede.a[1]) : 1;
  const d: P2 = snede ? [(snede.b[0] - snede.a[0]) / n, (snede.b[1] - snede.a[1]) / n] : [0, 0];
  const p = (q: P2, t = 0): P2 => [ox + (q[0] + d[0] * t) * k, oy + (q[1] + d[1] * t) * k];

  const ideaal = open && snede ? besteLijn(v.pts, snede, doel) : null;
  const stukken = open && snede ? ([1, -1] as const).map((t) => ({ t, pts: kant(v.pts, snede.a, snede.b, t) })) : [];
  return (
    <View style={{ width: w, height: h }} {...pan.panHandlers} accessibilityLabel={t(`Snijplank met ${v.naam}`, `Cutting board with ${v.naam}`)}>
      {/* Geen enkel beeld mag de aanraking vangen: de plek telt vanaf het hele vak. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Pix id={`plank${kol}x${rij}`} maak={() => B.snijplank(kol, rij)} px={PX} style={{ position: 'absolute', left: Math.round((w - kol * PX) / 2), top: 0 }} />
      </View>
      {open && snede ? (
        stukken.map(({ t, pts }, i) => {
          const deel = delen[i] ?? 0;
          const m: P2 = pts.length ? [pts.reduce((q, r) => q + r[0], 0) / pts.length, pts.reduce((q, r) => q + r[1], 0) / pts.length] : [50, 50];
          return (
            <Animated.View
              key={t}
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { transform: [{ translateX: uiteen.interpolate({ inputRange: [0, 1], outputRange: [0, -d[1] * 15 * t] }) }, { translateY: uiteen.interpolate({ inputRange: [0, 1], outputRange: [0, d[0] * 15 * t] }) }] }]}
            >
              <Pix id={`stuk${id}:${snede.a}:${snede.b}:${t}`} maak={() => B.snijvorm(v, N, snede, t)} px={PX} style={vorm} />
              <Kom na={260} style={{ position: 'absolute', left: ox + m[0] * k - 38, top: oy + m[1] * k - 17, width: 76, alignItems: 'center' }}>
                <Text style={s.procent}>{`${fmt(deel)}%`}</Text>
              </Kom>
            </Animated.View>
          );
        })
      ) : (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Kom y={-60} schaal={0.9} style={StyleSheet.absoluteFill}>
            <Pix id={`stuk${id}`} maak={() => B.snijvorm(v, N)} px={PX} style={vorm} />
          </Kom>
        </View>
      )}
      {ideaal ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Kom na={500} y={0} schaal={1} style={StyleSheet.absoluteFill}>
            <Streep van={p(ideaal.a, -9)} tot={p(ideaal.b, 9)} stap={12} dik={6} kleur="#157F4B" />
          </Kom>
        </View>
      ) : null}
      {snede && !open ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
          <Streep van={p(snede.a, -70)} tot={p(snede.b, 70)} stap={18} dik={6} kleur="#6B4A26" w={w} h={h} />
          <Streep van={p(snede.a)} tot={p(snede.b)} stap={3} dik={9} kleur="#1E2B3A" />
          <Streep van={p(snede.a)} tot={p(snede.b)} stap={3} dik={3} kleur="#FFFFFF" />
          {[snede.a, snede.b].map((q, i) => (
            <Pix key={i} id="greep" maak={B.greep} px={PX} style={{ position: 'absolute', left: rond(p(q)[0]) - 15, top: rond(p(q)[1]) - 15 }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** De juiste snede in dezelfde richting als die van jou: schuif de lijn op tot het klopt. */
function besteLijn(pts: P2[], { a, b }: Snede, doel: number): Snede {
  const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const q: P2 = [-(b[1] - a[1]) / n, (b[0] - a[0]) / n];
  const op = (t: number): Snede => ({ a: [a[0] + q[0] * t, a[1] + q[1] * t], b: [b[0] + q[0] * t, b[1] + q[1] * t] });
  const eerste = (t: number) => verdeling(pts, op(t).a, op(t).b)[0];
  const wil = doel === 50 || verdeling(pts, a, b)[0] < 50 ? doel : 100 - doel;
  let [laag, hoog] = [-120, 120];
  const stijgt = eerste(hoog) > eerste(laag);
  for (let i = 0; i < 40; i += 1) {
    const m = (laag + hoog) / 2;
    if (eerste(m) < wil === stijgt) laag = m;
    else hoog = m;
  }
  const uit = op((laag + hoog) / 2);
  // Enkel het stuk dat over de vorm loopt.
  const d: P2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n];
  const ts = pts.flatMap((r, i) => {
    const z = pts[(i + 1) % pts.length];
    const k1 = (r[0] - uit.a[0]) * q[0] + (r[1] - uit.a[1]) * q[1];
    const k2 = (z[0] - uit.a[0]) * q[0] + (z[1] - uit.a[1]) * q[1];
    if (k1 >= 0 === k2 >= 0) return [];
    const f = k1 / (k1 - k2);
    return [(r[0] + (z[0] - r[0]) * f - uit.a[0]) * d[0] + (r[1] + (z[1] - r[1]) * f - uit.a[1]) * d[1]];
  });
  if (!ts.length) return uit;
  const plek = (t: number): P2 => [uit.a[0] + d[0] * t, uit.a[1] + d[1] * t];
  return { a: plek(Math.min(...ts)), b: plek(Math.max(...ts)) };
}

/** Een lijn van vierkante blokjes, op het raster van de pixels. */
function Streep({ van, tot, stap, dik, kleur, w = Infinity, h = Infinity }: { van: P2; tot: P2; stap: number; dik: number; kleur: string; w?: number; h?: number }) {
  const n = Math.max(1, Math.floor(Math.max(Math.abs(tot[0] - van[0]), Math.abs(tot[1] - van[1])) / stap));
  const blokjes: { x: number; y: number; b: number; h: number }[] = [];
  for (let i = 0; i <= n; i += 1) {
    const [x, y] = [rond(van[0] + ((tot[0] - van[0]) * i) / n), rond(van[1] + ((tot[1] - van[1]) * i) / n)];
    if (x < 0 || y < 0 || x > w || y > h) continue;
    // Blokjes op dezelfde rij of kolom worden een stuk, dat scheelt veel vakjes.
    const v = blokjes[blokjes.length - 1];
    if (stap === 3 && v && v.y === y && v.h === dik && Math.abs(x - (x > v.x ? v.x + v.b - dik + 3 : v.x - 3)) < 1) {
      v.b += 3;
      v.x = Math.min(v.x, x);
    } else if (stap === 3 && v && v.x === x && v.b === dik && Math.abs(y - (y > v.y ? v.y + v.h - dik + 3 : v.y - 3)) < 1) {
      v.h += 3;
      v.y = Math.min(v.y, y);
    } else blokjes.push({ x, y, b: dik, h: dik });
  }
  const m = Math.floor(dik / 6) * 3;
  return (
    <>
      {blokjes.map((q, i) => (
        <View key={i} style={{ position: 'absolute', left: q.x - m, top: q.y - m, width: q.b, height: q.h, backgroundColor: kleur }} />
      ))}
    </>
  );
}

const s = StyleSheet.create({
  scene: { flex: 1, paddingTop: 12, paddingHorizontal: 12 },
  sub: { fontFamily: FONTS.medium, fontSize: 17, color: W.ink, textAlign: 'center' },
  procent: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 34, color: '#FFFFFF', backgroundColor: '#1E2B3A', borderRadius: 4, paddingHorizontal: 10, overflow: 'hidden', fontVariant: ['tabular-nums'] },
  hint: { fontFamily: FONTS.semibold, fontSize: 16, color: '#FFFFFF', textAlign: 'center' },
});
