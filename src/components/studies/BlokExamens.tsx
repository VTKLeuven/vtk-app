import { Check, ChevronLeft, ChevronRight, MessageCircle, PencilLine, Plus } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Text, TextInput, View } from 'react-native';

import type { AppStudyExam, AppStudyGroup, AppStudyGroupExams, AppStudyMemberState } from '../../api/contract';
import { STUDY_EXAM_MESSAGE_MAX } from '../../api/contract';
import { fetchStudyGroupExams, wishExamLuck } from '../../api/endpoints';
import { useResource } from '../../api/useResource';
import {
  examDayLabel,
  examLine,
  examStarted,
  examWhen,
  firstName,
  personColors,
  shortTime,
  weeksBetween,
  WISH_SUGGESTIONS,
  wishProblem,
} from '../../exams';
import { LANG, t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { getPref, setPref } from '../../storage';
import { addDays, dayNumber, daysBetween, mondayOf, monthSpan, shortDay, weekdayShort } from '../../planning/grid';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { MarqueeText } from '../MarqueeText';
import { Sheet } from '../planning/PlanningSheets';
import { Button, SectionHeading } from '../ui';
import { MemberAvatar } from './blokArt';
import { InfoButton } from './InfoButton';

/**
 * De examens van een groep (december 2026) als agenda, gekozen uit
 * https://claude.ai/artifact/3kkSJ9QvqDKwiKHxFRUU77 (de eerste versies vond de gebruiker
 * onoverzichtelijk: zeven weken lege vakjes, afgekapte namen, twee rijen keuzes):
 *
 * - een gewone groep: Maand (1), de maand zoals de agenda van je gsm, met per examen een
 *   bolletje in de kleur van wie en de gekozen dag eronder; of Week (11), een weekstrook om
 *   door te vegen met de hele week eronder als agenda. De keuze blijft op het toestel.
 * - de praesidiumgroep (tachtig mensen): enkel de maand (13), met per dag hoeveel examens.
 *   Een tik opent een blad met die dag per post, je eigen post eerst. Iedereen (standaard)
 *   of Mijn post kies je in de kop.
 *
 * De kalender opent op de maand van de examenperiode, niet op die van vandaag.
 *
 * Het klavertje is de enige emoji in de app, op uitdrukkelijke vraag (regel 6 in AGENTS.md).
 */

type ExamView = 'maand' | 'week';
type Scope = 'post' | 'all';
const VIEW_PREF = 'examens-weergave';

export function GroupExams({ group }: { group: AppStudyGroup }) {
  const router = useTabRouter();
  const resource = useResource<AppStudyGroupExams>(
    'studiegroep-examens',
    () => fetchStudyGroupExams(group.id, LANG),
    group.id,
  );
  const data = resource.data;
  const praesidium = group.kind === 'praesidium';
  const [selected, setSelected] = useState<string | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const [sheetDay, setSheetDay] = useState<string | null>(null);
  const [wished, setWished] = useState<Set<string>>(new Set());
  const [scope, setScope] = useState<Scope>('all');
  const [view, setViewState] = useState<ExamView>(() => (getPref(VIEW_PREF) === 'week' ? 'week' : 'maand'));
  const setView = (next: ExamView) => {
    setViewState(next);
    setPref(VIEW_PREF, next);
  };

  const memberOf = useMemo(() => new Map(group.members.map((member) => [member.userId, member])), [group.members]);
  const colorOf = useMemo(() => personColors(group.members), [group.members]);
  const me = group.members.find((member) => member.isYou);
  const myPosts = useMemo(() => postsOf(me), [me]);

  const exams = useMemo(() => {
    const all = (data?.exams ?? [])
      .filter((exam) => memberOf.has(exam.userId))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99'));
    if (!praesidium || scope === 'all') return all;
    // Mijn post: wie een post met je deelt, en jezelf.
    return all.filter((exam) => {
      const member = memberOf.get(exam.userId);
      return member?.isYou || postsOf(member).some((post) => myPosts.includes(post));
    });
  }, [data, memberOf, praesidium, scope, myPosts]);

  const openPlanning = () =>
    router.push({ pathname: '/kalender', params: { tab: 'planning', blok: '1', n: String(Date.now()) } });

  const toggle = praesidium ? (
    <ViewToggle
      value={scope}
      options={[
        { value: 'all', label: t(`Iedereen (${group.members.length})`, `Everyone (${group.members.length})`) },
        { value: 'post', label: t('Mijn post', 'My post') },
      ]}
      onChange={setScope}
    />
  ) : (
    <ViewToggle
      value={view}
      options={[
        { value: 'maand', label: t('Maand', 'Month') },
        { value: 'week', label: t('Week', 'Week') },
      ]}
      onChange={setView}
    />
  );
  const info = (
    <InfoButton
      title={t('Examens in de groep', 'Exams in the group')}
      text={t(
        'Je examens vul je in onder Kalender › Planning › Blok. Je groepen zien er het vak, de dag en het uur van, je taken niet; daar zet je het delen ook uit. Een examendag telt niet mee voor je dagdoel en breekt je reeks niet. Wie examen heeft, kan je één keer succes wensen, tot het examen begint: met één tik, of met een eigen berichtje.',
        'You add your exams under Calendar › Planning › Exams. Your groups see the course, the day and the time, not your tasks; that is also where you stop sharing them. An exam day does not count towards your daily goal and does not break your streak. You can wish someone luck once per exam until it starts: with one tap, or with a message of your own.',
      )}
    />
  );
  // Naar je eigen examens: een klein rond knopje naast de pillen, niet als rij onder de kalender.
  const own = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('Je eigen examens', 'Your own exams')}
      hitSlop={6}
      onPress={openPlanning}
      style={({ pressed }) => [styles.ownButton, pressed && styles.pressed]}
    >
      <PencilLine color={COLORS.strong} size={15} />
    </Pressable>
  );
  const heading = <SectionHeading after={info} right={<View style={styles.headRight}>{own}{toggle}</View>}>{t('Examens', 'Exams')}</SectionHeading>;

  if (!data) {
    return (
      <>
        {heading}
        <View style={styles.loading}>
          {resource.error ? (
            <Text style={styles.hint}>{t('De examens konden niet geladen worden.', 'The exams could not be loaded.')}</Text>
          ) : (
            <ActivityIndicator color={COLORS.muted} />
          )}
        </View>
      </>
    );
  }

  const today = data.today;
  const markWished = (id: string) => setWished((previous) => new Set(previous).add(id));
  const withWish = (exam: AppStudyExam): AppStudyExam => (wished.has(exam.id) ? { ...exam, wished: true } : exam);
  const byDay = groupByDay(exams);
  // Zonder keuze: de maand van de examenperiode, en daarin de eerstvolgende dag met een examen.
  const startMonth = examPeriodMonth(exams, today);
  const upcoming =
    exams.find((exam) => exam.date >= today && monthOf(exam.date) === startMonth)?.date ??
    exams.find((exam) => exam.date >= today)?.date ??
    today;
  const day = selected ?? upcoming;
  const firstDay = exams.length > 0 && exams[0].date < today ? exams[0].date : today;
  const lastDay = exams.length > 0 && exams[exams.length - 1].date > today ? exams[exams.length - 1].date : today;
  const shownMonth = month ?? (selected ? monthOf(selected) : startMonth);
  const pick = (date: string) => {
    setSelected(date);
    setMonth(monthOf(date));
  };

  return (
    <>
      {heading}
      {exams.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('Nog geen examens', 'No exams yet')}</Text>
          <Text style={styles.hint}>
            {data.shareExams
              ? t(
                  'Wie zijn examens invult onder Planning › Blok, staat hier met zijn kleur in de kalender.',
                  'Anyone who adds their exams under Planning › Exams shows up here in their colour.',
                )
              : t(
                  'Je deelt je examens niet met je groepen. Dat zet je aan onder Planning › Blok.',
                  'You are not sharing your exams with your groups. Turn it on under Planning › Exams.',
                )}
          </Text>
          <Button label={t('Naar je examens', 'Go to your exams')} variant="ghost" onPress={openPlanning} />
        </View>
      ) : praesidium ? (
        <>
          <MonthCalendar
            month={shownMonth}
            first={firstDay}
            last={lastDay}
            today={today}
            selected={sheetDay}
            byDay={byDay}
            counts
            memberOf={memberOf}
            colorOf={colorOf}
            onMonth={setMonth}
            onSelect={setSheetDay}
          />
          {sheetDay ? (
            <DaySheet
              exams={(byDay.get(sheetDay) ?? []).map(withWish)}
              day={sheetDay}
              today={today}
              memberOf={memberOf}
              myPosts={myPosts}
              onWished={markWished}
              onClose={() => setSheetDay(null)}
            />
          ) : null}
        </>
      ) : view === 'week' ? (
        <WeekAgenda
          key={mondayOf(day)}
          first={firstDay}
          last={lastDay}
          today={today}
          selected={day}
          byDay={byDay}
          memberOf={memberOf}
          colorOf={colorOf}
          withWish={withWish}
          onSelect={setSelected}
          onWished={markWished}
        />
      ) : (
        <>
          <MonthCalendar
            month={shownMonth}
            first={firstDay}
            last={lastDay}
            today={today}
            selected={day}
            byDay={byDay}
            counts={false}
            memberOf={memberOf}
            colorOf={colorOf}
            onMonth={setMonth}
            onSelect={pick}
          />
          <DayCard
            exams={(byDay.get(day) ?? []).map(withWish)}
            day={day}
            today={today}
            memberOf={memberOf}
            colorOf={colorOf}
            onWished={markWished}
          />
        </>
      )}
      {!data.shareExams && exams.length > 0 ? (
        <Text style={styles.hint}>
          {t('Je deelt je eigen examens niet; dat zet je aan onder Planning › Blok.', 'You are not sharing your own exams; turn it on under Planning › Exams.')}
        </Text>
      ) : null}
    </>
  );
}

