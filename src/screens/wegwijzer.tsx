import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { ArrowUpRight } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { NavBar, useBottomInset } from '../components/head';
import { Sheet } from '../components/planning/PlanningSheets';
import { SearchField } from '../components/SearchField';
import { CardList, Empty, ListRow, Loading, SectionHeading } from '../components/ui';
import { InteractiveFloorplan } from '../floorplan/InteractiveFloorplan';
import { getCategoryColor } from '../floorplan/theme';
import type { ExportedBooth, ExportedFloorplanData } from '../floorplan/types';
import { getPref, setPref } from '../storage';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/** De jobfair op de site van Career; het grondplan komt van daar. */
const CAREER = 'https://www.career.vtk.be';
const EVENT = 'vtk-jobfair';
const CACHE_KEY = `wegwijzer:${EVENT}`;

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; data: ExportedFloorplanData; offline: boolean }
  | { kind: 'missing' };

/**
 * Wegwijzer: het grondplan van de VTK Jobfair, met elk bedrijf op zijn stand.
 * Overgenomen uit vtk-floorplan-app (november 2026) en in het ontwerp van de app
 * gezet: knijpen en slepen op het plan, zoeken op een bedrijf, filteren op je
 * masterrichting, en per bedrijf wie er staat, wat ze zoeken en hun site.
 *
 * **Werkt ook zonder netwerk**: in een volle beurshal valt het netwerk weg, dus
 * het laatst opgehaalde plan blijft op het toestel. De gegevens komen van
 * `/api/events/<event>/floorplan` op career.vtk.be; zolang Career het grondplan
 * niet publiek zet, zegt dit scherm dat het er nog niet is.
 *
 * Glas (eind november 2026): een vaste balk met het zoekveld en de richtingen
 * eronder, want het plan zelf is een vlak om in te zoomen en te slepen, geen
 * pagina die scrolt. Het plan vult de rest van het scherm en loopt onder de
 * zwevende tabbalk door; de legende en de zoomknoppen staan erboven.
 */
