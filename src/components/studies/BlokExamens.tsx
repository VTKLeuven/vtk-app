import { Check, ChevronDown, ChevronLeft, ChevronRight, MessageCircle, PencilLine, Plus, Search, UserRound, X } from 'lucide-react-native';
import { useMemo, useRef, useState, useSyncExternalStore } from 'react';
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
  WISH_SUGGESTIONS,
  wishProblem,
} from '../../exams';
import { LANG, t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { getPref, setPref } from '../../storage';
import { dayDistance } from '../../planning/blok';
import { addDays, dayNumber, daysBetween, mondayOf, monthSpan, shortDay, weekdayShort } from '../../planning/grid';
import { COLORS, COURSE_COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { useWebScrollRest } from '../../webScroll';
import { CARD_SHADOW } from '../HomeSection';
import { Clover } from '../Clover';
import { MarqueeText } from '../MarqueeText';
import { MonthGrid, SplitExamBar } from '../planning/MonthGrid';
import { Sheet } from '../planning/PlanningSheets';
import { Button, SectionHeading } from '../ui';
import { MemberAvatar } from './blokArt';
import { InfoButton } from './InfoButton';
import { fullNameOf, WhoRow } from './WhoRow';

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
  // Enkel de examens van één persoon (15 december 2026), in beide kalenders.
  const [person, setPersonState] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const setPerson = (next: string | null) => {
    setPersonState(next);
    setSelected(null);
    setMonth(null);
    setSheetDay(null);
  };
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
    if (person) return all.filter((exam) => exam.userId === person);
    if (!praesidium || scope === 'all') return all;
    // Mijn post: wie een post met je deelt, en jezelf.
    return all.filter((exam) => {
      const member = memberOf.get(exam.userId);
      return member?.isYou || postsOf(member).some((post) => myPosts.includes(post));
    });
  }, [data, memberOf, praesidium, scope, myPosts, person]);
  // Wie er examens heeft, voor de keuze van één persoon: jezelf eerst, dan op naam.
  const examCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const exam of data?.exams ?? []) if (memberOf.has(exam.userId)) map.set(exam.userId, (map.get(exam.userId) ?? 0) + 1);
    return map;
  }, [data, memberOf]);
  const chosen = person ? memberOf.get(person) : undefined;
  // Eén persoon in het praesidium: diens lijntjes en de dag eronder, zoals in een gewone groep.
  const counts = praesidium && !person;

  const openPlanning = () =>
    router.push({ pathname: '/kalender', params: { tab: 'planning', blok: '1', n: String(Date.now()) } });

  const toggle = praesidium ? (
    <ViewToggle
      value={person ? null : scope}
      options={[
        { value: 'all', label: t('Iedereen', 'Everyone') },
        { value: 'post', label: t('Mijn post', 'My post') },
      ]}
      onChange={(next) => {
        setScope(next);
        if (person) setPerson(null);
      }}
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
        'Je examens vul je in onder Kalender › Planning › Blok. Je vrienden en je groepen zien er het vak, de dag en het uur van, je taken niet; daar zet je het delen ook uit. Een examendag telt niet mee voor je dagdoel en breekt je reeks niet. Wie examen heeft, kan je één keer succes wensen, tot het examen begint: met één tik, of met een eigen berichtje.',
        'You add your exams under Calendar › Planning › Exams. Your friends and groups see the course, the day and the time, not your tasks; that is also where you stop sharing them. An exam day does not count towards your daily goal and does not break your streak. You can wish someone luck once per exam until it starts: with one tap, or with a message of your own.',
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
  // Wiens examens: een rond knopje met een poppetje, gevuld zolang er iemand gekozen is.
  const who = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('Examens van één persoon', 'Exams of one person')}
      accessibilityState={{ selected: person !== null }}
      hitSlop={6}
      onPress={() => setPicking(true)}
      style={({ pressed }) => [styles.ownButton, person !== null && styles.ownButtonActive, pressed && styles.pressed]}
    >
      <UserRound color={person !== null ? COLORS.onSelected : COLORS.strong} size={15} />
    </Pressable>
  );
  const heading = (
    <SectionHeading after={info} right={<View style={styles.headRight}>{who}{own}{toggle}</View>}>
      {t('Examens', 'Exams')}
    </SectionHeading>
  );
  const picker = picking ? (
    <PersonSheet
      members={group.members.filter((member) => examCount.has(member.userId))}
      counts={examCount}
      colorOf={colorOf}
      praesidium={praesidium}
      chosen={person}
      onPick={(next) => {
        setPerson(next);
        setPicking(false);
      }}
      onClose={() => setPicking(false)}
    />
  ) : null;
  const personChip = chosen ? (
    <View style={styles.personChip}>
      <MemberAvatar member={chosen} size={26} ring={false} />
      <Text style={styles.personChipText} numberOfLines={1}>
        {chosen.isYou ? t('Enkel jouw examens', 'Only your exams') : t(`Enkel de examens van ${chosen.name}`, `Only ${chosen.name}'s exams`)}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Iedereen tonen', 'Show everyone')}
        hitSlop={8}
        onPress={() => setPerson(null)}
        style={({ pressed }) => [styles.personChipClose, pressed && styles.pressed]}
      >
        <X color={COLORS.muted} size={16} />
      </Pressable>
    </View>
  ) : null;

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
      {picker}
      {personChip}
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
                  'Je deelt je examens niet met je vrienden en groepen. Dat zet je aan onder Planning › Blok.',
                  'You are not sharing your exams with your friends and groups. Turn it on under Planning › Exams.',
                )}
          </Text>
          <Button label={t('Naar je examens', 'Go to your exams')} variant="ghost" onPress={openPlanning} />
        </View>
      ) : counts ? (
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
      ) : view === 'week' && !praesidium ? (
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
            onPerson={(userId) => setPerson(person === userId ? null : userId)}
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
function ViewToggle<T extends string>({ value, options, onChange }: { value: T | null; options: { value: T; label: string }[]; onChange: (next: T) => void }) {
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
  onPerson,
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
  /** Een tik op een naam in de legende: enkel die examens, of weer iedereen. */
  onPerson?: (userId: string) => void;
}) {
  const end = addDays(addMonths(month, 1), -1);
  const total = counts ? [...byDay.entries()].filter(([date]) => date >= month && date <= end).reduce((sum, [, list]) => sum + list.length, 0) : 0;
  const people = counts
    ? []
    : [...new Set([...byDay.entries()].filter(([date]) => date >= month && date <= end).flatMap(([, list]) => list.map((exam) => exam.userId)))];

  // Dezelfde kalender als je eigen blok (`MonthGrid`): een lijntje onder een dag, gesplitst per
  // groepsgenoot die dan examen heeft; in het praesidium het aantal in zijn plaats.
  return (
    <MonthGrid
      month={month.slice(0, 7)}
      today={today}
      selected={selected}
      onMonth={(next) => onMonth(`${next}-01`)}
      onSelect={onSelect}
      canPrev={month > monthOf(first)}
      canNext={month < monthOf(last)}
      right={counts ? <Text style={styles.monthCount}>{total === 1 ? t('1 examen', '1 exam') : t(`${total} examens`, `${total} exams`)}</Text> : null}
      labelOf={(date) => `${examDayLabel(date, today)}, ${dayList(byDay.get(date) ?? [], memberOf)}`}
      marks={(date, inMonth) => {
        const list = byDay.get(date) ?? [];
        if (list.length === 0) return null;
        if (counts) {
          const heat = heatStyle(list.length);
          return (
            <View style={[styles.badge, heat.box, !inMonth && styles.outsideBadge]}>
              <Text style={[styles.badgeText, heat.text]}>{list.length}</Text>
            </View>
          );
        }
        return <SplitExamBar colors={list.map((exam) => colorOf.get(exam.userId) ?? COLORS.muted)} dim={!inMonth} />;
      }}
      footer={
        people.length > 0 ? (
          <View style={styles.legend}>
            {people.map((userId) => (
              <Pressable
                key={userId}
                accessibilityRole="button"
                accessibilityHint={t('Enkel de examens van deze persoon, of weer iedereen', 'Only this person\'s exams, or everyone again')}
                disabled={!onPerson}
                hitSlop={6}
                onPress={() => onPerson?.(userId)}
                style={({ pressed }) => [styles.legendItem, pressed && styles.pressed]}
              >
                <View style={[styles.legendBar, { backgroundColor: colorOf.get(userId) ?? COLORS.muted }]} />
                <Text style={styles.legendText}>{nameOf(memberOf.get(userId))}</Text>
              </Pressable>
            ))}
          </View>
        ) : null
      }
    />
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
      <WishHintFor exams={exams} today={today} memberOf={memberOf} side="left" />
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
        <WhoRow people={[{ name: nameOf(member), fullName: fullNameOf(member), member }]} style={styles.who}>
          <View style={styles.rowText}>
            <Text style={styles.rowName}>{exam.subject}</Text>
            <Text style={styles.rowDetail} numberOfLines={1}>
              {nameOf(member)}
            </Text>
          </View>
        </WhoRow>
        <View style={styles.eventStatus}>
          <ExamStatus exam={exam} name={nameOf(member)} today={today} wide onWished={onWished} />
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
  const onRest = useWebScrollRest(({ x }) => {
    if (width > 0) setIndex(Math.round(x / width));
  });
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
          onScroll={onRest}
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
        <WishHintFor exams={week.flatMap((date) => (byDay.get(date) ?? []).map(withWish))} today={today} memberOf={memberOf} side="left" />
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
      <WishHintFor exams={exams} today={today} memberOf={memberOf} />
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
      <WhoRow people={[{ name: nameOf(member), fullName: fullNameOf(member) }]} containerStyle={styles.rowText} style={styles.who} inset={36 + SPACING.sm}>
        {member ? <MemberAvatar member={member} size={36} ring={false} /> : <View style={styles.avatarGap} />}
        <View style={styles.rowText}>
          <Text style={styles.rowName} numberOfLines={1}>
            {nameOf(member)}
          </Text>
          {/* Een lange vaknaam schuift, zoals bij wie nu bezig is. De tik is voor de rij. */}
          <View pointerEvents="none">
            <MarqueeText style={styles.rowDetail}>{examLine(exam)}</MarqueeText>
          </View>
        </View>
      </WhoRow>
      <ExamStatus exam={exam} name={nameOf(member)} today={today} onWished={onWished} />
    </View>
  );
}

