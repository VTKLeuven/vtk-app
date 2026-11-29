import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { BookOpen } from 'lucide-react-native';
import { useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import type { AppLocale, AppPublication } from '../api/contract';
import { mediaUrl } from '../api/client';
import { fetchMedia } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { PageHead } from '../components/PageHead';
import { PatternBand } from '../components/PatternBand';
import { MagazineReader } from '../components/MagazineReader';
import { Empty, ErrorState, Loading, StaleNotice } from '../components/ui';
import { formatDate } from '../format';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { HeadScroll } from '../components/HeadScroll';
import { t } from '../i18n';

const KIND_LABEL: Record<AppPublication['kind'], string> = {
  bakske: "'t Bakske",
  'ir-reeel': 'Ir.Reëel',
};

/** In deze volgorde op het scherm, zoals op /media. */
const KINDS: AppPublication['kind'][] = ['bakske', 'ir-reeel'];

/**
 * Media: de magazines. Sinds eind november 2026 staan de fotoalbums niet meer
 * hier maar op een eigen scherm (`albums.tsx`, "Foto's"), en kort daarna gingen
 * ook de aftermovies weg (op vraag): je komt hier om te lezen. De server stuurt
 * ze nog mee in `/media`; de app toont ze niet.
 *
 * Elk blad heeft zijn eigen plank, zodat je ziet welk nummer van welk blad is:
 * 't Bakske op papier, Ir.Reëel op de navy band met het patroon. Tot dan stonden
 * de twee laatste nummers naast elkaar en de oudere van beide door elkaar in één
 * rij, en was het verschil enkel een klein woord boven de kaft.
 */
export default function MediaScreen() {
  const { locale } = useApp();
  const resource = useResource('media', () => fetchMedia(locale), locale);
  const [reading, setReading] = useState<{ publication: AppPublication; page: number } | null>(null);

  if (resource.loading) return <Loading label={t('Media ophalen', 'Loading media')} />;
  if (!resource.data) {
    return (
      <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
    );
  }

  const { publications } = resource.data;
  const open = (item: AppPublication) => {
    if (item.pages?.length) setReading({ publication: item, page: 0 });
    else if (item.url) void WebBrowser.openBrowserAsync(item.url);
  };

  return (
    <>
      <HeadScroll head={<PageHead title="Media" subtitle={t("'t Bakske en Ir.Reëel", "'t Bakske and Ir.Reëel")} />}
        style={styles.root}
        refreshControl={
          <RefreshControl tintColor={COLORS.onHead}
            refreshing={resource.refreshing}
            onRefresh={() => void resource.refresh()}
          />
        }
      >
        {resource.stale ? (
          <View style={styles.stale}>
            <StaleNotice onRetry={() => void resource.refresh()} />
          </View>
        ) : null}

        {KINDS.map((kind) => {
          const issues = publications.filter((item) => item.kind === kind);
          return issues.length > 0 ? (
            <Shelf key={kind} kind={kind} issues={issues} locale={locale} onOpen={open} />
          ) : null;
        })}
        {publications.length === 0 ? (
          <Empty title={t('Nog niets', 'Nothing yet')} hint={t('Magazines verschijnen hier zodra ze online staan.', 'Magazines show up here as soon as they are online.')} />
        ) : null}
      </HeadScroll>

      <MagazineReader
        publication={reading?.publication ?? null}
        page={reading?.page ?? null}
        onPageChange={(page) => setReading((current) => (current ? { ...current, page } : current))}
        onClose={() => setReading(null)}
      />
    </>
  );
}

/** Valt er iets te openen: bladzijden voor de lezer, of anders de pdf. */
function canOpen(item: AppPublication): boolean {
  return Boolean(item.pages?.length || item.url);
}

/**
 * De plank van één blad: de naam groot, het nieuwste nummer met zijn kaft en
 * ernaast wat het is, en de oudere nummers als kleine kaften in een rij.
 * Ir.Reëel staat op de navy band (`dark`), 't Bakske op papier.
 *
 * Een nummer opent in de lezer, als de server zijn bladzijden al getekend heeft.
 * Daarvoor ging het naar de browser, en Chrome op Android toont een pdf niet maar
 * downloadt hem. Zonder bladzijden (net geüpload, of een oudere server) gaat het
 * nog altijd naar de browser.
 */
function Shelf({
  kind,
  issues,
  locale,
  onOpen,
}: {
  kind: AppPublication['kind'];
  issues: AppPublication[];
  locale: AppLocale;
  onOpen: (item: AppPublication) => void;
}) {
  const dark = kind === 'ir-reeel';
  // De server stuurt nieuwste eerst.
  const [latest, ...older] = issues;
  const name = KIND_LABEL[kind];

  return (
    <View style={[styles.shelf, dark ? styles.shelfDark : styles.shelfLight]}>
      {dark ? <PatternBand offset={[-180, -320]} /> : null}
      <View style={styles.shelfHead}>
        <View style={styles.rule}>
          <Text accessibilityRole="header" style={[styles.shelfTitle, dark && styles.onDark]}>
            {name}
          </Text>
        </View>
        <Text style={[styles.count, dark && styles.mutedOnDark]}>
          {t(`${issues.length} ${issues.length === 1 ? 'nummer' : 'nummers'}`, `${issues.length} ${issues.length === 1 ? 'issue' : 'issues'}`)}
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`${name}, nieuwste nummer: ${latest.issue ?? latest.title}. Lezen`, `${name}, latest issue: ${latest.issue ?? latest.title}. Read`)}
        disabled={!canOpen(latest)}
        onPress={() => onOpen(latest)}
        style={({ pressed }) => [styles.latest, pressed && styles.pressed]}
      >
        <MagazineCover publication={latest} style={styles.coverLarge} />
        <View style={styles.latestText}>
          <Text style={[styles.kicker, dark && styles.mutedOnDark]}>{t('NIEUWSTE NUMMER', 'LATEST ISSUE')}</Text>
          <Text style={[styles.issueTitle, dark && styles.onDark]} numberOfLines={3}>
            {latest.issue ?? latest.title}
          </Text>
          {latest.publishedAt ? (
            <Text style={[styles.date, dark && styles.mutedOnDark]}>{formatDate(latest.publishedAt, locale)}</Text>
          ) : null}
          {canOpen(latest) ? (
            <View style={[styles.read, dark && styles.readOnDark]}>
              <BookOpen color={dark ? COLORS.onYellow : COLORS.onSelectedAccent} size={16} />
              <Text style={[styles.readLabel, dark && styles.readLabelOnDark]}>{t('Lezen', 'Read')}</Text>
            </View>
          ) : null}
        </View>
      </Pressable>

      {older.length > 0 ? (
        <View style={styles.archive}>
          <Text style={[styles.kicker, styles.archiveKicker, dark && styles.mutedOnDark]}>
            {t('EERDERE NUMMERS', 'EARLIER ISSUES')}
          </Text>
          <FlatList
            data={older}
            keyExtractor={(item) => item.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.strip}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${item.issue ?? item.title}`}
                disabled={!canOpen(item)}
                onPress={() => onOpen(item)}
                style={({ pressed }) => [styles.small, pressed && styles.pressed]}
              >
                <MagazineCover publication={item} style={styles.coverSmall} compact />
                <Text style={[styles.smallLabel, dark && styles.mutedOnDark]} numberOfLines={2}>
                  {item.issue ?? item.title}
                </Text>
              </Pressable>
            )}
          />
        </View>
      ) : null}
    </View>
  );
}

/**
 * De kaft: bladzijde 1, waarvan we de bovenkant tonen, zoals de site in het
 * nieuws doet. Een nummer van voor de kaften krijgt een blanco blad met de naam,
 * zodat de plank geen gat heeft.
 */
function MagazineCover({
  publication,
  style,
  compact = false,
}: {
  publication: AppPublication;
  style: StyleProp<ViewStyle>;
  compact?: boolean;
}) {
  return (
    <View style={[styles.paper, style]}>
      {publication.coverUrl ? (
        <Image
          source={{ uri: mediaUrl(publication.coverUrl) as string }}
          style={styles.coverImage}
          contentFit="cover"
          contentPosition="top"
          transition={200}
          recyclingKey={publication.id}
          // Een kaft verandert nooit; eens binnen hoeft ze niet opnieuw.
          cachePolicy="memory-disk"
        />
      ) : (
        <View style={[styles.blank, compact && styles.blankCompact]}>
          <Text style={[styles.blankName, compact && styles.blankNameCompact]} numberOfLines={2}>
            {KIND_LABEL[publication.kind]}
          </Text>
          <View style={[styles.blankRule, compact && styles.blankRuleCompact]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  pressed: { opacity: 0.85 },
  stale: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.lg },

  shelf: { paddingTop: SPACING.xl + 4, paddingBottom: SPACING.xl + 4, gap: SPACING.lg, overflow: 'hidden' },
  shelfLight: { backgroundColor: COLORS.paper2 },
  shelfDark: { backgroundColor: COLORS.band },
  shelfHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  rule: { alignSelf: 'flex-start', paddingBottom: 6, borderBottomWidth: 3, borderBottomColor: COLORS.yellow },
  shelfTitle: { ...TYPE.heading, color: COLORS.strong },
  count: { ...TYPE.small, color: COLORS.muted, paddingBottom: 8 },
  onDark: { color: COLORS.onDark },
  mutedOnDark: { color: COLORS.onDarkMuted },

  latest: { flexDirection: 'row', gap: SPACING.lg, paddingHorizontal: SPACING.lg, alignItems: 'flex-end' },
  latestText: { flex: 1, gap: 6, paddingBottom: SPACING.xs },
  kicker: { ...TYPE.kicker, color: COLORS.muted },
  issueTitle: { ...TYPE.cardTitle, fontSize: 18, lineHeight: 23, color: COLORS.ink },
  date: { ...TYPE.small, color: COLORS.muted },
  read: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: SPACING.sm,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
  },
  readOnDark: { backgroundColor: COLORS.yellow },
  readLabel: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.onSelectedAccent },
  readLabelOnDark: { color: COLORS.onYellow },

  archive: { gap: SPACING.sm + 2, marginTop: SPACING.xs },
  archiveKicker: { paddingHorizontal: SPACING.lg },
  // Een rij loopt tot tegen de rand van het scherm, zodat de laatste tegel
  // zichtbaar doorloopt in plaats van afgesneden te lijken.
  strip: { gap: SPACING.md, paddingHorizontal: SPACING.lg },
  small: { width: 72, gap: 6 },
  smallLabel: { fontFamily: FONTS.regular, fontSize: 11, lineHeight: 14, color: COLORS.body },

  // Een blad papier: wit, nauwelijks afgerond, met een zachte schaduw. De
  // schaduw zit op deze buitenste view; de foto erin wordt afgerond, want een
  // view met `overflow: hidden` tekent op iOS geen schaduw.
  paper: {
    backgroundColor: COLORS.surface,
    borderRadius: 6,
    shadowColor: COLORS.navy,
    shadowOpacity: 0.16,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  coverLarge: { width: '44%', aspectRatio: 3 / 4 },
  coverSmall: { width: 72, aspectRatio: 3 / 4, borderRadius: 4 },
  coverImage: { width: '100%', height: '100%', borderRadius: 6 },
  blank: { flex: 1, padding: SPACING.md, gap: SPACING.sm },
  blankCompact: { padding: 6, gap: 4 },
  blankName: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 24, letterSpacing: -0.5, color: COLORS.ink },
  blankNameCompact: { fontSize: 9, lineHeight: 11, letterSpacing: 0 },
  blankRule: { width: 40, height: 3, backgroundColor: COLORS.yellow },
  blankRuleCompact: { width: 18, height: 2 },
});
