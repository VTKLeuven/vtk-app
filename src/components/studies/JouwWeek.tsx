import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyCity, AppStudyOverview } from '../../api/contract';
import { formatSpan } from '../../format';
import { IS_EN, t } from '../../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Card } from '../ui';
import { BlokDoelen } from './BlokDoelen';
import { ProgressBar } from './blokArt';

/** Zoveel vakken krijgen een eigen kleur en regel; de rest staat samen onder "Andere". */
const MAX_SUBJECTS = 5;

const DAYS = IS_EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

/**
 * Je laatste zeven dagen, met je reeks en hoe ver je doelen staan.
 *
 * Het blad met je doelen hoort bij dit deel en niet bij het scherm: anders tekent openen
 * het hele scherm opnieuw, het eiland incluis, net terwijl het blad opkomt, en hapert het.
 * Het blijft getekend tot het dicht is, zodat het ook wegschuift in plaats van te verdwijnen.
 */
export function YourWeek({ overview, onChange, onStats }: { overview: AppStudyOverview; onChange: (next: AppStudyOverview) => void; onStats: () => void }) {
  const [goals, setGoals] = useState(false);
  const [opened, setOpened] = useState(false);
  const onGoals = () => {
    setOpened(true);
    setGoals(true);
  };
  const best = Math.max(1, ...overview.week.map((day) => day.seconds));
  const today = overview.week.length - 1;
  return (
    <Card>
      <View style={styles.stats}>
        <Stat label={t('Vandaag', 'Today')} value={formatSpan(overview.todaySeconds)} />
        <Stat label={t('Deze week', 'This week')} value={formatSpan(overview.weekSeconds)} />
        <Stat
          label={t('Op rij', 'Streak')}
          value={`${overview.streak} ${overview.streak === 1 ? t('dag', 'day') : t('dagen', 'days')}`}
        />
      </View>
      <View style={styles.days}>
        {overview.week.map((day, index) => {
          const free = overview.freeDays?.includes(day.date) ?? false;
          // Een examendag is ook vrij (je reeks breekt niet), maar heet zo.
          const exam = overview.examDays?.includes(day.date) ?? false;
          const label = DAYS[(new Date(`${day.date}T12:00:00Z`).getUTCDay() + 6) % 7];
          return (
            <View
              key={day.date}
              style={styles.day}
              accessible
              accessibilityLabel={`${label}, ${formatSpan(day.seconds)}${day.goalMet ? t(', doel gehaald', ', goal reached') : exam ? t(', examen', ', exam') : free ? t(', vrij', ', day off') : ''}`}
            >
              <View style={styles.dayTrack}>
                <View style={[styles.dayFill, day.goalMet && styles.dayMet, { height: `${Math.round((day.seconds / best) * 100)}%` }]} />
              </View>
              <Text style={[styles.dayLabel, index === today && styles.dayToday]} numberOfLines={1} adjustsFontSizeToFit>{exam ? t('examen', 'exam') : free ? t('vrij', 'off') : label}</Text>
            </View>
          );
        })}
      </View>
      <View style={styles.goals}>
        <Goal label={t('Doel vandaag', 'Goal today')} seconds={overview.todaySeconds} minutes={overview.dailyGoalMinutes} />
        {overview.weeklyGoalMinutes ? (
          <Goal label={t('Doel deze week', 'Goal this week')} seconds={overview.weekSeconds} minutes={overview.weeklyGoalMinutes} />
        ) : null}
      </View>
      <Pressable accessibilityRole="button" onPress={onGoals} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Text style={styles.rowTitle}>{t('Doelen en vrije dagen', 'Goals and days off')}</Text>
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onStats} style={({ pressed }) => [styles.row, styles.rowLine, pressed && styles.pressed]}>
        <Text style={styles.rowTitle}>{t('Alle statistieken', 'All statistics')}</Text>
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>
      {opened ? <BlokDoelen visible={goals} overview={overview} onChange={onChange} onClose={() => setGoals(false)} /> : null}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.hint}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function Goal({ label, seconds, minutes }: { label: string; seconds: number; minutes: number }) {
  const goal = formatSpan(minutes * 60);
  return (
    <View style={styles.goal}>
      <View style={styles.goalHead}>
        <Text style={styles.goalLabel}>{label}</Text>
        <Text style={styles.hint}>
          {seconds >= minutes * 60 ? t('Gehaald', 'Reached') : t(`${formatSpan(seconds)} van ${goal}`, `${formatSpan(seconds)} of ${goal}`)}
        </Text>
      </View>
      <ProgressBar share={seconds / (minutes * 60)} />
    </View>
  );
}

