import * as WebBrowser from 'expo-web-browser';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Coffee,
  ExternalLink,
  GraduationCap,
  List,
  Pencil,
  Plus,
  Timer,
  Trash2,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import type { AppPlanningExam, AppPlanningTask, AppStudyExamsSoon } from '../../api/contract';
import { fetchStudyExamsSoon, searchBurgieclanCourses, setShareExams } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { buildBlok, dayDistance, type BlokView as Blok } from '../../planning/blok';
import { addDays, EXAM_MINUTES, shortDay, weekdayOf } from '../../planning/grid';
import type { PlanningHandle } from '../../planning/usePlanning';
import { getPref, setPref } from '../../storage';
import { useApp } from '../../state/app';
import { COLORS, COURSE_COLORS, FONTS, ON_COURSE, PLANNING, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { ExamBar, MonthGrid } from './MonthGrid';
import { Button } from '../ui';
import { Sheet } from './PlanningSheets';
import { InfoButton } from '../studies/InfoButton';
import { useLibraries } from '../LibraryCard';
import { kurtLinkFor, useFavoriteLibrary } from '../../library';
import { IS_EN, t } from '../../i18n';


const WEEKDAYS = IS_EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const WEEKDAYS_LONG = IS_EN
  ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
  : ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
const MONTHS_LONG = IS_EN
  ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  : ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

const longDay = (date: string) =>
  `${WEEKDAYS_LONG[weekdayOf(date)]} ${Number(date.slice(8, 10))} ${MONTHS_LONG[Number(date.slice(5, 7)) - 1]}`;
const colourOf = (index: number) => COURSE_COLORS[index % COURSE_COLORS.length];

/** Maand of lijst, onthouden op dit toestel: wie liever met de lijst werkt, krijgt die meteen. */
type Layout = 'month' | 'list';
const LAYOUT_KEY = 'planning.blok.layout';

/**
 * Het tabblad Blok van de planner van Burgieclan: een kalender die je zelf
 * invult. Je examens op hun dag, per dag wat je wil doen voor welk vak
 * (afvinken als het gedaan is), en vrije dagen. Er wordt niets voor je gepland,
 * en het werkt ook zonder lessenrooster.
 *
 * De studietimer van Burgieclan staat hier niet: in de app is dat Samen blokken
 * (Studies), en een kaart verwijst ernaar. Een bibplaats reserveer je in KURT van
 * KU Leuven; dat is een andere site en opent dus in de browser, meteen bij je
 * favoriete bib (`src/library.ts`).
 */
export function BlokView({
  handle,
  header,
  onOpenStudies,
  initialDate,
}: {
  handle: PlanningHandle;
  /** De dag die eerst openstaat: die van een examen of taak waarop je in de week tikte. */
  initialDate?: string;
  /** De werkbalk, die meeschuift met de rest. */
  header: React.ReactNode;
  onOpenStudies: () => void;
}) {
  const data = handle.data!;
  const view = useMemo(() => buildBlok(data), [data]);
  const [selected, setSelected] = useState(initialDate ?? view.today);
  const [month, setMonth] = useState((initialDate ?? view.today).slice(0, 7));
  const [examSheet, setExamSheet] = useState<{ date: string; exam: AppPlanningExam | null } | null>(null);
  const [layout, setLayoutState] = useState<Layout>(() => (getPref(LAYOUT_KEY) === 'list' ? 'list' : 'month'));
  const setLayout = (next: Layout) => {
    setPref(LAYOUT_KEY, next);
    setLayoutState(next);
  };
  // Je favoriete bib, zodat de kaart naar KURT meteen daar opent.
  const favorite = useFavoriteLibrary();
  const library = useLibraries().data?.libraries.find((item) => item.id === favorite) ?? null;

  const select = (date: string) => {
    setSelected(date);
    setMonth(date.slice(0, 7));
  };

  return (
    <View style={styles.gap}>
      {header}
      <View style={styles.content}>
        {view.missed.length > 0 ? (
          <View style={styles.catchup}>
            <Text style={styles.catchupText}>
              <Text style={styles.catchupStrong}>
                {view.missed.length === 1
                  ? t('1 taak is voorbij en niet afgevinkt.', '1 task is past and not checked off.')
                  : t(
                      `${view.missed.length} taken zijn voorbij en niet afgevinkt.`,
                      `${view.missed.length} tasks are past and not checked off.`,
                    )}
              </Text>{' '}
              {t(
                'Zet ze op vandaag, of open de dag om ze ergens anders te zetten.',
                'Move them to today, or open the day to put them somewhere else.',
              )}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={handle.busy}
              onPress={() => void handle.run({ op: 'catchUp', date: view.today }).then((ok) => ok && select(view.today))}
              style={({ pressed }) => [styles.catchupButton, pressed && styles.pressed]}
            >
              <ArrowRight size={15} color={COLORS.plate} />
              <Text style={styles.catchupButtonText}>{t('Naar vandaag', 'Move to today')}</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Je examens boven de kalender (14 december 2026, op vraag van de gebruiker). */}
        <CourseTimeline
          view={view}
          onSelect={select}
          onAdd={() => setExamSheet({ date: selected, exam: null })}
        />

        {layout === 'list' ? (
          <BlokList
            view={view}
            handle={handle}
            onLayout={() => setLayout('month')}
            onAddExam={(date) => setExamSheet({ date, exam: null })}
            onEditExam={(exam) => setExamSheet({ date: exam.date, exam })}
          />
        ) : (
          <>
            <MonthCalendar
              view={view}
              month={month}
              selected={selected}
              onMonth={setMonth}
              onSelect={setSelected}
              right={<LayoutButton to="list" onPress={() => setLayout('list')} />}
            />

            <DayDetails
              key={selected}
              date={selected}
              view={view}
              handle={handle}
              onAddExam={() => setExamSheet({ date: selected, exam: null })}
              onEditExam={(exam) => setExamSheet({ date: exam.date, exam })}
              onToday={selected !== view.today ? () => select(view.today) : undefined}
            />
          </>
        )}

        {/* Onder de dag, zoals de gebruiker het vroeg: het hoort bij je examens, niet bij de vakken. */}
        <ShareExams />

        <LinkCard
          icon={BookOpen}
          title={t('Een bibplaats nodig?', 'Need a library seat?')}
          text={
            library
              ? t(`Reserveer een plaats in ${library.shortName} via KURT.`, `Book a seat in ${library.shortName} via KURT.`)
              : t('Reserveer een plaats in een bib van KU Leuven via KURT.', 'Book a seat in a KU Leuven library via KURT.')
          }
          external
          onPress={() => void WebBrowser.openBrowserAsync(library ? kurtLinkFor(library.id, library.kurtUrl) : kurtLinkFor(favorite))}
        />
        <LinkCard
          icon={Timer}
          title={t('Samen blokken', 'Study together')}
          text={t('Zet de studietimer aan en zie wie van je studiegroep nu ook zit.', 'Start the study timer and see who in your study group is studying too.')}
          onPress={onOpenStudies}
        />
      </View>

      {examSheet ? (
        <ExamSheet
          key={examSheet.exam?.id ?? `nieuw-${examSheet.date}`}
          view={view}
          handle={handle}
          date={examSheet.date}
          exam={examSheet.exam}
          onDone={(date) => {
            setExamSheet(null);
            if (date) select(date);
          }}
        />
      ) : null}
    </View>
  );
}

// ── Lijst ───────────────────────────────────────────────────────────────────

/** Naar de andere weergave: een kleine knop in de kop van de maand of van de lijst, geen regel apart. */
function LayoutButton({ to, onPress }: { to: Layout; onPress: () => void }) {
  const Icon = to === 'list' ? List : CalendarDays;
  const label = to === 'list' ? t('Lijst', 'List') : t('Maand', 'Month');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={to === 'list' ? t('Als lijst tonen', 'Show as a list') : t('Als maand tonen', 'Show as a month')}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.layoutButton, pressed && styles.pressed]}
    >
      <Icon size={15} color={COLORS.ink} />
      <Text style={styles.layoutButtonText}>{label}</Text>
    </Pressable>
  );
}

