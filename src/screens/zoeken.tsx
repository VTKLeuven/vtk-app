
import * as WebBrowser from 'expo-web-browser';
import { ChevronRight, ExternalLink, History } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { baseUrl } from '../api/client';
import { findCourses, findPlaces, findSongs, suggestedPlaces, type AppPlace } from '../appIndex';
import { search } from '../api/endpoints';
import { nativeRouteFor } from '../nativeRoute';
import type { AppSearchResult } from '../api/contract';
import { PageHead } from '../components/PageHead';
import { SearchField } from '../components/SearchField';
import { CardList, Empty, ErrorState, Loading, SectionHeading } from '../components/ui';
import { clearSearches, rememberSearch, useRecentSearches } from '../recentSearches';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { CARD_SHADOW } from '../components/HomeSection';
import { t } from '../i18n';
import { TabBarSpacer } from '../components/TabBar';

/** Wachttijd voor een getikte letter een zoekopdracht wordt. */
const DEBOUNCE_MS = 350;

/**
 * Zoeken in de app en op de site.
 *
 * Bovenaan staat meteen, zonder netwerk, wat de app zelf heeft: een scherm, een
 * instelling, een van je vakken, een liedje (`src/appIndex.ts`, december 2026). Eronder wat de server vindt
 * op vtk.be. Zonder zoekterm staan er je laatste zoektermen en enkele schermen die je
 * anders niet snel tegenkomt.
 *
 * Bewust geen `useResource`: dit zoekt bij elke aanslag opnieuw en heeft dus
 * geen leescache nodig; wat er gisteren gevonden werd, wil niemand terugzien.
 * De vertraging van 350 ms bestaat om niet per letter een zoekopdracht te doen,
 * en de teller `sequence` zorgt dat een traag antwoord op "gala" nooit een
 * sneller antwoord op "galabal" overschrijft.
 */
