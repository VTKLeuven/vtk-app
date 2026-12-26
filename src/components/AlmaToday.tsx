import { Image } from 'expo-image';
import { ChevronRight, Soup, UtensilsCrossed } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppAlmaRestaurant } from '../api/contract';
import { fetchAlma } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { almaHighlights, almaStatusLine } from '../alma';
import { syncAlmaReminders } from '../almaFavorites';
import { ALMA_DEFAULT, ALMA_KEYS, setHomeAlmas, useHomeAlmas, type AlmaKey } from '../homeLayout';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';
import { ArrangeSheet } from './ArrangeSheet';
import { CARD_SHADOW, HomeSection } from './HomeSection';
import { PhotoViewer, type ViewerPhoto } from './PhotoViewer';
import { t } from '../i18n';

/** De namen zoals op het Alma-scherm; ook van een Alma die je nog niet koos, en dus niet ophaalde. */
const ALMA_NAMES: Record<AlmaKey, string> = {
  'alma-3': 'Alma 3',
  'alma-quadrivium': 'Alma QDV',
  'de-moete': 'De Moete',
  esat2: 'ESAT2',
  'alma-1': 'Alma 1',
  'alma-2': 'Alma 2',
  'alma-gasthuisberg': 'Alma Gasthuisberg',
};
const almaItem = (key: AlmaKey) => ({ key, label: ALMA_NAMES[key], icon: UtensilsCrossed });

/**
 * De Alma's op Home, onder je lessen: per restaurant of het open is en wat er
 * vandaag warm op het menu staat (of welke soep, waar geen warme maaltijden zijn).
 * Een tik opent het volledige menu van dat restaurant; een tik op de foto toont
 * die meteen in het groot, zoals op het Alma-scherm.
 *
 * Standaard de vier op campus Arenberg; welke er staan en in welke volgorde kies je zelf met
 * "Aanpassen" (26 december 2026, `useHomeAlmas`). Wie de Alma's van Arenberg houdt, haalt enkel die
 * op; met een andere erbij komen ze alle zeven, in dezelfde cache als het Alma-scherm.
 *
 * Is een Alma vandaag dicht (het weekend, een feestdag), dan staat de foto van
 * de eerstvolgende dag met een menu erbij (eind november 2026): een soepkom op
 * zondag zegt niets, het gerecht van maandag wel. Hetzelfde zodra ze vandaag niet
 * meer opengaat: om tien uur 's avonds staat er "Opent morgen 11:30", en dan
 * hoort daar het gerecht van morgen bij, niet dat van vanmiddag. Daarvoor vraagt
 * dit blok die dag apart op, enkel wanneer het nodig is.
 *
 * Haalt zijn eigen gegevens, los van `/vandaag`: alma.be is een andere bron die
 * trager of plat kan zijn, en dan hoort Home niet mee te wachten. Lukt het niet
 * en ligt er niets in de cache, dan tekent dit blok niets; een foutmelding over
 * de Alma's bovenaan Home zou meer storen dan helpen.
 */
export function AlmaToday() {
  const { locale } = useApp();
  const router = useTabRouter();
  const chosen = useHomeAlmas();
  const [arranging, setArranging] = useState(false);
  const all = chosen.some((key) => !ALMA_DEFAULT.includes(key));
  const scope = all ? `${locale}:alle` : locale;
  const resource = useResource('alma', () => fetchAlma(locale, undefined, all), all ? `${scope}:` : scope);
  // De meldingen voor je favoriete gerechten; zonder sterren doet dit niets, en
  // anders vraagt het de menu's hoogstens om de zes uur (`src/almaFavorites.ts`).
  useEffect(() => {
    void syncAlmaReminders();
  }, []);
  const restaurants = chosen.flatMap((key) => resource.data?.restaurants.find((restaurant) => restaurant.slug === key) ?? []);
  const [viewing, setViewing] = useState<ViewerPhoto | null>(null);
  // De eerstvolgende dag met een menu, voor wie vandaag dicht is.
  const nextDate = resource.data?.dates.find((date) => date > resource.data!.date) ?? null;
  const minutes = brusselsMinutes(new Date());
  const needsNext = restaurants.some((restaurant) => !restaurant.unavailable && doneToday(restaurant, minutes));
  const next = useResource(
    'alma-volgende',
    () => fetchAlma(locale, nextDate ?? undefined, all),
    `${scope}:${nextDate}`,
    Boolean(nextDate) && needsNext,
  );
  // Zolang het blad openstaat, blijft dit deel staan: een Alma erbij haalt eerst de andere lijst op.
  const nothing = restaurants.length === 0 || restaurants.every((restaurant) => restaurant.unavailable);
  if (nothing && !arranging) return null;

  const open = (slug?: string, dag?: string) =>
    router.push(slug ? { pathname: '/alma', params: { restaurant: slug, ...(dag ? { dag } : {}) } } : '/alma');
  /** Dezelfde Alma op de eerstvolgende dag, als ze vandaag niet meer opengaat. */
  const laterOf = (restaurant: AppAlmaRestaurant) =>
    doneToday(restaurant, minutes) ? next.data?.restaurants.find((other) => other.slug === restaurant.slug) : undefined;

  return (
    <HomeSection
      title={t('Alma vandaag', 'Alma today')}
      edit={{
        label: t('Aanpassen', 'Edit'),
        accessibilityLabel: t('Kiezen welke Alma’s er staan', 'Choose which Almas show'),
        onPress: () => setArranging(true),
      }}
      link={{ label: 'Menu', accessibilityLabel: t('Naar de menu’s van de Alma’s', 'To the Alma menus'), onPress: () => open() }}
    >
      <View style={styles.card}>
        {restaurants.map((restaurant, index) => (
          <Row
            key={restaurant.slug}
            restaurant={restaurant}
            last={index === restaurants.length - 1}
            later={laterOf(restaurant)}
            // Toont de rij het menu van die dag, dan opent de Alma ook op die dag.
            onPress={() => {
              const later = laterOf(restaurant);
              open(restaurant.slug, later && almaHighlights(later) ? (nextDate ?? undefined) : undefined);
            }}
            onPhoto={setViewing}
          />
        ))}
      </View>
      <PhotoViewer
        photos={viewing ? [viewing] : []}
        index={viewing ? 0 : null}
        onIndexChange={() => undefined}
        onClose={() => setViewing(null)}
      />
      <ArrangeSheet
        visible={arranging}
        title="Alma"
        hint={t('Kies welke Alma’s er op Home staan en in welke volgorde.', 'Choose which Almas show on Home and in what order.')}
        items={chosen.map(almaItem)}
        hidden={ALMA_KEYS.filter((key) => !chosen.includes(key)).map(almaItem)}
        onChange={setHomeAlmas}
        onReset={() => setHomeAlmas(ALMA_DEFAULT)}
        onClose={() => setArranging(false)}
      />
    </HomeSection>
  );
}

