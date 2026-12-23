import * as WebBrowser from 'expo-web-browser';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronRight,
  Coffee,
  Ellipsis,
  ExternalLink,
  GraduationCap,
  List,
  Pencil,
  Play,
  Plus,
  Repeat,
  Timer,
  Trash2,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { AppPlanningExam, AppPlanningTask, AppStudyExamsSoon } from '../../api/contract';
import { fetchStudyExamsSoon, fetchStudyStats, setShareExams } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { setNextStudy } from '../../blokken/next';
import { syncBlokReminders, updateBlokReminders, useBlokReminders } from '../../blokReminders';
import { formatSpan } from '../../format';
import { IS_EN, t } from '../../i18n';
import { kurtLinkFor, useFavoriteLibrary } from '../../library';
import { alertNotificationsDenied, allowLocalNotifications } from '../../localNotifications';
import { useTabRouter } from '../../navigation';
import { buildBlok, dayDistance, type BlokCourse, type BlokView as Blok } from '../../planning/blok';
import { examNoteOf, forgetExamNote, NOTE_LENGTH, ROOM_LENGTH, saveExamNote, useExamNotes } from '../../planning/examNotes';
import { addDays, EXAM_MINUTES, shortDay, weekdayOf } from '../../planning/grid';
import { nowInLeuven } from '../../planning/now';
import { movesBefore, pushBack, stepTasks, taskOn, type BlokStep } from '../../planning/spread';
import type { PlanningHandle } from '../../planning/usePlanning';
import { getPref, setPref } from '../../storage';
import { useApp } from '../../state/app';
import { useKeepFresh } from '../../useKeepFresh';
import { COLORS, FONTS, ON_COURSE, PLANNING, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { useLibraries } from '../LibraryCard';
import { InfoButton } from '../studies/InfoButton';
import { Button, CardList } from '../ui';
import { capital, colourOf, CoursePicker, DayField, longDay, MONTHS_LONG, typedTime, WEEKDAYS, type Picked } from './BlokForms';
import { CourseSheet } from './CourseSheet';
import { ExamBar, MonthGrid } from './MonthGrid';
import { ActionRow, Sheet } from './PlanningSheets';
import { RepeatPicker } from './RepeatPicker';
import { SpreadSheet } from './SpreadSheet';
import { Toggle } from '../Toggle';

/** Maand of lijst, onthouden op dit toestel: wie liever met de lijst werkt, krijgt die meteen. */
type Layout = 'month' | 'list';
const LAYOUT_KEY = 'planning.blok.layout';

/**
 * Het tabblad Blok van de planner van Burgieclan: een kalender die je zelf
 * invult. Je examens op hun dag, per dag wat je wil doen voor welk vak
 * (afvinken als het gedaan is), en vrije dagen. Er wordt niets voor je gepland,
 * en het werkt ook zonder lessenrooster.
 *
 * De studietimer van Burgieclan staat hier niet: in de app is dat Samen blokken, een
 * eigen tab (Studies), en die is duidelijk genoeg zonder kaart hier (16 december 2026).
 * Een bibplaats reserveer je in KURT van
 * KU Leuven; dat is een andere site en opent dus in de browser, meteen bij je
 * favoriete bib (`src/library.ts`).
 */
export function BlokView({
  handle,
  header,
  initialDate,
  initialCourse,
}: {
  handle: PlanningHandle;
  /** De dag die eerst openstaat: die van een examen of taak waarop je in de week tikte. */
  initialDate?: string;
  /** Het vak waarvan het blad meteen openstaat: je kwam van zijn pagina op Burgieclan. */
  initialCourse?: string;
  /** De werkbalk, die meeschuift met de rest. */
  header: React.ReactNode;
}) {
  const router = useTabRouter();
  const data = handle.data!;
  // Vandaag van de klok en niet uit het antwoord: dat kan van gisteren zijn, uit de cache of
  // omdat de app de nacht open bleef. "Naar morgen" zou de taak dan op vandaag zetten.
  const { date: today } = nowInLeuven();
  const view = useMemo(() => buildBlok({ ...data, today }), [data, today]);
  // `null`: vandaag, ook als dat om middernacht een andere dag wordt.
  const [chosen, setChosen] = useState<string | null>(initialDate ?? null);
  const selected = chosen ?? today;
  const setSelected = (date: string) => setChosen(date === today ? null : date);
  const [month, setMonth] = useState(selected.slice(0, 7));
  const [examSheet, setExamSheet] = useState<{ date: string | null; exam: AppPlanningExam | null; course: Picked | null } | null>(null);
  const [courseSheet, setCourseSheet] = useState<Picked | null>(null);
  // Het gevraagde vak, zodra het in de planning staat: die kan nog van voor je examen dateren.
  const [awaited, setAwaited] = useState<string | null>(initialCourse ?? null);
  const awaitedCourse = view.course(awaited);
  if (awaitedCourse) {
    setAwaited(null);
    setCourseSheet({ key: awaitedCourse.key, label: awaitedCourse.label });
  }
  const [spreading, setSpreading] = useState<{ course: Picked | null } | null>(null);
  // Wie op een dag tikte in de week, krijgt die dag, ook wie anders de lijst gebruikt.
  const [layout, setLayoutState] = useState<Layout>(() => (!initialDate && getPref(LAYOUT_KEY) === 'list' ? 'list' : 'month'));
  const setLayout = (next: Layout) => {
    setPref(LAYOUT_KEY, next);
    setLayoutState(next);
  };
  // Je favoriete bib, zodat de kaart naar KURT meteen daar opent.
  const favorite = useFavoriteLibrary();
  const library = useLibraries().data?.libraries.find((item) => item.id === favorite) ?? null;

  // Hoelang je dit academiejaar al aan elk vak zat, uit Samen blokken. Lukt dat niet, dan valt het gewoon weg.
  const { viewer } = useApp();
  const year = useResource('studeren-statistieken', () => fetchStudyStats('jaar', 0), 'jaar:0', Boolean(viewer));
  useKeepFresh(year.reload);
  const stats = year.data;
  const secondsFor = (label: string) => {
    const name = sameName(label);
    return (stats?.subjects ?? []).reduce((sum, entry) => (entry.name && sameName(entry.name) === name ? sum + entry.seconds : sum), 0);
  };
  /** De studietimer, met het vak en de taak al klaar. */
  const startTimer = (subject: string, task: string | null) => {
    setNextStudy({ subject, task });
    router.push({ pathname: '/studies', params: { tab: 'blokken' } });
  };

  // Wat je net in één tik veranderde (inhalen, herverdelen, leerstof verdelen), om dat terug te draaien.
  const [step, setStep] = useState<BlokStep | null>(null);
  const stepLeft = step ? stepTasks(step, data.block?.tasks ?? []) : [];
  const catchUp = async () => {
    const moves = view.missed.map((task) => ({ id: task.id, from: task.date, to: view.today }));
    if (!(await handle.run({ op: 'catchUp', date: view.today }))) return;
    setStep({ kind: 'caughtUp', moves });
    select(view.today);
  };
  const undoStep = async () => {
    for (const { task, from } of stepLeft) {
      if (!(await handle.run(from ? { op: 'updateTask', id: task.id, task: taskOn(task, from) } : { op: 'deleteTask', id: task.id }))) return;
    }
    setStep(null);
  };
  const moveAll = async (moves: { task: AppPlanningTask; date: string }[]) => {
    setStep({ kind: 'moved', moves: moves.map(({ task, date: to }) => ({ id: task.id, from: task.date, to })) });
    for (const { task, date: to } of moves) {
      if (!(await handle.run({ op: 'updateTask', id: task.id, task: taskOn(task, to) }))) return;
    }
  };
  /** Een dag met open taken is nu vrij: we stellen voor ze op te schuiven (`pushBack`), en enkel met die tik gebeurt het. */
  const askPush = (date: string) => {
    const { moves, stuck } = pushBack(view, date);
    const open = view.day(date).tasks.filter((task) => !task.done).length;
    if (date < view.today || open === 0) return;
    const title = open === 1 ? t('Er staat nog 1 taak op deze dag', 'There is still 1 task on this day') : t(`Er staan nog ${open} taken op deze dag`, `There are still ${open} tasks on this day`);
    const stay =
      stuck.length === 0
        ? ''
        : stuck.length === 1
          ? t(' 1 taak blijft staan, want erna is er geen open dag meer voor het examen.', ' 1 task stays, because there is no open day left before the exam.')
          : t(` ${stuck.length} taken blijven staan, want erna is er geen open dag meer voor het examen.`, ` ${stuck.length} tasks stay, because there is no open day left before the exam.`);
    if (moves.length === 0) return Alert.alert(title, stay.trim());
    const along = moves.length - (open - stuck.length);
    const to = t(`Opschuiven zet ze op ${shortDay(moves[0].date)}.`, `Moving puts ${open - stuck.length === 1 ? 'it' : 'them'} on ${shortDay(moves[0].date)}.`);
    const more =
      along === 0
        ? ''
        : along === 1
          ? t(' Wat daar stond, schuift ook een dag op: 1 taak.', ' What was there moves along: 1 task.')
          : t(` Wat daar en op de dagen erna stond, schuift mee: ${along} taken.`, ` What was there and on the days after moves along: ${along} tasks.`);
    Alert.alert(title, `${to}${more}${stay}`, [
      { text: t('Laat zo', 'Leave as is'), style: 'cancel' },
      { text: t('Opschuiven', 'Move'), onPress: () => void moveAll(moves) },
    ]);
  };
  /**
   * Een examen dat vroeger valt: taken die nu op of na die dag staan, helpen niet meer. We zeggen het
   * en stellen herverdelen voor; er verschuift niets zonder die tik.
   */
  const checkAfterExam = (course: Picked, date: string, moved: string | null) => {
    // Komt er nog een examen van dit vak, dan zijn die taken voor dat.
    if (view.exams.some((exam) => exam.subject === course.key && exam.id !== moved && exam.date > date)) return;
    const open = view.openTasks(course.key);
    const late = open.filter((task) => task.date >= date).length;
    if (late === 0 || date <= view.today) return;
    const moves = movesBefore(view, course.key, date);
    const title = late === 1 ? t('1 taak valt op of na je examen', '1 task is on or after your exam') : t(`${late} taken vallen op of na je examen`, `${late} tasks are on or after your exam`);
    const where = t(`Je examen ${course.label} is op ${shortDay(date)}.`, `Your exam ${course.label} is on ${shortDay(date)}.`);
    if (moves.length === 0) return Alert.alert(title, where);
    const spreadText =
      open.length === 1
        ? t('Herverdelen zet ze op een dag ervoor.', 'Spreading puts it on a day before.')
        : t(`Herverdelen zet je ${open.length} open taken gelijk over de dagen ervoor, in dezelfde volgorde.`, `Spreading puts your ${open.length} open tasks evenly on the days before, in the same order.`);
    Alert.alert(title, `${where} ${spreadText}`, [
      { text: t('Laat zo', 'Leave them'), style: 'cancel' },
      {
        text: t('Herverdelen', 'Spread'),
        onPress: () => void moveAll(moves),
      },
    ]);
  };

  const select = (date: string) => {
    setSelected(date);
    setMonth(date.slice(0, 7));
  };
  /** Van het blad van een vak naar een ander blad: iOS toont een tweede pas als het eerste weg is. */
  const fromCourse = (next: () => void) => {
    setCourseSheet(null);
    setTimeout(next, 350);
  };

  // Naast de knop waarmee je het deed: "Leerstof verdelen" staat onderaan, de rest bovenaan.
  const undoLow = step?.kind === 'added' && step.low;
  const undoBar =
    step && stepLeft.length > 0 ? (
      <View style={styles.undo}>
        <Text style={styles.undoText}>{stepText(step, stepLeft.length)}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={handle.busy}
          hitSlop={8}
          onPress={() => void undoStep()}
          style={({ pressed }) => (pressed || handle.busy) && styles.pressed}
        >
          <Text style={styles.undoAction}>{t('Ongedaan maken', 'Undo')}</Text>
        </Pressable>
      </View>
    ) : null;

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
              {view.missed.length === 1
                ? t('Zet ze op vandaag, of open de dag om ze ergens anders te zetten.', 'Move it to today, or open the day to put it somewhere else.')
                : t('Zet ze op vandaag, of open de dag om ze ergens anders te zetten.', 'Move them to today, or open the day to put them somewhere else.')}
            </Text>
            <Pressable
              accessibilityRole="button"
              disabled={handle.busy}
              onPress={() => void catchUp()}
              style={({ pressed }) => [styles.catchupButton, pressed && styles.pressed]}
            >
              <ArrowRight size={15} color={PLANNING.catchupBg} />
              <Text style={styles.catchupButtonText}>
                {view.missed.length === 1
                  ? t('Zet ze op vandaag', 'Move it to today')
                  : t(`Zet ${view.missed.length} taken op vandaag`, `Move ${view.missed.length} tasks to today`)}
              </Text>
            </Pressable>
          </View>
        ) : null}
        {undoLow ? null : undoBar}

        {/* Je examens boven de kalender (14 december 2026, op vraag van de gebruiker). */}
        <CourseTimeline
          view={view}
          secondsFor={secondsFor}
          onCourse={setCourseSheet}
          // Zonder dag: een examen is bijna nooit vandaag, en een verkeerde dag zie je niet staan.
          onAdd={(course) => setExamSheet({ date: null, exam: null, course })}
        />

        {layout === 'list' ? (
          <BlokList
            view={view}
            handle={handle}
            onLayout={() => setLayout('month')}
            onStart={startTimer}
            onAddExam={(date) => setExamSheet({ date, exam: null, course: null })}
            onEditExam={(exam) => setExamSheet({ date: exam.date, exam, course: null })}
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
              studied={stats?.days.find((day) => day.date === selected)?.seconds ?? 0}
              view={view}
              handle={handle}
              onStart={startTimer}
              // Vandaag staat vanzelf gekozen; enkel een dag die je zelf aantikte, vullen we in.
              onAddExam={() => setExamSheet({ date: selected === view.today ? null : selected, exam: null, course: null })}
              onEditExam={(exam) => setExamSheet({ date: exam.date, exam, course: null })}
              onStudied={() => router.push({ pathname: '/blok-statistieken', params: { dag: selected } })}
              onFreed={() => askPush(selected)}
              onToday={selected !== view.today ? () => select(view.today) : undefined}
            />
          </>
        )}

        {/* Onder de dag, zoals de gebruiker het vroeg: het hoort bij je examens, niet bij de vakken. */}
        <ShareExams />

        {undoLow ? undoBar : null}
        {/* Twee hulpmiddelen die iets berekenen; ze zetten niets uit zichzelf in je kalender. */}
        <CardList inset={0}>
          <Pressable
            key="verdelen"
            accessibilityRole="button"
            accessibilityHint={t('Zet hoofdstukken over de dagen tot je examen', 'Puts chapters on the days until your exam')}
            onPress={() => setSpreading({ course: null })}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <CalendarRange size={18} color={COLORS.strong} />
            <Text style={styles.actionText}>{t('Leerstof verdelen over dagen', 'Spread material over days')}</Text>
            <ChevronRight size={18} color={COLORS.muted} />
          </Pressable>
          <Pressable
            key="punten"
            accessibilityRole="button"
            accessibilityHint={t('Je gemiddelde, en wat je nog moet halen', 'Your average, and what you still need')}
            onPress={() => router.push('/punten')}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Calculator size={18} color={COLORS.strong} />
            <Text style={styles.actionText}>{t('Punten berekenen', 'Grade calculator')}</Text>
            <ChevronRight size={18} color={COLORS.muted} />
          </Pressable>
        </CardList>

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
      </View>

      {spreading ? (
        <SpreadSheet
          view={view}
          handle={handle}
          initial={spreading.course}
          onStart={(subject, parts) => setStep({ kind: 'added', known: new Set((data.block?.tasks ?? []).map((task) => task.id)), subject, parts, low: spreading.course === null })}
          onDone={(first) => {
            setSpreading(null);
            if (first) select(first);
          }}
        />
      ) : null}
      {courseSheet ? (
        <CourseSheet
          subject={courseSheet.key}
          label={courseSheet.label}
          seconds={secondsFor(courseSheet.label)}
          view={view}
          handle={handle}
          onClose={() => setCourseSheet(null)}
          onDay={(date) => {
            setCourseSheet(null);
            // De lijst kan geen dag openen; dan even de maand, zonder je keuze te wijzigen.
            setLayoutState('month');
            select(date);
          }}
          onMove={(moves) => setStep({ kind: 'moved', moves })}
          onExam={(exam) => fromCourse(() => setExamSheet({ date: exam?.date ?? null, exam, course: courseSheet }))}
          onSpread={() => fromCourse(() => setSpreading({ course: courseSheet }))}
          onStart={(subject, task) => {
            setCourseSheet(null);
            startTimer(subject, task);
          }}
          onOpen={(target) => {
            setCourseSheet(null);
            if (target.kind === 'room') router.push({ pathname: '/lokalen', params: { waar: target.room } });
            else if (target.kind === 'documents') router.push(`/vak/${target.id}`);
            else if (target.kind === 'cards') router.push({ pathname: '/flashcards', params: { vak: courseSheet.label } });
            else if (target.kind === 'mock') router.push({ pathname: '/proefexamen', params: { vak: courseSheet.label } });
            else router.push({ pathname: '/punten', params: { vak: courseSheet.key, naam: courseSheet.label } });
          }}
        />
      ) : null}
      {examSheet ? (
        <ExamSheet
          key={examSheet.exam?.id ?? `nieuw-${examSheet.date}`}
          view={view}
          handle={handle}
          date={examSheet.date}
          exam={examSheet.exam}
          initial={examSheet.course}
          onDone={(date, course) => {
            setExamSheet(null);
            if (!date) return;
            select(date);
            // Na het blad: iOS toont een venster pas als het weg is.
            if (course) setTimeout(() => checkAfterExam(course, date, examSheet.exam?.id ?? null), 400);
          }}
        />
      ) : null}
    </View>
  );
}

