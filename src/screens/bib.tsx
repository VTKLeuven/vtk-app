import * as WebBrowser from 'expo-web-browser';
import { Star } from 'lucide-react-native';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppLibrary } from '../api/contract';
import { messageFor } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { OccupancyBar, useLibraries } from '../components/LibraryCard';
import { PageHead } from '../components/PageHead';
import { CardList, ErrorState, Loading, StaleNotice } from '../components/ui';
import { libraryStatusLine, occupancyLine, setFavoriteLibrary, useFavoriteLibrary } from '../library';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Bibliotheken: hoe vol de bibs van KU Leuven nu zitten, zoals de teller aan de
 * deur het telt. Een tik op een bib opent ze in KURT om een plaats te
 * reserveren; de ster maakt ze je favoriet, en die staat dan op Home onder
 * "Voor jou".
 *
 * Je favoriet staat bovenaan; de rest in de volgorde van de server. De gegevens
 * komen van de site (`/api/app/v1/bib`), die ze een minuut bewaart.
 */
export default function BibScreen() {
  const resource = useLibraries();
  const favorite = useFavoriteLibrary();

  if (resource.loading) return <Loading label={t('Bibliotheken ophalen', 'Loading libraries')} />;
  if (!resource.data) {
    return <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />;
  }

  const libraries = [...resource.data.libraries].sort(
    (a, b) => Number(b.id === favorite) - Number(a.id === favorite),
  );

  return (
    <HeadScroll
      head={<PageHead title={t('Bibliotheken', 'Libraries')} />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />
      }
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      <Text style={styles.intro}>
        {t(
          'Hoeveel mensen er nu binnen zijn, volgens KU Leuven Bibliotheken. Tik op een bib om een plaats te reserveren in KURT; met de ster zet je ze op Home.',
          'How many people are inside right now, according to KU Leuven Libraries. Tap a library to book a seat in KURT; the star puts it on Home.',
        )}
      </Text>
      <CardList inset={0}>
        {libraries.map((library) => (
          <Row
            key={library.id}
            library={library}
            favorite={library.id === favorite}
            // Een bezetting die niet vernieuwd raakte, tonen we niet: die kan een uur oud zijn.
            hideOccupancy={resource.stale}
          />
        ))}
      </CardList>
    </HeadScroll>
  );
}

function Row({ library, favorite, hideOccupancy }: { library: AppLibrary; favorite: boolean; hideOccupancy: boolean }) {
  const status = libraryStatusLine(library);
  const seats = hideOccupancy ? null : occupancyLine(library);

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={[library.name, status, seats].filter(Boolean).join(', ')}
        accessibilityHint={t('Reserveer een plaats in KURT', 'Book a seat in KURT')}
        onPress={() => void WebBrowser.openBrowserAsync(library.kurtUrl)}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <Text style={styles.name}>{library.name}</Text>
        <Text style={[styles.status, library.openNow && !library.unavailable && styles.open]}>{status}</Text>
        {hideOccupancy ? null : <OccupancyBar library={library} />}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: favorite }}
        accessibilityLabel={
          favorite
            ? t(`${library.name} is je favoriet`, `${library.name} is your favourite`)
            : t(`${library.name} als favoriet op Home`, `${library.name} as favourite on Home`)
        }
        hitSlop={8}
        onPress={() => setFavoriteLibrary(library.id)}
        style={({ pressed }) => [styles.star, pressed && styles.starPressed]}
      >
        <Star
          size={22}
          color={favorite ? COLORS.yellowDeep : COLORS.muted}
          fill={favorite ? COLORS.yellow : 'transparent'}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  intro: { ...TYPE.small, color: COLORS.muted },
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, paddingVertical: 14, paddingLeft: SPACING.lg, paddingRight: SPACING.sm, gap: 6 },
  pressed: { backgroundColor: COLORS.paper2 },
  name: { ...TYPE.cardTitle, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  status: { fontFamily: FONTS.medium, fontSize: 12.5, color: COLORS.muted },
  open: { fontFamily: FONTS.semibold, color: COLORS.okInk },
  star: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, alignSelf: 'stretch', justifyContent: 'center' },
  starPressed: { opacity: 0.6 },
});
