import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Play } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { AppAftermovie, AppPublication } from '../api/contract';
import { mediaUrl } from '../api/client';
import { fetchMedia } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { GlassSurface } from '../components/glass/GlassSurface';
import { GlassScroll } from '../components/head';
import { MagazineReader } from '../components/MagazineReader';
import { Empty, ErrorState, Loading, SectionHeading, StaleNotice } from '../components/ui';
import { useApp } from '../state/app';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

const KIND_LABEL: Record<AppPublication['kind'], string> = {
  bakske: "'t Bakske",
  'ir-reeel': 'Ir.Reëel',
};

/** In deze volgorde op de plank, zoals op /media. */
const KINDS: AppPublication['kind'][] = ['bakske', 'ir-reeel'];

/**
 * Media: de magazines en de aftermovies. Sinds eind november 2026 staan de
 * fotoalbums niet meer hier maar op een eigen scherm (`albums.tsx`, "Foto's"):
 * wie Foto's aantikte, kwam hier uit en moest dan nog zoeken.
 *
 * - **Magazines** eerst, want die lees je elke week: het laatste nummer van elk
 *   blad met zijn kaft, de oudere nummers als kleine kaften in een rij. Een lijst
 *   met elk nummer onder elkaar groeit elke week en zegt niets over wat erin staat.
 * - **Aftermovies** eronder: posters in 16:9 met een afspeelknop van glas. Op een
 *   telefoon een rij die opzij scrolt, op een tablet een raster.
 *
 * Op de site hangen de aftermovies op een navy band met het technische patroon
 * en staan de magazines op lichtblauw, als een plank. In Glas (eind november
 * 2026) zijn het twee gewone delen op papier, zoals elk ander scherm.
 */
