import * as WebBrowser from 'expo-web-browser';
import { Image } from 'expo-image';
import { Armchair, BookOpen, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Star } from 'lucide-react-native';
import { useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';

import type { AppLibrary } from '../api/contract';
import { messageFor } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { OccupancyBar, useLibraries } from '../components/LibraryCard';
import { PageHead } from '../components/PageHead';
import { CardList, ErrorState, Loading, StaleNotice } from '../components/ui';
import { formatDayShort, formatShortDate } from '../format';
import {
  kurtLinkFor,
  LIBRARY_ZONES,
  libraryStatusLine,
  occupancyLine,
  setFavoriteLibrary,
  setFavoriteZone,
  useFavoriteLibrary,
  useFavoriteZone,
} from '../library';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Bibliotheken: hoe vol de bibs van KU Leuven nu zitten, zoals de teller aan de
 * deur het telt. Onder elke bib staat meteen de knop naar KURT om een plaats te
 * reserveren. Een tik op een bib klapt de uren van deze week open; opzij vegen
 * toont de volgende week. De ster maakt ze je favoriet, en die staat dan op Home
 * onder "Voor jou".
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
          'Hoeveel mensen er nu binnen zijn, volgens KU Leuven Bibliotheken. Tik op een bib voor de openingsuren en je zaal, op de stoel om een plaats te reserveren in KURT, en met de ster zet je ze op Home.',
          'How many people are inside right now, according to KU Leuven Libraries. Tap a library for its opening hours and your room, the chair to book a seat in KURT, and the star puts it on Home.',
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
  const [open, setOpen] = useState(false);
  const status = libraryStatusLine(library);
  const seats = hideOccupancy ? null : occupancyLine(library);
  const Chevron = open ? ChevronUp : ChevronDown;
  // Tekent opnieuw bij een andere zaal, zodat de stoel meteen daar opent.
  useFavoriteZone(library.id);

  return (
    <View>
      <View style={styles.row}>
        <View style={styles.left}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            accessibilityLabel={[library.name, status, seats].filter(Boolean).join(', ')}
            accessibilityHint={t('Toont de openingsuren', 'Shows the opening hours')}
            onPress={() => setOpen((value) => !value)}
            style={({ pressed }) => [styles.main, pressed && styles.pressed]}
          >
            {/* Een kleine foto, zodat je de bib herkent; zonder foto het boek. */}
            {library.imageUrl ? (
              <Image
                source={{ uri: library.imageUrl }}
                style={styles.thumb}
                contentFit="cover"
                transition={150}
                cachePolicy="disk"
                accessible={false}
              />
            ) : (
              <View style={[styles.thumb, styles.thumbEmpty]}>
                <BookOpen color={COLORS.muted} size={20} />
              </View>
            )}
            <View style={styles.mainText}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{library.name}</Text>
                <Chevron color={COLORS.muted} size={18} />
              </View>
              <Text style={[styles.status, library.openNow && !library.unavailable && styles.open]}>{status}</Text>
              {hideOccupancy ? null : <OccupancyBar library={library} />}
            </View>
          </Pressable>
        </View>
        {/* Rechtstreeks naar KURT, zonder eerst open te klappen. */}
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t(`Een plaats reserveren in ${library.shortName}, in KURT`, `Book a seat in ${library.shortName}, in KURT`)}
          hitSlop={6}
          onPress={() => void WebBrowser.openBrowserAsync(kurtLinkFor(library.id, library.kurtUrl))}
          style={({ pressed }) => [styles.kurt, pressed && styles.kurtPressed]}
        >
          <Armchair color={COLORS.strong} size={18} />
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
      {open ? <Details library={library} /> : null}
    </View>
  );
}

