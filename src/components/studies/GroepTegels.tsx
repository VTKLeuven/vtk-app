import { Image } from 'expo-image';
import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyGroup, AppStudyGroupExams, AppStudyWall } from '../../api/contract';
import { fetchStudyGroupExams } from '../../api/endpoints';
import { useResource } from '../../api/useResource';
import { skyColor } from '../../blokken/daylight';
import { isChristmas } from '../../blokken/kerst';
import { PLASTER, useWallUri } from '../../blokken/muur';
import { examPeriodMonth, personColors } from '../../exams';
import { IS_EN, LANG, t } from '../../i18n';
import { monthWeeks } from '../../planning/blok';
import { IS_DARK } from '../../theme/mode';
import { COLORS, COURSE_COLORS, FONTS, ON_COURSE, PIXEL, SPACING } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Island } from './BlokEiland';
import { GroupPhotoTile } from './Figuur';
import { islandLabel, type GroupIsland } from './GroepEiland';

/** Even hoog in elke tegel, zodat de vier gelijk staan. */
const PICTURE = 116;

/**
 * Onder de ranglijst van een groep (29 december 2026): haar examens, eiland, muur en foto als vier
 * tegels, elk met hoe het er nu uitziet en enkel een naam eronder. Tot dan stond alles onder elkaar en
 * scrolde je bijna drie schermen ver. Zet er geen regel tekst bij: dat wilde de gebruiker niet.
 */
export const GroupTiles = memo(function GroupTiles({
  group,
  island,
  onExams,
  onIsland,
  onWall,
  onMakeFigure,
}: {
  group: AppStudyGroup;
  island: GroupIsland;
  onExams: () => void;
  onIsland: () => void;
  onWall: () => void;
  onMakeFigure?: () => void;
}) {
  const { wall } = island;
  const tiles = [
    <Tile key="examens" title={t('Examens', 'Exams')} onPress={onExams}>
      {() => <ExamsPicture group={group} />}
    </Tile>,
    <Tile key="eiland" title={t('Eiland', 'Island')} label={islandLabel(group, island)} onPress={onIsland} fill={islandSky(island.dusk)}>
      {(width) => <IslandPicture island={island} width={width} />}
    </Tile>,
    // De groep met al je vrienden heeft geen muur: dan vult de foto de rij.
    ...(group.kind === 'allFriends'
      ? []
      : [
          <Tile key="muur" title={t('Muur', 'Wall')} onPress={onWall} fill={PLASTER}>
            {() => (wall ? <WallPicture wall={wall} /> : null)}
          </Tile>,
        ]),
    <GroupPhotoTile key="foto" title={group.name} members={group.members} total={group.members.length} onMake={onMakeFigure}>
      {(picture, open) => (
        <Tile title={t('Groepsfoto', 'Group photo')} onPress={open} fill={PIXEL.tiles.sky}>
          {() => picture}
        </Tile>
      )}
    </GroupPhotoTile>,
  ];
  return (
    <View style={styles.grid}>
      <View style={styles.row}>{tiles.slice(0, 2)}</View>
      <View style={styles.row}>{tiles.slice(2)}</View>
    </View>
  );
});

function Tile({
  title,
  label = title,
  fill = COLORS.paper2,
  onPress,
  children,
}: {
  title: string;
  label?: string;
  fill?: string;
  onPress: () => void;
  children: (width: number) => React.ReactNode;
}) {
  const [width, setWidth] = useState(0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View
        style={[styles.picture, { backgroundColor: fill }]}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {width > 0 ? children(width) : null}
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
    </Pressable>
  );
}

export const islandSky = (dusk: number) => skyColor(!IS_DARK && isChristmas() ? PIXEL.tiles.sky : COLORS.paper2, COLORS.band, dusk);

/** Het eiland van de periode in de ranglijst, stil: alles wat rondloopt, is er op zijn eigen pagina. */
function IslandPicture({ island, width }: { island: GroupIsland; width: number }) {
  const { wallImage } = island;
  const mural = useMemo(() => (wallImage ? { image: wallImage } : null), [wallImage]);
  return (
    // Op oudejaar staat er lucht voor het vuurwerk boven de stad: dan valt die weg en niet het eiland.
    <View style={[styles.island, island.stale && styles.dim]}>
      <Island
        plots={island.plots}
        look={island.look}
        size={island.size}
        width={Math.min(width - 8, PICTURE * 1.75)}
        figures={island.figures}
        mural={mural}
        label=""
      />
    </View>
  );
}

