import { Image } from 'expo-image';
import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import type { AppPhoto } from '../api/contract';
import { useLayout, type Layout } from '../theme/layout';
import { COLORS } from '../theme/tokens';
import { t } from '../i18n';
import { useBottomInset } from './head';

/** De naad tussen twee foto's, zoals een contactblad. */
const GAP = 2;

type ChunkKind = 'bigLeft' | 'row' | 'bigRight';

/**
 * Het ritme: een grote foto links, twee gewone rijen, een grote rechts, twee
 * gewone rijen. Op een telefoon is één op negen foto's groot. Vaker en het raster
 * wordt een collage waarin je niets terugvindt; nooit en het blijft een
 * spreadsheet. Op een tablet zijn de rijen breder en is het aandeel kleiner.
 */
const PATTERN: ChunkKind[] = ['bigLeft', 'row', 'row', 'bigRight', 'row', 'row'];

/** Eén rij van het raster: een gewone rij, of een grote foto met kleine ernaast. */
export type MosaicRow = { kind: ChunkKind; start: number; photos: AppPhoto[] };

/**
 * Hoeveel kolommen het raster heeft: drie op een telefoon, vier vanaf 600 pt en
 * vijf vanaf 840 (Glas, eind november 2026). Een tablet krijgt meer foto's naast
 * elkaar in plaats van grotere: zo blijft een cel ongeveer even groot.
 */
export function mosaicColumns(layout: Pick<Layout, 'columns'>): number {
  return layout.columns + 2;
}

/**
 * Deelt de foto's op in rijen. Een grote tegel van twee op twee heeft er
 * `2 * columns - 3` nodig (bij drie kolommen drie: de grote en twee ernaast);
 * een gewone rij `columns`.
 *
 * De volgorde van links naar rechts en van boven naar onder blijft gewoon de
 * volgorde van het album: de viewer bladert in dezelfde volgorde als je ze ziet
 * staan.
 */
export function mosaicRows(photos: AppPhoto[], columns: number): MosaicRow[] {
  const result: MosaicRow[] = [];
  const bigSize = 2 * columns - 3;
  let start = 0;
  let step = 0;
  while (start < photos.length) {
    const pattern = PATTERN[step % PATTERN.length];
    // Een grote tegel heeft een volle groep nodig; de staart wordt een gewone rij.
    const kind = pattern !== 'row' && photos.length - start < bigSize ? 'row' : pattern;
    const slice = photos.slice(start, start + (kind === 'row' ? columns : bigSize));
    result.push({ kind, start, photos: slice });
    start += slice.length;
    step += 1;
  }
  return result;
}

/**
 * Eén rij van het raster, voor een lijst die het scherm zelf tekent (`GlassList`
 * in `album/[slug].tsx`). `width` is de volle breedte: het raster loopt van rand
 * tot rand.
 *
 * **Een grote tegel laadt de schermklare versie (`url`), de rest de thumbnail.**
 * Die thumbnail is 250 px en wordt over twee kolommen wazig. Dat kost één
 * grotere foto per grote tegel, en niet het origineel, dat pas bij bewaren komt.
 * Op een tablet is een gewone cel ook iets groter dan de thumbnail scherp kan
 * tonen; toch de thumbnail, want de schermklare versie voor elke cel is een
 * veelvoud aan data voor een album van honderden foto's.
 */
export function MosaicRowView({
  row,
  columns,
  width,
  total,
  onOpen,
}: {
  row: MosaicRow;
  columns: number;
  width: number;
  /** Het aantal foto's in het album, voor de schermlezer ("foto 3 van 120"). */
  total: number;
  onOpen: (index: number) => void;
}) {
  const cell = (width - GAP * (columns - 1)) / columns;
  const big = cell * 2 + GAP;
  // De kolommen naast een grote tegel, in twee rijen boven elkaar.
  const beside = columns - 2;

  const tile = (photo: AppPhoto, index: number, size: number, large = false) => (
    <Pressable
      key={photo.id}
      accessibilityRole="imagebutton"
      accessibilityLabel={t(`Foto ${index + 1} van ${total}`, `Photo ${index + 1} of ${total}`)}
      onPress={() => onOpen(index)}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Image
        cachePolicy="memory-disk"
        source={{ uri: large ? photo.url : photo.thumbUrl }}
        style={{ width: size, height: size, backgroundColor: COLORS.paper2 }}
        contentFit="cover"
        // Een lichtblauw vlak terwijl de foto binnenkomt; zonder dat springt
        // het hele raster bij elk beeld.
        transition={150}
        recyclingKey={photo.id}
      />
    </Pressable>
  );

  /** De kleine foto's naast een grote tegel: twee rijen van `beside` cellen. */
  const small = (group: AppPhoto[], first: number) => (
    <View style={styles.column}>
      <View style={styles.line}>
        {group.slice(0, beside).map((photo, offset) => tile(photo, first + offset, cell))}
      </View>
      <View style={styles.line}>
        {group.slice(beside).map((photo, offset) => tile(photo, first + beside + offset, cell))}
      </View>
    </View>
  );

  const { kind, start, photos } = row;
  if (kind === 'bigLeft') {
    return (
      <View style={styles.row}>
        {tile(photos[0], start, big, true)}
        {small(photos.slice(1), start + 1)}
      </View>
    );
  }
  if (kind === 'bigRight') {
    return (
      <View style={styles.row}>
        {small(photos.slice(0, 2 * beside), start)}
        {tile(photos[2 * beside], start + 2 * beside, big, true)}
      </View>
    );
  }
  return <View style={styles.row}>{photos.map((photo, offset) => tile(photo, start + offset, cell))}</View>;
}

/**
 * Het raster van een album als eigen lijst: drie kolommen op een telefoon (vier
 * en vijf op een tablet), met om de drie rijen een foto van twee op twee,
 * afwisselend links en rechts.
 *
 * Het albumscherm tekent de rijen zelf in een `GlassList` (`MosaicRowView`), zodat
 * de grote titel en de balk erbij horen; dit is dezelfde lijst voor een plek
 * zonder die kop.
 */
export function PhotoMosaic({
  photos,
  width,
  onOpen,
  empty,
  header,
  columns,
}: {
  photos: AppPhoto[];
  /** De breedte van het scherm; het raster loopt van rand tot rand. */
  width: number;
  onOpen: (index: number) => void;
  empty?: React.ReactElement;
  /** Bovenaan in de lijst, zodat het meeschuift: de kop van het album. */
  header?: React.ReactElement;
  /** Het aantal kolommen; standaard volgens de breedte (`mosaicColumns`). */
  columns?: number;
}) {
  const layout = useLayout();
  const count = columns ?? mosaicColumns(layout);
  const bottom = useBottomInset();
  const rows = useMemo(() => mosaicRows(photos, count), [photos, count]);

  return (
    <FlatList
      // Een ander aantal kolommen is een ander raster: elke rij verandert.
      key={count}
      data={rows}
      keyExtractor={(row) => row.photos[0].id}
      style={styles.root}
      contentContainerStyle={{ paddingBottom: bottom }}
      initialNumToRender={4}
      maxToRenderPerBatch={6}
      windowSize={7}
      removeClippedSubviews
      ListEmptyComponent={empty}
      ListHeaderComponent={header}
      renderItem={({ item }) => (
        <MosaicRowView row={item} columns={count} width={width} total={photos.length} onOpen={onOpen} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  row: { flexDirection: 'row', gap: GAP, marginBottom: GAP },
  line: { flexDirection: 'row', gap: GAP },
  column: { gap: GAP },
  pressed: { opacity: 0.8 },
});
