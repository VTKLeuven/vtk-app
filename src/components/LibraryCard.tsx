import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { BookOpen, ChevronRight, ExternalLink } from 'lucide-react-native';
import { useCallback, useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppLibrary } from '../api/contract';
import { fetchLibraries } from '../api/endpoints';
import { useResource } from '../api/useResource';
import {
  currentLibraries,
  fillOf,
  KURT_URL,
  kurtLinkFor,
  libraryPhoto,
  libraryStatusLine,
  occupancyIsRecent,
  occupancyLine,
  useFavoriteLibrary,
  useFavoriteZone,
} from '../library';
import { syncLibraryReminders } from '../libraryReminders';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { CARD_SHADOW } from './HomeSection';
import { LinkCard, PHOTO_WIDTH } from './TaskCard';
import { t } from '../i18n';
import { todayKey } from '../monthGrid';
import { useKeepFresh } from '../useKeepFresh';
import { useMinuteTick } from '../useMinuteTick';

/** Zo vaak vraagt een open scherm de bezetting opnieuw. */
const RELOAD_MS = 5 * 60_000;

/**
 * De bibliotheken, één keer per scherm opgehaald. Home en het scherm
 * Bibliotheken delen dezelfde cache.
 *
 * Een bezetting van een uur geleden is erger dan geen: lukt de verversing niet
 * (`stale`), dan geeft dit `null` en tekent de kaart enkel de link naar KURT.
 * Bij terugkomen naar het scherm of de app wordt ze stil opnieuw gevraagd, en om de vijf
 * minuten zolang het scherm open staat.
 */
export function useLibraries() {
  const { locale } = useApp();
  const resource = useResource('bib', () => fetchLibraries(locale), locale);
  const { reload } = resource;
  useKeepFresh(reload);
  useFocusEffect(
    useCallback(() => {
      const timer = setInterval(() => void reload(), RELOAD_MS);
      return () => clearInterval(timer);
    }, [reload]),
  );
  // Telt mee met de klok: wat bij het tekenen nog recent was, is dat na een uur niet meer.
  useMinuteTick();
  // Uit de leescache kan het van gisteren zijn: dan geen bezetting, ook niet tot het antwoord er is.
  const today = todayKey();
  const { data, savedAt } = resource;
  const recent = occupancyIsRecent(savedAt);
  const libraries = useMemo(() => data && { ...data, libraries: currentLibraries(data.libraries, recent, today) }, [data, recent, today]);
  return { ...resource, data: libraries };
}

/**
 * De balk met hoe vol een bib zit. Navy zoals de balk op bib.kuleuven.be; boven
 * 90 procent in het rood, want dan vind je er waarschijnlijk geen plaats meer.
 */
export function OccupancyBar({ library }: { library: AppLibrary }) {
  const fill = fillOf(library);
  if (fill === null) return null;
  return (
    <View style={styles.barRow}>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${Math.max(fill * 100, 2)}%` },
            fill >= 0.9 && styles.fillFull,
          ]}
        />
      </View>
      <Text style={styles.barText}>
        {library.occupancy}/{library.capacity}
      </Text>
    </View>
  );
}

/**
 * De kaart onder "Voor jou" op Home: je favoriete bib, hoe vol ze nu zit, en
 * een tik opent ze in KURT. Eronder de weg naar alle bibs, waar je met een ster
 * een andere kiest.
 *
 * Zonder gegevens (de site antwoordt niet, of de verversing lukte niet) blijft
 * dit de kaart van vroeger: "Een bibplaats nodig?" naar KURT.
 */
export function LibraryCard() {
  const router = useTabRouter();
  const favorite = useFavoriteLibrary();
  // Tekent opnieuw bij een andere zaal, zodat de tik meteen daar opent.
  useFavoriteZone(favorite);
  const resource = useLibraries();
  const known = resource.data?.libraries.find((item) => item.id === favorite) ?? null;
  const library = resource.stale ? null : known;

  // Elke keer dat Home de bibs heeft, staan de bibmeldingen voor twee weken klaar.
  const libraries = resource.data?.libraries;
  useEffect(() => {
    if (libraries) void syncLibraryReminders(libraries);
  }, [libraries]);

  if (!library || library.unavailable) {
    return (
      <LinkCard
        title={t('Een bibplaats nodig?', 'Need a library seat?')}
        detail={t('Reserveer een plaats in een bib van KU Leuven via KURT.', 'Book a seat in a KU Leuven library via KURT.')}
        onPress={() => void WebBrowser.openBrowserAsync(known ? kurtLinkFor(known.id, known.kurtUrl) : KURT_URL)}
      />
    );
  }

  const status = libraryStatusLine(library);
  const photo = libraryPhoto(library);
  const seats = occupancyLine(library);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={[library.name, status, seats].filter(Boolean).join(', ')}
        accessibilityHint={t('Reserveer een plaats in KURT', 'Book a seat in KURT')}
        onPress={() => void WebBrowser.openBrowserAsync(kurtLinkFor(library.id, library.kurtUrl))}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        {/* De foto over de volle hoogte, zoals bij het broodje en 't Bakske; zonder
            foto (EBIB, een oudere server) het boek op hetzelfde vlak. */}
        {photo ? (
          <Image
            source={photo}
            style={styles.photo}
            contentFit="cover"
            transition={150}
            cachePolicy="disk"
            accessible={false}
          />
        ) : (
          <View style={[styles.photo, styles.noPhoto]}>
            <BookOpen color={COLORS.muted} size={26} />
          </View>
        )}
        <View style={styles.text}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={2}>
              {library.name}
            </Text>
            <ExternalLink color={COLORS.muted} size={16} style={styles.external} />
          </View>
          <Text style={[styles.detail, library.openNow && styles.open]} numberOfLines={1}>
            {status}
          </Text>
          <OccupancyBar library={library} />
          <Text style={styles.hint} numberOfLines={1}>
            {t('Reserveer een plaats in KURT', 'Book a seat in KURT')}
          </Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/bib')}
        style={({ pressed }) => [styles.footer, pressed && styles.pressed]}
      >
        <Text style={styles.footerText}>{t('Alle bibliotheken', 'All libraries')}</Text>
        <ChevronRight color={COLORS.muted} size={16} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, backgroundColor: COLORS.surface, overflow: 'hidden', ...CARD_SHADOW },
  main: { flexDirection: 'row', minHeight: 116 },
  pressed: { backgroundColor: COLORS.paper2 },
  photo: { width: PHOTO_WIDTH, backgroundColor: COLORS.paper2 },
  noPhoto: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 4, justifyContent: 'center', padding: SPACING.md, paddingLeft: SPACING.md + 2 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm },
  external: { marginTop: 2 },
  title: { flex: 1, fontFamily: FONTS.bold, fontSize: 16, lineHeight: 21, letterSpacing: -0.3, color: COLORS.ink },
  detail: { ...TYPE.small, color: COLORS.muted },
  open: { fontFamily: FONTS.semibold, color: COLORS.okInk },
  hint: { ...TYPE.small, color: COLORS.muted },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  track: { flex: 1, height: 10, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: RADIUS.pill, backgroundColor: COLORS.strong },
  fillFull: { backgroundColor: COLORS.dangerLine },
  barText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.body, fontVariant: ['tabular-nums'] },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  footerText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
});
