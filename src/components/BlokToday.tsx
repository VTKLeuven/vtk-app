import { Check, ChevronRight, GalleryHorizontalEnd, Play } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppLocale, AppPlanning, AppPlanningTask } from '../api/contract';
import { fetchStudyOverview } from '../api/endpoints';
import { useResource, type Resource } from '../api/useResource';
import { setNextStudy } from '../blokken/next';
import { shortTime } from '../exams';
import { dueCards, useDecks } from '../flashcards';
import { formatSpan } from '../format';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { buildBlok, dayDistance, EXAM_NEAR, type BlokCourse } from '../planning/blok';
import { daysBetween, shortDay } from '../planning/grid';
import { nowInLeuven } from '../planning/now';
import { usePlanning } from '../planning/usePlanning';
import { COLORS, COURSE_COLORS, FONTS, PLANNING, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { ExamDay, examsNear } from './ExamDay';
import { CARD_SHADOW } from './HomeSection';
import { ProgressBar } from './studies/blokArt';
import { useKeepFresh } from '../useKeepFresh';

/** Zoveel taken staan er op de kaart; de rest staat in de blokkalender. */
const MAX_TASKS = 4;

/**
 * Of de kaart vandaag iets te zeggen heeft: er staat iets op je planning, er is iets in
 * te halen, of je examen komt dichterbij. Buiten de blok staat ze er dus niet; wie nog
 * geen examens invulde, krijgt de vraag daarnaar al in de kop (`ExamLine`).
 */
function relevant(planning: AppPlanning, today: string): boolean {
  const block = planning.block;
  if (!planning.available || !block) return false;
  if (block.tasks.some((task) => task.date === today || (task.date < today && !task.done))) return true;
  return block.exams.some((exam) => exam.date >= today && daysBetween(today, exam.date) <= EXAM_NEAR);
}

export function BlokToday({
  locale,
  resource,
  userId,
  showExam,
}: {
  locale: AppLocale;
  resource: Resource<AppPlanning>;
  userId: string;
  /** De kop toont deze week evenementen en dus geen examenlijn: dan staat je volgende examen hier. */
  showExam: boolean;
}) {
  const { date: today } = nowInLeuven();
  if (!resource.data || !relevant(resource.data, today)) return null;
  return <TodayCard locale={locale} resource={resource} today={today} userId={userId} showExam={showExam} />;
}

/**
 * "Vandaag blokken" onder "Voor jou" (december 2026): wat je vandaag wou doen, om af te
 * vinken, en hoe ver je zit met je dagdoel. De timer bij een taak opent Samen blokken met
 * het vak al klaar. Plannen zelf doe je in de blokkalender. Je volgende examen staat in de
 * kop van Home, behalve in een week met VTK-evenementen: dan staat het hier (`showExam`).
 */
function TodayCard({
  locale,
  resource,
  today,
  userId,
  showExam,
}: {
  locale: AppLocale;
  resource: Resource<AppPlanning>;
  today: string;
  userId: string;
  showExam: boolean;
}) {
  const router = useTabRouter();
  const handle = usePlanning(locale, resource);
  const study = useResource('studeren', fetchStudyOverview, userId);

  const { decks } = useDecks();

  // Terug van een sessie: opnieuw. De planning ververst Home zelf.
  useKeepFresh(study.reload);

  if (!handle.data) return null;
  // De planning kan uit de leescache van gisteren komen; vandaag is dan toch vandaag.
  const view = buildBlok({ ...handle.data, today });
  const cards = decks.reduce((sum, deck) => sum + dueCards(deck, today).length, 0);
  const next = view.next;
  // Vandaag of morgen examen: dan staan je lokaal en je notitie bovenaan.
  const near = examsNear(view.exams, nowInLeuven());
  const day = view.day(today);
  const open = day.tasks.filter((task) => !task.done);
  // Wat nog moet eerst; wat af is blijft staan zolang er plaats is, dat mag je zien.
  const shown = [...open, ...day.tasks.filter((task) => task.done)].slice(0, MAX_TASKS);
  const more = day.tasks.length - shown.length;

  const overview = study.data;
  const goal = overview ? overview.dailyGoalMinutes * 60 : 0;
  // Een oud antwoord uit de cache kan van gisteren zijn: dan liever geen cijfer dan een fout.
  const known = overview !== null && !study.stale && dayOf(overview.now) === today;
  const session = known ? overview.session : null;

  const openBlok = () => router.push({ pathname: '/kalender', params: { tab: 'planning', blok: '1', n: String(Date.now()) } });
  const start = (subject: string, task: string | null) => {
    setNextStudy({ subject, task });
    router.push({ pathname: '/studies', params: { tab: 'blokken' } });
  };

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Vandaag blokken, open je blokkalender', 'Study today, open your exam calendar')}
        onPress={openBlok}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
      >
        <Text style={styles.title}>{t('Vandaag blokken', 'Study today')}</Text>
        {known ? (
          <Text style={styles.time}>
            {goal > 0
              ? t(`${formatSpan(overview.todaySeconds)} van ${formatSpan(goal)}`, `${formatSpan(overview.todaySeconds)} of ${formatSpan(goal)}`)
              : formatSpan(overview.todaySeconds)}
          </Text>
        ) : null}
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>
      {near.length > 0 ? <ExamDay exams={near} all={view.exams} today={today} /> : null}
      {showExam && next && next.days <= EXAM_NEAR && near.length === 0 ? (
        <Text style={styles.exam}>
          {t(
            `Examen ${next.exam.subjectLabel} ${dayDistance(next.exam.date, today)}, ${shortDay(next.exam.date)}${next.exam.time && next.days < 2 ? ` om ${shortTime(next.exam.time)}` : ''}`,
            `Exam ${next.exam.subjectLabel} ${dayDistance(next.exam.date, today)}, ${shortDay(next.exam.date)}${next.exam.time && next.days < 2 ? ` at ${shortTime(next.exam.time)}` : ''}`,
          )}
        </Text>
      ) : null}
      {known && goal > 0 ? <ProgressBar share={overview.todaySeconds / goal} /> : null}

      {shown.length > 0 ? (
        <View>
          {shown.map((task) => {
            const course = view.course(task.subject);
            return (
              <TaskLine
                key={task.id}
                task={task}
                course={course}
                busy={handle.busy}
                onToggle={() => void handle.run({ op: 'taskDone', id: task.id, value: !task.done })}
                onStart={() => start(course?.label ?? '', course && task.title === course.label ? null : task.title)}
              />
            );
          })}
        </View>
      ) : (
        <Text style={styles.empty}>
          {day.free
            ? t('Vandaag is een vrije dag. Geniet ervan.', 'Today is a day off. Enjoy it.')
            : t('Nog niets gepland voor vandaag.', 'Nothing planned for today yet.')}
        </Text>
      )}
      {more > 0 || view.missed.length > 0 ? (
        <Pressable accessibilityRole="button" onPress={openBlok} hitSlop={6}>
          <Text style={[styles.more, view.missed.length > 0 && styles.missed]}>
            {[
              more > 0 ? t(`Nog ${more} vandaag`, `${more} more today`) : null,
              view.missed.length > 0 ? t(`${view.missed.length} in te halen van eerder`, `${view.missed.length} to catch up from before`) : null,
            ]
              .filter(Boolean)
              .join(', ')}
          </Text>
        </Pressable>
      ) : null}

      {cards > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/flashcards')} style={({ pressed }) => [styles.cards, pressed && styles.pressed]}>
          <GalleryHorizontalEnd size={17} color={COLORS.strong} />
          <Text style={styles.cardsText}>{cards === 1 ? t('1 flashcard voor vandaag', '1 flashcard for today') : t(`${cards} flashcards voor vandaag`, `${cards} flashcards for today`)}</Text>
          <ChevronRight size={17} color={COLORS.muted} />
        </Pressable>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/studies', params: { tab: 'blokken' } })}
          style={({ pressed }) => [styles.pill, styles.primary, pressed && styles.pressed]}
        >
          <Text style={[styles.pillText, styles.primaryText]} numberOfLines={1}>
            {session ? (session.paused ? t('Verder blokken', 'Resume studying') : t('Je bent bezig', 'You are studying')) : t('Beginnen', 'Start')}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={openBlok} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
          <Text style={styles.pillText}>{t('Plannen', 'Plan')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' });
/** De Brusselse dag van een tijdstip, "YYYY-MM-DD". */
const dayOf = (instant: string) => dayFormat.format(new Date(instant));

function TaskLine({
  task,
  course,
  busy,
  onToggle,
  onStart,
}: {
  task: AppPlanningTask;
  course: BlokCourse | null;
  busy: boolean;
  onToggle: () => void;
  onStart: () => void;
}) {
  const withTitle = !course || task.title !== course.label;
  const label = course && withTitle ? `${course.label}: ${task.title}` : task.title;
  return (
    <View style={styles.task}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: task.done }}
        accessibilityLabel={label}
        disabled={busy}
        onPress={onToggle}
        style={styles.taskMain}
      >
        <View style={[styles.check, task.done && styles.checkDone]}>
          {task.done ? <Check size={13} color={COLORS.onSelectedAccent} strokeWidth={3} /> : null}
        </View>
        <View style={styles.flex}>
          <Text style={[styles.taskTitle, task.done && styles.struck]} numberOfLines={2}>
            {withTitle ? task.title : course?.label}
          </Text>
          {course && withTitle ? (
            <View style={styles.course}>
              <View style={[styles.swatch, { backgroundColor: COURSE_COLORS[course.colour % COURSE_COLORS.length] }]} />
              <Text style={styles.courseText} numberOfLines={1}>
                {course.label}
              </Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      {task.done ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(`Timer starten voor ${label}`, `Start timer for ${label}`)}
          hitSlop={4}
          onPress={onStart}
          style={({ pressed }) => [styles.play, pressed && styles.pressed]}
        >
          <Play size={15} color={COLORS.strong} fill={COLORS.strong} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: SPACING.lg, gap: SPACING.md, borderRadius: 20, backgroundColor: COLORS.surface, ...CARD_SHADOW },
  pressed: { opacity: 0.65 },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  title: { ...TYPE.cardTitle, flex: 1, color: COLORS.ink },
  time: { ...TYPE.small, color: COLORS.body, fontVariant: ['tabular-nums'] },
  exam: { ...TYPE.small, color: COLORS.body, marginTop: -SPACING.xs },
  empty: { ...TYPE.body, color: COLORS.muted },
  more: { ...TYPE.small, color: COLORS.muted },
  missed: { color: PLANNING.catchupText },

  task: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  taskMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 50 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: COLORS.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDone: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  taskTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  struck: { textDecorationLine: 'line-through', color: COLORS.muted },
  course: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 9, height: 9, borderRadius: 3 },
  courseText: { ...TYPE.small, flexShrink: 1, color: COLORS.muted },
  play: { width: 38, height: 38, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },

  cards: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 40 },
  cardsText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.strong },

  actions: { flexDirection: 'row', gap: SPACING.sm },
  pill: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  primary: { backgroundColor: COLORS.selected },
  pillText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  primaryText: { color: COLORS.onSelectedAccent },
});
