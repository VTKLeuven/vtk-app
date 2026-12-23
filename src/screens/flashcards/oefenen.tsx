import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Pencil, Undo2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { CardSheet } from '../../components/FlashcardForms';
import { HeadScroll } from '../../components/HeadScroll';
import { CARD_SHADOW } from '../../components/HomeSection';
import { PageHead } from '../../components/PageHead';
import { ProgressBar } from '../../components/studies/blokArt';
import { Button, Card } from '../../components/ui';
import { answerCard, dueCards, editCard, restoreCard, unknownCards, useDecks, type Deck, type Flashcard } from '../../flashcards';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { nowInLeuven } from '../../planning/now';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';

type Turn = { deck: string; card: string };
/** Zoveel kaarten later komt een kaart die je niet wist nog eens. */
const AGAIN_AFTER = 4;

function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/** Welke kaarten er aan de beurt komen; ligt vast zodra je begint. */
function pick(decks: Deck[], id: string | undefined, which: 'vandaag' | 'onbekend' | 'alles'): Turn[] {
  const today = nowInLeuven().date;
  const cardsOf = (deck: Deck) => (which === 'alles' ? deck.cards : which === 'onbekend' ? unknownCards(deck) : dueCards(deck, today));
  return shuffle(
    decks
      .filter((deck) => !id || deck.id === id)
      .flatMap((deck) => cardsOf(deck).map((card) => ({ deck: deck.id, card: card.id }))),
  );
}

/**
 * Jezelf overhoren: de vraag, een tik voor het antwoord, en of je het wist. Wat je niet wist,
 * komt enkele kaarten later nog eens, tot je het weet. Zonder `stapel` alles wat vandaag
 * terugkomt, van al je stapels; met `alles=1` de hele stapel, ook wat nog niet hoeft, en met
 * `onbekend=1` wat je nog niet drie keer na elkaar wist. Een stapel kan omgekeerd (`Deck.reverse`).
 */
export default function PractiseScreen() {
  const { stapel, alles, onbekend } = useLocalSearchParams<{ stapel?: string; alles?: string; onbekend?: string }>();
  const router = useRouter();
  const tabRouter = useTabRouter();
  const { decks } = useDecks();
  const [queue, setQueue] = useState<Turn[]>(() => pick(decks, stapel, alles === '1' ? 'alles' : onbekend === '1' ? 'onbekend' : 'vandaag'));
  const [total] = useState(queue.length);
  const [missed, setMissed] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  /** De kaart waarvan je tijdens het oefenen de tekst verbetert. */
  const [editing, setEditing] = useState<{ deck: string; card: Flashcard } | null>(null);
  const [last, setLast] = useState<{ queue: Turn[]; missed: string[]; card: Flashcard; deck: string } | null>(null);

  // Een kaart die intussen weg is, telt niet meer mee.
  const find = (turn: Turn) => {
    const deck = decks.find((item) => item.id === turn.deck);
    const card = deck?.cards.find((item) => item.id === turn.card);
    return deck && card ? { deck, card } : null;
  };
  const left = queue.filter((turn) => find(turn) !== null);
  const now = left.length > 0 ? find(left[0]) : null;
  const front = now ? (now.deck.reverse ? now.card.answer : now.card.question) : '';
  const behind = now ? (now.deck.reverse ? now.card.question : now.card.answer) : '';

  const answer = (knew: boolean) => {
    if (!now) return;
    setLast({ queue: left, missed, card: now.card, deck: now.deck.id });
    answerCard(now.deck.id, now.card.id, knew);
    const [turn, ...rest] = left;
    setQueue(knew ? rest : [...rest.slice(0, AGAIN_AFTER), turn, ...rest.slice(AGAIN_AFTER)]);
    if (!knew && !missed.includes(now.card.id)) setMissed([...missed, now.card.id]);
    setOpen(false);
  };
  const undo = () => {
    if (!last) return;
    restoreCard(last.deck, last.card);
    setQueue(last.queue);
    setMissed(last.missed);
    setOpen(true);
    setLast(null);
  };

  // Achter een laptop gaat het met de toetsen: spatie, en links of rechts.
  const keys = useRef<(key: string) => boolean>(() => false);
  useEffect(() => {
    keys.current = (key) => {
      if (!now || editing) return false;
      if (key === ' ' || key === 'Enter') {
        if (open) return false;
        setOpen(true);
        return true;
      }
      if (!open || (key !== 'ArrowLeft' && key !== 'ArrowRight')) return false;
      answer(key === 'ArrowRight');
      return true;
    };
  });
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web') return;
      const onKey = (event: KeyboardEvent) => {
        if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
        // Staat de focus op Terug of de tabbalk, dan is Enter of spatie voor die knop.
        const focused = event.key.startsWith('Arrow') ? null : (event.target as Element | null)?.closest?.('a, button, [role="button"], [role="tab"]');
        if (focused && !focused.closest(`#${CARD_ID}, #${SHOW_ID}`)) return;
        if (!keys.current(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
      };
      // Voor de kaart of de knop met de focus ze ziet, anders gaat het antwoord open en meteen weer dicht.
      window.addEventListener('keydown', onKey, true);
      return () => window.removeEventListener('keydown', onKey, true);
    }, []),
  );

  const first = total - missed.length;
  return (
    <HeadScroll
      head={<PageHead title={t('Oefenen', 'Practise')} subtitle={now ? (left.length === 1 ? t('Nog 1 kaart', '1 card left') : t(`Nog ${left.length} kaarten`, `${left.length} cards left`)) : null} />}
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      {now ? (
        <>
          <ProgressBar share={total > 0 ? 1 - left.length / total : 0} />
          <Pressable
            id={CARD_ID}
            accessibilityRole="button"
            accessibilityLabel={open ? `${front}. ${behind}` : front}
            accessibilityHint={open ? undefined : t('Toont het antwoord', 'Shows the answer')}
            onPress={() => setOpen(!open)}
            style={styles.card}
          >
            {!stapel ? <Text style={styles.deck}>{now.deck.name}</Text> : null}
            <View style={styles.middle}>
              <Text style={open ? styles.asked : front.length > LONG ? styles.long : styles.question}>{front}</Text>
              {open ? (
                <>
                  <View style={styles.line} />
                  <Text style={behind.length > LONG ? styles.long : styles.answer}>{behind}</Text>
                </>
              ) : null}
            </View>
          </Pressable>
          {open ? (
            // Elke rij haar eigen `key`: anders schoof de focus van "Toon het antwoord" naar "Nog niet", en telde de volgende Enter als fout.
            <View key="antwoord" style={styles.buttons}>
              <Answer label={t('Nog niet', 'Not yet')} onPress={() => answer(false)} />
              <Answer label={t('Wist ik', 'I knew it')} primary onPress={() => answer(true)} />
            </View>
          ) : (
            <View key="vraag" id={SHOW_ID} style={styles.buttons}>
              <Answer label={t('Toon het antwoord', 'Show the answer')} primary onPress={() => setOpen(true)} />
            </View>
          )}
          <View style={styles.small}>
            {last ? (
              <Pressable accessibilityRole="button" onPress={undo} hitSlop={8} style={({ pressed }) => [styles.undo, pressed && styles.pressed]}>
                <Undo2 color={COLORS.body} size={16} />
                <Text style={styles.undoText}>{t('Vorige kaart opnieuw', 'Previous card again')}</Text>
              </Pressable>
            ) : null}
            {open ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setEditing({ deck: now.deck.id, card: now.card })}
                hitSlop={8}
                style={({ pressed }) => [styles.undo, pressed && styles.pressed]}
              >
                <Pencil color={COLORS.body} size={15} />
                <Text style={styles.undoText}>{t('Kaart wijzigen', 'Edit card')}</Text>
              </Pressable>
            ) : null}
          </View>
        </>
      ) : (
        <Card style={styles.done}>
          <Text style={styles.title}>{total === 0 ? t('Niets te oefenen', 'Nothing to practise') : t('Klaar', 'Done')}</Text>
          <Text style={styles.body}>
            {total === 0
              ? t('Er komt vandaag geen enkele kaart terug.', 'No cards are due today.')
              : first >= total
                ? total === 1
                  ? t('Je wist ze meteen.', 'You knew it right away.')
                  : t(`Je wist ze alle ${total} meteen.`, `You knew all ${total} right away.`)
                : t(`Je wist er ${first} van de ${total} meteen. De andere komen morgen terug.`, `You knew ${first} of ${total} right away. The others come back tomorrow.`)}
          </Text>
          <Button label={t('Terug', 'Back')} onPress={() => (router.canGoBack() ? router.back() : tabRouter.replace('/flashcards'))} />
        </Card>
      )}
      {editing ? (
        <CardSheet
          title={t('Kaart wijzigen', 'Edit card')}
          initial={editing.card}
          onClose={() => setEditing(null)}
          onSave={(card) => {
            if (!editCard(editing.deck, editing.card.id, card)) return '';
            setEditing(null);
          }}
        />
      ) : null}
    </HeadScroll>
  );
}