/** Dagen vooruit als er nog geen examen zo ver staat, en het meeste dat de lijst toont. */
const LIST_AHEAD = 13;
const LIST_MAX = 120;

/**
 * Je blok als lijst, zoals een examenrooster in een spreadsheet (16 december 2026): elke dag van
 * vandaag tot je laatste examen onder elkaar. Per taak het vak klein in zijn kleur, wat je wil doen
 * eronder over de volle breedte, en rechts het vakje. Tik op de tekst en typ; de dag links zet er
 * een taak bij. Zo compact mogelijk: op een gsm moet je meerdere dagen tegelijk zien.
 */
function BlokList({
  view,
  handle,
  onLayout,
  onAddExam,
  onEditExam,
}: {
  view: Blok;
  handle: PlanningHandle;
  onLayout: () => void;
  onAddExam: (date: string) => void;
  onEditExam: (exam: AppPlanningExam) => void;
}) {
  const block = handle.data?.block;
  const [past, setPast] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);

  const dates = useMemo(() => {
    const all = [...(block?.exams ?? []).map((e) => e.date), ...(block?.tasks ?? []).map((x) => x.date), ...(block?.freeDays ?? [])].sort();
    const ahead = addDays(view.today, LIST_AHEAD);
    const last = all.length > 0 && all[all.length - 1] > ahead ? all[all.length - 1] : ahead;
    const start = past && all.length > 0 && all[0] < view.today ? all[0] : view.today;
    const list: string[] = [];
    for (let date = start; date <= last && list.length < LIST_MAX; date = addDays(date, 1)) list.push(date);
    return list;
  }, [block, view.today, past]);
  const hasPast = (block?.exams ?? []).some((e) => e.date < view.today) || (block?.tasks ?? []).some((x) => x.date < view.today);

  return (
    <View style={[styles.card, styles.list]}>
      {dates.map((date, index) => {
        const day = view.day(date);
        const month = date.slice(0, 7);
        const newMonth = index === 0 || dates[index - 1].slice(0, 7) !== month;
        const isToday = date === view.today;
        const weekend = weekdayOf(date) >= 5;
        const empty = day.exams.length === 0 && day.tasks.length === 0;
        return (
          <View key={date}>
            {newMonth ? (
              <View style={styles.listMonthRow}>
                <Text style={styles.listMonth}>
                  {MONTHS_LONG[Number(date.slice(5, 7)) - 1]} {date.slice(0, 4)}
                </Text>
                {index === 0 ? (
                  <>
                    {hasPast ? (
                      <Pressable accessibilityRole="button" onPress={() => setPast((value) => !value)} hitSlop={6} style={({ pressed }) => [styles.listPast, pressed && styles.pressed]}>
                        <Text style={styles.listPastText}>{past ? t('Vanaf vandaag', 'From today') : t('Eerdere dagen', 'Earlier days')}</Text>
                      </Pressable>
                    ) : null}
                    <LayoutButton to="month" onPress={onLayout} />
                  </>
                ) : null}
              </View>
            ) : null}
            <View style={[styles.listDay, index > 0 && !newMonth && styles.listDayLine]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(`Taak op ${longDay(date)}`, `Task on ${longDay(date)}`)}
                onPress={() => setAdding(adding === date ? null : date)}
                onLongPress={() => onAddExam(date)}
                style={({ pressed }) => [styles.listDate, pressed && styles.pressed]}
              >
                <View style={[styles.listDayNumberWrap, isToday && styles.listToday]}>
                  <Text style={[styles.listDayNumber, isToday && styles.listDayNumberToday, weekend && !isToday && styles.listWeekend]}>
                    {Number(date.slice(8, 10))}
                  </Text>
                </View>
                <Text style={[styles.listWeekday, weekend && styles.listWeekend]}>{WEEKDAYS[weekdayOf(date)]}</Text>
                {adding === date ? null : <Plus size={13} color={COLORS.line2} style={styles.listPlus} />}
              </Pressable>
              <View style={styles.listItems}>
                {day.exams.map((exam) => (
                  <Pressable
                    key={exam.id}
                    accessibilityRole="button"
                    accessibilityLabel={t(`Examen ${view.course(exam.subject)?.label ?? exam.subjectLabel} wijzigen`, `Edit exam ${view.course(exam.subject)?.label ?? exam.subjectLabel}`)}
                    onPress={() => onEditExam(exam)}
                    style={({ pressed }) => [styles.listExam, { backgroundColor: colourOf(view.course(exam.subject)?.colour ?? 0) }, pressed && styles.pressed]}
                  >
                    <GraduationCap size={15} color={ON_COURSE} />
                    <Text style={styles.listExamText} numberOfLines={1}>
                      {view.course(exam.subject)?.label ?? exam.subjectLabel}
                    </Text>
                    {exam.time ? <Text style={styles.listExamTime}>{exam.time}</Text> : null}
                  </Pressable>
                ))}
                {day.tasks.map((task) => (
                  <ListTask key={task.id} task={task} view={view} handle={handle} />
                ))}
                {adding === date ? (
                  <TaskForm
                    view={view}
                    date={date}
                    busy={handle.busy}
                    autoFocus
                    onSubmit={(input) => handle.run({ op: 'addTask', task: input })}
                    onCancel={() => setAdding(null)}
                    cancelLabel={t('Klaar', 'Done')}
                  />
                ) : empty ? (
                  <Text style={styles.listEmpty}>{day.free ? t('Vrije dag', 'Day off') : '–'}</Text>
                ) : null}
              </View>
            </View>
          </View>
        );
      })}
      <Pressable accessibilityRole="button" onPress={() => onAddExam(view.today)} style={({ pressed }) => [styles.listFoot, pressed && styles.pressed]}>
        <GraduationCap size={16} color={COLORS.strong} />
        <Text style={styles.listFootText}>{t('Examen toevoegen', 'Add exam')}</Text>
      </Pressable>
    </View>
  );
}

