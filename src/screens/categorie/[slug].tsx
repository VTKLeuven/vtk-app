import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';

import * as WebBrowser from 'expo-web-browser';
import { ChevronRight, ExternalLink } from 'lucide-react-native';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { baseUrl } from '../../api/client';
import { fetchCategory } from '../../api/endpoints';
import { useResource } from '../../api/useResource';
import { PageHead } from '../../components/PageHead';
import { ScreenState } from '../../components/ScreenState';
import { Empty } from '../../components/ui';
import { useApp } from '../../state/app';
import { useTabRouter } from '../../navigation';
import { COLORS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../../components/HomeSection';
import { t } from '../../i18n';
import { TabBarSpacer } from '../../components/TabBar';

/**
 * De pagina's onder één categorie.
 *
 * Brede rijen met een vierkante foto links, zoals de categoriepagina's op de
 * site. Geen kaartenraster: de meeste pagina's hebben geen samenvatting, en een
 * raster van titels zegt bijna niets.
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

  if (resource.loading) return <ScreenState title={t('Categorie', 'Category')} resource={resource} />;
  if (!resource.data) {
    return <ScreenState title={t('Categorie', 'Category')} resource={resource} />;
  }

  const category = resource.data;
  // De menu-items staan onder de pagina's, net als op de site: het zijn
  // bestemmingen elders en geen inhoud van deze categorie.
  const rows = [
    ...category.pages.map((page) => ({ kind: 'page' as const, page })),
    ...category.links.map((link) => ({ kind: 'link' as const, link })),
  ];

  return (
    <>
      <FlatList
        ListFooterComponent={<TabBarSpacer />}
        // De kop schuift mee weg, zoals op een pagina; de lijst heeft haar eigen marge.
        ListHeaderComponent={
          <View style={styles.headWrap}>
            <View style={styles.overscroll} />
            <PageHead title={category.label} subtitle={category.intro} />
          </View>
        }
        data={rows}
        keyExtractor={(row) => (row.kind === 'page' ? `p:${row.page.slug}` : `l:${row.link.id}`)}
        style={styles.root}
        contentContainerStyle={styles.list}
        renderItem={({ item }) =>
          item.kind === 'page' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.page.title}
              onPress={() => router.push(`/pagina/${item.page.slug}`)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              {item.page.imageUrl ? (
                <Image cachePolicy="memory-disk" source={{ uri: item.page.imageUrl }} style={styles.photo} contentFit="cover" />
              ) : (
                <View style={[styles.photo, styles.photoEmpty]} />
              )}
              <View style={styles.text}>
                <Text style={styles.title}>{item.page.title}</Text>
                {item.page.excerpt ? (
                  <Text style={styles.excerpt} numberOfLines={3}>
                    {item.page.excerpt}
                  </Text>
                ) : null}
              </View>
              <ChevronRight color={COLORS.muted} size={18} />
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.link.label}
              onPress={() => {
                const url = /^https?:\/\//i.test(item.link.href)
                  ? item.link.href
                  : `${baseUrl()}${item.link.href}`;
                void WebBrowser.openBrowserAsync(url);
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={styles.text}>
                <Text style={styles.title}>{item.link.label}</Text>
              </View>
              <ExternalLink color={COLORS.muted} size={18} />
            </Pressable>
          )
        }
        ListEmptyComponent={
          <Empty title={t('Nog niets hier', 'Nothing here yet')} hint={t("Er staan nog geen pagina's onder deze categorie.", 'There are no pages in this category yet.')} />
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  list: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  headWrap: { marginHorizontal: -SPACING.lg, marginTop: -SPACING.lg, marginBottom: SPACING.xs },
  overscroll: { position: 'absolute', top: -1000, left: 0, right: 0, height: 1000, backgroundColor: COLORS.head },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.md,
    ...CARD_SHADOW,
  },
  pressed: { backgroundColor: COLORS.paper2 },
  photo: { width: 64, height: 64, borderRadius: RADIUS.sm, backgroundColor: COLORS.paper2 },
  photoEmpty: { borderWidth: 1, borderColor: COLORS.line },
  text: { flex: 1, gap: 3 },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  excerpt: { ...TYPE.small, color: COLORS.muted },
});