/** Een langere tekst staat kleiner en links, anders leest een definitie als een gedicht. */
const LONG = 140;
/** Waar de toetsen van de browser aan zien dat de focus op de kaart zelf staat. */
const CARD_ID = 'oefenkaart';
const SHOW_ID = 'oefenkaart-tonen';

function Answer({ label, primary = false, onPress }: { label: string; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.button, primary && styles.primary, pressed && styles.pressed]}>
      <Text style={[styles.buttonText, primary && styles.primaryText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg, paddingBottom: SPACING.xxl },
  pressed: { opacity: 0.6 },
  card: { minHeight: 300, padding: SPACING.xl, borderRadius: 20, backgroundColor: COLORS.surface, ...CARD_SHADOW },
  deck: { ...TYPE.small, color: COLORS.muted, textAlign: 'center' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACING.lg, paddingVertical: SPACING.lg },
  question: { fontFamily: FONTS.bold, fontSize: 22, lineHeight: 30, color: COLORS.ink, textAlign: 'center' },
  asked: { fontFamily: FONTS.medium, fontSize: 16, lineHeight: 22, color: COLORS.body, textAlign: 'center' },
  line: { width: 44, height: 3, borderRadius: 2, backgroundColor: COLORS.yellowDeep },
  answer: { fontFamily: FONTS.semibold, fontSize: 20, lineHeight: 28, color: COLORS.ink, textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: SPACING.md },
  button: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, backgroundColor: COLORS.surface, ...CARD_SHADOW },
  primary: { backgroundColor: COLORS.selected },
  buttonText: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.strong },
  primaryText: { color: COLORS.onSelectedAccent },
  long: { alignSelf: 'stretch', fontFamily: FONTS.medium, fontSize: 17, lineHeight: 25, color: COLORS.ink },
  small: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: SPACING.xl },
  undo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, minHeight: 40 },
  undoText: { ...TYPE.small, color: COLORS.body },
  done: { gap: SPACING.md },
  title: { fontFamily: FONTS.bold, fontSize: 24, lineHeight: 30, color: COLORS.strong },
  body: { ...TYPE.body, color: COLORS.body },
});
