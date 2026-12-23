import { Check, ClipboardList, Flag } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppLocale, AppPlanning, AppPlanningItem, AppPlanningSession } from '../../api/contract';
import { fetchPlanning } from '../../api/endpoints';
import { useResource, type Resource } from '../../api/useResource';
import { dayDistance, openItems } from '../../planning/blok';
import { addDays, daysBetween, lessonsOf, shortDay, toneOf, TYPE_LABELS } from '../../planning/grid';
import { lessonLook, useCourseColours } from '../../planning/courseColors';
import { nowInLeuven } from '../../planning/now';
import { useLessonsWidget } from '../../lessonsWidget';
import { COLORS, FONTS, PLANNING, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW, HomeSection } from '../HomeSection';
import { t } from '../../i18n';

/** Hoeveel lessen Home vooruit kijkt. */
const COUNT = 3;
/** Zoveel dagen vooruit staat een deadline al op Home, en zoveel dagen blijft een gemiste er nog. */
const DEADLINE_DAYS = 7;

export type UpcomingLessons = {
  lessons: AppPlanningSession[];
  /** Je deadlines en verplichte sessies van deze week die nog open staan, het vroegste eerst. */
  deadlines: AppPlanningItem[];
  /** Vandaag in Leuven, zoals `nowInLeuven` het las. */
  today: string;
  now: number;
  resource: Resource<AppPlanning>;
};

/**
 * Je volgende drie lessen, voor Home.
 *
 * Een hook en geen component, zodat Home weet of er iets komt: staat er niets
 * tussen de kop en de aankomende evenementen, dan sluit die band zonder witte
 * strook aan op de kop.
 *
 * Dezelfde gegevens als de planning en dezelfde sleutel in de leescache
 * (`planning:<locale>`), dus wat Kalender ophaalde, staat hier meteen en omgekeerd.
 * Verborgen lessen staan er niet bij, net zoals in de planning standaard; een les die
 * je van een vriend overnam wel. Wat
 * vandaag al voorbij is, telt niet meer; wat nu bezig is, wel. Is er vandaag
 * niets, dan zijn het die van morgen of later. Pas zonder enige komende les (geen
 * rooster gekoppeld, het semester voorbij, de server zonder Burgieclan) blijft de
 * lijst leeg.
 *
 * De klok van nu en niet `planning.today`: wat in de leescache staat, kan van
 * gisteren zijn. Het uur wordt bij elke render opnieuw gelezen, en Home rendert
 * opnieuw bij elke verversing; tot op de minuut hoeft het niet te kloppen.
 */
export function useUpcomingLessons(locale: AppLocale, enabled: boolean): UpcomingLessons {
  const resource = useResource('planning', () => fetchPlanning(locale), locale, enabled);
  // De widget met je lessen krijgt dezelfde planning (`src/lessonsWidget.ts`).
  useLessonsWidget(resource.data, enabled);
  const { date: today, minutes: now } = nowInLeuven();
  const planning = resource.data;
  if (!enabled || !planning?.available || !planning.subscribed) {
    return { lessons: [], deadlines: [], today, now, resource };
  }

  const lessons = lessonsOf(planning)
    .filter((session) => session.date > today || (session.date === today && session.endMin > now))
    .sort((a, b) => (a.date === b.date ? a.startMin - b.startMin : a.date < b.date ? -1 : 1))
    .slice(0, COUNT);
  const deadlines = openItems(planning).filter((item) => Math.abs(daysBetween(today, item.date)) <= DEADLINE_DAYS);
  return { lessons, deadlines, today, now, resource };
}


/**
 * De lessen uit `useUpcomingLessons` op Home: één witte kaart met per les het uur,
 * een streepje in de kleur van de soort (dezelfde als in de planning en bij
 * Burgieclan), het vak, en "Nu" voor wat bezig is. Een tik opent de planning onder
 * Kalender, waar je afvinkt of verbergt; hier wordt enkel gelezen.
 */
export function UpcomingLessonsList({
  upcoming,
  onOpen,
  onDeadline,
}: {
  upcoming: UpcomingLessons;
  /** Zonder `uid` de week; met, meteen het venster van die les. */
  onOpen: (uid?: string) => void;
  onDeadline: (id: string) => void;
}) {
  const { lessons, deadlines, today, now } = upcoming;
  if (lessons.length === 0) return null;

  return (
    <HomeSection
      title={lessons.every((session) => session.date === today) ? t('Je lessen vandaag', 'Your classes today') : t('Je volgende lessen', 'Your next classes')}
      link={{ label: 'Planning', accessibilityLabel: t('Naar je planning', 'To your planning'), onPress: () => onOpen() }}
    >
      <View style={styles.card}>
        {lessons.map((session, index) => (
          <Lesson
            key={session.uid}
            session={session}
            current={session.date === today && session.startMin <= now}
            day={session.date === today ? null : dayLabel(session.date, today)}
            last={index === lessons.length - 1 && deadlines.length === 0}
            onPress={() => onOpen(session.uid)}
          />
        ))}
        {deadlines.length > 0 ? <DeadlineRow item={deadlines[0]} more={deadlines.length - 1} today={today} onPress={() => onDeadline(deadlines[0].id)} /> : null}
      </View>
    </HomeSection>
  );
}

