import { Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { t } from '../../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { Button } from '../ui';

/** Waaraan je werkt: een tekstveld met je vakken eronder, en een blad om ze te beheren. */
export function SubjectRow({
  value,
  onChange,
  subjects,
  fromPlanning,
  onSave,
}: {
  value: string;
  onChange: (value: string) => void;
  /** De lijst die je zelf beheert. */
  subjects: string[];
  /** De vakken van je lessenrooster, zodat je niets hoeft over te typen. */
  fromPlanning: string[];
  onSave: (subjects: string[]) => Promise<void>;
}) {
  const [managing, setManaging] = useState(false);
  const own = new Set(subjects.map((item) => item.toLowerCase()));
  const suggestions = [...subjects, ...fromPlanning.filter((item) => !own.has(item.toLowerCase()))];

  return (
    <View style={styles.subject}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={t('Waaraan werk je? (mag leeg blijven)', 'What are you working on? (optional)')}
        placeholderTextColor={COLORS.muted}
        style={styles.subjectInput}
        maxLength={60}
        returnKeyType="done"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow}>
        {suggestions.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityLabel={item}
            onPress={() => onChange(item)}
            style={[styles.chip, value === item && styles.chipOn]}
          >
            <Text style={[styles.chipText, value === item && styles.chipTextOn]}>{item}</Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Vakken beheren', 'Manage courses')}
          onPress={() => setManaging(true)}
          style={[styles.chip, styles.chipManage]}
        >
          {subjects.length > 0 ? <Pencil color={COLORS.muted} size={13} /> : <Plus color={COLORS.muted} size={14} />}
          <Text style={styles.chipText}>{subjects.length > 0 ? t('Beheren', 'Manage') : t('Vakken toevoegen', 'Add courses')}</Text>
        </Pressable>
      </ScrollView>
      {/* Pas getekend wanneer het open gaat, zodat het telkens begint van de lijst zoals ze nu is. */}
      {managing ? (
        <SubjectsSheet
          subjects={subjects}
          onClose={() => setManaging(false)}
          onSave={async (next) => {
            await onSave(next);
            setManaging(false);
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * De vakken onder "Waaraan werk je?" beheren: hernoemen, weggooien, toevoegen.
 * Het blad werkt op een kopie en bewaart de hele lijst in één keer; sluiten
 * zonder bewaren laat alles zoals het was. Een oude sessie houdt haar vak.
 */
function SubjectsSheet({
  subjects,
  onClose,
  onSave,
}: {
  subjects: string[];
  onClose: () => void;
  onSave: (subjects: string[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<string[]>(subjects);
  const [added, setAdded] = useState('');
  const [saving, setSaving] = useState(false);

  const add = () => {
    const name = added.trim();
    if (!name) return;
    if (!draft.some((item) => item.trim().toLowerCase() === name.toLowerCase())) setDraft([...draft, name]);
    setAdded('');
  };

  const save = async () => {
    setSaving(true);
    try {
      const pending = added.trim();
      const all = pending && !draft.some((item) => item.trim().toLowerCase() === pending.toLowerCase()) ? [...draft, pending] : draft;
      await onSave(all.map((item) => item.trim()).filter(Boolean));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet visible title={t('Waaraan werk je?', 'What are you working on?')} onClose={onClose}>
      <Text style={styles.sheetHint}>
        {t('De vakken die je onder het tekstveld ziet. Tik op een naam om ze aan te passen.', 'The courses you see below the text field. Tap a name to edit them.')}
      </Text>
      {draft.map((item, index) => (
        <View key={index} style={styles.sheetRow}>
          <TextInput
            value={item}
            onChangeText={(text) => setDraft(draft.map((other, at) => (at === index ? text : other)))}
            style={styles.sheetInput}
            maxLength={60}
            accessibilityLabel={t(`Vak ${index + 1}`, `Course ${index + 1}`)}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(`${item || 'Vak'} verwijderen`, `Remove ${item || 'course'}`)}
            hitSlop={8}
            onPress={() => setDraft(draft.filter((_, at) => at !== index))}
            style={styles.sheetDelete}
          >
            <Trash2 color={COLORS.dangerInk} size={18} />
          </Pressable>
        </View>
      ))}
      <View style={styles.sheetRow}>
        <TextInput
          value={added}
          onChangeText={setAdded}
          placeholder={t('Nieuw vak', 'New course')}
          placeholderTextColor={COLORS.muted}
          style={styles.sheetInput}
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={add}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Vak toevoegen', 'Add course')}
          hitSlop={8}
          disabled={!added.trim()}
          onPress={add}
          style={[styles.sheetDelete, !added.trim() && styles.disabled]}
        >
          <Plus color={COLORS.ink} size={20} />
        </Pressable>
      </View>
      <Button label={t('Bewaren', 'Save')} onPress={() => void save()} busy={saving} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  subject: { gap: SPACING.sm },
  subjectInput: {
    ...TYPE.body,
    color: COLORS.ink,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    minHeight: 46,
  },
  chipRow: { flexGrow: 0 },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
    marginRight: SPACING.sm,
  },
  chipOn: { backgroundColor: COLORS.selected },
  chipManage: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  chipText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },
  chipTextOn: { color: COLORS.onSelectedAccent },
  sheetHint: { ...TYPE.small, color: COLORS.muted },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  sheetInput: {
    ...TYPE.body,
    flex: 1,
    color: COLORS.ink,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
  },
  sheetDelete: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
});