export default function WegwijzerScreen() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<number | null>(null);
  const [selected, setSelected] = useState<ExportedBooth | null>(null);
  const [searched, setSearched] = useState<number | null>(null);
  const bottom = useBottomInset(0);

  useEffect(() => {
    let cancelled = false;
    const cached = readCache();
    fetch(`${CAREER}/api/events/${EVENT}/floorplan`, { headers: { Accept: 'application/json' } })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as ExportedFloorplanData;
        if (!data?.svg || !Array.isArray(data.booths)) throw new Error('leeg');
        setPref(CACHE_KEY, JSON.stringify(data));
        if (!cancelled) setState({ kind: 'ready', data, offline: false });
      })
      .catch(() => {
        if (cancelled) return;
        setState(cached ? { kind: 'ready', data: cached, offline: true } : { kind: 'missing' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const data = state.kind === 'ready' ? state.data : null;

  const categories = useMemo(() => {
    const map = new Map<number, string>();
    for (const booth of data?.booths ?? []) {
      for (const master of booth.company?.category ?? []) map.set(master.id, master.short_name || master.name);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [data]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle || !data) return [];
    return data.booths
      .filter((booth) => booth.company && booth.company.name.toLowerCase().includes(needle))
      .sort((a, b) => (a.company!.name < b.company!.name ? -1 : 1))
      .slice(0, 8);
  }, [query, data]);

  const pick = (booth: ExportedBooth) => {
    setQuery('');
    setSearched(booth.id);
    setSelected(booth);
  };

  return (
    <View style={styles.root}>
      <NavBar
        title={t('Wegwijzer', 'Floor plan')}
        accessory={
          <View style={styles.accessory}>
            <Text style={styles.subtitle} numberOfLines={1} maxFontSizeMultiplier={1.4}>
              {t('Het grondplan van de VTK Jobfair', 'The floor plan of the VTK Jobfair')}
            </Text>
            {data ? (
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder={t('Zoek een bedrijf', 'Search a company')}
                label={t('Zoek een bedrijf op de jobfair', 'Search a company at the jobfair')}
                style={styles.searchField}
              />
            ) : null}
            {data && categories.length > 0 ? (
              // Een eigen rij chips en geen `ChipRow`: het bolletje is de kleur die
              // de standen van die richting op het plan krijgen.
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.filters}
                contentContainerStyle={styles.filterRow}
              >
                {[{ id: null as number | null, name: t('Alle richtingen', 'All programmes') }, ...categories].map((item) => {
                  const active = item.id === category;
                  return (
                    <Pressable
                      key={item.id ?? 'alle'}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => setCategory(item.id)}
                      style={({ pressed }) => [styles.filter, active && styles.filterActive, pressed && styles.pressed]}
                    >
                      {item.id !== null ? <View style={[styles.dot, { backgroundColor: getCategoryColor(item.id) }]} /> : null}
                      <Text style={[styles.filterLabel, active && styles.filterLabelActive]} maxFontSizeMultiplier={1.4}>
                        {item.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
            {state.kind === 'ready' && state.offline ? (
              <Text style={styles.offline}>{t('Geen netwerk: je ziet het laatst opgehaalde plan.', 'No network: you are seeing the last loaded plan.')}</Text>
            ) : null}
          </View>
        }
      />

      {state.kind === 'loading' ? <Loading label={t('Grondplan ophalen', 'Loading floor plan')} /> : null}
      {state.kind === 'missing' ? (
        <Empty
          title={t('Het grondplan staat nog niet online', 'The floor plan is not online yet')}
          hint={t('Zodra Career het grondplan van de jobfair publiceert, zie je hier elk bedrijf op zijn stand. Eens opgehaald, werkt het ook zonder netwerk.', 'As soon as Career publishes the jobfair floor plan, you see every company at its booth here. Once loaded, it also works without a network.')}
          action={{ label: t('Naar career.vtk.be', 'To career.vtk.be'), onPress: () => void WebBrowser.openBrowserAsync(`${CAREER}/event/${EVENT}`) }}
        />
      ) : null}

      {data ? (
        // Het plan over de volle breedte en tot onderaan; enkel de legende en de
        // knoppen houden afstand van de tabbalk.
        <View style={styles.map}>
          <InteractiveFloorplan
            data={data}
            selectedBoothId={selected?.id ?? null}
            selectedCategoryId={category}
            searchedBoothId={searched}
            onSelectBooth={(booth) => setSelected(booth)}
            bottomInset={bottom}
          />
          {results.length > 0 ? (
            <View style={styles.results}>
              {results.map((booth, index) => (
                <Pressable
                  key={booth.id}
                  accessibilityRole="button"
                  onPress={() => pick(booth)}
                  style={({ pressed }) => [styles.result, pressed && styles.resultPressed]}
                >
                  {index > 0 ? <View style={styles.separator} /> : null}
                  <Text style={styles.resultName} numberOfLines={1}>
                    {booth.company!.name}
                  </Text>
                  <Text style={styles.stand}>{t('Stand', 'Booth')} {booth.booth_number}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      <CompanySheet booth={selected} onClose={() => setSelected(null)} />
    </View>
  );
}

function readCache(): ExportedFloorplanData | null {
  try {
    const raw = getPref(CACHE_KEY);
    return raw ? (JSON.parse(raw) as ExportedFloorplanData) : null;
  } catch {
    return null;
  }
}

/** HTML uit het CMS van Career naar platte tekst. */
function plain(html: string | null | undefined): string {
  return (html ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function CompanySheet({ booth, onClose }: { booth: ExportedBooth | null; onClose: () => void }) {
  const company = booth?.company ?? null;
  const description = plain(company?.long_description || company?.short_description);
  return (
    <Sheet
      visible={booth !== null}
      title={company ? company.name : booth ? t(`Stand ${booth.booth_number}`, `Booth ${booth.booth_number}`) : ''}
      onClose={onClose}
    >
      {booth && !company ? <Text style={styles.body}>{t('Op deze stand staat (nog) geen bedrijf.', 'There is no company at this booth (yet).')}</Text> : null}
      {company && booth ? (
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            {company.logo_url ? (
              <Image source={{ uri: company.logo_url }} style={styles.logo} contentFit="contain" />
            ) : null}
            <View style={styles.flex}>
              <Text style={styles.stand}>{t('Stand', 'Booth')} {booth.booth_number}</Text>
              {company.location ? <Text style={styles.hint}>{company.location}</Text> : null}
            </View>
          </View>

          {company.category?.length ? (
            <View style={styles.chips}>
              {company.category.map((master) => (
                <View key={master.id} style={styles.chip}>
                  <View style={[styles.dot, { backgroundColor: getCategoryColor(master.id) }]} />
                  <Text style={styles.chipLabel}>{master.short_name || master.name}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {description ? <Text style={styles.body}>{description}</Text> : null}

          {company.vacancies?.length ? (
            <View style={styles.section}>
              <SectionHeading>{t('Vacatures', 'Vacancies')}</SectionHeading>
              {/* Een vacature met een link opent die in de browser; zonder link is
                  het een gewone rij om te lezen. */}
              <CardList inset={0}>
                {company.vacancies.map((vacancy) => {
                  const url = vacancy.url;
                  return (
                    <ListRow
                      key={vacancy.id}
                      title={vacancy.title}
                      subtitle={[vacancy.type, vacancy.location].filter(Boolean).join(' · ') || null}
                      accessory={url ? 'external' : 'none'}
                      onPress={url ? () => void WebBrowser.openBrowserAsync(url) : undefined}
                    />
                  );
                })}
              </CardList>
            </View>
          ) : null}

          {company.representatives?.length ? (
            <View style={styles.section}>
              <SectionHeading>{t('Aanwezig', 'Present')}</SectionHeading>
              <CardList>
                {company.representatives.map((person) => (
                  <View key={person.id} style={styles.person}>
                    <Text style={styles.personName}>{[person.first_name, person.last_name].filter(Boolean).join(' ')}</Text>
                    {person.title ? <Text style={styles.hint}>{person.title}</Text> : null}
                    <View style={styles.contact}>
                      {person.email ? (
                        <Text style={styles.link} onPress={() => void Linking.openURL(`mailto:${person.email}`)}>
                          {person.email}
                        </Text>
                      ) : null}
                      {person.tel ? (
                        <Text style={styles.link} onPress={() => void Linking.openURL(`tel:${person.tel}`)}>
                          {person.tel}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </CardList>
            </View>
          ) : null}

          {company.website ? (
            // Navy, de primaire knop van dit blad; het pijltje zegt dat hij de app verlaat.
            <Pressable
              accessibilityRole="link"
              onPress={() => void WebBrowser.openBrowserAsync(company.website!)}
              style={({ pressed }) => [styles.website, pressed && styles.websitePressed]}
            >
              <Text style={styles.websiteLabel}>{t('Naar hun website', 'To their website')}</Text>
              <ArrowUpRight size={18} color={COLORS.onSelected} strokeWidth={2.2} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  hint: { ...TYPE.footnote, color: COLORS.muted },
  body: { ...TYPE.bodyText, color: COLORS.body },

  // De balk: de ondertitel tegen de titel aan (de rij van de balk laat onder de
  // titel lucht, die hier terug wegvalt), dan het zoekveld en de richtingen.
  accessory: { gap: SPACING.md },
  subtitle: { ...TYPE.footnote, color: COLORS.muted, textAlign: 'center', marginTop: -SPACING.sm },
  searchField: { margin: 0 },
  // De chips lopen tot tegen de rand van het scherm, voorbij de marge van de balk.
  filters: { flexGrow: 0, marginHorizontal: -SPACING.lg },
  filterRow: { gap: SPACING.sm, paddingHorizontal: SPACING.lg },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  filterActive: { backgroundColor: COLORS.selected },
  filterLabel: { ...TYPE.subhead, fontFamily: FONTS.medium, color: COLORS.strong },
  filterLabelActive: { fontFamily: FONTS.semibold, color: COLORS.onSelected },
  dot: { width: 8, height: 8, borderRadius: 4 },
  offline: { ...TYPE.footnote, color: COLORS.muted },

  map: { flex: 1 },
  // De treffers zweven boven het plan: een witte cel met een haarlijn, geen schaduw.
  results: {
    position: 'absolute',
    top: SPACING.sm,
    left: SPACING.md,
    right: SPACING.md,
    borderRadius: RADIUS.cell,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 48,
    paddingVertical: 11,
    paddingHorizontal: SPACING.lg,
  },
  resultPressed: { backgroundColor: COLORS.wash },
  separator: {
    position: 'absolute',
    top: 0,
    left: SPACING.lg,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.line2,
  },
  resultName: { ...TYPE.bodyText, flex: 1, color: COLORS.ink },
  stand: { ...TYPE.footnote, fontFamily: FONTS.bold, color: COLORS.strong, fontVariant: ['tabular-nums'] },

  sheet: { gap: SPACING.lg },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  // Wit, ook in het donker: een logo is voor een witte grond gemaakt.
  logo: { width: 56, height: 56, borderRadius: 12, backgroundColor: COLORS.plate },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  chipLabel: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.strong },
  section: { gap: SPACING.sm },
  person: { gap: 2, paddingVertical: 11 },
  personName: { ...TYPE.bodyText, color: COLORS.ink },
  contact: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md, marginTop: 2 },
  link: { ...TYPE.subhead, fontFamily: FONTS.medium, color: COLORS.strong, textDecorationLine: 'underline' },
  website: {
    flexDirection: 'row',
    gap: SPACING.sm,
    minHeight: 48,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.selected,
  },
  websitePressed: { opacity: 0.85 },
  websiteLabel: { ...TYPE.headline, color: COLORS.onSelected },
});
