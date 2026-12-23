import { Image } from 'expo-image';
import { Check, ChevronRight } from 'lucide-react-native';
import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { AppPlanningExam } from '../api/contract';
import { addDays, daysBetween, dayNumber, mondayOf, shortDay } from '../planning/grid';
import { COLORS, FONTS, HEAD, RADIUS, SPACING } from '../theme/tokens';
import { IS_EN, t } from '../i18n';

/**
 * De examenlijn in de gele kop van Home (voorstel D uit
 * https://claude.ai/artifact/XfeHPrGnrnwffTkWG4wf5V, december 2026).
 *
 * Tussen half december en eind januari (en in juni en augustus) zijn er geen
 * evenementen van VTK, en stond de strook van de week er leeg. Dan staan je
 * examens er als haltes op een lijn: wat gedaan is, is ingekleurd, "JIJ" staat
 * waar je nu bent, de volgende is groter, en de laatste halte is VTK, dat terug
 * is. Daaronder het volgende examen als kaart. De examens komen uit je
 * blokkalender (Kalender › Planning › Blok); wie er nog geen invulde, krijgt
 * in de blok een knop naar daar.
 */

/** Zoveel dagen vooruit telt een examen nog mee voor deze blok. */
const AHEAD = 60;
/** Zo lang blijft een gedaan examen op de lijn staan. */
const BEHIND = 35;
/** Zo lang na je laatste examen staat de lijn er nog, helemaal ingekleurd. */
const AFTER = 10;
/** Zoveel haltes staan er hoogstens op één regel. */
const PER_ROW = 4;

/**
 * Wanneer er geblokt wordt, ook voor wie nog niets invulde: dan vraagt de kop
 * om je examens. Ruim genomen, want de data verschillen per richting: half
 * december tot begin februari, half mei tot half juli, en de tweede zit.
 */
const PERIODS: [string, string][] = [
  ['12-15', '02-07'],
  ['05-20', '07-10'],
  ['08-10', '09-15'],
];

export function inExamPeriod(today: string): boolean {
  const md = today.slice(5);
  return PERIODS.some(([from, to]) => (from <= to ? md >= from && md <= to : md >= from || md <= to));
}

export type ExamLineData =
  | { kind: 'empty' }
  | {
      kind: 'line';
      today: string;
      exams: AppPlanningExam[];
      /** Zoveel examens zijn voorbij (een examen van vandaag nog niet). */
      done: number;
      /** De eerste dag dat VTK weer iets doet, of `null`. */
      back: string | null;
    };

/**
 * Wat de kop toont wanneer er deze week niets van VTK is, of `null` wanneer
 * het geen examentijd is (dan blijft de lege week staan).
 *
 * `eventDays` zijn de dagen met een evenement in de komende twee maanden: de
 * eerste na je laatste examen is de eindhalte.
 */
export function examLineOf(exams: AppPlanningExam[] | undefined, today: string, eventDays: string[]): ExamLineData | null {
  const sorted = [...(exams ?? [])]
    .filter((exam) => exam.date >= addDays(today, -BEHIND) && exam.date <= addDays(today, AHEAD))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
  const done = sorted.filter((exam) => exam.date < today).length;
  const last = sorted.at(-1);
  const current = last !== undefined && (done < sorted.length || daysBetween(last.date, today) <= AFTER);
  if (!current) return inExamPeriod(today) && sorted.length === 0 ? { kind: 'empty' } : null;
  const back = [...eventDays].sort().find((day) => day > last.date) ?? null;
  return { kind: 'line', today, exams: sorted, done, back };
}

/** "vandaag", "morgen", "maandag", of "ma 18 jan" voor wat verder ligt. */
function whenShort(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return t('vandaag', 'today');
  if (days === 1) return t('morgen', 'tomorrow');
  if (days > 1 && days < 7) return weekdayLong(date);
  return shortDay(date);
}

const WEEKDAYS_LONG = IS_EN
  ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  : ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const MONTHS_LONG = IS_EN
  ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  : ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

function weekdayLong(date: string): string {
  return WEEKDAYS_LONG[daysBetween(mondayOf(date), date)];
}

