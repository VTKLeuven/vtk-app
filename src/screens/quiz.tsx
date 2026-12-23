import * as Haptics from 'expo-haptics';
import { Check, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppQuiz, AppQuizAnswer } from '../api/contract';
import { answerQuiz, fetchQuiz, startQuiz } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { PageHead } from '../components/PageHead';
import { GamesGate } from '../components/spel/GameStop';
import { QuestionText } from '../components/spel/QuestionText';
import { Board } from '../components/spel/SpelCards';
import { ScreenState } from '../components/ScreenState';
import { Button, Card, InlineError, SectionHeading } from '../components/ui';
import { IS_EN, t } from '../i18n';
import { useTabRouter } from '../navigation';
import { PixelSprite, PixelTileView } from '../pixel/PixelSprite';
import { BOARD, TROPHY } from '../pixel/sprites';
import { useApp } from '../state/app';
import { usePauseWhilePlaying } from '../blokken/gamePause';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING } from '../theme/tokens';

/**
 * De quiz van de dag: tien vragen, twintig seconden per vraag. Welke vragen het
 * zijn, kiest de server (sinds december 2026 voor iedereen dezelfde), en ook of je antwoord
 * juist is: de app krijgt het antwoord pas nadat je koos. Daarna zie je hoe je
 * vrienden het deden.
 */
export default function QuizScreen() {
  return (
    <GamesGate title={t('Quiz van de dag', 'Daily quiz')}>
      <Quiz />
    </GamesGate>
  );
}

function Quiz() {
  const router = useTabRouter();
  const { locale, viewer } = useApp();
  // Ook de quiz is geen studeren: de teller van Blokken staat zolang op pauze.
  usePauseWhilePlaying(Boolean(viewer));
  const resource = useResource('spel-quiz', () => fetchQuiz(locale), `${locale}:${viewer?.id ?? ''}`, Boolean(viewer));
  const [quiz, setQuiz] = useState<AppQuiz | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Wat je net antwoordde: dan tonen we de uitleg tot je "Volgende" tikt.
  const [shown, setShown] = useState<{ index: number; answer: AppQuizAnswer } | null>(null);

  const current = quiz ?? resource.data ?? null;

  if (!viewer) {
    return (
      <HeadScroll head={<PageHead title={t('Quiz van de dag', 'Daily quiz')} />} style={styles.root} contentContainerStyle={styles.content}>
        <Card style={styles.center}>
          <PixelTileView sprite={BOARD} tile="yellow" size={84} />
          <Text style={styles.title}>{t('Log in om mee te doen', 'Log in to take part')}</Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      </HeadScroll>
    );
  }
  if (resource.loading && !current) return <ScreenState title={t('Quiz van de dag', 'Daily quiz')} resource={resource} label={t('Quiz ophalen', 'Loading quiz')} />;
  if (!current) return <ScreenState title={t('Quiz van de dag', 'Daily quiz')} resource={resource} />;

  const begin = async () => {
    setBusy(true);
    setError(null);
    try {
      setQuiz(await startQuiz(locale));
    } catch (caught) {
      setError(messageFor(caught instanceof Error ? caught : null));
    } finally {
      setBusy(false);
    }
  };

  const answer = async (index: number, choice: number) => {
    setBusy(true);
    setError(null);
    try {
      const result = await answerQuiz(locale, { date: current.date, index, choice });
      setQuiz(result.quiz);
      setShown({ index, answer: result });
      void Haptics.notificationAsync(result.correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
    } catch (caught) {
      setError(messageFor(caught instanceof Error ? caught : null));
      // Al beantwoord of gesloten: haal op hoe het er nu voor staat.
      void resource.reload().then(() => setQuiz(null));
    } finally {
      setBusy(false);
    }
  };

  const next = current.questions ? current.answers.findIndex((entry) => entry === null) : -1;
  const finished = current.mine?.finished || (current.questions !== null && next === -1);

  let body: React.ReactNode;
  if (shown && current.questions) {
    body = (
      <Feedback
        quiz={current}
        index={shown.index}
        answer={shown.answer}
        onNext={() => setShown(null)}
        last={finished}
      />
    );
  } else if (finished) {
    body = <Finished quiz={current} />;
  } else if (!current.questions) {
    body = (
      <Card style={styles.center}>
        <PixelTileView sprite={BOARD} tile="yellow" size={84} />
        <Text style={styles.title}>{t(`${current.questionCount} vragen over ingenieursdingen`, `${current.questionCount} engineering questions`)}</Text>
        <Text style={styles.body}>
          {t(
            `Je hebt ${current.secondsPerQuestion} seconden per vraag. Eens begonnen, telt het. Iedereen krijgt dezelfde vragen.`,
            `You get ${current.secondsPerQuestion} seconds per question. Once you start, it counts. Everyone gets the same questions.`,
          )}
        </Text>
        <Button label={t('Starten', 'Start')} busy={busy} onPress={() => void begin()} />
      </Card>
    );
  } else {
    body = <Question key={next} quiz={current} index={next} busy={busy} onAnswer={(choice) => void answer(next, choice)} />;
  }

  return (
    <HeadScroll
      head={<PageHead title={t('Quiz van de dag', 'Daily quiz')} />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        finished && !shown ? (
          <RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh().then(() => setQuiz(null))} />
        ) : undefined
      }
    >
      {body}
      {error ? <InlineError>{error}</InlineError> : null}
    </HeadScroll>
  );
}