/**
 * Rechts in een rij: "2 wensen" bij je eigen examen, "Gewenst", of de knoppen. `wide`: op een
 * eigen regel, en dan voluit "Je hebt Bram al succes gewenst!".
 */
function ExamStatus({
  exam,
  name,
  today,
  wide = false,
  onWished,
}: {
  exam: AppStudyExam;
  name: string;
  today: string;
  wide?: boolean;
  onWished: (id: string) => void;
}) {
  if (exam.wishes !== undefined) {
    return exam.wishes > 0 ? (
      <Text style={styles.ok}>{exam.wishes === 1 ? t('1 wens', '1 wish') : t(`${exam.wishes} wensen`, `${exam.wishes} wishes`)}</Text>
    ) : null;
  }
  if (exam.wished) return <Wished name={wide ? name : undefined} />;
  if (examStarted(exam, today)) return null;
  return <WishButtons exam={exam} name={name} today={today} compact onWished={onWished} />;
}

/** Dat je al succes wenste: voluit met een naam (15 december 2026), anders kort in een smalle rij. */
export function Wished({ name }: { name?: string }) {
  return (
    <View style={styles.wished}>
      <Check color={COLORS.okInk} size={14} strokeWidth={2.6} />
      <Text style={[styles.ok, styles.flexShrink]}>
        {name ? t(`Je hebt ${name} al succes gewenst!`, `You already wished ${name} luck!`) : t('Gewenst', 'Wished')}
      </Text>
    </View>
  );
}

