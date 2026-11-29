import { Image } from 'expo-image';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import type { AppAlbum, AppLocale } from '../api/contract';
import { formatShortDate } from '../format';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { DatePin } from './DatePin';

/** "1 foto", "386 foto's". */
export function photoCount(count: number, locale: AppLocale): string {
  const number = count.toLocaleString(locale === 'en' ? 'en-GB' : 'nl-BE');
  if (locale === 'en') return `${number} photo${count === 1 ? '' : 's'}`;
  return `${number} foto${count === 1 ? '' : "'s"}`;
}

function accessibleName(album: AppAlbum, locale: AppLocale): string {
  return `${album.title}, ${photoCount(album.photoCount, locale)}`;
}

/**
 * Een album als staande tegel: de cover in 4:5, daaronder de titel en één regel
 * met de datum en het aantal foto's.
 *
 * De datum staat er omdat dertig titels meer dan eens voorkomen ("Schuimfuif"
 * drie keer), het aantal omdat het verschil tussen tien en zeventienhonderd foto's
 * bepaalt of je er nu aan begint. Eén regel en niet twee: onder een rij covers
 * leest grijze tekst anders als een tabel.
 */
export function AlbumTile({
  album,
  withYear,
  style,
}: {
  album: AppAlbum;
  /** Het jaar bij de datum; overbodig in de lijst per jaar. */
  withYear: boolean;
  /** De breedte; die verschilt tussen de rij op Media en het raster. */
  style?: StyleProp<ViewStyle>;
}) {
  const router = useTabRouter();
  const { locale } = useApp();
  const meta = [
    album.date ? formatShortDate(album.date, locale, withYear) : null,
    photoCount(album.photoCount, locale),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibleName(album, locale)}
      onPress={() => router.push(`/album/${album.slug}`)}
      style={({ pressed }) => [styles.tile, style, pressed && styles.pressed]}
    >
      <Cover uri={album.coverUrl} recyclingKey={album.slug} style={styles.tileCover} />
      <Text style={styles.tileTitle} numberOfLines={2}>
        {album.title}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        {meta}
      </Text>
    </Pressable>
  );
}

/**
 * Het album dat een lijst opent, in de taal van de evenementtegel: een witte cel
 * met een brede foto, de witte datumpin over de onderrand en de titel eronder
 * (Glas, eind november 2026: geen schaduw meer en geen gele lijn onder de titel).
 * Dezelfde tegel als in de kalender, zodat een album en het evenement waar het
 * bij hoort er als familie uitzien.
 *
 * Hij gebruikt de cover in schermmaat (`coverPreviewUrl`): de thumbnail is 250 px
 * en wordt over de hele breedte van een telefoon wazig. Een oudere server stuurt
 * die niet mee, en dan is wazig beter dan niets.
 *
 * Op een tablet is de foto breder dan hoog (2:1 in plaats van 16:10): over de
 * leesbreedte van een tablet nam een tegel in 16:10 bijna het hele scherm in.
 */
export function AlbumFeature({ album }: { album: AppAlbum }) {
  const router = useTabRouter();
  const { locale } = useApp();
  const layout = useLayout();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibleName(album, locale)}
      onPress={() => router.push(`/album/${album.slug}`)}
      style={({ pressed }) => [styles.feature, pressed && styles.pressed]}
    >
      <View>
        <Cover
          uri={album.coverPreviewUrl ?? album.coverUrl}
          recyclingKey={album.slug}
          style={[styles.featureCover, { aspectRatio: layout.regular ? 2 : 16 / 10 }]}
        />
        {album.date ? (
          <View style={styles.pin}>
            {/* De schaduw mag: de pin hangt over de foto. */}
            <DatePin iso={album.date} locale={locale} shadow />
          </View>
        ) : null}
      </View>
      <View style={[styles.featureBody, album.date ? styles.featureBodyPinned : null]}>
        <Text style={styles.featureTitle} numberOfLines={2}>
          {album.title}
        </Text>
        <Text style={styles.meta}>{photoCount(album.photoCount, locale)}</Text>
      </View>
    </Pressable>
  );
}

function Cover({
  uri,
  recyclingKey,
  style,
}: {
  uri: string | null;
  recyclingKey: string;
  style: StyleProp<ImageStyle>;
}) {
  return (
    <Image cachePolicy="memory-disk"
      source={uri ? { uri } : null}
      // Geen foto: het lichtblauwe vlak van de site, met een rand zodat het
      // niet wegvalt tegen het papier.
      style={[style, uri ? styles.coverBase : styles.coverEmpty]}
      contentFit="cover"
      transition={200}
      // Zonder dit hergebruikt een lijst een view met de vorige cover er nog in
      // terwijl de nieuwe binnenkomt; bij tweehonderd albums zie je dat.
      recyclingKey={recyclingKey}
    />
  );
}

/** De maat van een `DatePin` (`md`), om de titel ernaast vrij te houden. */
const PIN = 60;

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  coverBase: { backgroundColor: COLORS.paper2 },
  coverEmpty: { backgroundColor: COLORS.paper2, borderWidth: 1, borderColor: COLORS.line },

  tile: { gap: 2 },
  tileCover: { width: '100%', aspectRatio: 4 / 5, borderRadius: RADIUS.md },
  tileTitle: {
    ...TYPE.subhead,
    fontFamily: FONTS.semibold,
    color: COLORS.ink,
    marginTop: SPACING.sm,
  },
  meta: { ...TYPE.footnote, color: COLORS.muted },

  feature: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
  },
  featureCover: {
    width: '100%',
    borderTopLeftRadius: RADIUS.card,
    borderTopRightRadius: RADIUS.card,
  },
  // Hangt over de onderrand van de foto, zoals `.ev-card-pin` op de site.
  pin: { position: 'absolute', right: SPACING.md, bottom: -22 },
  featureBody: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md + 2,
    gap: 4,
  },
  // Ruimte rechts voor de pin, zodat een lange titel er niet onder loopt.
  featureBodyPinned: { paddingRight: PIN + SPACING.md + SPACING.sm },
  featureTitle: { ...TYPE.headline, color: COLORS.ink },
});