function Progress({ quiz, index }: { quiz: AppQuiz; index: number }) {
  return (
    <View style={styles.progress} accessibilityLabel={t(`Vraag ${index + 1} van ${quiz.questionCount}`, `Question ${index + 1} of ${quiz.questionCount}`)}>
      {quiz.answers.map((entry, position) => (
        <View
          key={position}
          style={[
            styles.dot,
            entry?.correct === true && styles.dotGood,
            entry?.correct === false && styles.dotBad,
            entry === null && position === index && styles.dotNow,
          ]}
        />
      ))}
    </View>
  );
}

function Question({ quiz, index, busy, onAnswer }: { quiz: AppQuiz; index: number; busy: boolean; onAnswer: (choice: number) => void }) {
  const question = quiz.questions![index];
  const total = quiz.secondsPerQuestion * 1000;
  const [left, setLeft] = useState(total);
  const sent = useRef(false);
  const answerRef = useRef(onAnswer);
  useEffect(() => {
    answerRef.current = onAnswer;
  }, [onAnswer]);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      const remaining = total - (Date.now() - started);
      setLeft(Math.max(0, remaining));
      if (remaining <= 0 && !sent.current) {
        sent.current = true;
        clearInterval(timer);
        answerRef.current(-1);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [total]);

  const pick = (choice: number) => {
    if (sent.current || busy) return;
    sent.current = true;
    onAnswer(choice);
  };

  const seconds = Math.ceil(left / 1000);
  return (
    <>
      <Progress quiz={quiz} index={index} />
      <Card style={styles.question}>
        <View style={styles.questionHead}>
          <Text style={styles.topic}>{question.topic}</Text>
          <Text style={[styles.seconds, seconds <= 5 && styles.secondsLow]}>{seconds}s</Text>
        </View>
        <View style={styles.timeTrack}>
          <View style={[styles.timeFill, { width: `${(left / total) * 100}%` }, seconds <= 5 && styles.timeLow]} />
        </View>
        <QuestionText style={styles.questionText} text={question.question} />
      </Card>
      <View style={styles.options}>
        {question.options.map((option, choice) => (
          <Pressable
            key={choice}
            accessibilityRole="button"
            accessibilityLabel={option}
            disabled={busy}
            onPress={() => pick(choice)}
            style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
          >
            <Text style={styles.letter}>{'ABCD'[choice]}</Text>
            <Text style={styles.optionText}>{option}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

function Feedback({ quiz, index, answer, onNext, last }: { quiz: AppQuiz; index: number; answer: AppQuizAnswer; onNext: () => void; last: boolean }) {
  const question = quiz.questions![index];
  const Icon = answer.correct ? Check : X;
  return (
    <>
      <Progress quiz={quiz} index={index} />
      <Card style={styles.question}>
        <View style={styles.verdict}>
          <View style={[styles.verdictIcon, answer.correct ? styles.verdictGood : styles.verdictBad]}>
            <Icon size={18} color={PIXEL.white} />
          </View>
          <Text style={styles.verdictText}>
            {answer.correct ? t('Juist!', 'Correct!') : answer.choice === -1 ? t('Te laat', 'Too late') : t('Helaas', 'Nope')}
          </Text>
        </View>
        <QuestionText style={styles.questionText} text={question.question} />
        <Text style={styles.right}>{question.options[answer.answer]}</Text>
        {answer.explanation ? <Text style={styles.body}>{answer.explanation}</Text> : null}
      </Card>
      <Button label={last ? t('Bekijk je score', 'See your score') : t('Volgende vraag', 'Next question')} onPress={onNext} />
    </>
  );
}

function Finished({ quiz }: { quiz: AppQuiz }) {
  const correct = quiz.mine?.correct ?? quiz.answers.filter((entry) => entry?.correct).length;
  const top = quiz.board[0]?.me === true && quiz.board.length > 1;
  return (
    <>
      <Card style={styles.center}>
        {top ? <PixelSprite sprite={TROPHY} size={72} /> : <PixelTileView sprite={BOARD} tile="yellow" size={72} />}
        <Text style={styles.score}>
          {correct}
          <Text style={styles.scoreOf}>{` / ${quiz.questionCount}`}</Text>
        </Text>
        <Text style={styles.title}>{verdict(correct, quiz.questionCount)}</Text>
        <Text style={styles.body}>{t('Morgen staan er tien nieuwe klaar.', 'Ten new ones tomorrow.')}</Text>
      </Card>
      <View style={styles.section}>
        <SectionHeading>{t('Jij en je vrienden', 'You and your friends')}</SectionHeading>
        <Card>
          <Board
            rows={quiz.board}
            format={(row) => (row.seconds != null ? `${row.score}  ·  ${duration(row.seconds)}` : String(row.score))}
            empty={t('Nog niemand van je vrienden speelde vandaag.', 'None of your friends played today yet.')}
          />
        </Card>
      </View>
    </>
  );
}

function verdict(correct: number, total: number): string {
  const share = correct / total;
  if (share === 1) return t('Alles juist. Respect.', 'All correct. Respect.');
  if (share >= 0.8) return t('Sterk gedaan', 'Strong');
  if (share >= 0.5) return t('Niet slecht', 'Not bad');
  if (share >= 0.3) return t('Kan beter, morgen opnieuw', 'Could be better, try again tomorrow');
  return t('Oei. Morgen beter?', 'Oof. Better luck tomorrow?');
}

function duration(seconds: number): string {
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  return IS_EN ? `${minutes}m ${seconds % 60}s` : `${minutes} min ${seconds % 60} s`;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  center: { alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.xl },
  title: { fontFamily: FONTS.bold, fontSize: 19, color: COLORS.strong, textAlign: 'center' },
  body: { fontFamily: FONTS.regular, fontSize: 15, lineHeight: 22, color: COLORS.body, textAlign: 'center' },
  progress: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { flex: 1, height: 8, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  dotGood: { backgroundColor: PIXEL.green },
  dotBad: { backgroundColor: PIXEL.red },
  dotNow: { backgroundColor: COLORS.strong },
  question: { gap: SPACING.md },
  questionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  topic: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  seconds: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  secondsLow: { color: COLORS.dangerInk },
  timeTrack: { height: 6, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash, overflow: 'hidden' },
  timeFill: { height: '100%', borderRadius: RADIUS.pill, backgroundColor: PIXEL.green },
  timeLow: { backgroundColor: PIXEL.red },
  questionText: { fontFamily: FONTS.semibold, fontSize: 18, lineHeight: 25, color: COLORS.strong },
  options: { gap: SPACING.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
    borderRadius: 18,
    backgroundColor: COLORS.raised,
    borderWidth: 1,
    borderColor: COLORS.line2,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  optionPressed: { backgroundColor: COLORS.wash },
  letter: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.muted, width: 16 },
  optionText: { flex: 1, fontFamily: FONTS.medium, fontSize: 16, color: COLORS.ink },
  verdict: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  verdictIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  verdictGood: { backgroundColor: PIXEL.green },
  verdictBad: { backgroundColor: PIXEL.red },
  verdictText: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.strong },
  right: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.okInk },
  score: { fontFamily: FONTS.bold, fontSize: 48, color: COLORS.strong },
  scoreOf: { fontFamily: FONTS.semibold, fontSize: 24, color: COLORS.muted },
  section: { gap: SPACING.sm, marginTop: SPACING.sm },
});
