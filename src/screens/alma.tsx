import { Image } from 'expo-image';
import { Beef, Bell, ChevronDown, Clock, Drumstick, Fish, Ham, Leaf, Search, Sprout, Star } from 'lucide-react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Linking, PanResponder, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import type { AppAlma, AppAlmaDish, AppAlmaRestaurant } from '../api/contract';
import { fetchAlma } from '../api/endpoints';
import { messageFor, useResource, type Resource } from '../api/useResource';
import { almaClock, almaKind, almaPrice, almaRotates, almaStatusLine, isExtra, type AlmaKind } from '../alma';
import { canFavorite, dishKey, toggleAlmaFavorite, useAlmaFavorites, warnedOnce } from '../almaFavorites';
import { dismissScoreHint, formatRating, rateDish, ratingOf, useAlmaRatingsVersion, useScoreHint } from '../almaRatings';
import { AlmaDishPanel } from '../components/AlmaDishPanel';
import { useTabRouter } from '../navigation';
import { allowLocalNotifications } from '../localNotifications';
import { CARD_SHADOW } from '../components/HomeSection';
import { YellowHead } from '../components/YellowHead';
import { PhotoViewer, type ViewerPhoto } from '../components/PhotoViewer';
import { CardList, Empty, ErrorState, Loading, MarginRegister, StaleNotice } from '../components/ui';
import { useApp } from '../state/app';
import { ALMA_KIND, COLORS, FONTS, HEAD, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { useWebScrollRest } from '../webScroll';
import { t } from '../i18n';
import { TabBarSpacer } from '../components/TabBar';
import { useScreenSize } from '../layout';

type Slug = AppAlmaRestaurant['slug'];

const SLUGS: Slug[] = ['alma-3', 'alma-quadrivium', 'de-moete', 'esat2', 'alma-1', 'alma-2', 'alma-gasthuisberg'];

/** Zoveel dagen staan er in de rij om te kiezen; Alma zet soms tot twee maanden online. */
const SHOWN_DAYS = 10;
/** Zo ver moet je over de kop naar rechts vegen om terug te gaan. */
const BACK_SWIPE_PX = 80;

/**
 * De Alma's: de vier op campus Arenberg, Alma 1 en 2 in het centrum en
 * Gasthuisberg. Per restaurant het menu van een dag en de uren van de week, zoals
 * op de pagina van dat restaurant op alma.be. Een tik op een gerecht toont de
 * foto in het groot. Home toont enkel de vier van Arenberg (`AlmaToday`).
 *
 * Sinds eind november 2026 met de gele kop (voorstel 4): het restaurant kies je
 * met de pillen in het geel, de dag met de vierkantjes eronder, en elke dag opent
 * met de openingsuren van de hele week. De prijs is die voor studenten en
 * personeel van KU Leuven; de twee andere staan op alma.be. De gegevens komen van vtk.be, dat alma.be leest (`lib/alma/` op de
 * site); de app praat zelf niet met Alma.
 */
export default function AlmaScreen() {
  const { locale } = useApp();
  const router = useRouter();
  const navigation = useNavigation();
  const { width } = useScreenSize();
  // `dag`: de dag waarop het scherm opent. Home zet daar morgen in wanneer de Alma
  // vandaag niet meer opengaat; vandaag blijft dan één veeg terug.
  const params = useLocalSearchParams<{ restaurant?: string; dag?: string }>();
  const [slug, setSlug] = useState<Slug>(
    SLUGS.includes(params.restaurant as Slug) ? (params.restaurant as Slug) : 'alma-3',
  );
  // Vandaag: de status, de pillen, de dagen met een menu en het menu van vandaag.
  const base = useResource('alma', () => fetchAlma(locale, undefined, true), `${locale}:alle:`);
  const data = base.data;
  const restaurant = data?.restaurants.find((candidate) => candidate.slug === slug) ?? null;

  // De pagina's: vandaag en de dagen met een menu, zoals de rij met dagen ze toont.
  const pages = useMemo(
    () =>
      data
        ? [...new Set([data.date, ...data.dates])]
            .filter((date) => date >= data.date)
            .sort()
            .slice(0, SHOWN_DAYS)
        : [],
    [data],
  );
  // Tot je zelf een dag kiest, de dag uit `dag` (of vandaag).
  const requestedIndex = Math.max(0, pages.indexOf(params.dag ?? ''));
  const [picked, setIndex] = useState<number | null>(null);
  const index = picked ?? requestedIndex;
  // De uren van de week staan standaard dicht.
  const [hoursOpen, setHoursOpen] = useState(false);
  // Hoe hoog elke dag is, zodat de rij met dagen zo hoog is als de dag die openstaat.
  const [heights, setHeights] = useState<Record<string, number>>({});
  // Omlaag trekken ververst ook een andere dag dan vandaag.
  const [refreshNonce, setRefreshNonce] = useState(0);
  const pager = useRef<FlatList<string>>(null);
  const goTo = (next: number) => {
    if (next < 0 || next >= pages.length) return;
    pager.current?.scrollToIndex({ index: next, animated: true });
    setIndex(next);
  };

  // Opzij vegen over de dagen bladert, dus de iOS-veeg terug staat hier uit: die
  // nam een veeg naar rechts over en bracht je terug naar Home. Terug kan met de
  // knop, of door naar rechts te vegen over de kop (titel en pillen).
  useLayoutEffect(() => {
    navigation.setOptions({ gestureEnabled: false });
  }, [navigation]);
  const [backSwipe] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => gesture.dx > 16 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 2,
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx > BACK_SWIPE_PX && router.canGoBack()) router.back();
      },
    }),
  );

  const onRest = useWebScrollRest(({ x }) => setIndex(Math.round(x / width)));

  const head = (
    <View {...backSwipe.panHandlers}>
      <YellowHead
        title="Alma"
        subtitle={restaurant ? almaStatusLine(restaurant) : null}
        back
        tabs={{
          value: slug,
          onChange: setSlug,
          scroll: true,
          options: (data?.restaurants ?? []).map((candidate) => ({
            value: candidate.slug,
            label: candidate.shortName,
          })),
        }}
      >
        {data ? (
          <DaySquares
            from={data.date}
            pages={pages}
            selected={pages[index] ?? data.date}
            onSelect={(date) => goTo(pages.indexOf(date))}
          />
        ) : null}
      </YellowHead>
    </View>
  );

  if (base.loading && !data) {
    return (
      <View style={styles.root}>
        {head}
        <Loading />
      </View>
    );
  }
  if (!data || !restaurant) {
    return (
      <View style={styles.root}>
        {head}
        <ErrorState message={messageFor(base.error)} onRetry={() => void base.refresh()} />
      </View>
    );
  }

  return (
    // Eén verticale scroll met de kop erin (eind november 2026): de kop schuift mee
    // weg in plaats van te blijven staan. De dagen blijven opzij te vegen; de rij
    // met dagen is zo hoog als de dag die openstaat.
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.outer}
      refreshControl={
        <RefreshControl
          refreshing={base.refreshing}
          tintColor={COLORS.strong}
          onRefresh={() => {
            void base.refresh();
            setRefreshNonce((n) => n + 1);
          }}
        />
      }
    >
      <View style={styles.overscroll} />
      {head}
      {base.stale ? <StaleNotice onRetry={() => void base.refresh()} /> : null}

      {/* Eén pagina per dag. De pagina volgt je vinger, dus halverwege zie je de
          helft van beide dagen; loslaten schuift door naar de dag waar je het
          meest naartoe trok. */}
      <FlatList
        ref={pager}
        style={heights[pages[index]] ? { height: heights[pages[index]] } : undefined}
        data={pages}
        keyExtractor={(date) => date}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, at) => ({ length: width, offset: width * at, index: at })}
        initialScrollIndex={requestedIndex}
        initialNumToRender={2}
        windowSize={3}
        onScroll={onRest}
        onMomentumScrollEnd={(event) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <DayPage
            date={item}
            width={width}
            slug={slug}
            today={item === data.date ? base : null}
            hoursOpen={hoursOpen}
            onToggleHours={() => setHoursOpen((current) => !current)}
            refreshNonce={refreshNonce}
            onHeight={(height) =>
              setHeights((current) => (current[item] === height ? current : { ...current, [item]: height }))
            }
          />
        )}
      />
      <TabBarSpacer />
    </ScrollView>
  );
}

