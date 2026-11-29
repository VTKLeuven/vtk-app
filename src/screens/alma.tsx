import { Image } from 'expo-image';
import { ChevronDown, Clock } from 'lucide-react-native';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Linking,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';

import type { AppAlma, AppAlmaDish, AppAlmaRestaurant } from '../api/contract';
import { fetchAlma } from '../api/endpoints';
import { messageFor, useResource, type Resource } from '../api/useResource';
import { almaClock, almaPrice, almaStatusLine } from '../alma';
import { GlassScroll } from '../components/head';
import { PhotoViewer, type ViewerPhoto } from '../components/PhotoViewer';
import { ChipRow } from '../components/SegmentedControl';
import { CardList, Empty, ErrorState, LinkList, Loading, SectionHeading, StaleNotice } from '../components/ui';
import { useApp } from '../state/app';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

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
 * In Glas (eind november 2026): de grote titel met de toestand eronder, het
 * restaurant kies je met de chips onder de titel, de dag met de vierkantjes
 * eronder, en elke dag opent met de openingsuren van de hele week. De prijs is die voor studenten en
 * personeel van KU Leuven; de twee andere staan op alma.be. De gegevens komen van vtk.be, dat alma.be leest (`lib/alma/` op de
 * site); de app praat zelf niet met Alma.
 */
