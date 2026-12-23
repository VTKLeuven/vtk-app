import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { AppPlanningItem } from '../../api/contract';
import { t } from '../../i18n';
import { EVENING_AT, updateLessonReminders, useLessonReminders } from '../../lessonReminders';
import { alertNotificationsDenied, allowLocalNotifications } from '../../localNotifications';
import type { BlokView as Blok } from '../../planning/blok';
import { addDays } from '../../planning/grid';
import { nowInLeuven } from '../../planning/now';
import type { PlanningHandle } from '../../planning/usePlanning';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Segments } from '../studies/blokArt';
import { Toggle } from '../Toggle';
import { Button } from '../ui';
import { DayField, typedTime } from './BlokForms';

export type DeadlineKind = AppPlanningItem['kind'];

export const DEADLINE_KINDS: { value: DeadlineKind; label: string }[] = [
  { value: 'deadline', label: 'Deadline' },
  { value: 'mandatory', label: t('Verplichte sessie', 'Mandatory session') },
];

/**
 * Een deadline of een verplichte sessie bij een vak uit je lessenrooster (december 2026).
 * Tot dan kon je ze in de app enkel zien en afvinken, en stuurde ze je voor een nieuwe naar
 * Burgieclan. Het is dezelfde lijst: wat je hier zet, staat daar ook.
 *
 * Enkel vakken uit je lessenrooster, want Burgieclan weigert een ander. De site kent
 * toevoegen en verwijderen maar geen wijzigen, dus wijzigen is een nieuwe toevoegen en pas
 * als dat lukte de oude weghalen: gaat er iets mis, dan staat ze er hoogstens twee keer.
 *
 * Enkel de inhoud: het blad eromheen is van wie ze toont, zodat er nooit twee over elkaar liggen.
 */
