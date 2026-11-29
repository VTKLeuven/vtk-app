import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { ArrowUpRight, ChevronDown, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { baseUrl, mediaUrl } from '../api/client';
import { fetchMedia } from '../api/endpoints';
import { useResource } from '../api/useResource';
import type { AppLocale, AppNavTab } from '../api/contract';
import { Columns } from '../components/Columns';
import { GlassScroll } from '../components/head';
import { SearchButton } from '../components/SearchField';
import { SegmentedControl } from '../components/SegmentedControl';
import {
  CardList,
  ErrorState,
  LinkList,
  ListRow,
  Loading,
  Section,
  StaleNotice,
  type RegisterLink,
} from '../components/ui';
import { nativeRouteFor, pageSlugFor } from '../nativeRoute';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { applyTheme, THEME, type ThemeMode } from '../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Meer: alles wat je opzoekt in plaats van doet.
 *
 * De vier tabs ervoor zijn werkwoorden (kijken wat er open is, plannen, kopen,
 * bestellen). Dit is het zelfstandig naamwoord: de mensen, de foto's, de piano,
 * de shiften, de hele CMS-boom uit het beheer, en je eigen profiel.
 *
 * In Glas (eind november 2026) zoals Instellingen op iOS: de grote titel met een
 * zoekveld eronder, je profiel als eerste cel, de snelkoppelingen als
 * gegroepeerde lijsten, en de onderdelen van VTK als tegels met hun foto. Op een
 * tablet staan de lijsten in kolommen.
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
  const router = useTabRouter();
  const { bootstrap, viewer, locale, loading, stale, error, refresh } = useApp();
  // De kaft van het nieuwste Bakske, als foto bij Media (dezelfde cache als Home).
  const media = useResource('media', () => fetchMedia(locale), locale);
  const bakske = media.data?.publications.find((item) => item.kind === 'bakske') ?? null;
  const mediaCover = bakske?.coverUrl ? (mediaUrl(bakske.coverUrl) ?? null) : null;
  const [open, setOpen] = useState<string | null>(null);

  const title = t('Meer', 'More');
  const search = (
    <SearchButton label={t('Zoeken op vtk.be', 'Search vtk.be')} onPress={() => router.push('/zoeken')} />
  );

  if (loading || !bootstrap) {
    return (
      <GlassScroll title={title} size="large" back={false} headChildren={search}>
        {loading ? (
          <Loading />
        ) : (
          <ErrorState
            message={error?.message ?? t('De navigatie kon niet geladen worden.', 'The navigation could not be loaded.')}
            onRetry={() => void refresh()}
          />
        )}
      </GlassScroll>
    );
  }

  const openOnWeb = (href: string) => {
    const url = /^https?:\/\//i.test(href) ? href : `${baseUrl()}${href}`;
    void WebBrowser.openBrowserAsync(url);
  };

  const doen: Link[] = [
    ...(viewer ? [{ label: t('Bonnetjes', 'Vouchers'), onPress: () => router.push('/bonnetjes') }] : []),
    { label: t('Shiften', 'Shifts'), onPress: () => router.push('/shiften') },
    { label: t("Foto's", 'Photos'), onPress: () => router.push('/albums') },
    { label: 'Media', onPress: () => router.push('/media') },
    { label: 'Piano', onPress: () => router.push('/piano') },
    { label: t('Liederboek', 'Songbook'), onPress: () => router.push('/liederboek') },
    // Wegwijzer (`/wegwijzer`) staat er tijdelijk niet bij: zolang Career het
    // grondplan niet publiek zet, is er niets te zien.
    // Enkel voor wie iets te scannen heeft; de rest heeft hier niets aan.
    ...(bootstrap.abilities?.scanTickets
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
    ...(bootstrap.abilities?.admin
      ? [{ label: t('Beheer', 'Admin'), hint: t('De admin van vtk.be', 'The admin of vtk.be'), onPress: () => router.push('/beheer') }]
      : []),
    ...(bootstrap.abilities?.transport
      ? [{ label: 'Transport', hint: t('De ritten van Logistiek', 'The rides of Logistics'), onPress: () => router.push('/vervoer') }]
      : []),
  ];

  return (
    <GlassScroll
      title={title}
      size="large"
      back={false}
      width="dashboard"
      headChildren={search}
      contentContainerStyle={styles.content}
    >
      {stale ? <StaleNotice onRetry={() => void refresh()} /> : null}

      {/* Jij, als eerste cel. Een eigen tab was dat niet waard: je opent je
          profiel een paar keer per jaar, niet een paar keer per dag. */}
      <CardList inset={0}>
        <ListRow
          leading={<Avatar name={viewer?.name ?? null} url={viewer?.avatarUrl ?? null} />}
          title={viewer?.name ?? t('Niet ingelogd', 'Not logged in')}
          titleLines={1}
          subtitle={
            viewer
              ? t('Je profiel en meldingen', 'Your profile and notifications')
              : t('Log in om te bestellen en tickets te kopen', 'Log in to order and buy tickets')
          }
          accessibilityLabel={viewer ? t(`Profiel van ${viewer.name}`, `Profile of ${viewer.name}`) : t('Inloggen', 'Log in')}
          onPress={() => router.push(viewer ? '/profiel' : '/inloggen')}
        />
      </CardList>

      <Columns>
        <LinkList title={t('Doen', 'Do')} links={doen} />
        <LinkList title={t('Mensen', 'People')} links={mensen} />
        {viewer ? (
          <LinkList
            title={t('Meldingen', 'Notifications')}
            links={[
              {
                label: t('Wat je wil weten', 'What you want to know'),
                hint: t('Broodjes, shiften, categorieën', 'Sandwiches, shifts, categories'),
                onPress: () => router.push('/meldingen'),
              },
            ]}
          />
        ) : null}
        {kring.length > 0 ? <LinkList title={t('Voor de kring', 'For the association')} links={kring} /> : null}
      </Columns>

      <Section title={t('Alles van VTK', 'Everything from VTK')}>
        <Columns gap={SPACING.sm}>
          {bootstrap.tabs.map((tab) => (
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
        </Columns>
        {bootstrap.tabs.length === 0 ? (
          <Text style={styles.empty}>{t('Er staan nog geen onderdelen klaar.', 'There are no sections yet.')}</Text>
        ) : null}
      </Section>

      {/* Feedback op de app gaat naar Dopl, het formulier zonder zijn eigen kop,
          in je taal en met je naam en e-mail al ingevuld als je ingelogd bent. */}
      <Section title="App">
        <CardList inset={0}>
          <ListRow title={t('Thema', 'Theme')} accessory={<ThemePicker />} />
          <ListRow
            title="Feedback App"
            accessibilityLabel={t('Feedback over de app geven', 'Give feedback on the app')}
            onPress={() => router.push({ pathname: '/web', params: { url: feedbackUrl(locale, viewer), title: 'Feedback App' } })}
          />
        </CardList>
      </Section>
    </GlassScroll>
  );
}

/** Je foto, of je initialen op een navy waas; een vraagteken wie niet ingelogd is. */
function Avatar({ name, url }: { name: string | null; url: string | null }) {
  if (url) return <Image cachePolicy="memory-disk" source={{ uri: url }} style={styles.avatar} contentFit="cover" />;
  return (
    <View style={[styles.avatar, styles.avatarEmpty]}>
      <Text style={styles.initials} maxFontSizeMultiplier={1.4}>
        {name ? initialsOf(name) : '?'}
      </Text>
    </View>
  );
}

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

/**
 * Een onderdeel van de site als de tegel van een categoriepagina: de foto links
 * (uit /admin/home), de naam rechts. Zonder foto het gestreepte vlak van de site.
 * Een onderdeel met items klapt uit en toont ze als rijen in dezelfde cel; een
 * onderdeel met een eigen scherm (Broodjes, Media) opent dat scherm.
 */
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
  const count = tab.children.length;

  const openTab = () => {
    if (external) onWeb(tab.externalUrl as string);
    else if (tabNative) onNative(tabNative);
    else if (expandable) onToggle();
    else onCategory();
  };

  return (
    <View style={styles.tile}>
      <Pressable
        accessibilityRole={external ? 'link' : 'button'}
        accessibilityLabel={external ? t(`${tab.label}, opent een browser`, `${tab.label}, opens a browser`) : tab.label}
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
          <Text style={styles.tileHint}>
            {external
              ? t('Opent een andere site', 'Opens another site')
              : expandable
                ? t(`${count} ${count === 1 ? 'onderdeel' : 'onderdelen'}`, `${count} ${count === 1 ? 'section' : 'sections'}`)
                : t('Lees meer', 'Read more')}
          </Text>
        </View>
        {external ? (
          <ArrowUpRight color={COLORS.muted} size={18} strokeWidth={2} />
        ) : expandable ? (
          <ChevronDown color={COLORS.muted} size={18} strokeWidth={2} style={expanded ? styles.chevronOpen : undefined} />
        ) : (
          <ChevronRight color={COLORS.muted} size={18} strokeWidth={2} />
        )}
      </Pressable>

      {expandable && expanded
        ? tab.children.map((child, index) => {
            // Ook een externe link kan een scherm in de app hebben (de winkel op cudi).
            const native = nativeRouteFor(child.href);
            const page = child.external ? null : pageSlugFor(child.href, tab.slug);
            return (
              <View key={child.id}>
                <View style={[styles.separator, { left: index === 0 ? 0 : SPACING.lg }]} />
                {/* Enkel wat de app echt verlaat, krijgt het pijltje naar buiten.
                    Een CMS-pagina en een native scherm blijven allebei binnen. */}
                <ListRow
                  title={child.label}
                  accessory={native || page ? 'chevron' : 'external'}
                  onPress={() => {
                    if (native) onNative(native);
                    else if (page) onPage(page);
                    else onWeb(child.href);
                  }}
                />
              </View>
            );
          })
        : null}
    </View>
  );
}

/**
 * Licht of donker. Standaard licht, en bewust niet de instelling van het toestel:
 * de app volgt de site. Wisselen herstart de app (zie `src/theme/mode.ts`), dus
 * dat zeggen we eerst; de keuze springt pas om na die herstart.
 */
function ThemePicker() {
  const choose = (next: ThemeMode) => {
    if (next === THEME) return;
    Alert.alert(
      next === 'dark' ? t('Donker thema', 'Dark theme') : t('Licht thema', 'Light theme'),
      t('De app herstart om de nieuwe kleuren toe te passen.', 'The app restarts to apply the new colours.'),
      [
        { text: t('Annuleren', 'Cancel'), style: 'cancel' },
        { text: t('Herstarten', 'Restart'), onPress: () => void applyTheme(next) },
      ],
    );
  };
  return (
    <SegmentedControl<ThemeMode>
      size="small"
      accessibilityLabel={t('Thema', 'Theme')}
      value={THEME}
      onChange={choose}
      segments={[
        { value: 'light', label: t('Licht', 'Light') },
        { value: 'dark', label: t('Donker', 'Dark') },
      ]}
      style={styles.theme}
    />
  );
}

/** Het feedbackformulier van de app op Dopl (`?embed=1` laat zijn eigen kop weg). */
const FEEDBACK_FORM = 'https://dopl.vtk.be/f/dopl-app-feedback';

function feedbackUrl(locale: AppLocale, viewer: { name: string; email: string } | null): string {
  const params = new URLSearchParams({ embed: '1', lang: locale });
  if (viewer?.email) params.set('email', viewer.email);
  if (viewer?.name) params.set('name', viewer.name);
  return `${FEEDBACK_FORM}?${params.toString()}`;
}

function initialsOf(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const PHOTO = 72;

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  pressed: { backgroundColor: COLORS.wash },
  empty: { ...TYPE.footnote, color: COLORS.muted, paddingHorizontal: SPACING.lg },

  avatar: { width: 44, height: 44, borderRadius: RADIUS.pill, backgroundColor: COLORS.paper2 },
  avatarEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
  initials: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.strong },

  theme: { width: 176 },

  tile: { backgroundColor: COLORS.surface, borderRadius: RADIUS.cell, overflow: 'hidden' },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingRight: SPACING.lg, minHeight: PHOTO },
  tilePhoto: { width: PHOTO, height: PHOTO, backgroundColor: COLORS.paper2 },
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
  tileText: { flex: 1, gap: 1, paddingVertical: SPACING.sm },
  tileLabel: { ...TYPE.headline, color: COLORS.ink },
  tileHint: { ...TYPE.subhead, color: COLORS.muted },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  separator: {
    position: 'absolute',
    top: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.line2,
    zIndex: 1,
  },
});