export default function MediaScreen() {
  const { locale } = useApp();
  const resource = useResource('media', () => fetchMedia(locale), locale);
  const title = 'Media';

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (resource.loading) {
    return (
      <GlassScroll title={title}>
        <Loading label={t('Media ophalen', 'Loading media')} />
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

  const { aftermovies, publications } = resource.data;

  return (
    <GlassScroll
      title={title}
      subtitle={t("'t Bakske, Ir.Reëel en de aftermovies", "'t Bakske, Ir.Reëel and the aftermovies")}
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      contentContainerStyle={styles.content}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      {publications.length > 0 ? <Magazines publications={publications} /> : null}
      {aftermovies.length > 0 ? <Aftermovies movies={aftermovies} /> : null}
      {publications.length === 0 && aftermovies.length === 0 ? (
        <Empty
          flush
          title={t('Nog niets', 'Nothing yet')}
          hint={t('Magazines en aftermovies verschijnen hier zodra ze online staan.', 'Magazines and aftermovies show up here as soon as they are online.')}
        />
      ) : null}
    </GlassScroll>
  );
}

/**
 * De aftermovies, als `.vtk-media-video-section` op de site maar op papier. Een
 * telefoon krijgt een rij die opzij scrolt; een tablet een raster met twee
 * kolommen vanaf 600 pt en drie vanaf 840 (`useLayout().columns`).
 */
function Aftermovies({ movies }: { movies: AppAftermovie[] }) {
  const layout = useLayout();

  if (layout.regular) {
    const columns = layout.columns;
    return (
      <View style={styles.section}>
        <SectionHeading flush>Aftermovies</SectionHeading>
        <View style={styles.grid}>
          {rowsOf(movies, columns).map((row) => (
            <View key={row[0].id} style={styles.gridRow}>
              {row.map((movie) => (
                <Poster key={movie.id} movie={movie} style={styles.gridCell} />
              ))}
              {/* Een onvolle rij mag niet uitrekken tot de volle breedte. */}
              {Array.from({ length: columns - row.length }, (_, index) => (
                <View key={index} style={styles.gridCell} />
              ))}
            </View>
          ))}
        </View>
      </View>
    );
  }

  // Breed, maar met de volgende poster nog net in beeld.
  const posterWidth = Math.min(320, layout.width - layout.inset * 2 - 40);
  return (
    <View style={styles.section}>
      <SectionHeading flush>Aftermovies</SectionHeading>
      <FlatList
        data={movies}
        keyExtractor={(movie) => movie.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={posterWidth + SPACING.md}
        decelerationRate="fast"
        style={{ marginHorizontal: -layout.inset }}
        contentContainerStyle={[styles.strip, { paddingHorizontal: layout.inset }]}
        renderItem={({ item }) => <Poster movie={item} style={{ width: posterWidth }} />}
      />
    </View>
  );
}

/** Eén aftermovie: de poster met de afspeelknop en de titel. De video staat op YouTube of Vimeo. */
function Poster({ movie, style }: { movie: AppAftermovie; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(`Speel ${movie.title}`, `Play ${movie.title}`)}
      accessibilityHint={t('Opent een browser', 'Opens a browser')}
      onPress={() => void WebBrowser.openBrowserAsync(movie.externalUrl)}
      style={({ pressed }) => [styles.movie, style, pressed && styles.pressed]}
    >
      <View style={styles.poster}>
        {movie.posterUrl ? (
          <Image
            source={{ uri: mediaUrl(movie.posterUrl) as string }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
            cachePolicy="memory-disk"
          />
        ) : null}
        {/* De afspeelknop zweeft boven de poster, dus glas, zoals een knop in de
            balk; zonder Liquid Glass een wit rondje. Hij is enkel een teken: de
            hele poster is de knop. */}
        <GlassSurface fallback="raised" pointerEvents="none" style={styles.play}>
          <Play color={COLORS.strong} fill={COLORS.strong} size={22} style={styles.playIcon} />
        </GlassSurface>
      </View>
      <Text style={styles.movieTitle} numberOfLines={2}>
        {movie.title}
      </Text>
    </Pressable>
  );
}

/** Deelt een lijst op in rijen van `size`, voor een raster. */
function rowsOf<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += size) rows.push(items.slice(index, index + size));
  return rows;
}

/** Valt er iets te openen: bladzijden voor de lezer, of anders de pdf. */
function canOpen(item: AppPublication): boolean {
  return Boolean(item.pages?.length || item.url);
}

/**
 * De plank van `MagazineShelf` op de site: het laatste nummer van elk blad vooraan.
 *
 * Een nummer opent in de lezer hieronder, als de server zijn bladzijden al
 * getekend heeft. Daarvoor ging het naar de browser, en Chrome op Android toont
 * een pdf niet maar downloadt hem. Zonder bladzijden (net geüpload, of een
 * oudere server) gaat het nog altijd naar de browser.
 */
function Magazines({ publications }: { publications: AppPublication[] }) {
  const layout = useLayout();
  // De server stuurt nieuwste eerst; het eerste van elk blad is dus het laatste nummer.
  const latest = KINDS.map((kind) => publications.find((item) => item.kind === kind)).filter(
    (item): item is AppPublication => Boolean(item),
  );
  const older = publications.filter((item) => !latest.includes(item));
  const [reading, setReading] = useState<{ publication: AppPublication; page: number } | null>(null);
  // De kleine kaften zijn op een tablet iets groter: daar is de plaats er.
  const smallWidth = layout.regular ? 96 : 76;

  const open = (item: AppPublication) => {
    if (item.pages?.length) setReading({ publication: item, page: 0 });
    else if (item.url) void WebBrowser.openBrowserAsync(item.url);
  };

  return (
    <View style={styles.shelf}>
      <View style={styles.section}>
        <SectionHeading flush>Magazines</SectionHeading>
        <View style={styles.latest}>
          {latest.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={t(`${item.title} openen`, `Open ${item.title}`)}
              disabled={!canOpen(item)}
              onPress={() => open(item)}
              style={({ pressed }) => [styles.issue, pressed && styles.pressed]}
            >
              <Text style={styles.kicker}>{KIND_LABEL[item.kind].toUpperCase()}</Text>
              <MagazineCover publication={item} style={styles.coverLarge} />
              <Text style={styles.issueTitle} numberOfLines={2}>
                {item.issue ?? item.title}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {older.length > 0 ? (
        <View style={styles.section}>
          <SectionHeading flush>{t('Eerdere nummers', 'Earlier issues')}</SectionHeading>
          <FlatList
            data={older}
            keyExtractor={(item) => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            // Een rij loopt tot tegen de rand van het scherm, zodat de laatste kaft
            // zichtbaar doorloopt in plaats van afgesneden te lijken.
            style={{ marginHorizontal: -layout.inset }}
            contentContainerStyle={[styles.strip, { paddingHorizontal: layout.inset }]}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(`${item.title} openen`, `Open ${item.title}`)}
                disabled={!canOpen(item)}
                onPress={() => open(item)}
                style={({ pressed }) => [styles.small, { width: smallWidth }, pressed && styles.pressed]}
              >
                <MagazineCover publication={item} style={[styles.coverSmall, { width: smallWidth }]} compact />
                <Text style={styles.smallLabel} numberOfLines={2}>
                  {item.issue ?? item.title}
                </Text>
              </Pressable>
            )}
          />
        </View>
      ) : null}

      <MagazineReader
        publication={reading?.publication ?? null}
        page={reading?.page ?? null}
        onPageChange={(page) => setReading((current) => (current ? { ...current, page } : current))}
        onClose={() => setReading(null)}
      />
    </View>
  );
}