export function DeadlineForm({
  view,
  handle,
  item = null,
  kind,
  date: initialDate,
  slot,
  text,
  onDone,
}: {
  view: Blok;
  handle: PlanningHandle;
  /** De deadline die je wijzigt. */
  item?: AppPlanningItem | null;
  /** Al gekozen in het blad eromheen; zonder kies je hier. */
  kind?: DeadlineKind;
  date?: string;
  /** De uren van een blok in de week, "HH:MM". */
  slot?: { start: string; end: string };
  /** De titel en de notitie van het blad eromheen, zodat ze blijven staan als je van soort wisselt. */
  text?: { title: string; onTitle: (next: string) => void; note: string; onNote: (next: string) => void };
  onDone: () => void;
}) {
  const listed = handle.data?.subjects ?? [];
  // Een vak dat ondertussen uit je rooster verdween, kan Burgieclan niet meer aannemen.
  const known = item !== null && listed.some((subject) => subject.key === item.subject);
  const [subject, setSubject] = useState<string | null>(known ? item.subject : !item && listed.length === 1 ? listed[0].key : null);
  const [ownKind, setOwnKind] = useState<DeadlineKind>(item?.kind ?? 'deadline');
  const [ownTitle, setOwnTitle] = useState(item?.title ?? '');
  const [day, setDay] = useState<string | null>(item?.date ?? initialDate ?? null);
  // `null`: nog niets getypt. Een verplichte sessie krijgt dan de uren van het blok dat je neerzette.
  const [typedStart, setTime] = useState<string | null>(item?.time ?? null);
  const [typedEnd, setEnd] = useState<string | null>(item?.end ?? null);
  const [ownNote, setOwnNote] = useState(item?.note ?? '');
  const { title, note, onTitle, onNote } = text ?? { title: ownTitle, note: ownNote, onTitle: setOwnTitle, onNote: setOwnNote };
  const [remind, setRemind] = useState(false);
  const [saving, setSaving] = useState(false);
  const reminders = useLessonReminders();

  const chosenKind = kind ?? ownKind;
  const mandatory = chosenKind === 'mandatory';
  const time = typedStart ?? (mandatory && slot ? slot.start : '');
  const end = typedEnd ?? (mandatory && slot ? slot.end : '');
  const from = typedTime(time);
  const until = mandatory ? typedTime(end) : { value: null, invalid: false };
  // Een einde zonder begin, of ervoor: dat weigert Burgieclan.
  const badEnd = until.value !== null && (from.value === null || until.value <= from.value);
  const ready = subject !== null && title.trim() !== '' && day !== null && !from.invalid && !until.invalid && !badEnd;

  // De avond ervoor moet nog komen, anders belooft de schakelaar iets dat niet gebeurt.
  const clock = nowInLeuven();
  const eve = day ? addDays(day, -1) : null;
  const inTime = eve === null || eve > clock.date || (eve === clock.date && clock.minutes < EVENING_AT);

  const save = async () => {
    if (!ready || !subject || !day || saving) return;
    setSaving(true);
    const ok = await handle.run({
      op: 'addItem',
      item: { subject, kind: chosenKind, title: title.trim(), date: day, time: from.value, end: until.value, note: note.trim() },
    });
    if (ok && item && !(await handle.run({ op: 'deleteItem', id: item.id }))) {
      Alert.alert(
        t('De oude staat er nog', 'The old one is still there'),
        t(`Je wijziging is bewaard, maar de vorige versie van "${item.title}" kon niet weg. Verwijder die zelf.`, `Your change is saved, but the previous version of "${item.title}" could not be removed. Remove it yourself.`),
      );
    }
    setSaving(false);
    if (!ok) return;
    if (remind && inTime) {
      if (await allowLocalNotifications()) updateLessonReminders({ deadline: true });
      else alertNotificationsDenied();
    }
    onDone();
  };

  return (
    <>
      {kind === undefined ? <Segments value={ownKind} options={DEADLINE_KINDS} onChange={setOwnKind} /> : null}
      <Text style={styles.label}>{t('Vak', 'Course')}</Text>
      {listed.length > 0 ? (
        <View style={styles.subjects} accessibilityRole="radiogroup">
          {listed.map((option) => {
            const active = option.key === subject;
            return (
              <Pressable
                key={option.key}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setSubject(option.key)}
                style={({ pressed }) => [styles.subject, active && styles.subjectOn, pressed && styles.pressed]}
              >
                <Text style={[styles.subjectText, active && styles.subjectTextOn]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text style={styles.muted}>{t('Er staan nog geen vakken in je lessenrooster.', 'There are no courses in your timetable yet.')}</Text>
      )}
      {item && !known && listed.length > 0 ? (
        <Text style={styles.muted}>
          {t(`${item.subjectLabel} staat niet meer in je lessenrooster. Om dit te wijzigen, kies je een ander vak.`, `${item.subjectLabel} is no longer in your timetable. To edit this, choose another course.`)}
        </Text>
      ) : null}
      <Text style={styles.label}>{t('Wat', 'What')}</Text>
      <TextInput
        value={title}
        onChangeText={onTitle}
        placeholder={mandatory ? t('bv. Labo 2', 'e.g. Lab 2') : t('bv. Verslag indienen', 'e.g. Hand in report')}
        placeholderTextColor={COLORS.muted}
        maxLength={200}
        style={styles.input}
        accessibilityLabel={t('Wat', 'What')}
      />
      <Text style={styles.label}>{t('Dag', 'Day')}</Text>
      <DayField view={view} value={day} label={t('Dag', 'Day')} onChange={setDay} />
      <Text style={styles.label}>{mandatory ? t('Van en tot (optioneel)', 'From and until (optional)') : t('Uur (optioneel)', 'Time (optional)')}</Text>
      <View style={styles.times}>
        <TextInput
          value={time}
          onChangeText={setTime}
          placeholder={mandatory ? '14:00' : '23:59'}
          placeholderTextColor={COLORS.muted}
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          style={[styles.input, styles.time, from.invalid && styles.invalid]}
          accessibilityLabel={mandatory ? t('Van', 'From') : t('Uur', 'Time')}
        />
        {mandatory ? (
          <TextInput
            value={end}
            onChangeText={setEnd}
            placeholder="16:00"
            placeholderTextColor={COLORS.muted}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            style={[styles.input, styles.time, (until.invalid || badEnd) && styles.invalid]}
            accessibilityLabel={t('Tot', 'Until')}
          />
        ) : null}
      </View>
      {from.invalid || until.invalid ? (
        <Text style={styles.error}>{t('Schrijf het uur als 14:00.', 'Write the time as 14:00.')}</Text>
      ) : badEnd ? (
        <Text style={styles.error}>{t('Het einde moet na het begin liggen.', 'The end must be after the start.')}</Text>
      ) : !mandatory && from.value === null ? (
        <Text style={styles.muted}>{t('Zonder uur telt het einde van de dag.', 'Without a time, the end of the day counts.')}</Text>
      ) : null}
      <Text style={styles.label}>{t('Notitie (optioneel)', 'Note (optional)')}</Text>
      <TextInput
        value={note}
        onChangeText={onNote}
        placeholder={t('bv. in groep, via Toledo', 'e.g. in group, on Toledo')}
        placeholderTextColor={COLORS.muted}
        multiline
        maxLength={2000}
        style={[styles.input, styles.note]}
        accessibilityLabel={t('Notitie', 'Note')}
      />
      {/* De melding staat standaard uit; hier is het moment dat je ze wil. */}
      {reminders.deadline || !inTime || Platform.OS === 'web' ? null : (
        <View style={styles.remind}>
          <Text style={styles.remindText}>{t('Herinner me de avond voor elke deadline', 'Remind me the evening before every deadline')}</Text>
          <Toggle value={remind} onValueChange={setRemind} accessibilityLabel={t('Herinner me de avond voor elke deadline', 'Remind me the evening before every deadline')} />
        </View>
      )}
      <Button label={item ? t('Bewaren', 'Save') : t('Toevoegen', 'Add')} busy={saving} disabled={!ready} onPress={() => void save()} />
    </>
  );
}

const styles = StyleSheet.create({
  // `minWidth`: in een browser is een invoerveld anders minstens 150 px breed en liep het uit beeld.
  time: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.65 },
  label: { fontFamily: FONTS.semibold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', color: COLORS.muted },
  muted: { ...TYPE.small, color: COLORS.muted },
  error: { ...TYPE.small, color: COLORS.dangerInk },
  subjects: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  subject: {
    minHeight: 40,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
  },
  subjectOn: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  subjectText: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19, color: COLORS.ink },
  subjectTextOn: { color: COLORS.onSelected },
  input: {
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
    ...TYPE.body,
    color: COLORS.ink,
  },
  invalid: { borderColor: COLORS.dangerLine },
  times: { flexDirection: 'row', gap: SPACING.sm },
  note: { minHeight: 70, paddingTop: 11, textAlignVertical: 'top' },
  remind: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md },
  remindText: { ...TYPE.body, color: COLORS.body, flex: 1 },
});
