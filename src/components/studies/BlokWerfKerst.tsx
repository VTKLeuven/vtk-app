import { memo, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { lookAt } from '../../blokken/sprites';
import { IS_DARK } from '../../theme/mode';
import { COLORS, KERST } from '../../theme/tokens';
import { Sneeuwval } from '../Kerst';

/**
 * Blokken in de kerstperiode: "Witte winter" (24 december 2026, voorstel 2 uit
 * https://claude.ai/artifact/W8EVuxWpUJrugZ2La1o9eZ). Een lichte winterlucht met vallende sneeuw,
 * een rij dennen aan de horizon, en een besneeuwde heuvel die doorloopt in de rest van de pagina.
 * De werf en het scherm waar je je gebouw kiest (`BlokStart`) hebben dezelfde. `src/kerst.ts` zegt
 * wanneer dit alles er staat.
 *
 * De vorige versie, met inpakpapier, een slinger met ballen, sparren en een lucht die de zon volgde,
 * vond de gebruiker te druk. Deze lucht blijft daarom dag en nacht dezelfde: zet er niets bij.
 */

/** De tekening van de heuvel: `PEAK` van haar bovenkant tot de top, met daarboven plaats voor de dennen. */
const HILL = 176;
const PEAK = 68;
/** Zoveel ligt de heuvel aan de rand van het scherm lager dan in het midden. */
const FALL = 42;

/** Winter overdag, ook 's avonds; enkel het donkere thema toont de nacht, en `KERST_NACHT` het vuurwerk. */
export const KERST_LOOK = lookAt('winter', IS_DARK ? 1 : 0);
export const KERST_NACHT = lookAt('winter', 1);

/** De dennen aan de horizon: hoe ver van het midden, en hoe hoog. Ze staan naast het gebouw. */
export type Den = readonly [x: number, height: number];
export const DENNEN_KEUZE: readonly Den[] = [[-123, 34], [-103, 50], [-79, 38], [71, 42], [95, 56], [119, 36]];
export const DENNEN_WERF: readonly Den[] = [[-179, 40], [-155, 60], [-127, 44], [117, 46], [145, 64], [175, 48]];

/**
 * De lucht met de sneeuw. Ze staat achter alles, dus geen vlok valt over tekst of een knop.
 * `dark`: op oudejaarsnacht wordt ze donker voor het vuurwerk (`BlokBezig`), en erna weer licht.
 */
export const KerstLucht = memo(function KerstLucht({ dark = false }: { dark?: boolean }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width: Math.round(width), height: Math.round(height) });
  };
  return (
    <View
      pointerEvents="none"
      onLayout={measure}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.sky}
    >
      {IS_DARK ? null : <Nacht on={dark} />}
      <Sneeuwval width={size.width} height={size.height} count={Math.round(size.width / 8)} color={KERST.flake} opacity={KERST.winter.flakes} />
    </View>
  );
});

function Nacht({ on }: { on: boolean }) {
  const shown = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    shown.set(withTiming(on ? 1 : 0, { duration: 4000 }));
  }, [on, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.value }));
  return <Animated.View style={[StyleSheet.absoluteFill, styles.night, style]} />;
}

/**
 * De heuvel met de dennen erachter. Hij vult het vak waar hij in staat, en zijn top komt er `rise`
 * boven uit.
 */
export const KerstHeuvel = memo(function KerstHeuvel({ dennen, rise }: { dennen: readonly Den[]; rise: number }) {
  const [width, setWidth] = useState(0);
  const trees = useMemo(() => dennen.map(([x, height]) => den(width / 2 + x, height, width)).join(''), [dennen, width]);
  return (
    <View
      pointerEvents="none"
      onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.hill, { top: -rise - PEAK }]}
    >
      {width > 0 ? (
        <Svg width={width} height={HILL}>
          <Path d={trees} fill={KERST.winter.trees} />
          <Path
            d={`M0 ${PEAK + FALL}C${width * 0.155} ${PEAK + 12} ${width * 0.315} ${PEAK} ${width / 2} ${PEAK}S${width * 0.845} ${PEAK + 12} ${width} ${PEAK + FALL}V${HILL}H0Z`}
            fill={KERST.winter.ground}
          />
        </Svg>
      ) : null}
      <View style={styles.ground} />
    </View>
  );
});

/** Een den van `height` hoog op (`x`), met zijn voet net onder de rand van de heuvel. */
function den(x: number, height: number, width: number): string {
  const off = (2 * x) / width - 1;
  const foot = PEAK + FALL * off * off + 6;
  const half = height / 4;
  const at = (dx: number, up: number) => `${(x + dx * half).toFixed(1)} ${(foot - up * height).toFixed(1)}`;
  const side = [[0.64, 0.62], [0.36, 0.62], [0.84, 0.3], [0.48, 0.3], [1.1, 0]] as const;
  const right = side.map(([dx, up]) => at(dx, up));
  const left = [...side].reverse().map(([dx, up]) => at(-dx, up));
  return `M${[at(0, 1), ...right, ...left].join('L')}Z`;
}

const styles = StyleSheet.create({
  // Onderaan tot in de heuvel en niet verder: eronder is het de kleur van de pagina. Bovenaan tot
  // achter de hele kop, want op een breed scherm is die een losse kaart.
  sky: { position: 'absolute', top: -60, left: 0, right: 0, bottom: 40, overflow: 'hidden', backgroundColor: KERST.winter.sky },
  night: { backgroundColor: COLORS.band },
  hill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  ground: { flex: 1, marginTop: -1, backgroundColor: KERST.winter.ground },
});
