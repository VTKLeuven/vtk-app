import { Check, ChevronDown, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { STUDY_MAX_TASKS, type AppPlanning } from '../../api/contract';
import { SUBJECT_LENGTH, TASK_LENGTH, tasksAfterSwitch, workFor } from '../../blokken/planned';
import { useLeftOff } from '../../blokken/leftOff';
import { examLineOf, subjectChoices, type SubjectChoice } from '../../blokken/subjects';
import { t } from '../../i18n';
import { buildBlok } from '../../planning/blok';
import { useExamParts } from '../../planning/examParts';
import { nowInLeuven } from '../../planning/now';
import { getPref, setPref } from '../../storage';
import { COLORS, COURSE_COLORS, FONTS, PLANNING, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Button, CardList } from '../ui';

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

const dotColour = (colour: number | null) => (colour === null ? COLORS.line2 : COURSE_COLORS[colour % COURSE_COLORS.length]);

/**
 * Waaraan je werkt, één vraag tegelijk (24 december 2026: de gebruiker vond het vorige blad, met je
 * planning, een vrij veld, je favorieten, elk semester en je taken onder elkaar, heel onoverzichtelijk).
 *
 * Eerst het vak: één lijst met de vakken van dit semester en een zoekveld, en de rest achter "Andere
 * vakken" (`subjectChoices`). Daarna enkel wat er voor dat vak op je planning staat, om aan te vinken
 * (`workFor`). Zonder `onTasks` is er enkel de eerste vraag en sluit een tik meteen: zo wissel je
 * tijdens het bouwen van vak (`BlokBezig`) of zet je achteraf het juiste vak.
 */
export function SubjectPicker({
  value,
  onChange,
  subjects,
  planning,
  tasks,
  onTasks,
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
  onManage?: () => void;
  onDone: () => void;
}) {
  const today = nowInLeuven().date;
  const [favorites, setFavorites] = useState(savedFavorites);
  const isFavorite = (item: string) => favorites.includes(same(item));
  const toggleFavorite = (item: string) => {
    const next = isFavorite(item) ? favorites.filter((other) => other !== same(item)) : [...favorites, same(item)];
    setFavorites(next);
    setPref(FAVORITES_PREF, JSON.stringify(next));
  };
  const [choosing, setChoosing] = useState(!onTasks || !value.trim());

  if (!choosing && onTasks) {
    return (
      <SessionTasks
        subject={value}
        planning={planning}
        today={today}
        tasks={tasks ?? []}
        onTasks={onTasks}
        favorite={isFavorite(value)}
        onFavorite={() => toggleFavorite(value)}
        onChoose={() => setChoosing(true)}
        onDone={onDone}
      />
    );
  }
  return (
    <CourseList
      value={value}
      subjects={subjects}
      planning={planning}
      today={today}
      isFavorite={isFavorite}
      onManage={onManage}
      onPick={(next) => {
        const subject = next.trim().slice(0, SUBJECT_LENGTH);
        // De taken van het vorige vak vallen weg; wat bij allebei hoort, blijft.
        if (onTasks && tasks) onTasks(tasksAfterSwitch(planning, today, tasks, subject, { subject: value, tasks }));
        onChange(subject);
        if (onTasks) setChoosing(false);
        else onDone();
      }}
    />
  );
}

function CourseList({
  value,
  subjects,
  planning,
  today,
  isFavorite,
  onManage,
  onPick,
}: {
  value: string;
  subjects: string[];
  planning: AppPlanning | null;
  today: string;
  isFavorite: (label: string) => boolean;
  onManage?: () => void;
  onPick: (subject: string) => void;
}) {
  const groups = useExamParts();
  const [query, setQuery] = useState('');
  const [showLater, setShowLater] = useState(false);
  const { now, later } = subjectChoices(planning, subjects, today, groups, isFavorite);
  const needle = same(query);
  const every = [...now, ...later];
  const found = needle ? every.filter((choice) => same(choice.label).includes(needle)) : now;
  const exact = every.some((choice) => same(choice.label) === needle);
  // Een vak dat je ooit zelf intikte, staat in geen enkele lijst; het blijft wel wat je koos.
  const typed = value.trim() && !every.some((choice) => same(choice.label) === same(value)) ? value.trim() : null;

  const row = (choice: SubjectChoice) => {
    const active = same(choice.label) === same(value);
    const detail = [
      choice.today > 0 ? (choice.today === 1 ? t('1 taak vandaag', '1 task today') : t(`${choice.today} taken vandaag`, `${choice.today} tasks today`)) : null,
      choice.today > 0 && choice.exam ? choice.exam.charAt(0).toLowerCase() + choice.exam.slice(1) : choice.exam,
    ].filter(Boolean);
    return (
      <Pressable
        key={`vak-${choice.label}`}
        accessibilityRole="radio"
        accessibilityState={{ checked: active }}
        accessibilityLabel={[choice.label, isFavorite(choice.label) ? t('favoriet', 'favourite') : null, ...detail].filter(Boolean).join(', ')}
        onPress={() => onPick(choice.label)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={[styles.dot, { backgroundColor: dotColour(choice.colour) }]} />
        <View style={styles.words}>
          <Text style={styles.name} numberOfLines={2}>
            {choice.label}
          </Text>
          {detail.length > 0 ? (
            <Text style={styles.detail} numberOfLines={1}>
              {detail.join(', ')}
            </Text>
          ) : null}
        </View>
        {isFavorite(choice.label) ? <Star size={15} color={COLORS.yellowDeep} fill={COLORS.yellow} /> : null}
        {active ? <Check color={COLORS.strong} size={19} /> : null}
      </Pressable>
    );
  };

  return (
    <>
      <View style={styles.search}>
        <Search size={17} color={COLORS.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('Zoek of typ een vak', 'Search or type a course')}
          placeholderTextColor={COLORS.muted}
          accessibilityLabel={t('Zoek of typ een vak', 'Search or type a course')}
          style={styles.searchInput}
          maxLength={SUBJECT_LENGTH}
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={() => {
            if (needle) onPick(found.length === 1 ? found[0].label : query);
          }}
        />
      </View>
      <CardList>
        {needle ? null : typed ? row({ label: typed, colour: null, exam: null, today: 0 }) : null}
        {found.map(row)}
        {needle && !exact ? (
          <Pressable key="eigen" accessibilityRole="button" onPress={() => onPick(query)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <Plus size={18} color={COLORS.strong} />
            <View style={styles.words}>
              <Text style={styles.name} numberOfLines={2}>
                {t(`"${query.trim()}" gebruiken`, `Use "${query.trim()}"`)}
              </Text>
            </View>
          </Pressable>
        ) : null}
        {needle ? null : (
          <Pressable
            key="geen"
            accessibilityRole="radio"
            accessibilityState={{ checked: value.trim() === '' }}
            onPress={() => onPick('')}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.dot, styles.dotNone]} />
            <View style={styles.words}>
              <Text style={[styles.name, styles.quiet]}>{t('Geen vak', 'No course')}</Text>
            </View>
          </Pressable>
        )}
        {!needle && later.length > 0 ? (
          <Pressable
            key="later"
            accessibilityRole="button"
            accessibilityState={{ expanded: showLater }}
            onPress={() => setShowLater(!showLater)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.words}>
              <Text style={[styles.name, styles.quiet]}>{t('Andere vakken', 'Other courses')}</Text>
            </View>
            <Text style={styles.detail}>{later.length}</Text>
            <ChevronDown color={COLORS.muted} size={18} style={showLater ? styles.flipped : undefined} />
          </Pressable>
        ) : null}
        {!needle && showLater ? later.map(row) : null}
      </CardList>
      {onManage ? <Button label={t('Vakken beheren', 'Manage courses')} variant="ghost" onPress={onManage} /> : null}
    </>
  );
}

/** Het vak ligt vast: wat er voor dat vak op je planning staat, en plaats voor iets dat er niet op staat. */
function SessionTasks({
  subject,
  planning,
  today,
  tasks,
  onTasks,
  favorite,
  onFavorite,
  onChoose,
  onDone,
}: {
  subject: string;
  planning: AppPlanning | null;
  today: string;
  tasks: string[];
  onTasks: (tasks: string[]) => void;
  favorite: boolean;
  onFavorite: () => void;
  onChoose: () => void;
  onDone: () => void;
}) {
  const groups = useExamParts();
  const left = useLeftOff()(subject);
  const view = planning ? buildBlok({ ...planning, today }, groups) : null;
  const work = workFor(planning, today, subject);
  // Wat je aan het typen bent, telt meteen mee: wie het blad wegveegt, is het niet kwijt.
  const [draft, setDraft] = useState('');
  const chosen = tasks.filter((task) => task.trim());
  const isOn = (task: string) => chosen.some((other) => same(other) === same(task));
  const own = chosen.filter((task) => task !== draft && !work.some((item) => same(item.task) === same(task)));
  const full = chosen.length >= STUDY_MAX_TASKS;
  const remove = (task: string) => onTasks(chosen.filter((other) => same(other) !== same(task)));
  const type = (text: string) => {
    const others = draft.trim() ? chosen.filter((task) => task !== draft) : chosen;
    setDraft(text);
    onTasks(text.trim() ? [...others, text] : others);
  };

  const row = (key: string, task: string, when: string, late: boolean) => {
    const on = isOn(task);
    return (
      <Pressable
        key={key}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on, disabled: full && !on }}
        accessibilityLabel={[task, when].filter(Boolean).join(', ')}
        disabled={full && !on}
        onPress={() => (on ? remove(task) : onTasks([...chosen, task]))}
        style={({ pressed }) => [styles.row, pressed && styles.pressed, full && !on && styles.disabled]}
      >
        <View style={[styles.check, on && styles.checkOn]}>{on ? <Check size={14} color={COLORS.onSelectedAccent} strokeWidth={3} /> : null}</View>
        <View style={styles.words}>
          <Text style={styles.name} numberOfLines={2}>
            {task}
          </Text>
        </View>
        {when ? <Text style={[styles.detail, late && styles.late]}>{when}</Text> : null}
      </Pressable>
    );
  };

  const line = left ? t(`Gebleven bij ${left}`, `Left off at ${left}`) : view && subject ? examLineOf(view, subject) : null;
  return (
    <>
      <CardList>
        <View key="vak" style={styles.row}>
          {subject ? <View style={[styles.dot, { backgroundColor: dotColour(view?.courseNamed(subject)?.colour ?? null) }]} /> : null}
          <View style={styles.words}>
            <Text style={[styles.name, styles.nameChosen]} numberOfLines={2}>
              {subject || t('Geen vak', 'No course')}
            </Text>
            {line ? (
              <Text style={styles.detail} numberOfLines={2}>
                {line}
              </Text>
            ) : null}
          </View>
          {subject ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: favorite }}
              accessibilityLabel={favorite ? t(`${subject} uit je favorieten`, `Remove ${subject} from favourites`) : t(`${subject} als favoriet, bovenaan de lijst`, `Add ${subject} to favourites, at the top of the list`)}
              hitSlop={4}
              onPress={onFavorite}
              style={({ pressed }) => [styles.star, pressed && styles.pressed]}
            >
              <Star size={20} color={favorite ? COLORS.yellowDeep : COLORS.muted} fill={favorite ? COLORS.yellow : 'transparent'} />
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={t('Ander vak kiezen', 'Choose another course')} hitSlop={6} onPress={onChoose} style={({ pressed }) => [styles.change, pressed && styles.pressed]}>
            <Text style={styles.changeText}>{t('Wijzig', 'Change')}</Text>
          </Pressable>
        </View>
      </CardList>

      <View style={styles.heading}>
        <Text style={styles.headingText}>{t('Wat wil je afwerken?', 'What do you want to finish?')}</Text>
        <Text style={styles.detail}>
          {full ? t(`Meer dan ${STUDY_MAX_TASKS} per keer kan niet`, `No more than ${STUDY_MAX_TASKS} at a time`) : t('Mag leeg blijven', 'Optional')}
        </Text>
      </View>
      <CardList>
        {work.map((item) => row(item.id, item.task, item.when, item.late))}
        {own.map((task) => row(`eigen-${task}`, task, '', false))}
        {full && !draft ? null : (
          <View key="typen" style={styles.row}>
            <View style={styles.inputIcon}>
              <Pencil size={16} color={COLORS.muted} />
            </View>
            <TextInput
              value={draft}
              onChangeText={type}
              // Klaar met typen: dan staat het als aangevinkte taak in de lijst. Niet bij het verliezen van
              // de focus: de lijst groeit dan net onder de vinger van wie ergens anders tikt.
              onSubmitEditing={() => setDraft('')}
              placeholder={work.length + own.length > 0 ? t('Iets anders', 'Something else') : t('Bv. H4, oefeningen 1 tot 10', 'E.g. Ch. 4, exercises 1 to 10')}
              placeholderTextColor={COLORS.muted}
              accessibilityLabel={t('Eigen taak', 'Your own task')}
              style={styles.input}
              maxLength={TASK_LENGTH}
              returnKeyType="done"
            />
          </View>
        )}
      </CardList>
      <Button label={t('Klaar', 'Done')} onPress={onDone} />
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
  // De tekst staat in een eigen vak in het midden: op iOS plakte een losse regel anders bovenaan zijn rij.
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 54, paddingVertical: 9 },
  words: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 1 },
  name: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 21, color: COLORS.ink },
  nameChosen: { fontFamily: FONTS.semibold },
  quiet: { color: COLORS.body },
  detail: { ...TYPE.small, color: COLORS.muted },
  late: { color: PLANNING.catchupText },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotNone: { borderWidth: 1.5, borderColor: COLORS.line2 },
  star: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  change: { minHeight: 34, justifyContent: 'center', paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  changeText: { fontFamily: FONTS.semibold, fontSize: 13.5, lineHeight: 18, color: COLORS.strong },
  check: { width: 24, height: 24, borderRadius: 8, borderWidth: 1.5, borderColor: COLORS.controlBorder, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: SPACING.md, marginTop: SPACING.sm },
  headingText: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 21, color: COLORS.strong },
  inputIcon: { width: 24, alignItems: 'center' },
  input: { flex: 1, minWidth: 0, fontFamily: FONTS.regular, fontSize: 16, color: COLORS.ink, paddingVertical: 6 },
  search: {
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
  searchInput: { flex: 1, minWidth: 0, fontFamily: FONTS.regular, fontSize: 16, color: COLORS.ink, paddingVertical: 10 },
  flipped: { transform: [{ rotate: '180deg' }] },
  pressed: { opacity: 0.6 },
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
