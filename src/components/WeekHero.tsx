import { Ticket } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { AppCalendarEvent, AppEventMoment, AppLocale } from '../api/contract';
import { formatDay, formatTime } from '../format';
import { dayKeyOf } from '../monthGrid';
import { eventDayKeys } from '../moments';
import { addDays } from '../planning/grid';
import { IS_DARK } from '../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { CroppedPhoto } from './CroppedPhoto';
import { t } from '../i18n';

/** Zoveel dagen toont de strook, vandaag inbegrepen. */
export const WEEK_DAYS = 7;
const GAP = 10;
/** Zoveel van de volgende kaart blijft zichtbaar, zodat je ziet dat er te vegen valt. */
const PEEK = 38;
const PHOTO_HEIGHT = 196;

/**
 * De merkkaart van Home (Glas, eind november 2026): het enige gele vlak van de
 * app, met "Deze week bij VTK" en een strook met de komende zeven dagen. De
 * evenementen van de gekozen dag staan eronder op papier, als witte kaarten die
 * je opzij veegt.
 *
 * Tot dan was dit de gele kop van Home over de volle breedte, met het logo, je
 * naam en je bonnetjes erin (voorstel G.1). Je naam is nu de grote titel van het
 * scherm, de bonnetjes en de snelknop staan als glazen knoppen in de balk, en het
 * logo viel weg: de kaart zegt al "bij VTK". In het donker valt het gele vlak weg
 * en draagt de gele titel de kaart, met de gekozen dag in het geel.
 *
 * De eerste dag met een evenement staat open: is er vandaag niets (meer), dan
 * staat het eerstvolgende er meteen. Zonder evenementen in de komende zeven dagen
 * staat er onder de strook niets. Een dag zonder evenementen is vaag maar blijft
 * aantikbaar, en zegt dan dat er niets gepland is. De kaarten staan niet vanzelf
 * te draaien: wat je niet zelf beweegt, beweegt niet.
 */
