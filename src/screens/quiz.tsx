import * as Haptics from 'expo-haptics';
import { ArrowRight, Check, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { AppQuiz, AppQuizAnswer } from '../api/contract';
import { answerQuiz, fetchQuiz, startQuiz } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { Pix, PixDoek } from '../components/spel/blok/Pix';
import { GamesGate } from '../components/spel/GameStop';
import { QuestionText } from '../components/spel/QuestionText';
import { Leaderboard } from '../components/spel/Leaderboard';
import { Cup } from '../components/spel/wereld/Cup';
import { GameHero } from '../components/spel/wereld/GameHero';
import { Hud, HudScore } from '../components/spel/wereld/Hud';
import { StopContext } from '../components/spel/wereld/play';
import { PlayButton } from '../components/spel/wereld/PlayButton';
import { Stage } from '../components/spel/wereld/Stage';
import { Card, ErrorState, InlineError, Loading, SectionHeading } from '../components/ui';
import { IS_EN, t } from '../i18n';
import { useScreenSize } from '../layout';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { usePauseWhilePlaying } from '../blokken/gamePause';
import { klokring, lettervak, merk, publiek, studio } from '../spel/blok/studio';
import { COLORS, FONTS, PLAY, SPACING, WORLDS } from '../theme/tokens';

/**
 * De quiz van de dag: tien vragen, twintig seconden per vraag. Welke vragen het
 * zijn, kiest de server (sinds december 2026 voor iedereen dezelfde), en ook of je antwoord
 * juist is: de app krijgt het antwoord pas nadat je koos. Daarna zie je hoe je
 * vrienden het deden. Een vraag krijgt het hele scherm, zoals elk spelletje.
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
      <HeadScroll
        head={
          <GameHero game="quiz">
            <Text accessibilityRole="header" style={styles.name}>
              {t('Quiz van de dag', 'Daily quiz')}
            </Text>
            <Text style={styles.body}>{t('Log in om mee te doen', 'Log in to take part')}</Text>
            <PlayButton label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
          </GameHero>
        }
        style={styles.root}
      />
    );
  }
  if (resource.loading && !current) return <Loading label={t('Quiz ophalen', 'Loading quiz')} />;
  if (!current) return <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />;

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

  const stop = () => (router.canGoBack() ? router.back() : router.replace('/spelen'));

  if (current.questions && (shown || !finished)) {
    return (
      <StopContext.Provider value={stop}>
        {shown ? (
          <Feedback quiz={current} index={shown.index} answer={shown.answer} onNext={() => setShown(null)} last={finished} />
        ) : (
          <Question key={next} quiz={current} index={next} busy={busy} error={error} onAnswer={(choice) => void answer(next, choice)} />
        )}
      </StopContext.Provider>
    );
  }

  if (finished) {
    return (
      <Finished
        quiz={current}
        error={error}
        refreshControl={
          <RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh().then(() => setQuiz(null))} />
        }
      />
    );
  }

  return (
    <HeadScroll
      head={
        <GameHero game="quiz">
          <Text accessibilityRole="header" style={styles.name}>
            {t('Quiz van de dag', 'Daily quiz')}
          </Text>
          <Text style={styles.lead}>{t(`${current.questionCount} vragen over ingenieursdingen`, `${current.questionCount} engineering questions`)}</Text>
          <Text style={styles.body}>
            {t(
              `Je hebt ${current.secondsPerQuestion} seconden per vraag. Eens begonnen, telt het. Iedereen krijgt dezelfde vragen.`,
              `You get ${current.secondsPerQuestion} seconds per question. Once you start, it counts. Everyone gets the same questions.`,
            )}
          </Text>
          <PlayButton label={t('Starten', 'Start')} busy={busy} onPress={() => void begin()} />
          {error ? <InlineError>{error}</InlineError> : null}
        </GameHero>
      }
      style={styles.root}
    />
  );
}

/** De speelbalk van de quiz: een streepje per vraag en hoeveel er juist zijn. */
function QuizHud({ quiz, index }: { quiz: AppQuiz; index: number }) {
  const correct = quiz.answers.filter((entry) => entry?.correct).length;
  return (
    <Hud>
      <View style={styles.progress} accessible accessibilityLabel={t(`Vraag ${index + 1} van ${quiz.questionCount}`, `Question ${index + 1} of ${quiz.questionCount}`)}>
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
      <HudScore value={correct} unit={t('juist', 'correct')} />
    </Hud>
  );
}

/** De tijd van een vraag als ring van twintig blokjes die uitgaan; de laatste vijf seconden rood. */
function TimeRing({ fraction, seconds, size }: { fraction: number; seconds: number; size: number }) {
  const low = seconds <= 5;
  const [lit, radius] = [Math.ceil(fraction * 20), Math.round((size / 3 - 1) / 2)];
  return (
    <View style={[styles.ring, { width: size, height: size }]} accessible accessibilityLabel={t(`Nog ${seconds} seconden`, `${seconds} seconds left`)}>
      <Pix id={`klok:${radius}:${lit}:${low}`} maak={() => klokring(radius, lit, low)} px={3} style={styles.ringBlocks} />
      <Text style={[styles.seconds, { fontSize: size * 0.32 }, low && styles.secondsLow]}>{seconds}</Text>
    </View>
  );
}

function Question({ quiz, index, busy, error, onAnswer }: { quiz: AppQuiz; index: number; busy: boolean; error: string | null; onAnswer: (choice: number) => void }) {
  const question = quiz.questions![index];
  const total = quiz.secondsPerQuestion * 1000;
  const small = useScreenSize().height < 720;
  const long = question.question.length > 95;
  const ring = small ? (long ? 56 : 68) : 92;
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
    <Stage
      world={WORLD}
      hud={<QuizHud quiz={quiz} index={index} />}
      backdrop={<PixDoek id="studio" maak={studio} px={3} />}
      panel={
        <View style={[styles.options, small && styles.optionsSmall]}>
          {question.options.map((option, choice) => (
            <Pressable
              key={choice}
              accessibilityRole="button"
              accessibilityLabel={option}
              disabled={busy}
              onPress={() => pick(choice)}
              style={styles.option}
            >
              {({ pressed }) => (
                <View style={[styles.optionFace, small && styles.optionFaceSmall, pressed && styles.optionPressed]}>
                  <View style={styles.letter}>
                    <Pix id="lettervak" maak={lettervak} px={2} style={styles.letterBlock} />
                    <Text style={styles.letterText}>{'ABCD'[choice]}</Text>
                  </View>
                  <Text style={[styles.optionText, option.length > 60 && styles.optionLong]}>{option}</Text>
                </View>
              )}
            </Pressable>
          ))}
        </View>
      }
    >
      <PixDoek id="publiek" maak={publiek} px={3} />
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.cardArea, { paddingTop: ring / 2 + 10, paddingBottom: small ? 40 : 74 }]} alwaysBounceVertical={false}>
        <View style={[styles.card, styles.cardQuestion, { paddingTop: ring / 2 + (small ? 6 : 14) }]}>
          <View style={[styles.ringSpot, { top: -ring / 2 }]}>
            <TimeRing fraction={left / total} seconds={seconds} size={ring} />
          </View>
          <Text style={styles.topic}>{question.topic}</Text>
          <QuestionText style={long && small ? styles.questionTight : long || small ? styles.questionLong : styles.question} text={question.question} />
          {error ? <InlineError>{error}</InlineError> : null}
        </View>
      </ScrollView>
    </Stage>
  );
}

