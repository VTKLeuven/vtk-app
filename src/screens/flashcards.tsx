import { useLocalSearchParams } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cardCount, DeckSheet } from '../components/FlashcardForms';
import { HeadScroll } from '../components/HeadScroll';
import { PageHead } from '../components/PageHead';
import { Button, Card, CardList, SectionHeading } from '../components/ui';
import { createDeck, decksFor, dueCards, knownCards, useDecks, type Deck } from '../flashcards';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { nowInLeuven } from '../planning/now';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';

/**
 * Je stapels flashcards (`src/flashcards.ts`), vanuit een vak, een lopende sessie, Meer of Zoeken.
 * Met `?vak=` staan die van dat vak eerst, en hoort een nieuwe stapel daar al bij.
 */
export default function FlashcardsScreen() {
  const router = useTabRouter();
  const { viewer } = useApp();
  const { vak } = useLocalSearchParams<{ vak?: string }>();
  const { decks, hidden } = useDecks();
  const [adding, setAdding] = useState(false);
  const today = nowInLeuven().date;

  const mine = decksFor(decks, vak ?? '');
  const others = decks.filter((deck) => !mine.includes(deck));
  const due = decks.reduce((sum, deck) => sum + dueCards(deck, today).length, 0);

  const row = (deck: Deck) => <DeckRow key={deck.id} deck={deck} today={today} onPress={() => router.push(`/flashcards/${deck.id}`)} />;
  const add = (
    <Pressable key="nieuw" accessibilityRole="button" onPress={() => setAdding(true)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Plus color={COLORS.strong} size={18} />
      <Text style={styles.action}>{t('Nieuwe stapel', 'New deck')}</Text>
    </Pressable>
  );

  return (
    <>
      <HeadScroll head={<PageHead title="Flashcards" />} style={styles.root} contentContainerStyle={styles.content}>
        {due > 0 ? (
          <Card style={styles.card}>
            <Text style={styles.big}>{due === 1 ? t('1 kaart voor vandaag', '1 card for today') : t(`${due} kaarten voor vandaag`, `${due} cards for today`)}</Text>
            <Button label={t('Oefenen', 'Practise')} onPress={() => router.push('/flashcards/oefenen')} />
          </Card>
        ) : (
          <Card style={styles.card}>
            <Text style={styles.big}>{decks.some((deck) => deck.cards.length > 0) ? t('Klaar voor vandaag', 'Done for today') : t('Overhoor jezelf', 'Test yourself')}</Text>
            <Text style={styles.hint}>
              {t(
                'Een kaart die je kent, komt terug na 1, 3, 7 en 14 dagen. Een kaart die je nog niet kent, begint opnieuw.',
                'A card you know comes back after 1, 3, 7 and 14 days. A card you do not know yet starts again.',
              )}
            </Text>
          </Card>
        )}

        {vak && (mine.length > 0 || others.length === 0) ? (
          <View style={styles.section}>
            <SectionHeading>{vak}</SectionHeading>
            <CardList inset={0}>{[...mine.map(row), add]}</CardList>
          </View>
        ) : null}
        {!vak || others.length > 0 ? (
          <View style={styles.section}>
            <SectionHeading>{vak && mine.length > 0 ? t('Je andere stapels', 'Your other decks') : t('Je stapels', 'Your decks')}</SectionHeading>
            <CardList inset={0}>{[...others.map(row), ...(vak && mine.length > 0 ? [] : [add])]}</CardList>
          </View>
        ) : null}

        <Text style={styles.small}>
          {hidden
            ? t('Log in om de stapels te zien die je met je account maakte.', 'Log in to see the decks you made with your account.')
            : t(
                'Je kaarten staan enkel op dit toestel. Deel een stapel om ze ergens anders te gebruiken of door te geven.',
                'Your cards are only on this device. Share a deck to use it elsewhere or pass it on.',
              )}
        </Text>
      </HeadScroll>
      {adding ? (
        <DeckSheet
          subject={vak}
          onClose={() => setAdding(false)}
          onSave={(name, subject) => {
            const id = createDeck(viewer?.id ?? null, name, subject);
            // Mislukt bewaren, dan zei `flashcards.ts` het al en blijft staan wat je typte.
            if (id === null) return;
            setAdding(false);
            router.push(`/flashcards/${id}`);
          }}
        />
      ) : null}
    </>
  );
}

function DeckRow({ deck, today, onPress }: { deck: Deck; today: string; onPress: () => void }) {
  const due = dueCards(deck, today).length;
  const known = knownCards(deck);
  const facts = [
    deck.subject && deck.subject !== deck.name ? deck.subject : null,
    known > 0 ? t(`${known} van ${cardCount(deck.cards.length)} gekend`, `${known} of ${cardCount(deck.cards.length)} known`) : cardCount(deck.cards.length),
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[deck.name, ...facts, due > 0 ? t(`${due} voor vandaag`, `${due} for today`) : null].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.flex}>
        <Text style={styles.name}>{deck.name}</Text>
        {facts.map((fact) => (
          <Text key={fact} style={styles.hint}>
            {fact}
          </Text>
        ))}
      </View>
      {due > 0 ? (
        <View style={styles.due}>
          <Text style={styles.dueText}>{due}</Text>
        </View>
      ) : null}
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.xl, paddingBottom: SPACING.xxl },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  card: { gap: SPACING.md },
  big: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 26, color: COLORS.strong },
  hint: { ...TYPE.small, color: COLORS.body },
  small: { ...TYPE.small, color: COLORS.muted },
  section: { gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 60, paddingHorizontal: SPACING.lg, paddingVertical: 10 },
  name: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 21, color: COLORS.ink },
  action: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  due: { minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.yellow },
  dueText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.onYellow, fontVariant: ['tabular-nums'] },
});