/**
 * De eerste deadline die eraan komt, onder je lessen in dezelfde kaart (december 2026): anders
 * zag je ze pas op haar eigen dag in de week. Eén regel, en enkel als ze binnen de week valt.
 */
function DeadlineRow({ item, more, today, onPress }: { item: AppPlanningItem; more: number; today: string; onPress: () => void }) {
  const late = item.date < today;
  const when = [`${dayDistance(item.date, today)}${item.time ? t(` om ${item.time}`, ` at ${item.time}`) : ''}`, item.subjectLabel].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('Opent de deadline in je planning', 'Opens the deadline in your planning')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, styles.deadline, pressed && styles.pressed]}
    >
      <View style={styles.deadlineIcon}>
        <ClipboardList color={late ? PLANNING.catchupText : COLORS.strong} size={18} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        <Text style={[styles.detail, late && styles.late]}>
          {item.kind === 'deadline' ? 'Deadline ' : t('Verplicht ', 'Mandatory ')}
          {when}
          {more > 0 ? t(`, en nog ${more}`, `, and ${more} more`) : ''}
        </Text>
      </View>
    </Pressable>
  );
}

/** "Morgen", of "Di 24 nov". */
function dayLabel(date: string, today: string): string {
  if (date === addDays(today, 1)) return t('Morgen', 'Tomorrow');
  const label = shortDay(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function Lesson({
  session,
  current,
  day,
  last,
  onPress,
}: {
  session: AppPlanningSession;
  current: boolean;
  /** `null` voor vandaag. */
  day: string | null;
  last: boolean;
  onPress: () => void;
}) {
  const type = TYPE_LABELS[session.type] ?? TYPE_LABELS.other;
  // De rand van de les in de week: de kleur van het vak als je er een koos, anders die van de soort.
  const rail = lessonLook(useCourseColours(), session.subject, toneOf(session.type)).border;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        current ? t('Nu', 'Now') : (day ?? t('Vandaag', 'Today')),
        `${session.start}${session.end ? t(` tot ${session.end}`, ` to ${session.end}`) : ''}`,
        session.course,
        type,
        session.location,
        session.mandatory ? t('verplicht', 'mandatory') : null,
        session.done ? t('afgevinkt', 'checked off') : null,
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !last && styles.divider,
        session.done && styles.over,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.time}>
        <Text style={styles.start}>{session.start}</Text>
        {session.end ? <Text style={styles.end}>{session.end}</Text> : null}
      </View>
      <View style={[styles.rail, { backgroundColor: rail }]} />
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={2}>
          {session.course}
        </Text>
        <View style={styles.metaRow}>
          {current ? (
            <View style={styles.now}>
              <Text style={styles.nowText}>{t('NU', 'NOW')}</Text>
            </View>
          ) : null}
          <Text style={styles.detail} numberOfLines={2}>
            {[day, type, session.location].filter(Boolean).join(', ')}
          </Text>
        </View>
      </View>
      {/* Een vinkje en geen streep: doorstreept las een les als afgelast. */}
      {session.done ? <Check color={COLORS.strong} size={17} /> : null}
      {session.mandatory ? <Flag color={PLANNING.danger} size={15} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, ...CARD_SHADOW },
  row: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: SPACING.md,
    paddingVertical: 14,
    paddingHorizontal: SPACING.lg,
  },
  deadline: { alignItems: 'center' },
  deadlineIcon: { width: 44 + SPACING.md + 4, alignItems: 'center' },
  late: { color: PLANNING.catchupText },
  divider: { borderBottomWidth: 1, borderBottomColor: COLORS.line },
  over: { opacity: 0.5 },
  pressed: { backgroundColor: COLORS.paper2 },
  time: { width: 44, paddingTop: 1 },
  start: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  end: { ...TYPE.small, fontSize: 13, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  rail: { width: 4, borderRadius: 2 },
  text: { flex: 1, gap: 4 },
  title: { ...TYPE.cardTitle, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  now: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: COLORS.band },
  nowText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.yellow },
  detail: { ...TYPE.small, flexShrink: 1, color: COLORS.muted },
});
