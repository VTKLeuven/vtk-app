import { Check } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyTask } from '../../api/contract';
import { COLORS, FONTS, SPACING } from '../../theme/tokens';

/** Tijdens en na de sessie: afvinken. Kiezen doe je voor je begint (`BlokVak`). */
export function TaskList({
  tasks,
  onChange,
  right,
}: {
  tasks: AppStudyTask[];
  onChange: (tasks: AppStudyTask[]) => void;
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
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  taskRow: { flexDirection: 'row', alignItems: 'center' },
  taskMain: { flex: 1, minWidth: 0 },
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
