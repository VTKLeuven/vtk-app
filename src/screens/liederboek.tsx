import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlassList } from '../components/head';
import { SearchField } from '../components/SearchField';
import { ChipRow } from '../components/SegmentedControl';
import { Empty, GroupedItem, ListRow } from '../components/ui';
import { liederboek, normalize, pageNumber, type Song } from '../liederboek';
import { useTabRouter } from '../navigation';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, TYPE } from '../theme/tokens';
import { t } from '../i18n';

type Book = 'alle' | 'leuven' | 'kvhv';

/**
 * Het liederboek: alle liedjes, ook zonder netwerk.
 *
 * Zoeken gaat op titel én op paginanummer: tik "133" en je krijgt het lied op
 * pagina 133 van het Leuvens Liedboek (LeLie) en dat op pagina 133 van de KVHV
 * Groene Codex. Met de chips onder de titel kies je een boek; dan staat de lijst
 * in de volgorde van dat boek en zie je enkel wat erin staat, zodat je kan volgen
 * met wie het boek in handen heeft.
 */
export default function LiederboekScreen() {
  const router = useTabRouter();
  const layout = useLayout();
  const [query, setQuery] = useState('');
  const [book, setBook] = useState<Book>('alle');
  const songs = liederboek().songs;

  const shown = useMemo(() => {
    const needle = normalize(query.trim());
    const digits = /^\d+[a-z]?$/i.test(query.trim()) ? query.trim().toLowerCase().replace(/^0+/, '') : null;
    let list = songs.filter((song) => (book === 'leuven' ? song.lp : book === 'kvhv' ? song.kp : true));
    if (needle) {
      list = list.filter((song) => {
        if (digits) {
          if (book !== 'kvhv' && song.lp?.toLowerCase() === digits) return true;
          if (book !== 'leuven' && song.kp?.toLowerCase() === digits) return true;
        }
        return normalize(song.t).includes(needle);
      });
    }
    if (book === 'leuven') return [...list].sort((a, b) => pageNumber(a.lp) - pageNumber(b.lp));
    if (book === 'kvhv') return [...list].sort((a, b) => pageNumber(a.kp) - pageNumber(b.kp));
    return list;
  }, [songs, query, book]);

  return (
    <GlassList
      title={t('Liederboek', 'Songbook')}
      subtitle={t(`${songs.length} liedjes`, `${songs.length} songs`)}
      headChildren={
        <>
          <ChipRow<Book>
            accessibilityLabel={t('Boek', 'Book')}
            value={book}
            onChange={setBook}
            options={[
              { value: 'alle', label: t('Alle', 'All') },
              { value: 'leuven', label: 'Leuvens Liedboek' },
              { value: 'kvhv', label: 'KVHV-codex' },
            ]}
          />
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={t('Titel of paginanummer', 'Title or page number')}
            label={t('Zoek een lied op titel of paginanummer', 'Search a song by title or page number')}
            style={styles.searchField}
          />
        </>
      }
      data={shown}
      keyExtractor={(song) => String(song.id)}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      initialNumToRender={20}
      ListEmptyComponent={
        <View style={{ paddingHorizontal: layout.inset }}>
          <Empty
            flush
            title={t('Niets gevonden', 'Nothing found')}
            hint={
              /^\d/.test(query.trim())
                ? t(`Geen lied op pagina ${query.trim()}.`, `No song on page ${query.trim()}.`)
                : t('Probeer een ander woord uit de titel.', 'Try another word from the title.')
            }
          />
        </View>
      }
      renderItem={({ item, index }) => (
        <GroupedItem index={index} count={shown.length}>
          <SongRow song={item} book={book} onPress={() => router.push(`/lied/${item.id}`)} />
        </GroupedItem>
      )}
    />
  );
}

function SongRow({ song, book, onPress }: { song: Song; book: Book; onPress: () => void }) {
  const pages = [
    book !== 'kvhv' && song.lp ? { key: 'LeLie', page: song.lp } : null,
    book !== 'leuven' && song.kp ? { key: 'KVHV', page: song.kp } : null,
  ].filter(Boolean) as { key: string; page: string }[];
  return (
    <ListRow
      title={song.t}
      titleLines={2}
      accessibilityLabel={[song.t, ...pages.map((p) => t(`${p.key} pagina ${p.page}`, `${p.key} page ${p.page}`))].join(', ')}
      onPress={onPress}
      accessory={
        <View style={styles.pages}>
          {pages.map((p) => (
            <View key={p.key} style={styles.page}>
              <Text style={styles.pageBook} maxFontSizeMultiplier={1.4}>
                {p.key}
              </Text>
              <Text style={styles.pageNumber} maxFontSizeMultiplier={1.4}>
                {p.page}
              </Text>
            </View>
          ))}
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  searchField: { margin: 0 },
  pages: { flexDirection: 'row', gap: 6 },
  // Een paginanummer op een navy waas; het boek staat erin, niet in een kleur.
  page: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  pageBook: { ...TYPE.caption2, fontFamily: FONTS.bold, letterSpacing: 0.4, color: COLORS.muted },
  pageNumber: { ...TYPE.footnote, fontFamily: FONTS.bold, color: COLORS.strong, fontVariant: ['tabular-nums'] },
});