/**
 * Een taak in de lijst: het vak klein in zijn kleur (tik: de hele taak wijzigen), wat je wil doen
 * eronder (tik: meteen typen), en rechts het vakje om af te vinken.
 */
function ListTask({ task, view, handle }: { task: AppPlanningTask; view: Blok; handle: PlanningHandle }) {
  const course = view.course(task.subject);
  const courseLabel = course?.label ?? task.subjectLabel ?? '';
  // Zonder eigen titel bewaart Burgieclan de naam van het vak als titel.
  const ownTitle = courseLabel && task.title === courseLabel ? '' : task.title;
  const [editing, setEditing] = useState<'title' | 'all' | null>(null);
  const [text, setText] = useState(ownTitle);
  // Wat net getypt is, tot de planning terugkomt met de nieuwe titel.
  const [pending, setPending] = useState<string | null>(null);
  const shown = pending ?? ownTitle;
  const missed = !task.done && task.date < view.today;
  const label = courseLabel && ownTitle ? `${courseLabel}: ${ownTitle}` : courseLabel || ownTitle;
  const colour = course ? colourOf(course.colour) : COLORS.line2;

  if (editing === 'all') {
    return (
      <TaskForm
        view={view}
        date={task.date}
        task={task}
        busy={handle.busy}
        onSubmit={async (input) => {
          const ok = await handle.run({ op: 'updateTask', id: task.id, task: input });
          if (ok) setEditing(null);
          return ok;
        }}
        onCancel={() => setEditing(null)}
      />
    );
  }

  const save = () => {
    setEditing(null);
    const title = text.trim();
    // Een taak heeft een vak of een titel nodig; de enige leegmaken zet de oude terug.
    if (title === ownTitle || (!title && !task.subject)) {
      setText(ownTitle);
      return;
    }
    setPending(title);
    void handle.run({ op: 'updateTask', id: task.id, task: { date: task.date, subject: task.subject, title } }).finally(() => setPending(null));
  };

  return (
    <View style={[styles.listTask, missed && styles.taskMissed]}>
      <View style={[styles.listBar, { backgroundColor: colour }, task.done && styles.listDone]} />
      <View style={styles.listTaskBody}>
        {courseLabel ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t(`${label} wijzigen`, `Edit ${label}`)} onPress={() => setEditing('all')} hitSlop={4}>
            <Text style={[styles.listCourseText, { color: course ? colour : COLORS.muted }, task.done && styles.listDone]} numberOfLines={1}>
              {courseLabel}
            </Text>
          </Pressable>
        ) : null}
        {editing === 'title' ? (
          <TextInput
            value={text}
            onChangeText={setText}
            autoFocus
            selectTextOnFocus
            onBlur={save}
            onSubmitEditing={save}
            returnKeyType="done"
            placeholder={t('Wat wil je doen?', 'What do you want to do?')}
            placeholderTextColor={COLORS.muted}
            style={styles.listInput}
            accessibilityLabel={t('Wat wil je doen?', 'What do you want to do?')}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(`Wat voor ${label}`, `What for ${label}`)}
            onPress={() => {
              setText(ownTitle);
              setEditing('title');
            }}
            hitSlop={{ top: 2, bottom: 6 }}
          >
            <Text style={[styles.listTitle, !shown && styles.listTitleEmpty, task.done && styles.struck]}>
              {shown || t('Wat wil je doen?', 'What do you want to do?')}
            </Text>
          </Pressable>
        )}
        {missed ? <Text style={styles.missedSmall}>{t('in te halen', 'to catch up')}</Text> : null}
      </View>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.done }}
        accessibilityLabel={label}
        disabled={handle.busy}
        onPress={() => void handle.run({ op: 'taskDone', id: task.id, value: !task.done })}
        hitSlop={8}
        style={styles.listCheckHit}
      >
        <View style={[styles.listCheck, task.done && styles.taskCheckDone, missed && { borderColor: PLANNING.catchupFill }]}>
          {task.done ? <Check size={12} color={COLORS.surface} strokeWidth={3} /> : null}
        </View>
      </Pressable>
    </View>
  );
}

function LinkCard({
  icon: Icon,
  title,
  text,
  external,
  onPress,
}: {
  icon: typeof BookOpen;
  title: string;
  text: string;
  external?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityHint={external ? t('Opent in de browser', 'Opens in the browser') : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.linkCard, pressed && styles.pressed]}
    >
      <View style={styles.linkIcon}>
        <Icon size={19} color={COLORS.onYellow} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.linkTitle}>{title}</Text>
        <Text style={styles.linkText}>{text}</Text>
      </View>
      {external ? <ExternalLink size={17} color={COLORS.muted} /> : <ChevronRight size={18} color={COLORS.muted} />}
    </Pressable>
  );
}

// ── De maand ────────────────────────────────────────────────────────────────