/**
 * Gaat deze Alma vandaag niet meer open? Geen venster of geen menu vandaag, of
 * ze is nu dicht en elk venster van vandaag is al begonnen (en dus voorbij). Of
 * ze nu open is, zegt de server (`openNow`); hier wordt enkel gekeken of er
 * vandaag nog een venster komt.
 */
function doneToday(restaurant: AppAlmaRestaurant, minutes: number): boolean {
  if (restaurant.today.length === 0 || restaurant.menu.length === 0) return true;
  if (restaurant.openNow) return false;
  return restaurant.today.every((window) => window.start <= minutes);
}

/** Minuten sinds middernacht, nu, in Brussel. */
function brusselsMinutes(now: Date): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Brussels',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return value('hour') * 60 + value('minute');
}

/** De foto van het gerecht van de dag; anders die van het eerste gerecht met een foto. */
function photoOf(restaurant: AppAlmaRestaurant) {
  const highlights = almaHighlights(restaurant);
  return (
    highlights?.dishes.find((dish) => dish.imageUrl) ??
    restaurant.menu.flatMap((section) => section.groups.flatMap((group) => group.dishes)).find((dish) => dish.imageUrl) ??
    null
  );
}

function Row({
  restaurant,
  later,
  last,
  onPress,
  onPhoto,
}: {
  restaurant: AppAlmaRestaurant;
  /** Dezelfde Alma op de eerstvolgende dag met een menu, als ze vandaag niet meer opengaat. */
  later?: AppAlmaRestaurant;
  last: boolean;
  onPress: () => void;
  onPhoto: (photo: ViewerPhoto) => void;
}) {
  const status = almaStatusLine(restaurant);
  // Vandaag niet meer open: het gerecht van de eerstvolgende dag, zoals de foto.
  // De statusregel ernaast zegt al wanneer ze opent ("Opent morgen 10:00").
  // Staat die dag er (nog) niet, dan blijft het gerecht van vandaag staan.
  const highlights = (later ? almaHighlights(later) : null) ?? almaHighlights(restaurant);
  const dishes = highlights?.dishes.map((dish) => dish.name).join(' · ') ?? null;
  const line = highlights?.kind === 'soep' ? `Soep: ${dishes}` : dishes;
  const photoDish = (later ? photoOf(later) : null) ?? photoOf(restaurant);
  const photo = photoDish?.imageUrl ?? null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[restaurant.name, status, line].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && styles.pressed]}
    >
      {photo && photoDish ? (
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel={t(`Foto van ${photoDish.name} in het groot`, `Large photo of ${photoDish.name}`)}
          onPress={() => onPhoto({ id: photoDish.id, url: photo, filename: photoDish.name })}
          hitSlop={4}
          style={({ pressed }) => [styles.photo, pressed && styles.photoPressed]}
        >
          <Image cachePolicy="memory-disk" source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} />
        </Pressable>
      ) : (
        <View style={styles.photo}>
          <Soup color={COLORS.muted} size={22} />
        </View>
      )}
      <View style={styles.text}>
        <View style={styles.head}>
          <Text style={styles.name} numberOfLines={1}>
            {restaurant.name}
          </Text>
          <Text style={[styles.status, restaurant.openNow && styles.statusOpen]} numberOfLines={1}>
            {status}
          </Text>
        </View>
        {line ? (
          <Text style={styles.dishes} numberOfLines={2}>
            {line}
          </Text>
        ) : null}
      </View>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, ...CARD_SHADOW },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: 14,
    paddingHorizontal: SPACING.lg,
  },
  divider: { borderBottomWidth: 1, borderBottomColor: COLORS.line },
  pressed: { backgroundColor: COLORS.paper2 },
  text: { flex: 1, gap: 4 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: SPACING.sm },
  name: { ...TYPE.cardTitle, fontSize: 15, lineHeight: 20, color: COLORS.ink, flexShrink: 0 },
  status: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 12.5, color: COLORS.muted },
  statusOpen: { fontFamily: FONTS.semibold, color: COLORS.okInk },
  // Het gerecht van de dag, links: zonder foto zag een rij er levenloos uit.
  photo: {
    width: 60,
    height: 60,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: COLORS.paper2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPressed: { opacity: 0.75 },
  dishes: { ...TYPE.small, color: COLORS.body },
});