/** Eén balk met de tijd per vak, en eronder wat elke kleur is. */
export function Subjects({ city }: { city: AppStudyCity }) {
  if (city.seconds === 0 || city.subjects.length === 0) return null;
  const named = city.subjects.slice(0, MAX_SUBJECTS);
  const rest = city.subjects.slice(MAX_SUBJECTS).reduce((sum, item) => sum + item.seconds, 0);
  const rows = [
    ...named.map((item) => ({ label: item.name ?? t('Zonder vak', 'No course'), seconds: item.seconds })),
    ...(rest > 0 ? [{ label: t('Andere vakken', 'Other courses'), seconds: rest }] : []),
  ];
  return (
    <Card>
      <Text style={[styles.cardTitle, styles.subjectsTitle]}>{t('Per vak', 'Per course')}</Text>
      <View style={styles.bar} accessible={false}>
        {rows.map((row, index) => (
          <View key={row.label} style={{ flex: row.seconds, backgroundColor: SUBJECT_COLORS[index], borderRadius: 4 }} />
        ))}
      </View>
      {rows.map((row, index) => (
        <View key={row.label} style={styles.subject}>
          <View style={[styles.dot, { backgroundColor: SUBJECT_COLORS[index] }]} />
          <Text style={styles.subjectName} numberOfLines={1}>
            {row.label}
          </Text>
          <Text style={styles.buildTime}>{formatSpan(row.seconds)}</Text>
        </View>
      ))}
    </Card>
  );
}

const SUBJECT_COLORS = [COLORS.strong, COLORS.yellowDeep, COLORS.okInk, COLORS.lowInk, COLORS.muted, COLORS.line2];

const styles = StyleSheet.create({
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  subjectsTitle: { marginBottom: SPACING.sm },
  stats: { flexDirection: 'row', gap: SPACING.sm },
  stat: { flex: 1, minWidth: 0 },
  statValue: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.5, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  days: { flexDirection: 'row', gap: SPACING.sm, height: 100, marginTop: SPACING.lg },
  day: { flex: 1, gap: 5 },
  dayTrack: { flex: 1, justifyContent: 'flex-end', overflow: 'hidden', borderRadius: 8, backgroundColor: COLORS.paper2 },
  dayFill: { borderRadius: 8, backgroundColor: COLORS.strong },
  dayMet: { backgroundColor: COLORS.yellowDeep },
  dayLabel: { ...TYPE.small, fontSize: 12, color: COLORS.muted, textAlign: 'center' },
  dayToday: { fontFamily: FONTS.bold, color: COLORS.strong },
  goals: { gap: SPACING.md, marginTop: SPACING.lg, marginBottom: SPACING.xs },
  goal: { gap: 6 },
  goalHead: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.md },
  goalLabel: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  pressed: { opacity: 0.6 },
  hint: { ...TYPE.small, color: COLORS.muted },
  bar: { flexDirection: 'row', gap: 3, height: 14, marginBottom: SPACING.sm },
  subject: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 30 },
  dot: { width: 12, height: 12, borderRadius: 3 },
  subjectName: { ...TYPE.body, flex: 1, color: COLORS.ink },
  buildTime: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body, fontVariant: ['tabular-nums'] },
});