/** "Maandag 18 januari". */
function longDay(date: string): string {
  const label = `${weekdayLong(date)} ${dayNumber(date)} ${MONTHS_LONG[Number(date.slice(5, 7)) - 1]}`;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function distance(date: string, today: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return t('vandaag', 'today');
  if (days === 1) return t('morgen', 'tomorrow');
  return t(`over ${days} dagen`, `in ${days} days`);
}

/* De maten van de lijn, zoals in het voorstel: haltes op 90 punten onder elkaar. */
const TOP = 20;
const ROW_GAP = 90;
const RADIUS_TURN = ROW_GAP / 2;
const EDGE = 24;
const LABEL_TOP = 20;
const LABEL_HEIGHT = 34;
const STROKE = 10;

type Stop = { x: number; y: number; row: number };

/**
 * Waar elke halte staat. De lijn loopt als een S: de eerste regel van links
 * naar rechts, met een bocht naar de volgende, die van rechts naar links loopt.
 * De eerste regel heeft een halte aan beide uiteinden; elke volgende begint na
 * de bocht en eindigt aan de overkant.
 */
function layout(count: number, width: number) {
  const rows = count <= PER_ROW ? 1 : Math.ceil(count / PER_ROW);
  // Bij drie regels is er links ook een bocht, en die heeft plaats nodig.
  const left = rows > 2 ? RADIUS_TURN + 6 : EDGE;
  const right = width - (rows > 1 ? RADIUS_TURN + 6 : EDGE);
  const base = Math.floor(count / rows);
  const extra = count % rows;
  const stops: Stop[] = [];
  const steps: number[] = [];
  for (let row = 0; row < rows; row++) {
    const m = base + (row < extra ? 1 : 0);
    const y = TOP + row * ROW_GAP;
    const ltr = row % 2 === 0;
    const from = ltr ? left : right;
    const to = ltr ? right : left;
    for (let j = 0; j < m; j++) {
      const f = row === 0 ? (m === 1 ? 0 : j / (m - 1)) : (j + 1) / m;
      stops.push({ x: from + (to - from) * f, y, row });
    }
    steps.push(Math.abs(to - from) / Math.max(1, row === 0 ? m - 1 : m));
  }
  return { rows, left, right, stops, step: Math.min(...steps) };
}

/** Het pad van het begin tot `x` op regel `row`. */
function pathTo(row: number, x: number, left: number, right: number, start: number): string {
  let d = `M${start} ${TOP}`;
  for (let r = 0; r < row; r++) {
    const y = TOP + r * ROW_GAP;
    const ltr = r % 2 === 0;
    const end = ltr ? right : left;
    d += ` H${end} A${RADIUS_TURN} ${RADIUS_TURN} 0 0 ${ltr ? 1 : 0} ${end} ${y + ROW_GAP}`;
  }
  return `${d} H${x}`;
}

export function ExamLine({
  data,
  width,
  onOpenBlok,
}: {
  data: ExamLineData;
  /** De breedte binnen de kop. */
  width: number;
  /** Kalender › Planning › Blok, waar je examens invult. */
  onOpenBlok: () => void;
}) {
  if (data.kind === 'empty') {
    return (
      <View style={styles.wrap}>
        <Text accessibilityRole="header" style={styles.title}>
          {t('Je examens', 'Your exams')}
        </Text>
        <View style={styles.empty}>
          <Text style={styles.emptyText}>
            {t(
              'Zet je examens in je blokkalender, dan staan ze hier als lijn tot VTK terug is.',
              'Add your exams to your exam calendar and they show up here as a line until VTK is back.',
            )}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onOpenBlok}
            style={({ pressed }) => [styles.emptyButton, pressed && styles.pressed]}
          >
            <Text style={styles.emptyButtonText}>{t('Examens invullen', 'Add exams')}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const { exams, done, today, back } = data;
  const next = exams[done] ?? null;
  const count = exams.length + 1;
  const { rows, left, right, stops, step } = layout(count, width);
  const height = TOP + (rows - 1) * ROW_GAP + LABEL_TOP + LABEL_HEIGHT;
  const start = stops[0].x;
  const last = stops[count - 1];
  const track = pathTo(last.row, last.x, left, right, start);

  // "JIJ" staat tussen het laatste gedane examen en het volgende (of de eindhalte).
  let you: { x: number; y: number; row: number } | null = null;
  if (done > 0) {
    const target = stops[done];
    const previous = stops[done - 1];
    const from = previous.row === target.row ? previous.x : target.row % 2 === 0 ? left : right;
    you = { x: (from + target.x) / 2, y: target.y, row: target.row };
  }
  const progress = you ? pathTo(you.row, you.x, left, right, start) : null;
  const labelWidth = Math.min(Math.max(step - 6, 60), 104);
  const end = back ?? addDays(exams[exams.length - 1].date, 1);

  const summary = next
    ? t(
        `Volgende examen: ${next.subjectLabel}, ${whenShort(next.date, today)}`,
        `Next exam: ${next.subjectLabel}, ${whenShort(next.date, today)}`,
      )
    : back
      ? t(`Alles gedaan. VTK is terug ${whenShort(back, today)}.`, `All done. VTK is back ${whenShort(back, today)}.`)
      : t('Alles gedaan.', 'All done.');

  const a11y = [
    exams
      .map((exam, i) =>
        i < done
          ? t(`${exam.subjectLabel}, gedaan`, `${exam.subjectLabel}, done`)
          : `${exam.subjectLabel}, ${shortDay(exam.date)}`,
      )
      .join('; '),
    back ? t(`VTK is terug op ${shortDay(back)}`, `VTK is back on ${shortDay(back)}`) : null,
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={styles.title}>
          {t('Je examenlijn', 'Your exam line')}
        </Text>
        <Text style={styles.summary} numberOfLines={2}>
          {summary}
        </Text>
      </View>

      <View style={{ width, height }} accessible accessibilityLabel={a11y}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Path d={track} stroke={HEAD.line} strokeWidth={STROKE} strokeLinecap="round" fill="none" />
          {progress ? (
            <Path d={progress} stroke={HEAD.selected} strokeWidth={STROKE} strokeLinecap="round" fill="none" />
          ) : null}
        </Svg>

        {stops.map((stop, i) => {
          const isEnd = i === count - 1;
          const exam = exams[i];
          const isDone = !isEnd && i < done;
          const isNext = !isEnd && i === done;
          const labelLeft = Math.min(Math.max(stop.x - labelWidth / 2, -SPACING.sm), width + SPACING.sm - labelWidth);
          return (
            <Fragment key={isEnd ? 'vtk' : exam.id}>
              {isEnd ? (
                <View style={[styles.endStop, { left: stop.x - 18, top: stop.y - 16 }]}>
                  <Image
                    source={require('../../assets/vtk-logo.png')}
                    style={styles.endLogo}
                    contentFit="contain"
                    tintColor={HEAD.onSelectedAccent}
                  />
                </View>
              ) : isDone ? (
                <View style={[styles.doneStop, { left: stop.x - 10, top: stop.y - 10 }]}>
                  <Check color={HEAD.onSelectedAccent} size={12} strokeWidth={3.5} />
                </View>
              ) : isNext ? (
                <View style={[styles.nextStop, { left: stop.x - 14, top: stop.y - 14 }]}>
                  <View style={styles.nextDot} />
                </View>
              ) : (
                <View style={[styles.stop, { left: stop.x - 9, top: stop.y - 9 }]} />
              )}
              <View style={[styles.label, { left: labelLeft, top: stop.y + LABEL_TOP, width: labelWidth }]}>
                <Text
                  style={[styles.labelName, isNext && styles.labelNameNext, isDone && styles.labelDone]}
                  numberOfLines={1}
                >
                  {isEnd ? (back ? t('Terug', 'Back') : t('Vrij', 'Free')) : exam.subjectLabel}
                </Text>
                <Text style={[styles.labelDay, isNext && styles.labelDayNext, isDone && styles.labelDone]} numberOfLines={1}>
                  {shortDay(isEnd ? end : exam.date).split(' ').slice(0, 2).join(' ')}
                </Text>
              </View>
            </Fragment>
          );
        })}

        {you ? (
          <View style={[styles.you, { left: you.x - 18, top: you.y - 10 }]}>
            <Text style={styles.youText}>{t('JIJ', 'YOU')}</Text>
          </View>
        ) : null}
      </View>

      {next ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('Opent je blokkalender', 'Opens your exam calendar')}
          onPress={onOpenBlok}
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        >
          <View style={styles.cardText}>
            <Text style={styles.cardWhen}>
              {`${longDay(next.date)} · ${distance(next.date, today)}`}
            </Text>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {next.subjectLabel}
            </Text>
            <Text style={styles.cardMeta}>
              {next.time ? t(`Om ${next.time}`, `At ${next.time}`) : t('Nog geen uur ingevuld', 'No time set yet')}
            </Text>
          </View>
          <View style={styles.cardButton}>
            <ChevronRight color={COLORS.onYellow} size={20} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACING.lg },
  head: { gap: 4 },
  title: { fontFamily: FONTS.bold, fontSize: 34, lineHeight: 38, letterSpacing: -1.3, color: HEAD.title },
  summary: { fontFamily: FONTS.medium, fontSize: 14, color: HEAD.ink },
  pressed: { opacity: 0.7 },

  stop: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    borderColor: HEAD.selected,
    backgroundColor: HEAD.raised,
  },
  doneStop: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: HEAD.selected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextStop: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 4,
    borderColor: HEAD.selected,
    backgroundColor: HEAD.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: HEAD.selected },
  endStop: {
    position: 'absolute',
    width: 36,
    height: 32,
    borderRadius: 9,
    backgroundColor: HEAD.selected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  endLogo: { width: 24, height: 14 },
  you: {
    position: 'absolute',
    width: 36,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: HEAD.selected,
    backgroundColor: HEAD.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Op het witte vlak van de pil: `COLORS.strong`, want `HEAD.ink` is in het navy thema wit.
  youText: { fontFamily: FONTS.bold, fontSize: 10, letterSpacing: 0.6, color: COLORS.strong },

  label: { position: 'absolute', alignItems: 'center' },
  labelName: { fontFamily: FONTS.bold, fontSize: 11, color: HEAD.ink },
  labelNameNext: { fontSize: 12 },
  labelDay: { fontFamily: FONTS.regular, fontSize: 11, color: HEAD.ink },
  labelDayNext: { fontFamily: FONTS.semibold },
  labelDone: { opacity: 0.55 },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
  },
  cardPressed: { opacity: 0.92 },
  cardText: { flex: 1, gap: 2 },
  cardWhen: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.strong },
  cardTitle: { fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.ink },
  cardMeta: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted },
  cardButton: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },

  empty: {
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: HEAD.line,
  },
  emptyText: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20, color: HEAD.ink },
  emptyButton: {
    alignSelf: 'flex-start',
    height: 44,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: HEAD.button,
    justifyContent: 'center',
  },
  emptyButtonText: { fontFamily: FONTS.bold, fontSize: 15, color: HEAD.onButton },
});