/** Twee kleine pillen in de kop: de weergave of wie, zonder een extra balk die het scherm langer maakt. */
function ViewToggle<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (next: T) => void }) {
  return (
    <View style={styles.toggle}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => onChange(option.value)}
            style={[styles.toggleItem, active && styles.toggleActive]}
          >
            <Text style={[styles.toggleText, active && styles.toggleTextActive]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function postsOf(member: AppStudyMemberState | undefined): string[] {
  return member?.post ? member.post.split(' · ') : [];
}

function nameOf(member: AppStudyMemberState | undefined): string {
  if (!member) return t('Iemand', 'Someone');
  return member.isYou ? t('Jij', 'You') : firstName(member.name);
}

/** De examens per dag. */
function groupByDay(exams: AppStudyExam[]): Map<string, AppStudyExam[]> {
  const map = new Map<string, AppStudyExam[]>();
  for (const exam of exams) {
    const list = map.get(exam.date);
    if (list) list.push(exam);
    else map.set(exam.date, [exam]);
  }
  return map;
}

/** "2027-01-01" voor elke dag in januari 2027. */
function monthOf(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/**
 * De maand die de kalender eerst toont: die van de examenperiode (januari van oktober tot
 * januari, juni van maart tot juni), en niet de maand van vandaag, waar meestal maar een
 * enkel examen in valt. Heeft niemand dan examen, of is het een andere tijd van het jaar,
 * dan de drukste maand vanaf vandaag.
 */
function examPeriodMonth(exams: AppStudyExam[], today: string): string {
  const [year, number] = today.split('-').map(Number);
  const period = number >= 10 ? `${year + 1}-01-01` : number === 1 ? `${year}-01-01` : number >= 3 && number <= 6 ? `${year}-06-01` : null;
  const ahead = exams.filter((exam) => exam.date >= today);
  if (period && ahead.some((exam) => monthOf(exam.date) === period)) return period;
  const counts = new Map<string, number>();
  for (const exam of ahead) counts.set(monthOf(exam.date), (counts.get(monthOf(exam.date)) ?? 0) + 1);
  let best = monthOf(today);
  let most = 0;
  for (const [key, count] of counts) {
    if (count > most || (count === most && key < best)) {
      best = key;
      most = count;
    }
  }
  return best;
}

function addMonths(month: string, count: number): string {
  const [year, number] = month.split('-').map(Number);
  return new Date(Date.UTC(year, number - 1 + count, 1, 12)).toISOString().slice(0, 10);
}

function dayList(list: AppStudyExam[], memberOf: Map<string, AppStudyMemberState>): string {
  return list.length === 0 ? t('geen examens', 'no exams') : list.map((exam) => `${nameOf(memberOf.get(exam.userId))}: ${examLine(exam)}`).join(', ');
}

/** Hoe druk een dag is in de praesidiumgroep: lichtgeel, geel, en donker vanaf vier. */
function heatStyle(count: number) {
  if (count >= 4) return { box: { backgroundColor: COLORS.band }, text: { color: COLORS.yellow } };
  if (count >= 2) return { box: { backgroundColor: COLORS.yellow }, text: { color: COLORS.onYellow } };
  return { box: { backgroundColor: COLORS.lowBg }, text: { color: COLORS.lowInk } };
}

// -----------------------------------------------------------------------------
// De maand
// -----------------------------------------------------------------------------

/**
 * De maand zoals in een agenda: maandag tot zondag, de dagen van de maanden ernaast
 * gedimd. Met `counts` per dag hoeveel examens (de praesidiumgroep), anders per examen een
 * bolletje in de kleur van wie. Bladeren kan van de maand van het eerste examen (of
 * vandaag) tot die van het laatste.
 */
function MonthCalendar({
  month,
  first,
  last,
  today,
  selected,
  byDay,
  counts,
  memberOf,
  colorOf,
  onMonth,
  onSelect,
}: {
  month: string;
  first: string;
  last: string;
  today: string;
  selected: string | null;
  byDay: Map<string, AppStudyExam[]>;
  counts: boolean;
  memberOf: Map<string, AppStudyMemberState>;
  colorOf: Map<string, string>;
  onMonth: (month: string) => void;
  onSelect: (day: string) => void;
}) {
  const end = addDays(addMonths(month, 1), -1);
  const weeks = weeksBetween(month, end, mondayOf);
  const canPrev = month > monthOf(first);
  const canNext = month < monthOf(last);
  const total = counts ? [...byDay.entries()].filter(([date]) => date >= month && date <= end).reduce((sum, [, list]) => sum + list.length, 0) : 0;
  const people = counts
    ? []
    : [...new Set([...byDay.entries()].filter(([date]) => date >= month && date <= end).flatMap(([, list]) => list.map((exam) => exam.userId)))];

  return (
    <View style={[styles.card, styles.calendar]}>
      <View style={styles.monthHead}>
        <Text style={styles.monthTitle}>{monthSpan(month, end)}</Text>
        {counts ? <Text style={styles.monthCount}>{total === 1 ? t('1 examen', '1 exam') : t(`${total} examens`, `${total} exams`)}</Text> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Vorige maand', 'Previous month')}
          disabled={!canPrev}
          hitSlop={6}
          onPress={() => onMonth(addMonths(month, -1))}
          style={[styles.arrow, !canPrev && styles.disabled]}
        >
          <ChevronLeft color={COLORS.strong} size={18} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Volgende maand', 'Next month')}
          disabled={!canNext}
          hitSlop={6}
          onPress={() => onMonth(addMonths(month, 1))}
          style={[styles.arrow, !canNext && styles.disabled]}
        >
          <ChevronRight color={COLORS.strong} size={18} />
        </Pressable>
      </View>
      <View style={styles.weekRow}>
        {weeks[0].map((date) => (
          <Text key={date} style={styles.weekday}>
            {weekdayShort(date).toUpperCase()}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={styles.weekRow}>
          {week.map((date) => {
            const list = byDay.get(date) ?? [];
            const inMonth = date >= month && date <= end;
            const isSelected = date === selected;
            const isToday = date === today;
            const heat = heatStyle(list.length);
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={`${examDayLabel(date, today)}, ${dayList(list, memberOf)}`}
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelect(date)}
                style={[counts ? styles.countCell : styles.dotCell, counts && isSelected && styles.countCellSelected]}
              >
                {counts ? (
                  <>
                    <Text style={[styles.countDay, !inMonth && styles.outside, isToday && styles.todayText]}>{dayNumber(date)}</Text>
                    {list.length > 0 ? (
                      <View style={[styles.badge, heat.box, !inMonth && styles.outsideBadge]}>
                        <Text style={[styles.badgeText, heat.text]}>{list.length}</Text>
                      </View>
                    ) : (
                      <View style={styles.badgeGap} />
                    )}
                  </>
                ) : (
                  <>
                    <View style={[styles.dayCircle, isToday && styles.dayCircleToday, isSelected && styles.dayCircleSelected]}>
                      <Text
                        style={[
                          styles.dayText,
                          list.length > 0 && styles.dayTextBold,
                          !inMonth && styles.outside,
                          isSelected && styles.dayTextSelected,
                        ]}
                      >
                        {dayNumber(date)}
                      </Text>
                    </View>
                    <View style={styles.dots}>
                      {list.slice(0, 3).map((exam) => (
                        <View key={exam.id} style={[styles.dot, { backgroundColor: colorOf.get(exam.userId) ?? COLORS.muted }, !inMonth && styles.outsideBadge]} />
                      ))}
                      {list.length > 3 ? <Text style={styles.dotMore}>+</Text> : null}
                    </View>
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
      {people.length > 0 ? (
        <View style={styles.legend}>
          {people.map((userId) => (
            <View key={userId} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colorOf.get(userId) ?? COLORS.muted }]} />
              <Text style={styles.legendText}>{nameOf(memberOf.get(userId))}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Onder de maand: de gekozen dag, elk examen op zijn uur. */
function DayCard({
  exams,
  day,
  today,
  memberOf,
  colorOf,
  onWished,
}: {
  exams: AppStudyExam[];
  day: string;
  today: string;
  memberOf: Map<string, AppStudyMemberState>;
  colorOf: Map<string, string>;
  onWished: (id: string) => void;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.listHead}>
        <Text style={styles.cardTitle}>{examDayLabel(day, today)}</Text>
        {exams.length > 0 ? (
          <Text style={styles.rowDetail}>{exams.length === 1 ? t('1 examen', '1 exam') : t(`${exams.length} examens`, `${exams.length} exams`)}</Text>
        ) : null}
      </View>
      {exams.length === 0 ? <Text style={styles.hint}>{t('Niemand heeft die dag examen.', 'Nobody has an exam that day.')}</Text> : null}
      {exams.map((exam) => (
        <EventRow key={exam.id} exam={exam} member={memberOf.get(exam.userId)} color={colorOf.get(exam.userId)} today={today} boxed onWished={onWished} />
      ))}
    </View>
  );
}

/**
 * Een examen als afspraak: het uur links, het vak en wie, en rechts succes wensen.
 * `boxed`: in een vlak in de kleur van wie (de maand); anders met een lijntje (de week).
 */
function EventRow({
  exam,
  member,
  color,
  today,
  boxed,
  onWished,
}: {
  exam: AppStudyExam;
  member: AppStudyMemberState | undefined;
  color: string | undefined;
  today: string;
  boxed: boolean;
  onWished: (id: string) => void;
}) {
  const tint = color ?? COLORS.muted;
  return (
    <View style={styles.event}>
      <Text style={styles.eventTime}>{exam.time ? shortTime(exam.time) : t('dag', 'day')}</Text>
      {boxed ? null : <View style={[styles.eventLine, { backgroundColor: tint }]} />}
      <View style={[styles.eventBody, boxed && styles.eventBox, boxed && { backgroundColor: `${tint}1F` }]}>
        <Text style={styles.rowName}>{exam.subject}</Text>
        <Text style={styles.rowDetail} numberOfLines={1}>
          {nameOf(member)}
        </Text>
        <View style={styles.eventStatus}>
          <ExamStatus exam={exam} name={nameOf(member)} today={today} onWished={onWished} />
        </View>
      </View>
    </View>
  );
}

// -----------------------------------------------------------------------------
// De week
// -----------------------------------------------------------------------------

/**
 * Bovenaan een week als strook (met een bolletje per examen), eronder de hele week als
 * agenda. Dagen zonder examen na elkaar worden één regel.
 */
function WeekAgenda({
  first,
  last,
  today,
  selected,
  byDay,
  memberOf,
  colorOf,
  withWish,
  onSelect,
  onWished,
}: {
  first: string;
  last: string;
  today: string;
  selected: string;
  byDay: Map<string, AppStudyExam[]>;
  memberOf: Map<string, AppStudyMemberState>;
  colorOf: Map<string, string>;
  withWish: (exam: AppStudyExam) => AppStudyExam;
  onSelect: (day: string) => void;
  onWished: (id: string) => void;
}) {
  // Elke week van het eerste tot het laatste examen is een pagina in de strook: je veegt
  // erdoor, en de agenda eronder volgt de week die in beeld staat.
  const mondays = useMemo(() => {
    const list: string[] = [];
    for (let start = mondayOf(first); start <= mondayOf(last); start = addDays(start, 7)) list.push(start);
    return list;
  }, [first, last]);
  const [index, setIndex] = useState(() => Math.max(0, mondays.indexOf(mondayOf(selected))));
  const [width, setWidth] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const monday = mondays[Math.min(index, mondays.length - 1)];
  const week = Array.from({ length: 7 }, (_, day) => addDays(monday, day));
  const canPrev = index > 0;
  const canNext = index < mondays.length - 1;
  const go = (next: number) => {
    setIndex(next);
    scroller.current?.scrollTo({ x: next * width, animated: true });
  };

  // De dagen van de week, met lege dagen na elkaar samen.
  const parts: { from: string; to: string; list: AppStudyExam[] }[] = [];
  for (const date of week) {
    const list = byDay.get(date) ?? [];
    const previous = parts[parts.length - 1];
    if (list.length === 0 && previous && previous.list.length === 0) previous.to = date;
    else parts.push({ from: date, to: date, list });
  }

  return (
    <View style={[styles.card, styles.weekCard]}>
      <View style={styles.strip}>
        <View style={styles.monthHead}>
          <Text style={styles.monthTitle}>{monthSpan(week[0], week[6])}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Vorige week', 'Previous week')}
            disabled={!canPrev}
            hitSlop={6}
            onPress={() => go(index - 1)}
            style={[styles.arrow, !canPrev && styles.disabled]}
          >
            <ChevronLeft color={COLORS.strong} size={18} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Volgende week', 'Next week')}
            disabled={!canNext}
            hitSlop={6}
            onPress={() => go(index + 1)}
            style={[styles.arrow, !canNext && styles.disabled]}
          >
            <ChevronRight color={COLORS.strong} size={18} />
          </Pressable>
        </View>
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onLayout={(event) => {
            const next = event.nativeEvent.layout.width;
            if (next === width) return;
            setWidth(next);
            requestAnimationFrame(() => scroller.current?.scrollTo({ x: index * next, animated: false }));
          }}
          onMomentumScrollEnd={(event) => {
            if (width > 0) setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
          }}
        >
          {width > 0
            ? mondays.map((start) => (
              <View key={start} style={[styles.weekRow, { width }]}>
                {Array.from({ length: 7 }, (_, day) => addDays(start, day)).map((date) => {
                  const list = byDay.get(date) ?? [];
                  const isSelected = date === selected;
                  return (
                    <Pressable
                      key={date}
                      accessibilityRole="button"
                      accessibilityLabel={`${examDayLabel(date, today)}, ${dayList(list, memberOf)}`}
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => onSelect(date)}
                      style={styles.stripDay}
                    >
                      <Text style={styles.weekday}>{weekdayShort(date).toUpperCase()}</Text>
                      <View style={[styles.dayCircle, date === today && styles.dayCircleToday, isSelected && styles.dayCircleSelected]}>
                        <Text style={[styles.dayText, styles.dayTextBold, isSelected && styles.dayTextSelected]}>{dayNumber(date)}</Text>
                      </View>
                      <View style={styles.dots}>
                        {list.slice(0, 3).map((exam) => (
                          <View key={exam.id} style={[styles.dot, { backgroundColor: colorOf.get(exam.userId) ?? COLORS.muted }]} />
                        ))}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              ))
            : null}
        </ScrollView>
      </View>
      <View style={styles.agenda}>
        {parts.map((part) =>
          part.list.length === 0 ? (
            <Text key={part.from} style={styles.emptyDays}>
              {part.from === part.to
                ? t(`${shortDay(part.from)} · geen examens`, `${shortDay(part.from)} · no exams`)
                : t(
                    `${weekdayShort(part.from)} ${dayNumber(part.from)} tot ${shortDay(part.to)} · geen examens`,
                    `${weekdayShort(part.from)} ${dayNumber(part.from)} to ${shortDay(part.to)} · no exams`,
                  )}
            </Text>
          ) : (
            <View key={part.from} style={styles.agendaDay}>
              <Text style={[styles.agendaTitle, part.from === selected && styles.agendaTitleSelected]}>{examDayLabel(part.from, today)}</Text>
              {part.list.map((exam) => (
                <EventRow
                  key={exam.id}
                  exam={withWish(exam)}
                  member={memberOf.get(exam.userId)}
                  color={colorOf.get(exam.userId)}
                  today={today}
                  boxed={false}
                  onWished={onWished}
                />
              ))}
            </View>
          ),
        )}
      </View>
    </View>
  );
}

// -----------------------------------------------------------------------------
// De praesidiumgroep: één dag, per post, in een blad
// -----------------------------------------------------------------------------

function DaySheet({
  exams,
  day,
  today,
  memberOf,
  myPosts,
  onWished,
  onClose,
}: {
  exams: AppStudyExam[];
  day: string;
  today: string;
  memberOf: Map<string, AppStudyMemberState>;
  myPosts: string[];
  onWished: (id: string) => void;
  onClose: () => void;
}) {
  const groups = useMemo(() => {
    const map = new Map<string, AppStudyExam[]>();
    for (const exam of exams) {
      const posts = postsOf(memberOf.get(exam.userId));
      const post = posts.find((name) => myPosts.includes(name)) ?? posts[0] ?? t('Zonder post', 'No post');
      const list = map.get(post);
      if (list) list.push(exam);
      else map.set(post, [exam]);
    }
    // Je eigen post eerst, dan de drukste.
    return [...map.entries()].sort(
      ([a, x], [b, y]) => Number(myPosts.includes(b)) - Number(myPosts.includes(a)) || y.length - x.length || a.localeCompare(b),
    );
  }, [exams, memberOf, myPosts]);

  return (
    <Sheet visible title={examDayLabel(day, today)} onClose={onClose}>
      <Text style={styles.hint}>
        {exams.length === 0
          ? t('Niemand heeft die dag examen.', 'Nobody has an exam that day.')
          : exams.length === 1
            ? t('1 examen', '1 exam')
            : t(`${exams.length} examens`, `${exams.length} exams`)}
      </Text>
      {groups.map(([post, list]) => (
        <View key={post} style={styles.post}>
          <Text style={styles.kicker}>{(myPosts.includes(post) ? t(`${post}, jouw post`, `${post}, your post`) : post).toUpperCase()}</Text>
          {list.map((exam) => (
            <ExamRow key={exam.id} exam={exam} member={memberOf.get(exam.userId)} today={today} onWished={onWished} />
          ))}
        </View>
      ))}
    </Sheet>
  );
}

function ExamRow({
  exam,
  member,
  today,
  onWished,
}: {
  exam: AppStudyExam;
  member: AppStudyMemberState | undefined;
  today: string;
  onWished: (id: string) => void;
}) {
  return (
    <View style={styles.row}>
      {member ? <MemberAvatar member={member} size={36} ring={false} /> : <View style={styles.avatarGap} />}
      <View style={styles.rowText}>
        <Text style={styles.rowName} numberOfLines={1}>
          {nameOf(member)}
        </Text>
        {/* Een lange vaknaam schuift, zoals bij wie nu bezig is. */}
        <MarqueeText style={styles.rowDetail}>{examLine(exam)}</MarqueeText>
      </View>
      <ExamStatus exam={exam} name={nameOf(member)} today={today} onWished={onWished} />
    </View>
  );
}

/** Rechts in een rij: "2 wensen" bij je eigen examen, "Gewenst", of de knoppen. */
function ExamStatus({
  exam,
  name,
  today,
  onWished,
}: {
  exam: AppStudyExam;
  name: string;
  today: string;
  onWished: (id: string) => void;
}) {
  if (exam.wishes !== undefined) {
    return exam.wishes > 0 ? (
      <Text style={styles.ok}>{exam.wishes === 1 ? t('1 wens', '1 wish') : t(`${exam.wishes} wensen`, `${exam.wishes} wishes`)}</Text>
    ) : null;
  }
  if (exam.wished) return <Wished />;
  if (examStarted(exam, today)) return null;
  return <WishButtons exam={exam} name={name} today={today} compact onWished={onWished} />;
}

export function Wished() {
  return (
    <View style={styles.wished}>
      <Check color={COLORS.okInk} size={14} strokeWidth={2.6} />
      <Text style={styles.ok}>{t('Gewenst', 'Wished')}</Text>
    </View>
  );
}

// -----------------------------------------------------------------------------
// Succes wensen
// -----------------------------------------------------------------------------

/**
 * "Succes 🍀" in één tik, en ernaast een rond knopje voor een eigen berichtje.
 * `compact`: "Succes 🍀" in een rij; anders "Wens Marie succes 🍀" over de breedte (Home).
 */
export function WishButtons({
  exam,
  name,
  today,
  compact = false,
  onWished,
}: {
  exam: AppStudyExam;
  name: string;
  today: string;
  compact?: boolean;
  onWished: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const send = async (message: string | null) => {
    setBusy(true);
    try {
      await wishExamLuck(exam.id, message, LANG);
      setWriting(false);
      onWished(exam.id);
    } catch (error) {
      Alert.alert(t('Niet verstuurd', 'Not sent'), wishProblem(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[styles.wishButtons, !compact && styles.wishButtonsWide]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Wens ${name} succes`, `Wish ${name} good luck`)}
        accessibilityState={{ busy, disabled: busy }}
        disabled={busy}
        onPress={() => void send(null)}
        style={({ pressed }) => [styles.wish, !compact && styles.wishWide, (pressed || busy) && styles.pressed]}
      >
        <Text style={styles.wishText} numberOfLines={1}>
          {compact ? t('Succes 🍀', 'Good luck 🍀') : t(`Wens ${name} succes 🍀`, `Wish ${name} luck 🍀`)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Eigen berichtje aan ${name}`, `Your own message to ${name}`)}
        disabled={busy}
        hitSlop={4}
        onPress={() => setWriting(true)}
        style={({ pressed }) => [styles.message, !compact && styles.messageWide, pressed && styles.pressed]}
      >
        <MessageCircle color={COLORS.strong} size={17} />
      </Pressable>
      {writing ? (
        <WishSheet
          name={name}
          when={`${exam.subject}, ${examWhen(exam, today)}`}
          busy={busy}
          onSend={(message) => void send(message)}
          onClose={() => setWriting(false)}
        />
      ) : null}
    </View>
  );
}

function WishSheet({
  name,
  when,
  busy,
  onSend,
  onClose,
}: {
  name: string;
  when: string;
  busy: boolean;
  onSend: (message: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const clean = text.trim();
  return (
    <Sheet visible title={t(`Bericht aan ${name}`, `Message to ${name}`)} onClose={onClose}>
      <Text style={styles.hint}>{when}</Text>
      <View style={styles.chips}>
        {WISH_SUGGESTIONS.map((suggestion) => (
          <Pressable
            key={suggestion}
            accessibilityRole="button"
            onPress={() => setText(suggestion)}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
          >
            <Text style={styles.chipText}>{suggestion}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={text}
        onChangeText={setText}
        maxLength={STUDY_EXAM_MESSAGE_MAX}
        multiline
        autoFocus
        placeholder={t('Je berichtje', 'Your message')}
        placeholderTextColor={COLORS.muted}
        accessibilityLabel={t('Je berichtje', 'Your message')}
        style={styles.input}
      />
      <View style={styles.sheetFoot}>
        <Text style={styles.counter}>{t(`${name} krijgt het als melding, met het klavertje.`, `${name} gets it as a notification, with the clover.`)}</Text>
        <Text style={styles.counter}>
          {text.length}/{STUDY_EXAM_MESSAGE_MAX}
        </Text>
      </View>
      <Button label={t('Stuur 🍀', 'Send 🍀')} busy={busy} disabled={clean.length === 0} onPress={() => onSend(clean)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.md,
    gap: SPACING.sm,
    ...CARD_SHADOW,
  },
  loading: { paddingVertical: SPACING.lg, alignItems: 'center' },
  headRight: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  toggle: { flexDirection: 'row', backgroundColor: COLORS.surface, borderRadius: RADIUS.pill, padding: 3 },
  toggleItem: { height: 28, borderRadius: 14, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  toggleActive: { backgroundColor: COLORS.selected },
  toggleText: { fontFamily: FONTS.semibold, fontSize: 12.5, color: COLORS.body },
  toggleTextActive: { color: COLORS.onSelected },
  disabled: { opacity: 0.3 },
  hint: { ...TYPE.small, color: COLORS.muted },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  pressed: { opacity: 0.6 },

  calendar: { gap: 2, paddingHorizontal: SPACING.sm },
  monthHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, paddingHorizontal: SPACING.xs, paddingBottom: SPACING.sm },
  monthTitle: { flex: 1, fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink },
  monthCount: { ...TYPE.small, color: COLORS.muted, marginRight: SPACING.xs },
  arrow: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.paper, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row', gap: 3 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.muted, paddingBottom: 4 },
  dotCell: {
    flex: 1,
    height: 52,
    alignItems: 'center',
    gap: 3,
    paddingTop: 3,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  dayCircle: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  dayCircleToday: { borderWidth: 1.5, borderColor: COLORS.strong },
  dayCircleSelected: { backgroundColor: COLORS.selected, borderWidth: 0 },
  dayText: { fontFamily: FONTS.regular, fontSize: 15, color: COLORS.ink },
  dayTextBold: { fontFamily: FONTS.bold },
  dayTextSelected: { fontFamily: FONTS.bold, color: COLORS.onSelectedAccent },
  outside: { color: COLORS.muted, opacity: 0.6 },
  outsideBadge: { opacity: 0.45 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotMore: { fontFamily: FONTS.bold, fontSize: 9, lineHeight: 9, color: COLORS.muted },
  countCell: { flex: 1, height: 50, borderRadius: RADIUS.sm, alignItems: 'center', justifyContent: 'center', gap: 3 },
  countCellSelected: { backgroundColor: COLORS.paper, borderWidth: 2, borderColor: COLORS.strong },
  countDay: { fontFamily: FONTS.medium, fontSize: 12, color: COLORS.body },
  todayText: { fontFamily: FONTS.bold, color: COLORS.strong, textDecorationLine: 'underline' },
  badge: { minWidth: 24, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: FONTS.bold, fontSize: 12 },
  badgeGap: { height: 20 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.md, paddingTop: SPACING.sm, paddingHorizontal: SPACING.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { ...TYPE.small, color: COLORS.body },

  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  event: { flexDirection: 'row', alignItems: 'stretch', gap: SPACING.sm },
  eventTime: { width: 40, textAlign: 'right', paddingTop: 10, fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.body },
  eventLine: { width: 4, borderRadius: 2, marginVertical: 6 },
  eventBody: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 8 },
  eventBox: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 },
  eventStatus: { flexDirection: 'row', paddingTop: 4 },
  rowText: { flex: 1, minWidth: 0 },
  rowName: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  rowDetail: { ...TYPE.small, color: COLORS.muted },

  weekCard: { padding: 0, gap: 0, overflow: 'hidden' },
  strip: { backgroundColor: COLORS.paper, paddingHorizontal: SPACING.sm, paddingTop: SPACING.md, paddingBottom: SPACING.sm },
  stripDay: { flex: 1, alignItems: 'center', gap: 3 },
  agenda: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.md },
  emptyDays: {
    ...TYPE.small,
    color: COLORS.muted,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.line,
  },
  agendaDay: { paddingTop: SPACING.sm, paddingBottom: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.line },
  agendaTitle: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.body },
  agendaTitleSelected: { color: COLORS.strong, textDecorationLine: 'underline' },

  post: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line, paddingTop: SPACING.sm, marginTop: SPACING.xs },
  kicker: { ...TYPE.kicker, color: COLORS.muted, paddingTop: SPACING.sm, paddingBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: 6 },
  avatarGap: { width: 36, height: 36 },
  ok: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.okInk },
  wished: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ownButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },

  wishButtons: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wishButtonsWide: { alignSelf: 'stretch', gap: SPACING.sm },
  wish: {
    height: 36,
    borderRadius: 18,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.selected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wishWide: { flex: 1, height: 44, borderRadius: 22 },
  wishText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.onSelected },
  message: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageWide: { width: 44, height: 44, borderRadius: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, paddingVertical: SPACING.sm },
  chip: { borderWidth: 1, borderColor: COLORS.line2, borderRadius: RADIUS.pill, paddingHorizontal: SPACING.md, paddingVertical: 8 },
  chipText: { ...TYPE.small, color: COLORS.body },
  input: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    ...TYPE.body,
    color: COLORS.ink,
    textAlignVertical: 'top',
  },
  sheetFoot: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.sm, paddingVertical: SPACING.sm },
  counter: { ...TYPE.small, color: COLORS.muted, flexShrink: 1 },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    ...CARD_SHADOW,
  },
  nextIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.lowBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextChip: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.lowInk,
    backgroundColor: COLORS.lowBg,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    overflow: 'hidden',
  },
});

// -----------------------------------------------------------------------------
// Blokken: je volgende examen
// -----------------------------------------------------------------------------

/**
 * Onder de tegels op Blokken, boven je grote bouwwerk: je volgende examen uit je
 * blokkalender, of de vraag om ze in te vullen. Een tik opent Planning › Blok.
 */
export function NextExamCard({ exams, today }: { exams: { subjectLabel: string; date: string; time: string | null }[]; today: string }) {
  const router = useTabRouter();
  const next = exams
    .filter((exam) => !examStarted(exam, today))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99'))[0];
  const days = next ? daysBetween(today, next.date) : 0;
  const title = next
    ? `${next.subjectLabel}, ${examWhen(next, today)}`
    : t('Vul je examens in', 'Add your exams');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={next ? t(`Volgend examen: ${title}`, `Next exam: ${title}`) : title}
      onPress={() => router.push({ pathname: '/kalender', params: { tab: 'planning', blok: '1', n: String(Date.now()) } })}
      style={({ pressed }) => [styles.next, pressed && styles.pressed]}
    >
      <View style={styles.nextIcon}>
        {next ? <PencilLine color={COLORS.lowInk} size={20} /> : <Plus color={COLORS.lowInk} size={20} />}
      </View>
      <View style={styles.rowText}>
        {next ? <Text style={styles.kicker}>{t('VOLGEND EXAMEN', 'NEXT EXAM')}</Text> : null}
        <Text style={styles.rowName} numberOfLines={next ? 1 : 2}>
          {title}
        </Text>
        {next ? null : (
          <Text style={styles.rowDetail}>
            {t(
              'Dan ziet je groep wanneer je examen hebt, en telt die dag niet mee voor je dagdoel.',
              'Your group then sees when you have an exam, and that day does not count towards your daily goal.',
            )}
          </Text>
        )}
      </View>
      {next && days > 0 ? (
        <Text style={styles.nextChip}>{days === 1 ? t('morgen', 'tomorrow') : t(`over ${days} dagen`, `in ${days} days`)}</Text>
      ) : (
        <ChevronRight color={COLORS.muted} size={18} />
      )}
    </Pressable>
  );
}