const stepText = (step: BlokStep, count: number) => {
  if (step.kind === 'caughtUp') return count === 1 ? t('1 taak staat nu op vandaag.', '1 task is now on today.') : t(`${count} taken staan nu op vandaag.`, `${count} tasks are now on today.`);
  if (step.kind === 'moved') return count === 1 ? t('1 taak verplaatst.', '1 task moved.') : t(`${count} taken verplaatst.`, `${count} tasks moved.`);
  return count === 1 ? t('1 taak toegevoegd.', '1 task added.') : t(`${count} taken toegevoegd.`, `${count} tasks added.`);
};

/** "Analyse 1" en "analyse 1 " zijn hetzelfde vak: de studietimer bewaart enkel de naam. */
const sameName = (name: string) => name.trim().toLowerCase().slice(0, 60);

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

/** Dagen vooruit als er nog geen examen zo ver staat, het meeste dat de lijst vooruit toont, en terug. */
const LIST_AHEAD = 13;
const LIST_BACK = 60;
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
  onStart,
  onAddExam,
  onEditExam,
}: {
  view: Blok;
  handle: PlanningHandle;
  onLayout: () => void;
  onStart: StartStudy;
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
    const back = addDays(view.today, -LIST_BACK);
    const start = past && all.length > 0 && all[0] < view.today ? (all[0] > back ? all[0] : back) : view.today;
    const end = addDays(view.today, LIST_MAX);
    const list: string[] = [];
    for (let date = start; date <= last && date < end; date = addDays(date, 1)) list.push(date);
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
                {adding === date ? null : <Plus size={16} color={COLORS.muted} style={styles.listPlus} />}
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
                  <ListTask key={task.id} task={task} view={view} handle={handle} onStart={onStart} />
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
 * Een taak in de lijst: het vak klein in zijn kleur (tik: de timer, verplaatsen, wijzigen of
 * verwijderen), wat je wil doen eronder (tik: meteen typen), en rechts het vakje om af te vinken.
 * Zonder vak staan er drie puntjes voor dat menu.
 */
function ListTask({ task, view, handle, onStart }: { task: AppPlanningTask; view: Blok; handle: PlanningHandle; onStart: StartStudy }) {
  const [menu, setMenu] = useState(false);
  const course = view.course(task.subject);
  const courseLabel = course?.label ?? task.subjectLabel ?? '';
  // Zonder eigen titel bewaart Burgieclan de naam van het vak als titel.
  const ownTitle = courseLabel && task.title === courseLabel ? '' : task.title;
  const [editing, setEditing] = useState<'title' | 'all' | null>(null);
  const [text, setText] = useState(ownTitle);
  // Wat net getypt is, tot de planning terugkomt met de nieuwe titel.
  const [pending, setPending] = useState<string | null>(null);
  const shown = pending ?? ownTitle;
  const missed = view.isMissed(task);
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
          <Pressable accessibilityRole="button" accessibilityLabel={t(`${label}: verplaatsen of wijzigen`, `${label}: move or edit`)} onPress={() => setMenu(true)} hitSlop={4}>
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
      {courseLabel ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(`${label}: verplaatsen of wijzigen`, `${label}: move or edit`)}
          onPress={() => setMenu(true)}
          hitSlop={8}
          style={styles.listCheckHit}
        >
          <Ellipsis size={17} color={COLORS.muted} />
        </Pressable>
      )}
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
      {menu ? (
        <TaskSheet
          task={task}
          view={view}
          handle={handle}
          onStart={onStart}
          onEdit={() => {
            setMenu(false);
            setEditing('all');
          }}
          onClose={() => setMenu(false)}
        />
      ) : null}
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
                  const missed = view.isMissed(task);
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

