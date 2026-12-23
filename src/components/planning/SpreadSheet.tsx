import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../i18n';
import type { BlokView as Blok } from '../../planning/blok';
import { addDays, shortDay, weekdayOf } from '../../planning/grid';
import { nextNumber, openDays, spread, type SpreadPart } from '../../planning/spread';
import type { PlanningHandle } from '../../planning/usePlanning';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Choices } from '../studies/blokArt';
import { Button, CardList } from '../ui';
import { capital, CoursePicker, DayField, Stepper, WEEKDAYS, type Picked } from './BlokForms';
import { Sheet } from './PlanningSheets';

type Unit = 'chapter' | 'lecture' | 'exercise';
const UNITS: { value: Unit; label: string; one: string; many: string }[] = [
  { value: 'chapter', label: t('Hoofdstukken', 'Chapters'), one: t('Hoofdstuk', 'Chapter'), many: t('Hoofdstuk', 'Chapters') },
  { value: 'lecture', label: t('Lessen', 'Lectures'), one: t('Les', 'Lecture'), many: t('Les', 'Lectures') },
  { value: 'exercise', label: t('Oefenzittingen', 'Exercise sessions'), one: t('Oefenzitting', 'Exercise session'), many: t('Oefenzitting', 'Exercise sessions') },
];

/** `first` is het nummer waar je begint: H1 tot H4 deed je misschien al. */
function titleOf(part: SpreadPart, unit: Unit, first: number): string {
  if ('repeat' in part) return t('Herhalen', 'Revise');
  const names = UNITS.find((entry) => entry.value === unit) ?? UNITS[0];
  const from = part.from + first - 1;
  const to = part.to + first - 1;
  return from === to ? `${names.one} ${from}` : `${names.many} ${from} - ${to}`;
}

/**
 * Leerstof verdelen: een vak, hoeveel hoofdstukken, van wanneer tot wanneer, en je
 * ziet per dag wat dat geeft voor er iets in je kalender komt (`src/planning/spread.ts`).
 * Vrije dagen en dagen met een examen slaan we over. Alles wat erin komt, is een
 * gewone taak: verplaatsen, wijzigen of weggooien kan daarna per dag.
 */