// -----------------------------------------------------------------------------
// Succes wensen
// -----------------------------------------------------------------------------

/**
 * Succes wensen in één tik, en ernaast een rond knopje voor een eigen berichtje.
 * `compact`: een rond klavertje in een rij; anders "Wens Marie succes" met het klavertje over de breedte (Home).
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
      dismissWishHint();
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
        style={({ pressed }) => [styles.wish, compact ? styles.wishRound : styles.wishWide, (pressed || busy) && styles.pressed]}
      >
        {/* In een rij enkel het klavertje (15 december 2026); wat het doet, zegt `WishHint` één keer. */}
        {compact ? (
          <Clover size={22} />
        ) : (
          <View style={styles.wishLabel}>
            <Text style={styles.wishText} numberOfLines={1}>
              {t(`Wens ${name} succes`, `Wish ${name} luck`)}
            </Text>
            <Clover size={18} />
          </View>
        )}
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

// -----------------------------------------------------------------------------
// De uitleg bij de twee knoppen, één keer
// -----------------------------------------------------------------------------

/**
 * Sinds het klavertje geen "Succes" meer naast zich heeft (15 december 2026), zegt een navy
 * ballon één keer wat de twee knoppen doen, boven de eerste rij waar je iemand succes kan
 * wensen. Weg na "Begrepen" of na je eerste wens, overal tegelijk.
 */
