import { Check } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppPlanningTask } from '../../api/contract';
import { t } from '../../i18n';
import { dayDistance, type BlokView as Blok } from '../../planning/blok';
import { addDays, shortDay } from '../../planning/grid';
import { repeatDays } from '../../planning/spread';
import type { PlanningHandle } from '../../planning/usePlanning';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Button } from '../ui';
import { capital } from './BlokForms';

/** Hoever we vooruit kijken naar vrije dagen: voorbij de laatste herhaling, met wat doorschuiven. */
const AHEAD = 40;

const REPEAT = /^(herhalen|revise)\b/i;

/** "Herhalen: H4"; een herhaling nog eens herhalen houdt haar naam. */
function repeatTitle(task: AppPlanningTask): string {
  if (REPEAT.test(task.title)) return task.title;
  if (task.subject && task.title === task.subjectLabel) return t('Herhalen', 'Revise');
  return t(`Herhalen: ${task.title}`, `Revise: ${task.title}`);
}

/**
 * Iets later herhalen (december 2026): na een dag, drie dagen, een week en twee weken, telkens voor
 * je examen en niet op een vrije dag. Het is een voorstel: je ziet de dagen, tikt weg wat je niet
 * wil, en pas met de knop komen er gewone taken bij.
 */
export function RepeatPicker({ task, view, handle, onDone }: { task: AppPlanningTask; view: Blok; handle: PlanningHandle; onDone: () => void }) {
  const title = repeatTitle(task);
  const exam = view.course(task.subject)?.exam ?? null;
  const from = task.date > view.today ? task.date : view.today;
  const until = exam && exam.date > view.today ? addDays(exam.date, -1) : null;
  const planned = new Set<string>();
  for (let day = from, i = 0; i < AHEAD; day = addDays(day, 1), i += 1) {
    if (view.day(day).tasks.some((other) => other.subject === task.subject && other.title === title)) planned.add(day);
  }
  const days = repeatDays(from, until, new Set(view.closedDays(from, addDays(from, AHEAD))), planned);

  const [skipped, setSkipped] = useState<string[]>([]);
  /** Terwijl het bewaart: welke dagen, en hoever. Dan mag het voorstel niet meeschuiven. */
  const [saving, setSaving] = useState<{ days: string[]; at: number } | null>(null);
  const shown = saving?.days ?? days;
  const chosen = shown.filter((day) => !skipped.includes(day));

  // Blad dicht: dan stopt het daar, en wat er al in staat, blijft staan.
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);

  const save = async () => {
    for (const [at, date] of chosen.entries()) {
      if (closed.current) return;
      setSaving({ days, at });
      // Lukt er een niet, dan zegt `run` waarom, en staan enkel de dagen die nog moeten er nog.
      if (!(await handle.run({ op: 'addTask', task: { date, subject: task.subject, title } }))) {
        setSaving(null);
        return;
      }
    }
    if (!closed.current) onDone();
  };

  if (shown.length === 0) {
    return (
      <Text style={[styles.hint, styles.root]}>
        {until
          ? t('Voor je examen is er geen open dag meer om dit te herhalen, of het staat er al.', 'There is no open day left before your exam to revise this, or it is already planned.')
          : t('Dit staat al gepland om te herhalen.', 'This is already planned for revision.')}
      </Text>
    );
  }
  return (
    <View style={styles.root}>
      <View style={styles.days}>
        {shown.map((day) => {
          const on = !skipped.includes(day);
          const others = view.day(day).tasks.filter((other) => !other.done).length;
          return (
            <Pressable
              key={day}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: saving !== null }}
              accessibilityLabel={`${shortDay(day)}, ${dayDistance(day, view.today)}`}
              disabled={saving !== null}
              onPress={() => setSkipped(on ? [...skipped, day] : skipped.filter((other) => other !== day))}
              style={({ pressed }) => [styles.day, pressed && styles.pressed]}
            >
              <View style={[styles.box, on && styles.boxOn]}>{on ? <Check size={13} color={COLORS.onSelected} strokeWidth={3} /> : null}</View>
              <Text style={styles.dayText}>{capital(shortDay(day))}</Text>
              <Text style={styles.hint}>
                {saving === null && others > 0
                  ? t(`naast ${others} ${others === 1 ? 'andere taak' : 'andere taken'}`, `next to ${others} other ${others === 1 ? 'task' : 'tasks'}`)
                  : dayDistance(day, view.today)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Button
        label={
          saving
            ? `${saving.at + 1} / ${chosen.length}`
            : chosen.length === 1
              ? t('Zet 1 herhaling in je kalender', 'Add 1 revision to your calendar')
              : t(`Zet ${chosen.length} herhalingen in je kalender`, `Add ${chosen.length} revisions to your calendar`)
        }
        disabled={chosen.length === 0 || saving !== null || handle.busy}
        onPress={() => void save()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.md, paddingVertical: SPACING.sm },
  days: { gap: SPACING.xs },
  day: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 44 },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: COLORS.controlBorder, alignItems: 'center', justifyContent: 'center' },
  boxOn: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  dayText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14.5, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  pressed: { opacity: 0.6 },
});
