import { Image } from 'expo-image';
import { Ticket } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppCalendarEvent, AppEventMoment, AppLocale } from '../api/contract';
import { formatDay, formatTime } from '../format';
import { dayKeyOf } from '../monthGrid';
import { eventDayKeys } from '../moments';
import { addDays, mondayOf } from '../planning/grid';
import { IS_DARK } from '../theme/mode';
import { COLORS, FONTS, HEAD, RADIUS, SPACING } from '../theme/tokens';
import { isKerst } from '../kerst';
import { CroppedPhoto } from './CroppedPhoto';
import { KerstKop, SlingerRij } from './Kerst';
import { useStatusBar } from './PageHead';
import { t } from '../i18n';
import { TWO_COLUMNS_MIN, useScreenSize, useHeadFrame } from '../layout';

/** Zoveel dagen toont de strook, vandaag inbegrepen. */
export const WEEK_DAYS = 7;
/** De marge links en rechts in de kop; wat in `quiet` staat, is zo veel smaller dan het scherm. */
export const HERO_SIDE = SPACING.xl - 4;
const SIDE = HERO_SIDE;
const GAP = 10;
/** Zoveel van de volgende kaart blijft zichtbaar, zodat je ziet dat er te vegen valt. */
const PEEK = 38;
const PHOTO_HEIGHT = 206;
/** De regel met het logo, je naam en de knoppen. */
const TOP_HEIGHT = 44;
/** Breed: de kolom met de dagen, en de lucht tot het evenement ernaast. */
const DAYS_WIDTH = 400;
const SPLIT_GAP = 32;

/**
 * De kop van Home, voorstel G.1 van november 2026: een geel vlak met het logo en
 * je naam, "Deze week bij VTK", een strook met de komende zeven dagen en de
 * evenementen van de gekozen dag als kaarten die je opzij veegt.
 *
 * Tot dan opende Home met de evenementen als foto over de volle breedte die om de
 * zeven seconden doorschoof (voorstel F1). Die kop zei enkel wat er
 * aankwam, niet wanneer; de strook zegt in één oogopslag welke dagen iets hebben.
 *
 * De eerste dag met een evenement staat open: is er vandaag niets (meer), dan
 * staat het eerstvolgende er meteen. Is er de komende zeven dagen niets van VTK
 * (en staat er geen examenlijn), dan springt de strook naar de week van het
 * eerstvolgende evenement, ook als dat pas in februari is (18 december 2026, op
 * vraag van de gebruiker). Komt er helemaal niets meer, dan is de kop enkel het
 * logo, je naam en de knoppen. Een dag zonder evenementen is vaag maar blijft
 * aantikbaar, en zegt dan dat er niets gepland is. De kaarten staan niet vanzelf te draaien:
 * wat je niet zelf beweegt, beweegt niet.
 */