const WISH_HINT_PREF = 'examens.wensUitlegGezien';
let wishHintSeen: boolean | null = null;
const wishHintListeners = new Set<() => void>();

function isWishHintSeen(): boolean {
  if (wishHintSeen === null) wishHintSeen = getPref(WISH_HINT_PREF) !== null;
  return wishHintSeen;
}

function subscribeWishHint(listener: () => void): () => void {
  wishHintListeners.add(listener);
  return () => wishHintListeners.delete(listener);
}

export function dismissWishHint(): void {
  if (isWishHintSeen()) return;
  wishHintSeen = true;
  setPref(WISH_HINT_PREF, '1');
  wishHintListeners.forEach((listener) => listener());
}

/** Of je dit examen nu succes kan wensen: niet het jouwe, nog niet gewenst en nog niet begonnen. */
function canWish(exam: AppStudyExam, today: string): boolean {
  return exam.wishes === undefined && !exam.wished && !examStarted(exam, today);
}

/** De ballon, enkel als hij nog moet komen en er in deze lijst iemand te wensen valt. */
function WishHintFor({
  exams,
  today,
  memberOf,
  side = 'right',
}: {
  exams: AppStudyExam[];
  today: string;
  memberOf: Map<string, AppStudyMemberState>;
  side?: 'left' | 'right';
}) {
  const seen = useSyncExternalStore(subscribeWishHint, isWishHintSeen);
  // De titel noemt wie de eerste knoppen eronder heeft.
  const first = exams.find((exam) => canWish(exam, today));
  if (seen || !first) return null;
  const name = nameOf(memberOf.get(first.userId));
  return (
    <View style={styles.hintBalloon}>
      <View style={styles.hintRow}>
        <View style={styles.hintIcon}>
          <Clover size={22} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.hintTitle}>{t(`Wens ${name} succes!`, `Wish ${name} luck!`)}</Text>
          <Text style={styles.hintBody}>
            {t(
              'Het klavertje 4 stuurt een melding naar de persoon dat je hem succes wenst. Je kan ook op het message icoontje klikken om een eigen succes tekstje te sturen. Je kan dit 1 keer doen per examen.',
              'The four-leaf clover sends the person a notification that you wish them luck. You can also tap the message icon to send your own good-luck message. You can do this once per exam.',
            )}
          </Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={dismissWishHint}
        hitSlop={6}
        style={({ pressed }) => [styles.hintButton, pressed && styles.pressed]}
      >
        <Text style={styles.hintButtonText}>{t('Begrepen', 'Got it')}</Text>
      </Pressable>
      <View style={[styles.hintArrow, side === 'left' ? styles.hintArrowLeft : styles.hintArrowRight]} />
    </View>
  );
}