export default function ZoekenScreen() {
  const router = useTabRouter();
  const { locale, viewer, bootstrap } = useApp();
  const recent = useRecentSearches();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AppSearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const term = query.trim();
  const typing = term.length >= 2;
  const places = typing ? [...findPlaces(term, viewer, bootstrap?.abilities), ...findCourses(term, viewer), ...findSongs(term)] : [];

  useEffect(() => {
    if (term.length < 2) {
      setResults([]);
      setSearched(false);
      setBusy(false);
      setFailed(false);
      return;
    }

    let current = true;
    setBusy(true);
    const timer = setTimeout(() => {
      search(locale, term)
        .then((outcome) => {
          if (!current) return;
          setResults(outcome.results);
          setSearched(outcome.searched);
          setFailed(false);
        })
        .catch(() => {
          if (!current) return;
          setResults([]);
          setFailed(true);
        })
        .finally(() => {
          if (current) setBusy(false);
        });
    }, DEBOUNCE_MS);

    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [term, locale, attempt]);

  const openPlace = (place: AppPlace) => {
    if (typing) rememberSearch(term);
    router.push(place.params ? { pathname: place.pathname, params: place.params } : place.pathname);
  };

  /**
   * Elk resultaat van vtk.be opent in de app: een evenement, een pagina uit het
   * CMS, een album en een menu-item met een eigen scherm (`nativeRouteFor`) op
   * hun scherm, en wat geen scherm heeft (een formulier, het contact) als pagina
   * van vtk.be in de app (`web.tsx`). Enkel een andere site (het
   * uitleenmateriaal op logistiek.vtk.be, een externe link) gaat naar de
   * browser. Tot november 2026 opende alles behalve een evenement in de browser.
   */
  const open = (result: AppSearchResult) => {
    rememberSearch(term);
    if (result.kind === 'event') {
      router.push(`/evenement/${result.id}`);
      return;
    }
    const route = inAppRoute(result);
    if (route) {
      const [pathname, query] = route.split('?');
      router.push(query ? { pathname, params: Object.fromEntries(new URLSearchParams(query)) } : pathname);
      return;
    }
    const href = absolute(result.href);
    if (isSite(href)) {
      router.push({ pathname: '/web', params: { url: href, title: result.title } });
      return;
    }
    void WebBrowser.openBrowserAsync(href);
  };

  return (
    <>
      <FlatList
        ListFooterComponent={<TabBarSpacer />}
        data={results}
        keyExtractor={(result) => `${result.kind}:${result.id}`}
        style={styles.root}
        contentContainerStyle={styles.list}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        // De kop en het zoekveld staan in de lijst en schuiven mee weg.
        ListHeaderComponent={
          <View style={styles.headWrap}>
            <View style={styles.overscroll} />
            <PageHead title={t('Zoeken', 'Search')} subtitle={t("Schermen, instellingen, activiteiten, pagina's en liedjes", 'Screens, settings, activities, pages and songs')} />

            <SearchField
              value={query}
              onChange={setQuery}
              placeholder={t('Waar zoek je naar?', 'What are you looking for?')}
              label={t('Zoekterm', 'Search term')}
              autoFocus
            />

            {typing ? (
              <>
                {places.length > 0 ? (
                  <View style={styles.section}>
                    <SectionHeading>{t('In de app', 'In the app')}</SectionHeading>
                    <PlaceList places={places} onOpen={openPlace} />
                  </View>
                ) : null}
                {results.length > 0 ? (
                  <View style={styles.section}>
                    <SectionHeading>{t('Op vtk.be', 'On vtk.be')}</SectionHeading>
                  </View>
                ) : null}
              </>
            ) : (
              <>
                {recent.length > 0 ? (
                  <View style={styles.section}>
                    <View style={styles.recentHead}>
                      <SectionHeading>{t('Laatst gezocht', 'Recent searches')}</SectionHeading>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('Laatste zoektermen wissen', 'Clear recent searches')}
                        onPress={clearSearches}
                        hitSlop={12}
                      >
                        <Text style={styles.clear}>{t('Wissen', 'Clear')}</Text>
                      </Pressable>
                    </View>
                    <View style={styles.pills}>
                      {recent.map((item) => (
                        <Pressable
                          key={item}
                          accessibilityRole="button"
                          accessibilityLabel={t(`Zoek opnieuw naar ${item}`, `Search again for ${item}`)}
                          onPress={() => setQuery(item)}
                          style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
                        >
                          <History color={COLORS.muted} size={14} />
                          <Text style={styles.pillText} numberOfLines={1}>
                            {item}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
                <View style={styles.section}>
                  <SectionHeading>{t('Misschien zoek je dit', 'You might be looking for')}</SectionHeading>
                  <PlaceList places={suggestedPlaces(viewer)} onOpen={openPlace} />
                </View>
              </>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.title}
            onPress={() => open(item)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.text}>
              <Text style={styles.title}>{item.title}</Text>
              {item.meta ? <Text style={styles.meta}>{item.meta}</Text> : null}
              {item.snippet ? (
                <Text style={styles.snippet} numberOfLines={2}>
                  {item.snippet}
                </Text>
              ) : null}
            </View>
            {leavesApp(item) ? <ExternalLink color={COLORS.muted} size={16} /> : null}
          </Pressable>
        )}
        ListEmptyComponent={
          !typing ? undefined : failed ? (
            <ErrorState
              message={t('Zoeken op vtk.be lukt nu niet. Kijk je verbinding na.', "Searching vtk.be isn't working right now. Check your connection.")}
              onRetry={() => {
                setFailed(false);
                setAttempt((count) => count + 1);
              }}
            />
          ) : busy || !searched ? (
            <Loading label={t('Zoeken op vtk.be', 'Searching vtk.be')} />
          ) : places.length > 0 ? (
            <Text style={styles.nothing}>{t(`Op vtk.be zelf staat er niets over "${term}".`, `There is nothing about "${term}" on vtk.be itself.`)}</Text>
          ) : (
            <Empty title={t('Niets gevonden', 'Nothing found')} hint={t(`Geen resultaten voor "${term}".`, `No results for "${term}".`)} />
          )
        }
      />
    </>
  );
}

/** Schermen en instellingen van de app: één kaart met rijen, met eronder waar het staat. */
function PlaceList({ places, onOpen }: { places: AppPlace[]; onOpen: (place: AppPlace) => void }) {
  return (
    <CardList inset={0}>
      {places.map((place) => (
        <Pressable
          key={place.key}
          accessibilityRole="button"
          accessibilityLabel={place.label}
          accessibilityHint={place.where}
          onPress={() => onOpen(place)}
          style={({ pressed }) => [styles.place, pressed && styles.pressed]}
        >
          <View style={styles.text}>
            <Text style={styles.title}>{place.label}</Text>
            <Text style={styles.meta}>{place.where}</Text>
          </View>
          <ChevronRight color={COLORS.muted} size={18} />
        </Pressable>
      ))}
    </CardList>
  );
}

/** Hoort dit adres bij de site waar de app mee praat (of bij vtk.be)? */
function isSite(href: string): boolean {
  try {
    const host = new URL(href).host;
    return host === new URL(baseUrl()).host || host === 'vtk.be' || host === 'www.vtk.be';
  } catch {
    return false;
  }
}

/**
 * Het scherm in de app voor een zoekresultaat van vtk.be, of `null`.
 *
 * Een pagina staat op `/<tab>/<slug>` of `/p/<slug>`, een album op
 * `/media/<slug>`, beide eventueel met `/en` ervoor. Een menu-item (`link`) is
 * een vast adres zoals `/piano`; dat vertaalt `nativeRouteFor`, net als in Meer.
 */
function inAppRoute(result: AppSearchResult): string | null {
  const href = absolute(result.href);
  // Cudi en een andere site: `nativeRouteFor` kent de winkel van cudi, al de rest is extern.
  if (!isSite(href)) return nativeRouteFor(href);
  let path: string;
  try {
    path = new URL(href).pathname.replace(/^\/en(?=\/|$)/, '').replace(/\/+$/, '');
  } catch {
    return null;
  }
  const native = nativeRouteFor(path || '/');
  if (native) return native;
  const parts = path.split('/').filter(Boolean);
  if (result.kind === 'album' && parts[0] === 'media' && parts.length === 2) return `/album/${parts[1]}`;
  if ((result.kind === 'page' || result.kind === 'link') && parts.length === 2 && parts[0] !== 'media') {
    return `/pagina/${parts[1]}`;
  }
  return null;
}

/** Gaat dit resultaat naar een andere site? Enkel dan het pijltje naar buiten. */
function leavesApp(result: AppSearchResult): boolean {
  return result.kind !== 'event' && inAppRoute(result) === null && !isSite(absolute(result.href));
}

/** Een menu-item komt soms als pad binnen ("/piano"); dat hoort bij de site. */
function absolute(href: string): string {
  return href.startsWith('/') ? `${baseUrl()}${href}` : href;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  list: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  headWrap: { marginHorizontal: -SPACING.lg, marginTop: -SPACING.lg },
  overscroll: { position: 'absolute', top: -1000, left: 0, right: 0, height: 1000, backgroundColor: COLORS.head },

  section: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.xl, gap: SPACING.sm },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 60,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 10,
  },
  recentHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  clear: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  pillText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink, flexShrink: 1 },
  nothing: { ...TYPE.small, color: COLORS.muted, textAlign: 'center', paddingVertical: SPACING.md },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.lg,
    ...CARD_SHADOW,
  },
  pressed: { backgroundColor: COLORS.paper2 },
  text: { flex: 1, gap: 2 },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  meta: { ...TYPE.small, color: COLORS.muted },
  snippet: { ...TYPE.small, color: COLORS.body },
});
