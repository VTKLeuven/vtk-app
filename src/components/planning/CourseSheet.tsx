import { ArrowRight, CalendarPlus, FileText, GraduationCap, MapPin, Pencil, Play, Timer, Trash2 } from 'lucide-react-native';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { addToDevice } from '../../addToCalendar';
import type { AppPlanningExam } from '../../api/contract';
import { useLeftOff } from '../../blokken/leftOff';
import { brusselsInstant } from '../../brussels';
import { shortTime } from '../../exams';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { dayDistance, type BlokView as Blok } from '../../planning/blok';
import { examNoteOf, useExamNotes } from '../../planning/examNotes';
import type { Course, CourseTime } from '../../planning/examParts';
import { addDays, EXAM_MINUTES, shortDay } from '../../planning/grid';
import { openDays } from '../../planning/moves';
import type { PlanningHandle } from '../../planning/usePlanning';
import { COLORS, FONTS, PLANNING, SPACING, TYPE } from '../../theme/tokens';
import { ProgressBar } from '../studies/blokArt';
import { CardList } from '../ui';
import { capital } from './BlokForms';
import { confirmDeleteExam } from './examActions';
import { ActionRow, Sheet } from './PlanningSheets';

/** Zoveel open taken staan er in het blad; de rest zie je op de dagen zelf. */
const MAX_TASKS = 5;
/** Zoveel minuten vooraf herinnert je agenda je aan je examen. */
const EXAM_ALARM = 90;

/**
 * Alles over één vak in de blok (december 2026): je examen met het lokaal en je notitie,
 * wat er nog open staat, hoelang je er al aan zat, en van daaruit verder. Voordien sprong
 * een tik op een vak enkel naar de dag van het examen. Zitten er meerdere vakken in het examen
 * (`examParts.ts`), dan staat je studietijd er per vak en samen, en start je de timer voor elk apart.
 */
export function CourseSheet({
  course: { key: subject, label },
  time,
  view,
  handle,
  onClose,
  onDay,
  onExam,
  onStart,
  onOpen,
}: {
  /** Het vak van het examen, niet een deel ervan. */
  course: Course;
  /** Hoelang je er dit academiejaar aan zat, uit Samen blokken. */
  time: CourseTime;
  view: Blok;
  handle: PlanningHandle;
  onClose: () => void;
  onDay: (date: string) => void;
  onExam: (exam: AppPlanningExam | null) => void;
  onStart: (subject: string, task: string | null) => void;
  /** Een scherm in de app: het lokaal of de documenten. */
  onOpen: (target: { kind: 'room'; room: string } | { kind: 'documents'; id: string }) => void;
}) {
  const notes = useExamNotes();
  const left = useLeftOff()(label);
  const course = view.examCourse(subject);
  const parts = course?.parts ?? [];
  const exam = course?.exam ?? null;
  const past = exam !== null && exam.date < view.today;
  const note = exam ? examNoteOf(exam, view.exams, notes) : null;
  // Elk vak in het examen dat Burgieclan kent; het geheel is vaak een naam die je zelf intikte.
  const documents = [{ key: subject, label }, ...parts].flatMap((item) => (item.key.startsWith('course:') ? [{ id: item.key.slice('course:'.length), label: item.label }] : []));
  const open = view.openTasks(subject);
  const last = exam && !past ? addDays(exam.date, -1) : null;

  const days = last && last >= view.today
    ? openDays(view.today, last, new Set(view.closedDays(view.today, last)))
    : [];
  // Je examen werd vervroegd, of je plande te ver: dat zie je anders enkel op die dagen zelf.
  const after = exam && !past ? open.filter((task) => task.date > exam.date).length : 0;
  // Hoeveel dagen er echt nog zijn, en op hoeveel daarvan nog niets staat (voor welk vak ook).
  const idle = days.filter((date) => view.day(date).tasks.length === 0).length;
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
        {time.total >= 60 ? <Text style={styles.fact}>{t(`${formatSpan(time.total)} gestudeerd dit academiejaar`, `${formatSpan(time.total)} studied this academic year`)}</Text> : null}
        {left ? <Text style={styles.fact}>{t(`Gebleven bij ${left}`, `Left off at ${left}`)}</Text> : null}
      </View>

      {parts.length > 0 ? (
        <CardList inset={0}>
          {parts.map((part) => (
            <Pressable
              key={part.key}
              accessibilityRole="button"
              accessibilityHint={t('Start de studietimer voor dit vak', 'Starts the study timer for this course')}
              onPress={() => onStart(part.label, null)}
              style={({ pressed }) => [styles.task, pressed && styles.pressed]}
            >
              <Text style={styles.taskTitle} numberOfLines={2}>
                {part.label}
              </Text>
              <Text style={styles.taskDay}>{partTime(time, part.label)}</Text>
              <Play size={15} color={COLORS.strong} fill={COLORS.strong} />
            </Pressable>
          ))}
        </CardList>
      ) : null}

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
                {task.subject !== subject && task.subjectLabel && task.title !== task.subjectLabel ? `${task.subjectLabel}: ${task.title}` : task.title}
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
          label={parts.length > 0 ? t('Studietimer voor alles samen', 'Study timer for everything together') : t('Studietimer starten', 'Start study timer')}
          onPress={() => {
            const next = open.find((task) => task.date <= view.today && (parts.length === 0 || task.subject === subject));
            onStart(label, next && next.title !== label ? next.title : null);
          }}
        />
        {documents.map((item) => (
          <ActionRow
            key={item.id}
            icon={FileText}
            label={parts.length > 0 ? t(`Documenten ${item.label}`, `Documents ${item.label}`) : t('Documenten op Burgieclan', 'Documents on Burgieclan')}
            onPress={() => onOpen({ kind: 'documents', id: item.id })}
          />
        ))}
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
        {exam ? <ActionRow icon={Pencil} label={t('Examen wijzigen', 'Edit exam')} onPress={() => onExam(exam)} /> : null}
        {!exam || past ? (
          <ActionRow icon={past ? ArrowRight : GraduationCap} label={past ? t('Nog een examen toevoegen', 'Add another exam') : t('Examen toevoegen', 'Add exam')} onPress={() => onExam(null)} />
        ) : null}
        {exam ? (
          <ActionRow icon={Trash2} label={t('Examen verwijderen', 'Remove exam')} destructive disabled={handle.busy} onPress={() => confirmDeleteExam(exam, view, handle, onClose)} />
        ) : null}
      </View>
    </Sheet>
  );
}

const partTime = (time: CourseTime, label: string) => {
  const seconds = time.parts.find((part) => part.label === label)?.seconds ?? 0;
  return seconds >= 60 ? formatSpan(seconds) : t('nog niets', 'nothing yet');
};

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