/** "08:30"; 1440 is "24:00" en niet "00:00", want AGORA sluit om middernacht. */
function clock(minutes: number): string {
  if (minutes >= 1440) return '24:00';
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

type Day = NonNullable<AppLibrary['days']>[number];

function addDays(date: string, days: number): string {
  const noon = new Date(`${date}T12:00:00Z`);
  noon.setUTCDate(noon.getUTCDate() + days);
  return noon.toISOString().slice(0, 10);
}

/**
 * De dagen per zeven, vanaf vandaag: eerst de komende zeven dagen, dan de zeven
 * erna. Geen kalenderweek, want op zondag bleef er dan enkel zondag over.
 */
function bySeven(days: Day[]): { start: string; days: Day[] }[] {
  const pages: { start: string; days: Day[] }[] = [];
  days.forEach((day, index) => {
    if (index % 7 === 0) pages.push({ start: day.date, days: [] });
    pages[pages.length - 1].days.push(day);
  });
  return pages;
}

/**
 * Wat onder een opengeklapte bib staat: je favoriete zaal, en de uren van de
 * komende zeven dagen, met opzij vegen (of de pijltjes) voor de zeven erna.
 * Zoveel dagen als de bib al kent, tot twee weken ver.
 */
function Details({ library }: { library: AppLibrary }) {
  const { locale } = useApp();
  const weeks = bySeven(library.days ?? []);
  const today = library.days?.[0]?.date ?? null;
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);

  if (weeks.length === 0) {
    return (
      <View style={styles.details}>
        <ZonePicker library={library} />
        <Text style={styles.status}>
          {t('De uren van de komende dagen zijn niet bekend.', 'The hours of the coming days are not known.')}
        </Text>
      </View>
    );
  }

  const go = (next: number) => {
    const target = Math.max(0, Math.min(weeks.length - 1, next));
    setPage(target);
    scroller.current?.scrollTo({ x: target * width, animated: true });
  };
  const onSwipe = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setPage(Math.round(event.nativeEvent.contentOffset.x / width));
  };
  const week = weeks[page] ?? weeks[0];
  const last = week.days[week.days.length - 1]?.date ?? addDays(week.start, 6);
  const range = `${formatShortDate(`${week.start}T12:00:00Z`, locale, false)} - ${formatShortDate(`${last}T12:00:00Z`, locale, false)}`;
  const title = page === 0 ? t('Komende 7 dagen', 'Next 7 days') : range;

  return (
    <View style={styles.details}>
      <ZonePicker library={library} />
      <View style={styles.weekBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Vorige week', 'Previous week')}
          accessibilityState={{ disabled: page === 0 }}
          disabled={page === 0}
          hitSlop={8}
          onPress={() => go(page - 1)}
          style={[styles.arrow, page === 0 && styles.arrowOff]}
        >
          <ChevronLeft color={COLORS.strong} size={18} />
        </Pressable>
        <View style={styles.weekText} accessibilityLiveRegion="polite">
          <Text style={styles.weekTitle}>{title}</Text>
          {page === 0 ? <Text style={styles.weekRange}>{range}</Text> : null}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Volgende week', 'Next week')}
          accessibilityState={{ disabled: page >= weeks.length - 1 }}
          disabled={page >= weeks.length - 1}
          hitSlop={8}
          onPress={() => go(page + 1)}
          style={[styles.arrow, page >= weeks.length - 1 && styles.arrowOff]}
        >
          <ChevronRight color={COLORS.strong} size={18} />
        </Pressable>
      </View>

      <View onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
        {width > 0 ? (
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onSwipe}
          >
            {weeks.map((item) => (
              <View key={item.start} style={{ width }}>
                {item.days.map((day) => {
                  const noon = `${day.date}T12:00:00Z`;
                  const isToday = day.date === today;
                  const hours = day.windows.length
                    ? day.windows.map((window) => `${clock(window.start)} - ${clock(window.end ?? 1440)}`).join(', ')
                    : t('gesloten', 'closed');
                  return (
                    <View key={day.date} style={styles.day}>
                      <Text style={[styles.dayLabel, isToday && styles.today]}>
                        {isToday ? t('Vandaag', 'Today') : formatDayShort(noon, locale)}
                      </Text>
                      <Text style={[styles.dayHours, !day.windows.length && styles.closed, isToday && styles.today]}>
                        {hours}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>

      {weeks.length > 1 ? (
        <View style={styles.dots} importantForAccessibility="no-hide-descendants">
          {weeks.map((item, index) => (
            <View key={item.start} style={[styles.dot, index === page && styles.dotActive]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Je favoriete zaal in deze bib: de stoel en de bibmelding van 18:00 openen
 * KURT dan meteen daar. Nog eens tikken zet het terug op de bib zelf. Een bib
 * met geen of één zaal heeft hier niets te kiezen.
 */
function ZonePicker({ library }: { library: AppLibrary }) {
  const zones = LIBRARY_ZONES[library.id] ?? [];
  const chosen = useFavoriteZone(library.id);
  if (zones.length < 2) return null;
  return (
    <View style={styles.zones}>
      <Text style={styles.zonesLabel}>{t('Je zaal in KURT', 'Your room in KURT')}</Text>
      <View style={styles.zoneChips} accessibilityRole="radiogroup">
        {zones.map((zone) => {
          const active = zone.id === chosen;
          return (
            <Pressable
              key={zone.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => setFavoriteZone(library.id, active ? null : zone.id)}
              style={({ pressed }) => [styles.zoneChip, active && styles.zoneChipActive, pressed && styles.kurtPressed]}
            >
              <Text style={[styles.zoneLabel, active && styles.zoneLabelActive]}>{zone.name}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  intro: { ...TYPE.small, color: COLORS.muted },
  row: { flexDirection: 'row', alignItems: 'center' },
  left: { flex: 1 },
  main: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: 14, paddingLeft: SPACING.lg, paddingRight: SPACING.sm },
  mainText: { flex: 1, gap: 6 },
  thumb: { width: 52, height: 52, borderRadius: 12, backgroundColor: COLORS.paper2 },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  // Een ronde knop naar KURT, links van de ster.
  kurt: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
  kurtPressed: { opacity: 0.6 },
  pressed: { backgroundColor: COLORS.paper2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  name: { ...TYPE.cardTitle, fontSize: 15, lineHeight: 20, color: COLORS.ink, flexShrink: 1 },
  status: { fontFamily: FONTS.medium, fontSize: 12.5, color: COLORS.muted },
  open: { fontFamily: FONTS.semibold, color: COLORS.okInk },
  star: { paddingLeft: SPACING.sm, paddingRight: SPACING.lg, paddingVertical: SPACING.md, alignSelf: 'stretch', justifyContent: 'center' },
  starPressed: { opacity: 0.6 },
  details: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.lg,
    gap: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  zones: { gap: SPACING.sm, paddingBottom: SPACING.xs },
  zonesLabel: { ...TYPE.kicker, color: COLORS.muted, textTransform: 'uppercase' },
  zoneChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  zoneChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
  },
  zoneChipActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  zoneLabel: { fontFamily: FONTS.medium, fontSize: 13, color: COLORS.body },
  zoneLabelActive: { fontFamily: FONTS.semibold, color: COLORS.onSelected },
  weekBar: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  weekText: { flex: 1, alignItems: 'center' },
  weekTitle: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.ink },
  weekRange: { fontFamily: FONTS.medium, fontSize: 12, color: COLORS.muted },
  arrow: { width: 32, height: 32, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
  arrowOff: { opacity: 0.3 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: RADIUS.pill, backgroundColor: COLORS.line2 },
  dotActive: { backgroundColor: COLORS.strong },
  day: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  dayLabel: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body },
  dayHours: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  closed: { color: COLORS.muted },
  today: { fontFamily: FONTS.bold, color: COLORS.ink },
});
