import { useLocalSearchParams } from 'expo-router';
import { Check, Download, Share2 } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, StyleSheet, View, type FlatList } from 'react-native';

import type { AppPhoto } from '../../api/contract';
import { fetchAlbum } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { photoCount } from '../../components/AlbumCard';
import { GlassList, GlassScroll } from '../../components/head';
import { MosaicRowView, mosaicColumns, mosaicRows, type MosaicRow } from '../../components/PhotoMosaic';
import { PhotoViewer, ViewerButton } from '../../components/PhotoViewer';
import { ChipRow } from '../../components/SegmentedControl';
import { Empty, ErrorState, Loading } from '../../components/ui';
import { formatLongDate } from '../../format';
import { savePhotoToLibrary, sharePhoto, type SaveOutcome } from '../../savePhoto';
import { useApp } from '../../state/app';
import { useLayout } from '../../theme/layout';
import { SPACING } from '../../theme/tokens';
import { t } from '../../i18n';

const NO_PHOTOS: AppPhoto[] = [];

/**
 * Eén fotoalbum.
 *
 * Het raster is een mozaïek (`components/PhotoMosaic.tsx`) van rand tot rand,
 * onder de grote titel: drie kolommen op een telefoon, vier vanaf 600 pt en vijf
 * vanaf 840 (Glas, eind november 2026). Tikken opent de viewer, waarin je veegt
 * en knijpt (zie `components/PhotoViewer.tsx`). Het origineel wordt enkel
 * opgehaald wanneer iemand het bewaart of deelt: dat zijn bestanden van tien
 * megabyte en meer, en een album dat die allemaal inlaadt, laadt niet.
 *
 * **Een album met delen krijgt chips onder de titel**, zoals de tabs op de site
 * (`AlbumTabViewer`): vanaf twee delen, elk met zijn aantal foto's. De viewer
 * bladert dan binnen het deel dat openstaat. Een server die geen `subAlbums`
 * stuurt, of één deel, toont gewoon alle foto's.
 */
