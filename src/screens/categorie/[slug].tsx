import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';

import * as WebBrowser from 'expo-web-browser';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { baseUrl } from '../../api/client';
import type { AppCategoryPage } from '../../api/contract';
import { fetchCategory } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { GlassScroll } from '../../components/head';
import { CardList, Empty, ErrorState, ListRow, Loading } from '../../components/ui';
import { useApp } from '../../state/app';
import { useTabRouter } from '../../navigation';
import { COLORS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { t } from '../../i18n';

/** De foto links in een rij. */
const PHOTO = 64;

/** Waar de haarlijn tussen twee pagina's begint: bij de tekst, naast de foto. */
const PAGE_TEXT_INSET = SPACING.lg + PHOTO + SPACING.md;

/**
 * De pagina's onder één categorie.
 *
 * Brede rijen met een vierkante foto links, zoals de categoriepagina's op de
 * site, in een gegroepeerde lijst (Glas, eind november 2026). Geen kaartenraster:
 * de meeste pagina's hebben geen samenvatting, en een raster van titels zegt
 * bijna niets.
 */
export default function CategorieScreen() {
  const router = useTabRouter();
  const { locale } = useApp();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const resource = useResource(
    `categorie:${slug}`,
    () => fetchCategory(locale, slug),
    `${locale}:${slug}`,
  );

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (resource.loading || !resource.data) {
    return (
      <GlassScroll title="">
        {resource.loading ? (
          <Loading />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const category = resource.data;

  const openLink = (href: string) => {
    const url = /^https?:\/\//i.test(href) ? href : `${baseUrl()}${href}`;
    void WebBrowser.openBrowserAsync(url);
  };

  return (
    <GlassScroll title={category.label} subtitle={category.intro} contentContainerStyle={styles.content}>
      {category.pages.length > 0 ? (
        <CardList inset={0} separatorInset={PAGE_TEXT_INSET}>
          {category.pages.map((page) => (
            <PageRow key={page.slug} page={page} onPress={() => router.push(`/pagina/${page.slug}`)} />
          ))}
        </CardList>
      ) : null}

      {/* De menu-items staan onder de pagina's, net als op de site, in een eigen
          groep: het zijn bestemmingen elders en geen inhoud van deze categorie. */}
      {category.links.length > 0 ? (
        <CardList inset={0}>
          {category.links.map((link) => (
            <ListRow key={link.id} title={link.label} accessory="external" onPress={() => openLink(link.href)} />
          ))}
        </CardList>
      ) : null}

      {category.pages.length === 0 && category.links.length === 0 ? (
        <Empty
          flush
          title={t('Nog niets hier', 'Nothing here yet')}
          hint={t("Er staan nog geen pagina's onder deze categorie.", 'There are no pages in this category yet.')}
        />
      ) : null}
    </GlassScroll>
  );
}

/** Een pagina: de foto links (of het lichtblauwe vlak), de titel en de samenvatting. */
function PageRow({ page, onPress }: { page: AppCategoryPage; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={page.title}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      {page.imageUrl ? (
        <Image cachePolicy="memory-disk" source={{ uri: page.imageUrl }} style={styles.photo} contentFit="cover" />
      ) : (
        <View style={[styles.photo, styles.photoEmpty]} />
      )}
      <View style={styles.text}>
        <Text style={styles.title}>{page.title}</Text>
        {page.excerpt ? (
          <Text style={styles.excerpt} numberOfLines={3}>
            {page.excerpt}
          </Text>
        ) : null}
      </View>
      <ChevronRight color={COLORS.muted} size={18} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  rowPressed: { backgroundColor: COLORS.wash },
  photo: { width: PHOTO, height: PHOTO, borderRadius: RADIUS.sm, backgroundColor: COLORS.paper2 },
  photoEmpty: { borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.line },
  text: { flex: 1, gap: 2 },
  title: { ...TYPE.headline, color: COLORS.ink },
  excerpt: { ...TYPE.subhead, color: COLORS.muted },
});
