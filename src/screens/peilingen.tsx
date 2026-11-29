import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ApiError } from '../api/client';
import type { AppPoll, AppPollQuestion } from '../api/contract';
import { answerPoll, fetchPolls } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { GlassScroll } from '../components/head';
import { Button, Card, Empty, ErrorState, Loading, StaleNotice } from '../components/ui';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/** Ruim genoeg voor een alinea; dezelfde grens als op de site (`MAX_OPEN_ANSWER_LENGTH`). */
const MAX_OPEN_ANSWER = 2000;

/**
 * Peilingen: je RiVers vragen je mening voor de POC.
 *
 * Wat op de homepage van de site in de POC-band staat, met dezelfde zinnen (die
 * komen vertaald van de server) en dezelfde regels: elke vraag mag je overslaan,
 * opnieuw versturen vervangt je vorige antwoord, en **je ziet geen tussenstand**.
 * Anoniem: de server bewaart bij een antwoord geen gebruiker.
 *
 * In Glas (eind november 2026) is een peiling die je nog niet beantwoordde een
 * kaart met een navy rand, en een gekozen antwoord navy. Versturen is enkel de
 * gele knop als er maar één open peiling is: bij twee zijn er twee hoofdacties,
 * en dan is geen van beide het.
 */
export default function PeilingenScreen() {
  const router = useTabRouter();
  const { locale, viewer } = useApp();
  const resource = useResource('peilingen', () => fetchPolls(locale), locale);

  const title = t('Peilingen', 'Polls');
  const subtitle = t('Je RiVers vragen je mening', 'Your study representatives want your opinion');

  if (!viewer) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
          <Text style={styles.body}>
            {t('Een peiling is voor de studenten van een richting, en welke richting jij volgt, staat in je account. Je antwoord blijft anoniem.', 'A poll is for the students of a programme, and which programme you follow is in your account. Your answer stays anonymous.')}
          </Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      </GlassScroll>
    );
  }

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (!resource.data) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        {resource.loading ? (
          <Loading label={t('Peilingen ophalen', 'Loading polls')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const { polls, missingProgramme } = resource.data;

  return (
    <GlassScroll
      title={title}
      subtitle={subtitle}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      contentContainerStyle={styles.content}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      {polls.length === 0 ? (
        missingProgramme ? (
          <Empty
            flush
            title={t('We weten je richting niet', 'We do not know your programme')}
            hint={t('Een peiling is voor de studenten van een richting. Vul je richting in bij je gegevens op vtk.be; daarna verschijnen hier de vragen van je RiVers.', 'A poll is for the students of a programme. Fill in your programme in your details on vtk.be; then the questions of your study representatives show up here.')}
          />
        ) : (
          <Empty
            flush
            title={t('Geen open peilingen', 'No open polls')}
            hint={t('Je RiVers vragen hier je mening voor de volgende POC. Er staat nu niets open.', 'Your study representatives ask your opinion here for the next POC. Nothing is open right now.')}
          />
        )
      ) : null}

      {polls.map((poll) => (
        <PollCard
          key={poll.id}
          poll={poll}
          prominent={polls.length === 1 && !poll.answered}
          onSaved={() => void resource.reload()}
        />
      ))}
    </GlassScroll>
  );
}

function PollCard({
  poll,
  prominent,
  onSaved,
}: {
  poll: AppPoll;
  /** Versturen is de hoofdactie van het scherm: de ene gele knop. */
  prominent: boolean;
  onSaved: () => void;
}) {
  // De antwoorden als strings, zoals het formulier op de site ze stuurt.
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(poll.answers).map(([id, answer]) => [
        id,
        answer.text ?? (answer.value === null ? '' : String(answer.value)),
      ]),
    ),
  );
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const set = (questionId: string, value: string) => {
    setSaved(false);
    setAnswers((current) => ({ ...current, [questionId]: value }));
  };

  const filled = Object.values(answers).some((value) => value.trim() !== '');

  const submit = async () => {
    setBusy(true);
    try {
      await answerPoll({ pollId: poll.id, answers });
      setSaved(true);
      onSaved();
    } catch (error) {
      Alert.alert(t('Niet verstuurd', 'Not sent'), pollErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card featured={!poll.answered}>
      <Text style={styles.kicker}>{poll.askedBy.toUpperCase()}</Text>
      <Text style={styles.pollTitle}>{poll.title}</Text>
      <Text style={styles.body}>{poll.lead}</Text>
      <Text style={styles.hint}>{poll.openUntil}</Text>

      <View style={styles.questions}>
        {poll.questions.map((question, index) => (
          <Question
            key={question.id}
            number={index + 1}
            question={question}
            value={answers[question.id] ?? ''}
            onChange={(value) => set(question.id, value)}
          />
        ))}
      </View>

      {saved ? (
        <Text style={styles.thanks}>{t('Bedankt, je antwoord is bewaard.', 'Thanks, your answer has been saved.')} {poll.thanks}</Text>
      ) : poll.answered ? (
        <Text style={styles.hint}>
          {t('Je antwoordde al. Pas gerust iets aan: opnieuw versturen vervangt je vorige antwoord.', 'You already answered. Feel free to change something: sending again replaces your previous answer.')}
        </Text>
      ) : null}

      <Button
        label={poll.answered || saved ? t('Antwoord aanpassen', 'Update answer') : t('Versturen', 'Send')}
        variant={prominent && !saved ? 'prominent' : 'primary'}
        busy={busy}
        disabled={!filled}
        onPress={() => void submit()}
      />
      <Text style={styles.hint}>{poll.anonymous}</Text>
    </Card>
  );
}

function Question({
  number,
  question,
  value,
  onChange,
}: {
  number: number;
  question: AppPollQuestion;
  value: string;
  onChange: (value: string) => void;
}) {
  // Nog eens tikken op je keuze haalt ze weg: een vraag overslaan mag.
  const toggle = (next: string) => onChange(value === next ? '' : next);

  return (
    <View style={styles.question}>
      <Text style={styles.questionText}>
        {number}. {question.text}
      </Text>

      {question.kind === 'YES_NO' ? (
        <View style={styles.choices}>
          <Choice label={t('Ja', 'Yes')} selected={value === '1'} onPress={() => toggle('1')} />
          <Choice label={t('Nee', 'No')} selected={value === '0'} onPress={() => toggle('0')} />
        </View>
      ) : question.kind === 'SCORE' ? (
        <>
          <View style={styles.choices}>
            {[1, 2, 3, 4, 5].map((score) => (
              <Choice
                key={score}
                label={String(score)}
                selected={value === String(score)}
                onPress={() => toggle(String(score))}
                square
              />
            ))}
          </View>
          {question.low || question.high ? (
            <View style={styles.scale}>
              <Text style={styles.hint}>{question.low ? `1 = ${question.low}` : ''}</Text>
              <Text style={styles.hint}>{question.high ? `5 = ${question.high}` : ''}</Text>
            </View>
          ) : null}
        </>
      ) : (
        <TextInput
          value={value}
          onChangeText={onChange}
          multiline
          maxLength={MAX_OPEN_ANSWER}
          style={styles.input}
          placeholder={t('Je antwoord (mag leeg blijven)', 'Your answer (optional)')}
          placeholderTextColor={COLORS.muted}
          accessibilityLabel={question.text}
        />
      )}
    </View>
  );
}

/** Een antwoord: een navy waas, en navy met wit wanneer het gekozen is. */
function Choice({
  label,
  selected,
  onPress,
  square = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  square?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        square && styles.choiceSquare,
        selected && styles.choiceSelected,
        pressed && styles.choicePressed,
      ]}
    >
      <Text style={[styles.choiceLabel, selected && styles.choiceLabelSelected]} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
    </Pressable>
  );
}