/** Opent de studietimer met het vak, en wat je ervoor wil afwerken, al klaar. */
type StartStudy = (subject: string, task: string | null) => void;

/** Het lokaal en je notitie, onder elkaar. */
const examFacts = (exam: AppPlanningExam, exams: AppPlanningExam[], notes: ReturnType<typeof useExamNotes>) => {
  const own = examNoteOf(exam, exams, notes);
  return own ? [own.room, own.note].filter(Boolean).join('\n') : '';
};

function DayDetails({
  date,
  studied,
  view,
  handle,
  onStart,
  onAddExam,
  onEditExam,
  onStudied,
  onFreed,
  onToday,
}: {
  date: string;
  /** Hoelang je die dag studeerde met Samen blokken, in seconden: naast wat je plande, wat het werd. */
  studied: number;
  /** De cijfers van die dag. */
  onStudied: () => void;
  view: Blok;
  handle: PlanningHandle;
  onStart: StartStudy;
  onAddExam: () => void;
  onEditExam: (exam: AppPlanningExam) => void;
  /** De dag is net op vrij gezet. */
  onFreed: () => void;
  onToday?: () => void;
}) {
  const notes = useExamNotes();
  const day = view.day(date);
  const isToday = date === view.today;
  const past = date < view.today;
  const [editing, setEditing] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const menuTask = day.tasks.find((task) => task.id === menu) ?? null;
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
      { text: t('Verwijderen', 'Remove'), style: 'destructive', onPress: () => void handle.run({ op: 'deleteExam', id: exam.id }).then((ok) => ok && forgetExamNote(exam, view.exams)) },
    ]);
  };

  return (
    <View style={[styles.card, styles.dayCard]}>
      <View style={styles.dayHead}>
        <View style={styles.flex}>
          {isToday ? <Text style={styles.kicker}>{t('Vandaag', 'Today')}</Text> : null}
          <Text style={styles.dayTitle}>{capital(longDay(date))}</Text>
          {day.free ? <Text style={styles.muted}>{t('Een vrije dag', 'A day off')}</Text> : null}
          {studied >= 60 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityHint={t('Toont waaraan, en elke keer apart', 'Shows on what, and every session')}
              onPress={onStudied}
              hitSlop={6}
              style={({ pressed }) => [styles.studied, pressed && styles.pressed]}
            >
              <Text style={styles.muted}>{t(`${formatSpan(studied)} gestudeerd`, `${formatSpan(studied)} studied`)}</Text>
              <ChevronRight size={15} color={COLORS.muted} />
            </Pressable>
          ) : null}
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
              <Text style={styles.examText} numberOfLines={6}>
                {view.course(exam.subject)?.label ?? exam.subjectLabel}
                {exam.time ? <Text style={styles.examTime}>  {exam.time}</Text> : null}
                {examFacts(exam, view.exams, notes) ? <Text style={styles.examNote}>{`\n${examFacts(exam, view.exams, notes)}`}</Text> : null}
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
        <Text style={styles.label}>{past ? t('Wat je plande', 'What you planned') : t('Wat wil je doen?', 'What do you want to do?')}</Text>
        {day.tasks.length === 0 && !adding ? (
          <Text style={styles.muted}>{day.free ? (isToday ? t('Vandaag is een vrije dag. Geniet ervan.', 'Today is a day off. Enjoy it.') : t('Niets gepland: je neemt vrij.', 'Nothing planned: you take the day off.')) : past ? t('Niets gepland.', 'Nothing planned.') : t('Nog niets gepland.', 'Nothing planned yet.')}</Text>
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
              <TaskRow key={task.id} task={task} view={view} handle={handle} onStart={onStart} onMenu={() => setMenu(task.id)} />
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
          onPress={() => void handle.run({ op: 'freeDay', date, value: !day.free }).then((ok) => ok && !day.free && onFreed())}
          style={({ pressed }) => [styles.smallButton, day.free && styles.smallButtonOn, pressed && styles.pressed]}
        >
          {day.free ? <Check size={15} color={COLORS.onSelected} strokeWidth={2.6} /> : <Coffee size={15} color={COLORS.ink} />}
          <Text style={[styles.smallButtonText, day.free && styles.smallButtonTextOn]}>{t('Vrije dag', 'Day off')}</Text>
        </Pressable>
      </View>

      {menuTask ? (
        <TaskSheet
          task={menuTask}
          view={view}
          handle={handle}
          onStart={onStart}
          onEdit={() => {
            setMenu(null);
            setEditing(menuTask.id);
          }}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </View>
  );
}

/** Hoe een taak heet, met haar vak ervoor als de titel dat niet al zegt. */
function taskLabel(task: AppPlanningTask, course: BlokCourse | null): string {
  return course && task.title !== course.label ? `${course.label}: ${task.title}` : task.title;
}

/** Wat de studietimer krijgt: het vak, en wat je ervoor wil afwerken. */
function studyOf(task: AppPlanningTask, course: BlokCourse | null): [string, string | null] {
  if (!course) return ['', task.title];
  return [course.label, task.title === course.label ? null : task.title];
}

/** Afvinken links, de timer rechts, en al de rest (verplaatsen, wijzigen, weggooien) achter een tik op de taak. */
function TaskRow({
  task,
  view,
  handle,
  onStart,
  onMenu,
}: {
  task: AppPlanningTask;
  view: Blok;
  handle: PlanningHandle;
  onStart: StartStudy;
  onMenu: () => void;
}) {
  const course = view.course(task.subject);
  const missed = view.isMissed(task);
  const showTitle = !course || task.title !== course.label;
  const label = taskLabel(task, course);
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`${label}: verplaatsen of wijzigen`, `${label}: move or edit`)}
        onPress={onMenu}
        style={({ pressed }) => [styles.taskMain, pressed && styles.pressed]}
      >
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
        <Ellipsis size={18} color={COLORS.muted} />
      </Pressable>
      {!task.done && task.date <= view.today ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(`Timer starten voor ${label}`, `Start timer for ${label}`)}
          hitSlop={4}
          onPress={() => onStart(...studyOf(task, course))}
          style={({ pressed }) => [styles.play, pressed && styles.pressed]}
        >
          <Play size={15} color={COLORS.strong} fill={COLORS.strong} />
        </Pressable>
      ) : null}
    </View>
  );
}