/**
 * Eén dag: het menu van het gekozen restaurant, de uren en de links. Een andere
 * dag dan vandaag haalt zijn eigen menu op (met de leescache per dag).
 */
function DayPage({
  date,
  width,
  slug,
  today,
  hoursOpen,
  onToggleHours,
  refreshNonce,
  onHeight,
}: {
  date: string;
  width: number;
  slug: Slug;
  refreshNonce: number;
  onHeight: (height: number) => void;
  /** Of de uren van de week openstaan; geldt voor elke dag tegelijk. */
  hoursOpen: boolean;
  onToggleHours: () => void;
  /** De gegevens van vandaag, al opgehaald; `null` voor een andere dag. */
  today: Resource<AppAlma> | null;
}) {
  const { locale } = useApp();
  const own = useResource('alma', () => fetchAlma(locale, date, true), `${locale}:alle:${date}`, today === null);
  const resource = today ?? own;
  const restaurant = resource.data?.restaurants.find((candidate) => candidate.slug === slug) ?? null;
  const refreshOwn = own.refresh;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (today === null) void refreshOwn();
  }, [refreshNonce, today, refreshOwn]);

  return (
    <View
      style={[{ width }, styles.content]}
      onLayout={(event) => onHeight(Math.ceil(event.nativeEvent.layout.height))}
    >
      {resource.loading && !resource.data ? (
        <Loading />
      ) : !restaurant ? (
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      ) : (
        <>
          <WeekHours restaurant={restaurant} selected={date} open={hoursOpen} onToggle={onToggleHours} />
          <Menu restaurant={restaurant} date={date} key={`${restaurant.slug}:${date}`} />
          <MarginRegister
            title={t('Meer', 'More')}
            style={styles.register}
            links={[
              ...(restaurant.location
                ? [
                    {
                      label: 'Route',
                      hint: restaurant.address ?? undefined,
                      external: true,
                      onPress: () =>
                        void Linking.openURL(
                          `https://www.google.com/maps/dir/?api=1&destination=${restaurant.location!.lat},${restaurant.location!.lng}&travelmode=walking`,
                        ),
                    },
                  ]
                : []),
              {
                label: t('Op alma.be', 'On alma.be'),
                hint: t('Allergenen en alle prijzen', 'Allergens and all prices'),
                external: true,
                onPress: () => void WebBrowser.openBrowserAsync(restaurant.url),
              },
            ]}
          />
        </>
      )}
    </View>
  );
}

/** "2026-11-27" van vandaag in Brussel. */
function todayKey(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
}