// -----------------------------------------------------------------------------
// Eén persoon
// -----------------------------------------------------------------------------

/** Wiens examens je ziet: iedereen, of één persoon uit wie er examens heeft. */
function PersonSheet({
  members,
  counts,
  colorOf,
  praesidium,
  chosen,
  onPick,
  onClose,
}: {
  members: AppStudyMemberState[];
  counts: Map<string, number>;
  colorOf: Map<string, string>;
  praesidium: boolean;
  chosen: string | null;
  onPick: (userId: string | null) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const list = members
    .filter((member) => !needle || member.name.toLowerCase().includes(needle) || (member.post ?? '').toLowerCase().includes(needle))
    .sort((a, b) => Number(b.isYou) - Number(a.isYou) || a.name.localeCompare(b.name, 'nl'));
  const row = (key: string, active: boolean, onPress: () => void, left: React.ReactNode, title: string, sub: string | null) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.personRow, pressed && styles.pressed]}
    >
      {left}
      <View style={styles.rowText}>
        <Text style={styles.rowName} numberOfLines={1}>
          {title}
        </Text>
        {sub ? (
          <Text style={styles.rowDetail} numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {active ? <Check color={COLORS.strong} size={18} strokeWidth={2.6} /> : null}
    </Pressable>
  );
  return (
    <Sheet visible title={t('Wiens examens?', 'Whose exams?')} onClose={onClose}>
      {/* Een zoekveld enkel waar het lang is: in het praesidium staan er tachtig. */}
      {members.length > 10 ? (
        <View style={styles.search}>
          <Search color={COLORS.muted} size={16} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={praesidium ? t('Zoek een naam of post', 'Search a name or post') : t('Zoek een naam', 'Search a name')}
            placeholderTextColor={COLORS.muted}
            accessibilityLabel={t('Zoek een naam', 'Search a name')}
            autoCorrect={false}
            style={styles.searchInput}
          />
        </View>
      ) : null}
      {needle
        ? null
        : row(
            'iedereen',
            chosen === null,
            () => onPick(null),
            <View style={styles.everyoneIcon}>
              <UserRound color={COLORS.strong} size={18} />
            </View>,
            t('Iedereen', 'Everyone'),
            null,
          )}
      {list.map((member) => {
        const count = counts.get(member.userId) ?? 0;
        const amount = count === 1 ? t('1 examen', '1 exam') : t(`${count} examens`, `${count} exams`);
        return row(
          member.userId,
          chosen === member.userId,
          () => onPick(member.userId),
          <View>
            <MemberAvatar member={member} size={36} ring={false} />
            {praesidium ? null : <View style={[styles.personColor, { backgroundColor: colorOf.get(member.userId) ?? COLORS.muted }]} />}
          </View>,
          member.isYou ? t(`${member.name} (jij)`, `${member.name} (you)`) : member.name,
          praesidium && member.post ? `${member.post}, ${amount}` : amount,
        );
      })}
      {list.length === 0 ? <Text style={styles.hint}>{t('Niemand gevonden met examens.', 'Nobody with exams found.')}</Text> : null}
    </Sheet>
  );
}

// -----------------------------------------------------------------------------
// De examens van een groepsgenoot, op zijn statistieken
// -----------------------------------------------------------------------------