/**
 * Na je antwoord. Juist is een groene kaart met een vinkje. Fout is rood: "Fout" bovenaan en jouw
 * antwoord met een kruisje. Wat het wel was, staat eronder in rustig blauw en zonder vinkje, want
 * groen op een fout antwoord las als "juist" (29 december 2026).
 */
function Feedback({ quiz, index, answer, onNext, last }: { quiz: AppQuiz; index: number; answer: AppQuizAnswer; onNext: () => void; last: boolean }) {
  const question = quiz.questions![index];
  const good = answer.correct;
  return (
    <Stage
      world={WORLD}
      hud={<QuizHud quiz={quiz} index={index} />}
      backdrop={<PixDoek id="studio" maak={studio} px={3} />}
      panel={<PlayButton label={last ? t('Bekijk je score', 'See your score') : t('Volgende vraag', 'Next question')} onPress={onNext} />}
    >
      <PixDoek id="publiek" maak={publiek} px={3} />
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.cardArea, styles.cardAreaFeedback]} alwaysBounceVertical={false}>
        <View style={[styles.card, styles.cardFeedback]}>
          <View style={[styles.verdictBand, { backgroundColor: good ? '#1C8A57' : '#C22B22' }]}>
            <Text style={styles.verdictText} accessibilityLiveRegion="polite">
              {good ? t('Juist!', 'Correct!') : answer.choice === -1 ? t('Te laat', 'Too late') : t('Fout', 'Wrong')}
            </Text>
          </View>
          <View pointerEvents="none" style={[styles.ringSpot, styles.markSpot]}>
            <Pix id={`merk:${good}`} maak={() => merk(good)} px={3} />
          </View>
          <QuestionText style={styles.asked} text={question.question} />
          {good ? (
            <Answer kind="good" text={question.options[answer.answer]} />
          ) : (
            <>
              {answer.choice >= 0 ? <Answer kind="bad" label={t('Jouw antwoord', 'Your answer')} text={question.options[answer.choice]} /> : null}
              <Answer kind="was" label={t('Het was', 'It was')} text={question.options[answer.answer]} />
            </>
          )}
          {answer.explanation ? <Text style={styles.why}>{answer.explanation}</Text> : null}
        </View>
      </ScrollView>
    </Stage>
  );
}

