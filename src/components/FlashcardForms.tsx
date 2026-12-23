import { useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';

import { fetchPlanning } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { subjectSections } from '../blokken/subjects';
import { addCards, ANSWER_LENGTH, deckAsText, NAME_LENGTH, parseCards, QUESTION_LENGTH, type CardText, type Deck } from '../flashcards';
import { t } from '../i18n';
import { nowInLeuven } from '../planning/now';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { Sheet } from './planning/PlanningSheets';
import { Button } from './ui';

export const cardCount = (count: number) => (count === 1 ? t('1 kaart', '1 card') : t(`${count} kaarten`, `${count} cards`));

/** De naam van een stapel en bij welk vak ze hoort; de vakken komen uit je lessenrooster. */
export function DeckSheet({
  deck,
  subject: initial = '',
  onSave,
  onClose,
  children,
}: {
  deck?: Deck;
  subject?: string;
  onSave: (name: string, subject: string) => void;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const { viewer, locale } = useApp();
  const planning = useResource('planning', () => fetchPlanning(locale), locale, viewer !== null).data;
  const [name, setName] = useState(deck?.name ?? initial);
  const [subject, setSubject] = useState(deck?.subject ?? initial);
  const known = subjectSections(planning, [], nowInLeuven().date).flatMap((section) => section.subjects);
  // Een vak dat (niet meer) in je rooster staat, blijft een keuze.
  const subjects = subject && !known.includes(subject) ? [subject, ...known] : known;
  return (
    <Sheet visible title={deck ? t('Stapel wijzigen', 'Edit deck') : t('Nieuwe stapel', 'New deck')} onClose={onClose}>
      <View style={styles.form}>
        <Field label={t('Naam', 'Name')} value={name} onChange={setName} maxLength={NAME_LENGTH} placeholder={t('Bijvoorbeeld Definities H1 tot H4', 'For example Definitions ch. 1 to 4')} />
        {subjects.length > 0 ? (
          <View style={styles.field}>
            <Text style={styles.label}>{t('Vak', 'Course')}</Text>
            <View style={styles.pills}>
              {subjects.map((item) => {
                const active = item === subject;
                return (
                  <Pressable
                    key={item}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: active }}
                    onPress={() => setSubject(active ? '' : item)}
                    style={({ pressed }) => [styles.pill, active && styles.pillActive, pressed && styles.pressed]}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>{item}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
        <Button label={deck ? t('Opslaan', 'Save') : t('Stapel maken', 'Create deck')} disabled={!name.trim()} onPress={() => onSave(name, subject)} />
        {children}
      </View>
    </Sheet>
  );
}

/** Eén kaart: nieuw (en dan meteen de volgende) of wijzigen. */
export function CardSheet({
  title,
  initial,
  onSave,
  onClose,
  again = false,
  children,
}: {
  title: string;
  initial?: CardText;
  /** Geeft een zin terug als de kaart er niet bij kwam; dan blijft wat je typte staan. */
  onSave: (card: CardText) => string | null | void;
  onClose: () => void;
  /** Na het bewaren meteen een lege kaart: zo typ je er tien na elkaar. */
  again?: boolean;
  children?: React.ReactNode;
}) {
  const [question, setQuestion] = useState(initial?.question ?? '');
  const [answer, setAnswer] = useState(initial?.answer ?? '');
  const [added, setAdded] = useState(0);
  const valid = Boolean(question.trim() && answer.trim());
  const [refused, setRefused] = useState<string | null>(null);
  const save = () => {
    const problem = onSave({ question, answer });
    setRefused(problem ?? null);
    if (!again || typeof problem === 'string') return;
    setQuestion('');
    setAnswer('');
    setAdded((count) => count + 1);
  };
  return (
    <Sheet visible title={title} onClose={onClose}>
      <View style={styles.form}>
        <Field label={t('Vraag', 'Question')} value={question} onChange={setQuestion} maxLength={QUESTION_LENGTH} multiline />
        <Field label={t('Antwoord', 'Answer')} value={answer} onChange={setAnswer} maxLength={ANSWER_LENGTH} multiline />
        <Button label={again ? t('Toevoegen', 'Add') : t('Opslaan', 'Save')} disabled={!valid} onPress={save} />
        {refused ? <Text accessibilityRole="alert" style={styles.refused}>{refused}</Text> : null}
        {added > 0 ? <Text style={styles.hint}>{added === 1 ? t('1 kaart toegevoegd', '1 card added') : t(`${added} kaarten toegevoegd`, `${added} cards added`)}</Text> : null}
        {children}
      </View>
    </Sheet>
  );
}

/** Een hele lijst tegelijk, uit Quizlet, Anki, een rekenblad of een berichtje. */
export function PasteSheet({ deck, onClose }: { deck: Deck; onClose: () => void }) {
  const [text, setText] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const { cards, skipped, long } = parseCards(text);
  return (
    <Sheet visible title={t('Lijst plakken', 'Paste a list')} onClose={onClose}>
      <View style={styles.form}>
        <Text style={styles.hint}>
          {t(
            'Eén kaart per regel, met een tab, :: of ; tussen de vraag en het antwoord. Wat je kopieert uit Quizlet, Anki of Excel staat al zo.',
            'One card per line, with a tab, :: or ; between the question and the answer. What you copy from Quizlet, Anki or Excel already looks like that.',
          )}
        </Text>
        <Field
          label={t('Je lijst', 'Your list')}
          value={text}
          onChange={(value) => {
            setText(value);
            setResult(null);
          }}
          placeholder={t('eigenwaarde :: λ waarvoor Av = λv', 'eigenvalue :: λ for which Av = λv')}
          multiline
          tall
        />
        {text.trim() ? (
          <Text style={styles.hint}>
            {cards.length === 0
              ? t('Nog geen kaarten herkend.', 'No cards recognised yet.')
              : [
                  cards.length === 1 ? t('1 kaart herkend', '1 card recognised') : t(`${cards.length} kaarten herkend`, `${cards.length} cards recognised`),
                  skipped === 0 ? null : skipped === 1 ? t('1 regel zonder antwoord', '1 line without an answer') : t(`${skipped} regels zonder antwoord`, `${skipped} lines without an answer`),
                ]
                  .filter(Boolean)
                  .join(', ')}
          </Text>
        ) : null}
        {long > 0 ? (
          <Text style={styles.hint}>
            {long === 1
              ? t(`1 kaart is te lang en wordt ingekort (een antwoord telt hoogstens ${ANSWER_LENGTH} tekens).`, `1 card is too long and will be shortened (an answer has at most ${ANSWER_LENGTH} characters).`)
              : t(`${long} kaarten zijn te lang en worden ingekort (een antwoord telt hoogstens ${ANSWER_LENGTH} tekens).`, `${long} cards are too long and will be shortened (an answer has at most ${ANSWER_LENGTH} characters).`)}
          </Text>
        ) : null}
        {result ? <Text style={styles.hint}>{result}</Text> : null}
        <Button
          label={cards.length > 0 ? t(`${cardCount(cards.length)} toevoegen`, `Add ${cardCount(cards.length)}`) : t('Toevoegen', 'Add')}
          disabled={cards.length === 0}
          onPress={() => {
            const added = addCards(deck.id, cards);
            if (added === null) return;
            if (added === cards.length) return onClose();
            setText('');
            setResult(
              t(
                `${cardCount(added)} toegevoegd. De rest stond er al, of de stapel is vol.`,
                `${cardCount(added)} added. The rest was already there, or the deck is full.`,
              ),
            );
          }}
        />
      </View>
    </Sheet>
  );
}

/** Een stapel doorsturen als tekst; wie ze krijgt, plakt ze in een eigen stapel. */
export async function shareDeck(deck: Deck): Promise<'shared' | 'copied' | 'failed'> {
  const message = deckAsText(deck);
  try {
    await Share.share({ message });
    return 'shared';
  } catch (error) {
    // Een browser zonder deelvenster: dan op het klembord. Wie het venster sloot, wou niets.
    if (Platform.OS !== 'web' || (error instanceof Error && error.name === 'AbortError')) return Platform.OS === 'web' ? 'shared' : 'failed';
    try {
      await navigator.clipboard.writeText(message);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
}

function Field({
  label,
  value,
  onChange,
  maxLength,
  placeholder,
  multiline = false,
  tall = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength?: number;
  placeholder?: string;
  multiline?: boolean;
  tall?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        maxLength={maxLength}
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        accessibilityLabel={label}
        multiline={multiline}
        style={[styles.input, multiline && styles.multiline, tall && styles.tall]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: SPACING.lg },
  field: { gap: 6 },
  label: { ...TYPE.small, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.body },
  refused: { ...TYPE.small, color: COLORS.dangerInk },
  input: {
    minHeight: 46,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
    ...TYPE.body,
    color: COLORS.ink,
  },
  multiline: { minHeight: 84, textAlignVertical: 'top' },
  tall: { minHeight: 150, maxHeight: 220 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  pill: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash, maxWidth: '100%' },
  pillActive: { backgroundColor: COLORS.selected },
  pillText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  pillTextActive: { color: COLORS.onSelectedAccent },
  pressed: { opacity: 0.6 },
});
