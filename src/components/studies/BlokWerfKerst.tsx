import { Image } from 'expo-image';
import { memo, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { skyColor } from '../../blokken/daylight';
import { inpakpapier } from '../../kerst';
import { useHeadFrame } from '../../layout';
import { IS_DARK, IS_NAVY } from '../../theme/mode';
import { COLORS, HEAD, KERST } from '../../theme/tokens';
import { Kerstbal, Slinger, Sneeuwval, useWieg } from '../Kerst';

/**
 * De werf in de kerstperiode (24 december 2026, voorstel 11b uit
 * https://claude.ai/artifact/5AWESnyRrjAjfuckXCmn5h): inpakpapier en sneeuw achter je gebouw, een
 * slinger onder de tabbladen, en een besneeuwde heuvel waar de klok in staat. De lucht volgt de
 * zon, zoals anders; `src/kerst.ts` zegt wanneer dit alles er staat.
 *
 * Het scherm waar je je gebouw kiest (`BlokStart`) heeft dezelfde heuvel, zonder slinger: die vond de
 * gebruiker daar te druk (voorstel 2 uit
 * https://claude.ai/artifact/6nW67zw9mGpDzZCXzDaP6z). Ook daar volgt de lucht de zon: het paars
 * van het voorstel is die van de schemer.
 */

/** Zoveel schuift de werf onder de ronde hoeken van de kop. */
const UNDER = 32;
/** Het veld waarin de sneeuw valt, van de bovenkant van het scherm tot achter de heuvel. */
const FIELD = 620;
/** Hoeveel de slinger tussen de kop en je gebouw vraagt. */
export const SLINGER_ROOM = 48;
/** Zo ver steekt de heuvel achter het gebouw uit boven de klok. */
const HILL = 128;

const TALL = require('../../../assets/kerst/sparhoog.png');
const SMALL = require('../../../assets/kerst/sparlaag.png');

type Toon = { track: string; ink: string; on: string; onInk: string };

/**
 * De lucht van het kiesscherm bij `dusk`, en wat daarop leest: `line` voor tekst, `tone` voor de
 * balk met Timer, Stopwatch en Pomodoro (zonder `tone` de gewone kleuren). De grenzen liggen waar
 * navy en wit op die lucht even goed lezen, en waar een navy pil in het navy verdwijnt.
 */
export function keuzeLucht(dusk: number): { sky: string; line: string; tone?: Toon } {
  if (IS_DARK) return { sky: COLORS.band, line: COLORS.onDark };
  const sky = IS_NAVY ? COLORS.band : skyColor(COLORS.yellow, COLORS.band, dusk);
  if (IS_NAVY || dusk > 0.8) {
    return { sky, line: COLORS.onDark, tone: { track: KERST.track.night, ink: COLORS.onDark, on: COLORS.yellow, onInk: COLORS.onYellow } };
  }
  if (dusk > 0.6) {
    return { sky, line: COLORS.onDark, tone: { track: KERST.track.dusk, ink: COLORS.onDark, on: COLORS.band, onInk: COLORS.yellow } };
  }
  return { sky, line: COLORS.onYellow };
}

/** Het papier en de sneeuw op de gele kop zelf; geef het als `backdrop` aan `YellowHead`. */
export const KerstBackdrop = memo(function KerstBackdrop({ onHeight }: { onHeight: (height: number) => void }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const frame = useHeadFrame();
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width, height });
    onHeight(height);
  };
  const { width, height } = size;
  // Geen figuurtjes achter de tabbladen; die staan onderaan de kop.
  const paper = useMemo(() => inpakpapier(width, height, [{ x: 0, y: height - 64, width, height: 44 }]), [width, height]);
  return (
    <View
      pointerEvents="none"
      onLayout={measure}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.backdrop, frame ? { borderRadius: frame.borderRadius } : styles.round]}
    >
      <Svg width={width} height={height}>
        <Path d={paper.trees} fill={KERST.paperTree} />
        <Path d={paper.stars} fill={KERST.paper} />
        <Path d={paper.flakes} stroke={KERST.paper} strokeWidth={1.7} strokeLinecap="round" fill="none" />
      </Svg>
      <Sneeuwval width={width} height={FIELD} count={46} color={KERST.flake} opacity={0.85} />
    </View>
  );
});

/**
 * De lucht achter de werf, met de slinger. `sky` is haar kleur nu en `dusk` hoe donker het is;
 * `head` hoe hoog de kop is, zodat het papier en de sneeuw onder zijn ronde hoeken doorlopen.
 * `strip`: zoveel blijft er bovenaan over de hele breedte vrij van figuurtjes, voor tekst boven je
 * gebouw; dan hangt er ook geen slinger.
 */
