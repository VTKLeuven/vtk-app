import * as WebBrowser from 'expo-web-browser';
import { ArrowUpRight, ChevronRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { baseUrl } from '../api/client';
import { search } from '../api/endpoints';
import { nativeRouteFor } from '../nativeRoute';
import type { AppSearchResult } from '../api/contract';
import { GlassList } from '../components/head';
import { SearchField } from '../components/SearchField';
import { Empty, GroupedItem, Loading } from '../components/ui';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { useLayout } from '../theme/layout';
import { COLORS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/** Wachttijd voor een getikte letter een zoekopdracht wordt. */
const DEBOUNCE_MS = 350;

/**
 * Zoeken op de site.
 *
 * Het zoekveld staat onder de grote titel en de resultaten als een gegroepeerde
 * lijst, zoals Zoeken in Instellingen op iOS (Glas, eind november 2026).
 *
 * Bewust geen `useResource`: dit zoekt bij elke aanslag opnieuw en heeft dus
 * geen leescache nodig; wat er gisteren gevonden werd, wil niemand terugzien.
 * De vertraging van 350 ms bestaat om niet per letter een zoekopdracht te doen,
 * en de vlag `current` in het effect zorgt dat een traag antwoord op "gala"
 * nooit een sneller antwoord op "galabal" overschrijft.
 */
export default function ZoekenScreen() {
  const router = useTabRouter();
  const layout = useLayout();
  const { locale } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AppSearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setResults([]);
      setSearched(false);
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
        })
        .catch(() => {
          if (current) setResults([]);
        })
        .finally(() => {
          if (current) setBusy(false);
        });
    }, DEBOUNCE_MS);

    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, locale]);

  /**
   * Elk resultaat van vtk.be opent in de app: een evenement, een pagina uit het
   * CMS, een album en een menu-item met een eigen scherm (`nativeRouteFor`) op
   * hun scherm, en wat geen scherm heeft (een formulier, het contact) als pagina
   * van vtk.be in de app (`web.tsx`). Enkel een andere site (het
   * uitleenmateriaal op logistiek.vtk.be, een externe link) gaat naar de
   * browser. Tot november 2026 opende alles behalve een evenement in de browser.
   */
  const open = (result: AppSearchResult) => {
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
    <GlassList
      title={t('Zoeken', 'Search')}
      subtitle={t("Pagina's, activiteiten en albums", 'Pages, activities and albums')}
      headChildren={
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder={t('Waar zoek je naar?', 'What are you looking for?')}
          label={t('Zoekterm', 'Search term')}
          autoFocus
          style={styles.searchField}
        />
      }
      data={results}
      keyExtractor={(result) => `${result.kind}:${result.id}`}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      renderItem={({ item, index }) => (
        <GroupedItem index={index} count={results.length}>
          <ResultRow result={item} onPress={() => open(item)} />
        </GroupedItem>
      )}
      ListEmptyComponent={
        // Even breed als de lijst, en op een tablet in het midden.
        <View style={[styles.empty, { width: layout.contentWidth }]}>
          {busy ? (
            <Loading label={t('Zoeken', 'Search')} />
          ) : searched ? (
            <Empty flush title={t('Niets gevonden', 'Nothing found')} hint={t(`Geen resultaten voor "${query.trim()}".`, `No results for "${query.trim()}".`)} />
          ) : (
            <Empty flush title={t('Typ om te zoeken', 'Type to search')} hint={t('Vanaf twee letters gaat de zoektocht van start.', 'The search starts from two letters.')} />
          )}
        </View>
      }
    />
  );
}

/**
 * Eén resultaat als rij van de gegroepeerde lijst: de titel, de context (de
 * categorie of de datum) en de tekst rond de treffer. Rechts een chevron, of een
 * pijl naar buiten voor wat de app verlaat, zoals `ListRow`.
 */
function ResultRow({ result, onPress }: { result: AppSearchResult; onPress: () => void }) {
  const external = leavesApp(result);
  return (
    <Pressable
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityLabel={external ? t(`${result.title}, opent een browser`, `${result.title}, opens a browser`) : result.title}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.text}>
        <Text style={styles.title}>{result.title}</Text>
        {result.meta ? <Text style={styles.meta}>{result.meta}</Text> : null}
        {result.snippet ? (
          <Text style={styles.snippet} numberOfLines={2}>
            {result.snippet}
          </Text>
        ) : null}
      </View>
      {external ? (
        <ArrowUpRight color={COLORS.muted} size={18} strokeWidth={2} />
      ) : (
        <ChevronRight color={COLORS.muted} size={18} strokeWidth={2} />
      )}
    </Pressable>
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
  searchField: { margin: 0 },
  empty: { alignSelf: 'center' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 48,
    paddingVertical: 11,
    paddingHorizontal: SPACING.lg,
  },
  rowPressed: { backgroundColor: COLORS.wash },
  text: { flex: 1, gap: 2 },
  title: { ...TYPE.headline, color: COLORS.ink },
  meta: { ...TYPE.footnote, color: COLORS.muted },
  snippet: { ...TYPE.subhead, color: COLORS.body },
});
