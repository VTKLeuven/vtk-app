import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import type { AppStudyOverview, AppStudySitting, AppStudyStats } from '../../api/contract';
import { STATS_PARTS, courseColors, percent, times, type StatsPart } from '../../blokken/stats';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { COLORS, FONTS, TYPE } from '../../theme/tokens';
import { brussels, clockText } from './BlokSessies';
import { PICTURE, Tile, TileGrid } from './Tegel';

/**
 * Onder je uren op Statistieken (29 december 2026, voorstel 1 uit
 * https://claude.ai/artifact/Xr7bxuEGN2oWNeJwZhoRZP): elk deel van je cijfers als tegel, zoals op Mijn Leuven. Tot dan
 * stond alles onder elkaar en scrolde je vier schermen ver. Zonder studietijd blijven enkel de twee over die niet van
 * de periode afhangen.
 */
export function StatsTiles({ stats, overview }: { stats: AppStudyStats; overview: AppStudyOverview | null }) {
  const router = useTabRouter();
  const open = (part: StatsPart) => () => router.push(`/statistiek/${part}?periode=${stats.period}&terug=${stats.back}`);
  const colorOf = courseColors(overview, stats);
  const sat = stats.seconds > 0;
  const { allTime } = stats;
  // Op een week staan haar eigen dagen, anders de laatste zeven.
  const goalDays = stats.period === 'week' ? stats.days : (overview?.week ?? []);
  const focused = stats.pausedSeconds === undefined ? null : stats.seconds / Math.max(1, stats.seconds + stats.pausedSeconds);
  return (
    <TileGrid>
      {sat ? (
        <Tile title={STATS_PARTS.vakken} onPress={open('vakken')}>
          {() => <CoursesPicture subjects={stats.subjects} colorOf={colorOf} />}
        </Tile>
      ) : null}
      {sat ? (
        <Tile title={STATS_PARTS.ritme} onPress={open('ritme')}>
          {() =>
            stats.period === 'week' && stats.sittings ? (
              <WeekPicture stats={stats} sittings={stats.sittings} />
            ) : stats.period === 'dag' && stats.rhythm ? (
              // De uren van één dag zijn al de grafiek erboven.
              <Number value={clockText(stats.rhythm.earliestStart)} unit={t(`tot ${clockText(stats.rhythm.latestEnd)}`, `to ${clockText(stats.rhythm.latestEnd)}`)} />
            ) : (
              <HoursPicture hours={stats.hours} />
            )
          }
        </Tile>
      ) : null}
      {sat ? (
        <Tile title={STATS_PARTS.keren} label={`${STATS_PARTS.keren}, ${times(stats.sessions)}`} onPress={open('keren')}>
          {() => (stats.sittings ? <SittingsPicture sittings={stats.sittings} /> : <Number value={String(stats.sessions)} unit={t('keer', stats.sessions === 1 ? 'time' : 'times')} />)}
        </Tile>
      ) : null}
      {sat ? (
        <Tile title={STATS_PARTS.focus} label={focused === null ? STATS_PARTS.focus : `${STATS_PARTS.focus}, ${percent(focused, 1)}`} onPress={open('focus')}>
          {() => (focused === null ? <Number value={formatSpan(stats.longestSeconds)} unit={t('langste stuk', 'longest')} /> : <Ring share={focused} />)}
        </Tile>
      ) : null}
      {overview ? (
        <Tile title={STATS_PARTS.doelen} onPress={open('doelen')}>
          {() => <GoalsPicture days={goalDays} overview={overview} />}
        </Tile>
      ) : null}
      {allTime.seconds > 0 ? (
        <Tile
          title={STATS_PARTS.begin}
          label={`${STATS_PARTS.begin}, ${formatSpan(allTime.seconds)}`}
          onPress={open('begin')}
        >
          {() => <Number value={formatSpan(allTime.seconds)} unit={allTime.days === 1 ? t('1 dag', '1 day') : t(`${allTime.days} dagen`, `${allTime.days} days`)} />}
        </Tile>
      ) : null}
    </TileGrid>
  );
}

/** Je vakken met de meeste tijd, elk in zijn kleur. */
function CoursesPicture({ subjects, colorOf }: { subjects: AppStudyStats['subjects']; colorOf: (subject: string | null) => string }) {
  const shown = [...subjects].sort((a, b) => b.seconds - a.seconds).slice(0, 4);
  const best = Math.max(1, shown[0]?.seconds ?? 1);
  return (
    <View style={styles.rows}>
      {shown.map((subject) => (
        <View key={subject.name ?? ''} style={[styles.course, { backgroundColor: colorOf(subject.name), width: `${Math.max(4, (subject.seconds / best) * 100)}%` }]} />
      ))}
    </View>
  );
}

/** Een week als zeven balkjes, met elke keer op haar plaats in de dag. */
function WeekPicture({ stats, sittings }: { stats: AppStudyStats; sittings: AppStudySitting[] }) {
  const blocks = sittings
    .filter((sitting) => sitting.endedAt)
    .map((sitting) => {
      const start = brussels(sitting.startedAt);
      const end = brussels(sitting.endedAt as string);
      return { date: start.date, from: start.minutes, to: end.date === start.date ? end.minutes : 1440 };
    });
  if (blocks.length === 0) return <HoursPicture hours={stats.hours} />;
  const from = Math.min(...blocks.map((block) => block.from)) - 30;
  const span = Math.max(240, Math.max(...blocks.map((block) => block.to)) + 30 - from);
  return (
    <View style={styles.timeline}>
      {stats.days.map((day) => (
        <View key={day.date} style={styles.track}>
          {blocks
            .filter((block) => block.date === day.date)
            .map((block) => (
              <View
                key={block.from}
                style={[styles.block, { left: `${((block.from - from) / span) * 100}%`, width: `${Math.max(2, ((block.to - block.from) / span) * 100)}%` }]}
              />
            ))}
        </View>
      ))}
    </View>
  );
}

