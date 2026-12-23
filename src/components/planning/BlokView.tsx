import * as WebBrowser from 'expo-web-browser';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarCheck,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  ExternalLink,
  GraduationCap,
  Pencil,
  Play,
  Plus,
  Timer,
  Trash2,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import type { AppPlanningExam, AppPlanningTask } from '../../api/contract';
import { fetchStudyStats } from '../../api/endpoints';
import { useResource } from '../../api/useResource';
import { setNextStudy } from '../../blokken/next';
import { syncBlokReminders, updateBlokReminders, useBlokReminders } from '../../blokReminders';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { kurtLinkFor, useFavoriteLibrary } from '../../library';
import { allowLocalNotifications } from '../../localNotifications';
import { useTabRouter } from '../../navigation';
import { alertNotificationsOff } from '../../notificationsOff';
import { buildBlok, comingWeeks, dayDistance, monthWeeks, shiftMonth, type BlokCourse, type BlokView as Blok } from '../../planning/blok';
import { addDays, shortDay } from '../../planning/grid';
import { examNoteOf, forgetExamNote, NOTE_LENGTH, ROOM_LENGTH, saveExamNote, useExamNotes } from '../../planning/examNotes';
import { nowInLeuven } from '../../planning/now';
import { taskOn } from '../../planning/spread';
import type { PlanningHandle } from '../../planning/usePlanning';
import { useApp } from '../../state/app';
import { COLORS, FONTS, PLANNING, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { useLibraries } from '../LibraryCard';
import { Button, CardList, SectionHeading } from '../ui';
import { capital, colourOf, CoursePicker, DayField, longDay, monthTitle, WEEKDAYS, type Picked } from './BlokForms';
import { CourseSheet } from './CourseSheet';
import { ActionRow, Sheet } from './PlanningSheets';
import { SpreadSheet } from './SpreadSheet';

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
}: {
  handle: PlanningHandle;
  /** De werkbalk, die meeschuift met de rest. */
  header: React.ReactNode;
  onOpenStudies: () => void;
}) {
  const router = useTabRouter();
  const data = handle.data!;
  // Vandaag van de klok en niet uit het antwoord: dat kan van gisteren zijn, uit de cache of
  // omdat de app de nacht open bleef. "Naar morgen" zou de taak dan op vandaag zetten.
  const { date: today } = nowInLeuven();
  const view = useMemo(() => buildBlok({ ...data, today }), [data, today]);
  // `null`: vandaag, ook als dat om middernacht een andere dag wordt.
  const [chosen, setChosen] = useState<string | null>(null);
  const selected = chosen ?? today;
  // `null`: de komende weken, tot en met je examens. Een maand komt er pas met de pijltjes.
  const [month, setMonth] = useState<string | null>(null);
  const weeks = month ? monthWeeks(month) : comingWeeks(today, data.block?.exams ?? []);
  const setSelected = (date: string) => setChosen(date === today ? null : date);
  const [spreading, setSpreading] = useState<{ course: Picked | null } | null>(null);
  const [examSheet, setExamSheet] = useState<{ date: string | null; exam: AppPlanningExam | null; course: Picked | null } | null>(null);
  const [courseSheet, setCourseSheet] = useState<Picked | null>(null);
  // Je favoriete bib, zodat de kaart naar KURT meteen daar opent.
  const favorite = useFavoriteLibrary();
  const library = useLibraries().data?.libraries.find((item) => item.id === favorite) ?? null;
  // Hoelang je dit academiejaar al aan elk vak zat, uit Samen blokken. Lukt dat niet, dan valt het gewoon weg.
  const { viewer } = useApp();
  const stats = useResource('studeren-statistieken', () => fetchStudyStats('jaar', 0), 'jaar:0', Boolean(viewer)).data;
  const secondsFor = (label: string) => {
    const name = sameName(label);
    return (stats?.subjects ?? []).reduce((sum, entry) => (entry.name && sameName(entry.name) === name ? sum + entry.seconds : sum), 0);
  };
  const startTimer = (subject: string, task: string | null) => {
    setNextStudy({ subject, task });
    onOpenStudies();
  };
  const nextLabel = view.next ? (view.course(view.next.exam.subject)?.label ?? view.next.exam.subjectLabel) : '';

  const select = (date: string) => {
    setSelected(date);
    const coming = comingWeeks(today, data.block?.exams ?? []).flat();
    setMonth(coming.includes(date) ? null : date.slice(0, 7));
  };
  /** Van het blad van een vak naar een ander blad: iOS toont een tweede pas als het eerste weg is. */
  const fromCourse = (next: () => void) => {
    setCourseSheet(null);
    setTimeout(next, 350);
  };

  return (
    <View style={styles.gap}>
      {header}
      <View style={styles.content}>
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>
            {view.next
              ? view.next.days === 0
                ? t(`Vandaag: examen ${nextLabel}`, `Today: exam ${nextLabel}`)
                : view.next.days === 1
                  ? t('Morgen je volgende examen', 'Your next exam is tomorrow')
                  : t(`Nog ${view.next.days} dagen tot je volgende examen`, `${view.next.days} days until your next exam`)
              : t('Je blok', 'Your exam period')}
          </Text>
          <Text style={styles.heroText}>
            {view.next && view.next.days > 0
              ? t(
                  `Volgende: ${nextLabel}, ${shortDay(view.next.exam.date)}${view.next.exam.time ? ` om ${view.next.exam.time}` : ''}.`,
                  `Next: ${nextLabel}, ${shortDay(view.next.exam.date)}${view.next.exam.time ? ` at ${view.next.exam.time}` : ''}.`,
                )
              : t('Zet je examens in de kalender en plan per dag wat je wil doen. Tik op een dag om te beginnen.', 'Put your exams in the calendar and plan what you want to do each day. Tap a day to start.')}
          </Text>
        </View>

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
              onPress={() => void handle.run({ op: 'catchUp', date: view.today }).then((ok) => ok && select(view.today))}
              style={({ pressed }) => [styles.catchupButton, pressed && styles.pressed]}
            >
              <ArrowRight size={15} color={PLANNING.catchupBg} />
              <Text style={styles.catchupButtonText}>{t('Naar vandaag', 'Move to today')}</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Een tik op een dag laat de weken staan, ook bij een dag uit de vorige of de volgende maand. */}
        <MonthCalendar view={view} month={month} weeks={weeks} selected={selected} onMonth={setMonth} onSelect={setSelected} />

        <DayDetails
          key={selected}
          date={selected}
          view={view}
          handle={handle}
          onStart={startTimer}
          onAddExam={() => setExamSheet({ date: selected, exam: null, course: null })}
          onEditExam={(exam) => setExamSheet({ date: exam.date, exam, course: null })}
          onToday={selected !== view.today ? () => select(view.today) : undefined}
        />

        <View style={styles.section}>
          <SectionHeading>{t('Je vakken', 'Your courses')}</SectionHeading>
          <CardList inset={0}>
            {view.courses.map((c) => (
              <CourseRow key={c.key} course={c} today={view.today} seconds={secondsFor(c.label)} onPress={() => setCourseSheet({ key: c.key, label: c.label })} />
            ))}
            {/* De rest van je lessenrooster: hun examen vergeet je anders zonder dat iets het zegt. */}
            {view.unplanned.map((c) => (
              <Pressable
                key={c.key}
                accessibilityRole="button"
                accessibilityLabel={t(`${c.label}, nog geen examen ingevuld`, `${c.label}, no exam set yet`)}
                onPress={() => setExamSheet({ date: null, exam: null, course: c })}
                style={({ pressed }) => [styles.course, pressed && styles.pressed]}
              >
                <View style={[styles.swatch, styles.swatchEmpty]} />
                <View style={styles.flex}>
                  <Text style={styles.courseLabel} numberOfLines={2}>
                    {c.label}
                  </Text>
                  <Text style={styles.courseMeta}>{t('Nog geen examen ingevuld', 'No exam set yet')}</Text>
                </View>
                <Plus size={17} color={COLORS.muted} />
              </Pressable>
            ))}
            <Pressable
              key="examen"
              accessibilityRole="button"
              // Zonder dag: een examen is bijna nooit vandaag, en een verkeerde dag zie je niet staan.
              onPress={() => setExamSheet({ date: null, exam: null, course: null })}
              style={({ pressed }) => [styles.action, pressed && styles.pressed]}
            >
              <GraduationCap size={18} color={COLORS.strong} />
              <Text style={styles.actionText}>{t('Examen toevoegen', 'Add exam')}</Text>
              <Plus size={17} color={COLORS.muted} />
            </Pressable>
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
        </View>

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

      {spreading ? (
        <SpreadSheet
          view={view}
          handle={handle}
          initial={spreading.course}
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
            select(date);
          }}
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
            else router.push('/punten');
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
          onDone={(date) => {
            setExamSheet(null);
            if (date) select(date);
          }}
        />
      ) : null}
    </View>
  );
}