/**
 * De kaft: bladzijde 1, waarvan we de bovenkant tonen, zoals de site in het
 * nieuws doet. Een nummer van voor de kaften krijgt een blanco blad met de naam,
 * zodat de plank geen gat heeft.
 */
function MagazineCover({
  publication,
  style,
  compact = false,
}: {
  publication: AppPublication;
  style: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  return (
    <View style={[styles.paper, style]}>
      {publication.coverUrl ? (
        <Image
          source={{ uri: mediaUrl(publication.coverUrl) as string }}
          style={styles.coverImage}
          contentFit="cover"
          contentPosition="top"
          transition={200}
          recyclingKey={publication.id}
          // Een kaft verandert nooit; eens binnen hoeft ze niet opnieuw.
          cachePolicy="memory-disk"
        />
      ) : (
        <View style={[styles.blank, compact && styles.blankCompact]}>
          <Text style={[styles.blankName, compact && styles.blankNameCompact]} numberOfLines={2}>
            {KIND_LABEL[publication.kind]}
          </Text>
          <View style={[styles.blankRule, compact && styles.blankRuleCompact]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  pressed: { opacity: 0.85 },
  section: { gap: SPACING.md },
  strip: { gap: SPACING.md },

  grid: { gap: SPACING.lg },
  gridRow: { flexDirection: 'row', gap: SPACING.md },
  gridCell: { flex: 1 },

  movie: { gap: SPACING.sm + 2 },
  poster: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    // Zonder poster: het lichtblauwe vlak van een foto die nog komt.
    backgroundColor: COLORS.paper2,
  },
  play: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Een driehoek staat optisch links van het midden; een paar punten opschuiven.
  playIcon: { marginLeft: 3 },
  movieTitle: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.ink },

  shelf: { gap: SPACING.xl },
  latest: { flexDirection: 'row', gap: SPACING.md },
  issue: { flex: 1, maxWidth: '50%', gap: SPACING.sm },
  kicker: { ...TYPE.caption2, fontFamily: FONTS.semibold, letterSpacing: 0.6, color: COLORS.muted },
  issueTitle: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.ink, marginTop: 2 },
  small: { gap: 6 },
  smallLabel: { ...TYPE.caption, color: COLORS.body },

  // Een blad papier: wit en nauwelijks afgerond, met een haarlijn in plaats van
  // de schaduw van vroeger (Glas: geen schaduw op inhoud).
  paper: {
    backgroundColor: COLORS.surface,
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.line,
  },
  coverLarge: { width: '100%', aspectRatio: 3 / 4 },
  coverSmall: { aspectRatio: 3 / 4, borderRadius: 4 },
  coverImage: { width: '100%', height: '100%' },
  blank: { flex: 1, padding: SPACING.md, gap: SPACING.sm },
  blankCompact: { padding: 6, gap: 4 },
  blankName: { ...TYPE.title3, fontFamily: FONTS.bold, letterSpacing: -0.5, color: COLORS.ink },
  blankNameCompact: { ...TYPE.caption2, fontFamily: FONTS.bold, letterSpacing: 0 },
  // Een navy streep onder de naam, als de kop van een blad. Tot Glas was ze geel.
  blankRule: { width: 40, height: 3, backgroundColor: COLORS.strong },
  blankRuleCompact: { width: 18, height: 2 },
});