export function WeekHero({
  events,
  today,
  locale,
  onOpen,
  bleed = 0,
}: {
  /** De evenementen van deze week; per dag wordt hier gekozen. */
  events: AppCalendarEvent[];
  /** Vandaag als `YYYY-MM-DD` in Brussel, op de klok van de server. */
  today: string;
  locale: AppLocale;
  onOpen: (id: string) => void;
  /**
   * Hoe ver de kaarten links en rechts buiten dit blok mogen lopen: op een
   * telefoon tot tegen de rand van het scherm (de marge van de inhoud), in een
   * kolom op een tablet niet.
   */
  bleed?: number;
}) {
  // De breedte van het blok zelf en niet van het venster: op een tablet staat het in een kolom.
  const [width, setWidth] = useState(0);
  // `null` zolang je zelf niets aantikte.
  const [selected, setSelected] = useState<string | null>(null);
  const days = useMemo(() => Array.from({ length: WEEK_DAYS }, (_, i) => addDays(today, i)), [today]);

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
  const cardWidth = Math.max(0, single ? width : width - PEEK);

  return (
    <View style={styles.wrap} onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.title} maxFontSizeMultiplier={1.6}>
          {t('Deze week bij VTK', 'This week at VTK')}
        </Text>

        <View style={styles.strip}>
          {days.map((key) => {
            const count = byDay.get(key)?.length ?? 0;
            const active = key === day;
            return (
              <Pressable collapsable={false}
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
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={[styles.dayName, count === 0 && styles.dayQuiet, active && styles.dayNameActive]}
                >
                  {weekdayShort(key, locale)}
                </Text>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={[styles.dayNumber, count === 0 && styles.dayQuiet, active && styles.dayNumberActive]}
                >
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
      </View>

      {/* Geen enkel evenement in de komende zeven dagen: dan staat hier niets,
          ook geen "niets gepland". */}
      {day ? (
        <View style={styles.dayHead}>
          <Text style={styles.dayTitle}>{dayTitle(day, today, locale)}</Text>
          <Text style={styles.dayCount}>{countLabel(items.length)}</Text>
        </View>
      ) : null}

      {!day ? null : items.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{t('Niets gepland op deze dag.', 'Nothing planned on this day.')}</Text>
        </View>
      ) : width > 0 ? (
        <ScrollView
          // Een nieuwe dag begint weer bij de eerste kaart.
          key={day}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardWidth + GAP}
          decelerationRate="fast"
          scrollEnabled={!single}
          style={{ marginHorizontal: -bleed }}
          contentContainerStyle={[styles.pagerContent, { paddingHorizontal: bleed }]}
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
      ) : null}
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
  const meta = [location, event.ticketSlug ? 'tickets' : null].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, when, location, event.ticketSlug ? t('tickets te koop', 'tickets on sale') : null]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.eventCard, { width }, pressed && styles.cardPressed]}
    >
      <View style={styles.photo}>
        {event.imageUrl ? (
          <CroppedPhoto source={{ uri: event.imageUrl }} crop={event.imageCrop} kind="hero" transition={150} />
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
            <Ticket color={COLORS.strong} size={20} />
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

/** "MA", "DI": de dag in twee letters, op UTC-middag zodat geen tijdzone hem verschuift. */
function weekdayShort(key: string, locale: AppLocale): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', weekday: 'short' })
    .format(new Date(`${key}T12:00:00Z`))
    .replace('.', '')
    .slice(0, 2)
    .toUpperCase();
}

const styles = StyleSheet.create({
  wrap: { gap: SPACING.md },
  card: {
    padding: SPACING.lg + 2,
    gap: SPACING.lg,
    backgroundColor: COLORS.brandCard,
    borderRadius: RADIUS.card,
  },
  title: { ...TYPE.title1, color: COLORS.brandCardTitle },

  strip: { flexDirection: 'row', gap: 6 },
  day: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    borderRadius: 12,
    // Met `collapsable={false}` op de dag: krijgt een vlak pas later een achtergrond,
    // dan tekent Android zijn hoeken anders vierkant. In het donker houdt een rand
    // de dagen vierkant.
    borderWidth: IS_DARK ? 1 : 0,
    borderColor: COLORS.line2,
  },
  dayBusy: { backgroundColor: COLORS.wash },
  dayActive: { backgroundColor: COLORS.brandDayOn, borderColor: COLORS.brandDayOn },
  pressed: { opacity: 0.7 },
  // 11 pt: het minimum van iOS. Tot eind november 2026 stond hier 9.
  dayName: { fontFamily: FONTS.bold, fontSize: 11, lineHeight: 13, letterSpacing: 0.4, color: COLORS.onBrandCard },
  dayNameActive: { color: COLORS.onBrandDayOn },
  dayNumber: {
    fontFamily: FONTS.bold,
    fontSize: 17,
    lineHeight: 20,
    color: COLORS.onBrandCard,
    fontVariant: ['tabular-nums'],
  },
  dayNumberActive: { color: COLORS.onBrandDayOn },
  // Een kleur en geen doorzichtigheid: navy op 70% haalt 5,53:1 op het geel.
  dayQuiet: { color: COLORS.brandQuiet },
  dots: { flexDirection: 'row', gap: 2, height: 4 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: COLORS.onBrandCard },
  dotActive: { backgroundColor: COLORS.onBrandDayOn },

  dayHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xs,
    marginTop: SPACING.xs,
  },
  dayTitle: { ...TYPE.headline, color: COLORS.ink },
  dayCount: { ...TYPE.footnote, color: COLORS.muted },

  empty: {
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.card,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.line2,
    alignItems: 'center',
  },
  emptyText: { ...TYPE.subhead, color: COLORS.muted },

  pagerContent: { gap: GAP },
  eventCard: { borderRadius: RADIUS.card, overflow: 'hidden', backgroundColor: COLORS.surface },
  cardPressed: { opacity: 0.92 },
  photo: { height: PHOTO_HEIGHT, backgroundColor: COLORS.paper2, overflow: 'hidden' },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  cardText: { flex: 1, gap: 2 },
  cardWhen: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  cardTitle: { ...TYPE.headline, color: COLORS.ink },
  cardMeta: { ...TYPE.footnote, color: COLORS.muted },
  ticket: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
