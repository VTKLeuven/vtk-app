import * as WebBrowser from 'expo-web-browser';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ExternalLink, Star } from 'lucide-react-native';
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
import { libraryStatusLine, occupancyLine, setFavoriteLibrary, useFavoriteLibrary } from '../library';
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
          'Hoeveel mensen er nu binnen zijn, volgens KU Leuven Bibliotheken. Tik op een bib voor de openingsuren; met de ster zet je ze op Home.',
          'How many people are inside right now, according to KU Leuven Libraries. Tap a library for its opening hours; the star puts it on Home.',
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
            <View style={styles.nameRow}>
              <Text style={styles.name}>{library.name}</Text>
              <Chevron color={COLORS.muted} size={18} />
            </View>
            <Text style={[styles.status, library.openNow && !library.unavailable && styles.open]}>{status}</Text>
            {hideOccupancy ? null : <OccupancyBar library={library} />}
          </Pressable>
          {/* Rechtstreeks naar KURT, zonder eerst open te klappen. */}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={t(`Een plaats reserveren in ${library.shortName}, in KURT`, `Book a seat in ${library.shortName}, in KURT`)}
            hitSlop={6}
            onPress={() => void WebBrowser.openBrowserAsync(library.kurtUrl)}
            style={({ pressed }) => [styles.kurt, pressed && styles.kurtPressed]}
          >
            <Text style={styles.kurtLabel}>{t('Reserveer een plaats in KURT', 'Book a seat in KURT')}</Text>
            <ExternalLink color={COLORS.strong} size={13} />
          </Pressable>
        </View>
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

/** De maandag van de week van een datumsleutel, als datumsleutel. */
function mondayOf(date: string): string {
  const noon = new Date(`${date}T12:00:00Z`);
  const offset = (noon.getUTCDay() + 6) % 7;
  noon.setUTCDate(noon.getUTCDate() - offset);
  return noon.toISOString().slice(0, 10);
}

function addDays(date: string, days: number): string {
  const noon = new Date(`${date}T12:00:00Z`);
  noon.setUTCDate(noon.getUTCDate() + days);
  return noon.toISOString().slice(0, 10);
}

/** De dagen per week, maandag tot zondag; de eerste week begint bij vandaag. */
function byWeek(days: Day[]): { monday: string; days: Day[] }[] {
  const weeks: { monday: string; days: Day[] }[] = [];
  for (const day of days) {
    const monday = mondayOf(day.date);
    const last = weeks[weeks.length - 1];
    if (last && last.monday === monday) last.days.push(day);
    else weeks.push({ monday, days: [day] });
  }
  return weeks;
}

/**
 * Wat onder een opengeklapte bib staat: de uren van deze week, en opzij vegen
 * (of de pijltjes) voor de volgende. Zoveel weken als de bib al kent, tot twee
 * weken ver. Deze week begint bij vandaag: de dagen die voorbij zijn, stuurt de
 * server niet mee.
 */
function Details({ library }: { library: AppLibrary }) {
  const { locale } = useApp();
  const weeks = byWeek(library.days ?? []);
  const today = library.days?.[0]?.date ?? null;
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);

  if (weeks.length === 0) {
    return (
      <View style={styles.details}>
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
  const range = `${formatShortDate(`${week.monday}T12:00:00Z`, locale, false)} - ${formatShortDate(`${addDays(week.monday, 6)}T12:00:00Z`, locale, false)}`;
  const title =
    page === 0 ? t('Deze week', 'This week') : page === 1 ? t('Volgende week', 'Next week') : range;

  return (
    <View style={styles.details}>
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
          {page < 2 ? <Text style={styles.weekRange}>{range}</Text> : null}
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
              <View key={item.monday} style={{ width }}>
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
            <View key={item.monday} style={[styles.dot, index === page && styles.dotActive]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  intro: { ...TYPE.small, color: COLORS.muted },
  row: { flexDirection: 'row', alignItems: 'center' },
  left: { flex: 1 },
  main: { paddingTop: 14, paddingBottom: SPACING.sm, paddingLeft: SPACING.lg, paddingRight: SPACING.sm, gap: 6 },
  kurt: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginLeft: SPACING.lg,
    marginBottom: 14,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  kurtPressed: { opacity: 0.6 },
  kurtLabel: { fontFamily: FONTS.semibold, fontSize: 12.5, color: COLORS.strong },
  pressed: { backgroundColor: COLORS.paper2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  name: { ...TYPE.cardTitle, fontSize: 15, lineHeight: 20, color: COLORS.ink, flexShrink: 1 },
  status: { fontFamily: FONTS.medium, fontSize: 12.5, color: COLORS.muted },
  open: { fontFamily: FONTS.semibold, color: COLORS.okInk },
  star: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, alignSelf: 'stretch', justifyContent: 'center' },
  starPressed: { opacity: 0.6 },
  details: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.lg,
    gap: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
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
