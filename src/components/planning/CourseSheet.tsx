import { ArrowRight, CalendarDays, CalendarPlus, CalendarRange, Calculator, FileText, GalleryHorizontalEnd, GraduationCap, Hourglass, MapPin, Pencil, Shuffle, Timer } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { addToDevice } from '../../addToCalendar';
import type { AppPlanningExam } from '../../api/contract';
import { useLeftOff } from '../../blokken/leftOff';
import { brusselsInstant } from '../../brussels';
import { shortTime } from '../../exams';
import { formatSpan } from '../../format';
import { decksFor, dueCards, useDecks } from '../../flashcards';
import { finalScore, gradeText, MAX_SCORE, sameCourse, useGrades } from '../../grades';
import { t } from '../../i18n';
import { mocksFor, useMockExams } from '../../mockExam';
import { dayDistance, type BlokView as Blok } from '../../planning/blok';
import { examNoteOf, useExamNotes } from '../../planning/examNotes';
import { addDays, EXAM_MINUTES, shortDay } from '../../planning/grid';
import { movesBefore, openDays, taskOn } from '../../planning/spread';
import type { PlanningHandle } from '../../planning/usePlanning';
import { COLORS, FONTS, PLANNING, SPACING, TYPE } from '../../theme/tokens';
import { ProgressBar } from '../studies/blokArt';
import { CardList } from '../ui';
import { capital } from './BlokForms';
import { ActionRow, Sheet } from './PlanningSheets';

/** Zoveel open taken staan er in het blad; de rest zie je op de dagen zelf. */
const MAX_TASKS = 5;
/** Zoveel minuten vooraf herinnert je agenda je aan je examen. */
const EXAM_ALARM = 90;

/**
 * Alles over één vak in de blok (december 2026): je examen met het lokaal en je notitie,
 * wat er nog open staat, hoelang je er al aan zat, en van daaruit verder. Voordien sprong
 * een tik op een vak enkel naar de dag van het examen.
 */
