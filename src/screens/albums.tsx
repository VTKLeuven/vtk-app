import { Search, X } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type FlatList } from 'react-native';

import type { AppAlbum } from '../api/contract';
import { fetchMedia } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { AlbumFeature, AlbumTile } from '../components/AlbumCard';
import { GlassButton } from '../components/glass/GlassButton';
import { GlassList, GlassScroll } from '../components/head';
import { SearchField } from '../components/SearchField';
import { ChipRow } from '../components/SegmentedControl';
import { Empty, ErrorState, Loading, StaleNotice } from '../components/ui';
import { useApp } from '../state/app';
import { useLayout } from '../theme/layout';
import { COLORS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Een rij in de lijst: het jaartal boven een jaar, het album dat een jaar opent,
 * of een rij gewone tegels.
 */
type Row =
  | { kind: 'year'; label: string; key: string }
  | { kind: 'feature'; album: AppAlbum }
  | { kind: 'tiles'; albums: AppAlbum[] };

const ALL = 'alle';

/**
 * Alle fotoalbums.
 *
 * Sinds het archief van de oude site erin zit zijn het er meer dan tweehonderd.
 * Per jaar een groot jaartal, het eerste album van dat jaar breed als
 * evenementtegel en de rest in twee kolommen (drie vanaf 600 pt, vier vanaf
 * 840). De jaren staan als chips onder de titel; zoeken zit achter het
 * vergrootglas in de balk, zodat er tussen de titel en de covers niets staat tot
 * je zoekt (Glas, eind november 2026).
 *
 * **Waarom een lijst (`GlassList`, een FlatList) en geen `ScrollView`.** Die
 * laatste monteert elke tegel; bij tweehonderd covers zijn dat tweehonderd
 * `expo-image`-instanties bij het openen. Een FlatList tekent enkel wat in beeld
 * komt. De jaartallen zijn daarom gewone rijen in de lijst, geen secties.
 *
 * Filteren gebeurt hier en niet op de server: de lijst zit al volledig in het
 * antwoord van `/media`, en met dezelfde cachesleutel als het mediascherm staat
 * ze er meteen zonder een tweede verzoek.
 */
export default function AlbumsScreen() {
  const { locale } = useApp();
  const layout = useLayout();
  const list = useRef<FlatList<Row>>(null);
  const resource = useResource('media', () => fetchMedia(locale), locale);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [year, setYear] = useState<string>(ALL);

  // Twee tegels naast elkaar op een telefoon, drie vanaf 600 pt, vier vanaf 840.
  const perRow = layout.columns + 1;

  const albums = useMemo(() => resource.data?.albums ?? [], [resource.data]);

  /** De jaartallen die echt voorkomen, nieuwste eerst. */
  const years = useMemo(() => {
    const seen = new Set<string>();
    for (const album of albums) {
      const label = yearOf(album);
      if (label) seen.add(label);
    }
    return [...seen].sort((left, right) => Number(right) - Number(left));
  }, [albums]);

  const term = query.trim().toLowerCase();

  const matching = useMemo(
    () =>
      albums.filter((album) => {
        if (year !== ALL && yearOf(album) !== year) return false;
        if (!term) return true;
        return album.title.toLowerCase().includes(term);
      }),
    [albums, term, year],
  );

  const rows = useMemo(() => {
    // De albums komen al aflopend op datum binnen, dus de jaren ontstaan in de
    // juiste volgorde en hoeven niet opnieuw gesorteerd te worden.
    const result: Row[] = [];
    let current: string | null = null;
    for (const album of matching) {
      const label = yearOf(album) ?? t('Zonder datum', 'Without date');
      if (label !== current) {
        current = label;
        result.push({ kind: 'year', label, key: album.slug });
        // Wie zoekt, wil treffers vergelijken; dan geen grote tegel bovenaan.
        if (!term) {
          result.push({ kind: 'feature', album });
          continue;
        }
      }
      const last = result[result.length - 1];
      if (last?.kind === 'tiles' && last.albums.length < perRow) last.albums.push(album);
      else result.push({ kind: 'tiles', albums: [album] });
    }
    return result;
  }, [matching, term, perRow]);

  const title = t("Foto's", 'Photos');

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (resource.loading) {
    return (
      <GlassScroll title={title}>
        <Loading label={t('Albums ophalen', 'Loading albums')} />
      </GlassScroll>
    );
  }
  if (!resource.data) {
    return (
      <GlassScroll title={title}>
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      </GlassScroll>
    );
  }

  const toggleSearch = () => {
    if (searching) {
      setQuery('');
    } else {
      // De knop staat in de balk en blijft dus ook ver in de lijst bereikbaar; het
      // zoekveld staat onder de titel, en daar moet je het dan ook zien.
      list.current?.scrollToOffset({ offset: 0, animated: true });
    }
    setSearching(!searching);
  };

  /** Even breed als de inhoud van de rest van de app, en op een tablet in het midden. */
  const column = { width: layout.contentWidth };

  return (
    <GlassList
      ref={list}
      title={title}
      right={
        <GlassButton
          icon={searching ? X : Search}
          accessibilityLabel={searching ? t('Zoeken sluiten', 'Close search') : t('Zoek een album', 'Search an album')}
          onPress={toggleSearch}
        />
      }
      headChildren={
        years.length > 1 || searching ? (
          <>
            {years.length > 1 ? (
              <ChipRow<string>
                accessibilityLabel={t('Jaar', 'Year')}
                value={year}
                onChange={setYear}
                options={[{ value: ALL, label: t('Alle', 'All') }, ...years.map((label) => ({ value: label, label }))]}
              />
            ) : null}
            {searching ? (
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder={t('Zoek een album', 'Search an album')}
                label={t('Zoek een album op titel', 'Search an album by title')}
                autoFocus
                style={styles.searchField}
              />
            ) : null}
          </>
        ) : undefined
      }
      header={
        resource.stale || term ? (
          <View style={[styles.column, styles.header, column]}>
            {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
            {term ? (
              <Text style={styles.count}>
                {t(`${matching.length} van ${albums.length} albums`, `${matching.length} of ${albums.length} albums`)}
              </Text>
            ) : null}
          </View>
        ) : null
      }
      data={rows}
      keyExtractor={(row) =>
        row.kind === 'year'
          ? `jaar:${row.key}`
          : row.kind === 'feature'
            ? row.album.slug
            : row.albums.map((album) => album.slug).join('+')
      }
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      // Krap gehouden: tweehonderd covers hoeven niet allemaal in het geheugen
      // te staan om te kunnen scrollen.
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      windowSize={7}
      removeClippedSubviews
      renderItem={({ item: row }) => (
        <View style={[styles.column, column]}>
          {row.kind === 'year' ? (
            <Text accessibilityRole="header" style={styles.year}>
              {row.label}
            </Text>
          ) : row.kind === 'feature' ? (
            <View style={styles.featureRow}>
              <AlbumFeature album={row.album} />
            </View>
          ) : (
            <View style={styles.tiles}>
              {row.albums.map((album) => (
                <AlbumTile key={album.slug} album={album} withYear={false} style={styles.tile} />
              ))}
              {/* Een onvolle rij mag niet uitrekken tot de volle breedte. */}
              {Array.from({ length: perRow - row.albums.length }, (_, index) => (
                <View key={index} style={styles.tile} />
              ))}
            </View>
          )}
        </View>
      )}
      ListEmptyComponent={
        <View style={[styles.column, column]}>
          <Empty
            flush
            title={t('Niets gevonden', 'Nothing found')}
            hint={term || year !== ALL ? t('Probeer een ander woord of een ander jaar.', 'Try another word or another year.') : undefined}
          />
        </View>
      }
    />
  );
}

/** Het jaartal van een album, of `null` wanneer het er geen datum bij heeft. */
function yearOf(album: AppAlbum): string | null {
  if (!album.date) return null;
  const year = new Date(album.date).getUTCFullYear();
  return Number.isFinite(year) ? String(year) : null;
}

const styles = StyleSheet.create({
  searchField: { margin: 0 },
  column: { alignSelf: 'center' },
  header: { gap: SPACING.md, marginBottom: SPACING.xs },
  count: { ...TYPE.footnote, color: COLORS.muted },
  year: {
    ...TYPE.title2,
    color: COLORS.ink,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  // Ruimte onder de tegel voor de pin die over de foto hangt.
  featureRow: { marginBottom: SPACING.xl },
  tiles: { flexDirection: 'row', gap: SPACING.md, marginBottom: SPACING.xl - 4 },
  tile: { flex: 1 },
});