export const KerstLucht = memo(function KerstLucht({
  sky,
  dusk,
  head,
  strip = 0,
}: {
  sky: string;
  dusk: number;
  head: number;
  strip?: number;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  const sway = useWieg(3200);
  const from = Math.max(0, head - UNDER);
  const middle = width / 2;
  const paper = useMemo(() => {
    const top = strip > 0 ? UNDER : SLINGER_ROOM + UNDER + 6;
    const clear = [{ x: middle - 104, y: top + strip, width: 208, height: 260 }];
    if (strip > 0) clear.push({ x: 0, y: top, width, height: strip });
    return inpakpapier(width, height, clear, from);
  }, [width, height, middle, from, strip]);
  const night = Math.min(1, Math.max(0, dusk));
  const layer = (stars: string, trees: string, opacity: number) =>
    opacity > 0 ? (
      <Svg width={width} height={height} style={[styles.layer, { opacity }]}>
        <Path d={paper.trees} fill={trees} />
        <Path d={paper.stars} fill={stars} />
        <Path d={paper.flakes} stroke={stars} strokeWidth={1.7} strokeLinecap="round" fill="none" />
      </Svg>
    ) : null;
  const balls = night > 0.5 ? KERST.night : KERST;
  const parts = Math.max(1, Math.round((width - 80) / 100));
  const anchors = [middle - 139, ...Array.from({ length: parts - 1 }, (_, i) => 40 + ((i + 1) * (width - 80)) / parts), middle + 157]
    .map(Math.round)
    .sort((a, b) => a - b)
    .filter((x, i, all) => i === 0 || x - all[i - 1] > 34);
  return (
    <View
      pointerEvents="none"
      onLayout={(event) => setSize({ width: Math.round(event.nativeEvent.layout.width), height: Math.round(event.nativeEvent.layout.height) })}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.sky, { backgroundColor: sky }]}
    >
      {width > 0 ? (
        <>
          {/* De twee kleuren lossen elkaar af in plaats van te mengen: geel over navy wordt grijs. */}
          {layer(KERST.paper, KERST.paperTree, Math.max(0, 1 - 2 * night))}
          {layer(KERST.night.paper, KERST.night.paperTree, Math.max(0, 2 * night - 1))}
          <Sneeuwval width={width} height={FIELD} count={46} color={KERST.flake} opacity={0.85} offset={from} />
          {strip > 0 ? null : (
            <View style={[styles.garland, { width }]}>
              <Slinger width={width} anchors={anchors} />
              <Kerstbal x={middle - 139} sway={sway} index={0} colors={balls} />
              <Kerstbal x={middle + 157} sway={sway} index={1} big colors={balls} />
            </View>
          )}
        </>
      ) : null}
    </View>
  );
});

/** De heuvel achter je gebouw, met een sparretje aan elke kant. Hij vult het vak van de klok en steekt er `HILL` boven uit. `bare`: zonder sparren, voor wie ze zelf ergens tussen legt. */
export const KerstHeuvel = memo(function KerstHeuvel({ dusk, bare = false }: { dusk: number; bare?: boolean }) {
  const night = Math.min(1, Math.max(0, dusk));
  return (
    <View pointerEvents="none" style={styles.hill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* De achterste heuvel is een wit waas, zodat hij bij zonsondergang met de lucht meekleurt. */}
      <Svg width="100%" height={HILL} viewBox={`0 0 390 ${HILL}`} preserveAspectRatio="none" style={styles.layer}>
        <Path
          d={`M0 44C50 16 110 6 190 4S330 12 390 36V${HILL}H0Z`}
          fill={KERST.flake}
          opacity={KERST.haze + (KERST.night.haze - KERST.haze) * night}
        />
      </Svg>
      <Sneeuw color={KERST.dune} opacity={1} />
      {night > 0 ? <Sneeuw color={KERST.night.dune} opacity={night} /> : null}
      {bare ? null : <Sparren night={night} />}
    </View>
  );
});

/** De twee sparretjes van `KerstHeuvel` apart, op dezelfde plek. */
export const KerstSparren = memo(function KerstSparren({ dusk }: { dusk: number }) {
  return (
    <View pointerEvents="none" style={styles.hill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Sparren night={dusk} />
    </View>
  );
});

function Sparren({ night }: { night: number }) {
  return (
    <>
      <Spar source={TALL} size={[72, 80]} side={-189} top={HILL - 70} night={night} />
      <Spar source={SMALL} size={[56, 56]} side={131} top={HILL - 50} night={night} />
    </>
  );
}

function Sneeuw({ color, opacity }: { color: string; opacity: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { opacity }]}>
      <Svg width="100%" height={HILL} viewBox={`0 0 390 ${HILL}`} preserveAspectRatio="none">
        <Path d={`M0 66C60 34 120 22 196 20S330 30 390 58V${HILL}H0Z`} fill={color} />
      </Svg>
      <View style={[styles.ground, { backgroundColor: color }]} />
    </View>
  );
}

/** 's Nachts ligt er een navy waas over het sparretje, zoals over de gebouwen. */
function Spar({ source, size: [width, height], side, top, night }: { source: number; size: [number, number]; side: number; top: number; night: number }) {
  const shape = { width, height };
  return (
    <View style={[styles.spar, shape, { top, marginLeft: side }]}>
      <Image source={source} style={shape} contentFit="fill" />
      {night > 0 ? <Image source={source} style={[styles.layer, shape, { opacity: night * 0.45 }]} contentFit="fill" tintColor={COLORS.band} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, overflow: 'hidden', backgroundColor: HEAD.bg },
  round: { borderBottomLeftRadius: UNDER, borderBottomRightRadius: UNDER },
  layer: { position: 'absolute', top: 0, left: 0 },
  // Tot in de heuvel en niet tot onderaan: anders piept de lucht uit naast zijn ronde hoeken.
  sky: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 40, overflow: 'hidden' },
  garland: { position: 'absolute', top: UNDER - 3, left: 0, height: 76 },
  hill: { position: 'absolute', top: -HILL, left: 0, right: 0, bottom: 0 },
  ground: { flex: 1, marginTop: -1, borderBottomLeftRadius: UNDER, borderBottomRightRadius: UNDER },
  spar: { position: 'absolute', left: '50%' },
});
