import { Image } from 'expo-image';
import { Bell, ChevronDown, Clock, Search, Star } from 'lucide-react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Linking,
  PanResponder,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from 'react-native';

import type { AppAlma, AppAlmaDish, AppAlmaRestaurant } from '../api/contract';
import { fetchAlma } from '../api/endpoints';
import { messageFor, useResource, type Resource } from '../api/useResource';
import { almaClock, almaPrice, almaStatusLine } from '../alma';
import { canFavorite, dishKey, toggleAlmaFavorite, useAlmaFavorites, warnedOnce } from '../almaFavorites';
import { dismissScoreHint, formatRating, rateDish, ratingOf, useAlmaRatingsVersion, useScoreHint } from '../almaRatings';
import { AlmaDishPanel } from '../components/AlmaDishPanel';
import { useTabRouter } from '../navigation';
import { allowLocalNotifications } from '../localNotifications';
import { CARD_SHADOW } from '../components/HomeSection';
import { YellowHead } from '../components/YellowHead';
import { PhotoViewer, type ViewerPhoto } from '../components/PhotoViewer';
import { CardList, Empty, ErrorState, Loading, MarginRegister, SectionHeading, StaleNotice } from '../components/ui';
import { useApp } from '../state/app';
import { COLORS, FONTS, HEAD, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';
import { TabBarSpacer } from '../components/TabBar';

type Slug = AppAlmaRestaurant['slug'];

const SLUGS: Slug[] = ['alma-3', 'alma-quadrivium', 'de-moete', 'esat2', 'alma-1', 'alma-2', 'alma-gasthuisberg'];

/** Zoveel dagen staan er in de rij om te kiezen; Alma zet soms tot twee maanden online. */
const SHOWN_DAYS = 10;
/** Zo ver moet je over de kop naar rechts vegen om terug te gaan. */
const BACK_SWIPE_PX = 80;

/** Zoveel gerechten toont een lange sectie (drank, broodjes) voor "Toon alle". */
const FOLD = 5;

const DIET: Record<NonNullable<AppAlmaDish['diet']>, string | null> = {
  vegan: 'Vegan',
  vegetarian: t('Vegetarisch', 'Vegetarian'),
  meat: null,
};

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
  const { width } = useWindowDimensions();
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
          <Text accessibilityRole="header" style={styles.dayHeading}>
            {dayHeading(date)}
          </Text>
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

function Menu({ restaurant, date }: { restaurant: AppAlmaRestaurant; date: string }) {
  const { viewer } = useApp();
  const tabRouter = useTabRouter();
  const [unfolded, setUnfolded] = useState<Set<string>>(new Set());
  // Elk gerecht met een foto of een score, zodat je in de viewer naar het volgende
  // veegt. Een gerecht zonder foto maar met een score toont een stil vlak.
  const shown = useMemo(
    () =>
      restaurant.menu
        .flatMap((section) => section.groups.flatMap((group) => group.dishes.map((dish) => ({ dish, section: section.title }))))
        .filter(({ dish }) => dish.imageUrl || dish.rating),
    [restaurant.menu],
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
  // De uitleg staat boven de eerste groep met iets om te scoren.
  const hint = useScoreHint();
  const hintAt = hint ? hintPlace(restaurant) : null;
  const { favorites, notify } = useAlmaFavorites();
  const starred = useMemo(() => new Set(favorites.map((favorite) => favorite.key)), [favorites]);
  // Hertekent zodra je een score geeft, ook in het blad van de viewer.
  useAlmaRatingsVersion();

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
        bell={
          canFavorite(section, dish) ? { on: starred.has(dishKey(dish.name)), onPress: () => starDish(dish, notify) } : null
        }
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
  if (restaurant.menuDate !== date || restaurant.menu.length === 0) {
    return <Empty title={t('Geen menu', 'No menu')} hint={t(`${restaurant.name} heeft voor deze dag geen menu online gezet.`, `${restaurant.name} has not put a menu online for this day.`)} />;
  }

  return (
    <View style={styles.menu}>
      {restaurant.menu.map((section) => {
        const all = section.groups.flatMap((group) => group.dishes);
        // Een categorie zonder gerechten (Warm buffet op een dag zonder warme
        // maaltijd) staat er niet als lege kop.
        if (all.length === 0) return null;
        const folded = all.length > FOLD + 1 && !unfolded.has(section.title);
        let budget = folded ? FOLD : Infinity;
        return (
          <View key={section.title} style={styles.section}>
            <SectionHeading>{section.title}</SectionHeading>
            {section.groups.map((group, groupIndex) => {
              if (budget <= 0 || group.dishes.length === 0) return null;
              const dishes = group.dishes.slice(0, budget);
              budget -= dishes.length;
              // Een kolom voor de ster zodra iets in de groep er een kan krijgen, zodat
              // de prijzen onder elkaar blijven staan naast de gratis kaas.
              const stars = group.dishes.some((dish) => canFavorite(section.title, dish));
              return (
                <View key={`${group.title ?? ''}-${groupIndex}`} style={styles.group}>
                  {group.title ? <Text style={styles.groupTitle}>{group.title.toUpperCase()}</Text> : null}
                  {hint && hintAt?.section === section.title && hintAt.group === groupIndex ? (
                    <ScoreHint onDismiss={dismissScoreHint} />
                  ) : null}
                  <CardList>
                    {dishes.map((dish) => (
                      <Dish
                        key={dish.id}
                        dish={dish}
                        thumb={group.dishes.some((candidate) => candidate.imageUrl)}
                        onPress={dish.imageUrl || dish.rating ? () => openPhoto(dish) : undefined}
                        star={
                          !stars
                            ? undefined
                            : canFavorite(section.title, dish)
                              ? { on: starred.has(dishKey(dish.name)), onPress: () => starDish(dish, notify) }
                              : null
                        }
                      />
                    ))}
                  </CardList>
                </View>
              );
            })}
            {folded ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setUnfolded((current) => new Set(current).add(section.title))}
                hitSlop={8}
                style={styles.more}
              >
                <Text style={styles.moreText}>{t('Toon alle', 'Show all')} {all.length}</Text>
              </Pressable>
            ) : null}
          </View>
        );
      })}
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

function Dish({
  dish,
  thumb,
  onPress,
  star,
}: {
  dish: AppAlmaDish;
  /** Of er een vakje voor de foto staat: enkel wanneer iets in de groep een foto heeft. */
  thumb: boolean;
  onPress?: () => void;
  /** De ster: `null` laat de kolom leeg, `undefined` laat ze weg. */
  star?: { on: boolean; onPress: () => void } | null;
}) {
  const price = almaPrice(dish.prices.kuleuven);
  const diet = dish.diet ? DIET[dish.diet] : null;
  const meta = dish.protein ?? '';
  // Bij alles wat te scoren valt staat altijd een ster, ook zonder scores: met
  // niets erbij vond niemand dat je kon scoren (10 december 2026).
  const rating = ratingOf(dish);
  const average = rating?.average ?? null;
  const unrated = !rating
    ? null
    : rating.count > 0
      ? t(`${rating.count} ${rating.count === 1 ? 'score' : 'scores'}`, `${rating.count} ${rating.count === 1 ? 'rating' : 'ratings'}`)
      : rating.open
        ? t('Scoor als eerste', 'Be the first to rate')
        : t('Nog geen scores', 'No ratings yet');

  return (
    <View style={styles.dishRow}>
      <Pressable
        style={({ pressed }) => [styles.dish, pressed && onPress ? styles.pressed : null]}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityHint={
          !onPress
            ? undefined
            : dish.imageUrl
              ? t('Toont de foto in het groot, en daar geef je een score', 'Shows the photo large, where you can rate it')
              : t('Opent het gerecht, en daar geef je een score', 'Opens the dish, where you can rate it')
        }
        accessibilityLabel={[
          dish.name,
          price,
          average !== null ? t(`gemiddeld ${formatRating(average)} op 5`, `rated ${formatRating(average)} out of 5`) : unrated,
          diet,
          meta,
        ]
          .filter(Boolean)
          .join(', ')}
      >
        {/* Alma's foto's zijn meestal PNG's met een doorzichtige achtergrond: daar
            hoort geen grijs vlak achter. Zonder foto blijft het vakje leeg, zodat
            de namen onder elkaar blijven staan; heeft niets in de groep een foto
            (drank, broodjes), dan staat er geen vakje en begint de naam links. */}
        {thumb ? (
        <View style={[styles.thumb, dish.imageUrl && !/\.png(?:$|\?)/i.test(dish.imageUrl) ? styles.thumbFilled : null]}>
          {dish.imageUrl ? (
            <Image cachePolicy="memory-disk"
              source={{ uri: dish.imageUrl }}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
              transition={120}
            />
          ) : null}
          {dish.imageUrl && onPress ? (
            <View style={styles.zoom}>
              <Search size={11} strokeWidth={3} color={COLORS.yellow} />
            </View>
          ) : null}
        </View>
        ) : null}
        <View style={styles.dishText}>
          <Text style={styles.dishName}>{dish.name}</Text>
          {diet || meta || rating ? (
            <View style={styles.metaRow}>
              {rating && average !== null ? (
                <View style={styles.score}>
                  <Star size={12} color={COLORS.yellowDeep} fill={COLORS.yellow} />
                  <Text style={styles.scoreValue}>{formatRating(average)}</Text>
                  <Text style={styles.meta}>({rating.count})</Text>
                </View>
              ) : rating ? (
                <View style={styles.score}>
                  <Star size={12} color={COLORS.muted} />
                  <Text style={styles.meta}>{unrated}</Text>
                </View>
              ) : null}
              {diet ? (
                <View style={styles.diet}>
                  <Text style={styles.dietText}>{diet}</Text>
                </View>
              ) : null}
              {meta ? (
                <Text style={styles.meta} numberOfLines={1}>
                  {meta}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
        {price ? <Text style={styles.price}>{price}</Text> : null}
      </Pressable>
      {star ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: star.on }}
          accessibilityLabel={star.on ? t(`${dish.name}: melding uitzetten`, `${dish.name}: turn off notification`) : t(`${dish.name}: melding aanzetten`, `${dish.name}: turn on notification`)}
          accessibilityHint={star.on ? undefined : t('Je krijgt een melding wanneer het weer op het menu staat', 'You get a notification when it is on the menu again')}
          hitSlop={6}
          onPress={star.onPress}
          style={({ pressed }) => [styles.star, pressed && styles.starPressed]}
        >
          <Bell size={19} color={star.on ? COLORS.strong : COLORS.muted} fill={star.on ? COLORS.strong : 'transparent'} />
        </Pressable>
      ) : star === null ? (
        <View style={styles.star} />
      ) : null}
    </View>
  );
}

/** Waar de uitleg over scoren staat: boven de eerste groep met iets om te scoren. */
function hintPlace(restaurant: AppAlmaRestaurant): { section: string; group: number } | null {
  for (const section of restaurant.menu) {
    const at = section.groups.findIndex((group) => group.dishes.some((dish) => dish.rating));
    if (at >= 0) return { section: section.title, group: at };
  }
  return null;
}

/**
 * De uitleg over scoren, één keer (`useScoreHint`): een navy ballon boven de eerste
 * groep met iets om te scoren, met een punt naar de foto van het eerste gerecht.
 */
function ScoreHint({ onDismiss }: { onDismiss: () => void }) {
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
      <View style={styles.hintArrow} />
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
    <View style={styles.section}>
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
                {dayHeading(selected)}: {selectedText ?? 'gesloten'}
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
  dayHeading: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    letterSpacing: -0.5,
    color: COLORS.strong,
    paddingHorizontal: SPACING.lg + SPACING.xs,
    // De eerste categorie van het menu brengt haar eigen lucht mee.
    marginBottom: -SPACING.xl,
  },
  root: { flex: 1, backgroundColor: COLORS.paper },
  outer: { paddingBottom: SPACING.xxl },
  // Wat boven de kop verschijnt als je op iOS omlaag trekt: geel, zoals de kop.
  overscroll: { position: 'absolute', top: -1000, left: 0, right: 0, height: 1000, backgroundColor: COLORS.head },
  // `flex-start`: een cel van een horizontale lijst rekt anders uit tot de hoogte
  // van die lijst, en die hoogte komt uit deze meting. Werd een dag gemeten terwijl
  // hij nog laadde, dan bleef de lijst zo laag en werd het menu afgesneden zodra
  // het binnenkwam (december 2026; enkel zonder cache, dus zelden na te spelen).
  content: { alignSelf: 'flex-start', paddingTop: SPACING.sm, paddingBottom: SPACING.xxl * 2, gap: SPACING.xl },
  // Open in het groen, dicht in het grijs; geen geel bolletje meer.
  menu: {},
  section: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.xl,
    gap: SPACING.sm,
  },
  group: { marginTop: SPACING.xs },
  groupTitle: {
    ...TYPE.kicker,
    color: COLORS.muted,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  dishRow: { flexDirection: 'row', alignItems: 'stretch' },
  dish: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  // Tot in de rand van de kaart, zodat de ster een ruim doel is.
  star: {
    width: 44,
    marginRight: -SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starPressed: { opacity: 0.6 },
  // Groot genoeg om te zien wat het is, maar niet zo breed dat de namen ver van
  // de rand beginnen (tot eind november 2026 84 breed).
  thumb: {
    width: 64,
    height: 52,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  thumbFilled: { backgroundColor: COLORS.paper },
  // Het vergrootglas: een tik toont de foto in het groot (en daar scoor je).
  zoom: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.band,
    alignItems: 'center',
    justifyContent: 'center',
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
    left: SPACING.lg + 32 - 7,
    width: 14,
    height: 14,
    backgroundColor: COLORS.band,
    transform: [{ rotate: '45deg' }],
  },
  dishText: { flex: 1, gap: 3 },
  dishName: {
    fontFamily: FONTS.medium,
    fontSize: 15,
    lineHeight: 20,
    color: COLORS.ink,
  },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 3 },
  score: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  scoreValue: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  diet: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.okBg,
  },
  dietText: { fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.okInk },
  meta: { ...TYPE.small, fontSize: 12, color: COLORS.muted, flexShrink: 1 },
  price: {
    fontFamily: FONTS.semibold,
    fontSize: 14,
    color: COLORS.ink,
    fontVariant: ['tabular-nums'],
  },
  more: { paddingVertical: SPACING.sm },
  moreText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  hoursCard: { backgroundColor: COLORS.surface, borderRadius: 20, ...CARD_SHADOW },
  hoursHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.lg },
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