export function SpreadSheet({
  view,
  handle,
  initial = null,
  onStart,
  onDone,
}: {
  view: Blok;
  handle: PlanningHandle;
  /** Het vak waarvoor je het opende; anders stellen we er een voor. */
  initial?: Picked | null;
  /** Wat er nu bij komt, voor "Ongedaan maken"; ook als het halverwege stopt. */
  onStart: (subject: string, parts: { date: string; title: string }[]) => void;
  onDone: (first: string | null) => void;
}) {
  const upcoming = view.courses.filter((course) => course.exam && course.exam.date > view.today);
  // Het eerste examen waar nog niets voor gepland staat, anders gewoon het eerste.
  const suggested = upcoming.find((course) => course.tasks === 0) ?? upcoming[0] ?? null;
  const [course, setCourse] = useState<Picked | null>(initial ?? (suggested ? { key: suggested.key, label: suggested.label } : null));
  const [unit, setUnit] = useState<Unit>('chapter');
  const [count, setCount] = useState(8);
  // Na wat er al gepland staat, tot je zelf een nummer kiest.
  const [chosenFirst, setFirst] = useState<number | null>(null);
  /** Weekdagen waarop je nooit studeert, maandag is 0. */
  const [off, setOff] = useState<number[]>([]);
  const [repeat, setRepeat] = useState(1);
  const [chosenFrom, setFrom] = useState(view.today);
  const from = chosenFrom < view.today ? view.today : chosenFrom;
  // Enkel wat je zelf koos; anders volgt het einde het examen.
  const [chosenUntil, setUntil] = useState<string | null>(null);
  const [placed, setPlaced] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const exam = course ? (view.course(course.key)?.exam ?? null) : null;
  const beforeExam = exam && exam.date > view.today ? addDays(exam.date, -1) : null;
  const proposed = chosenUntil ?? beforeExam ?? addDays(from, 6);
  const until = proposed < from ? from : proposed;

  const skip = new Set<string>();
  for (let day = from; day <= until; day = addDays(day, 1)) {
    const content = view.day(day);
    if (content.free || content.exams.length > 0 || off.includes(weekdayOf(day))) skip.add(day);
  }
  const parts = spread(count, openDays(from, until, skip), repeat);

  // Terwijl het bewaart komen er taken bij; dan mag het voorstel niet meeschuiven.
  const [frozenFirst, setFrozenFirst] = useState<number | null>(null);
  const first = chosenFirst ?? frozenFirst ?? (course ? nextNumber(view.titles(course.key), unit) : 1);

  // Blad dicht terwijl het nog bewaart: dan stopt het daar. Wat er al in staat, blijft staan.
  const closed = useRef(false);
  useEffect(() => {
    closed.current = false;
    return () => {
      closed.current = true;
    };
  }, []);

  const save = async () => {
    if (!course || parts.length === 0) return;
    setProblem(null);
    setFrozenFirst(first);
    if (!placed) onStart(course.key, parts.map((part) => ({ date: part.date, title: titleOf(part, unit, first) })));
    // Wat er na een mislukte poging al in staat, komt er niet nog eens bij.
    for (let index = placed ?? 0; index < parts.length; index++) {
      setPlaced(index);
      if (closed.current) return;
      const ok = await handle.run({ op: 'addTask', task: { date: parts[index].date, subject: course.key, title: titleOf(parts[index], unit, first) } });
      if (!ok) {
        // Er staat nog niets in: het voorstel mag weer mee met het vak dat je kiest.
        if (index === 0) setFrozenFirst(null);
        setProblem(
          index === 0
            ? t('Er staat nog niets in je kalender.', 'Nothing was added to your calendar yet.')
            : t(`${index} van de ${parts.length} dagen staan er al in. Probeer opnieuw voor de rest.`, `${index} of the ${parts.length} days are in already. Try again for the rest.`),
        );
        return;
      }
    }
    if (!closed.current) onDone(parts[0].date);
  };

  const saving = placed !== null && problem === null;
  // Eens er iets in staat, ligt de verdeling vast tot de rest er ook in zit.
  const locked = placed !== null && placed > 0;

  return (
    <Sheet visible title={t('Leerstof verdelen', 'Spread your material')} onClose={() => onDone(null)}>
      <View style={[styles.form, locked && styles.locked]} pointerEvents={saving || locked ? 'none' : 'auto'}>
        <Text style={styles.label}>{t('Vak', 'Course')}</Text>
        <CoursePicker view={view} value={course} onChange={setCourse} placeholder={t('Zoek een vak of typ een naam', 'Search a course or type a name')} />

        <Text style={styles.label}>{t('Wat', 'What')}</Text>
        <Choices value={unit} options={UNITS} onChange={setUnit} />
        <Stepper label={t('Hoeveel zijn het er?', 'How many are there?')} value={count} min={1} max={60} onChange={setCount} />
        <Stepper label={t('Vanaf nummer', 'Starting at number')} value={first} min={1} max={60} onChange={setFirst} />
        <Stepper label={t('Dagen om te herhalen op het einde', 'Days to revise at the end')} value={repeat} min={0} max={7} onChange={setRepeat} />

        <Text style={styles.label}>{t('Van', 'From')}</Text>
        <DayField view={view} value={from} min={view.today} label={t('Van', 'From')} onChange={setFrom} />
        <Text style={styles.label}>{t('Tot en met', 'Up to and including')}</Text>
        <DayField key={until} view={view} value={until} min={from} label={t('Tot en met', 'Up to and including')} onChange={setUntil} />
        {beforeExam && chosenUntil === null ? (
          <Text style={styles.hint}>{t(`De dag voor je examen op ${shortDay(exam!.date)}.`, `The day before your exam on ${shortDay(exam!.date)}.`)}</Text>
        ) : null}
        {chosenUntil && exam && until >= exam.date ? (
          <Text style={styles.hint}>{t(`Let op: je examen is op ${shortDay(exam.date)}.`, `Note: your exam is on ${shortDay(exam.date)}.`)}</Text>
        ) : null}
        <Text style={styles.label}>{t('Nooit op', 'Never on')}</Text>
        <View style={styles.week}>
          {WEEKDAYS.map((name, index) => {
            const chosen = off.includes(index);
            return (
              <Pressable
                key={name}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: chosen }}
                accessibilityLabel={name}
                onPress={() => setOff(chosen ? off.filter((day) => day !== index) : [...off, index])}
                style={[styles.weekday, chosen && styles.weekdayOn]}
              >
                <Text style={[styles.weekdayText, chosen && styles.weekdayTextOn]}>{name}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Text style={styles.label}>{t('Dat geeft', 'That gives')}</Text>
      {parts.length === 0 ? (
        <Text style={styles.hint}>
          {t('Tussen die dagen is er geen enkele vrij: het zijn vrije dagen of examens.', 'There is no open day in between: they are days off or exams.')}
        </Text>
      ) : (
        <CardList style={styles.preview}>
          {parts.map((part) => {
            const others = view.day(part.date).tasks.length;
            return (
              <View key={part.date} style={styles.part}>
                <Text style={styles.partDay}>{capital(shortDay(part.date))}</Text>
                <Text style={styles.partTitle}>{titleOf(part, unit, first)}</Text>
                {others > 0 ? <Text style={styles.hint}>{t(`naast ${others} andere`, `next to ${others} other`)}</Text> : null}
              </View>
            );
          })}
        </CardList>
      )}
      <Text style={styles.hint}>
        {t('Vrije dagen en examendagen slaan we over. Je kan elke dag daarna nog verplaatsen.', 'Days off and exam days are skipped. You can still move each day afterwards.')}
      </Text>
      {problem ? <Text style={styles.problem}>{problem}</Text> : null}
      <Button
        label={
          saving
            ? `${(placed ?? 0) + 1} / ${parts.length}`
            : parts.length === 1
              ? t('Zet 1 dag in je kalender', 'Add 1 day to your calendar')
              : t(`Zet ${parts.length} dagen in je kalender`, `Add ${parts.length} days to your calendar`)
        }
        disabled={!course || parts.length === 0 || saving}
        onPress={() => void save()}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 6 },
  weekday: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  weekdayOn: { backgroundColor: COLORS.selected },
  weekdayText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.body },
  weekdayTextOn: { color: COLORS.onSelected },
  form: { gap: SPACING.sm },
  locked: { opacity: 0.5 },
  label: { fontFamily: FONTS.semibold, fontSize: 12, letterSpacing: 0.6, textTransform: 'uppercase', color: COLORS.muted, marginTop: SPACING.sm },
  hint: { ...TYPE.small, color: COLORS.muted },
  problem: { ...TYPE.small, color: COLORS.dangerInk },
  preview: { backgroundColor: COLORS.wash, shadowOpacity: 0, elevation: 0 },
  part: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 44 },
  partDay: { width: 84, ...TYPE.small, color: COLORS.body, fontVariant: ['tabular-nums'] },
  partTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14.5, color: COLORS.ink },
});