export function WeekHero({
  events,
  today,
  locale,
  greeting,
  actions,
  quiet,
  onOpen,
}: {
  /** De evenementen van deze week; per dag wordt hier gekozen. */
  events: AppCalendarEvent[];
  /** Vandaag als `YYYY-MM-DD` in Brussel, op de klok van de server. */
  today: string;
  locale: AppLocale;
  greeting: string;
  actions?: React.ReactNode;
  /**
   * Wat er staat in plaats van de week wanneer er de komende zeven dagen niets
   * van VTK is: in de blok de examenlijn (`ExamLine`). Zonder springt de strook
   * naar de week van het eerstvolgende evenement.
   */
  quiet?: React.ReactNode;
  onOpen: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const frame = useHeadFrame();
  const { width } = useScreenSize();
  // `null` zolang je zelf niets aantikte.
  const [selected, setSelected] = useState<string | null>(null);
  // De eerste dag vanaf vandaag waarop VTK iets doet, of `null` als er niets meer komt.
  const nextDay = useMemo(() => {
    let first: string | null = null;
    for (const event of events) {
      for (const key of eventDayKeys(event)) {
        if (key >= today && (first === null || key < first)) first = key;
      }
    }
    return first;
  }, [events, today]);
  // Is er deze week niets en staat er geen examenlijn, dan de week van het volgende evenement.
  const jump = !quiet && nextDay !== null && nextDay >= addDays(today, WEEK_DAYS);
  const start = jump && nextDay ? mondayOf(nextDay) : today;
  const days = useMemo(() => Array.from({ length: WEEK_DAYS }, (_, i) => addDays(start, i)), [start]);
  // Komt er niets meer: enkel het logo, je naam en de knoppen.
  const bare = !quiet && nextDay === null;

  // Op geel hoort een donkere statusbalk, op navy en zwart een lichte.
  useStatusBar(HEAD.statusBar);

  const byDay = useMemo(() => {
    const map = new Map<string, DayItem[]>();
    for (const event of events) {
      for (const key of eventDayKeys(event)) {
        if (!days.includes(key)) continue;
        const moment = (event.moments ?? []).find((m) => dayKeyOf(m.start) === key) ?? null;
        const list = map.get(key) ?? [];
        list.push({ event, moment });
        map.set(key, list);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => startOf(a).localeCompare(startOf(b)));
    }
    return map;
  }, [events, days]);

  // Wat openstaat: de dag die je aantikte, en anders de eerste dag met een
  // evenement. Is vandaag al voorbij, dan staat het eerstvolgende evenement er
  // meteen, en niet "niets gepland". Na middernacht of een verversing kan een
  // aangetikte dag uit de strook vallen; dan geldt weer de eerste.
  const firstBusy = days.find((key) => (byDay.get(key)?.length ?? 0) > 0) ?? null;
  const day = selected && days.includes(selected) ? selected : firstBusy;
  const items = day ? (byDay.get(day) ?? []) : [];
  const single = items.length === 1;
  // Breed heeft het gele vlak zelf een marge links en rechts.
  const full = width - SIDE * 2 - (frame ? frame.marginHorizontal * 2 : 0);
  // Met plaats genoeg staan de dagen links en het evenement ernaast: over de volle breedte
  // werden de dagen reusachtige vierkanten (23 december 2026).
  const split = frame !== null && width >= TWO_COLUMNS_MIN;
  const inner = split ? full - DAYS_WIDTH - SPLIT_GAP : full;
  const cardWidth = single ? inner : inner - PEEK;

  const kerst = isKerst(today);
  const top = frame ? frame.paddingTop : insets.top + SPACING.sm;
  // Geen figuurtjes van het inpakpapier achter je naam, de titel, en de namen van je examens of de dagen.
  const clear = (across: number) => {
    // Naast elkaar staan de dagen in het midden van de hoogte: dan blijft hun hele kolom leeg.
    if (split && !bare && !(firstBusy === null && quiet)) return [{ x: 0, y: top, width: SIDE + DAYS_WIDTH, height: 480 }];
    const title = top + TOP_HEIGHT + SPACING.lg;
    const below = title + 38 + SPACING.lg;
    return [
      { x: 0, y: top, width: across * 0.55, height: TOP_HEIGHT },
      ...(bare ? [] : [{ x: 0, y: title, width: across * 0.7, height: 38 }, { x: 0, y: below + 60, width: across, height: 58 }]),
    ];
  };

  return (
    <View style={[styles.hero, kerst && styles.heroKerst, { paddingTop: insets.top + SPACING.sm }, frame]}>
      {kerst ? <KerstKop clear={clear} radius={frame ? { borderRadius: frame.borderRadius } : styles.round} /> : null}
      <View style={styles.top}>
        <View style={styles.brand}>
          {/* Breed staat het logo al in de zijbalk. */}
          {frame ? null : (
            <Image
              source={require('../../assets/vtk-logo.png')}
              style={styles.logo}
              contentFit="contain"
              tintColor={HEAD.title}
              accessibilityLabel="VTK"
            />
          )}
          <Text style={styles.greeting} numberOfLines={1}>
            {greeting}
          </Text>
        </View>
        {actions}
      </View>

      {bare ? null : firstBusy === null && quiet ? (
        quiet
      ) : (
        <View style={split ? styles.split : styles.stack}>
          <View style={split ? styles.splitDays : styles.stack}>
            <Text accessibilityRole="header" style={styles.title}>
              {jump ? weekOf(start, locale) : t('Deze week bij VTK', 'This week at VTK')}
            </Text>

            {kerst ? <SlingerRij width={split ? DAYS_WIDTH + SIDE * 2 : width - (frame ? 2 * frame.marginHorizontal : 0)} side={SIDE} /> : null}

            <View style={[styles.strip, frame && styles.stripWide]}>
              {days.map((key) => {
                const count = byDay.get(key)?.length ?? 0;
                const active = key === day;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${dayTitle(key, today, locale)}, ${countLabel(count)}`}
                    onPress={() => setSelected(key)}
                    style={({ pressed }) => [
                      styles.day,
                      count > 0 && styles.dayBusy,
                      active && styles.dayActive,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={[styles.dayName, count === 0 && styles.dayQuiet, active && styles.dayNameActive]}>
                      {weekdayShort(key, locale)}
                    </Text>
                    <Text style={[styles.dayNumber, count === 0 && styles.dayQuiet, active && styles.dayNumberActive]}>
                      {Number(key.slice(8))}
                    </Text>
                    <View style={styles.dots}>
                      {Array.from({ length: Math.min(count, 3) }, (_, i) => (
                        <View key={i} style={[styles.dot, active && styles.dotActive]} />
                      ))}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Geen enkel evenement in de komende zeven dagen: dan staat hier niets,
                ook geen "niets gepland". */}
            {day ? (
              <View style={styles.dayHead}>
                <Text style={styles.dayTitle}>{dayTitle(day, today, locale)}</Text>
                <Text style={styles.dayCount}>{countLabel(items.length)}</Text>
              </View>
            ) : null}
          </View>
          {/* Zonder dag geen leeg vak: dat gaf op een telefoon een streep geel te veel. */}
          {!day ? null : (
            <View style={split ? styles.splitCards : null}>
              {items.length === 0 ? (
                <View style={styles.empty}>
                  <Text style={styles.emptyText}>{t('Niets gepland op deze dag.', 'Nothing planned on this day.')}</Text>
                </View>
              ) : (
                <ScrollView
                  // Een nieuwe dag begint weer bij de eerste kaart.
                  key={day}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={cardWidth + GAP}
                  decelerationRate="fast"
                  scrollEnabled={!single}
                  style={split ? null : styles.pager}
                  contentContainerStyle={split ? styles.pagerSplit : styles.pagerContent}
                >
                  {items.map((item) => (
                    <EventCard
                      key={`${item.event.id}-${item.moment?.start ?? ''}`}
                      item={item}
                      width={cardWidth}
                      locale={locale}
                      onPress={() => onOpen(item.event.id)}
                    />
                  ))}
                </ScrollView>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

type DayItem = { event: AppCalendarEvent; moment: AppEventMoment | null };

function startOf(item: DayItem): string {
  return item.moment?.start ?? item.event.start;
}

function EventCard({
  item,
  width,
  locale,
  onPress,
}: {
  item: DayItem;
  width: number;
  locale: AppLocale;
  onPress: () => void;
}) {
  const { event, moment } = item;
  const start = moment?.start ?? event.start;
  const end = moment?.end ?? event.end;
  const when = event.allDay ? t('Hele dag', 'All day') : `${formatTime(start, locale)} – ${formatTime(end, locale)}`;
  const title = moment?.label ? `${event.title}: ${moment.label}` : event.title;
  const location = moment?.location ?? event.location;
  // De affiche van dit moment: `event.imageUrl` is die van het eerstvolgende, en
  // dat is na het loopje van vandaag al dat van volgende week.
  const imageUrl = moment?.imageUrl ?? event.imageUrl;
  const imageCrop = moment?.imageUrl ? (moment.imageCrop ?? null) : event.imageCrop;
  const meta = [location, event.ticketSlug ? 'tickets' : null].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, when, location, event.ticketSlug ? t('tickets te koop', 'tickets on sale') : null]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.card, { width }, pressed && styles.cardPressed]}
    >
      <View style={styles.photo}>
        {imageUrl ? (
          <CroppedPhoto source={{ uri: imageUrl }} crop={imageCrop} kind="hero" transition={150} />
        ) : null}
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardText}>
          <Text style={styles.cardWhen}>{when}</Text>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {title}
          </Text>
          {meta ? (
            <Text style={styles.cardMeta} numberOfLines={1}>
              {meta}
            </Text>
          ) : null}
        </View>
        {event.ticketSlug ? (
          <View style={styles.ticket}>
            <Ticket color={COLORS.onYellow} size={20} />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function countLabel(count: number): string {
  if (count === 0) return t('geen evenementen', 'no events');
  return count === 1 ? t('1 evenement', '1 event') : t(`${count} evenementen`, `${count} events`);
}

/** "Vandaag", "Morgen", of "Woensdag 2 december". */
function dayTitle(key: string, today: string, locale: AppLocale): string {
  if (key === today) return t('Vandaag', 'Today');
  if (key === addDays(today, 1)) return t('Morgen', 'Tomorrow');
  const label = formatDay(`${key}T12:00:00Z`, locale);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** "Week van 8 februari": de kop van een week die niet deze week is. */
function weekOf(key: string, locale: AppLocale): string {
  const label = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-BE', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${key}T12:00:00Z`));
  return t(`Week van ${label}`, `Week of ${label}`);
}

/** "MA", "DI": de dag in twee letters, op UTC-middag zodat geen tijdzone hem verschuift. */
function weekdayShort(key: string, locale: AppLocale): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', weekday: 'short' })
    .format(new Date(`${key}T12:00:00Z`))
    .replace('.', '')
    .slice(0, 2)
    .toUpperCase();
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: SIDE,
    paddingBottom: SIDE + 2,
    gap: SPACING.lg,
    backgroundColor: HEAD.bg,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  // De duinen van de kerstkop steken onder de laatste kaart uit.
  heroKerst: { backgroundColor: 'transparent', paddingBottom: SIDE + 26 },
  round: { borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  brand: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  logo: { width: 52, height: 30 },
  greeting: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 19, letterSpacing: -0.3, color: HEAD.ink },
  title: { fontFamily: FONTS.bold, fontSize: 34, lineHeight: 38, letterSpacing: -1.3, color: HEAD.title },

  stack: { gap: SPACING.lg },
  split: { flexDirection: 'row', alignItems: 'center', gap: SPLIT_GAP },
  splitDays: { width: DAYS_WIDTH, gap: SPACING.lg },
  splitCards: { flex: 1, minWidth: 0 },
  strip: { flexDirection: 'row', gap: 6 },
  stripWide: { maxWidth: DAYS_WIDTH },
  day: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    borderRadius: 12,
    // In het donker staat er geen geel vlak achter: een rand houdt de dagen vierkant.
    borderWidth: IS_DARK ? 1 : 0,
    borderColor: HEAD.line,
  },
  dayBusy: { backgroundColor: HEAD.wash },
  dayActive: { backgroundColor: HEAD.selected, borderColor: HEAD.selected },
  pressed: { opacity: 0.7 },
  dayName: { fontFamily: FONTS.bold, fontSize: 9, letterSpacing: 0.4, color: HEAD.ink },
  dayNameActive: { color: HEAD.onSelectedAccent },
  dayNumber: {
    fontFamily: FONTS.bold,
    fontSize: 16,
    lineHeight: 19,
    color: HEAD.ink,
    fontVariant: ['tabular-nums'],
  },
  dayNumberActive: { color: HEAD.onSelected },
  dayQuiet: { opacity: 0.55 },
  dots: { flexDirection: 'row', gap: 2, height: 4 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: HEAD.ink },
  dotActive: { backgroundColor: HEAD.onSelectedAccent },

  dayHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: -6 },
  dayTitle: { fontFamily: FONTS.bold, fontSize: 15, color: HEAD.ink },
  dayCount: { fontFamily: FONTS.semibold, fontSize: 13, color: HEAD.ink },

  empty: {
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: HEAD.line,
    alignItems: 'center',
  },
  emptyText: { fontFamily: FONTS.medium, fontSize: 14, color: HEAD.ink },

  // Tot tegen de rand van het scherm, zodat de volgende kaart eronder uit piept.
  pager: { marginHorizontal: -SIDE },
  pagerSplit: { gap: GAP },
  pagerContent: { paddingHorizontal: SIDE, gap: GAP },
  card: { borderRadius: 20, overflow: 'hidden', backgroundColor: COLORS.surface },
  cardPressed: { opacity: 0.92 },
  photo: { height: PHOTO_HEIGHT, backgroundColor: COLORS.paper2, overflow: 'hidden' },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: 14,
    paddingVertical: SPACING.md,
  },
  cardText: { flex: 1, gap: 2 },
  cardWhen: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  cardTitle: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  cardMeta: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted },
  ticket: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
