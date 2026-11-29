import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronRight, FileText, Star } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBurgieclanCourse, AppBurgieclanDocument } from '../../api/contract';
import { fetchBurgieclanCourse, fetchBurgieclanFile, setBurgieclanFavorite } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { GlassButton } from '../../components/glass/GlassButton';
import { GlassScroll } from '../../components/head';
import { SegmentedControl } from '../../components/SegmentedControl';
import { EvaluationsView } from '../../components/studies/BurgieclanEvaluations';
import { CardList, Empty, ErrorState, LinkList, Loading, ROW_ICON_INSET, RowIcon, StaleNotice } from '../../components/ui';
import { formatShortDate } from '../../format';
import { useApp } from '../../state/app';
import { useTabRouter } from '../../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { t } from '../../i18n';

type View_ = 'documenten' | 'evaluaties';

/**
 * Eén vak van Burgieclan, zoals de vakpagina daar: de documenten per soort, en
 * de vakevaluatie (sterren per rubriek en de opmerkingen van studenten). Die
 * twee staan als segment onder de titel. Binnen een soort staat het nieuwste
 * academiejaar bovenaan; dat is wat je meestal zoekt.
 *
 * De ster in de balk zet het vak bij je vakken (navy, gevuld wanneer het er
 * staat); op Burgieclan is dat Mijn vakken.
 *
 * Een document openen haalt een link op die tien minuten geldig is en toont de pdf
 * in de app zelf (`pdf.tsx`), met een knop om hem te delen of te bewaren.
 */
