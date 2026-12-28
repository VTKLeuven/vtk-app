import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Check, ChevronDown, ChevronUp, Hourglass } from 'lucide-react-native';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ApiError } from '../../api/client';
import {
  STUDY_EXAM_QUESTION_MAX,
  type AppStudyExamRecall,
  type AppStudyExamRecallResult,
  type AppStudyExamsSoon,
  type AppStudyMemberState,
} from '../../api/contract';
import { fetchExamRecall, sendExamRecall } from '../../api/endpoints';
import { cachedResource, publishResource, useResource } from '../../api/useResource';
import { useStudyOverview } from '../../blokken/keepAlive';
import { HeadScroll } from '../../components/HeadScroll';
import { SearchField } from '../../components/SearchField';
import { YellowHead } from '../../components/YellowHead';
import { BakstenenStapel } from '../../components/studies/BakstenenStapel';
import { useCourseSearch } from '../../components/studies/BurgieclanView';
import { Coins } from '../../components/studies/blokArt';
import { Button, Card, CardList, ErrorState, InlineError, Loading } from '../../components/ui';
import { checkQuestions, clearDraft, readDraft, recallProblem, saveDraft, withEmptyLast, type Draft } from '../../examRecall';
import { shortTime } from '../../exams';
import { t } from '../../i18n';
import { useScreenSize } from '../../layout';
import { useTabRouter } from '../../navigation';
import { shortDay } from '../../planning/grid';
import { useApp } from '../../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';

type Sent = AppStudyExamRecallResult & {
  subject: string;
  /** Wat er nu bij kwam. */
  bricks: number;
  /** Bij `waiting`: komen er nog bakstenen? */
  promised: boolean;
};

/** Zoveel vragen van anderen zie je meteen; de rest achter een tik. */
const OTHERS_SHOWN = 3;

/**
 * "Wat vroegen ze?" (december 2026): een uur na je examen typ je wat je nog weet. Een veld per
 * vraag, het volgende komt vanzelf, en een knop. Ze komen bij de examenvragen van dat vak op
 * Burgieclan. Bewust geen stappen, keuzes of uitleg vooraf: wie net buiten komt, is hier in een
 * minuut klaar.
 *
 * Wat je typt, staat bij elke toets op het toestel (`saveDraft`), dus weggaan of geen netwerk
 * kost niets. Is Burgieclan even weg, dan houdt vtk.be de vragen bij (`waiting`).
 */
