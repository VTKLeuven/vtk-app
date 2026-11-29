import * as WebBrowser from 'expo-web-browser';
import { ChevronDown, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBurgieclanEvaluations, AppBurgieclanEvaluationSection, AppLocale } from '../../api/contract';
import { formatShortDate } from '../../format';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Empty, LinkList } from '../ui';
import { t } from '../../i18n';

/** Zoveel opmerkingen per rubriek staan er meteen; de rest achter "Alle opmerkingen". */
const FIRST_COMMENTS = 3;

/**
 * De vakevaluatie van Burgieclan: per rubriek de sterren (de recente jaren en
 * alle jaren samen, zoals op de vakpagina daar) en de opmerkingen van studenten.
 * Elke rubriek is een cel die je eerst openklikt, zoals op Burgieclan.
 *
 * Een gemiddelde verschijnt pas boven het minimum aantal scores; Burgieclan
 * beslist dat en stuurt anders `null`. Dan staat er hoeveel scores er al zijn,
 * en geen getal dat op twee stemmen rust.
 *
 * Zelf een evaluatie geven of stemmen op een opmerking gebeurt op Burgieclan.
 *
 * Enkel de inhoud: het vakscherm (`vak/[id].tsx`) tekent de kop en de scroll, met
 * de documenten en de evaluaties als segment onder de titel.
 */
export function EvaluationsView({
  evaluations,
  url,
  locale,
}: {
  evaluations: AppBurgieclanEvaluations;
  url: string;
  locale: AppLocale;
}) {
  const sections = evaluations.sections.filter(
    (section) => section.comments.length > 0 || section.recent.count > 0 || section.allTime.count > 0,
  );
  const external = {
    label: t('Zelf een evaluatie geven', 'Give an evaluation yourself'),
    hint: 'burgieclan.vtk.be',
    external: true,
    onPress: () => void WebBrowser.openBrowserAsync(url),
  };

  if (sections.length === 0) {
    return (
      <Empty
        flush
        title={t('Nog geen evaluaties', 'No evaluations yet')}
        hint={t('Niemand evalueerde dit vak al. Jij kan de eerste zijn, op Burgieclan.', 'Nobody has evaluated this course yet. You can be the first, on Burgieclan.')}
        action={{ label: t('Evalueren op Burgieclan', 'Evaluate on Burgieclan'), onPress: external.onPress }}
      />
    );
  }

  const recentLabel =
    evaluations.recentYears.length > 0 ? evaluations.recentYears.join(', ') : t('De laatste jaren', 'Recent years');

  return (
    <View style={styles.list}>
      <View style={styles.sections}>
        {sections.map((section) => (
          <Section key={section.id} section={section} recentLabel={recentLabel} locale={locale} />
        ))}
      </View>
      <LinkList title={t('Op Burgieclan', 'On Burgieclan')} links={[external]} />
    </View>
  );
}

/**
 * Eén rubriek als cel die je openklikt, zoals op Burgieclan: dicht staan de naam,
 * de sterren van de recente jaren en hoeveel opmerkingen er zijn; open de uitleg,
 * de sterren van alle jaren en de opmerkingen.
 */