function MonthCalendar({
  view,
  month,
  selected,
  onMonth,
  onSelect,
  right,
}: {
  view: Blok;
  month: string;
  selected: string;
  onMonth: (month: string) => void;
  onSelect: (date: string) => void;
  right?: React.ReactNode;
}) {
  return (
    <MonthGrid
      right={right}
      month={month}
      today={view.today}
      selected={selected}
      onMonth={onMonth}
      onSelect={onSelect}
      cellStyle={(date) => (view.day(date).free ? styles.cellFree : null)}
      labelOf={(date) => {
        const day = view.day(date);
        return [
          longDay(date),
          day.free ? t('vrije dag', 'day off') : null,
          ...day.exams.map((e) => t(`examen ${view.course(e.subject)?.label ?? e.subjectLabel}`, `exam ${view.course(e.subject)?.label ?? e.subjectLabel}`)),
          day.tasks.length > 0 ? `${day.tasks.length} ${day.tasks.length === 1 ? t('taak', 'task') : t('taken', 'tasks')}` : null,
        ]
          .filter(Boolean)
          .join(', ');
      }}
      marks={(date) => {
        const day = view.day(date);
        return (
          <>
            {day.exams.slice(0, 2).map((exam) => (
              <ExamBar key={exam.id} color={colourOf(view.course(exam.subject)?.colour ?? 0)} />
            ))}
            {day.tasks.length > 0 ? (
              <View style={styles.dots}>
                {day.tasks.slice(0, 4).map((task) => {
                  const missed = !task.done && task.date < view.today;
                  const course = view.course(task.subject);
                  return (
                    <View
                      key={task.id}
                      style={[
                        styles.dot,
                        {
                          backgroundColor: task.done
                            ? COLORS.line2
                            : missed
                              ? PLANNING.catchupFill
                              : course
                                ? colourOf(course.colour)
                                : COLORS.muted,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            ) : day.free ? (
              <Text style={styles.freeLabel}>{t('vrij', 'free')}</Text>
            ) : null}
          </>
        );
      }}
    />
  );
}

// ── Eén dag ─────────────────────────────────────────────────────────────────

function DayDetails({
  date,
  view,
  handle,
  onAddExam,
  onEditExam,
  onToday,
}: {
  date: string;
  view: Blok;
  handle: PlanningHandle;
  onAddExam: () => void;
  onEditExam: (exam: AppPlanningExam) => void;
  onToday?: () => void;
}) {
  const day = view.day(date);
  const isToday = date === view.today;
  const [editing, setEditing] = useState<string | null>(null);
  // Het formulier om een taak toe te voegen staat dicht tot je erom vraagt (14 december 2026): twee
  // lege velden en een grijze knop op elke dag vond de gebruiker niet gebruiksvriendelijk.
  const [adding, setAdding] = useState(false);

  const deleteExam = (exam: AppPlanningExam) => {
    const name = view.course(exam.subject)?.label ?? exam.subjectLabel;
    Alert.alert(t('Examen verwijderen?', 'Remove exam?'), t(
        `${name} op ${shortDay(exam.date)} gaat uit je blokkalender. Je taken voor dit vak blijven staan.`,
        `${name} on ${shortDay(exam.date)} will be removed from your exam calendar. Your tasks for this course stay.`,
      ), [
      { text: t('Behouden', 'Keep'), style: 'cancel' },
      { text: t('Verwijderen', 'Remove'), style: 'destructive', onPress: () => void handle.run({ op: 'deleteExam', id: exam.id }) },
    ]);
  };

  return (
    <View style={[styles.card, styles.dayCard]}>
      <View style={styles.dayHead}>
        <View style={styles.flex}>
          {isToday ? <Text style={styles.kicker}>{t('Vandaag', 'Today')}</Text> : null}
          <Text style={styles.dayTitle}>{longDay(date).replace(/^./, (c) => c.toUpperCase())}</Text>
          {day.free ? <Text style={styles.muted}>{t('Een vrije dag', 'A day off')}</Text> : null}
        </View>
        {onToday ? (
          <Pressable accessibilityRole="button" onPress={onToday} hitSlop={6} style={({ pressed }) => [styles.todayPill, pressed && styles.pressed]}>
            <Text style={styles.todayPillText}>{t('Vandaag', 'Today')}</Text>
          </Pressable>
        ) : null}
      </View>

      {day.exams.length > 0 ? (
        <View style={styles.stack}>
          <Text style={styles.label}>{t('Examens', 'Exams')}</Text>
          {day.exams.map((exam) => (
            <View key={exam.id} style={[styles.exam, { backgroundColor: colourOf(view.course(exam.subject)?.colour ?? 0) }]}>
              <GraduationCap size={17} color={ON_COURSE} />
              <Text style={styles.examText} numberOfLines={2}>
                {view.course(exam.subject)?.label ?? exam.subjectLabel}
                {exam.time ? <Text style={styles.examTime}>  {exam.time}</Text> : null}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t('Examen wijzigen', 'Edit exam')} hitSlop={8} onPress={() => onEditExam(exam)} style={styles.examAction}>
                <Pencil size={15} color={ON_COURSE} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Examen verwijderen', 'Remove exam')}
                hitSlop={8}
                disabled={handle.busy}
                onPress={() => deleteExam(exam)}
                style={styles.examAction}
              >
                <Trash2 size={15} color={ON_COURSE} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.stack}>
        <Text style={styles.label}>{t('Wat wil je doen?', 'What do you want to do?')}</Text>
        {day.tasks.length === 0 && !adding ? (
          <Text style={styles.muted}>{day.free ? (isToday ? t('Vandaag is een vrije dag. Geniet ervan.', 'Today is a day off. Enjoy it.') : t('Niets gepland: je neemt vrij.', 'Nothing planned: you take the day off.')) : t('Nog niets gepland.', 'Nothing planned yet.')}</Text>
        ) : (
          day.tasks.map((task) =>
            editing === task.id ? (
              <TaskForm
                key={task.id}
                view={view}
                date={task.date}
                task={task}
                busy={handle.busy}
                onSubmit={async (input) => {
                  const ok = await handle.run({ op: 'updateTask', id: task.id, task: input });
                  if (ok) setEditing(null);
                  return ok;
                }}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <TaskRow key={task.id} task={task} view={view} handle={handle} onEdit={() => setEditing(task.id)} />
            ),
          )
        )}
        {adding ? (
          <>
            <View style={styles.divider} />
            <TaskForm
              view={view}
              date={date}
              busy={handle.busy}
              autoFocus
              onSubmit={(input) => handle.run({ op: 'addTask', task: input })}
              onCancel={() => setAdding(false)}
              cancelLabel={t('Klaar', 'Done')}
            />
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={() => setAdding(true)}
            style={({ pressed }) => [styles.addTask, pressed && styles.pressed]}
          >
            <Plus size={18} color={COLORS.strong} />
            <Text style={styles.addTaskText}>{t('Taak toevoegen', 'Add a task')}</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.dayActions}>
        <Pressable accessibilityRole="button" onPress={onAddExam} style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}>
          <GraduationCap size={15} color={COLORS.ink} />
          <Text style={styles.smallButtonText}>{t('Examen toevoegen', 'Add exam')}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: day.free }}
          disabled={handle.busy}
          onPress={() => void handle.run({ op: 'freeDay', date, value: !day.free })}
          style={({ pressed }) => [styles.smallButton, day.free && styles.smallButtonOn, pressed && styles.pressed]}
        >
          {day.free ? <Check size={15} color={COLORS.onSelected} strokeWidth={2.6} /> : <Coffee size={15} color={COLORS.ink} />}
          <Text style={[styles.smallButtonText, day.free && styles.smallButtonTextOn]}>{t('Vrije dag', 'Day off')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function TaskRow({ task, view, handle, onEdit }: { task: AppPlanningTask; view: Blok; handle: PlanningHandle; onEdit: () => void }) {
  const course = view.course(task.subject);
  const missed = !task.done && task.date < view.today;
  const showTitle = !course || task.title !== course.label;
  const label = course && showTitle ? `${course.label}: ${task.title}` : task.title;
  return (
    <View style={[styles.task, missed && styles.taskMissed]}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.done }}
        accessibilityLabel={label}
        disabled={handle.busy}
        onPress={() => void handle.run({ op: 'taskDone', id: task.id, value: !task.done })}
        hitSlop={8}
        style={styles.taskCheckHit}
      >
        <View style={[styles.taskCheck, task.done && styles.taskCheckDone, missed && { borderColor: PLANNING.catchupFill }]}>
          {task.done ? <Check size={13} color={COLORS.surface} strokeWidth={3} /> : null}
        </View>
      </Pressable>
      <View style={styles.flex}>
        {course ? (
          <View style={styles.taskCourse}>
            <View style={[styles.swatchSmall, { backgroundColor: colourOf(course.colour) }]} />
            <Text style={styles.taskCourseText} numberOfLines={1}>
              {course.label}
            </Text>
          </View>
        ) : null}
        {showTitle ? <Text style={[styles.taskTitle, task.done && styles.struck]}>{task.title}</Text> : null}
        {missed ? <Text style={styles.missedSmall}>{t('in te halen', 'to catch up')}</Text> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t(`${label} wijzigen`, `Edit ${label}`)} hitSlop={6} onPress={onEdit} style={styles.iconHit}>
        <Pencil size={15} color={COLORS.muted} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} verwijderen`}
        hitSlop={6}
        disabled={handle.busy}
        onPress={() => void handle.run({ op: 'deleteTask', id: task.id })}
        style={styles.iconHit}
      >
        <Trash2 size={15} color={COLORS.muted} />
      </Pressable>
    </View>
  );
}

// ── Formulieren ─────────────────────────────────────────────────────────────

type Picked = { key: string; label: string };

/**
 * Een vak kiezen: een van je eigen vakken (examens, taken, lessenrooster), een
 * vak uit de catalogus van Burgieclan, of gewoon een naam die je intypt. Zoals
 * de keuzelijst op Burgieclan, maar in de lijst eronder in plaats van in een
 * zwevend menu.
 */
function CoursePicker({
  view,
  value,
  onChange,
  placeholder,
}: {
  view: Blok;
  value: Picked | null;
  onChange: (course: Picked | null) => void;
  placeholder: string;
}) {
  const { locale } = useApp();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  // Wat de catalogus antwoordde, samen met de vraag: een antwoord op een oudere vraag telt niet.
  const [result, setResult] = useState<{ query: string; courses: Picked[] }>({ query: '', courses: [] });
  const typed = query.trim().replace(/\s+/g, ' ');
  const found = result.query === typed ? result.courses : [];

  useEffect(() => {
    if (typed.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchBurgieclanCourses(locale, typed, controller.signal)
        .then((answer) =>
          setResult({ query: typed, courses: answer.courses.slice(0, 5).map((c) => ({ key: `course:${c.id}`, label: c.name })) }),
        )
        .catch(() => undefined);
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [typed, locale]);

  if (value) {
    const own = view.course(value.key);
    return (
      <View style={styles.picked}>
        <View style={[styles.swatchSmall, { backgroundColor: own ? colourOf(own.colour) : COLORS.line2 }]} />
        <Text style={styles.pickedText} numberOfLines={2}>
          {value.label}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${value.label} wissen`} hitSlop={8} onPress={() => onChange(null)}>
          <X size={16} color={COLORS.muted} />
        </Pressable>
      </View>
    );
  }

  const needle = typed.toLowerCase();
  const own = view.options.filter((o) => !needle || o.label.toLowerCase().includes(needle)).slice(0, needle ? 5 : 8);
  const catalogue = found.filter((c) => !own.some((o) => o.key === c.key));
  const exact = [...own, ...catalogue].some((o) => o.label.toLowerCase() === needle);
  const open = focused || typed.length > 0;

  return (
    <View>
      <TextInput
        value={query}
        onChangeText={setQuery}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 150)}
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        autoCorrect={false}
        style={styles.input}
        accessibilityLabel={t('Vak', 'Course')}
      />
      {open && (own.length > 0 || catalogue.length > 0 || typed) ? (
        <View style={styles.suggestions}>
          {own.map((o) => (
            <Suggestion key={o.key} label={o.label} colour={view.course(o.key) ? colourOf(view.course(o.key)!.colour) : COLORS.line2} onPress={() => onChange(o)} />
          ))}
          {catalogue.map((o) => (
            <Suggestion key={o.key} label={o.label} onPress={() => onChange(o)} />
          ))}
          {typed && !exact ? (
            <Suggestion label={t(`‘${typed}’ als eigen vak`, `‘${typed}’ as your own course`)} onPress={() => onChange({ key: `name:${typed}`, label: typed })} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Suggestion({ label, colour, onPress }: { label: string; colour?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
      <View style={[styles.swatchSmall, { backgroundColor: colour ?? COLORS.line2 }]} />
      <Text style={styles.suggestionText} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

function TaskForm({
  view,
  date,
  task,
  busy,
  onSubmit,
  onCancel,
  cancelLabel,
  autoFocus,
}: {
  view: Blok;
  date: string;
  task?: AppPlanningTask;
  busy: boolean;
  onSubmit: (input: { date: string; subject: string | null; title: string }) => Promise<boolean>;
  onCancel?: () => void;
  cancelLabel?: string;
  autoFocus?: boolean;
}) {
  const [course, setCourse] = useState<Picked | null>(
    task?.subject ? { key: task.subject, label: view.course(task.subject)?.label ?? task.subjectLabel ?? task.subject } : null,
  );
  const [title, setTitle] = useState(task && (!task.subject || task.title !== task.subjectLabel) ? task.title : '');
  const ready = Boolean(title.trim() || course);

  const submit = async () => {
    if (!ready) return;
    // Een vak zonder titel is ook een plan; Burgieclan neemt dan de naam van het vak.
    const sameAsCourse = course && title.trim() === course.label;
    const ok = await onSubmit({ date: task?.date ?? date, subject: course?.key ?? null, title: sameAsCourse ? '' : title.trim() });
    if (ok && !task) {
      setTitle('');
      setCourse(null);
    }
  };

  return (
    <View style={styles.form}>
      <CoursePicker view={view} value={course} onChange={setCourse} placeholder={t('Vak (optioneel)', 'Course (optional)')} />
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder={t('Wat? bv. H1 - H3, lesvideo 1 - 2', 'What? e.g. Ch1 - Ch3, lecture video 1 - 2')}
        autoFocus={autoFocus}
        placeholderTextColor={COLORS.muted}
        style={styles.input}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        accessibilityLabel={t('Wat wil je doen?', 'What do you want to do?')}
      />
      <View style={styles.formActions}>
        {onCancel ? (
          <Pressable accessibilityRole="button" onPress={onCancel} hitSlop={6}>
            <Text style={styles.link}>{cancelLabel ?? t('Annuleren', 'Cancel')}</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          disabled={!ready || busy}
          onPress={() => void submit()}
          style={({ pressed }) => [styles.addButton, (!ready || busy) && styles.disabled, pressed && styles.pressed]}
        >
          <Text style={styles.addButtonText}>{task ? t('Opslaan', 'Save') : t('Toevoegen', 'Add')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const TIME = /^([01]?\d|2[0-3])[:.u]([0-5]\d)$/;

function ExamSheet({
  view,
  handle,
  date,
  exam,
  onDone,
}: {
  view: Blok;
  handle: PlanningHandle;
  date: string;
  exam: AppPlanningExam | null;
  onDone: (date: string | null) => void;
}) {
  const [course, setCourse] = useState<Picked | null>(
    exam ? { key: exam.subject, label: view.course(exam.subject)?.label ?? exam.subjectLabel } : null,
  );
  const [time, setTime] = useState(exam?.time ?? '');
  // In uren, zoals mensen het zeggen; drie tenzij anders ingevuld (16 december 2026).
  const [hours, setHours] = useState(String((exam?.duration ?? EXAM_MINUTES) / 60).replace('.', IS_EN ? '.' : ','));
  const minutes = Math.round(Number(hours.trim().replace(',', '.')) * 60);
  const hoursInvalid = !Number.isFinite(minutes) || minutes < 15 || minutes > 720;
  const trimmed = time.trim();
  const match = TIME.exec(trimmed);
  const timeValue = match ? `${match[1].padStart(2, '0')}:${match[2]}` : null;
  const timeInvalid = trimmed !== '' && !timeValue;

  const save = async () => {
    if (!course || timeInvalid || hoursInvalid) return;
    const input = { subject: course.key, date, time: timeValue, duration: minutes === EXAM_MINUTES ? null : minutes };
    const ok = await handle.run(exam ? { op: 'updateExam', id: exam.id, exam: input } : { op: 'addExam', exam: input });
    if (ok) onDone(date);
  };

  return (
    <Sheet visible title={exam ? t('Examen wijzigen', 'Edit exam') : t(`Examen op ${shortDay(date)}`, `Exam on ${shortDay(date)}`)} onClose={() => onDone(null)}>
      <Text style={styles.muted}>
        {exam
          ? t('Een andere dag kies je door het examen hier te verwijderen en op die dag opnieuw toe te voegen.', 'To pick another day, remove the exam here and add it again on that day.')
          : t(
              `Dit examen komt op ${longDay(date)}. Een andere dag? Sluit dit blad en tik eerst die dag aan in de kalender.`,
              `This exam goes on ${longDay(date)}. Another day? Close this sheet and tap that day in the calendar first.`,
            )}
      </Text>
      <Text style={styles.label}>{t('Vak', 'Course')}</Text>
      <CoursePicker view={view} value={course} onChange={setCourse} placeholder={t('Zoek een vak of typ een naam', 'Search a course or type a name')} />
      <Text style={styles.label}>{t('Uur (optioneel)', 'Time (optional)')}</Text>
      <TextInput
        value={time}
        onChangeText={setTime}
        placeholder="09:00"
        placeholderTextColor={COLORS.muted}
        keyboardType="numbers-and-punctuation"
        style={[styles.input, timeInvalid && styles.inputInvalid]}
        accessibilityLabel={t('Uur van het examen', 'Time of the exam')}
      />
      {timeInvalid ? <Text style={styles.error}>{t('Schrijf het uur als 09:00.', 'Write the time as 09:00.')}</Text> : null}
      <Text style={styles.label}>{t('Duur in uren', 'Length in hours')}</Text>
      <TextInput
        value={hours}
        onChangeText={setHours}
        placeholder="3"
        placeholderTextColor={COLORS.muted}
        keyboardType="decimal-pad"
        style={[styles.input, hoursInvalid && styles.inputInvalid]}
        accessibilityLabel={t('Hoe lang het examen duurt, in uren', 'How long the exam takes, in hours')}
      />
      {hoursInvalid ? <Text style={styles.error}>{t('Tussen een kwartier en twaalf uur, bv. 3 of 2,5.', 'Between a quarter of an hour and twelve hours, e.g. 3 or 2.5.')}</Text> : null}
      <Button label={exam ? t('Opslaan', 'Save') : t('Examen toevoegen', 'Add exam')} busy={handle.busy} disabled={!course || timeInvalid || hoursInvalid} onPress={() => void save()} />
    </Sheet>
  );
}

/**
 * Je vakken als tijdlijn onder de kalender (december 2026, ontwerp 1B uit
 * https://claude.ai/artifact/16mxCiS7JifxE1ztZW7o4v): de dag groot links, een lijn in de kleur
 * van het vak, en de naam volledig. Daarvoor stond elk vak als losse kaart onder elkaar, en dat
 * was te lang. Een tik zet de kalender op die dag. Een vak zonder examen staat onderaan.
 * Standaard dichtgeklapt (14 december 2026, op vraag van de gebruiker): de kalender zegt al
 * waar je examens vallen, en open duwde de tijdlijn de dag eronder ver weg. Om dezelfde reden
 * staat er geen "Nog 24 dagen tot je volgende examen" meer boven de kalender.
 */
function CourseTimeline({ view, onSelect, onAdd }: { view: Blok; onSelect: (date: string) => void; onAdd: () => void }) {
  const [open, setOpen] = useState(false);
  const planned = view.courses.filter((c) => c.exam).length;
  return (
    <View style={[styles.card, styles.timeline, !open && styles.timelineClosed]}>
      <View style={styles.timelineHead}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((value) => !value)}
          style={({ pressed }) => [styles.timelineToggle, pressed && styles.pressed]}
        >
          <Text style={styles.timelineTitle}>{t('Je examens', 'Your exams')}</Text>
          <Text style={styles.timelineCount}>{planned === 1 ? t('1 examen', '1 exam') : t(`${planned} examens`, `${planned} exams`)}</Text>
          <ChevronDown size={20} color={COLORS.muted} style={open ? styles.flipped : undefined} />
        </Pressable>
        <InfoButton
          title={t('Je blok', 'Your exam period')}
          text={t(
            'Zet je examens in de kalender en plan per dag wat je wil doen. Tik op een dag om te beginnen.',
            'Put your exams in the calendar and plan what you want to do each day. Tap a day to start.',
          )}
        />
      </View>
      {open ? (
        <View style={styles.timelineBody}>
      {view.courses.map((c, index) => {
        const last = index === view.courses.length - 1;
        const exam = c.exam;
        const meta = [
          exam ? (exam.date >= view.today ? dayDistance(exam.date, view.today) : shortDay(exam.date)) : t('Geen examen ingevuld', 'No exam set'),
          exam?.time ?? null,
          c.tasks > 0 ? t(`${c.done}/${c.tasks} gedaan`, `${c.done}/${c.tasks} done`) : null,
        ]
          .filter(Boolean)
          .join(', ');
        return (
          <Pressable
            key={c.key}
            accessibilityRole="button"
            accessibilityLabel={`${c.label}, ${exam ? longDay(exam.date) : ''} ${meta}`}
            disabled={!exam}
            onPress={() => exam && onSelect(exam.date)}
            style={({ pressed }) => [styles.timelineRow, pressed && styles.pressed]}
          >
            <View style={styles.timelineDate}>
              <Text style={[styles.timelineDay, exam && exam.date < view.today && styles.timelinePast]}>
                {exam ? Number(exam.date.slice(8, 10)) : ''}
              </Text>
              <Text style={styles.timelineWeekday}>
                {exam ? `${WEEKDAYS[weekdayOf(exam.date)]} ${MONTHS_LONG[Number(exam.date.slice(5, 7)) - 1].slice(0, 3)}` : ''}
              </Text>
            </View>
            <View style={styles.timelineRail}>
              <View style={[styles.timelineDot, { backgroundColor: colourOf(c.colour) }]} />
              {last ? null : <View style={styles.timelineLine} />}
            </View>
            <View style={styles.timelineText}>
              <Text style={styles.timelineName}>{c.label}</Text>
              <Text style={styles.timelineMeta}>{meta}</Text>
              {c.missed > 0 ? (
                <Text style={styles.missedSmall}>
                  {c.missed === 1 ? t('1 taak in te halen', '1 task to catch up') : t(`${c.missed} taken in te halen`, `${c.missed} tasks to catch up`)}
                </Text>
              ) : null}
            </View>
          </Pressable>
        );
      })}
      <Pressable
        accessibilityRole="button"
        onPress={onAdd}
        style={({ pressed }) => [styles.timelineAdd, pressed && styles.pressed]}
      >
        <Plus size={18} color={COLORS.strong} />
        <Text style={styles.timelineAddText}>{t('Examen toevoegen', 'Add exam')}</Text>
      </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Of je groepen in Samen blokken je examens zien (december 2026): standaard wel. Enkel
 * het vak, de dag en het uur; je taken niet. Staat bij je examens, want daar vul je ze in.
 */
function ShareExams() {
  const { locale, viewer } = useApp();
  const resource = useResource<AppStudyExamsSoon>('studeren-examens', () => fetchStudyExamsSoon(locale), locale, Boolean(viewer));
  const [busy, setBusy] = useState(false);
  // Wat je net koos, tot de server het bevestigt.
  const [chosen, setChosen] = useState<boolean | null>(null);
  const share = chosen ?? resource.data?.shareExams;
  if (!viewer || share === undefined) return null;
  const change = async (next: boolean) => {
    setBusy(true);
    setChosen(next);
    try {
      await setShareExams(next, locale);
      await resource.reload();
    } catch (error) {
      setChosen(null);
      Alert.alert(t('Niet gelukt', 'That did not work'), messageFor(error instanceof Error ? error : null));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={styles.shareCard}>
      <View style={styles.flexShrink}>
        <Text style={styles.shareTitle}>{t('Je groepen zien je examens', 'Your groups see your exams')}</Text>
        <Text style={styles.shareText}>
          {t(
            'In Samen blokken: het vak, de dag en het uur, zodat ze je succes kunnen wensen. Je taken niet.',
            'In Study together: the course, the day and the time, so they can wish you luck. Not your tasks.',
          )}
        </Text>
      </View>
      <Switch
        value={share}
        disabled={busy}
        onValueChange={(next) => void change(next)}
        trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
        thumbColor={COLORS.plate}
        accessibilityLabel={t('Je groepen zien je examens', 'Your groups see your exams')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  shareCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.lg,
    ...CARD_SHADOW,
  },
  shareTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  shareText: { ...TYPE.small, color: COLORS.muted },
  gap: { gap: 0 },
  content: { paddingHorizontal: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  pressed: { opacity: 0.65 },
  disabled: { opacity: 0.4 },
  muted: { ...TYPE.small, color: COLORS.muted },
  label: { fontFamily: FONTS.semibold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', color: COLORS.muted },
  kicker: { fontFamily: FONTS.semibold, fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: PLANNING.lectureText },
  link: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.ink, textDecorationLine: 'underline' },
  error: { ...TYPE.small, color: COLORS.dangerInk },
  struck: { textDecorationLine: 'line-through', color: COLORS.muted },
  stack: { gap: SPACING.sm },
  divider: { height: 1, backgroundColor: COLORS.line, marginVertical: 2 },

  card: { backgroundColor: COLORS.surface, borderRadius: 20, ...CARD_SHADOW },

  hero: { paddingHorizontal: SPACING.xs, gap: 2 },
  heroHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  heroTitle: { ...TYPE.heading, color: COLORS.ink },
  heroText: { ...TYPE.body, color: COLORS.body },

  catchup: {
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: 16,
    backgroundColor: PLANNING.catchupBg,
    borderWidth: 1,
    borderColor: PLANNING.catchupBorder,
  },
  catchupText: { ...TYPE.small, color: PLANNING.catchupText },
  catchupStrong: { fontFamily: FONTS.semibold },
  catchupButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: PLANNING.catchupText,
  },
  catchupButtonText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.plate },

  monthHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.md, paddingTop: SPACING.md, paddingBottom: SPACING.xs },
  monthTitle: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, flex: 1, textTransform: 'capitalize' },
  monthNav: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row', paddingHorizontal: 6 },
  weekday: { flex: 1, textAlign: 'center', ...TYPE.small, fontSize: 11.5, color: COLORS.muted, paddingVertical: 4 },
  cell: {
    flex: 1,
    height: 58,
    alignItems: 'center',
    paddingTop: 4,
    gap: 2,
    borderRadius: 12,
    marginVertical: 1,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  cellFree: { backgroundColor: COLORS.paper2 },
  cellSelected: { borderColor: COLORS.ink },
  dayNumber: { minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dayToday: { backgroundColor: COLORS.yellow },
  dayText: { fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  dayTextToday: { color: COLORS.onYellow },
  dayOutside: { color: COLORS.line2 },
  examBar: { width: '72%', height: 5, borderRadius: 3 },
  dots: { flexDirection: 'row', gap: 3 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  freeLabel: { fontFamily: FONTS.medium, fontSize: 9.5, color: COLORS.muted },

  // Dicht zo laag mogelijk (16 december 2026): de dag eronder moet zonder scrollen in beeld komen.
  timeline: { paddingHorizontal: SPACING.md, paddingTop: SPACING.xs, paddingBottom: SPACING.xs },
  timelineClosed: { paddingBottom: SPACING.xs },
  timelineHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  timelineToggle: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 40 },
  timelineTitle: { flex: 1, ...TYPE.cardTitle, color: COLORS.ink },
  timelineCount: { ...TYPE.small, color: COLORS.muted },
  timelineBody: { paddingTop: SPACING.xs },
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
  timelineAdd: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44, paddingLeft: 38 + SPACING.md },
  timelineAddText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  swatchSmall: { width: 10, height: 10, borderRadius: 3 },

  layoutButton: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 30, paddingHorizontal: 10, borderRadius: 999, backgroundColor: COLORS.paper2 },
  layoutButtonText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.ink },

  list: { paddingBottom: SPACING.xs, overflow: 'hidden' },
  listMonthRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingLeft: SPACING.md, paddingRight: SPACING.sm, paddingTop: SPACING.md, paddingBottom: 6 },
  listMonth: { flex: 1, fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, textTransform: 'capitalize' },
  listPast: { height: 30, justifyContent: 'center', paddingHorizontal: 4 },
  listPastText: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.muted },
  listDay: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 7, paddingRight: SPACING.sm },
  listDayLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  listDate: { width: 50, alignItems: 'center', paddingTop: 1 },
  listDayNumberWrap: { minWidth: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  listToday: { backgroundColor: COLORS.yellow },
  listDayNumber: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  listDayNumberToday: { color: COLORS.onYellow },
  listWeekend: { color: COLORS.muted },
  listWeekday: { fontFamily: FONTS.medium, fontSize: 11, lineHeight: 13, color: COLORS.muted },
  listPlus: { marginTop: 3 },
  listItems: { flex: 1, minWidth: 0, gap: 6 },
  listEmpty: { ...TYPE.small, color: COLORS.line2, paddingTop: 5 },
  listExam: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 30, paddingHorizontal: 10, borderRadius: 8 },
  listExamText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14, color: ON_COURSE },
  listExamTime: { fontFamily: FONTS.medium, fontSize: 13, color: ON_COURSE, fontVariant: ['tabular-nums'] },
  listTask: { flexDirection: 'row', alignItems: 'stretch', gap: 8, borderRadius: 6 },
  listBar: { width: 3, borderRadius: 2 },
  listDone: { opacity: 0.4 },
  listTaskBody: { flex: 1, minWidth: 0, paddingVertical: 1 },
  listCourseText: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 15 },
  listTitle: { fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 19, color: COLORS.ink },
  listTitleEmpty: { color: COLORS.line2 },
  listInput: { minHeight: 32, marginTop: 2, paddingHorizontal: SPACING.sm, borderRadius: 8, borderWidth: 1, borderColor: COLORS.controlBorder, backgroundColor: COLORS.surface, fontFamily: FONTS.regular, fontSize: 14.5, color: COLORS.ink },
  listCheckHit: { width: 32, alignItems: 'center', justifyContent: 'center' },
  listCheck: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: COLORS.controlBorder, alignItems: 'center', justifyContent: 'center' },
  listFoot: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44, paddingHorizontal: SPACING.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  listFootText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  missedSmall: { fontFamily: FONTS.medium, fontSize: 12, color: PLANNING.catchupText },

  dayCard: { padding: SPACING.lg, gap: SPACING.md },
  dayTitle: { ...TYPE.heading, color: COLORS.ink },
  freeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  freeText: { ...TYPE.body, color: COLORS.body },
  exam: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.md, paddingVertical: 10, borderRadius: 12 },
  examText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14.5, color: ON_COURSE },
  examTime: { fontFamily: FONTS.regular, opacity: 0.85 },
  examAction: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },

  task: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, paddingRight: 2 },
  taskMissed: { backgroundColor: PLANNING.catchupBg },
  taskCheckHit: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  taskCheck: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: COLORS.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskCheckDone: { backgroundColor: COLORS.ink, borderColor: COLORS.ink },
  taskCourse: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  taskCourseText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink, flexShrink: 1 },
  taskTitle: { ...TYPE.body, color: COLORS.ink },
  iconHit: { width: 34, height: 40, alignItems: 'center', justifyContent: 'center' },

  form: { gap: SPACING.sm },
  formActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: SPACING.lg },
  input: {
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
    ...TYPE.body,
    color: COLORS.ink,
  },
  inputInvalid: { borderColor: COLORS.dangerLine },
  picked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
  },
  pickedText: { ...TYPE.body, color: COLORS.ink, flex: 1 },
  suggestions: {
    marginTop: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  suggestion: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.md, minHeight: 42, borderTopWidth: 1, borderTopColor: COLORS.line },
  suggestionText: { ...TYPE.small, fontSize: 14, color: COLORS.ink, flex: 1 },
  addButton: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.ink,
  },
  addButtonText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.paper },

  dayActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flexWrap: 'wrap' },
  dayHead: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm },
  todayPill: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.paper,
  },
  todayPillText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },
  addTask: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.line2,
  },
  addTaskText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  smallButtonOn: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  smallButtonTextOn: { color: COLORS.onSelected },
  smallButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.line2,
  },
  smallButtonText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.ink },

  linkCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: 18,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  linkIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.yellow,
  },
  linkTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  linkText: { ...TYPE.small, color: COLORS.muted },
});