export default function AlbumScreen() {
  const { locale } = useApp();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const layout = useLayout();
  const columns = mosaicColumns(layout);
  const list = useRef<FlatList<MosaicRow>>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState<'bewaren' | 'delen' | null>(null);
  // Kort vinkje na het bewaren. Een melding wegklikken voor elke foto die je
  // bewaart, is meer werk dan het bewaren zelf.
  const [justSaved, setJustSaved] = useState(false);
  const [part, setPart] = useState<string | null>(null);

  const resource = useResource(`album:${slug}`, () => fetchAlbum(locale, slug), `${locale}:${slug}`);

  // Blader je door, dan hoort het vinkje bij de vorige foto en niet bij deze.
  const changeIndex = useCallback((next: number) => {
    setOpenIndex(next);
    setJustSaved(false);
  }, []);

  const album = resource.data;
  const parts = album?.subAlbums && album.subAlbums.length > 1 ? album.subAlbums : null;
  const activePart = parts ? (parts.find((sub) => sub.id === part) ?? parts[0]) : null;
  const photos = activePart ? activePart.photos : (album?.photos ?? NO_PHOTOS);
  const rows = useMemo(() => mosaicRows(photos, columns), [photos, columns]);

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (resource.loading || !album) {
    return (
      <GlassScroll title="">
        {resource.loading ? (
          <Loading label={t('Album ophalen', 'Loading album')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const open = openIndex === null ? null : photos[openIndex];

  /**
   * Bewaren of delen van de foto die openstaat.
   *
   * De uitkomsten krijgen elk hun eigen melding. "Geweigerd" is bewust geen
   * fout: iemand die geen toegang tot zijn fotobibliotheek wil geven, heeft een
   * keuze gemaakt, en dan wijzen we op de deelknop in plaats van te zeuren.
   */
  const handle = async (kind: 'bewaren' | 'delen') => {
    if (!open || !open.downloadUrl || busy) return;
    setBusy(kind);
    try {
      const outcome: SaveOutcome =
        kind === 'bewaren'
          ? await savePhotoToLibrary(open.downloadUrl, open.filename)
          : await sharePhoto(open.downloadUrl, open.filename);

      if (outcome.status === 'bewaard') {
        setJustSaved(true);
        setTimeout(() => setJustSaved(false), 2000);
      } else if (outcome.status === 'geweigerd') {
        Alert.alert(
          t('Geen toegang tot je fotos', 'No access to your photos'),
          t('De app mag niets aan je fotobibliotheek toevoegen. Je kan dat aanzetten in de instellingen van je telefoon, of de foto delen en van daaruit bewaren.', 'The app is not allowed to add to your photo library. You can turn that on in your phone settings, or share the photo and save it from there.'),
        );
      } else if (outcome.status === 'mislukt') {
        Alert.alert(t('Dat lukte niet', 'That did not work'), outcome.reason);
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <GlassList
        // Draait een tablet, dan verandert het aantal kolommen en daarmee elke rij
        // van het raster: dan een nieuwe lijst, en niet een oude die ergens midden
        // in het album blijft staan met rijen die er niet meer zijn.
        key={columns}
        ref={list}
        title={album.title}
        subtitle={[
          photoCount(album.photoCount, locale),
          album.date ? formatLongDate(album.date, locale) : null,
        ]
          .filter(Boolean)
          .join(' · ')}
        // Het raster loopt van rand tot rand, dus de titel staat ook op een tablet links.
        width="full"
        headChildren={
          parts && activePart ? (
            <ChipRow<string>
              accessibilityLabel={t('Onderdelen van het album', 'Parts of the album')}
              value={activePart.id}
              onChange={(next) => {
                setPart(next);
                setOpenIndex(null);
                // Een ander deel begint bovenaan, niet halverwege het vorige.
                list.current?.scrollToOffset({ offset: 0, animated: false });
              }}
              options={parts.map((sub) => ({ value: sub.id, label: sub.title, count: sub.photoCount }))}
            />
          ) : undefined
        }
        data={rows}
        keyExtractor={(row) => row.photos[0].id}
        initialNumToRender={4}
        maxToRenderPerBatch={6}
        windowSize={7}
        removeClippedSubviews
        renderItem={({ item }) => (
          <MosaicRowView row={item} columns={columns} width={layout.width} total={photos.length} onOpen={changeIndex} />
        )}
        ListEmptyComponent={
          <View style={{ paddingHorizontal: layout.inset }}>
            <Empty
              flush
              title={t('Leeg album', 'Empty album')}
              hint={t("Er staan nog geen foto's in dit album.", 'There are no photos in this album yet.')}
            />
          </View>
        }
      />

      <PhotoViewer
        photos={photos}
        index={openIndex}
        onIndexChange={changeIndex}
        onClose={() => setOpenIndex(null)}
        actions={
          /* Een server van vóór deze functie stuurt geen `downloadUrl` mee. Dan
             tonen we de knoppen niet, in plaats van ze te laten falen met een
             melding waar niemand iets aan heeft. De app kan met een oudere site
             praten; dat is het hele punt van de versie in het API-pad. */
          open?.downloadUrl ? (
            <View style={styles.actions}>
              <ViewerButton
                icon={Share2}
                accessibilityLabel={t('Deel deze foto', 'Share this photo')}
                busy={busy === 'delen'}
                disabled={busy !== null}
                onPress={() => void handle('delen')}
              />
              {/* Het vinkje zit in de knop zelf en niet enkel in een melding: zo
                  zie je aan de knop, in de kleur van wat gekozen is, dat deze foto
                  binnen is. */}
              <ViewerButton
                icon={justSaved ? Check : Download}
                accessibilityLabel={justSaved ? t('Bewaard', 'Saved') : t('Bewaar deze foto', 'Save this photo')}
                busy={busy === 'bewaren'}
                selected={justSaved}
                disabled={busy !== null}
                onPress={() => void handle('bewaren')}
              />
            </View>
          ) : null
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: SPACING.sm },
});
