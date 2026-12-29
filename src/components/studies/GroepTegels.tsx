import { Image } from 'expo-image';
import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyGroup, AppStudyGroupExams } from '../../api/contract';
import { fetchStudyGroupExams } from '../../api/endpoints';
import { useResource } from '../../api/useResource';
import { skyColor } from '../../blokken/daylight';
import { isChristmas } from '../../blokken/kerst';
import { CALENDAR, CALENDAR_WALL, calendarPicture, type CalendarMark } from '../../blokken/kalender';
import { PLASTER, useDrawn, useWallUri, type WallDrawing } from '../../blokken/muur';
import { pngUri } from '../../avatar/png';
import { examPeriodMonth } from '../../exams';
import { IS_EN, LANG, t } from '../../i18n';
import { monthWeeks } from '../../planning/blok';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, PIXEL, SPACING } from '../../theme/tokens';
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
    <Tile key="examens" title={t('Examens', 'Exams')} onPress={onExams} fill={CALENDAR_WALL}>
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

function WallPicture({ wall }: { wall: WallDrawing }) {
  const uri = useWallUri(wall);
  return uri ? <Image source={{ uri }} contentFit="cover" style={StyleSheet.absoluteFill} /> : null;
}

const MONTHS = IS_EN
  ? ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER']
  : ['JANUARI', 'FEBRUARI', 'MAART', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AUGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DECEMBER'];

/** De maand van de examens als pixeltekening: zie `src/blokken/kalender.ts`. */
function ExamsPicture({ group }: { group: AppStudyGroup }) {
  const { data } = useResource<AppStudyGroupExams>('studiegroep-examens', () => fetchStudyGroupExams(group.id, LANG), group.id);
  const members = group.members;
  const { month, marks } = useMemo(() => {
    const ids = new Set(members.map((member) => member.userId));
    const you = members.find((member) => member.isYou)?.userId;
    const today = data?.today ?? new Date().toISOString().slice(0, 10);
    const exams = (data?.exams ?? []).filter((exam) => ids.has(exam.userId));
    const shown = examPeriodMonth(exams, today).slice(0, 7);
    const counts = Array<number>(31).fill(0);
    const mine = new Set<number>();
    for (const exam of exams) {
      if (exam.date.slice(0, 7) !== shown) continue;
      const day = Number(exam.date.slice(8, 10)) - 1;
      counts[day] += 1;
      if (exam.userId === you) mine.add(day);
    }
    // Druk is een derde van de drukste dag: zo zegt het ook iets bij tachtig mensen.
    const busy = Math.max(2, Math.ceil(Math.max(...counts) / 3));
    return { month: shown, marks: counts.map((count, day): CalendarMark => (mine.has(day) ? 3 : count === 0 ? 0 : count >= busy ? 2 : 1)) };
  }, [data, members]);
  const uri = useDrawn(`kalender:${month}:${marks.join('')}`, () => {
    const weeks = monthWeeks(month).map((week) => week.map((date) => (date.slice(0, 7) === month ? Number(date.slice(8, 10)) : null)));
    return pngUri(calendarPicture(MONTHS[Number(month.slice(5, 7)) - 1], weeks, marks), 6);
  });
  return uri ? <Image source={{ uri }} contentFit="contain" style={styles.calendar} /> : null;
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

  calendar: { height: PICTURE, aspectRatio: CALENDAR.w / CALENDAR.h },
});