function TaskSheet({
  task,
  view,
  handle,
  onStart,
  onEdit,
  onClose,
}: {
  task: AppPlanningTask;
  view: Blok;
  handle: PlanningHandle;
  onStart: StartStudy;
  onEdit: () => void;
  onClose: () => void;
}) {
  const course = view.course(task.subject);
  const [picking, setPicking] = useState(false);
  const [repeating, setRepeating] = useState(false);
  // Een vrije dag slaan we over, zoals bij het verdelen en het herhalen.
  const next = view.nextWorkday;
  const tomorrow = next === addDays(view.today, 1);
  const move = (date: string) => {
    if (date === task.date) return onClose();
    // Het blad sluit pas als het lukte: anders lijkt een mislukte verplaatsing gelukt.
    void handle.run({ op: 'updateTask', id: task.id, task: taskOn(task, date) }).then((ok) => ok && onClose());
  };
  return (
    <Sheet visible title={taskLabel(task, course)} onClose={onClose}>
      <View>
        {task.done ? null : (
          <ActionRow
            icon={Timer}
            label={t('Studietimer starten', 'Start study timer')}
            onPress={() => {
              onClose();
              onStart(...studyOf(task, course));
            }}
          />
        )}
        {task.date !== view.today ? (
          <ActionRow icon={CalendarCheck} label={t('Naar vandaag', 'Move to today')} disabled={handle.busy} onPress={() => move(view.today)} />
        ) : null}
        {task.date !== next ? (
          <ActionRow
            icon={ArrowRight}
            label={tomorrow ? t('Naar morgen', 'Move to tomorrow') : t(`Naar ${shortDay(next)}`, `Move to ${shortDay(next)}`)}
            hint={tomorrow ? undefined : t('Je volgende dag die niet vrij is.', 'Your next day that is not a day off.')}
            disabled={handle.busy}
            onPress={() => move(next)}
          />
        ) : null}
        <ActionRow icon={CalendarDays} label={t('Naar een andere dag', 'Move to another day')} disabled={handle.busy} onPress={() => setPicking(!picking)} />
        {picking ? <DayField view={view} value={task.date} label={t('Dag', 'Day')} startOpen onChange={move} /> : null}
        <ActionRow icon={Repeat} label={t('Later herhalen', 'Revise later')} disabled={handle.busy && !repeating} onPress={() => setRepeating(!repeating)} />
        {repeating ? <RepeatPicker task={task} view={view} handle={handle} onDone={onClose} /> : null}
        <ActionRow icon={Pencil} label={t('Wijzigen', 'Edit')} onPress={onEdit} />
        <ActionRow
          icon={Trash2}
          label={t('Verwijderen', 'Remove')}
          destructive
          disabled={handle.busy}
          onPress={() => void handle.run({ op: 'deleteTask', id: task.id }).then((ok) => ok && onClose())}
        />
      </View>
    </Sheet>
  );
}