/** Per uur van de dag, van het eerste tot het laatste waarop je studeerde. */
function HoursPicture({ hours }: { hours: number[] }) {
  const used = hours.flatMap((seconds, hour) => (seconds > 0 ? [hour] : []));
  const from = Math.max(0, Math.min(used[0] ?? 8, 8));
  const to = Math.min(23, Math.max(used[used.length - 1] ?? 18, 18));
  const shown = hours.slice(from, to + 1);
  const best = Math.max(1, ...shown);
  return (
    <View style={styles.hours}>
      {shown.map((seconds, index) => (
        <View key={index} style={[styles.hour, { height: seconds > 0 ? Math.max(3, Math.round((seconds / best) * HOURS_HEIGHT)) : 2 }, seconds === 0 && styles.hourNone]} />
      ))}
    </View>
  );
}

/** De laatste drie keer: wanneer je begon en hoelang. */
function SittingsPicture({ sittings }: { sittings: AppStudySitting[] }) {
  return (
    <View style={styles.sittings}>
      {sittings
        .filter((sitting) => sitting.seconds > 0)
        .slice(-3)
        .reverse()
        .map((sitting) => (
          <View key={sitting.id} style={styles.sitting}>
            <Text style={styles.sittingText} numberOfLines={1}>
              {clockText(brussels(sitting.startedAt).minutes)}
            </Text>
            <Text style={styles.sittingText} numberOfLines={1}>
              {formatSpan(sitting.seconds)}
            </Text>
          </View>
        ))}
    </View>
  );
}

/** Een bolletje per dag: geel waar je je doel haalde, streepjes waar je vrij was. */
function GoalsPicture({ days, overview }: { days: AppStudyStats['days']; overview: AppStudyOverview }) {
  return (
    <View style={styles.dots}>
      {days.map((day) => {
        const off = overview.examDays?.includes(day.date) || overview.freeDays?.includes(day.date);
        return <View key={day.date} style={[styles.dot, off && styles.dotOff, day.goalMet && styles.dotMet]} />;
      })}
    </View>
  );
}

const RING = 80;
const RING_WIDTH = 11;

function Ring({ share }: { share: number }) {
  const radius = (RING - RING_WIDTH) / 2;
  const length = 2 * Math.PI * radius;
  return (
    <View style={styles.ring}>
      <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
        <Circle cx={RING / 2} cy={RING / 2} r={radius} fill="none" stroke={COLORS.surface} strokeWidth={RING_WIDTH} />
        <Circle
          cx={RING / 2}
          cy={RING / 2}
          r={radius}
          fill="none"
          stroke={COLORS.strong}
          strokeWidth={RING_WIDTH}
          strokeDasharray={`${length * Math.min(1, share)} ${length}`}
          transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
        />
      </Svg>
      <Text style={styles.ringText}>{percent(share, 1)}</Text>
    </View>
  );
}

function Number({ value, unit }: { value: string; unit: string }) {
  return (
    <View style={styles.number}>
      <Text style={styles.big} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.unit} numberOfLines={1}>
        {unit}
      </Text>
    </View>
  );
}

const HOURS_HEIGHT = PICTURE - 44;

const styles = StyleSheet.create({
  rows: { width: '100%', paddingHorizontal: 14, gap: 8 },
  course: { height: 14, borderRadius: 4 },
  timeline: { width: '100%', paddingHorizontal: 14, gap: 5 },
  track: { height: 7, borderRadius: 2, overflow: 'hidden', backgroundColor: COLORS.surface },
  block: { position: 'absolute', top: 0, height: 7, borderRadius: 2, backgroundColor: COLORS.strong },
  hours: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, width: '100%', height: HOURS_HEIGHT, paddingHorizontal: 14 },
  hour: { flex: 1, borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: COLORS.strong },
  hourNone: { backgroundColor: COLORS.line2 },
  sittings: { width: '100%', paddingHorizontal: 14, gap: 6 },
  sitting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 24, paddingHorizontal: 8, borderRadius: 6, backgroundColor: COLORS.surface },
  sittingText: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 16, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5, width: '100%', paddingHorizontal: 12 },
  dot: { flex: 1, maxWidth: 17, aspectRatio: 1, borderRadius: 9, borderWidth: 2, borderColor: COLORS.controlBorder },
  dotOff: { borderStyle: 'dashed' },
  dotMet: { borderStyle: 'solid', borderColor: COLORS.yellowDeep, backgroundColor: COLORS.yellowDeep },
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  ringText: { fontFamily: FONTS.bold, fontSize: 19, letterSpacing: -0.5, color: COLORS.strong },
  number: { alignItems: 'center', paddingHorizontal: 12 },
  big: { fontFamily: FONTS.bold, fontSize: 30, lineHeight: 36, letterSpacing: -1, color: COLORS.strong },
  unit: { ...TYPE.small, color: COLORS.muted },
});
