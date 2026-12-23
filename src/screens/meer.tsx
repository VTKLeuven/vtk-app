import { useScrollToTop } from 'expo-router';
import { Image } from 'expo-image';

import * as WebBrowser from 'expo-web-browser';
import { ChevronDown, ChevronRight, ExternalLink, MessageSquare, Search, Settings2 } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import { baseUrl, mediaUrl } from '../api/client';
import { fetchMedia } from '../api/endpoints';
import { useResource } from '../api/useResource';
import type { AppNavTab } from '../api/contract';
import { CARD_SHADOW } from '../components/HomeSection';
import { YellowHead } from '../components/YellowHead';
import { ErrorState, Loading, MarginRegister, SectionHeading, StaleNotice, type RegisterLink } from '../components/ui';
import { feedbackUrl } from '../feedback';
import { nativeRouteFor, pageSlugFor } from '../nativeRoute';
import { useApp } from '../state/app';
import { useWide } from '../layout';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';
import { TabBarSpacer } from '../components/TabBar';

/**
 * Meer: alles wat je opzoekt in plaats van doet.
 *
 * De vier tabs ervoor zijn werkwoorden (kijken wat er open is, plannen, kopen,
 * bestellen). Dit is het zelfstandig naamwoord: de mensen, de foto's, de piano,
 * de shiften, de hele CMS-boom uit het beheer, en je eigen profiel.
 *
 * In de vorm van de site (november 2026), met sinds eind november de gele kop van
 * Home en de andere tabs (`YellowHead`): je profiel als witte kaart in de kop,
 * de snelkoppelingen als het register in de marge (een kleine kop in kapitalen,
 * een haarlijn links, gedempte links met lucht ertussen; geen witte groepen met
 * icoontjes), en de onderdelen van VTK als de tegels van een categoriepagina:
 * de foto links, de naam rechts.
 *
 * De structuur van de onderste helft komt uit `bootstrap` en dus uit `HeaderTab`
 * in het beheer. Er staat hier geen vaste lijst in de app: wie in de admin een
 * pagina publiceert, ziet ze meteen.
 *
 * **Alles wat een eigen scherm heeft, opent native.** Het CMS kent de app niet,
 * dus daar staat "Piano reserveren" als link naar `/piano`; `nativeRouteFor`
 * vertaalt dat naar het pianoscherm in plaats van naar een browser. Een browser
 * is de laatste optie, niet de eerste.
 */

type Link = RegisterLink;

