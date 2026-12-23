import { useLocalSearchParams } from 'expo-router';
import { Timer, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { fetchPlanning } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { setNextStudy } from '../blokken/next';
import { HeadScroll } from '../components/HeadScroll';
import { PageHead } from '../components/PageHead';
import { capital, Stepper } from '../components/planning/BlokForms';
import { Choices, ProgressBar } from '../components/studies/blokArt';
import { shortClock } from '../components/studies/BlokBezig';
import { useNow } from '../components/studies/BlokPauze';
import { Button, Card, CardList, SectionHeading } from '../components/ui';
import { formatSpan, formatTime } from '../format';
import { LANG, t } from '../i18n';
import { deleteMock, MOCK_MAX, MOCK_MIN, MOCK_QUESTIONS, MOCK_STEP, mocksFor, questionAt, scoreMock, startMock, stopMock, useMockExams, type MockExam, type MockResult } from '../mockExam';
import { useTabRouter } from '../navigation';
import { EXAM_MINUTES, shortDay } from '../planning/grid';
import { nowInLeuven } from '../planning/now';
import { useApp } from '../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';

/** Zoveel vakken staan er als keuze; meer examens heeft bijna niemand in één periode. */
const MAX_COURSES = 10;
const QUESTIONS = 4;

const spanOf = (minutes: number) => formatSpan(minutes * 60);

/**
 * Een oud examen maken onder tijd (`src/mockExam.ts`), vanuit het blad van een vak in de blokkalender,
 * Meer of Zoeken. Met `?vak=` staat dat vak al klaar.
 */
export default function ProefexamenScreen() {
  const { vak } = useLocalSearchParams<{ vak?: string }>();
  const { running, done } = useMockExams();
  /** Wat je net afrondde: daar vraagt het scherm één keer een score bij. */
  const [fresh, setFresh] = useState<string | null>(null);
  const finished = done.find((item) => item.id === fresh) ?? null;
  const [subject, setSubject] = useState(vak ?? '');
  const earlier = (subject ? mocksFor(done, subject) : done).filter((item) => item.id !== finished?.id);

  return (
    <HeadScroll
      head={<PageHead title={t('Proefexamen', 'Practice exam')} subtitle={running?.subject || null} />}
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      {running ? (
        <Running exam={running} onStop={() => setFresh(stopMock())} />
      ) : finished ? (
        <Finished key={finished.id} result={finished} onDone={() => setFresh(null)} />
      ) : (
        <Setup subject={subject} onSubject={setSubject} />
      )}
      {!running && earlier.length > 0 ? (
        <View style={styles.section}>
          <SectionHeading>{t('Vorige keren', 'Previous times')}</SectionHeading>
          <CardList inset={0}>
            {earlier.map((item) => (
              <ResultRow key={item.id} result={item} named={!subject} />
            ))}
          </CardList>
        </View>
      ) : null}
    </HeadScroll>
  );
}

function Setup({ subject, onSubject }: { subject: string; onSubject: (next: string) => void }) {
  const { locale, viewer, bootstrap } = useApp();
  // Dezelfde planning als Home en Kalender, dus meestal al op het toestel; zonder examens kies je gewoon geen vak.
  const planning = useResource('planning', () => fetchPlanning(locale), locale, viewer !== null && bootstrap?.abilities?.planning === true).data;
  const exams = (planning?.block?.exams ?? []).filter((exam) => exam.date >= nowInLeuven().date).sort((a, b) => a.date.localeCompare(b.date));
  const planned = [...new Set(exams.map((exam) => exam.subjectLabel))].slice(0, MAX_COURSES);
  const names = subject && !planned.includes(subject) ? [subject, ...planned] : planned;
  const lengthOf = (name: string) => {
    const real = exams.find((exam) => exam.subjectLabel === name)?.duration ?? EXAM_MINUTES;
    return Math.min(MOCK_MAX, Math.max(MOCK_MIN, Math.round(real / MOCK_STEP) * MOCK_STEP));
  };
  // Tot je zelf een duur kiest, is het die van je echte examen.
  const [chosen, setMinutes] = useState<number | null>(null);
  const minutes = chosen ?? lengthOf(subject);
  const [questions, setQuestions] = useState(QUESTIONS);

  const start = async () => {
    if (await startMock({ subject, minutes, questions })) return;
    if (Platform.OS !== 'web') {
      Alert.alert(t('Je krijgt geen seintje', 'You will not get a signal'), t('Je toestel laat geen meldingen toe voor deze app. Hou dus zelf de klok in het oog.', 'Your device does not allow notifications for this app, so keep an eye on the clock yourself.'));
    }
  };

  return (
    <Card style={styles.card}>
      <Text style={styles.body}>
        {Platform.OS === 'web'
          ? t('Neem een oud examen, leg je cursus weg en maak het binnen de tijd.', 'Take a past exam, put your notes away and finish it in time.')
          : t(
              'Neem een oud examen, leg je cursus weg en maak het binnen de tijd. Je krijgt een seintje halverwege, een kwartier voor het einde en als de tijd om is.',
              'Take a past exam, put your notes away and finish it in time. You get a signal halfway, fifteen minutes before the end and when time is up.',
            )}
      </Text>
      {names.length > 0 ? (
        <Choices value={subject} options={[...names.map((name) => ({ value: name, label: name })), { value: '', label: t('Geen vak', 'No course') }]} onChange={onSubject} />
      ) : null}
      <Stepper label={t('Duur', 'Length')} value={minutes} min={MOCK_MIN} max={MOCK_MAX} step={MOCK_STEP} format={spanOf} onChange={setMinutes} />
      <Stepper label={t('Aantal vragen', 'Number of questions')} value={questions} min={1} max={MOCK_QUESTIONS} onChange={setQuestions} />
      {questions > 1 ? <Text style={styles.hint}>{t(`Dat is ${spanOf(minutes / questions)} per vraag.`, `That is ${spanOf(minutes / questions)} per question.`)}</Text> : null}
      <Button label={t('Beginnen', 'Start')} onPress={() => void start()} />
    </Card>
  );
}

function Running({ exam, onStop }: { exam: MockExam; onStop: () => void }) {
  const router = useTabRouter();
  const now = useNow(1000);
  const end = exam.startedAt + exam.minutes * 60_000;
  const left = Math.ceil((end - now) / 1000);
  const over = left <= 0;
  const question = questionAt(exam, now);
  const stop = () => {
    if (over) return onStop();
    Alert.alert(t('Al klaar?', 'Done already?'), t(`Je hebt nog ${spanOf(Math.ceil(left / 60))}. Kijk je antwoorden nog eens na.`, `You have ${spanOf(Math.ceil(left / 60))} left. Check your answers once more.`), [
      { text: t('Verder werken', 'Keep working'), style: 'cancel' },
      { text: t('Klaar', 'Done'), onPress: onStop },
    ]);
  };
  /** Los van Samen blokken: daar begin je zelf, met het vak en de taak al klaar. */
  const count = () => {
    setNextStudy({ subject: exam.subject, task: t('Proefexamen', 'Practice exam') });
    router.push({ pathname: '/studies', params: { tab: 'blokken' } });
  };

  return (
    <>
      <Card style={styles.card}>
        <Text style={styles.clock} accessibilityRole="timer" numberOfLines={1} adjustsFontSizeToFit>
          {over ? `+${shortClock(-left)}` : shortClock(left)}
        </Text>
        <Text style={styles.until}>
          {over ? t('De tijd is om. Leg je pen neer.', 'Time is up. Put your pen down.') : t(`Tot ${formatTime(new Date(end).toISOString(), LANG)}`, `Until ${formatTime(new Date(end).toISOString(), LANG)}`)}
        </Text>
        <ProgressBar share={Math.min(1, Math.max(0, (now - exam.startedAt) / (end - exam.startedAt)))} />
        {exam.questions > 1 && !over ? (
          <Text style={styles.pace}>
            {t(`Je zit nu best aan vraag ${question} van ${exam.questions}.`, `By now you should be at question ${question} of ${exam.questions}.`)}
          </Text>
        ) : null}
        <Button label={over ? t('Klaar', 'Done') : t('Stoppen', 'Stop')} onPress={stop} />
      </Card>
      <CardList inset={0}>
        <Pressable accessibilityRole="button" onPress={count} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <Timer color={COLORS.strong} size={18} />
          <View style={styles.flex}>
            <Text style={styles.name}>{t('Ook laten meetellen in Samen blokken', 'Also count this in Study together')}</Text>
            <Text style={styles.hint}>{t('Opent de timer met je vak al klaar. Je proefexamen loopt door.', 'Opens the timer with your course ready. Your practice exam keeps running.')}</Text>
          </View>
        </Pressable>
      </CardList>
    </>
  );
}

function Finished({ result, onDone }: { result: MockResult; onDone: () => void }) {
  const [score, setScore] = useState(10);
  return (
    <Card style={styles.card}>
      <Text style={styles.big}>{t(`${spanOf(result.used)} gewerkt van ${spanOf(result.of)}`, `${spanOf(result.used)} of ${spanOf(result.of)} used`)}</Text>
      <Text style={styles.body}>{t('Verbeter je examen. Hoeveel zou je jezelf geven?', 'Correct your exam. What would you give yourself?')}</Text>
      <Stepper label={t('Score op 20', 'Score out of 20')} value={score} min={0} max={20} onChange={setScore} />
      <Button
        label={t('Score bewaren', 'Save score')}
        onPress={() => {
          scoreMock(result.id, score);
          onDone();
        }}
      />
      <Button label={t('Zonder score', 'Without a score')} variant="ghost" onPress={onDone} />
    </Card>
  );
}

function ResultRow({ result, named }: { result: MockResult; named: boolean }) {
  const remove = () =>
    Alert.alert(t('Verwijderen?', 'Delete?'), t(`Je proefexamen van ${shortDay(result.date)} is dan weg.`, `Your practice exam of ${shortDay(result.date)} will be gone.`), [
      { text: t('Annuleren', 'Cancel'), style: 'cancel' },
      { text: t('Verwijderen', 'Delete'), style: 'destructive', onPress: () => deleteMock(result.id) },
    ]);
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <Text style={styles.name}>{(named && result.subject) || capital(shortDay(result.date))}</Text>
        <Text style={styles.hint}>
          {named && result.subject ? `${capital(shortDay(result.date))}, ` : ''}
          {t(`${spanOf(result.used)} van ${spanOf(result.of)}`, `${spanOf(result.used)} of ${spanOf(result.of)}`)}
        </Text>
      </View>
      {result.score !== null ? <Text style={styles.score}>{`${result.score}/20`}</Text> : null}
      <Pressable accessibilityRole="button" accessibilityLabel={t(`Proefexamen van ${shortDay(result.date)} verwijderen`, `Delete practice exam of ${shortDay(result.date)}`)} onPress={remove} hitSlop={10}>
        <Trash2 color={COLORS.muted} size={17} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.xl, paddingBottom: SPACING.xxl },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  card: { gap: SPACING.md },
  section: { gap: SPACING.sm },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.body },
  big: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 26, color: COLORS.strong },
  clock: { fontFamily: FONTS.bold, fontSize: 64, lineHeight: 72, color: COLORS.strong, textAlign: 'center', fontVariant: ['tabular-nums'] },
  until: { ...TYPE.body, color: COLORS.body, textAlign: 'center' },
  pace: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22, color: COLORS.ink, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 60, paddingHorizontal: SPACING.lg, paddingVertical: 10 },
  name: { fontFamily: FONTS.semibold, fontSize: 15.5, lineHeight: 21, color: COLORS.ink },
  score: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.strong, fontVariant: ['tabular-nums'] },
});
