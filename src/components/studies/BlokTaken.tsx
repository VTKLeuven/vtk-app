import { Check, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { STUDY_MAX_TASKS, type AppStudyTask } from '../../api/contract';
import { TASK_LENGTH } from '../../blokken/planned';
import { t } from '../../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';

/** Voor je begint: hoogstens drie dingen die je wil afwerken. Een leeg veld telt niet. */
export function TaskInputs({ tasks, onChange }: { tasks: string[]; onChange: (tasks: string[]) => void }) {
  // Er staat altijd één leeg veld klaar, tot je aan drie zit.
  const rows = tasks.length < STUDY_MAX_TASKS ? [...tasks, ''] : tasks;
  const change = (index: number, text: string) => {
    const next = [...rows];
    next[index] = text;
    onChange(next.filter((item, at) => item !== '' || at < next.length - 1).slice(0, STUDY_MAX_TASKS));
  };
  return (
    <View style={styles.inputs}>
      {rows.map((text, index) => (
        <View key={index} style={styles.field}>
          <TextInput
            value={text}
            onChangeText={(next) => change(index, next)}
            placeholder={index === 0 ? t('Een taak (mag leeg blijven)', 'A task (optional)') : t('Nog iets', 'Something else')}
            placeholderTextColor={COLORS.muted}
            accessibilityLabel={t(`Taak ${index + 1}`, `Task ${index + 1}`)}
            style={styles.input}
            maxLength={TASK_LENGTH}
            returnKeyType="done"
          />
          {index < tasks.length ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Taak weghalen', 'Remove task')}
              hitSlop={8}
              onPress={() => onChange(tasks.filter((_, at) => at !== index))}
            >
              <X color={COLORS.muted} size={17} />
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** Tijdens en na de sessie: afvinken. Tijdens de sessie (`removable`) haal je er ook een weg. */
export function TaskList({
  tasks,
  onChange,
  removable = false,
  right,
}: {
  tasks: AppStudyTask[];
  onChange: (tasks: AppStudyTask[]) => void;
  removable?: boolean;
  /** Wat er rechts bij een taak staat, na de sessie: "Naar morgen". */
  right?: (task: AppStudyTask) => React.ReactNode;
}) {
  return (
    <View>
      {tasks.map((task, index) => (
        <View key={index} style={styles.taskRow}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: task.done }}
            accessibilityLabel={task.text}
            onPress={() => onChange(tasks.map((item, at) => (at === index ? { ...item, done: !item.done } : item)))}
            style={({ pressed }) => [styles.task, styles.taskMain, pressed && styles.pressed]}
          >
            <View style={[styles.box, task.done && styles.boxOn]}>
              {task.done ? <Check color={COLORS.onSelectedAccent} size={15} strokeWidth={3} /> : null}
            </View>
            <Text style={[styles.taskText, task.done && styles.taskDone]}>{task.text}</Text>
          </Pressable>
          {right?.(task)}
          {removable ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(`${task.text} weghalen`, `Remove ${task.text}`)}
              onPress={() => onChange(tasks.filter((_, at) => at !== index))}
              style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
            >
              <X color={COLORS.muted} size={17} />
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** Tijdens de sessie: er schiet je nog iets te binnen. Hoogstens drie, zoals voor je begint. */
export function TaskAdder({
  tasks,
  planned = [],
  onChange,
}: {
  tasks: AppStudyTask[];
  /** Wat je vandaag voor dit vak plande en er nog niet bij staat: één tik zet het erbij. */
  planned?: string[];
  onChange: (tasks: AppStudyTask[]) => void;
}) {
  const [text, setText] = useState('');
  // Tot 23 december 2026 verdween het veld hier zonder uitleg, en zat je de rest van je sessie vast.
  if (tasks.length >= STUDY_MAX_TASKS) {
    return (
      <Text style={styles.full}>
        {t(`Hoogstens ${STUDY_MAX_TASKS} taken. Haal er een weg voor een nieuwe.`, `At most ${STUDY_MAX_TASKS} tasks. Remove one to add another.`)}
      </Text>
    );
  }
  const add = () => {
    const clean = text.trim();
    if (!clean) return;
    onChange([...tasks, { text: clean, done: false }]);
    setText('');
  };
  return (
    <View style={styles.adder}>
      {planned.length > 0 ? (
        <View>
          <Text style={styles.plannedTitle}>{t('Op je planning vandaag', 'On your plan today')}</Text>
          {planned.map((item) => (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityLabel={t(`${item} toevoegen aan je taken`, `Add ${item} to your tasks`)}
              onPress={() => onChange([...tasks, { text: item, done: false }])}
              style={({ pressed }) => [styles.task, pressed && styles.pressed]}
            >
              <View style={styles.plus}>
                <Plus color={COLORS.strong} size={15} strokeWidth={2.6} />
              </View>
              <Text style={styles.plannedText}>{item}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <View style={styles.field}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('Taak toevoegen', 'Add a task')}
          placeholderTextColor={COLORS.muted}
          accessibilityLabel={t('Taak toevoegen', 'Add a task')}
          style={styles.input}
          maxLength={TASK_LENGTH}
          returnKeyType="done"
          onSubmitEditing={add}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Toevoegen', 'Add')}
          accessibilityState={{ disabled: !text.trim() }}
          disabled={!text.trim()}
          hitSlop={10}
          onPress={add}
          style={!text.trim() && styles.pressed}
        >
          <Plus color={COLORS.strong} size={20} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  adder: { marginTop: 4, marginBottom: SPACING.md, gap: SPACING.sm },
  plannedTitle: { ...TYPE.small, color: COLORS.muted },
  plannedText: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
  plus: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: COLORS.wash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputs: { gap: SPACING.sm },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 46,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
  },
  input: { flex: 1, minWidth: 0, fontFamily: FONTS.regular, fontSize: 15, color: COLORS.ink, paddingVertical: 10 },
  full: { ...TYPE.small, color: COLORS.muted, marginTop: 4, marginBottom: SPACING.md },
  taskRow: { flexDirection: 'row', alignItems: 'center' },
  taskMain: { flex: 1, minWidth: 0 },
  remove: { width: 44, height: 44, marginRight: -SPACING.md, alignItems: 'center', justifyContent: 'center' },
  task: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 44 },
  pressed: { opacity: 0.6 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: COLORS.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  taskText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  taskDone: { color: COLORS.muted, textDecorationLine: 'line-through' },
});