// ── Formulieren ─────────────────────────────────────────────────────────────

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

function ExamSheet({
  view,
  handle,
  date,
  exam,
  initial,
  onDone,
}: {
  view: Blok;
  handle: PlanningHandle;
  /** `null`: die kies je nog. */
  date: string | null;
  exam: AppPlanningExam | null;
  /** Het vak waarvoor je het opende. */
  initial: Picked | null;
  onDone: (date: string | null, course?: Picked) => void;
}) {
  const [course, setCourse] = useState<Picked | null>(
    exam ? { key: exam.subject, label: view.course(exam.subject)?.label ?? exam.subjectLabel } : initial,
  );
  const [own] = useState(() => (exam ? examNoteOf(exam, view.exams) : null));
  const [room, setRoom] = useState(own?.room ?? '');
  const [note, setNote] = useState(own?.note ?? '');
  const reminders = useBlokReminders();
  const [remind, setRemind] = useState(false);
  const [day, setDay] = useState(date);
  const [time, setTime] = useState(exam?.time ?? '');
  // In uren, zoals mensen het zeggen; drie tenzij anders ingevuld (16 december 2026).
  const [hours, setHours] = useState(String((exam?.duration ?? EXAM_MINUTES) / 60).replace('.', IS_EN ? '.' : ','));
  const minutes = Math.round(Number(hours.trim().replace(',', '.')) * 60);
  const hoursInvalid = !Number.isFinite(minutes) || minutes < 15 || minutes > 720;
  const { value: timeValue, invalid: timeInvalid } = typedTime(time);

  const save = async () => {
    if (!course || !day || timeInvalid || hoursInvalid) return;
    const input = { subject: course.key, date: day, time: timeValue, duration: minutes === EXAM_MINUTES ? null : minutes };
    const ok = await handle.run(exam ? { op: 'updateExam', id: exam.id, exam: input } : { op: 'addExam', exam: input });
    if (!ok) return;
    saveExamNote({ subject: course.key, date: day }, { room, note }, view.exams, exam ?? undefined);
    if (remind) {
      if (await allowLocalNotifications()) updateBlokReminders({ exam: true });
      else alertNotificationsDenied();
    } else syncBlokReminders();
    // Het venster over je taken enkel voor een nieuw of vervroegd examen, niet telkens je het lokaal invult.
    onDone(day, !exam || day < exam.date || course.key !== exam.subject ? course : undefined);
  };

  return (
    <Sheet visible title={exam ? t('Examen wijzigen', 'Edit exam') : t('Examen toevoegen', 'Add exam')} onClose={() => onDone(null)}>
      <Text style={styles.label}>{t('Vak', 'Course')}</Text>
      <CoursePicker view={view} value={course} onChange={setCourse} placeholder={t('Zoek een vak of typ een naam', 'Search a course or type a name')} />
      <Text style={styles.label}>{t('Dag', 'Day')}</Text>
      <DayField view={view} value={day} label={t('Dag', 'Day')} onChange={setDay} />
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
      <Text style={styles.label}>{t('Lokaal (optioneel)', 'Room (optional)')}</Text>
      <TextInput
        value={room}
        onChangeText={setRoom}
        placeholder={t('bv. 200C 00.03', 'e.g. 200C 00.03')}
        placeholderTextColor={COLORS.muted}
        maxLength={ROOM_LENGTH}
        style={styles.input}
        accessibilityLabel={t('Lokaal van het examen', 'Room of the exam')}
      />
      <Text style={styles.label}>{t('Niet vergeten (optioneel)', "Don't forget (optional)")}</Text>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder={t('bv. open boek, rekenmachine', 'e.g. open book, calculator')}
        placeholderTextColor={COLORS.muted}
        maxLength={NOTE_LENGTH}
        style={styles.input}
        accessibilityLabel={t('Wat je niet mag vergeten', 'What not to forget')}
      />
      <Text style={styles.muted}>{t('Het lokaal en je notitie blijven op dit toestel.', 'The room and your note stay on this device.')}</Text>
      {/* De melding staat standaard uit; hier is het moment dat je ze wil. */}
      {reminders.exam || Platform.OS === 'web' ? null : (
        <View style={styles.freeRow}>
          <Text style={[styles.freeText, styles.flex]}>{t('Herinner me de avond ervoor', 'Remind me the evening before')}</Text>
          <Toggle
            value={remind}
            onValueChange={setRemind}
            accessibilityLabel={t('Herinner me de avond voor een examen', 'Remind me the evening before an exam')}
          />
        </View>
      )}
      <Button label={exam ? t('Opslaan', 'Save') : t('Examen toevoegen', 'Add exam')} busy={handle.busy} disabled={!course || !day || timeInvalid || hoursInvalid} onPress={() => void save()} />
    </Sheet>
  );
}