export default function VakScreen() {
  const { id, naam } = useLocalSearchParams<{ id: string; naam?: string }>();
  const { locale } = useApp();
  const router = useTabRouter();
  const resource = useResource(`burgieclan-vak-${id}`, () => fetchBurgieclanCourse(locale, id), `${locale}:${id}`);
  const [view, setView] = useState<View_>('documenten');
  const [favorite, setFavorite] = useState<boolean | null>(null);
  const [starBusy, setStarBusy] = useState(false);
  const [opening, setOpening] = useState<number | null>(null);
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());

  const detail = resource.data;

  // De naam komt mee van de lijst, zodat de titel niet van "Vak" naar de echte naam springt.
  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (!detail) {
    return (
      <GlassScroll title={naam ?? t('Vak', 'Course')}>
        {resource.loading ? (
          <Loading />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const { course, documents } = detail;
  const starred = favorite ?? course.favorite;
  const grouped = groupByCategory(documents);
  const evaluations = detail.evaluations ?? null;
  const commentCount = evaluations?.sections.reduce((sum, section) => sum + section.comments.length, 0) ?? 0;

  const toggleStar = async () => {
    setStarBusy(true);
    const next = !starred;
    setFavorite(next);
    try {
      await setBurgieclanFavorite(locale, course.id, next);
    } catch (error) {
      setFavorite(!next);
      Alert.alert(
        next ? t('Niet bij je vakken gezet', 'Not added to your courses') : t('Niet uit je vakken gehaald', 'Not removed from your courses'),
        messageFor(error instanceof Error ? error : null),
      );
    } finally {
      setStarBusy(false);
    }
  };

  const open = async (document: AppBurgieclanDocument) => {
    setOpening(document.id);
    try {
      const file = await fetchBurgieclanFile(document.id);
      // In de app zelf (`pdf.tsx`), niet meer in het browservenster van het systeem.
      router.push({ pathname: '/pdf', params: { url: file.url, title: document.name } });
    } catch (error) {
      Alert.alert(t('Document niet geopend', 'Document not opened'), messageFor(error instanceof Error ? error : null));
    } finally {
      setOpening(null);
    }
  };

  const countLabel = (count: number) =>
    t(`${count} ${count === 1 ? 'document' : 'documenten'}`, `${count} ${count === 1 ? 'document' : 'documents'}`);

  return (
    <GlassScroll
      title={course.name}
      subtitle={[course.code, subtitleFor(course)].filter(Boolean).join(' · ')}
      right={
        <GlassButton
          icon={Star}
          selected={starred}
          accessibilityLabel={starred ? t('Uit je vakken halen', 'Remove from your courses') : t('Bij je vakken zetten', 'Add to your courses')}
          onPress={() => {
            if (!starBusy) void toggleStar();
          }}
        />
      }
      // Enkel een segment als er evaluaties zijn; anders is er niets om tussen te kiezen.
      headChildren={
        evaluations ? (
          <SegmentedControl<View_>
            accessibilityLabel={t('Documenten of evaluaties', 'Documents or evaluations')}
            value={view}
            onChange={setView}
            segments={[
              { value: 'documenten', label: t('Documenten', 'Documents'), count: documents.length },
              { value: 'evaluaties', label: t('Evaluaties', 'Evaluations'), count: commentCount },
            ]}
          />
        ) : undefined
      }
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      contentContainerStyle={styles.content}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      {view === 'evaluaties' && evaluations ? (
        <EvaluationsView evaluations={evaluations} url={course.url} locale={locale} />
      ) : null}

      {view === 'documenten' ? (
        <>
          {documents.length === 0 ? (
            <Empty
              flush
              title={t('Nog geen documenten', 'No documents yet')}
              hint={t('Niemand deelde voor dit vak al iets. Heb jij een samenvatting of een oud examen?', 'Nobody has shared anything for this course yet. Do you have a summary or an old exam?')}
              action={{ label: t('Opladen op Burgieclan', 'Upload on Burgieclan'), onPress: () => void WebBrowser.openBrowserAsync(course.url) }}
            />
          ) : null}

          {/* Per soort (examens, oefenzittingen, samenvattingen) een gegroepeerde
              lijst die je openklapt, standaard dicht zoals de rubrieken van de
              evaluaties. Met maar één soort staat die meteen open. */}
          {grouped.length > 0 ? (
            <View style={styles.groups}>
              {grouped.map(({ name, items }) => {
                const expanded = grouped.length === 1 || openGroups.has(name);
                return (
                  <CardList key={name} inset={0} separatorInset={ROW_ICON_INSET}>
                    {grouped.length > 1 ? (
                      <Pressable
                        key="soort"
                        accessibilityRole="button"
                        accessibilityState={{ expanded }}
                        accessibilityLabel={`${name}, ${countLabel(items.length)}`}
                        onPress={() =>
                          setOpenGroups((current) => {
                            const next = new Set(current);
                            if (next.has(name)) next.delete(name);
                            else next.add(name);
                            return next;
                          })
                        }
                        style={({ pressed }) => [styles.groupHead, pressed && styles.rowPressed]}
                      >
                        <View style={styles.flex}>
                          <Text style={styles.groupName}>{name}</Text>
                          <Text style={styles.meta}>{countLabel(items.length)}</Text>
                        </View>
                        <ChevronDown size={20} color={COLORS.muted} style={expanded ? styles.chevronOpen : undefined} />
                      </Pressable>
                    ) : null}
                    {expanded
                      ? items.map((document) => (
                          <Pressable
                            key={document.id}
                            accessibilityRole="button"
                            accessibilityLabel={document.hasFile ? t(`${document.name} openen`, `Open ${document.name}`) : t(`${document.name}, geen bestand`, `${document.name}, no file`)}
                            disabled={!document.hasFile || opening !== null}
                            onPress={() => void open(document)}
                            style={({ pressed }) => [styles.row, pressed && styles.rowPressed, !document.hasFile && styles.dim]}
                          >
                            <RowIcon icon={FileText} />
                            <View style={styles.flex}>
                              <Text style={styles.name} numberOfLines={2}>
                                {document.name}
                              </Text>
                              <Text style={styles.meta} numberOfLines={1}>
                                {documentMeta(document, locale)}
                              </Text>
                              {document.underReview || !document.hasFile ? (
                                <View style={styles.flags}>
                                  {document.underReview ? <Text style={styles.flag}>{t('Wacht op goedkeuring', 'Awaiting approval')}</Text> : null}
                                  {!document.hasFile ? <Text style={styles.flag}>{t('Geen bestand', 'No file')}</Text> : null}
                                </View>
                              ) : null}
                            </View>
                            {opening === document.id ? (
                              <ActivityIndicator color={COLORS.strong} />
                            ) : (
                              <ChevronRight color={COLORS.muted} size={18} />
                            )}
                          </Pressable>
                        ))
                      : null}
                  </CardList>
                );
              })}
            </View>
          ) : null}

          {documents.length > 0 ? (
            <LinkList
              title={t('Op Burgieclan', 'On Burgieclan')}
              links={[
                {
                  label: t('Iets opladen of bespreken', 'Upload or discuss something'),
                  hint: 'burgieclan.vtk.be',
                  external: true,
                  onPress: () => void WebBrowser.openBrowserAsync(course.url),
                },
              ]}
            />
          ) : null}
        </>
      ) : null}
    </GlassScroll>
  );
}

function subtitleFor(course: AppBurgieclanCourse): string | null {
  const parts = [
    course.credits ? t(`${course.credits} studiepunten`, `${course.credits} credits`) : null,
    course.semesters.length > 0 ? course.semesters.join(', ') : null,
    // Geen docenten meer (eind november 2026): Burgieclan geeft er hun u-nummer
    // van, en "u0012345" zegt niemand iets. Een echte naam mag blijven.
    ...course.professors.filter((professor) => !/^[ur]\d{5,}$/i.test(professor.trim())).slice(0, 2),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : null;
}

function groupByCategory(documents: AppBurgieclanDocument[]) {
  const groups = new Map<string, AppBurgieclanDocument[]>();
  for (const document of documents) {
    const list = groups.get(document.category) ?? [];
    list.push(document);
    groups.set(document.category, list);
  }
  return [...groups.entries()].map(([name, items]) => ({ name, items }));
}

function documentMeta(document: AppBurgieclanDocument, locale: 'nl' | 'en'): string {
  return [
    document.year ?? formatShortDate(document.createdAt, locale, true),
    document.fileSize ? formatSize(document.fileSize) : null,
    document.author,
  ]
    .filter(Boolean)
    .join(' · ');
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} kB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  groups: { gap: SPACING.md },
  flex: { flex: 1 },
  rowPressed: { backgroundColor: COLORS.wash },
  dim: { opacity: 0.5 },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 60,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 11,
  },
  groupName: { ...TYPE.headline, color: COLORS.ink },
  chevronOpen: { transform: [{ rotate: '180deg' }] },

  // Een document als rij van een gegroepeerde lijst, zoals `ListRow` met een `RowIcon`.
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 48,
    paddingVertical: 11,
    paddingHorizontal: SPACING.lg,
  },
  name: { ...TYPE.bodyText, color: COLORS.ink },
  meta: { ...TYPE.subhead, color: COLORS.muted },
  flags: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs, marginTop: 4 },
  flag: {
    ...TYPE.caption,
    fontFamily: FONTS.medium,
    color: COLORS.muted,
    backgroundColor: COLORS.wash,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
  },
});
