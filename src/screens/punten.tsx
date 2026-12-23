import { ChevronRight, ListPlus, Plus, Trash2 } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { fetchBurgieclanCourse, fetchPlanning } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { PageHead } from '../components/PageHead';
import { Stepper } from '../components/planning/BlokForms';
import { ActionRow, Sheet } from '../components/planning/PlanningSheets';
import { Button, CardList, SectionHeading } from '../components/ui';
import {
  addCourses,
  finalScore,
  gradeText,
  MAX_SCORE,
  neededOnExam,
  PASS,
  reaches,
  removeCourse,
  sameCourse,
  saveCourse,
  setGoal,
  summarise,
  useGrades,
  type GradeCourse,
} from '../grades';
import { t } from '../i18n';
import { buildBlok } from '../planning/blok';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';

/**
 * De puntenrekenaar: je vakken met hun studiepunten, je gemiddelde, en wat je nog nodig
 * hebt. De regels en waar het bewaard wordt, staan in `src/grades.ts`. Te openen vanuit de
 * blokkalender (Kalender › Planning › Blok), Meer en Zoeken.
 */
export default function PuntenScreen() {
  const { viewer, locale } = useApp();
  const grades = useGrades();
  const summary = summarise(grades);
  const [editing, setEditing] = useState<GradeCourse | null>(null);
  const [adding, setAdding] = useState(false);

  // Je vakken staan al in je planning; die neem je in één tik over.
  const planning = useResource('planning', () => fetchPlanning(locale), locale, Boolean(viewer)).data;
  const known = useMemo(() => (planning ? buildBlok(planning).options : []), [planning]);
  // Een examen op een ingetikte naam en hetzelfde vak uit het lessenrooster zijn er één; dat
  // uit de catalogus wint, want enkel dat kent zijn studiepunten.
  const importable = known
    .map((o) => ({ id: o.key, name: o.label }))
    .sort((a, b) => Number(b.id.startsWith('course:')) - Number(a.id.startsWith('course:')))
    .filter((o, index, all) => all.findIndex((other) => sameCourse(other, o)) === index && !grades.courses.some((course) => sameCourse(course, o)));

  // Vanuit een vak in de blokkalender: meteen het blad van dat vak, ook als het hier nog niet staat.
  // Even wachten, want op iOS kan het geen blad openen terwijl het vorige nog sluit.
  const { vak, naam } = useLocalSearchParams<{ vak?: string; naam?: string }>();
  const opened = useRef(false);
  useEffect(() => {
    if (!vak || !naam || opened.current) return;
    let gone = false;
    const mine = grades.courses.find((course) => sameCourse(course, { id: vak, name: naam }));
    void Promise.all([
      mine ?? creditsOf(locale, vak).then((credits): GradeCourse => ({ id: vak, name: naam, credits, during: null, exam: null })),
      new Promise((resolve) => setTimeout(resolve, 400)),
    ]).then(([course]) => {
      if (gone || opened.current) return;
      opened.current = true;
      // Opende je intussen zelf een vak, dan blijft dat staan.
      setEditing((now) => now ?? course);
    });
    return () => {
      gone = true;
    };
  }, [vak, naam, locale, grades.courses]);

  const importCourses = async () => {
    setAdding(true);
    try {
      const found = await Promise.all(
        importable.map(async ({ id, name }): Promise<GradeCourse> => {
          return { id, name, credits: await creditsOf(locale, id), during: null, exam: null };
        }),
      );
      addCourses(found);
    } finally {
      setAdding(false);
    }
  };

  const importLabel =
    importable.length === 1
      ? t('1 vak uit je planning toevoegen', 'Add 1 course from your planning')
      : t(`${importable.length} vakken uit je planning toevoegen`, `Add ${importable.length} courses from your planning`);

  return (
    <>
      <HeadScroll head={<PageHead title={t('Punten berekenen', 'Grade calculator')} />} style={styles.root} contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.averageRow}>
            <View style={styles.flex}>
              <Text style={styles.kicker}>{t('Gemiddelde', 'Average')}</Text>
              <Text style={styles.average}>
                {summary.average === null ? '-' : gradeText(summary.average, 1)}
                <Text style={styles.outOf}>/{MAX_SCORE}</Text>
              </Text>
            </View>
            {summary.average !== null ? <Text style={styles.percent}>{gradeText((summary.average / MAX_SCORE) * 100, 0)}%</Text> : null}
          </View>
          <Text style={styles.hint}>
            {summary.total === 0
              ? t('Voeg je vakken toe met hun studiepunten. Je gemiddelde weegt daarop.', 'Add your courses with their credits. Your average is weighted by them.')
              : t(`Op ${gradeText(summary.graded, 1)} van de ${gradeText(summary.total, 1)} studiepunten`, `On ${gradeText(summary.graded, 1)} of ${gradeText(summary.total, 1)} credits`)}
          </Text>
          <View style={styles.line} />
          <Stepper label={t('Gemiddelde dat je wil', 'Average you want')} value={grades.goal} min={PASS} max={MAX_SCORE} onChange={setGoal} />
          {goalText(summary.needed, summary.average, grades.goal) ? <Text style={styles.goal}>{goalText(summary.needed, summary.average, grades.goal)}</Text> : null}
        </View>

        <View style={styles.section}>
          <SectionHeading>{t('Je vakken', 'Your courses')}</SectionHeading>
          <CardList inset={0}>
            {grades.courses.map((course) => (
              <CourseRow key={course.id} course={course} onPress={() => setEditing(course)} />
            ))}
            <AddRow key="nieuw" icon={Plus} label={t('Vak toevoegen', 'Add course')} onPress={() => setEditing(blank())} />
            {importable.length > 0 ? (
              <AddRow
                key="planning"
                icon={ListPlus}
                label={adding ? t('Vakken toevoegen...', 'Adding courses...') : importLabel}
                disabled={adding}
                onPress={() => void importCourses()}
              />
            ) : null}
          </CardList>
          {summary.uncounted > 0 ? (
            <Text style={styles.hint}>
              {summary.uncounted === 1
                ? t('1 vak telt niet mee: vul de studiepunten nog in.', "1 course doesn't count yet: fill in its credits.")
                : t(`${summary.uncounted} vakken tellen niet mee: vul de studiepunten nog in.`, `${summary.uncounted} courses don't count yet: fill in their credits.`)}
            </Text>
          ) : null}
        </View>

        <Text style={styles.small}>
          {t(
            'Dit is een rekenhulp met wat jij invult. Het blijft op dit toestel en verdwijnt als je uitlogt. Hoe je docent afrondt en of je slaagt, beslist KU Leuven.',
            'This is a calculator for what you fill in. It stays on this device and is removed when you log out. How your lecturer rounds and whether you pass is up to KU Leuven.',
          )}
        </Text>
      </HeadScroll>

      {editing ? (
        <CourseSheet
          key={editing.id}
          course={editing}
          known={grades.courses.some((course) => course.id === editing.id)}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

/** Enkel een vak uit de catalogus van Burgieclan kent zijn studiepunten. */
async function creditsOf(locale: Parameters<typeof fetchBurgieclanCourse>[0], id: string): Promise<number | null> {
  const catalogue = /^course:(.+)$/.exec(id)?.[1];
  return catalogue ? fetchBurgieclanCourse(locale, catalogue).then((detail) => detail.course.credits, () => null) : null;
}

const blank = (): GradeCourse => ({ id: `eigen:${Date.now()}`, name: '', credits: null, during: null, exam: null });

/** Wat je nodig hebt, naar boven afgerond: "11,2" zou net te weinig zijn als het 11,24 is. */
const atLeast = (value: number) => gradeText(Math.ceil(value * 10 - 1e-9) / 10, 1);

function goalText(needed: number | null, average: number | null, goal: number): string | null {
  // Nog geen enkel punt: dan is wat je nodig hebt gewoon het gemiddelde dat je koos.
  if (average === null) return null;
  if (needed === null) {
    return reaches(average, goal) ? t('Dat haal je met deze punten.', 'You reach it with these grades.') : t('Dat haal je niet met deze punten.', "You don't reach it with these grades.");
  }
  if (!reaches(MAX_SCORE, needed)) return t('Dat lukt niet meer met de vakken die nog open staan.', 'That is out of reach with the courses still open.');
  if (needed <= 0) return t('Dat haal je al, wat je op de rest ook krijgt.', 'You already reach it, whatever you get on the rest.');
  return t(`Haal daarvoor gemiddeld ${atLeast(needed)}/20 op de vakken die nog open staan.`, `For that, average ${atLeast(needed)}/20 on the courses still open.`);
}

/** Wat je op het examen nog nodig hebt om te slagen, na wat je tijdens het semester al haalde. */
function examText(during: GradeCourse['during']): string {
  const needed = neededOnExam(during, PASS);
  if (needed <= 0) return t(`Je hebt al genoeg voor ${PASS}/20`, `You already have enough for ${PASS}/20`);
  if (!reaches(MAX_SCORE, needed)) return t(`${PASS}/20 lukt niet meer met het examen`, `${PASS}/20 is out of reach with the exam`);
  return t(`${atLeast(needed)}/20 op het examen voor ${PASS}/20`, `${atLeast(needed)}/20 on the exam for ${PASS}/20`);
}

function CourseRow({ course, onPress }: { course: GradeCourse; onPress: () => void }) {
  const score = finalScore(course);
  const facts = [
    course.credits === null ? t('Studiepunten?', 'Credits?') : t(`${gradeText(course.credits, 1)} sp`, `${gradeText(course.credits, 1)} ECTS`),
    score === null && course.during ? examText(course.during) : null,
  ].filter(Boolean);
  const value = score === null ? null : `${gradeText(score, 1)}/${MAX_SCORE}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[course.name, value ?? t('nog geen punt', 'no grade yet'), ...facts].join(', ')}
      accessibilityHint={t('Wijzigen', 'Edit')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.flex}>
        <Text style={styles.name} numberOfLines={2}>
          {course.name}
        </Text>
        <Text style={styles.hint}>{facts.join(' · ')}</Text>
      </View>
      {value ? <Text style={[styles.score, score !== null && !reaches(score, PASS) && styles.low]}>{value}</Text> : null}
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

function AddRow({ icon: Icon, label, disabled = false, onPress }: { icon: typeof Plus; label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.row, (pressed || disabled) && styles.pressed]}>
      <Icon color={COLORS.strong} size={18} />
      <Text style={[styles.action, styles.flex]}>{label}</Text>
    </Pressable>
  );
}

/** Leeg is `null`; iets dat geen getal binnen de grenzen is, geeft `undefined`. Een komma mag. */
function parse(text: string, min: number, max: number): number | null | undefined {
  const clean = text.trim().replace(',', '.');
  if (!clean) return null;
  if (!/^\d+(\.\d+)?$/.test(clean)) return undefined;
  const value = Number(clean);
  return value >= min && value <= max ? value : undefined;
}

const show = (value: number | null | undefined) => (value === null || value === undefined ? '' : gradeText(value, 2));

function CourseSheet({ course, known, onClose }: { course: GradeCourse; known: boolean; onClose: () => void }) {
  const [name, setName] = useState(course.name);
  const [credits, setCredits] = useState(show(course.credits));
  const [weight, setWeight] = useState(show(course.during?.weight));
  const [score, setScore] = useState(show(course.during?.score));
  const [exam, setExam] = useState(show(course.exam));

  const read = { credits: parse(credits, 0.5, 60), weight: parse(weight, 1, 99), score: parse(score, 0, MAX_SCORE), exam: parse(exam, 0, MAX_SCORE) };
  const during = typeof read.weight === 'number' && typeof read.score === 'number' ? { weight: read.weight, score: read.score } : null;
  // Een van de twee ingevuld: dan weten we nog niet wat ermee bedoeld is, en gaat er niets stil verloren.
  const half = (read.weight === null) !== (read.score === null);
  const valid = Boolean(name.trim()) && !half && Object.values(read).every((value) => value !== undefined);
  const total = typeof read.exam === 'number' ? finalScore({ during, exam: read.exam }) : null;

  const save = () => {
    if (!valid) return;
    saveCourse({ id: course.id, name: name.trim(), credits: read.credits ?? null, during, exam: read.exam ?? null });
    onClose();
  };

  return (
    <Sheet visible title={known ? course.name : t('Vak toevoegen', 'Add course')} onClose={onClose}>
      <View style={styles.form}>
        <View style={styles.pair}>
          <Field label={t('Vak', 'Course')} value={name} onChange={setName} style={styles.flex} />
          <Field label={t('Studiepunten', 'Credits')} value={credits} onChange={setCredits} numeric wrong={read.credits === undefined} style={styles.narrow} />
        </View>
        <View>
          <Text style={styles.name}>{t('Tijdens het semester', 'During the semester')}</Text>
          <Text style={styles.hint}>{t('Een project, labo of tussentijdse toets. Laat leeg als alles op het examen staat.', 'A project, lab or midterm. Leave empty if the exam counts for everything.')}</Text>
        </View>
        <View style={styles.pair}>
          <Field label={t('Telt mee voor (%)', 'Counts for (%)')} value={weight} onChange={setWeight} numeric wrong={read.weight === undefined || (half && read.weight === null)} style={styles.flex} />
          <Field label={t('Jouw punt (op 20)', 'Your grade (out of 20)')} value={score} onChange={setScore} numeric wrong={read.score === undefined || (half && read.score === null)} style={styles.flex} />
        </View>
        <Field
          label={t('Examen (op 20), of wat je verwacht', 'Exam (out of 20), or what you expect')}
          value={exam}
          onChange={setExam}
          numeric
          wrong={read.exam === undefined}
        />
        {total !== null || during ? (
          <Text style={styles.goal}>
            {total !== null ? t(`Samen ${gradeText(total, 1)}/20 voor dit vak.`, `Together ${gradeText(total, 1)}/20 for this course.`) : `${examText(during)}.`}
          </Text>
        ) : null}
        <Button label={t('Opslaan', 'Save')} onPress={save} disabled={!valid} />
        {known ? (
          <ActionRow
            icon={Trash2}
            label={t('Vak verwijderen', 'Remove course')}
            destructive
            onPress={() => {
              removeCourse(course.id);
              onClose();
            }}
          />
        ) : null}
      </View>
    </Sheet>
  );
}

function Field({
  label,
  value,
  onChange,
  numeric = false,
  wrong = false,
  style,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  numeric?: boolean;
  wrong?: boolean;
  style?: object;
}) {
  return (
    <View style={[styles.field, style]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        maxLength={numeric ? 5 : 80}
        accessibilityLabel={wrong ? t(`${label}, klopt nog niet`, `${label}, not valid yet`) : label}
        style={[styles.input, wrong && styles.inputWrong]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.xl, paddingBottom: SPACING.xxl },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, padding: SPACING.lg, gap: SPACING.sm, ...CARD_SHADOW },
  averageRow: { flexDirection: 'row', alignItems: 'flex-end', gap: SPACING.md },
  kicker: { ...TYPE.small, color: COLORS.muted },
  average: { fontFamily: FONTS.bold, fontSize: 40, lineHeight: 46, color: COLORS.strong },
  outOf: { fontFamily: FONTS.semibold, fontSize: 18, color: COLORS.muted },
  percent: { fontFamily: FONTS.semibold, fontSize: 20, lineHeight: 34, color: COLORS.ink },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.line2, marginVertical: SPACING.xs },
  goal: { ...TYPE.body, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  small: { ...TYPE.small, color: COLORS.muted },
  section: { gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 60, paddingHorizontal: SPACING.lg, paddingVertical: 10 },
  name: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 21, color: COLORS.ink },
  action: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  score: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.ink },
  low: { color: COLORS.dangerInk },
  form: { gap: SPACING.lg },
  pair: { flexDirection: 'row', alignItems: 'flex-end', gap: SPACING.md },
  narrow: { width: 112 },
  field: { gap: 6 },
  label: { ...TYPE.small, color: COLORS.body },
  input: {
    minHeight: 46,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
    ...TYPE.body,
    color: COLORS.ink,
  },
  inputWrong: { borderColor: COLORS.dangerInk },
});