export default function ExamenvragenScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { locale, viewer } = useApp();
  const router = useTabRouter();
  const [draft, setDraft] = useState<Draft>(() => readDraft(id));
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** Velden die bij het versturen te kort waren; een veld dat je aanpast, valt er weer uit. */
  const [short, setShort] = useState<number[]>([]);
  const [done, setDone] = useState<Sent | null>(null);
  const courseId = draft.course?.id ?? null;
  const resource = useResource<AppStudyExamRecall>(
    `examenvragen:${id}:${courseId ?? ''}`,
    () => fetchExamRecall(id, courseId, locale),
    `${id}:${courseId}:${locale}`,
    Boolean(viewer),
  );
  const overview = useStudyOverview(viewer?.id);
  const you = useMemo(
    () => overview.data?.groups.flatMap((group) => group.members).find((member) => member.isYou) ?? null,
    [overview.data],
  );

  const data = resource.data;
  // Zonder netwerk en zonder cache weet Home het vak meestal nog; typen kan dan gewoon.
  const cached = useMemo(
    () => cachedResource<AppStudyExamsSoon>('studeren-examens', locale)?.recall?.find((entry) => entry.id === id) ?? null,
    [id, locale],
  );
  const exam = data?.exam ?? cached;
  const head = <YellowHead title={t('Wat vroegen ze?', 'What did they ask?')} back />;

  const update = (next: Draft) => {
    setDraft(next);
    saveDraft(id, next);
  };

  if (done) return <Thanks head={head} result={done} you={you} onClose={() => router.back()} />;

  if (!viewer) {
    return (
      <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.body}>{t('Log in om je vragen door te geven.', 'Log in to pass on your questions.')}</Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      </HeadScroll>
    );
  }

  // Een storing van de site is geen weigering: met wat Home nog wist, kan je gewoon typen.
  const refused = resource.error instanceof ApiError && resource.error.status < 500;
  if (!exam || refused || data?.state === 'early' || data?.state === 'closed') {
    return (
      <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content}>
        {resource.loading && !refused ? (
          <Loading />
        ) : data?.state === 'early' ? (
          <Card>
            <Text style={styles.subject}>{data.exam.subject}</Text>
            <Text style={styles.body}>
              {t('Je examen is nog bezig. Kom daarna terug, dan staat dit voor je klaar. Succes!', 'Your exam is still going. Come back afterwards and this will be ready for you. Good luck!')}
            </Text>
          </Card>
        ) : data?.state === 'closed' ? (
          <Card>
            <Text style={styles.subject}>{data.exam.subject}</Text>
            <Text style={styles.body}>
              {t('Dit kan tot een week na je examen. Op Burgieclan zelf kan je er nog bij schrijven.', 'You can do this until a week after your exam. On Burgieclan itself you can still add to it.')}
            </Text>
          </Card>
        ) : (
          <ErrorState
            message={recallProblem(resource.error)}
            onRetry={() => void resource.refresh()}
          />
        )}
      </HeadScroll>
    );
  }

  const { filled } = checkQuestions(draft.questions);
  const needsCourse = data !== null && data.courseId === null;
  const typed = (index: number, text: string) => {
    const questions = draft.questions.map((entry, at) => (at === index ? text : entry));
    // Het volgende veld komt zodra je in het laatste begint; lege velden verdwijnen pas als je weggaat.
    const last = questions[questions.length - 1];
    update({ ...draft, questions: last.trim() !== '' ? withEmptyLastKeepingOrder(questions) : questions });
    setShort((previous) => previous.filter((at) => at !== index));
    setProblem(null);
  };

  const send = async () => {
    if (sending) return;
    const tidy = withEmptyLast(draft.questions);
    const check = checkQuestions(tidy);
    update({ ...draft, questions: tidy });
    setShort(check.short);
    if (check.short.length > 0) return;
    setProblem(null);
    setSending(true);
    try {
      const result = await sendExamRecall(id, { questions: check.filled, ...(courseId === null ? {} : { courseId }) }, locale);
      clearDraft(id);
      // De regel op Home hoeft niet op de volgende ophaling te wachten.
      const soon = cachedResource<AppStudyExamsSoon>('studeren-examens', locale);
      if (soon?.recall) {
        publishResource(`studeren-examens:${locale}`, { ...soon, recall: soon.recall.filter((entry) => entry.id !== id) });
      }
      setDone({
        ...result,
        subject: exam.subject,
        // `coins` is wat je voor dit examen kreeg; stuur je er later nog een bij, dan is dat van toen.
        bricks: Math.max(0, result.coins - (data?.earned ?? 0)),
        promised: exam.coins > 0,
      });
    } catch (error) {
      setProblem(recallProblem(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <HeadScroll
      head={head}
      style={styles.root}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View style={styles.intro}>
        <View style={styles.introText}>
          <Text accessibilityRole="header" style={styles.subject}>
            {exam.subject}
          </Text>
          <Text style={styles.small}>{exam.time ? `${shortDay(exam.date)}, ${shortTime(exam.time)}` : shortDay(exam.date)}</Text>
          <Text style={styles.introBody}>
            {data?.state === 'sent'
              ? t('Je vragen staan erbij. Weet je er nog een?', 'Your questions are in. Do you remember another one?')
              : t('Typ wat je nog weet. Een halve vraag helpt ook.', 'Type what you still remember. Half a question helps too.')}
          </Text>
        </View>
        {exam.coins > 0 ? <Coins amount={exam.coins} prefix="+" size={34} color={COLORS.strong} /> : null}
      </View>

      {data?.state === 'waiting' ? (
        <View style={styles.waiting}>
          <Hourglass color={COLORS.lowInk} size={18} />
          <Text style={styles.waitingText}>
            {t('Je vorige vragen zijn onderweg naar Burgieclan. Je hoeft niets te doen.', 'Your earlier questions are on their way to Burgieclan. You do not have to do anything.')}
          </Text>
        </View>
      ) : null}

      {needsCourse || draft.course ? (
        <CoursePicker chosen={draft.course} onChoose={(course) => update({ ...draft, course })} />
      ) : null}

      {data?.others && data.others.total > 0 ? <Others questions={data.others.questions} total={data.others.total} /> : null}

      <View style={styles.fields}>
        {draft.questions.map((text, index) => (
          <Question
            key={index}
            number={index + 1}
            value={text}
            short={short.includes(index)}
            onChange={(next) => typed(index, next)}
          />
        ))}
      </View>

      {problem ? <InlineError>{problem}</InlineError> : null}
      <Button
        label={t('Verstuur', 'Send')}
        busy={sending}
        disabled={filled.length === 0 || (needsCourse && !draft.course)}
        onPress={() => void send()}
      />
      <Text style={styles.note}>
        {t(
          'Iedereen ziet ze bij het vak op Burgieclan, zonder je naam. Een formule zet je tussen dollartekens: $x^2$.',
          'Everyone sees them with the course on Burgieclan, without your name. Put a formula between dollar signs: $x^2$.',
        )}
      </Text>
    </HeadScroll>
  );
}

/** Zet er een leeg veld achter zonder de velden ervoor te verplaatsen, want daar typ je misschien in. */
function withEmptyLastKeepingOrder(questions: string[]): string[] {
  const filled = questions.filter((text) => text.trim() !== '').length;
  return withEmptyLast(questions).length > filled ? [...questions, ''] : questions;
}

function Question({ number, value, short, onChange }: { number: number; value: string; short: boolean; onChange: (text: string) => void }) {
  const [focused, setFocused] = useState(false);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  // Op een telefoon groeit een veld met meer regels vanzelf; een textarea in de browser niet.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const area = input.current as unknown as HTMLTextAreaElement | null;
    if (!area) return;
    area.style.height = '0px';
    area.style.height = `${Math.max(24, area.scrollHeight)}px`;
  }, [value]);
  const label = t(`Vraag ${number}`, `Question ${number}`);
  return (
    <Pressable
      // De hele kaart is het veld: naast de tekst tikken, zet je er ook in.
      accessible={false}
      onPress={() => input.current?.focus()}
      style={[styles.field, focused && styles.fieldFocused, short && styles.fieldShort]}
    >
      <Text style={[styles.number, value.trim() === '' && styles.numberEmpty]}>{number}</Text>
      <View style={styles.flex}>
        <TextInput
          ref={input}
          value={value}
          onChangeText={onChange}
          multiline
          scrollEnabled={false}
          maxLength={STUDY_EXAM_QUESTION_MAX}
          placeholder={number === 1 ? t('Welke vraag weet je nog?', 'Which question do you remember?') : t('Nog een vraag', 'Another question')}
          placeholderTextColor={COLORS.muted}
          accessibilityLabel={short ? t(`${label}, nog te kort`, `${label}, still too short`) : label}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
        {short ? (
          <Text style={styles.shortText}>
            {t('Schrijf dit wat voller uit, zodat een ander weet wat er gevraagd werd.', 'Write this out a bit more, so someone else knows what was asked.')}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Wat er al staat, zodat niet iedereen hetzelfde typt: drie regels, en de rest achter een tik. */
function Others({ questions, total }: { questions: string[]; total: number }) {
  const [open, setOpen] = useState(false);
  const shown = open ? questions : questions.slice(0, OTHERS_SHOWN);
  const more = questions.length > OTHERS_SHOWN || questions.some((text) => text.length > 60);
  const Arrow = open ? ChevronUp : ChevronDown;
  return (
    <Pressable
      accessibilityRole={more ? 'button' : undefined}
      accessibilityState={more ? { expanded: open } : undefined}
      disabled={!more}
      onPress={() => setOpen(!open)}
      style={styles.others}
    >
      <View style={styles.othersHead}>
        <Text style={styles.othersTitle}>
          {total === 1 ? t('Er staat al 1 vraag', '1 question is already in') : t(`Er staan al ${total} vragen`, `${total} questions are already in`)}
        </Text>
        {more ? <Arrow color={COLORS.muted} size={18} /> : null}
      </View>
      {shown.map((text, index) => (
        <Text key={index} style={styles.other} numberOfLines={open ? undefined : 1}>
          {text}
        </Text>
      ))}
    </Pressable>
  );
}

/** Enkel bij een vak dat je zelf intypte in je planning: welk is het op Burgieclan? */
function CoursePicker({ chosen, onChoose }: { chosen: Draft['course']; onChoose: (course: Draft['course']) => void }) {
  const [query, setQuery] = useState('');
  const search = useCourseSearch(query);
  if (chosen) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Vak: ${chosen.name}. Tik om te wijzigen`, `Course: ${chosen.name}. Tap to change`)}
        onPress={() => onChoose(null)}
        style={({ pressed }) => [styles.chosen, pressed && styles.pressed]}
      >
        <Check color={COLORS.okInk} size={18} />
        <Text style={styles.chosenText} numberOfLines={2}>
          {chosen.name}
        </Text>
        <Text style={styles.small}>{t('Wijzig', 'Change')}</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.picker}>
      <Text style={styles.pickerTitle}>{t('Welk vak is dit op Burgieclan?', 'Which course is this on Burgieclan?')}</Text>
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={t('Zoek op naam of code', 'Search by name or code')}
        label={t('Vakken zoeken', 'Search courses')}
        style={styles.search}
      />
      {query.trim().length < 2 ? null : search.loading && search.courses.length === 0 ? (
        <ActivityIndicator color={COLORS.strong} />
      ) : search.error ? (
        <Text style={styles.small}>{search.error}</Text>
      ) : search.courses.length === 0 ? (
        <Text style={styles.small}>{t('Geen vak gevonden.', 'No course found.')}</Text>
      ) : (
        <CardList>
          {search.courses.slice(0, 6).map((course) => (
            <Pressable
              key={course.id}
              accessibilityRole="button"
              onPress={() => onChoose({ id: course.id, name: course.name })}
              style={({ pressed }) => [styles.courseRow, pressed && styles.pressed]}
            >
              <Text style={styles.courseName}>{course.name}</Text>
              <Text style={styles.small}>{course.code}</Text>
            </Pressable>
          ))}
        </CardList>
      )}
    </View>
  );
}

/** Na het versturen: je bakstenen, of de belofte dat ze volgen. */
function Thanks({
  head,
  result,
  you,
  onClose,
}: {
  head: React.ReactElement;
  result: Sent;
  you: AppStudyMemberState | null;
  onClose: () => void;
}) {
  const { width, height } = useScreenSize();
  // Op een kleine telefoon een kleiner muurtje, zodat Klaar meteen in beeld staat.
  const small = height < 740;
  const waiting = result.state === 'waiting';
  const count = result.count;
  return (
    <HeadScroll head={head} style={styles.root} contentContainerStyle={[styles.thanks, small && styles.thanksSmall]}>
      {waiting ? (
        <View style={styles.round}>
          <Hourglass color={COLORS.strong} size={34} />
        </View>
      ) : result.bricks > 0 ? (
        <BakstenenStapel amount={result.bricks} you={you} width={Math.min(small ? 176 : 260, width - SPACING.lg * 4)} />
      ) : (
        <View style={styles.round}>
          <Check color={COLORS.strong} size={38} />
        </View>
      )}
      <View style={styles.thanksText}>
        <Text accessibilityRole="header" style={styles.thanksTitle}>
          {waiting ? t('We houden ze bij', 'We are keeping them') : t('Bedankt!', 'Thank you!')}
        </Text>
        <Text style={styles.thanksBody}>
          {waiting
            ? result.promised
              ? t(
                  'Burgieclan is even niet bereikbaar. Je vragen gaan er vanzelf naartoe, en dan krijg je je bakstenen.',
                  'Burgieclan cannot be reached right now. Your questions will go there by themselves, and then you get your bricks.',
                )
              : t(
                  'Burgieclan is even niet bereikbaar. Je vragen gaan er vanzelf naartoe.',
                  'Burgieclan cannot be reached right now. Your questions will go there by themselves.',
                )
            : count === 1
              ? t(`Je vraag staat nu bij ${result.subject}. Volgend jaar is iemand je dankbaar.`, `Your question is now with ${result.subject}. Someone will thank you next year.`)
              : t(`Je ${count} vragen staan nu bij ${result.subject}. Volgend jaar is iemand je dankbaar.`, `Your ${count} questions are now with ${result.subject}. Someone will thank you next year.`)}
        </Text>
      </View>
      <View style={styles.thanksButtons}>
        <Button label={t('Klaar', 'Done')} onPress={onClose} />
        {result.url ? (
          <Button
            label={t('Bekijk ze op Burgieclan', 'See them on Burgieclan')}
            variant="ghost"
            onPress={() => void WebBrowser.openBrowserAsync(result.url as string)}
          />
        ) : null}
      </View>
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, paddingTop: SPACING.xl, gap: SPACING.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  flex: { flex: 1, minWidth: 0 },
  intro: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md },
  introText: { flex: 1, minWidth: 0, gap: 4 },
  subject: { fontFamily: FONTS.semibold, fontSize: 22, lineHeight: 27, letterSpacing: -0.5, color: COLORS.strong },
  body: { ...TYPE.body, color: COLORS.body },
  introBody: { ...TYPE.body, color: COLORS.body, marginTop: 6 },
  small: { ...TYPE.small, color: COLORS.muted },
  note: { ...TYPE.small, color: COLORS.muted, textAlign: 'center' },
  waiting: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'center', backgroundColor: COLORS.lowBg, borderRadius: RADIUS.md, padding: SPACING.md },
  waitingText: { ...TYPE.small, color: COLORS.lowInk, flex: 1 },

  fields: { gap: SPACING.sm },
  field: {
    flexDirection: 'row',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingHorizontal: SPACING.md,
    paddingVertical: 14,
  },
  fieldFocused: { borderColor: COLORS.strong },
  fieldShort: { borderColor: COLORS.dangerLine },
  number: {
    width: 26,
    height: 26,
    borderRadius: 13,
    lineHeight: 26,
    textAlign: 'center',
    overflow: 'hidden',
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.onYellow,
    backgroundColor: COLORS.yellow,
  },
  numberEmpty: { color: COLORS.muted, backgroundColor: COLORS.wash },
  input: {
    fontFamily: FONTS.regular,
    fontSize: 16,
    lineHeight: 23,
    color: COLORS.ink,
    padding: 0,
    paddingTop: 1,
    minHeight: 24,
    textAlignVertical: 'top',
    // De rand van de kaart zegt al waar je zit; de browser tekent er anders een tweede bij.
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none', resize: 'none' } as object) : null),
  },
  shortText: { ...TYPE.small, color: COLORS.dangerInk, marginTop: 6 },

  others: { backgroundColor: COLORS.wash, borderRadius: 20, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, gap: 6 },
  othersHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  othersTitle: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 20, color: COLORS.ink },
  other: { ...TYPE.small, color: COLORS.body },

  picker: { gap: SPACING.sm },
  pickerTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  search: { margin: 0 },
  courseRow: { paddingVertical: SPACING.md, gap: 2 },
  courseName: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.lg,
    minHeight: 48,
  },
  chosenText: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink, flex: 1 },
  pressed: { opacity: 0.7 },

  thanks: { padding: SPACING.lg, paddingTop: SPACING.xl, gap: SPACING.xl, alignItems: 'center', width: '100%', maxWidth: 480, alignSelf: 'center' },
  thanksSmall: { paddingTop: SPACING.sm, gap: SPACING.md },
  thanksText: { gap: SPACING.sm, alignItems: 'center' },
  thanksTitle: { fontFamily: FONTS.semibold, fontSize: 24, lineHeight: 30, letterSpacing: -0.6, color: COLORS.strong, textAlign: 'center' },
  thanksBody: { ...TYPE.body, color: COLORS.body, textAlign: 'center' },
  thanksButtons: { alignSelf: 'stretch', gap: SPACING.sm },
  round: { width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.wash, alignItems: 'center', justifyContent: 'center', marginTop: SPACING.xl },
});
