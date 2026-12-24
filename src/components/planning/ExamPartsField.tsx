import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../i18n';
import type { BlokView } from '../../planning/blok';
import { courseName, type Course } from '../../planning/examParts';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';

/** Welke vakken uit je lessenrooster in dit examen kunnen zitten: niet het vak zelf, en niets met een eigen examen. */
export function partChoices(view: BlokView, exam: Course | null, chosen: readonly Course[]): Course[] {
  const own = (course: Course) => exam !== null && (course.key === exam.key || courseName(course.label) === courseName(exam.label));
  const taken = (course: Course) => {
    const home = view.examCourse(course.key) ?? view.courseNamed(course.label);
    return Boolean(home?.exam) && home?.key !== exam?.key;
  };
  const known = new Set(view.timetable.map((course) => course.key));
  return [...view.timetable.filter((course) => !own(course) && !taken(course)), ...chosen.filter((course) => !known.has(course.key) && !own(course))];
}

/**
 * "Meerdere vakken in dit examen" (24 december 2026): Mechanical Drive Systems bestaat uit Combustion
 * Engines en Pneumatics, en enkel die twee staan in je lessenrooster. Wat je hier aanvinkt, telt mee bij
 * dit examen (`examParts.ts`). Dicht zolang er niets gekozen is, want de meeste examens zijn één vak.
 */
export function ExamPartsField({ choices, value, onChange }: { choices: Course[]; value: Course[]; onChange: (parts: Course[]) => void }) {
  const [opened, setOpened] = useState(false);
  if (choices.length === 0) return null;
  const open = opened || value.length > 0;
  const isOn = (course: Course) => value.some((part) => part.key === course.key);
  return (
    <View style={styles.box}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        disabled={value.length > 0}
        onPress={() => setOpened(!opened)}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
      >
        <View style={styles.words}>
          <Text style={styles.title}>{t('Meerdere vakken in dit examen', 'Several courses in this exam')}</Text>
          <Text style={styles.hint}>
            {t('Voor een examen over vakken die apart in je lessenrooster staan. Je studietijd zie je dan per vak en samen.', 'For an exam on courses that are separate in your timetable. You then see your study time per course and in total.')}
          </Text>
        </View>
        {value.length > 0 ? null : <ChevronDown size={18} color={COLORS.muted} style={open ? styles.flipped : undefined} />}
      </Pressable>
      {open
        ? choices.map((course) => (
            <Pressable
              key={course.key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isOn(course) }}
              onPress={() => onChange(isOn(course) ? value.filter((part) => part.key !== course.key) : [...value, course])}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.check, isOn(course) && styles.checkOn]}>
                {isOn(course) ? <Check size={14} color={COLORS.onSelectedAccent} strokeWidth={3} /> : null}
              </View>
              <Text style={styles.name}>{course.label}</Text>
            </Pressable>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 12, borderWidth: 1, borderColor: COLORS.controlBorder, backgroundColor: COLORS.surface, paddingHorizontal: SPACING.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md },
  words: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 46, paddingVertical: SPACING.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  check: { width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: COLORS.controlBorder, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  name: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  flipped: { transform: [{ rotate: '180deg' }] },
  pressed: { opacity: 0.6 },
});