function WallPicture({ wall }: { wall: AppStudyWall }) {
  const uri = useWallUri(wall);
  return uri ? <Image source={{ uri }} contentFit="cover" style={StyleSheet.absoluteFill} /> : null;
}

const MONTHS = IS_EN
  ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  : ['Januari', 'Februari', 'Maart', 'April', 'Mei', 'Juni', 'Juli', 'Augustus', 'September', 'Oktober', 'November', 'December'];

/**
 * De maand van de examens als een blad van een kalender: een balk met de maand en elke dag op zijn
 * weekdag. Een dag met een examen is gekleurd zoals in de grote kalender: in de kleur van wie, en in
 * het praesidium hoe drukker hoe donkerder.
 */
function ExamsPicture({ group }: { group: AppStudyGroup }) {
  const { data } = useResource<AppStudyGroupExams>('studiegroep-examens', () => fetchStudyGroupExams(group.id, LANG), group.id);
  const members = group.members;
  const { month, byDay } = useMemo(() => {
    const colorOf = personColors(members);
    const today = data?.today ?? new Date().toISOString().slice(0, 10);
    const exams = (data?.exams ?? []).filter((exam) => colorOf.has(exam.userId));
    const days = new Map<string, string[]>();
    for (const exam of exams) days.set(exam.date, [...(days.get(exam.date) ?? []), colorOf.get(exam.userId) ?? COURSE_COLORS[0]]);
    return { month: examPeriodMonth(exams, today).slice(0, 7), byDay: days };
  }, [data, members]);
  const heat = group.kind === 'praesidium';
  return (
    <View style={styles.sheet}>
      <View style={styles.sheetHead}>
        <Text style={styles.month} numberOfLines={1} allowFontScaling={false}>
          {MONTHS[Number(month.slice(5, 7)) - 1]}
        </Text>
      </View>
      <View style={styles.weeks}>
        {monthWeeks(month).map((week) => (
          <View key={week[0]} style={styles.week}>
            {week.map((date) => {
              if (date.slice(0, 7) !== month) return <View key={date} style={styles.day} />;
              const colors = byDay.get(date) ?? [];
              const busy = colors.length >= 4;
              const fills = colors.length === 0 ? [] : heat ? [busy ? COLORS.band : COLORS.yellow] : colors.slice(0, 3);
              const text = colors.length === 0 ? COLORS.body : heat ? (busy ? COLORS.yellow : COLORS.onYellow) : ON_COURSE;
              return (
                <View key={date} style={styles.day}>
                  <View style={styles.dayBox}>
                    {fills.map((color, index) => (
                      <View key={index} style={[styles.dayFill, { backgroundColor: color }]} />
                    ))}
                    <Text style={[styles.dayText, { color: text }, colors.length > 0 && styles.dayExam]} allowFontScaling={false}>
                      {Number(date.slice(8, 10))}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: SPACING.md },
  row: { flexDirection: 'row', gap: SPACING.md },
  tile: { flex: 1, minWidth: 0, padding: 10, paddingBottom: 12, gap: 10, borderRadius: 20, backgroundColor: COLORS.raised, ...CARD_SHADOW },
  picture: { height: PICTURE, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, paddingHorizontal: 4 },
  island: { maxHeight: PICTURE - 6, justifyContent: 'flex-end', overflow: 'hidden' },
  dim: { opacity: 0.55 },
  pressed: { opacity: 0.6 },

  sheet: { ...StyleSheet.absoluteFill },
  sheetHead: { height: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.selected },
  month: { fontFamily: FONTS.bold, fontSize: 12, lineHeight: 15, color: COLORS.onSelectedAccent },
  weeks: { flex: 1, paddingHorizontal: 6, paddingVertical: 4 },
  week: { flex: 1, maxHeight: 18, flexDirection: 'row' },
  day: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dayBox: { width: 17, height: 14, borderRadius: 4, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  dayFill: { flex: 1, alignSelf: 'stretch' },
  dayText: { position: 'absolute', fontFamily: FONTS.medium, fontSize: 9, lineHeight: 12, fontVariant: ['tabular-nums'] },
  dayExam: { fontFamily: FONTS.bold },
});