/** "Analyse 1" en "analyse 1 " zijn hetzelfde vak: de studietimer bewaart enkel de naam. */
const sameName = (name: string) => name.trim().toLowerCase().slice(0, 60);

/** Een vak: wanneer het examen is, hoeveel van je taken er af zijn en hoelang je er al aan zat. */
function CourseRow({ course, today, seconds, onPress }: { course: BlokCourse; today: string; seconds: number; onPress: () => void }) {
  const { exam } = course;
  const facts = [
    exam
      ? `${shortDay(exam.date)}${exam.date >= today ? `, ${dayDistance(exam.date, today)}` : ''}`
      : t('Geen examen ingevuld', 'No exam set'),
    seconds >= 60 ? t(`${formatSpan(seconds)} gestudeerd`, `${formatSpan(seconds)} studied`) : null,
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[course.label, ...facts, course.tasks > 0 ? t(`${course.done} van ${course.tasks} taken gedaan`, `${course.done} of ${course.tasks} tasks done`) : null]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.course, pressed && styles.pressed]}
    >
      <View style={[styles.swatch, { backgroundColor: colourOf(course.colour) }]} />
      <View style={styles.flex}>
        <Text style={styles.courseLabel} numberOfLines={2}>
          {course.label}
        </Text>
        <Text style={styles.courseMeta}>{facts.join(' · ')}</Text>
        {course.tasks > 0 ? (
          <View style={styles.courseTrack}>
            <View style={[styles.courseFill, { backgroundColor: colourOf(course.colour), width: `${Math.round((course.done / course.tasks) * 100)}%` }]} />
          </View>
        ) : null}
        {course.missed > 0 ? (
          <Text style={styles.missedSmall}>
            {course.missed === 1 ? t('1 taak in te halen', '1 task to catch up') : t(`${course.missed} taken in te halen`, `${course.missed} tasks to catch up`)}
          </Text>
        ) : null}
      </View>
      {course.tasks > 0 ? (
        <Text style={styles.courseCount}>
          {course.done}/{course.tasks}
        </Text>
      ) : null}
    </Pressable>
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
  weeks,
  selected,
  onMonth,
  onSelect,
}: {
  view: Blok;
  /** `null`: de komende weken. */
  month: string | null;
  weeks: string[][];
  selected: string;
  onMonth: (month: string | null) => void;
  onSelect: (date: string) => void;
}) {
  // Van de komende weken bladert een pijltje naar deze maand of de volgende.
  const now = view.today.slice(0, 7);
  const previous = month ? shiftMonth(month, -1) : now;
  const next = shiftMonth(month ?? now, 1);
  return (
    <View style={styles.card}>
      <View style={styles.monthHead}>
        <Text style={styles.monthTitle}>{month ? capital(monthTitle(month)) : t('Komende weken', 'Coming weeks')}</Text>
        {month ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('Terug naar de komende weken', 'Back to the coming weeks')} hitSlop={8} onPress={() => onMonth(null)}>
            <Text style={styles.link}>{t('Nu', 'Now')}</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel={t('Vorige maand', 'Previous month')} hitSlop={8} onPress={() => onMonth(previous)} style={styles.monthNav}>
          <ChevronLeft size={20} color={COLORS.ink} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Volgende maand', 'Next month')} hitSlop={8} onPress={() => onMonth(next)} style={styles.monthNav}>
          <ChevronRight size={20} color={COLORS.ink} />
        </Pressable>
      </View>
      <View style={styles.weekRow}>
        {WEEKDAYS.map((day) => (
          <Text key={day} style={styles.weekday}>
            {day}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={styles.weekRow}>
          {week.map((date) => {
            const day = view.day(date);
            // Gedempt: een andere maand, of in de komende weken wat al voorbij is.
            const inMonth = month ? date.slice(0, 7) === month : date >= view.today;
            const named = !month && !(date === view.today) && (date === weeks[0][0] || date.endsWith('-01'));
            const isToday = date === view.today;
            const isSelected = date === selected;
            const label = [
              longDay(date),
              day.free ? t('vrije dag', 'day off') : null,
              ...day.exams.map((e) => t(`examen ${view.course(e.subject)?.label ?? e.subjectLabel}`, `exam ${view.course(e.subject)?.label ?? e.subjectLabel}`)),
              day.tasks.length > 0
                ? `${day.tasks.length} ${day.tasks.length === 1 ? t('taak', 'task') : t('taken', 'tasks')}`
                : null,
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={label}
                onPress={() => onSelect(date)}
                style={[styles.cell, day.free && styles.cellFree, isSelected && styles.cellSelected]}
              >
                <View style={[styles.dayNumber, isToday && styles.dayToday]}>
                  <Text style={[styles.dayText, !inMonth && styles.dayOutside, isToday && styles.dayTextToday]}>
                    {Number(date.slice(8, 10))}
                    {named ? <Text style={styles.dayMonth}> {shortDay(date).split(' ').at(-1)}</Text> : null}
                  </Text>
                </View>
                {day.exams.slice(0, 2).map((exam) => (
                  <View
                    key={exam.id}
                    style={[styles.examBar, { backgroundColor: colourOf(view.course(exam.subject)?.colour ?? 0) }]}
                  />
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
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

// ── Eén dag ─────────────────────────────────────────────────────────────────

/** Het lokaal en je notitie, onder elkaar. */
const examFacts = (exam: AppPlanningExam, exams: AppPlanningExam[], notes: ReturnType<typeof useExamNotes>) => {
  const own = examNoteOf(exam, exams, notes);
  return own ? [own.room, own.note].filter(Boolean).join('\n') : '';
};

function DayDetails({
  date,
  view,
  handle,
  onStart,
  onAddExam,
  onEditExam,
  onToday,
}: {
  date: string;
  view: Blok;
  handle: PlanningHandle;
  /** De studietimer, met het vak en de taak al klaar. */
  onStart: (subject: string, task: string | null) => void;
  onAddExam: () => void;
  onEditExam: (exam: AppPlanningExam) => void;
  onToday?: () => void;
}) {
  const notes = useExamNotes();
  const day = view.day(date);
  const isToday = date === view.today;
  const [editing, setEditing] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const menuTask = day.tasks.find((task) => task.id === menu) ?? null;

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
      <View>
        {isToday ? <Text style={styles.kicker}>{t('Vandaag', 'Today')}</Text> : null}
        <Text style={styles.dayTitle}>{capital(longDay(date))}</Text>
      </View>
      <View style={styles.freeRow}>
        <Text style={styles.freeText}>{t('Vrije dag', 'Day off')}</Text>
        <Switch
          value={day.free}
          disabled={handle.busy}
          onValueChange={(value) => void handle.run({ op: 'freeDay', date, value })}
          trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
          thumbColor={COLORS.plate}
          accessibilityLabel={t('Vrije dag', 'Day off')}
        />
      </View>

      {day.exams.length > 0 ? (
        <View style={styles.stack}>
          <Text style={styles.label}>{t('Examens', 'Exams')}</Text>
          {day.exams.map((exam) => (
            <View key={exam.id} style={[styles.exam, { backgroundColor: colourOf(view.course(exam.subject)?.colour ?? 0) }]}>
              <GraduationCap size={17} color={COLORS.plate} />
              <Text style={styles.examText} numberOfLines={6}>
                {view.course(exam.subject)?.label ?? exam.subjectLabel}
                {exam.time ? <Text style={styles.examTime}>  {exam.time}</Text> : null}
                {examFacts(exam, view.exams, notes) ? <Text style={styles.examNote}>{`\n${examFacts(exam, view.exams, notes)}`}</Text> : null}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t('Examen wijzigen', 'Edit exam')} hitSlop={8} onPress={() => onEditExam(exam)} style={styles.examAction}>
                <Pencil size={15} color={COLORS.plate} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Examen verwijderen', 'Remove exam')}
                hitSlop={8}
                disabled={handle.busy}
                onPress={() => deleteExam(exam)}
                style={styles.examAction}
              >
                <Trash2 size={15} color={COLORS.plate} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.stack}>
        <Text style={styles.label}>{t('Wat wil je doen?', 'What do you want to do?')}</Text>
        {day.tasks.length === 0 ? (
          <Text style={styles.muted}>{day.free ? (isToday ? t('Vandaag is een vrije dag. Geniet ervan.', 'Today is a day off. Enjoy it.') : t('Een vrije dag.', 'A day off.')) : t('Nog niets gepland.', 'Nothing planned yet.')}</Text>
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
        <View style={styles.divider} />
        <TaskForm
          view={view}
          date={date}
          busy={handle.busy}
          onSubmit={(input) => handle.run({ op: 'addTask', task: input })}
        />
      </View>

      <View style={styles.dayActions}>
        <Pressable accessibilityRole="button" onPress={onAddExam} style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}>
          <GraduationCap size={15} color={COLORS.ink} />
          <Text style={styles.smallButtonText}>{t('Examen op deze dag', 'Exam on this day')}</Text>
        </Pressable>
        {onToday ? (
          <Pressable accessibilityRole="button" onPress={onToday} hitSlop={6}>
            <Text style={styles.link}>{t('Terug naar vandaag', 'Back to today')}</Text>
          </Pressable>
        ) : null}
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
  onStart: (subject: string, task: string | null) => void;
  onMenu: () => void;
}) {
  const course = view.course(task.subject);
  const missed = !task.done && task.date < view.today;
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
  onStart: (subject: string, task: string | null) => void;
  onEdit: () => void;
  onClose: () => void;
}) {
  const course = view.course(task.subject);
  const [picking, setPicking] = useState(false);
  const tomorrow = addDays(view.today, 1);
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
        {task.date !== tomorrow ? (
          <ActionRow icon={ArrowRight} label={t('Naar morgen', 'Move to tomorrow')} disabled={handle.busy} onPress={() => move(tomorrow)} />
        ) : null}
        <ActionRow icon={CalendarDays} label={t('Naar een andere dag', 'Move to another day')} disabled={handle.busy} onPress={() => setPicking(!picking)} />
        {picking ? <DayField view={view} value={task.date} label={t('Dag', 'Day')} startOpen onChange={move} /> : null}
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
}: {
  view: Blok;
  date: string;
  task?: AppPlanningTask;
  busy: boolean;
  onSubmit: (input: { date: string; subject: string | null; title: string }) => Promise<boolean>;
  onCancel?: () => void;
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
        placeholder={t('bv. H1 - H3, lesvideo 1 - 2', 'e.g. Ch1 - Ch3, lecture video 1 - 2')}
        placeholderTextColor={COLORS.muted}
        style={styles.input}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
        accessibilityLabel={t('Wat wil je doen?', 'What do you want to do?')}
      />
      <View style={styles.formActions}>
        {onCancel ? (
          <Pressable accessibilityRole="button" onPress={onCancel} hitSlop={6}>
            <Text style={styles.link}>{t('Annuleren', 'Cancel')}</Text>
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
  onDone: (date: string | null) => void;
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
  const trimmed = time.trim();
  const match = TIME.exec(trimmed);
  const timeValue = match ? `${match[1].padStart(2, '0')}:${match[2]}` : null;
  const timeInvalid = trimmed !== '' && !timeValue;

  const save = async () => {
    if (!course || !day || timeInvalid) return;
    const input = { subject: course.key, date: day, time: timeValue };
    const ok = await handle.run(exam ? { op: 'updateExam', id: exam.id, exam: input } : { op: 'addExam', exam: input });
    if (!ok) return;
    saveExamNote({ subject: course.key, date: day }, { room, note }, view.exams, exam ?? undefined);
    if (remind) {
      if (await allowLocalNotifications()) updateBlokReminders({ exam: true });
      else alertNotificationsOff();
    } else syncBlokReminders();
    onDone(day);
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
      {reminders.exam ? null : (
        <View style={styles.freeRow}>
          <Text style={[styles.freeText, styles.flex]}>{t('Herinner me de avond ervoor', 'Remind me the evening before')}</Text>
          <Switch
            value={remind}
            onValueChange={setRemind}
            trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
            thumbColor={COLORS.plate}
            accessibilityLabel={t('Herinner me de avond voor een examen', 'Remind me the evening before an exam')}
          />
        </View>
      )}
      <Button label={exam ? t('Opslaan', 'Save') : t('Examen toevoegen', 'Add exam')} busy={handle.busy} disabled={!course || !day || timeInvalid} onPress={() => void save()} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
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
  catchupButtonText: { fontFamily: FONTS.semibold, fontSize: 13, color: PLANNING.catchupBg },

  monthHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SPACING.md, paddingTop: SPACING.md, paddingBottom: SPACING.xs },
  monthTitle: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, flex: 1 },
  dayMonth: { fontFamily: FONTS.medium, fontSize: 10.5 },
  examNote: { ...TYPE.small, color: COLORS.plate },
  swatchEmpty: { backgroundColor: COLORS.line2 },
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

  section: { gap: SPACING.sm },
  course: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  swatchSmall: { width: 10, height: 10, borderRadius: 3 },
  courseLabel: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  courseMeta: { ...TYPE.small, color: COLORS.muted },
  courseTrack: { height: 5, marginTop: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: COLORS.paper2 },
  courseFill: { height: 5, borderRadius: 3 },
  courseCount: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.body, fontVariant: ['tabular-nums'] },
  action: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 52, paddingHorizontal: SPACING.lg },
  actionText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  missedSmall: { fontFamily: FONTS.medium, fontSize: 12, color: PLANNING.catchupText },

  dayCard: { padding: SPACING.lg, gap: SPACING.md },
  dayTitle: { ...TYPE.heading, color: COLORS.ink },
  freeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  freeText: { ...TYPE.body, color: COLORS.body },
  exam: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.md, paddingVertical: 10, borderRadius: 12 },
  examText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14.5, color: COLORS.plate },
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

  dayActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md, flexWrap: 'wrap' },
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
