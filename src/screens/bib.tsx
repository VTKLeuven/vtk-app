import * as WebBrowser from 'expo-web-browser';
import { ChevronDown, ChevronUp, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppLibrary } from '../api/contract';
import { messageFor } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { OccupancyBar, useLibraries } from '../components/LibraryCard';
import { PageHead } from '../components/PageHead';
import { Button, CardList, ErrorState, Loading, StaleNotice } from '../components/ui';
import { formatDayShort } from '../format';
import { libraryStatusLine, occupancyLine, setFavoriteLibrary, useFavoriteLibrary } from '../library';
import { useApp } from '../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Bibliotheken: hoe vol de bibs van KU Leuven nu zitten, zoals de teller aan de
 * deur het telt. Een tik op een bib klapt ze open: de uren van vandaag en de
 * twee weken erna, en de knop naar KURT om een plaats te reserveren. De ster
 * maakt ze je favoriet, en die staat dan op Home onder "Voor jou".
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
          'Hoeveel mensen er nu binnen zijn, volgens KU Leuven Bibliotheken. Tik op een bib voor de uren van de komende weken en om een plaats te reserveren in KURT; met de ster zet je ze op Home.',
          'How many people are inside right now, according to KU Leuven Libraries. Tap a library for the hours of the coming weeks and to book a seat in KURT; the star puts it on Home.',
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
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={[library.name, status, seats].filter(Boolean).join(', ')}
          accessibilityHint={t('Toont de uren en de link naar KURT', 'Shows the hours and the link to KURT')}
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

/**
 * Wat onder een opengeklapte bib staat: de uren per dag, vandaag en de twee
 * weken erna (zoveel als de bib al kent), en de knop naar KURT.
 */
function Details({ library }: { library: AppLibrary }) {
  const { locale } = useApp();
  const days = library.days ?? [];

  return (
    <View style={styles.details}>
      {days.length === 0 ? (
        <Text style={styles.status}>
          {t('De uren van de komende dagen zijn niet bekend.', 'The hours of the coming days are not known.')}
        </Text>
      ) : (
        <View>
          {days.map((day, index) => {
            const noon = `${day.date}T12:00:00Z`;
            // Een nieuwe week begint op maandag, behalve bovenaan de lijst.
            const newWeek = index > 0 && new Date(noon).getUTCDay() === 1;
            const hours = day.windows.length
              ? day.windows.map((window) => `${clock(window.start)} - ${clock(window.end ?? 1440)}`).join(', ')
              : t('gesloten', 'closed');
            return (
              <View key={day.date} style={[styles.day, newWeek && styles.dayWeek]}>
                <Text style={[styles.dayLabel, index === 0 && styles.today]}>
                  {index === 0 ? t('Vandaag', 'Today') : formatDayShort(noon, locale)}
                </Text>
                <Text style={[styles.dayHours, !day.windows.length && styles.closed, index === 0 && styles.today]}>
                  {hours}
                </Text>
              </View>
            );
          })}
        </View>
      )}
      <Button
        variant="ghost"
        label={t('Reserveer een plaats in KURT', 'Book a seat in KURT')}
        onPress={() => void WebBrowser.openBrowserAsync(library.kurtUrl)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  intro: { ...TYPE.small, color: COLORS.muted },
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, paddingVertical: 14, paddingLeft: SPACING.lg, paddingRight: SPACING.sm, gap: 6 },
  pressed: { backgroundColor: COLORS.paper2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  name: { ...TYPE.cardTitle, fontSize: 15, lineHeight: 20, color: COLORS.ink, flexShrink: 1 },
  status: { fontFamily: FONTS.medium, fontSize: 12.5, color: COLORS.muted },
  open: { fontFamily: FONTS.semibold, color: COLORS.okInk },
  star: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md, alignSelf: 'stretch', justifyContent: 'center' },
  starPressed: { opacity: 0.6 },
  details: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.lg, gap: SPACING.md },
  day: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  dayWeek: {
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm + 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  dayLabel: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body },
  dayHours: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  closed: { color: COLORS.muted },
  today: { fontFamily: FONTS.bold, color: COLORS.ink },
});