/**
 * Je vakken als tijdlijn onder de kalender (december 2026, ontwerp 1B uit
 * https://claude.ai/artifact/16mxCiS7JifxE1ztZW7o4v): de dag groot links, een lijn in de kleur
 * van het vak, en de naam volledig. Daarvoor stond elk vak als losse kaart onder elkaar, en dat
 * was te lang. Een tik opent alles over dat vak (`CourseSheet`), met van daaruit de dag van je
 * examen. Een vak zonder examen staat onderaan, en daaronder gedempt de rest van je
 * lessenrooster: hun examen vergeet je anders zonder dat iets het zegt.
 * Standaard dichtgeklapt (14 december 2026, op vraag van de gebruiker): de kalender zegt al
 * waar je examens vallen, en open duwde de tijdlijn de dag eronder ver weg. Om dezelfde reden
 * staat er geen "Nog 24 dagen tot je volgende examen" meer boven de kalender.
 */
function CourseTimeline({
  view,
  secondsFor,
  onCourse,
  onAdd,
}: {
  view: Blok;
  /** Hoelang je dit academiejaar aan een vak zat. */
  secondsFor: (label: string) => number;
  onCourse: (course: Picked) => void;
  onAdd: (course: Picked | null) => void;
}) {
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
          title={t('Je blok', 'Your exam calendar')}
          text={t(
            'Zet je examens in de kalender en plan per dag wat je wil doen. Tik op een dag om te beginnen.',
            'Put your exams in the calendar and plan what you want to do each day. Tap a day to start.',
          )}
        />
      </View>
      {open ? (
        <View style={styles.timelineBody}>
      {view.courses.map((c, index) => {
        const last = index === view.courses.length - 1 && view.unplanned.length === 0;
        const seconds = secondsFor(c.label);
        const exam = c.exam;
        const meta = [
          exam ? (exam.date >= view.today ? dayDistance(exam.date, view.today) : shortDay(exam.date)) : t('Geen examen ingevuld', 'No exam set'),
          exam?.time ?? null,
          c.tasks > 0 ? t(`${c.done}/${c.tasks} gedaan`, `${c.done}/${c.tasks} done`) : null,
          seconds >= 60 ? t(`${formatSpan(seconds)} gestudeerd`, `${formatSpan(seconds)} studied`) : null,
        ]
          .filter(Boolean)
          .join(', ');
        return (
          <Pressable
            key={c.key}
            accessibilityRole="button"
            accessibilityLabel={`${c.label}, ${exam ? longDay(exam.date) : ''} ${meta}`}
            onPress={() => onCourse({ key: c.key, label: c.label })}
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
      {view.unplanned.map((c, index) => (
        <Pressable
          key={c.key}
          accessibilityRole="button"
          accessibilityLabel={t(`${c.label}, nog geen examen ingevuld`, `${c.label}, no exam set yet`)}
          onPress={() => onAdd(c)}
          style={({ pressed }) => [styles.timelineRow, pressed && styles.pressed]}
        >
          <View style={styles.timelineDate} />
          <View style={styles.timelineRail}>
            <View style={[styles.timelineDot, styles.timelineDotEmpty]} />
            {index === view.unplanned.length - 1 ? null : <View style={styles.timelineLine} />}
          </View>
          <View style={styles.timelineText}>
            <Text style={[styles.timelineName, styles.timelinePast]}>{c.label}</Text>
            <Text style={styles.timelineMeta}>{t('Nog geen examen ingevuld', 'No exam set yet')}</Text>
          </View>
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        onPress={() => onAdd(null)}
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
      </View>
      <Toggle
        value={share}
        disabled={busy}
        onValueChange={(next) => void change(next)}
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


  studied: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.xs },
  undoText: { ...TYPE.body, flex: 1, color: COLORS.body },
  undoAction: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, textDecorationLine: 'underline' },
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
  catchupButtonText: { fontFamily: FONTS.semibold, fontSize: 13, color: PLANNING.catchupBg },

  cellFree: { backgroundColor: COLORS.paper2 },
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
  listEmpty: { ...TYPE.small, color: COLORS.muted, paddingTop: 5 },
  listExam: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 30, paddingHorizontal: 10, borderRadius: 8 },
  listExamText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14, color: ON_COURSE },
  listExamTime: { fontFamily: FONTS.medium, fontSize: 13, color: ON_COURSE, fontVariant: ['tabular-nums'] },
  listTask: { flexDirection: 'row', alignItems: 'stretch', gap: 8, borderRadius: 6 },
  listBar: { width: 3, borderRadius: 2 },
  listDone: { opacity: 0.4 },
  listTaskBody: { flex: 1, minWidth: 0, paddingVertical: 1 },
  listCourseText: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 15 },
  listTitle: { fontFamily: FONTS.regular, fontSize: 14.5, lineHeight: 19, color: COLORS.ink },
  listTitleEmpty: { color: COLORS.muted },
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

  examNote: { ...TYPE.small, color: ON_COURSE },
  timelineDotEmpty: { backgroundColor: COLORS.line2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 52, paddingHorizontal: SPACING.lg },
  actionText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  taskMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44 },
  play: {
    width: 38,
    height: 38,
    marginLeft: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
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
