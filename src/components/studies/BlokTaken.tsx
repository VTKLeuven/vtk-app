import { Check, X } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { STUDY_MAX_TASKS, type AppStudyTask } from '../../api/contract';
import { t } from '../../i18n';
import { COLORS, FONTS, RADIUS, SPACING } from '../../theme/tokens';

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
            placeholder={index === 0 ? t('Wat wil je afwerken? (mag leeg blijven)', 'What do you want to finish? (optional)') : t('Nog iets', 'Something else')}
            placeholderTextColor={COLORS.muted}
            accessibilityLabel={t(`Taak ${index + 1}`, `Task ${index + 1}`)}
            style={styles.input}
            maxLength={80}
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

/** Tijdens en na de sessie: afvinken. */
export function TaskList({ tasks, onChange }: { tasks: AppStudyTask[]; onChange: (tasks: AppStudyTask[]) => void }) {
  return (
    <View>
      {tasks.map((task, index) => (
        <Pressable
          key={index}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: task.done }}
          accessibilityLabel={task.text}
          onPress={() => onChange(tasks.map((item, at) => (at === index ? { ...item, done: !item.done } : item)))}
          style={({ pressed }) => [styles.task, pressed && styles.pressed]}
        >
          <View style={[styles.box, task.done && styles.boxOn]}>
            {task.done ? <Check color={COLORS.onSelectedAccent} size={15} strokeWidth={3} /> : null}
          </View>
          <Text style={[styles.taskText, task.done && styles.taskDone]}>{task.text}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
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
  input: { flex: 1, fontFamily: FONTS.regular, fontSize: 15, color: COLORS.ink, paddingVertical: 10 },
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