/** De melding bij een geweigerd antwoord; de codes komen van `submitPollAnswers`. */
function pollErrorText(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return t('Geen verbinding met vtk.be. Probeer het straks opnieuw.', 'No connection to vtk.be. Try again later.');
  }
  switch (error.code) {
    case 'POLL_CLOSED':
      return t('Deze peiling is intussen gesloten.', 'This poll has closed in the meantime.');
    case 'POLL_NOT_YOURS':
      return t('Deze peiling is voor een andere richting of fase dan de jouwe.', 'This poll is for another programme or phase than yours.');
    case 'POLL_TOO_LONG':
      return t('Een open antwoord is te lang. Hou het onder de 2000 tekens.', 'An open answer is too long. Keep it under 2000 characters.');
    case 'POLL_EMPTY':
      return t('Beantwoord minstens één vraag.', 'Answer at least one question.');
    case 'POLL_INVALID':
      return t('Een van de antwoorden klopt niet. Trek het scherm omlaag om te vernieuwen.', 'One of the answers is not right. Pull the screen down to refresh.');
    default:
      return error.message;
  }
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  title: { ...TYPE.headline, color: COLORS.ink },
  pollTitle: { ...TYPE.title3, color: COLORS.ink },
  body: { ...TYPE.bodyText, color: COLORS.body },
  hint: { ...TYPE.footnote, color: COLORS.muted },
  kicker: { ...TYPE.footnote, fontFamily: FONTS.semibold, letterSpacing: 0.4, color: COLORS.muted },
  thanks: { ...TYPE.bodyText, color: COLORS.ink },
  questions: { gap: SPACING.lg, marginVertical: SPACING.sm },
  question: { gap: SPACING.sm },
  questionText: { ...TYPE.headline, color: COLORS.ink },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  choice: {
    minHeight: 44,
    minWidth: 64,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
  choiceSquare: { minWidth: 44, paddingHorizontal: SPACING.md },
  choiceSelected: { backgroundColor: COLORS.selected },
  choicePressed: { opacity: 0.7 },
  choiceLabel: { ...TYPE.subhead, fontFamily: FONTS.medium, color: COLORS.strong },
  choiceLabelSelected: { fontFamily: FONTS.semibold, color: COLORS.onSelected },
  scale: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.md },
  input: {
    ...TYPE.bodyText,
    color: COLORS.ink,
    borderRadius: 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    backgroundColor: COLORS.surface,
    minHeight: 96,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
  },
});