const ANSWER = {
  good: { Icon: Check, color: '#16663F', back: '#D8F3E3', ink: '#0F4A2D' },
  bad: { Icon: X, color: '#C22B22', back: '#FCE1DE', ink: '#7D1A13' },
  was: { Icon: ArrowRight, color: '#3A50C4', back: '#EBEEF9', ink: PLAY.onAccent },
};

function Answer({ kind, label, text }: { kind: keyof typeof ANSWER; label?: string; text: string }) {
  const { Icon, color, back, ink } = ANSWER[kind];
  return (
    <View style={[styles.answer, { backgroundColor: back }]} accessible accessibilityLabel={label ? `${label}: ${text}` : text}>
      <Icon size={22} color={color} strokeWidth={3.2} />
      <View style={styles.answerBody}>
        {label ? <Text style={[styles.answerLabel, { color }]}>{label}</Text> : null}
        <Text style={[styles.answerText, { color: ink }]}>{text}</Text>
      </View>
    </View>
  );
}

function Finished({ quiz, error, refreshControl }: { quiz: AppQuiz; error: string | null; refreshControl: React.ComponentProps<typeof HeadScroll>['refreshControl'] }) {
  const correct = quiz.mine?.correct ?? quiz.answers.filter((entry) => entry?.correct).length;
  const top = quiz.board[0]?.me === true && quiz.board.length > 1;
  return (
    <HeadScroll
      head={
        <GameHero game="quiz" small badge={top ? <Cup /> : null}>
          <View style={styles.center}>
            <Text style={styles.score}>
              {correct}
              <Text style={styles.scoreOf}>{` / ${quiz.questionCount}`}</Text>
            </Text>
            <Text accessibilityRole="header" style={styles.title}>
              {verdict(correct, quiz.questionCount)}
            </Text>
            <Text style={styles.body}>{t('Morgen staan er tien nieuwe klaar.', 'Ten new ones tomorrow.')}</Text>
          </View>
          {error ? <InlineError>{error}</InlineError> : null}
        </GameHero>
      }
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={refreshControl}
    >
      <View style={styles.section}>
        <SectionHeading>{t('Ranglijst van vandaag', "Today's leaderboard")}</SectionHeading>
        <Card>
          <Leaderboard
            board="quiz"
            rows={quiz.board}
            format={(row) => (row.seconds != null ? `${row.score}  ·  ${duration(row.seconds)}` : String(row.score))}
            empty={t('Nog niemand van je vrienden speelde vandaag.', 'None of your friends played today yet.')}
          />
        </Card>
      </View>
    </HeadScroll>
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

/** De wereld van de quiz, met een donkerder vloer onder de antwoorden. */
const WORLD = { ...WORLDS.quiz, floor: '#1B2A7A', ledge: '#4459CC' };

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  name: { fontFamily: FONTS.bold, fontSize: 32, lineHeight: 37, letterSpacing: -0.9, color: COLORS.strong },
  lead: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22, color: COLORS.muted },
  body: { fontFamily: FONTS.regular, fontSize: 16, lineHeight: 23, color: COLORS.body },
  center: { alignItems: 'center', gap: 2 },
  title: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 28, color: COLORS.strong, textAlign: 'center' },
  score: { fontFamily: FONTS.bold, fontSize: 84, lineHeight: 94, letterSpacing: -3, color: COLORS.strong },
  scoreOf: { fontFamily: FONTS.semibold, fontSize: 30, letterSpacing: 0, color: COLORS.muted },
  section: { gap: SPACING.sm },

  progress: { flex: 1, flexDirection: 'row', gap: 4 },
  dot: { flex: 1, height: 10, borderRadius: 5, backgroundColor: PLAY.hudTrack },
  dotGood: { backgroundColor: PLAY.good },
  dotBad: { backgroundColor: PLAY.bad },
  dotNow: { backgroundColor: PLAY.accent },

  // De kaart en de antwoorden zijn in elk thema dezelfde, zoals elk spel.
  scroll: { flex: 1 },
  cardArea: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 18, paddingBottom: 22 },
  cardAreaFeedback: { paddingTop: 50, paddingBottom: 60 },
  card: { borderRadius: 30, backgroundColor: '#FFFFFF', paddingHorizontal: 22, paddingBottom: 20, gap: 8, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 9px 0px rgba(14, 22, 74, 0.55)' },
  cardQuestion: { flexGrow: 1, maxHeight: 420, minHeight: 130 },
  cardFeedback: { gap: 12 },
  ringSpot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  markSpot: { top: -42 },
  verdictBand: { alignSelf: 'stretch', marginHorizontal: -22, marginBottom: 4, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingTop: 44, paddingBottom: 12, alignItems: 'center' },
  ring: { alignItems: 'center', justifyContent: 'center' },
  ringBlocks: { position: 'absolute' },
  seconds: { fontFamily: FONTS.bold, color: PLAY.onAccent, fontVariant: ['tabular-nums'] },
  secondsLow: { color: '#B42318' },
  topic: { fontFamily: FONTS.bold, fontSize: 15, color: '#3A50C4', textAlign: 'center' },
  question: { fontFamily: FONTS.bold, fontSize: 24, lineHeight: 31, letterSpacing: -0.4, color: PLAY.onAccent, textAlign: 'center' },
  questionLong: { fontFamily: FONTS.bold, fontSize: 19, lineHeight: 25, letterSpacing: -0.2, color: PLAY.onAccent, textAlign: 'center' },
  questionTight: { fontFamily: FONTS.bold, fontSize: 16.5, lineHeight: 21, color: PLAY.onAccent, textAlign: 'center' },
  options: { gap: 10 },
  optionsSmall: { gap: 8 },
  option: { borderRadius: 18, backgroundColor: '#A9B4DE' },
  optionFace: { minHeight: 60, marginBottom: 5, borderRadius: 18, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 8 },
  optionFaceSmall: { minHeight: 48, paddingVertical: 6 },
  optionPressed: { marginTop: 3, marginBottom: 2 },
  letter: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  letterBlock: { position: 'absolute' },
  letterText: { marginTop: -4, fontFamily: FONTS.bold, fontSize: 16, color: PLAY.onAccent },
  optionText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 17, lineHeight: 22, color: PLAY.onAccent },
  optionLong: { fontSize: 15.5, lineHeight: 20 },

  verdictText: { fontFamily: FONTS.bold, fontSize: 28, lineHeight: 33, color: '#FFFFFF' },
  asked: { fontFamily: FONTS.semibold, fontSize: 17, lineHeight: 23, color: '#34405E', textAlign: 'center' },
  answer: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11 },
  answerBody: { flex: 1 },
  answerLabel: { fontFamily: FONTS.semibold, fontSize: 13, lineHeight: 18 },
  answerText: { fontFamily: FONTS.bold, fontSize: 17, lineHeight: 22 },
  why: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 23, color: '#34405E' },
});