export default function MeerScreen() {
  // Een tik op de tab waar je al staat, scrolt naar boven.
  const topRef = useRef<ScrollViewInstance>(null);
  useScrollToTop(topRef);
  const router = useTabRouter();
  const wide = useWide();
  const { bootstrap, viewer, locale, loading, stale, error, refresh } = useApp();
  // De kaft van het nieuwste Bakske, als foto bij Media (dezelfde cache als Home).
  const media = useResource('media', () => fetchMedia(locale), locale);
  const bakske = media.data?.publications.find((item) => item.kind === 'bakske') ?? null;
  const mediaCover = bakske?.coverUrl ? (mediaUrl(bakske.coverUrl) ?? null) : null;
  const [open, setOpen] = useState<string | null>(null);

  const openOnWeb = (href: string) => {
    const url = /^https?:\/\//i.test(href) ? href : `${baseUrl()}${href}`;
    void WebBrowser.openBrowserAsync(url);
  };

  const doen: Link[] = [
    ...(viewer ? [{ label: t('Bonnetjes', 'Vouchers'), onPress: () => router.push('/bonnetjes') }] : []),
    { label: t('Shiften', 'Shifts'), onPress: () => router.push('/shiften') },
    // Drie die je in de blok zoekt en die nergens anders vast op het scherm stonden.
    { label: t('Lokalen', 'Rooms'), onPress: () => router.push('/lokalen') },
    { label: t('Bibliotheken', 'Libraries'), onPress: () => router.push('/bib') },
    { label: t('Punten berekenen', 'Grade calculator'), onPress: () => router.push('/punten') },
    { label: t('Proefexamen', 'Practice exam'), onPress: () => router.push('/proefexamen') },
    { label: 'Flashcards', onPress: () => router.push('/flashcards') },
    { label: t("Foto's", 'Photos'), onPress: () => router.push('/albums') },
    { label: 'Media', onPress: () => router.push('/media') },
    { label: 'Piano', onPress: () => router.push('/piano') },
    { label: t('Liederboek', 'Songbook'), onPress: () => router.push('/liederboek') },
    // Elke rit plannen, en onderaan de treinkaart op Home (je station, wanneer ze verschijnt).
    { label: t('Trein en bus', 'Train and bus'), onPress: () => router.push('/treinen') },
    // Wegwijzer (`/wegwijzer`) staat er tijdelijk niet bij: zolang Career het
    // grondplan niet publiek zet, is er niets te zien.
    // Enkel voor wie iets te scannen heeft; de rest heeft hier niets aan.
    ...(bootstrap?.abilities?.scanTickets
      ? [{ label: t('Tickets scannen', 'Scan tickets'), onPress: () => router.push('/deur') }]
      : []),
  ];
  const mensen: Link[] = [
    { label: 'Praesidium', onPress: () => router.push('/praesidium') },
    { label: t('Werkgroepen', 'Working groups'), onPress: () => router.push('/werkgroepen') },
    { label: "POC's", onPress: () => router.push('/pocs') },
    ...(viewer ? [{ label: t('Peilingen', 'Polls'), onPress: () => router.push('/peilingen') }] : []),
  ];
  // Voor de kring: enkel voor wie er rechten voor heeft (`bootstrap.abilities`).
  // De cursusdienst en Burgieclan staan sinds november 2026 onder Studies, als
  // eigen schermen; hier stonden ze als link naar hun site.
  const kring: Link[] = [
    ...(bootstrap?.abilities?.admin
      ? [{ label: t('Beheer', 'Admin'), hint: t('De admin van vtk.be', 'The admin of vtk.be'), onPress: () => router.push('/beheer') }]
      : []),
    ...(bootstrap?.abilities?.logisticsAdmin
      ? [{ label: t('Beheer Logistiek', 'Logistics admin'), hint: t('Aanvragen, ritten en de loods', 'Requests, rides and the warehouse'), onPress: () => router.push('/beheer-logistiek') }]
      : []),
    ...(bootstrap?.abilities?.transport
      ? [{ label: 'Transport', hint: t('De ritten van Logistiek', 'The rides of Logistics'), onPress: () => router.push('/vervoer') }]
      : []),
  ];

  // Jij, als witte kaart in de kop. Een eigen tab was dat niet waard: je
  // opent je profiel een paar keer per jaar, niet een paar keer per dag.
  const me = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={viewer ? t(`Profiel van ${viewer.name}`, `Profile of ${viewer.name}`) : t('Inloggen', 'Log in')}
      onPress={() => router.push(viewer ? '/profiel' : '/inloggen')}
      style={({ pressed }) => [styles.me, pressed && styles.pressedDark]}
    >
      {viewer?.avatarUrl ? (
        <Image cachePolicy="memory-disk" source={{ uri: viewer.avatarUrl }} style={styles.avatar} contentFit="cover" />
      ) : (
        <View style={[styles.avatar, styles.avatarEmpty]}>
          <Text style={styles.initials}>{viewer ? initialsOf(viewer.name) : '?'}</Text>
        </View>
      )}
      <View style={styles.flex}>
        <Text style={styles.meName} numberOfLines={1}>
          {viewer?.name ?? t('Niet ingelogd', 'Not logged in')}
        </Text>
        <Text style={styles.meHint} numberOfLines={1}>
          {viewer ? t('Je account, shiften en groepen', 'Your account, shifts and groups') : t('Log in om te bestellen en tickets te kopen', 'Log in to order and buy tickets')}
        </Text>
      </View>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
  // Twee kolommen: links feedback, rechts de instellingen (tot december 2026 het thema). Feedback op de app gaat
  // naar Dopl, het formulier zonder zijn eigen kop, in je taal en met je naam
  // en e-mail al ingevuld als je ingelogd bent.
  const pair = (
    <View style={styles.pair}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Feedback over de app geven', 'Give feedback on the app')}
        onPress={() =>
          router.push({ pathname: '/web', params: { url: feedbackUrl(locale, viewer), title: 'Feedback App' } })
        }
        style={({ pressed }) => [styles.search, styles.flex, styles.pairItem, pressed && styles.pressedDark]}
      >
        <View style={styles.searchIcon}>
          <MessageSquare color={COLORS.yellow} size={15} />
        </View>
        <Text style={[styles.feedbackText, styles.flex]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          Feedback
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('Instellingen', 'Settings')}
        accessibilityHint={t('Thema, taal, Home en meldingen', 'Theme, language, Home and notifications')}
        onPress={() => router.push('/voorkeuren')}
        style={({ pressed }) => [styles.search, styles.flex, styles.pairItem, pressed && styles.pressedDark]}
      >
        <View style={styles.searchIcon}>
          <Settings2 color={COLORS.yellow} size={15} />
        </View>
        <Text style={[styles.feedbackText, styles.flex]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
          {t('Instellingen', 'Settings')}
        </Text>
      </Pressable>
    </View>
  );
  const search = (
    <Pressable
      accessibilityRole="search"
      accessibilityLabel={t('Zoeken', 'Search')}
      onPress={() => router.push('/zoeken')}
      style={({ pressed }) => [styles.search, pressed && styles.pressedDark]}
    >
      <View style={styles.searchIcon}>
        <Search color={COLORS.yellow} size={15} />
      </View>
      <Text style={styles.searchText}>{t('Zoeken in de app en op vtk.be', 'Search the app and vtk.be')}</Text>
    </Pressable>
  );

  return (
    <View style={styles.root}>
      <ScrollView ref={topRef} contentContainerStyle={styles.scroll} style={styles.root}>
        <View style={styles.overscroll} />
        <YellowHead title={t('Meer', 'More')}>
          {wide ? (
            // Eén rij; zoeken staat dan al in de zijbalk.
            <View style={styles.headRow}>
              <View style={styles.flex}>{me}</View>
              <View style={styles.headPair}>{pair}</View>
            </View>
          ) : (
            <>
              {me}
              {pair}
              {search}
            </>
          )}
        </YellowHead>
        {stale ? <StaleNotice onRetry={() => void refresh()} /> : null}
        <View style={styles.content}>
          <View style={styles.columns}>
            <MarginRegister title={t('Doen', 'Do')} links={doen} style={styles.flex} />
            <MarginRegister title={t('Mensen', 'People')} links={mensen} style={styles.flex} />
          </View>
          {kring.length > 0 ? <MarginRegister title={t('Voor de kring', 'For the association')} links={kring} style={styles.flex} /> : null}

          <View style={styles.tiles}>
            <SectionHeading>{t('Alles van VTK', 'Everything from VTK')}</SectionHeading>
            {/* Zonder netwerk blijft de rest van dit scherm staan: enkel dit komt van de site. */}
            {bootstrap ? null : loading ? (
              <Loading />
            ) : (
              <ErrorState
                message={error?.message ?? t('De navigatie kon niet geladen worden.', 'The navigation could not be loaded.')}
                onRetry={() => void refresh()}
              />
            )}
            {(bootstrap?.tabs ?? []).map((tab) => (
              <TabTile
                key={tab.id}
                tab={tab}
                photo={photoFor(tab, mediaCover)}
                expanded={open === tab.id}
                onToggle={() => setOpen(open === tab.id ? null : tab.id)}
                onNative={(route) => {
                  // `/studies?tab=cudi`: de query als parameter, anders komt het vraagteken in het pad.
                  const [pathname, query] = route.split('?');
                  router.push(query ? { pathname, params: Object.fromEntries(new URLSearchParams(query)) } : pathname);
                }}
                onCategory={() => router.push(`/categorie/${tab.slug}`)}
                onPage={(slug) => router.push(`/pagina/${slug}`)}
                onWeb={openOnWeb}
              />
            ))}
            {bootstrap?.tabs.length === 0 ? (
              <Text style={styles.hint}>{t('Er staan nog geen onderdelen klaar.', 'There are no sections yet.')}</Text>
            ) : null}
          </View>
        </View>
        <TabBarSpacer />
      </ScrollView>
    </View>
  );
}

/**
 * Een onderdeel van de site als de tegel van een categoriepagina: de foto links
 * (uit /admin/home), de naam rechts. Zonder foto het gestreepte vlak van de site.
 * Een onderdeel met items klapt uit en toont ze als register; een onderdeel met
 * een eigen scherm (Broodjes, Media) opent dat scherm.
 */
/**
 * Een foto voor een onderdeel zonder foto in het CMS (/admin/home): Career en
 * Over VTK met een foto van de site zelf, Media met de kaft van het nieuwste
 * Bakske. Zet iemand er in het CMS een, dan wint die.
 */
const FALLBACK_PHOTOS: Record<string, number> = {
  career: require('../../assets/meer/career.jpg'),
  'over-vtk': require('../../assets/meer/over-vtk.jpg'),
};

function photoFor(tab: AppNavTab, mediaCover: string | null): { uri: string } | number | null {
  if (tab.imageUrl) return { uri: tab.imageUrl };
  if (tab.slug === 'media' && mediaCover) return { uri: mediaCover };
  return FALLBACK_PHOTOS[tab.slug] ?? null;
}

function TabTile({
  tab,
  photo,
  expanded,
  onToggle,
  onNative,
  onCategory,
  onPage,
  onWeb,
}: {
  tab: AppNavTab;
  photo: { uri: string } | number | null;
  expanded: boolean;
  onToggle: () => void;
  onNative: (route: string) => void;
  onCategory: () => void;
  onPage: (slug: string) => void;
  onWeb: (href: string) => void;
}) {
  // Een onderdeel met een eigen adres (Shiften naar `/shift`, Cursusdienst naar
  // cudi.vtk.be) opent het scherm in de app als dat er is, en pas anders de browser.
  const tabNative = nativeRouteFor(tab.externalUrl ?? `/${tab.slug}`) ?? nativeRouteFor(`/${tab.slug}`);
  const external = Boolean(tab.externalUrl) && !tabNative;
  const expandable = !external && !tabNative && tab.children.length > 0;

  const openTab = () => {
    if (external) onWeb(tab.externalUrl as string);
    else if (tabNative) onNative(tabNative);
    else if (expandable) onToggle();
    else onCategory();
  };

  return (
    <View style={styles.tile}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tab.label}
        accessibilityState={{ expanded: expandable ? expanded : undefined }}
        onPress={openTab}
        style={({ pressed }) => [styles.tileHead, pressed && styles.pressed]}
      >
        {photo ? (
          <Image cachePolicy="memory-disk" source={photo} style={styles.tilePhoto} contentFit="cover" />
        ) : (
          <View style={[styles.tilePhoto, styles.striped]}>
            {Array.from({ length: 8 }, (_, index) => (
              <View key={index} style={[styles.stripe, { left: index * 16 - 30 }]} />
            ))}
          </View>
        )}
        <View style={styles.tileText}>
          <Text style={styles.tileLabel}>{tab.label}</Text>
          <Text style={styles.hint}>
            {external
              ? t('Opent een andere site', 'Opens another site')
              : expandable
                ? `${tab.children.length} ${tab.children.length === 1 ? t('onderdeel', 'item') : t('onderdelen', 'items')}`
                : t('Lees meer', 'Read more')}
          </Text>
        </View>
        {/* Een geel rondje met de pijl: het accent van de tegel. */}
        <View style={[styles.go, expanded && styles.goOpen]}>
          {external ? (
            <ExternalLink color={COLORS.onYellow} size={15} />
          ) : expandable ? (
            <ChevronDown color={expanded ? COLORS.yellow : COLORS.onYellow} size={17} style={expanded ? styles.chevronOpen : undefined} />
          ) : (
            <ChevronRight color={COLORS.onYellow} size={17} />
          )}
        </View>
      </Pressable>

      {expandable && expanded ? (
        <View style={styles.children}>
          {tab.children.map((child) => {
            // Ook een externe link kan een scherm in de app hebben (de winkel op cudi).
            const native = nativeRouteFor(child.href);
            const page = child.external ? null : pageSlugFor(child.href, tab.slug);

            return (
              <Pressable
                key={child.id}
                accessibilityRole="button"
                accessibilityLabel={child.label}
                onPress={() => {
                  if (native) onNative(native);
                  else if (page) onPage(page);
                  else onWeb(child.href);
                }}
                style={({ pressed }) => [styles.child, pressed && styles.pressed]}
              >
                <Text style={styles.childLabel}>{child.label}</Text>
                {/* Enkel wat de app echt verlaat, krijgt het pijltje naar buiten.
                    Een CMS-pagina en een native scherm blijven allebei binnen. */}
                {native || page ? (
                  <ChevronRight color={COLORS.muted} size={15} />
                ) : (
                  <ExternalLink color={COLORS.muted} size={15} />
                )}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function initialsOf(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  scroll: { paddingBottom: SPACING.xxl },
  // Wat boven de kop verschijnt als je op iOS omlaag trekt: geel, zoals de kop.
  overscroll: {
    position: 'absolute',
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: COLORS.head,
  },
  content: { paddingHorizontal: SPACING.xl - 4, paddingTop: SPACING.xl, gap: SPACING.xl },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  pressedDark: { opacity: 0.7 },
  hint: { ...TYPE.small, color: COLORS.muted },

  headRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  // `pair` trekt zichzelf iets omhoog; hier staat ze naast je profiel, dus in het midden.
  headPair: { width: 360, paddingTop: SPACING.xs },
  me: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  avatar: { width: 44, height: 44, borderRadius: RADIUS.pill, backgroundColor: COLORS.yellow },
  // Navy en niet geel: een geel rondje verdwijnt tegen de gele kop.
  avatarEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.band },
  initials: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.yellow },
  meName: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.ink },
  meHint: { ...TYPE.small, fontSize: 13, color: COLORS.muted },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: -SPACING.xs,
    paddingHorizontal: SPACING.lg,
    minHeight: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  searchText: { ...TYPE.small, fontSize: 14, color: COLORS.muted },
  pair: { flexDirection: 'row', gap: SPACING.sm, marginTop: -SPACING.xs },
  // Twee even brede witte pillen naast elkaar.
  pairItem: { marginTop: 0, paddingRight: SPACING.md },
  feedbackText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  searchIcon: {
    width: 30,
    height: 30,
    marginLeft: -SPACING.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.band,
    alignItems: 'center',
    justifyContent: 'center',
  },

  columns: { flexDirection: 'row', gap: SPACING.xl },

  tiles: { gap: SPACING.md },
  tile: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    ...CARD_SHADOW,
  },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingRight: SPACING.lg },
  tilePhoto: {
    width: 76,
    height: 76,
    backgroundColor: COLORS.paper2,
    borderTopLeftRadius: 20,
    borderBottomLeftRadius: 20,
  },
  // Het gestreepte vlak van de site voor een tegel zonder foto.
  striped: { overflow: 'hidden' },
  stripe: {
    position: 'absolute',
    top: -20,
    bottom: -20,
    width: 7,
    backgroundColor: COLORS.paper,
    transform: [{ rotate: '35deg' }],
  },
  tileText: { flex: 1, gap: 2, paddingVertical: SPACING.sm },
  tileLabel: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 21, color: COLORS.ink },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  go: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goOpen: { backgroundColor: COLORS.band },
  children: { borderTopWidth: 1, borderTopColor: COLORS.line },
  child: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  childLabel: { ...TYPE.body, color: COLORS.body, flex: 1 },
});
