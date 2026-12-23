import { useLocalSearchParams, useRouter } from 'expo-router';
import { ClipboardPaste, Pencil, Plus, Share2, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { cardCount, CardSheet, DeckSheet, PasteSheet, shareDeck } from '../../components/FlashcardForms';
import { HeadScroll } from '../../components/HeadScroll';
import { HeadButton, PageHead } from '../../components/PageHead';
import { SearchField } from '../../components/SearchField';
import { SettingGroup, SettingSwitch } from '../../components/SettingRow';
import { ActionRow } from '../../components/planning/PlanningSheets';
import { ProgressBar } from '../../components/studies/blokArt';
import { Button, Card, CardList, Empty, SectionHeading } from '../../components/ui';
import { addCards, deleteCard, deckProgress, deleteDeck, dueCards, editCard, editDeck, findCards, knownCards, MAX_CARDS, setReverse, unknownCards, useDecks, type CardText, type Flashcard } from '../../flashcards';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { dayDistance } from '../../planning/blok';
import { nowInLeuven } from '../../planning/now';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';

/** Zoveel kaarten staan er meteen; een stapel van vijfhonderd tekent anders traag. */
const FIRST = 40;
/** Vanaf zoveel kaarten staat er een zoekveld. */
const SEARCH_FROM = 12;

/** Eén stapel: hoeveel er vandaag terugkomen, en alle kaarten om te wijzigen. */
export default function FlashcardDeckScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useTabRouter();
  const back = useRouter();
  const deck = useDecks().decks.find((item) => item.id === id) ?? null;
  const [sheet, setSheet] = useState<'deck' | 'card' | 'paste' | null>(null);
  const [editing, setEditing] = useState<Flashcard | null>(null);
  const [all, setAll] = useState(false);
  const [term, setTerm] = useState('');
  const today = nowInLeuven().date;

  if (!deck) {
    return (
      <HeadScroll head={<PageHead title="Flashcards" />} style={styles.root} contentContainerStyle={styles.content}>
        <Empty title={t('Deze stapel is er niet meer', 'This deck is gone')} />
      </HeadScroll>
    );
  }

  const due = dueCards(deck, today).length;
  const known = knownCards(deck);
  const unknown = unknownCards(deck);
  // Enkel als het iets anders geeft dan "Oefenen" of "Alles oefenen".
  const offerUnknown = unknown.length < deck.cards.length && unknown.some((card) => card.due > today);
  const searchable = deck.cards.length >= SEARCH_FROM;
  const searching = searchable && term.trim().length > 0;
  const found = searching ? findCards(deck.cards, term) : deck.cards;
  const shown = all ? found : found.slice(0, FIRST);
  const practise = (which?: 'alles' | 'onbekend') =>
    router.push({ pathname: '/flashcards/oefenen', params: { stapel: deck.id, ...(which === 'alles' ? { alles: '1' } : which ? { onbekend: '1' } : {}) } });

  const share = async () => {
    const outcome = await shareDeck(deck);
    if (outcome === 'copied') Alert.alert(t('Gekopieerd', 'Copied'), t('Plak je stapel in een bericht of in een andere stapel.', 'Paste your deck into a message or another deck.'));
    if (outcome === 'failed') Alert.alert(t('Dat lukte niet', 'That did not work'), t('De stapel kon niet gedeeld worden.', 'The deck could not be shared.'));
  };
  /** Eén kaart erbij; anders waarom niet. Mislukte het bewaren, dan zei `flashcards.ts` het al. */
  const addOne = (card: CardText) => {
    const added = addCards(deck.id, [card]);
    if (added === null) return '';
    if (added > 0) return null;
    return deck.cards.length >= MAX_CARDS
      ? t(`Deze stapel is vol: er passen ${MAX_CARDS} kaarten in.`, `This deck is full: it holds ${MAX_CARDS} cards.`)
      : t('Deze kaart staat al in je stapel.', 'This card is already in your deck.');
  };
  const remove = () =>
    Alert.alert(
      t('Stapel verwijderen?', 'Delete deck?'),
      t(`${deck.name} met ${cardCount(deck.cards.length)} is dan weg. Dat kan niet ongedaan gemaakt worden.`, `${deck.name} with ${cardCount(deck.cards.length)} will be gone. This cannot be undone.`),
      [
        { text: t('Annuleren', 'Cancel'), style: 'cancel' },
        {
          text: t('Verwijderen', 'Delete'),
          style: 'destructive',
          onPress: () => {
            setSheet(null);
            deleteDeck(deck.id);
            if (back.canGoBack()) back.back();
          },
        },
      ],
    );

  return (
    <>
      <HeadScroll
        head={
          <PageHead
            title={deck.name}
            subtitle={deck.subject && deck.subject !== deck.name ? deck.subject : null}
            right={
              <HeadButton accessibilityLabel={t('Stapel wijzigen', 'Edit deck')} onPress={() => setSheet('deck')}>
                <Pencil color={COLORS.strong} size={18} />
              </HeadButton>
            }
          />
        }
        style={styles.root}
        contentContainerStyle={styles.content}
      >
        {deck.cards.length > 0 ? (
          <Card style={styles.card}>
            <Text style={styles.big}>
              {due === 0 ? t('Klaar voor vandaag', 'Done for today') : due === 1 ? t('1 kaart voor vandaag', '1 card for today') : t(`${due} kaarten voor vandaag`, `${due} cards for today`)}
            </Text>
            <View style={styles.progress}>
              <ProgressBar share={deckProgress(deck)} />
              <Text style={styles.hint}>
                {t(
                  `${known} van ${cardCount(deck.cards.length)} gekend. Dat is een kaart die je drie keer na elkaar wist.`,
                  `${known} of ${cardCount(deck.cards.length)} known. That is a card you knew three times in a row.`,
                )}
              </Text>
            </View>
            {due > 0 ? <Button label={t('Oefenen', 'Practise')} onPress={() => practise()} /> : null}
            {offerUnknown ? (
              <Button
                label={t(`Wat je nog niet kent (${unknown.length})`, `What you do not know yet (${unknown.length})`)}
                variant="ghost"
                onPress={() => practise('onbekend')}
              />
            ) : null}
            {due < deck.cards.length ? <Button label={t('Alles oefenen', 'Practise everything')} variant="ghost" onPress={() => practise('alles')} /> : null}
          </Card>
        ) : (
          <Text style={styles.hint}>
            {t('Voeg je eerste kaart toe, of plak een lijst die je al hebt.', 'Add your first card, or paste a list you already have.')}
          </Text>
        )}

        {deck.cards.length > 0 ? (
          <SettingGroup>
            <SettingSwitch
              label={t('Omgekeerd oefenen', 'Practise in reverse')}
              hint={t('Je ziet het antwoord en geeft de vraag.', 'You see the answer and give the question.')}
              value={deck.reverse}
              onChange={(next) => setReverse(deck.id, next)}
            />
          </SettingGroup>
        ) : null}

        <View style={styles.section}>
          <SectionHeading>{t('Kaarten', 'Cards')}</SectionHeading>
          {searchable ? (
            <SearchField
              value={term}
              onChange={setTerm}
              placeholder={t('Zoek een kaart', 'Search a card')}
              label={t('Zoeken in deze stapel', 'Search this deck')}
              style={styles.search}
            />
          ) : null}
          {searching && found.length === 0 ? <Text style={styles.hint}>{t('Geen kaart gevonden.', 'No card found.')}</Text> : null}
          <CardList inset={0}>
            {[
              <AddRow key="nieuw" icon={Plus} label={t('Kaart toevoegen', 'Add card')} onPress={() => setSheet('card')} />,
              <AddRow key="plakken" icon={ClipboardPaste} label={t('Lijst plakken', 'Paste a list')} onPress={() => setSheet('paste')} />,
              ...shown.map((card) => <CardRow key={card.id} card={card} today={today} onPress={() => setEditing(card)} />),
              ...(shown.length < found.length
                ? [<AddRow key="meer" icon={Plus} label={t(`Toon alle ${cardCount(found.length)}`, `Show all ${cardCount(found.length)}`)} onPress={() => setAll(true)} />]
                : []),
            ]}
          </CardList>
        </View>
      </HeadScroll>

      {sheet === 'deck' ? (
        <DeckSheet
          deck={deck}
          onClose={() => setSheet(null)}
          onSave={(name, subject) => {
            editDeck(deck.id, name, subject);
            setSheet(null);
          }}
        >
          <View>
            {deck.cards.length > 0 ? <ActionRow icon={Share2} label={t('Stapel delen', 'Share deck')} onPress={() => void share()} /> : null}
            <ActionRow icon={Trash2} label={t('Stapel verwijderen', 'Delete deck')} destructive onPress={remove} />
          </View>
        </DeckSheet>
      ) : null}
      {sheet === 'card' ? <CardSheet title={t('Kaart toevoegen', 'Add card')} again onSave={addOne} onClose={() => setSheet(null)} /> : null}
      {sheet === 'paste' ? <PasteSheet deck={deck} onClose={() => setSheet(null)} /> : null}
      {editing ? (
        <CardSheet
          key={editing.id}
          title={t('Kaart wijzigen', 'Edit card')}
          initial={editing}
          onClose={() => setEditing(null)}
          onSave={(card) => {
            if (!editCard(deck.id, editing.id, card)) return '';
            setEditing(null);
          }}
        >
          <ActionRow
            icon={Trash2}
            label={t('Kaart verwijderen', 'Delete card')}
            destructive
            onPress={() => {
              deleteCard(deck.id, editing.id);
              setEditing(null);
            }}
          />
        </CardSheet>
      ) : null}
    </>
  );
}

function AddRow({ icon: Icon, label, onPress }: { icon: typeof Plus; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Icon color={COLORS.strong} size={18} />
      <Text style={styles.action}>{label}</Text>
    </Pressable>
  );
}

function CardRow({ card, today, onPress }: { card: Flashcard; today: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint={t('Wijzigen', 'Edit')} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.flex}>
        <Text style={styles.question} numberOfLines={2}>
          {card.question}
        </Text>
        <Text style={styles.hint} numberOfLines={2}>
          {card.answer}
        </Text>
      </View>
      <Text style={styles.when}>{card.due <= today ? t('vandaag', 'today') : dayDistance(card.due, today)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.xl, paddingBottom: SPACING.xxl },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  card: { gap: SPACING.md },
  progress: { gap: 6 },
  big: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 26, color: COLORS.strong },
  hint: { ...TYPE.small, color: COLORS.body },
  search: { margin: 0 },
  section: { gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 56, paddingHorizontal: SPACING.lg, paddingVertical: 10 },
  question: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  when: { ...TYPE.small, color: COLORS.muted },
  action: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
});