/**
 * De examens van één groepsgenoot (15 december 2026), bovenaan zijn cijfers: wat de groep
 * ook in de kalender ziet, met het klavertje erbij. Niets als hij er geen deelt.
 *
 * In dezelfde vorm als je eigen examens onder Planning › Blok (`CourseTimeline` in
 * `BlokView.tsx`, op vraag van de gebruiker): standaard dichtgeklapt, en open een tijdlijn met
 * de dag groot links en een lijn in een kleur per vak, met rechts het klavertje en het berichtje.
 */
export function MemberExams({ group, userId }: { group: AppStudyGroup; userId: string }) {
  const resource = useResource<AppStudyGroupExams>(
    'studiegroep-examens',
    () => fetchStudyGroupExams(group.id, LANG),
    group.id,
  );
  const [wished, setWished] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const member = group.members.find((entry) => entry.userId === userId);
  const data = resource.data;
  if (!data || !member) return null;
  const today = data.today;
  const exams = data.exams
    .filter((exam) => exam.userId === userId)
    .map((exam) => (wished.has(exam.id) ? { ...exam, wished: true } : exam))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99'));
  if (exams.length === 0) return null;
  const name = nameOf(member);
  const onWished = (id: string) => setWished((previous) => new Set(previous).add(id));
  const upcoming = exams.filter((exam) => exam.date >= today);
  // Een kleur per vak, zoals in je eigen blok; hetzelfde vak twee keer houdt zijn kleur.
  const subjects = [...new Set(exams.map((exam) => exam.subject))];
  const colorOf = (subject: string) => COURSE_COLORS[subjects.indexOf(subject) % COURSE_COLORS.length];
  return (
    <View style={[styles.timeline, !open && styles.timelineClosed]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={({ pressed }) => [styles.timelineToggle, pressed && styles.pressed]}
      >
        <Text style={styles.timelineTitle}>{t('Examens', 'Exams')}</Text>
        <Text style={styles.timelineCount}>
          {upcoming.length === 0
            ? t('Allemaal voorbij', 'All done')
            : upcoming.length === 1
              ? t('Nog 1', '1 to go')
              : t(`Nog ${upcoming.length}`, `${upcoming.length} to go`)}
        </Text>
        <ChevronDown size={20} color={COLORS.muted} style={open ? styles.flipped : undefined} />
      </Pressable>
      {open ? (
        <View style={styles.timelineBody}>
          <WishHintFor exams={exams} today={today} memberOf={new Map([[member.userId, member]])} />
          {exams.map((exam, index) => {
            const past = exam.date < today;
            const last = index === exams.length - 1;
            const meta = [past ? shortDay(exam.date) : dayDistance(exam.date, today), exam.time ? shortTime(exam.time) : null]
              .filter(Boolean)
              .join(', ');
            return (
              <View key={exam.id} style={styles.timelineRow}>
                <View style={styles.timelineDate}>
                  <Text style={[styles.timelineDay, past && styles.timelinePast]}>{dayNumber(exam.date)}</Text>
                  <Text style={styles.timelineWeekday}>{`${weekdayShort(exam.date)} ${shortDay(exam.date).split(' ').at(-1)}`}</Text>
                </View>
                <View style={styles.timelineRail}>
                  <View style={[styles.timelineDot, { backgroundColor: colorOf(exam.subject) }, past && styles.memberExamPast]} />
                  {last ? null : <View style={styles.timelineLine} />}
                </View>
                <View style={styles.timelineText}>
                  <Text style={[styles.timelineName, past && styles.timelinePast]}>{exam.subject}</Text>
                  <Text style={styles.timelineMeta}>{meta}</Text>
                </View>
                <View style={styles.timelineActions}>
                  <ExamStatus exam={exam} name={name} today={today} onWished={onWished} />
                </View>
              </View>
            );
          })}
        </View>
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
      <Button label={t('Stuur', 'Send')} busy={busy} disabled={clean.length === 0} onPress={() => onSend(clean)} />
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
  outsideBadge: { opacity: 0.45 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  badge: { minWidth: 24, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: FONTS.bold, fontSize: 12 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendBar: { width: 14, height: 5, borderRadius: 3 },
  legendText: { ...TYPE.small, color: COLORS.body },

  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  event: { flexDirection: 'row', alignItems: 'stretch', gap: SPACING.sm },
  eventTime: { width: 40, textAlign: 'right', paddingTop: 10, fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.body },
  eventLine: { width: 4, borderRadius: 2, marginVertical: 6 },
  eventBody: { flex: 1, minWidth: 0, gap: 2, paddingVertical: 8 },
  eventBox: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10 },
  eventStatus: { flexDirection: 'row', paddingTop: 4 },
  who: { gap: SPACING.sm },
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
  wishRound: { width: 36, paddingHorizontal: 0 },
  wishLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  ownButtonActive: { backgroundColor: COLORS.selected },
  personChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.pill,
    paddingLeft: 4,
    paddingRight: SPACING.sm,
    paddingVertical: 4,
    ...CARD_SHADOW,
  },
  personChipText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.ink },
  personChipClose: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm },
  personColor: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.paper,
  },
  everyoneIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
  },
  searchInput: { flex: 1, paddingVertical: 10, ...TYPE.body, color: COLORS.ink },
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  hintBalloon: {
    backgroundColor: COLORS.band,
    borderRadius: 18,
    padding: SPACING.lg,
    gap: SPACING.md,
    marginBottom: SPACING.sm,
  },
  hintRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md },
  hintIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintTitle: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 21, color: COLORS.yellow },
  hintBody: { ...TYPE.small, fontSize: 14, lineHeight: 20, color: COLORS.onDark, marginTop: 3 },
  hintButton: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.yellow,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  hintButtonText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.onYellow },
  // De punt naar de knoppen: rechts in een rij, links onder het vak in de agenda.
  hintArrowRight: { right: 48 },
  hintArrowLeft: { left: 64 },
  hintArrow: {
    position: 'absolute',
    bottom: -7,
    width: 14,
    height: 14,
    backgroundColor: COLORS.band,
    transform: [{ rotate: '45deg' }],
  },
  memberExamPast: { opacity: 0.5 },
  // Dezelfde maten als `CourseTimeline` in `BlokView.tsx`.
  timeline: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.xs,
    ...CARD_SHADOW,
  },
  timelineClosed: { paddingBottom: SPACING.lg },
  timelineToggle: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 32 },
  timelineTitle: { flex: 1, ...TYPE.cardTitle, color: COLORS.ink },
  timelineCount: { ...TYPE.small, color: COLORS.muted },
  timelineBody: { paddingTop: SPACING.md },
  flipped: { transform: [{ rotate: '180deg' }] },
  timelineRow: { flexDirection: 'row', gap: SPACING.md, minHeight: 50 },
  timelineDate: { width: 38, alignItems: 'flex-end', paddingTop: 1 },
  timelineDay: { fontFamily: FONTS.semibold, fontSize: 17, lineHeight: 20, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  timelinePast: { color: COLORS.muted },
  timelineWeekday: { ...TYPE.small, fontSize: 11, lineHeight: 14, color: COLORS.muted },
  timelineRail: { width: 12, alignItems: 'center' },
  timelineDot: { width: 12, height: 12, borderRadius: 6, marginTop: 4 },
  timelineLine: { flex: 1, width: 2, backgroundColor: COLORS.line2, marginTop: 2 },
  timelineText: { flex: 1, minWidth: 0, paddingBottom: SPACING.md },
  timelineName: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  timelineMeta: { ...TYPE.small, color: COLORS.muted },
  timelineActions: { paddingBottom: SPACING.md },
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