function Section({
  section,
  recentLabel,
  locale,
}: {
  section: AppBurgieclanEvaluationSection;
  recentLabel: string;
  locale: AppLocale;
}) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const comments = [...section.comments].sort((a, b) => b.score - a.score || b.createdAt.localeCompare(a.createdAt));
  const shown = all ? comments : comments.slice(0, FIRST_COMMENTS);
  const description = section.description ? plainText(section.description) : '';
  const summary = [
    section.rated && section.recent.average !== null
      ? t(`${section.recent.average.toFixed(1).replace('.', ',')} op 5`, `${section.recent.average.toFixed(1)} out of 5`)
      : null,
    comments.length > 0
      ? t(
          `${comments.length} ${comments.length === 1 ? 'opmerking' : 'opmerkingen'}`,
          `${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}`,
        )
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={[section.name, summary].filter(Boolean).join(', ')}
        onPress={() => setOpen((value) => !value)}
        style={({ pressed }) => [styles.head, pressed && styles.headPressed]}
      >
        <View style={styles.headText}>
          <Text style={styles.name}>{section.name}</Text>
          {summary ? <Text style={styles.summary}>{summary}</Text> : null}
        </View>
        {section.rated && section.recent.average !== null ? <MiniStars average={section.recent.average} /> : null}
        <ChevronDown size={20} color={COLORS.muted} style={open ? styles.chevronOpen : undefined} />
      </Pressable>

      {open ? (
        <View style={styles.body}>
          {description ? <Text style={styles.description}>{description}</Text> : null}

          {section.rated ? (
            <View style={styles.scores}>
              <Score label={recentLabel} value={section.recent} />
              <Score label={t('Alle jaren', 'All years')} value={section.allTime} />
              {section.lowLabel || section.highLabel ? (
                <Text style={styles.scale}>
                  1 = {section.lowLabel ?? t('laag', 'low')}, 5 = {section.highLabel ?? t('hoog', 'high')}
                </Text>
              ) : null}
            </View>
          ) : null}

          {shown.map((comment) => (
            <View key={comment.id} style={styles.comment}>
              <Text style={styles.commentText}>{plainText(comment.content)}</Text>
              <Text style={styles.meta}>
                {[comment.year ?? formatShortDate(comment.createdAt, locale, true), comment.author ?? t('Anoniem', 'Anonymous')]
                  .filter(Boolean)
                  .join(' · ')}
                {comment.score !== 0 ? ` · ${comment.score > 0 ? '+' : ''}${comment.score}` : ''}
              </Text>
            </View>
          ))}

          {comments.length > FIRST_COMMENTS ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: all }}
              onPress={() => setAll((value) => !value)}
              hitSlop={12}
              style={({ pressed }) => [styles.moreRow, pressed && styles.pressed]}
            >
              <Text style={styles.more}>{all ? t('Minder tonen', 'Show less') : t(`Alle ${comments.length} opmerkingen`, `All ${comments.length} comments`)}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Vijf kleine sterren in de kop van een dichte rubriek; navy, gevuld tot het gemiddelde. */
function MiniStars({ average }: { average: number }) {
  return (
    <View style={styles.miniStars} importantForAccessibility="no-hide-descendants">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={12}
          color={COLORS.strong}
          fill={average >= n - 0.25 ? COLORS.strong : 'transparent'}
        />
      ))}
    </View>
  );
}

/**
 * Burgieclan bewaart beschrijvingen en opmerkingen als HTML (`<div>`, `<br>`,
 * `&amp;`). Hier wordt dat gewone tekst: een blok of een regeleinde wordt een
 * nieuwe regel, de rest van de tags valt weg, en de gewone entiteiten worden weer
 * tekens.
 */
function plainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(div|p|li|h[1-6])>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
    .replace(/&amp;/gi, '&')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function Score({ label, value }: { label: string; value: { average: number | null; count: number } }) {
  const average = value.average;
  const spoken =
    average === null
      ? t(`${label}: nog te weinig scores`, `${label}: not enough scores yet`)
      : t(
          `${label}: ${average.toFixed(1).replace('.', ',')} op 5, ${value.count} scores`,
          `${label}: ${average.toFixed(1)} out of 5, ${value.count} scores`,
        );
  return (
    <View style={styles.score} accessible accessibilityLabel={spoken}>
      <Text style={styles.scoreLabel} numberOfLines={1}>
        {label}
      </Text>
      {average === null ? (
        <Text style={styles.summary}>
          {value.count === 0 ? t('Nog geen scores', 'No scores yet') : t(`Nog te weinig scores (${value.count})`, `Not enough scores yet (${value.count})`)}
        </Text>
      ) : (
        <View style={styles.stars}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star
              key={n}
              size={16}
              color={COLORS.strong}
              fill={average >= n - 0.25 ? COLORS.strong : 'transparent'}
            />
          ))}
          <Text style={styles.average}>{average.toFixed(1).replace('.', ',')}</Text>
          <Text style={styles.summary}>({value.count})</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.xl },
  sections: { gap: SPACING.md },
  card: { backgroundColor: COLORS.surface, borderRadius: RADIUS.cell, overflow: 'hidden' },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 60, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  headPressed: { backgroundColor: COLORS.wash },
  headText: { flex: 1, gap: 2 },
  name: { ...TYPE.headline, color: COLORS.ink },
  summary: { ...TYPE.subhead, color: COLORS.muted },
  miniStars: { flexDirection: 'row', gap: 1 },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  body: {
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line2,
  },
  description: { ...TYPE.subhead, color: COLORS.body },
  moreRow: { alignSelf: 'flex-start' },
  pressed: { opacity: 0.7 },
  meta: { ...TYPE.footnote, color: COLORS.muted },
  scores: { gap: SPACING.sm },
  score: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md },
  scoreLabel: { ...TYPE.subhead, color: COLORS.body, flexShrink: 1 },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  average: {
    ...TYPE.subhead,
    fontFamily: FONTS.semibold,
    color: COLORS.ink,
    marginLeft: SPACING.xs,
    fontVariant: ['tabular-nums'],
  },
  scale: { ...TYPE.footnote, color: COLORS.muted },

  comment: { gap: 4, paddingTop: SPACING.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line2 },
  commentText: { ...TYPE.bodyText, color: COLORS.ink },
  more: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.strong },
});
