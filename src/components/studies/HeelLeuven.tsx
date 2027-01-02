import { useIsFocused } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyAllLeuven, AppStudyAllLeuvenBuild, AppStudyOverview } from '../../api/contract';
import { fetchStudyAllLeuven } from '../../api/endpoints';
import { useResource, type Resource } from '../../api/useResource';
import { useFestivity } from '../../blokken/feest';
import type { Plot } from '../../blokken/layout';
import type { Look } from '../../blokken/sprites';
import { t } from '../../i18n';
import { todayKey } from '../../monthGrid';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Island, type IslandPerson } from './BlokEiland';
import { BuildingImage } from './blokArt';

export const ALL_LEUVEN_TITLE = t('Heel Leuven', 'All of Leuven');
/** Op een rustige ochtend blijft het een stad met wat lege percelen, en geen dorp. */
const MIN_PLOTS = 16;
/** Drie gebouwen die elke student kent, voor de rij op Blokken. */
const SKYLINE = ['kot', 'hal', 'pieter'];

/** Wat iedereen vandaag bouwde; ververst mee met het overzicht, want een werf groeit of raakt af. */
export function useAllLeuven(overview: AppStudyOverview | null): Resource<AppStudyAllLeuven> {
  const resource = useResource('studeren-heel-leuven', fetchStudyAllLeuven, todayKey(), Boolean(overview));
  const { reload } = resource;
  const at = overview?.now;
  const last = useRef(at);
  useEffect(() => {
    if (last.current === at) return;
    last.current = at;
    void reload();
  }, [at, reload]);
  return resource;
}

/** "143 gebouwen vandaag", en hoeveel daarvan nog in aanbouw zijn. */
export function allLeuvenLines({ total, live }: { total: number; live: number }): { title: string; line: string } {
  if (total === 0) return { title: t('Nog niets gebouwd vandaag', 'Nothing built yet today'), line: t('Begin jij?', 'Will you start?') };
  return {
    title: total === 1 ? t('1 gebouw vandaag', '1 building today') : t(`${total} gebouwen vandaag`, `${total} buildings today`),
    line: live > 0 ? t(`${live} in aanbouw`, `${live} under construction`) : t('Nu bouwt er niemand', 'Nobody is building right now'),
  };
}

const plotOf = (build: AppStudyAllLeuvenBuild): Plot => ({
  key: build.id,
  building: build.building,
  progress: build.progress,
  ruin: build.progress < 1 && !build.live,
});

export function buildLine(build: AppStudyAllLeuvenBuild): string {
  if (build.progress >= 1) return t('af', 'finished');
  return build.live ? t('in aanbouw', 'under construction') : t('ingestort', 'collapsed');
}

/** Het eiland van iedereen: altijd een, hoe groot ook. Enkel jij wandelt er rond. */
export function AllLeuvenIsland({
  city,
  overview,
  look,
  width,
  alive,
  onPlot,
}: {
  city: AppStudyAllLeuven;
  overview: AppStudyOverview;
  look: Look;
  width: number;
  alive: boolean;
  onPlot?: (key: string) => void;
}) {
  const festivity = useFestivity();
  const focused = useIsFocused();
  const plots = useMemo(() => city.builds.map(plotOf), [city.builds]);
  const myLook = overview.look ?? null;
  const people = useMemo<(IslandPerson | null)[]>(() => [myLook ? { key: 'jij', look: myLook } : null], [myLook]);
  const { title, line } = allLeuvenLines(city);
  return (
    <Island
      huge
      plots={plots}
      look={look}
      size={MIN_PLOTS}
      width={width}
      alive={alive && focused}
      festivity={festivity}
      people={people}
      onPlot={onPlot}
      label={`${ALL_LEUVEN_TITLE}. ${title}, ${line}`}
    />
  );
}

/** Onder je groep en Mijn Leuven op Blokken; met een lopende teller (`row`) als dunne rij zoals die twee. */
export function AllLeuvenRow({ count, row = false, onPress }: { count: { total: number; live: number }; row?: boolean; onPress: () => void }) {
  const { title } = allLeuvenLines(count);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${ALL_LEUVEN_TITLE}, ${title}`}
      onPress={onPress}
      style={({ pressed }) => [row ? styles.thin : styles.card, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text style={row ? styles.thinTitle : styles.title} numberOfLines={1}>
          {ALL_LEUVEN_TITLE}
        </Text>
        {row ? null : (
          <Text style={styles.line} numberOfLines={1}>
            {title}
          </Text>
        )}
      </View>
      <View style={styles.skyline} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {SKYLINE.map((building, index) => (
          <View key={building} style={index > 0 && styles.next}>
            <BuildingImage building={building} width={row ? 26 : 40} />
          </View>
        ))}
      </View>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: SPACING.sm,
    borderRadius: 20,
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  text: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  line: { ...TYPE.small, color: COLORS.muted },
  skyline: { flexDirection: 'row', alignItems: 'flex-end' },
  next: { marginLeft: -6 },
  pressed: { opacity: 0.6 },
  // Zoals de rij van je groep en van Mijn Leuven onder de werf (`groupRow` in `BlokkenView`).
  thin: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  thinTitle: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
});
