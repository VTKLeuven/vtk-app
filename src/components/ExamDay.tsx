import { ChevronRight, MapPin, PencilLine } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppPlanningExam } from '../api/contract';
import { shortTime } from '../exams';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { examNoteOf, useExamNotes } from '../planning/examNotes';
import { addDays, EXAM_MINUTES } from '../planning/grid';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';

const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

/** Wanneer het examen begint en eindigt, in minuten na middernacht; `null` zonder uur. */
function span(exam: AppPlanningExam): { from: number; to: number } | null {
  if (!exam.time) return null;
  const [hour, minute] = exam.time.split(':').map(Number);
  const from = hour * 60 + minute;
  return { from, to: Math.min(24 * 60, from + (exam.duration ?? EXAM_MINUTES)) };
}

/**
 * De examens waarvoor je nu je lokaal en je notitie nodig hebt: die van vandaag die nog niet
 * gedaan zijn, en als er geen meer is, die van morgen.
 */
export function examsNear(exams: readonly AppPlanningExam[], now: { date: string; minutes: number }): AppPlanningExam[] {
  const on = (date: string) => exams.filter((exam) => exam.date === date).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
  const today = on(now.date).filter((exam) => {
    const at = span(exam);
    return !at || at.to > now.minutes;
  });
  return today.length > 0 ? today : on(addDays(now.date, 1));
}

/**
 * Bovenaan "Vandaag blokken" op de dag van je examen en de dag ervoor (december 2026): het uur,
 * je lokaal met de weg ernaartoe, en wat je er zelf bij schreef. Dat stond enkel in de
 * blokkalender, en op dat moment zoek je het liefst niet.
 */
export function ExamDay({ exams, all, today }: { exams: AppPlanningExam[]; all: readonly AppPlanningExam[]; today: string }) {
  const router = useTabRouter();
  const notes = useExamNotes();
  return (
    <View style={styles.wrap}>
      {exams.map((exam) => {
        const at = span(exam);
        const own = examNoteOf(exam, all, notes);
        const when = exam.date === today ? t('Vandaag examen', 'Exam today') : t('Morgen examen', 'Exam tomorrow');
        const hours = at ? t(`, ${clock(at.from)} tot ${clock(at.to)}`, `, ${clock(at.from)} to ${clock(at.to)}`) : '';
        return (
          <View key={exam.id}>
            <Text style={styles.when}>{`${when}${hours}`}</Text>
            <Text style={styles.name}>{exam.subjectLabel}</Text>
            {own?.note ? <Text style={styles.note}>{own.note}</Text> : null}
            {own?.room ? (
              <Row
                icon={MapPin}
                label={own.room}
                hint={t('Toont de weg naar het lokaal', 'Shows the way to the room')}
                onPress={() => router.push({ pathname: '/lokalen', params: { waar: own.room } })}
              />
            ) : (
              <Row
                icon={PencilLine}
                label={t('Lokaal invullen', 'Add the room')}
                hint={
                  exam.time
                    ? t(`Voor je examen om ${shortTime(exam.time)}`, `For your exam at ${shortTime(exam.time)}`)
                    : undefined
                }
                onPress={() => router.push({ pathname: '/kalender', params: { tab: 'planning', blok: '1', vak: exam.subject, n: String(Date.now()) } })}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

function Row({ icon: Icon, label, hint, onPress }: { icon: typeof MapPin; label: string; hint?: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Icon size={17} color={COLORS.strong} />
      <Text style={styles.rowText}>{label}</Text>
      <ChevronRight size={17} color={COLORS.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACING.md, paddingBottom: SPACING.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.line },
  when: { ...TYPE.small, color: COLORS.body, fontVariant: ['tabular-nums'] },
  name: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 25, color: COLORS.ink },
  note: { ...TYPE.small, color: COLORS.body, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44 },
  rowText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.strong },
  pressed: { opacity: 0.6 },
});