export function CourseSheet({
  subject,
  label,
  seconds,
  view,
  handle,
  onClose,
  onDay,
  onExam,
  onSpread,
  onStart,
  onOpen,
  onMove,
}: {
  subject: string;
  label: string;
  /** Hoelang je er dit academiejaar aan zat, uit Samen blokken. */
  seconds: number;
  view: Blok;
  handle: PlanningHandle;
  onClose: () => void;
  onDay: (date: string) => void;
  onExam: (exam: AppPlanningExam | null) => void;
  onSpread: () => void;
  onStart: (subject: string, task: string | null) => void;
  /** Een scherm in de app: het lokaal, de documenten, je flashcards of je punten. */
  onOpen: (target: { kind: 'room'; room: string } | { kind: 'documents'; id: string } | { kind: 'grades' } | { kind: 'cards' } | { kind: 'mock' }) => void;
  /** Je verdeelt je open taken opnieuw: wat er verhuist, voor "Ongedaan maken". */
  onMove: (moves: { id: string; from: string; to: string }[]) => void;
}) {
  const notes = useExamNotes();
  const left = useLeftOff()(label);
  const cards = decksFor(useDecks().decks, label).reduce((sum, deck) => sum + dueCards(deck, view.today).length, 0);
  const course = view.course(subject);
  const graded = useGrades().courses.find((item) => sameCourse(item, { id: subject, name: label }));
  const score = graded ? finalScore(graded) : null;
  const exam = course?.exam ?? null;
  const mocks = useMockExams();
  const lastMock = mocksFor(mocks.done, label).find((item) => item.score !== null);
  const mockLabel = mocks.running
    ? t('Je proefexamen is bezig', 'Your practice exam is running')
    : lastMock
      ? t(`Proefexamen op tijd, laatst ${lastMock.score}/${MAX_SCORE}`, `Timed practice exam, last ${lastMock.score}/${MAX_SCORE}`)
      : t('Proefexamen op tijd', 'Timed practice exam');
  const past = exam !== null && exam.date < view.today;
  const note = exam ? examNoteOf(exam, view.exams, notes) : null;
  const catalogue = /^course:(.+)$/.exec(subject)?.[1] ?? null;
  const open = view.openTasks(subject);
  const last = exam && !past ? addDays(exam.date, -1) : null;

  // Achterop, of alles op één dag: wat er nog open staat gelijk over de dagen die er nog zijn.
  const days = last && last >= view.today
    ? openDays(view.today, last, new Set(view.closedDays(view.today, last)))
    : [];
  const moves = exam ? movesBefore(view, subject, exam.date) : [];
  // Je examen werd vervroegd, of je plande te ver: dat zie je anders enkel op die dagen zelf.
  const after = exam && !past ? open.filter((task) => task.date > exam.date).length : 0;
  // Hoeveel dagen er echt nog zijn, en op hoeveel daarvan nog niets staat (voor welk vak ook).
  const idle = days.filter((date) => view.day(date).tasks.length === 0).length;
  /** Hoever het herverdelen staat. Blad dicht: dan stopt het daar, en wat verplaatst is, blijft zo. */
  const [moving, setMoving] = useState<{ at: number; of: number } | null>(null);
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);
  /** Je examen in de agenda van je gsm, met het lokaal en je notitie erbij. */
  const toPhone = () => {
    if (!exam?.time) return;
    const [hour, minute] = exam.time.split(':').map(Number);
    const start = brusselsInstant(exam.date, hour * 60 + minute);
    void addToDevice(
      {
        title: t(`Examen ${label}`, `Exam ${label}`),
        start: start.toISOString(),
        end: new Date(start.getTime() + (exam.duration ?? EXAM_MINUTES) * 60_000).toISOString(),
        location: note?.room || null,
        notes: note?.note || null,
      },
      EXAM_ALARM,
    );
  };
  const redistribute = () => {
    if (!exam) return;
    Alert.alert(
      t('Open taken herverdelen?', 'Spread open tasks again?'),
      t(
        `Je ${open.length} open taken komen gelijk verdeeld tussen vandaag en je examen op ${shortDay(exam.date)}, in dezelfde volgorde.`,
        `Your ${open.length} open tasks will be spread evenly between today and your exam on ${shortDay(exam.date)}, in the same order.`,
      ),
      [
        { text: t('Annuleren', 'Cancel'), style: 'cancel' },
        {
          text: t('Herverdelen', 'Spread'),
          onPress: () =>
            void (async () => {
              onMove(moves.map(({ task, date }) => ({ id: task.id, from: task.date, to: date })));
              for (const [index, { task, date }] of moves.entries()) {
                if (closed.current) return;
                setMoving({ at: index + 1, of: moves.length });
                // Lukt er een niet, dan stopt het daar; `run` zegt al wat er misging.
                if (!(await handle.run({ op: 'updateTask', id: task.id, task: taskOn(task, date) }))) {
                  setMoving(null);
                  return;
                }
              }
              if (!closed.current) onClose();
            })(),
        },
      ],
    );
  };

  return (
    <Sheet visible title={label} onClose={onClose}>
      <View style={styles.facts}>
        <Text style={styles.exam}>
          {exam
            ? past
              ? t(`Je examen was op ${shortDay(exam.date)}`, `Your exam was on ${shortDay(exam.date)}`)
              : `${capital(shortDay(exam.date))}${exam.time ? t(` om ${shortTime(exam.time)}`, ` at ${shortTime(exam.time)}`) : ''}, ${dayDistance(exam.date, view.today)}`
            : t('Nog geen examen ingevuld', 'No exam set yet')}
        </Text>
        {days.length > 0 ? (
          <Text style={styles.fact}>
            {t(
              `Nog ${days.length} ${days.length === 1 ? 'dag' : 'dagen'} om te studeren${idle === 0 ? '' : `, ${idle} zonder iets gepland`}`,
              `${days.length} ${days.length === 1 ? 'day' : 'days'} left to study${idle === 0 ? '' : `, ${idle} with nothing planned`}`,
            )}
          </Text>
        ) : null}
        {after > 0 ? (
          <Text style={[styles.fact, styles.late]}>
            {after === 1 ? t('1 open taak staat na je examen', '1 open task is after your exam') : t(`${after} open taken staan na je examen`, `${after} open tasks are after your exam`)}
          </Text>
        ) : null}
        {note?.room ? <Text style={styles.fact}>{note.room}</Text> : null}
        {note?.note ? <Text style={styles.fact}>{note.note}</Text> : null}
        {seconds >= 60 ? <Text style={styles.fact}>{t(`${formatSpan(seconds)} gestudeerd dit academiejaar`, `${formatSpan(seconds)} studied this academic year`)}</Text> : null}
        {left ? <Text style={styles.fact}>{t(`Gebleven bij ${left}`, `Left off at ${left}`)}</Text> : null}
      </View>

      {course && course.tasks > 0 ? (
        <View style={styles.progress}>
          <ProgressBar share={course.done / course.tasks} />
          <Text style={styles.fact}>{t(`${course.done} van ${course.tasks} taken af`, `${course.done} of ${course.tasks} tasks done`)}</Text>
        </View>
      ) : null}

      {open.length > 0 ? (
        <CardList inset={0}>
          {open.slice(0, MAX_TASKS).map((task) => (
            <Pressable
              key={task.id}
              accessibilityRole="button"
              accessibilityHint={t('Opent die dag', 'Opens that day')}
              onPress={() => onDay(task.date)}
              style={({ pressed }) => [styles.task, pressed && styles.pressed]}
            >
              <Text style={styles.taskTitle} numberOfLines={2}>
                {task.title}
              </Text>
              <Text style={[styles.taskDay, task.date < view.today && styles.late]}>
                {task.date < view.today ? t('in te halen', 'to catch up') : task.date === view.today ? t('vandaag', 'today') : shortDay(task.date)}
              </Text>
            </Pressable>
          ))}
          {open.length > MAX_TASKS ? (
            <View key="meer" style={styles.task}>
              <Text style={styles.fact}>{t(`En nog ${open.length - MAX_TASKS}`, `And ${open.length - MAX_TASKS} more`)}</Text>
            </View>
          ) : null}
        </CardList>
      ) : null}

      <View>
        <ActionRow
          icon={Timer}
          label={t('Studietimer starten', 'Start study timer')}
          onPress={() => {
            const next = open.find((task) => task.date <= view.today);
            onStart(label, next && next.title !== label ? next.title : null);
          }}
        />
        {past ? (
          <ActionRow icon={Calculator} label={
              score === null
                ? t('Je punt invullen', 'Enter your grade')
                : t(`Je punt: ${gradeText(score)}/${MAX_SCORE}`, `Your grade: ${gradeText(score)}/${MAX_SCORE}`)
            } onPress={() => onOpen({ kind: 'grades' })} />
        ) : (
          <ActionRow icon={CalendarRange} label={t('Leerstof verdelen over dagen', 'Spread material over days')} onPress={onSpread} />
        )}
        {moving ? (
          <ActionRow icon={Shuffle} label={t(`Verplaatsen, ${moving.at} van ${moving.of}`, `Moving, ${moving.at} of ${moving.of}`)} disabled onPress={redistribute} />
        ) : open.length > 1 && moves.length > 0 ? (
          <ActionRow icon={Shuffle} label={t('Open taken herverdelen tot je examen', 'Spread open tasks until your exam')} disabled={handle.busy} onPress={redistribute} />
        ) : null}
        {catalogue ? (
          <ActionRow icon={FileText} label={t('Documenten op Burgieclan', 'Documents on Burgieclan')} onPress={() => onOpen({ kind: 'documents', id: catalogue })} />
        ) : null}
        <ActionRow
          icon={GalleryHorizontalEnd}
          label={cards > 0 ? t(`Flashcards, ${cards} voor vandaag`, `Flashcards, ${cards} for today`) : 'Flashcards'}
          onPress={() => onOpen({ kind: 'cards' })}
        />
        {!past ? <ActionRow icon={Hourglass} label={mockLabel} onPress={() => onOpen({ kind: 'mock' })} /> : null}
        {exam && !past && note?.room ? (
          <ActionRow icon={MapPin} label={t('Toon de weg naar het lokaal', 'Show the way to the room')} onPress={() => onOpen({ kind: 'room', room: note.room })} />
        ) : null}
        {exam?.time && !past ? (
          <ActionRow
            icon={CalendarPlus}
            label={Platform.OS === 'web' ? t('Examen als agendabestand (.ics)', 'Exam as calendar file (.ics)') : t('In de agenda van je gsm', 'Add to your phone calendar')}
            onPress={toPhone}
          />
        ) : null}
        {exam ? <ActionRow icon={CalendarDays} label={t('Naar de dag van je examen', 'Go to your exam day')} onPress={() => onDay(exam.date)} /> : null}
        {exam ? <ActionRow icon={Pencil} label={t('Examen wijzigen', 'Edit exam')} onPress={() => onExam(exam)} /> : null}
        {!exam || past ? (
          <ActionRow icon={past ? ArrowRight : GraduationCap} label={past ? t('Nog een examen toevoegen', 'Add another exam') : t('Examen toevoegen', 'Add exam')} onPress={() => onExam(null)} />
        ) : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  facts: { gap: 2 },
  exam: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22, color: COLORS.ink },
  fact: { ...TYPE.small, color: COLORS.body },
  progress: { gap: 6 },
  task: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 48, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm },
  taskTitle: { flex: 1, fontFamily: FONTS.medium, fontSize: 14.5, lineHeight: 19, color: COLORS.ink },
  taskDay: { ...TYPE.small, color: COLORS.muted },
  late: { color: PLANNING.catchupText },
  pressed: { opacity: 0.6 },
});