export default function AlmaScreen() {
  const { locale } = useApp();
  const router = useRouter();
  const navigation = useNavigation();
  const layout = useLayout();
  // De breedte van een dag: die van de inhoud, ook op een tablet waar die smaller is dan het scherm.
  const [width, setWidth] = useState(0);
  const params = useLocalSearchParams<{ restaurant?: string }>();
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
  const [index, setIndex] = useState(0);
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
  // knop, of door naar rechts te vegen over de chips en de dagen onder de titel.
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

  const picks = (
    <View {...backSwipe.panHandlers} style={styles.picks}>
      <ChipRow<Slug>
        accessibilityLabel={t('Restaurant', 'Restaurant')}
        value={slug}
        onChange={setSlug}
        options={(data?.restaurants ?? []).map((candidate) => ({
          value: candidate.slug,
          label: candidate.shortName,
        }))}
      />
      {data ? (
        <DaySquares
          from={data.date}
          pages={pages}
          selected={pages[index] ?? data.date}
          onSelect={(date) => goTo(pages.indexOf(date))}
        />
      ) : null}
    </View>
  );
  const subtitle = restaurant ? almaStatusLine(restaurant) : null;

  if ((base.loading && !data) || !data || !restaurant) {
    return (
      <GlassScroll title="Alma" subtitle={subtitle} headChildren={picks}>
        {base.loading && !data ? (
          <Loading />
        ) : (
          <ErrorState message={messageFor(base.error)} onRetry={() => void base.refresh()} />
        )}
      </GlassScroll>
    );
  }

  return (
    // Eén verticale scroll met de kop erin: de kop schuift mee weg in plaats van
    // te blijven staan. De dagen blijven opzij te vegen; de rij met dagen is zo
    // hoog als de dag die openstaat.
    <GlassScroll
      title="Alma"
      subtitle={subtitle}
      headChildren={picks}
      inset={false}
      refreshing={base.refreshing}
      onRefresh={() => {
        void base.refresh();
        setRefreshNonce((n) => n + 1);
      }}
    >
      {base.stale ? <StaleNotice style={{ marginHorizontal: layout.inset }} onRetry={() => void base.refresh()} /> : null}

      {/* Eén pagina per dag. De pagina volgt je vinger, dus halverwege zie je de
          helft van beide dagen; loslaten schuift door naar de dag waar je het
          meest naartoe trok. */}
      <View onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
        {width > 0 ? (
          <FlatList
            ref={pager}
            key={width}
            style={heights[pages[index]] ? { height: heights[pages[index]] } : undefined}
            data={pages}
            keyExtractor={(date) => date}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={index < pages.length ? index : 0}
            getItemLayout={(_, at) => ({ length: width, offset: width * at, index: at })}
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
        ) : null}
      </View>
    </GlassScroll>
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
  const layout = useLayout();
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
      style={[{ width, paddingHorizontal: layout.inset }, styles.content]}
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
          <LinkList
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
 * De dagen als vierkantjes, zoals de week op Home: elke dag van vandaag tot de
 * laatste dag met een menu, de gekozen dag in navy (in het donker wit), en een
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
  const layout = useLayout();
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
      style={[styles.squaresStrip, { marginHorizontal: -layout.gutter }]}
      contentContainerStyle={[styles.squares, { paddingHorizontal: layout.gutter }]}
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
            <Text maxFontSizeMultiplier={1.3} style={[styles.squareWeekday, active && styles.squareTextActive]}>
              {weekday.format(noon).replace('.', '')}
            </Text>
            <Text maxFontSizeMultiplier={1.3} style={[styles.squareDay, active && styles.squareTextActive]}>
              {dayOfMonth.format(noon)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function Menu({ restaurant, date }: { restaurant: AppAlmaRestaurant; date: string }) {
  const [unfolded, setUnfolded] = useState<Set<string>>(new Set());
  // Elke foto van dit menu, zodat je in de viewer naar het volgende gerecht veegt.
  const photos = useMemo<ViewerPhoto[]>(
    () =>
      restaurant.menu
        .flatMap((section) => section.groups.flatMap((group) => group.dishes))
        .filter((dish) => dish.imageUrl)
        .map((dish) => ({ id: dish.id, url: dish.imageUrl!, filename: dish.name })),
    [restaurant.menu],
  );
  const [viewing, setViewing] = useState<number | null>(null);
  const openPhoto = (dish: AppAlmaDish) => {
    const at = photos.findIndex((photo) => photo.id === dish.id);
    if (at >= 0) setViewing(at);
  };

  if (restaurant.unavailable) {
    return (
      <Empty
        flush
        title={t('Niet beschikbaar', 'Not available')}
        hint={t('Het menu kon niet van alma.be gehaald worden. Probeer het straks opnieuw.', 'The menu could not be loaded from alma.be. Try again later.')}
      />
    );
  }
  if (restaurant.menuDate !== date || restaurant.menu.length === 0) {
    return <Empty flush title={t('Geen menu', 'No menu')} hint={t(`${restaurant.name} heeft voor deze dag geen menu online gezet.`, `${restaurant.name} has not put a menu online for this day.`)} />;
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
              return (
                <View key={`${group.title ?? ''}-${groupIndex}`} style={styles.group}>
                  {group.title ? <Text style={styles.groupTitle}>{group.title.toUpperCase()}</Text> : null}
                  <CardList>
                    {dishes.map((dish) => (
                      <Dish
                        key={dish.id}
                        dish={dish}
                        thumb={group.dishes.some((candidate) => candidate.imageUrl)}
                        onPress={dish.imageUrl ? () => openPhoto(dish) : undefined}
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
      <PhotoViewer photos={photos} index={viewing} onIndexChange={setViewing} onClose={() => setViewing(null)} />
    </View>
  );
}

function Dish({
  dish,
  thumb,
  onPress,
}: {
  dish: AppAlmaDish;
  /** Of er een vakje voor de foto staat: enkel wanneer iets in de groep een foto heeft. */
  thumb: boolean;
  onPress?: () => void;
}) {
  const price = almaPrice(dish.prices.kuleuven);
  const diet = dish.diet ? DIET[dish.diet] : null;
  const meta = dish.protein ?? '';

  return (
    <Pressable
      style={({ pressed }) => [styles.dish, pressed && onPress ? styles.pressed : null]}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={onPress ? t('Toont de foto in het groot', 'Shows the photo large') : undefined}
      accessibilityLabel={[dish.name, price, diet, meta].filter(Boolean).join(', ')}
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
      </View>
      ) : null}
      <View style={styles.dishText}>
        <Text style={styles.dishName}>{dish.name}</Text>
        {diet || meta ? (
          <View style={styles.metaRow}>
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
                {dayHeading(selected)}: {selectedText ?? t('gesloten', 'closed')}
              </Text>
            ) : null}
          </View>
          <ChevronDown color={COLORS.muted} size={20} style={open ? styles.chevronOpen : undefined} />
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
  picks: { gap: SPACING.md },
  // Enkel zo hoog als de vierkantjes: buiten een verticale lijst rekte de rij anders
  // uit tot de hele vrije hoogte. Ze lopen tot tegen de randen, zoals de chips.
  squaresStrip: { flexGrow: 0, flexShrink: 0 },
  squares: { gap: 6 },
  square: {
    width: 48,
    height: 58,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    backgroundColor: COLORS.surface,
  },
  squareOff: { backgroundColor: COLORS.wash },
  squareActive: { backgroundColor: COLORS.selected },
  squareWeekday: { ...TYPE.caption2, fontFamily: FONTS.semibold, letterSpacing: 0.6, textTransform: 'uppercase', color: COLORS.strong },
  squareDay: { fontFamily: FONTS.bold, fontSize: 18, lineHeight: 22, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  squareTextActive: { color: COLORS.onSelected },
  dayHeading: {
    ...TYPE.title2,
    color: COLORS.ink,
    paddingHorizontal: SPACING.xs,
    // De eerste categorie van het menu brengt haar eigen lucht mee.
    marginBottom: -SPACING.xl,
  },
  content: { paddingTop: SPACING.sm, paddingBottom: SPACING.lg, gap: SPACING.xl },
  menu: {},
  section: {
    paddingTop: SPACING.xl,
    gap: SPACING.sm,
  },
  group: { marginTop: SPACING.xs },
  groupTitle: {
    ...TYPE.footnote,
    fontFamily: FONTS.semibold,
    letterSpacing: 0.4,
    color: COLORS.muted,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  dish: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  // Groot genoeg om te zien wat het is, maar niet zo breed dat de namen ver van
  // de rand beginnen (tot eind november 2026 84 breed).
  thumb: {
    width: 64,
    height: 52,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  thumbFilled: { backgroundColor: COLORS.paper },
  dishText: { flex: 1, gap: 3 },
  dishName: { ...TYPE.bodyText, color: COLORS.ink },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  diet: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.okBg,
  },
  dietText: { ...TYPE.caption2, fontFamily: FONTS.semibold, color: COLORS.okInk },
  meta: { ...TYPE.footnote, color: COLORS.muted, flexShrink: 1 },
  price: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  more: { paddingVertical: SPACING.sm, paddingHorizontal: SPACING.lg },
  moreText: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.strong },
  hoursCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.card, overflow: 'hidden' },
  hoursHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.lg },
  hoursTitle: { ...TYPE.headline, color: COLORS.ink },
  hoursSummary: { ...TYPE.subhead, color: COLORS.muted, marginTop: 2, fontVariant: ['tabular-nums'] },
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
  hoursExtra: { ...TYPE.footnote, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  hoursNote: { ...TYPE.footnote, color: COLORS.muted, marginTop: SPACING.sm },
  flex: { flex: 1 },
  hoursDay: { ...TYPE.subhead, color: COLORS.body },
  hoursValue: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  hoursClosed: { fontFamily: FONTS.regular, color: COLORS.muted },
  hoursToday: { color: COLORS.ink, fontFamily: FONTS.bold },
  register: { marginTop: SPACING.xl },
});
