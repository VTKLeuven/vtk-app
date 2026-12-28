import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Check, ChevronDown, ChevronUp, Hourglass } from 'lucide-react-native';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ApiError } from '../../api/client';
import {
  type AppStudyExamRecall,
  type AppStudyExamRecallResult,
  type AppStudyExamsSoon,
  type AppStudyMemberState,
} from '../../api/contract';
import { fetchExamRecall, sendExamRecall } from '../../api/endpoints';
import { cachedResource, useResource } from '../../api/useResource';
import { useStudyOverview } from '../../blokken/keepAlive';
import { HeadScroll } from '../../components/HeadScroll';
import { SearchField } from '../../components/SearchField';
import { YellowHead } from '../../components/YellowHead';
import { BakstenenStapel } from '../../components/studies/BakstenenStapel';
import { useCourseSearch } from '../../components/studies/BurgieclanView';
import { Coins } from '../../components/studies/blokArt';
import { Button, Card, CardList, ErrorState, InlineError, Loading } from '../../components/ui';
import {
  checkQuestions,
  clearDraft,
  dismissRecall,
  dropFromHome,
  readDraft,
  recallProblem,
  REFUSED,
  saveDraft,
  tooLong,
  withEmptyLast,
  type Draft,
} from '../../examRecall';
import { shortTime } from '../../exams';
import { formulaText } from '../../formulaText';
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
};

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
  /** Velden die bij het versturen niets zeiden; een veld dat je aanpast, valt er weer uit. */
  const [empty, setEmpty] = useState<number[]>([]);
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
  if (!exam || refused || data?.state === 'early' || data?.state === 'closed' || data?.state === 'refused') {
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
        ) : data?.state === 'refused' ? (
          <Card>
            <Text style={styles.subject}>{data.exam.subject}</Text>
            <Text style={styles.body}>{REFUSED}</Text>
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
    setEmpty((previous) => previous.filter((at) => at !== index));
    setProblem(null);
  };

  const send = async () => {
    if (sending) return;
    const tidy = withEmptyLast(draft.questions);
    const check = checkQuestions(tidy);
    update({ ...draft, questions: tidy });
    setEmpty(check.empty);
    if (check.empty.length > 0 || check.filled.some(tooLong)) return;
    setProblem(null);
    setSending(true);
    try {
      const result = await sendExamRecall(id, { questions: check.filled, ...(courseId === null ? {} : { courseId }) }, locale);
      clearDraft(id);
      dropFromHome(id, locale);
      setDone({
        ...result,
        subject: exam.subject,
        // `coins` is wat je voor dit examen kreeg; stuur je er later nog een bij, dan is dat van toen.
        bricks: Math.max(0, result.coins - (data?.earned ?? 0)),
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

      <View style={styles.fields}>
        {draft.questions.map((text, index) => (
          <Question
            key={index}
            number={index + 1}
            value={text}
            empty={empty.includes(index)}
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
      {data?.state !== 'sent' && data?.state !== 'waiting' && filled.length === 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            dismissRecall(exam);
            dropFromHome(id, locale);
            router.back();
          }}
          style={({ pressed }) => [styles.nothing, pressed && styles.pressed]}
        >
          <Text style={styles.nothingText}>{t('Ik weet niets meer', 'I do not remember anything')}</Text>
        </Pressable>
      ) : null}
      {data?.others && data.others.total > 0 ? <Others questions={data.others.questions} total={data.others.total} /> : null}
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

function Question({ number, value, empty, onChange }: { number: number; value: string; empty: boolean; onChange: (text: string) => void }) {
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
  // Te lang zeggen we terwijl je typt of plakt; afkappen zou stil je tekst weggooien.
  const over = tooLong(value);
  const wrong = over
    ? t(`${over} ${over === 1 ? 'teken' : 'tekens'} te lang. Splits dit in twee vragen.`, `${over} ${over === 1 ? 'character' : 'characters'} too long. Split this in two questions.`)
    : empty
      ? t('Hier kan een ander niets mee. Typ wat er gevraagd werd, of laat dit leeg.', 'This does not help anyone else. Type what was asked, or leave this empty.')
      : null;
  return (
    <Pressable
      // De hele kaart is het veld: naast de tekst tikken, zet je er ook in.
      accessible={false}
      onPress={() => input.current?.focus()}
      style={[styles.field, focused && styles.fieldFocused, wrong !== null && styles.fieldWrong]}
    >
      <Text style={[styles.number, value.trim() === '' && styles.numberEmpty]}>{number}</Text>
      <View style={styles.flex}>
        <TextInput
          ref={input}
          value={value}
          onChangeText={onChange}
          multiline
          scrollEnabled={false}
          placeholder={number === 1 ? t('Welke vraag weet je nog?', 'Which question do you remember?') : t('Nog een vraag', 'Another question')}
          placeholderTextColor={COLORS.muted}
          accessibilityLabel={wrong ? `${label}. ${wrong}` : label}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={styles.input}
        />
        {wrong ? (
          <Text accessibilityLiveRegion="polite" style={styles.wrongText}>
            {wrong}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Wat er al staat, onder de velden en dicht: eerst typ je zelf, dan kan je kijken wat er nog ontbreekt. */
function Others({ questions, total }: { questions: string[]; total: number }) {
  const [open, setOpen] = useState(false);
  const Arrow = open ? ChevronUp : ChevronDown;
  return (
    <View style={styles.others}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.othersHead, pressed && styles.pressed]}
      >
        <Text style={styles.othersTitle}>
          {total === 1 ? t('Er staat al 1 vraag', '1 question is already in') : t(`Er staan al ${total} vragen`, `${total} questions are already in`)}
        </Text>
        <Arrow color={COLORS.muted} size={18} />
      </Pressable>
      {open
        ? questions.map((text, index) => (
            <Text key={index} style={[styles.other, index > 0 && styles.otherNext]}>
              {formulaText(text)}
            </Text>
          ))
        : null}
    </View>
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
  const { count, bricks } = result;
  const title = waiting ? t('We houden ze bij', 'We are keeping them') : t('Bedankt!', 'Thank you!');
  const body = waiting
    ? `${t(
        'Burgieclan is even niet bereikbaar. We proberen het vanzelf opnieuw.',
        'Burgieclan cannot be reached right now. We will try again by ourselves.',
      )} ${
        result.coming > 0
          ? t(`Lukt het, dan krijg je ${result.coming} bakstenen. Lukt het niet, dan zeggen we het op Home.`, `If it works, you get ${result.coming} bricks. If not, we will tell you on Home.`)
          : t('Lukt het niet, dan zeggen we het op Home.', 'If it does not work, we will tell you on Home.')
      }`
    : count === 1
      ? t(`Je vraag staat nu bij ${result.subject}. Volgend jaar is iemand je dankbaar.`, `Your question is now with ${result.subject}. Someone will thank you next year.`)
      : t(`Je ${count} vragen staan nu bij ${result.subject}. Volgend jaar is iemand je dankbaar.`, `Your ${count} questions are now with ${result.subject}. Someone will thank you next year.`);
  return (
    <HeadScroll head={head} style={styles.root} contentContainerStyle={[styles.thanks, small && styles.thanksSmall]}>
      <Announce text={`${title}${waiting ? '.' : ''} ${!waiting && bricks > 0 ? t(`Je kreeg ${bricks} bakstenen. `, `You got ${bricks} bricks. `) : ''}${body}`} />
      {waiting ? (
        <View style={styles.round}>
          <Hourglass color={COLORS.strong} size={34} />
        </View>
      ) : bricks > 0 ? (
        <BakstenenStapel amount={bricks} you={you} width={Math.min(small ? 176 : 260, width - SPACING.lg * 4)} />
      ) : (
        <View style={styles.round}>
          <Check color={COLORS.strong} size={38} />
        </View>
      )}
      <View style={styles.thanksText}>
        <Text accessibilityRole="header" style={styles.thanksTitle}>
          {title}
        </Text>
        <Text style={styles.thanksBody}>{body}</Text>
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

/**
 * Het scherm verandert zonder dat je ergens naartoe gaat, dus een schermlezer zegt uit zichzelf
 * niets. Even wachten: het toetsenbord dat dichtgaat, praat er anders over. In de browser bestaat
 * `announceForAccessibility` niet en leest hij een onzichtbare regel die er later bij komt.
 */
function Announce({ text }: { text: string }) {
  const [said, setSaid] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => {
      if (Platform.OS === 'web') setSaid(text);
      else AccessibilityInfo.announceForAccessibility(text);
    }, 600);
    return () => clearTimeout(timer);
  }, [text]);
  return Platform.OS === 'web' ? (
    <Text accessibilityLiveRegion="polite" style={styles.unseen}>
      {said}
    </Text>
  ) : null;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  unseen: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  nothing: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: SPACING.lg },
  nothingText: { ...TYPE.body, color: COLORS.muted, textDecorationLine: 'underline' },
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
  fieldWrong: { borderColor: COLORS.dangerLine },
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
  wrongText: { ...TYPE.small, color: COLORS.dangerInk, marginTop: 6 },

  others: { backgroundColor: COLORS.wash, borderRadius: 20, paddingHorizontal: SPACING.lg, paddingVertical: 6, overflow: 'hidden' },
  othersHead: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  othersTitle: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 20, color: COLORS.ink },
  other: { ...TYPE.small, color: COLORS.body, paddingVertical: 8 },
  otherNext: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },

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