function addDays(date: string, days: number): string {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** "Vandaag", "Morgen", of "Maandag 30 november". */
function dayHeading(date: string): string {
  const today = todayKey();
  if (date === today) return t('Vandaag', 'Today');
  if (date === addDays(today, 1)) return t('Morgen', 'Tomorrow');
  const label = new Intl.DateTimeFormat(t('nl-BE', 'en-GB'), {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${date}T12:00:00Z`));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * De dagen als vierkantjes in het geel, zoals de week op Home (voorstel 4,
 * november 2026): elke dag van vandaag tot de laatste dag met een menu, en een
 * dag zonder menu (het weekend) gedempt en niet aan te tikken.
 */
function DaySquares({
  from,
  pages,
  selected,
  onSelect,
}: {
  from: string;
  pages: string[];
  selected: string;
  onSelect: (date: string) => void;
}) {
  const strip = useRef<ScrollViewInstance>(null);
  const offsets = useRef<Record<string, number>>({});
  // Na een veeg over het menu: de gekozen dag in beeld houden.
  useEffect(() => {
    const x = offsets.current[selected];
    if (x !== undefined) strip.current?.scrollTo({ x: Math.max(0, x - SPACING.xl), animated: true });
  }, [selected]);

  const last = pages[pages.length - 1] ?? from;
  const days: string[] = [];
  for (let day = from; day <= last && days.length < 21; day = addDays(day, 1)) days.push(day);
  const withMenu = new Set(pages);
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(t('nl-BE', 'en-GB'), { timeZone: 'UTC', ...options });
  const weekday = format({ weekday: 'short' });
  const dayOfMonth = format({ day: 'numeric' });
  const full = format({ weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <ScrollView
      ref={strip}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.squaresStrip}
      contentContainerStyle={styles.squares}
    >
      {days.map((date) => {
        const noon = new Date(`${date}T12:00:00Z`);
        const active = date === selected;
        const open = withMenu.has(date);
        return (
          <Pressable
            key={date}
            onLayout={(event) => {
              offsets.current[date] = event.nativeEvent.layout.x;
            }}
            accessibilityRole="button"
            accessibilityLabel={open ? full.format(noon) : t(`${full.format(noon)}, geen menu`, `${full.format(noon)}, no menu`)}
            accessibilityState={{ selected: active, disabled: !open }}
            disabled={!open}
            onPress={() => onSelect(date)}
            style={({ pressed }) => [
              styles.square,
              !open && styles.squareOff,
              active && styles.squareActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.squareWeekday, !open && styles.squareTextOff, active && styles.squareTextActive]}>
              {weekday.format(noon).replace('.', '')}
            </Text>
            <Text style={[styles.squareDay, !open && styles.squareTextOff, active && styles.squareTextActive]}>
              {dayOfMonth.format(noon)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * Het menu van één dag (voorstel B, 18 december 2026, uit
 * https://claude.ai/artifact/2ZUUW59keUrPWXfpYMgdha): wat wisselt (de warme maaltijden en
 * de soep) als tegels van gelijke grootte, en wat er elke dag staat (snacks, broodjes,
 * drank, ...) als een raster van knoppen die hun lijst openen. Tot dan was elke categorie
 * een kop met daaronder nog eens de groepen van Alma ("Diverse snacks" boven "Snacks",
 * "Warm buffet" boven "Maaltijd I"), en had elke rij een andere hoogte. De groepen van
 * Alma tonen we niet meer, en een gratis extra (de geraspte kaas) ook niet: dat zei niets.
 */
function Menu({ restaurant, date }: { restaurant: AppAlmaRestaurant; date: string }) {
  const { viewer } = useApp();
  const tabRouter = useTabRouter();
  const { width } = useScreenSize();
  const tileWidth = Math.floor((width - SPACING.lg * 2 - SPACING.md) / 2);
  // Welke lijst van "Elke dag" openstaat; standaard geen.
  const [openList, setOpenList] = useState<string | null>(null);
  const sections = useMemo(
    () =>
      restaurant.menu
        .map((section) => ({
          title: section.title,
          rotates: almaRotates(section.title),
          soup: /^so(e|u)p/i.test(section.title),
          dishes: section.groups.flatMap((group) => group.dishes).filter((dish) => !isExtra(dish)),
        }))
        .filter((section) => section.dishes.length > 0),
    [restaurant.menu],
  );
  const rotating = sections.filter((section) => section.rotates);
  const everyday = sections.filter((section) => !section.rotates);
  // Elk gerecht met een foto of een score dat op het scherm staat, in die volgorde, zodat je in
  // de viewer naar het volgende veegt. Een gerecht zonder foto maar met een score toont
  // een stil vlak.
  // Van "Elke dag" enkel de lijst die openstaat.
  const shown = useMemo(
    () =>
      sections
        .filter((section) => section.rotates || section.title === openList)
        .sort((a, b) => Number(b.rotates) - Number(a.rotates))
        .flatMap((section) => section.dishes.map((dish) => ({ dish, section: section.title })))
        .filter(({ dish }) => dish.imageUrl || dish.rating),
    [sections, openList],
  );
  const photos = useMemo<ViewerPhoto[]>(
    () => shown.map(({ dish }) => ({ id: dish.id, url: dish.imageUrl ?? '', filename: dish.name })),
    [shown],
  );
  const [viewing, setViewing] = useState<number | null>(null);
  const openPhoto = (dish: AppAlmaDish) => {
    const at = photos.findIndex((photo) => photo.id === dish.id);
    if (at >= 0) setViewing(at);
    // Wie een gerecht opent, heeft de uitleg niet meer nodig.
    dismissScoreHint();
  };
  const pressFor = (dish: AppAlmaDish) => (dish.imageUrl || dish.rating ? () => openPhoto(dish) : undefined);
  // De uitleg staat boven de eerste tegels met iets om te scoren, en anders boven "Elke dag".
  const hint = useScoreHint();
  const hintSection = !hint
    ? null
    : (rotating.find((section) => section.dishes.some((dish) => dish.rating))?.title ??
      (everyday.some((section) => section.dishes.some((dish) => dish.rating)) ? EVERYDAY : null));
  const { favorites, notify } = useAlmaFavorites();
  const starred = useMemo(() => new Set(favorites.map((favorite) => favorite.key)), [favorites]);
  // Hertekent zodra je een score geeft, ook in het blad van de viewer.
  useAlmaRatingsVersion();

  const bellFor = (section: string, dish: AppAlmaDish) =>
    canFavorite(section, dish) ? { on: starred.has(dishKey(dish.name)), onPress: () => starDish(dish, notify) } : null;

  const panel = (index: number) => {
    const entry = shown[index];
    if (!entry) return null;
    const { dish, section } = entry;
    const price = almaPrice(dish.prices.kuleuven);
    return (
      <AlmaDishPanel
        name={dish.name}
        detail={[restaurant.shortName, price].filter(Boolean).join(' · ')}
        rating={ratingOf(dish)}
        bell={bellFor(section, dish)}
        loggedIn={Boolean(viewer)}
        onRate={(score) => void rateDish(restaurant.slug, date, dish, score)}
        onLogin={() => {
          setViewing(null);
          tabRouter.push('/inloggen');
        }}
      />
    );
  };

  if (restaurant.unavailable) {
    return (
      <Empty
        title={t('Niet beschikbaar', 'Not available')}
        hint={t('Het menu kon niet van alma.be gehaald worden. Probeer het straks opnieuw.', 'The menu could not be loaded from alma.be. Try again later.')}
      />
    );
  }
  if (restaurant.menuDate !== date || sections.length === 0) {
    return <Empty title={t('Geen menu', 'No menu')} hint={t(`${restaurant.name} heeft voor deze dag geen menu online gezet.`, `${restaurant.name} has not put a menu online for this day.`)} />;
  }

  const open = everyday.find((section) => section.title === openList) ?? null;

  return (
    <View style={styles.menu}>
      {rotating.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            {section.title}
          </Text>
          {hintSection === section.title ? (
            <ScoreHint onDismiss={dismissScoreHint} arrowLeft={section.soup ? 8 + 28 - 7 : tileWidth / 2 - 7} />
          ) : null}
          <View style={styles.grid}>
            {section.dishes.map((dish) =>
              section.soup ? (
                <SoupTile
                  key={dish.id}
                  dish={dish}
                  width={tileWidth}
                  onPress={pressFor(dish)}
                  bellOn={starred.has(dishKey(dish.name))}
                />
              ) : (
                <DishTile
                  key={dish.id}
                  dish={dish}
                  width={tileWidth}
                  onPress={pressFor(dish)}
                  bell={bellFor(section.title, dish)}
                />
              ),
            )}
          </View>
        </View>
      ))}

      {everyday.length > 0 ? (
        <View style={styles.section}>
          <View>
            <Text accessibilityRole="header" style={styles.sectionTitle}>
              {t('Elke dag', 'Every day')}
            </Text>
            <Text style={styles.sectionHint}>
              {t(
                `Wat ${restaurant.shortName} altijd heeft. Tik om de lijst te zien.`,
                `What ${restaurant.shortName} always has. Tap to see the list.`,
              )}
            </Text>
          </View>
          {hintSection === EVERYDAY ? <ScoreHint onDismiss={dismissScoreHint} arrowLeft={null} /> : null}
          <View style={styles.grid}>
            {everyday.map((section) => (
              <CategoryTile
                key={section.title}
                title={section.title}
                dishes={section.dishes}
                width={tileWidth}
                open={section.title === openList}
                onPress={() => setOpenList((current) => (current === section.title ? null : section.title))}
              />
            ))}
          </View>
          {open ? (
            <CardList inset={SPACING.md}>
              {open.dishes.map((dish) => (
                <DishRow
                  key={dish.id}
                  dish={dish}
                  thumb={open.dishes.some((candidate) => candidate.imageUrl)}
                  kind={!/^(drank|dranken|drinks?)$/i.test(open.title.trim())}
                  onPress={pressFor(dish)}
                />
              ))}
            </CardList>
          ) : null}
        </View>
      ) : null}

      <PhotoViewer
        photos={photos}
        index={viewing}
        onIndexChange={setViewing}
        onClose={() => setViewing(null)}
        footer={panel}
      />
    </View>
  );
}

/** De plaats van de uitleg over scoren wanneer er niets wisselt om te scoren. */
const EVERYDAY = '\u0000elke-dag';

const KIND_ICON: Record<AlmaKind, typeof Leaf> = {
  vegan: Sprout,
  vegetarian: Leaf,
  fish: Fish,
  poultry: Drumstick,
  beef: Beef,
  pork: Ham,
  meat: Beef,
};

/** Het icoon van de soort in een rond vlakje in haar kleur. */
function KindBadge({ kind, size = 28, style }: { kind: AlmaKind; size?: number; style?: object }) {
  const Icon = KIND_ICON[kind];
  return (
    <View
      style={[
        styles.kindBadge,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: ALMA_KIND[kind].bg },
        style,
      ]}
      // Een tik op het rondje is een tik op de tegel eronder.
      pointerEvents="none"
    >
      <Icon size={Math.round(size * 0.57)} color={ALMA_KIND[kind].ink} strokeWidth={2.2} />
    </View>
  );
}

/** Het vergrootglas: een tik toont de foto in het groot, en daar scoor je. */
function Zoom({ style }: { style: object }) {
  return (
    <View style={[styles.zoom, style]}>
      <Search size={11} strokeWidth={3} color={COLORS.yellow} />
    </View>
  );
}

/**
 * "★ 4,0 (8)": het gemiddelde met tussen haakjes van hoeveel studenten (18 december 2026,
 * op vraag van de gebruiker). Anders "☆ Scoor", of niets wanneer er niet (meer) te scoren valt.
 */
function RatingTag({ dish }: { dish: AppAlmaDish }) {
  const rating = ratingOf(dish);
  if (!rating) return null;
  if (rating.average !== null && rating.count > 0) {
    return (
      <View style={styles.score}>
        <Star size={12} color={COLORS.yellowDeep} fill={COLORS.yellow} />
        <Text style={styles.scoreValue}>{formatRating(rating.average)}</Text>
        <Text style={styles.meta}>({rating.count})</Text>
      </View>
    );
  }
  if (!rating.open) return null;
  return (
    <View style={styles.score}>
      <Star size={12} color={COLORS.muted} />
      <Text style={styles.meta}>{t('Scoor', 'Rate')}</Text>
    </View>
  );
}

function dishLabel(dish: AppAlmaDish): string {
  const rating = ratingOf(dish);
  return [
    dish.name,
    almaPrice(dish.prices.kuleuven),
    almaKind(dish)?.label,
    rating?.average != null && rating.count > 0
      ? t(`gemiddeld ${formatRating(rating.average)} op 5`, `rated ${formatRating(rating.average)} out of 5`)
      : null,
  ]
    .filter(Boolean)
    .join(', ');
}

function dishHint(dish: AppAlmaDish): string {
  return dish.imageUrl
    ? t('Toont de foto in het groot, en daar geef je een score', 'Shows the photo large, where you can rate it')
    : t('Opent het gerecht, en daar geef je een score', 'Opens the dish, where you can rate it');
}

/** De foto van een gerecht: Alma's PNG's hebben een doorzichtige achtergrond. */
function DishPhoto({ uri }: { uri: string }) {
  return <Image cachePolicy="memory-disk" source={{ uri }} style={StyleSheet.absoluteFill} contentFit="contain" transition={120} />;
}

/**
 * Een warme maaltijd als tegel: de foto met het vergrootglas, de soort linksboven, de bel
 * rechtsboven, de naam op twee regels en de prijs met de score. Twee naast elkaar, en
 * tegels op één rij zijn even hoog.
 */
function DishTile({
  dish,
  width,
  onPress,
  bell,
}: {
  dish: AppAlmaDish;
  width: number;
  onPress?: () => void;
  bell: { on: boolean; onPress: () => void } | null;
}) {
  const kind = almaKind(dish);
  const price = almaPrice(dish.prices.kuleuven);
  return (
    <View style={[styles.tile, { width }]}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={dishLabel(dish)}
        accessibilityHint={onPress ? dishHint(dish) : undefined}
        style={({ pressed }) => [styles.tilePress, pressed && onPress ? styles.pressed : null]}
      >
        <View style={styles.tilePhoto}>
          <View style={styles.tileImage}>{dish.imageUrl ? <DishPhoto uri={dish.imageUrl} /> : null}</View>
          {dish.imageUrl && onPress ? <Zoom style={styles.tileZoom} /> : null}
        </View>
        <View style={styles.tileBody}>
          <Text style={styles.tileName} numberOfLines={2}>
            {dish.name}
          </Text>
          <View style={styles.tileFoot}>
            <Text style={[styles.kindText, kind ? { color: ALMA_KIND[kind.kind].ink } : null]} numberOfLines={1}>
              {kind?.label ?? ' '}
            </Text>
            <View style={styles.tilePriceRow}>
              {price ? <Text style={styles.tilePrice}>{price}</Text> : <View />}
              <RatingTag dish={dish} />
            </View>
          </View>
        </View>
      </Pressable>
      {kind ? <KindBadge kind={kind.kind} style={styles.tileBadge} /> : null}
      {bell ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: bell.on }}
          accessibilityLabel={bell.on ? t(`${dish.name}: melding uitzetten`, `${dish.name}: turn off notification`) : t(`${dish.name}: melding aanzetten`, `${dish.name}: turn on notification`)}
          accessibilityHint={bell.on ? undefined : t('Je krijgt een melding wanneer het weer op het menu staat', 'You get a notification when it is on the menu again')}
          hitSlop={4}
          onPress={bell.onPress}
          style={({ pressed }) => [styles.tileBell, pressed && styles.pressed]}
        >
          <Bell size={19} color={bell.on ? COLORS.strong : COLORS.muted} fill={bell.on ? COLORS.strong : 'transparent'} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * Een soep als kleine tegel: foto, naam, prijs en soort. De bel staat in het blad dat
 * een tik opent; staat ze aan, dan zie je ze hier naast de prijs.
 */
function SoupTile({
  dish,
  width,
  onPress,
  bellOn,
}: {
  dish: AppAlmaDish;
  width: number;
  onPress?: () => void;
  bellOn: boolean;
}) {
  const kind = almaKind(dish);
  const price = almaPrice(dish.prices.kuleuven);
  const Icon = kind ? KIND_ICON[kind.kind] : null;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={dishLabel(dish)}
      accessibilityHint={onPress ? dishHint(dish) : undefined}
      style={({ pressed }) => [styles.soup, { width }, pressed && onPress ? styles.pressed : null]}
    >
      <View style={styles.soupPhoto}>
        {dish.imageUrl ? <DishPhoto uri={dish.imageUrl} /> : null}
        {dish.imageUrl && onPress ? <Zoom style={styles.soupZoom} /> : null}
      </View>
      <View style={styles.soupText}>
        <Text style={styles.soupName} numberOfLines={2}>
          {dish.name}
        </Text>
        <View style={styles.soupFoot}>
          {price ? <Text style={styles.soupPrice}>{price}</Text> : null}
          {kind && Icon ? <Icon size={14} color={ALMA_KIND[kind.kind].ink} strokeWidth={2.2} /> : null}
          {bellOn ? <Bell size={13} color={COLORS.strong} fill={COLORS.strong} /> : null}
        </View>
        <RatingTag dish={dish} />
      </View>
    </Pressable>
  );
}

/** Een categorie van "Elke dag": de naam, hoeveel en vanaf welke prijs. Een tik opent de lijst. */
function CategoryTile({
  title,
  dishes,
  width,
  open,
  onPress,
}: {
  title: string;
  dishes: AppAlmaDish[];
  width: number;
  open: boolean;
  onPress: () => void;
}) {
  const prices = dishes.map((dish) => dish.prices.kuleuven).filter((price): price is number => price !== null && price > 0);
  const low = prices.length ? Math.min(...prices) : null;
  const high = prices.length ? Math.max(...prices) : null;
  const from = low === null ? null : low === high ? almaPrice(low) : t(`vanaf ${almaPrice(low)}`, `from ${almaPrice(low)}`);
  const meta = [t(`${dishes.length} keuzes`, `${dishes.length} choices`), from].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`${title}, ${meta}`}
      onPress={onPress}
      style={({ pressed }) => [styles.category, { width }, open && styles.categoryOpen, pressed && styles.pressed]}
    >
      <View style={styles.flex}>
        <Text style={[styles.categoryTitle, open && styles.categoryTitleOpen]} numberOfLines={2}>
          {title}
        </Text>
        <Text style={[styles.categoryMeta, open && styles.categoryMetaOpen]} numberOfLines={1}>
          {meta}
        </Text>
      </View>
      <ChevronDown size={16} color={open ? COLORS.onSelectedAccent : COLORS.muted} style={open ? styles.chevronOpen : undefined} />
    </Pressable>
  );
}

/**
 * Een gerecht in de lijst van een categorie: elke rij even hoog, met de naam op hoogstens
 * twee regels en de soort eronder zoals op de tegels.
 */
function DishRow({
  dish,
  thumb,
  kind: showKind,
  onPress,
}: {
  dish: AppAlmaDish;
  /** Of er een vakje voor de foto staat: enkel wanneer iets in de lijst een foto heeft. */
  thumb: boolean;
  /** De soort tonen; bij drank zegt "Vegan" niets. */
  kind: boolean;
  onPress?: () => void;
}) {
  const kind = showKind ? almaKind(dish) : null;
  const Icon = kind ? KIND_ICON[kind.kind] : null;
  const price = almaPrice(dish.prices.kuleuven);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={dishLabel(dish)}
      accessibilityHint={onPress ? dishHint(dish) : undefined}
      style={({ pressed }) => [styles.row, pressed && onPress ? styles.pressed : null]}
    >
      {thumb ? (
        <View style={styles.rowThumb}>
          {dish.imageUrl ? <DishPhoto uri={dish.imageUrl} /> : null}
          {dish.imageUrl && onPress ? <Zoom style={styles.rowZoom} /> : null}
        </View>
      ) : null}
      <View style={styles.rowText}>
        <Text style={styles.rowName} numberOfLines={2}>
          {dish.name}
        </Text>
        {kind || ratingOf(dish)?.count ? (
          <View style={styles.rowMeta}>
            {kind && Icon ? (
              <View style={styles.rowKind}>
                <Icon size={13} color={ALMA_KIND[kind.kind].ink} strokeWidth={2.2} />
                <Text style={[styles.kindText, { color: ALMA_KIND[kind.kind].ink }]}>{kind.label}</Text>
              </View>
            ) : null}
            {ratingOf(dish)?.count ? <RatingTag dish={dish} /> : null}
          </View>
        ) : null}
      </View>
      {price ? <Text style={styles.rowPrice}>{price}</Text> : null}
    </Pressable>
  );
}

/**
 * De bel op een gerecht aan of uit (`src/almaFavorites.ts`; tot december 2026 een
 * ster, maar die betekent nu een score). De eerste bel vraagt toestemming voor
 * meldingen; zegt het toestel nee, dan legt de app dat één keer uit.
 */
function starDish(dish: AppAlmaDish, notify: boolean) {
  const added = toggleAlmaFavorite(dish);
  if (!added || !notify) return;
  void allowLocalNotifications().then((granted) => {
    if (granted || warnedOnce()) return;
    Alert.alert(
      t('Meldingen staan uit', 'Notifications are off'),
      t(
        'Je bel staat aan, maar je toestel laat geen meldingen toe voor deze app. Dat kan je aanzetten in de instellingen van je telefoon.',
        'Your bell is on, but your device does not allow notifications for this app. You can turn that on in your phone settings.',
      ),
    );
  });
}

/**
 * De uitleg over scoren, één keer (`useScoreHint`): een navy ballon boven de eerste
 * tegels met iets om te scoren, met een punt naar de foto van het eerste gerecht.
 */
function ScoreHint({ onDismiss, arrowLeft }: { onDismiss: () => void; arrowLeft: number | null }) {
  return (
    <View style={styles.hint}>
      <View style={styles.hintRow}>
        <View style={styles.hintIcon}>
          <Star size={18} color={COLORS.onYellow} fill={COLORS.onYellow} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.hintTitle}>{t('Nieuw: geef je eten een score', 'New: rate your food')}</Text>
          <Text style={styles.hintBody}>
            {t(
              'Tik op een gerecht. Je ziet de foto in het groot, en daaronder geef je het één tot vijf sterren.',
              'Tap a dish. You see the photo large, and below it you give it one to five stars.',
            )}
          </Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onDismiss}
        hitSlop={6}
        style={({ pressed }) => [styles.hintButton, pressed && styles.pressed]}
      >
        <Text style={styles.hintButtonText}>{t('Begrepen', 'Got it')}</Text>
      </Pressable>
      {arrowLeft !== null ? <View style={[styles.hintArrow, { left: arrowLeft }]} /> : null}
    </View>
  );
}

/** "di 24/11", zoals Alma het onderaan zijn pagina schrijft. */
function hoursDay(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  const weekday = new Intl.DateTimeFormat(t('nl-BE', 'en-GB'), {
    timeZone: 'UTC',
    weekday: 'short',
  })
    .format(new Date(`${date}T12:00:00Z`))
    .replace('.', '');
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)} ${day}/${month}`;
}

/** "11:30–14:00, 17:30–19:30", of `null` voor gesloten. */
function windowsText(windows: { start: number; end: number | null }[]): string | null {
  if (windows.length === 0) return null;
  return windows.map((window) => `${almaClock(window.start)}–${almaClock(window.end ?? window.start)}`).join(', ');
}

/**
 * De openingsuren van het gekozen restaurant voor de week, bovenaan elke dag en
 * standaard dichtgeklapt: dicht zie je de uren van de dag die je bekijkt, open
 * de hele week. Eén regel per dag met de uren van de eerste soort (de warme
 * maaltijden); een tweede soort (snacks) die elke open dag dezelfde uren heeft,
 * staat er één keer onder, anders als een kleine regel per dag. Tot november 2026
 * was dit een tabel met een kolom per soort, en dat was te druk.
 */
function WeekHours({
  restaurant,
  selected,
  open,
  onToggle,
}: {
  restaurant: AppAlmaRestaurant;
  selected: string;
  open: boolean;
  onToggle: () => void;
}) {
  const kinds = restaurant.hours.filter((kind) => kind.days.length > 0);
  if (kinds.length === 0) return null;
  const [primary, ...others] = kinds;
  const dates = [...new Set(kinds.flatMap((kind) => kind.days.map((day) => day.date)))].sort();
  const windowsOf = (kind: (typeof kinds)[number], date: string) =>
    kind.days.find((day) => day.date === date)?.windows ?? [];

  // Een andere soort met elke open dag dezelfde uren: één zin onderaan.
  const steady = others.map((kind) => {
    const texts = [...new Set(dates.map((date) => windowsText(windowsOf(kind, date))).filter(Boolean))];
    return { kind, steady: texts.length === 1 ? texts[0] : null };
  });

  const selectedText = windowsText(windowsOf(primary, selected));

  return (
    <View style={styles.hoursWrap}>
      <View style={styles.hoursCard}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={t(
            `Openingsuren van ${restaurant.name}, ${open ? 'dichtklappen' : 'de hele week tonen'}`,
            `Opening hours of ${restaurant.name}, ${open ? 'collapse' : 'show the whole week'}`,
          )}
          onPress={onToggle}
          style={({ pressed }) => [styles.hoursHead, pressed && styles.pressed]}
        >
          <Clock color={COLORS.strong} size={18} />
          <View style={styles.flex}>
            <Text style={styles.hoursTitle}>{t('Openingsuren', 'Opening hours')}</Text>
            {!open ? (
              <Text style={styles.hoursSummary} numberOfLines={1}>
                {dayHeading(selected)}: {selectedText ?? t('gesloten', 'closed')}
              </Text>
            ) : null}
          </View>
          <ChevronDown color={COLORS.strong} size={20} style={open ? styles.chevronOpen : undefined} />
        </Pressable>

        {open ? (
          <View style={styles.hoursBody}>
            {dates.map((date) => {
              const current = date === selected;
              const text = windowsText(windowsOf(primary, date));
              const extra = steady
                .filter((item) => item.steady === null)
                .map((item) => ({ label: item.kind.kind, text: windowsText(windowsOf(item.kind, date)) }))
                .filter((item) => item.text);
              return (
                <View key={date} style={styles.hoursRow}>
                  <Text style={[styles.hoursDay, current && styles.hoursToday]}>{hoursDay(date)}</Text>
                  <View style={styles.hoursRight}>
                    <Text style={[styles.hoursValue, !text && styles.hoursClosed, current && styles.hoursToday]}>
                      {text ?? t('Gesloten', 'Closed')}
                    </Text>
                    {extra.map((item) => (
                      <Text key={item.label} style={styles.hoursExtra}>
                        {item.label} {item.text}
                      </Text>
                    ))}
                  </View>
                </View>
              );
            })}
            {others.length > 0 ? (
              <Text style={styles.hoursNote}>
                {t(`Hierboven: ${primary.kind.toLowerCase()}. `, `Above: ${primary.kind.toLowerCase()}. `)}
                {steady
                  .filter((item) => item.steady)
                  .map((item) => t(`${item.kind.kind}: ${item.steady} op de dagen dat het open is.`, `${item.kind.kind}: ${item.steady} on the days it is open.`))
                  .join(' ')}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  // Enkel zo hoog als de pillen: buiten een verticale lijst rekte de rij anders uit
  // tot de hele vrije hoogte.
  // De dagen lopen tot tegen de randen van het scherm, zoals de pillen erboven.
  squaresStrip: { flexGrow: 0, flexShrink: 0, marginHorizontal: -(SPACING.xl - 4) },
  squares: { gap: 6, paddingHorizontal: SPACING.xl - 4 },
  square: {
    width: 48,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    backgroundColor: COLORS.surface,
  },
  // Een witte dag leest in navy; een gesloten dag staat als waas op de kop zelf.
  squareOff: { backgroundColor: HEAD.wash },
  squareActive: { backgroundColor: HEAD.selected },
  squareWeekday: {
    fontFamily: FONTS.semibold,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: COLORS.strong,
  },
  squareDay: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  squareTextOff: { color: HEAD.ink },
  squareTextActive: { color: HEAD.onSelectedAccent },
  root: { flex: 1, backgroundColor: COLORS.paper },
  outer: { paddingBottom: SPACING.xxl },
  // Wat boven de kop verschijnt als je op iOS omlaag trekt: geel, zoals de kop.
  overscroll: { position: 'absolute', top: -1000, left: 0, right: 0, height: 1000, backgroundColor: COLORS.head },
  // `flex-start`: een cel van een horizontale lijst rekt anders uit tot de hoogte
  // van die lijst, en die hoogte komt uit deze meting. Werd een dag gemeten terwijl
  // hij nog laadde, dan bleef de lijst zo laag en werd het menu afgesneden zodra
  // het binnenkwam (december 2026; enkel zonder cache, dus zelden na te spelen).
  // Weinig lucht rond de openingsuren, zodat je meteen meer van het menu ziet (18 december 2026).
  content: { alignSelf: 'flex-start', paddingBottom: SPACING.xxl * 2 },
  hoursWrap: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md },
  menu: { marginTop: -SPACING.sm },
  section: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xl,
    gap: SPACING.sm,
  },
  hint: {
    backgroundColor: COLORS.band,
    borderRadius: 18,
    padding: SPACING.lg,
    gap: SPACING.md,
    marginTop: SPACING.xs,
    marginBottom: SPACING.md,
  },
  hintRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md },
  hintIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintTitle: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 21, color: COLORS.yellow },
  hintBody: { ...TYPE.small, fontSize: 14, lineHeight: 20, color: COLORS.onDark, marginTop: 3 },
  hintButton: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.yellow,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  hintButtonText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.onYellow },
  // De punt naar de foto van het eerste gerecht (inset van de kaart plus half de foto).
  hintArrow: {
    position: 'absolute',
    bottom: -7,
    width: 14,
    height: 14,
    backgroundColor: COLORS.band,
    transform: [{ rotate: '45deg' }],
  },
  sectionTitle: { fontFamily: FONTS.bold, fontSize: 18, letterSpacing: -0.3, color: COLORS.strong },
  sectionHint: { ...TYPE.small, color: COLORS.muted, marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  // Een tegel van een warme maaltijd: tegels op één rij rekken mee tot dezelfde hoogte.
  tile: { backgroundColor: COLORS.surface, borderRadius: 20, ...CARD_SHADOW },
  // `flexGrow` en geen `flex: 1`: dat laatste begint bij hoogte 0 en krimpt mee. Op een
  // dag die pas na het meten van de pager zijn menu kreeg, bleef een tegel zo 0 hoog en
  // lag alles over elkaar (18 december 2026). Zo begint een tegel bij zijn inhoud en rekt
  // hij enkel mee tot de hoogste tegel van de rij.
  tilePress: { flexGrow: 1 },
  tilePhoto: { height: 112, alignItems: 'center', justifyContent: 'center' },
  tileImage: { width: '76%', height: 96 },
  tileZoom: { position: 'absolute', right: 12, bottom: 4 },
  tileBadge: { position: 'absolute', left: 10, top: 10 },
  tileBell: { position: 'absolute', right: 2, top: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  tileBody: { flexGrow: 1, justifyContent: 'space-between', gap: SPACING.sm, paddingHorizontal: SPACING.md, paddingTop: SPACING.xs, paddingBottom: SPACING.md },
  // Altijd twee regels plaats, zodat een korte naam de prijs niet hoger zet.
  tileName: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: 18, minHeight: 36, color: COLORS.ink },
  tileFoot: { gap: 2 },
  tilePriceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tilePrice: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  kindText: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.muted },
  kindBadge: { alignItems: 'center', justifyContent: 'center' },
  zoom: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.band,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 96,
    paddingLeft: SPACING.sm,
    paddingRight: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    ...CARD_SHADOW,
  },
  soupPhoto: { width: 56, height: 56 },
  soupZoom: { position: 'absolute', right: -2, bottom: -2 },
  soupText: { flex: 1, gap: 3 },
  soupName: { fontFamily: FONTS.semibold, fontSize: 13.5, lineHeight: 17, color: COLORS.ink },
  soupFoot: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  soupPrice: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  category: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    minHeight: 68,
    paddingLeft: SPACING.lg,
    paddingRight: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    ...CARD_SHADOW,
  },
  categoryOpen: { backgroundColor: COLORS.selected },
  categoryTitle: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.strong },
  categoryTitleOpen: { color: COLORS.onSelectedAccent },
  categoryMeta: { ...TYPE.small, fontSize: 12, color: COLORS.muted, marginTop: 2 },
  categoryMetaOpen: { color: COLORS.onSelected },
  // Elke rij even hoog: plaats voor twee regels naam en de soort eronder.
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 76, paddingVertical: SPACING.sm },
  rowThumb: { width: 48, height: 48 },
  rowZoom: { position: 'absolute', right: -4, bottom: -4 },
  rowText: { flex: 1, gap: 3 },
  rowName: { fontFamily: FONTS.medium, fontSize: 14.5, lineHeight: 19, color: COLORS.ink },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowKind: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rowPrice: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  score: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  scoreValue: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  meta: { ...TYPE.small, fontSize: 12, color: COLORS.muted, flexShrink: 1 },
  hoursCard: { backgroundColor: COLORS.surface, borderRadius: 20, ...CARD_SHADOW },
  hoursHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  hoursTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  hoursSummary: { ...TYPE.small, color: COLORS.muted, marginTop: 2, fontVariant: ['tabular-nums'] },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  hoursBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line2,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.lg,
  },
  hoursRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingVertical: 7 },
  hoursRight: { alignItems: 'flex-end', gap: 2 },
  hoursExtra: { ...TYPE.small, fontSize: 12, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  hoursNote: { ...TYPE.small, fontSize: 12, color: COLORS.muted, marginTop: SPACING.sm },
  flex: { flex: 1 },
  hoursDay: { ...TYPE.body, fontSize: 14, color: COLORS.body },
  hoursValue: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
    color: COLORS.ink,
    fontVariant: ['tabular-nums'],
  },
  hoursClosed: { fontFamily: FONTS.regular, color: COLORS.muted },
  hoursToday: { color: COLORS.ink, fontFamily: FONTS.bold },
  register: { marginHorizontal: SPACING.lg, marginTop: SPACING.xl },
});
