import { Check, ChevronDown, Plus, Star, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { STUDY_MAX_TASKS, type AppPlanning } from '../../api/contract';
import { deadlinesFor, overdueFor, plannedFor, type Planned } from '../../blokken/planned';
import { useLeftOff } from '../../blokken/leftOff';
import { subjectSections, type SubjectSection } from '../../blokken/subjects';
import { t } from '../../i18n';
import { dayDistance } from '../../planning/blok';
import { nowInLeuven } from '../../planning/now';
import { getPref, setPref } from '../../storage';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Button, CardList } from '../ui';
import { TaskInputs } from './BlokTaken';

const FAVORITES_PREF = 'blok.favoriete-vakken';

const same = (name: string) => name.trim().toLowerCase();

function savedFavorites(): string[] {
  try {
    const parsed: unknown = JSON.parse(getPref(FAVORITES_PREF) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

const SECTION_TITLES: Record<SubjectSection['key'], string> = {
  sem1: t('1ste semester', '1st semester'),
  sem2: t('2de semester', '2nd semester'),
  other: t('Andere vakken', 'Other courses'),
  older: t('Vorige jaren', 'Previous years'),
};

/**
 * Waaraan je werkt: een vrij veld voor wat er niet tussen staat, je vakken, en je
 * taken voor deze sessie. Alles telt meteen; een vak aantikken sluit het blad, Klaar ook.
 *
 * Staat er vandaag iets op je blokkalender, dan staat dat helemaal bovenaan: een tik zet het
 * vak en de taak klaar (`src/blokken/planned.ts`). Daaronder wat je nog moet inhalen en de deadlines
 * van de komende twee weken.
 *
 * Daarna komt het vrije veld, dan je favorieten (de ster, bewaard op dit toestel), en daaronder de
 * rest per semester, met het lopende open (`subjectSections`).
 *
 * Zonder `onTasks` is het enkel het vak: zo wissel je tijdens het bouwen van vak (`BlokBezig`),
 * en daar staan je taken al onder de klok. Met `onPlanned` staat je planning er wel bij: een tik
 * wisselt dan van vak en zet de taak erbij.
 */
export function SubjectPicker({
  value,
  onChange,
  subjects,
  planning,
  tasks = [],
  onTasks,
  onPlanned,
  onManage,
  onDone,
}: {
  value: string;
  onChange: (value: string) => void;
  /** De lijst die je zelf beheert. */
  subjects: string[];
  /** Je lessenrooster, zodat je niets hoeft over te typen; null zonder. */
  planning: AppPlanning | null;
  tasks?: string[];
  onTasks?: (tasks: string[]) => void;
  onPlanned?: (item: Planned) => void;
  onManage?: () => void;
  onDone: () => void;
}) {
  const today = nowInLeuven().date;
  const leftOff = useLeftOff();
  const sections = subjectSections(planning, subjects, today);
  const all = sections.flatMap((section) => section.subjects);
  const [favorites, setFavorites] = useState(savedFavorites);
  // Enkel wat je zelf open- of dichtklapte; de rest volgt het semester.
  const [toggled, setToggled] = useState<Partial<Record<SubjectSection['key'], boolean>>>({});
  // Apart van `value`: wie "Analyse 2" intikt, komt onderweg voorbij een vak dat in de lijst staat.
  const [typed, setTyped] = useState(all.includes(value) ? '' : value);

  const isFavorite = (item: string) => favorites.includes(same(item));
  const toggleFavorite = (item: string) => {
    const next = isFavorite(item) ? favorites.filter((other) => other !== same(item)) : [...favorites, same(item)];
    setFavorites(next);
    setPref(FAVORITES_PREF, JSON.stringify(next));
  };

  const withPlan = Boolean(onTasks ?? onPlanned);
  const planned = withPlan ? plannedFor(planning, today) : [];
  const overdue = withPlan ? overdueFor(planning, today) : [];
  const deadlines = withPlan ? deadlinesFor(planning, today) : [];
  const isPicked = (item: Planned) => (item.task ? tasks.includes(item.task) : value !== '' && same(value) === same(item.subject));
  const chosen = tasks.filter((task) => task.trim()).length;
  const pickPlanned = (item: Planned) => {
    if (onPlanned) return onPlanned(item);
    if (item.task && tasks.includes(item.task)) return onTasks?.(tasks.filter((task) => task !== item.task));
    // Een ander vak: wat je voor het vorige koos, hoort er niet meer bij.
    const kept = item.subject && value && same(value) !== same(item.subject) ? [] : tasks.filter((task) => task.trim());
    if (item.subject) {
      setTyped('');
      onChange(item.subject);
    }
    if (item.task) onTasks?.([...kept, item.task].slice(-STUDY_MAX_TASKS));
    else if (kept.length !== tasks.length) onTasks?.(kept);
  };

  const plannedRow = (item: Planned, detail: string) => (
    <Pressable
      key={item.id}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isPicked(item) }}
      accessibilityLabel={[item.task ?? item.subject, detail].filter(Boolean).join(', ')}
      onPress={() => pickPlanned(item)}
      style={({ pressed }) => [styles.option, styles.planned, pressed && styles.disabled]}
    >
      <View style={styles.plannedText}>
        <Text style={styles.optionText} numberOfLines={2}>
          {item.task ?? item.subject}
        </Text>
        {detail ? <Text style={styles.plannedSubject}>{detail}</Text> : null}
      </View>
      {isPicked(item) ? <Check color={COLORS.strong} size={19} /> : <Plus color={COLORS.muted} size={19} />}
    </Pressable>
  );

  const row = (item: string) => {
    const active = value === item;
    const favorite = isFavorite(item);
    const left = item ? leftOff(item) : null;
    return (
      <View key={`vak-${item}`} style={styles.option}>
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ checked: active }}
          onPress={() => {
            setTyped('');
            onChange(item);
            // Een vak kiezen is meestal alles; de taken vul je eerst in, of later.
            onDone();
          }}
          style={({ pressed }) => [styles.optionMain, pressed && styles.disabled]}
        >
          <View style={styles.optionWords}>
            <Text style={[styles.optionText, !item && styles.optionNone]} numberOfLines={1}>
              {item || t('Geen vak', 'No course')}
            </Text>
            {left ? (
              <Text style={styles.plannedSubject} numberOfLines={1}>
                {t(`Gebleven bij ${left}`, `Left off at ${left}`)}
              </Text>
            ) : null}
          </View>
          {active ? <Check color={COLORS.strong} size={19} /> : null}
        </Pressable>
        {item ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: favorite }}
            accessibilityLabel={
              favorite ? t(`${item} uit je favorieten`, `Remove ${item} from favourites`) : t(`${item} als favoriet`, `Add ${item} to favourites`)
            }
            onPress={() => toggleFavorite(item)}
            style={({ pressed }) => [styles.star, pressed && styles.disabled]}
          >
            <Star size={20} color={favorite ? COLORS.yellowDeep : COLORS.muted} fill={favorite ? COLORS.yellow : 'transparent'} />
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <>
      {planned.length > 0 ? (
        <>
          <Text style={styles.heading}>{t('Op je planning vandaag', 'On your plan today')}</Text>
          <CardList>{planned.map((item) => plannedRow(item, item.task ? item.subject : ''))}</CardList>
        </>
      ) : null}
      {overdue.length > 0 ? (
        <>
          <Text style={styles.heading}>{t('Nog in te halen', 'Still to catch up')}</Text>
          <CardList>
            {overdue.map((item) => plannedRow(item, [item.task ? item.subject : '', dayDistance(item.date, today)].filter(Boolean).join(', ')))}
          </CardList>
        </>
      ) : null}
      {deadlines.length > 0 ? (
        <>
          <Text style={styles.heading}>{t('Deadlines die eraan komen', 'Upcoming deadlines')}</Text>
          <CardList>{deadlines.map((item) => plannedRow(item, `${item.subject}, ${dayDistance(item.date, today)}`))}</CardList>
        </>
      ) : null}
      {/* Je kan er meer dan een kiezen, dus het blad blijft open; Klaar stond onder al je vakken, buiten beeld. */}
      {onTasks && [...planned, ...overdue, ...deadlines].some(isPicked) ? (
        <Button
          label={
            chosen === 0
              ? t('Klaar', 'Done')
              : chosen === 1
                ? t('Klaar, 1 taak gekozen', 'Done, 1 task chosen')
                : t(`Klaar, ${chosen} taken gekozen`, `Done, ${chosen} tasks chosen`)
          }
          onPress={onDone}
        />
      ) : null}
      {planned.length + overdue.length + deadlines.length > 0 ? <Text style={styles.heading}>{t('Of kies zelf', 'Or choose yourself')}</Text> : null}
      <TextInput
        value={typed}
        onChangeText={(text) => {
          setTyped(text);
          onChange(text);
        }}
        placeholder={t('Iets anders', 'Something else')}
        placeholderTextColor={COLORS.muted}
        accessibilityLabel={t('Iets anders', 'Something else')}
        style={styles.subjectInput}
        maxLength={60}
        returnKeyType="done"
        onSubmitEditing={() => {
          if (typed.trim()) onDone();
        }}
      />
      <CardList>{[...all.filter(isFavorite), ''].map(row)}</CardList>
      {sections.map((section) => {
        const rest = section.subjects.filter((item) => !isFavorite(item));
        if (rest.length === 0) return null;
        const open = toggled[section.key] ?? section.open;
        return (
          <CardList key={section.key}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              onPress={() => setToggled({ ...toggled, [section.key]: !open })}
              style={({ pressed }) => [styles.sectionHead, pressed && styles.disabled]}
            >
              <Text style={styles.sectionTitle}>{SECTION_TITLES[section.key]}</Text>
              <Text style={styles.sectionCount}>{rest.length}</Text>
              <View style={open ? styles.flipped : null}>
                <ChevronDown color={COLORS.muted} size={18} />
              </View>
            </Pressable>
            {open ? rest.map(row) : null}
          </CardList>
        );
      })}
      {tasks && onTasks ? (
        <>
          <Text style={styles.heading}>{t('Wat wil je afwerken?', 'What do you want to finish?')}</Text>
          <TaskInputs tasks={tasks} onChange={onTasks} />
        </>
      ) : null}
      <Button label={t('Klaar', 'Done')} onPress={onDone} />
      {onManage ? <Button label={t('Vakken beheren', 'Manage courses')} variant="ghost" onPress={onManage} /> : null}
    </>
  );
}

/**
 * De vakken in die lijst beheren: hernoemen, weggooien, toevoegen.
 * Het blad werkt op een kopie en bewaart de hele lijst in één keer; sluiten
 * zonder bewaren laat alles zoals het was. Een oude sessie houdt haar vak.
 */
export function SubjectsEditor({
  subjects,
  onSave,
}: {
  subjects: string[];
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
    <>
      <Text style={styles.sheetHint}>
        {t('De vakken in je lijst. Tik op een naam om ze aan te passen.', 'The courses in your list. Tap a name to edit them.')}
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
    </>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', minHeight: 50 },
  optionMain: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 50 },
  optionWords: { flex: 1, minWidth: 0 },
  planned: { gap: SPACING.md, paddingVertical: SPACING.sm },
  plannedText: { flex: 1, gap: 2 },
  plannedSubject: { ...TYPE.small, color: COLORS.muted },
  star: { width: 44, height: 50, marginRight: -SPACING.md, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 50 },
  sectionTitle: { flex: 1, fontFamily: FONTS.bold, fontSize: 15, color: COLORS.strong },
  sectionCount: { ...TYPE.small, color: COLORS.muted },
  flipped: { transform: [{ rotate: '180deg' }] },
  optionText: { flexGrow: 1, flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  optionNone: { color: COLORS.body },
  heading: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, marginTop: SPACING.xs },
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
  sheetHint: { ...TYPE.small, color: COLORS.muted },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  sheetInput: {
    ...TYPE.body,
    flex: 1,
    minWidth: 0,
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
