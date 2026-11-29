import * as WebBrowser from 'expo-web-browser';
import { useFocusEffect } from 'expo-router';
import { ChevronRight, Star } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBurgieclanCourse } from '../../api/contract';
import {
  fetchBurgieclanCourses,
  searchBurgieclanCourses,
  setBurgieclanFavorite,
} from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { useTabRouter } from '../../navigation';
import { useApp } from '../../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Columns } from '../Columns';
import { GlassScroll } from '../head';
import { SearchField } from '../SearchField';
import { Button, Card, CardList, Empty, ErrorState, LinkList, Loading, StaleNotice } from '../ui';
import { STUDIES_HEAD } from './tabs';
import { t } from '../../i18n';

/**
 * Burgieclan, het derde tabblad van Studies: de documenten van je vakken.
 *
 * In de vorm van de app en niet van Burgieclan: je vakken als gegroepeerde lijst,
 * een zoekveld onder de titel, en een vak als eigen scherm met zijn documenten
 * per soort. Het zijn dezelfde gegevens als op burgieclan.vtk.be: "Jouw vakken"
 * is daar "Mijn vakken", en een ster hier is er een daar.
 *
 * Wat hier niet kan, is opladen, stemmen en reageren. Dat zijn formulieren met
 * hun eigen moderatie, en die blijven op Burgieclan; elk vak heeft een link
 * ernaartoe. Op een tablet staat die link naast de lijst.
 */
export function BurgieclanView({ segments, linked }: { segments: React.ReactNode; linked: boolean }) {
  const router = useTabRouter();
  const { locale, viewer } = useApp();
  /** Onder de titel: het segment, en een regel over wat er in dit tabblad staat. */
  const head = (
    <>
      {segments}
      <Text style={styles.headLine}>{t('Samenvattingen, examens en notities per vak', 'Summaries, exams and notes per course')}</Text>
    </>
  );

  const resource = useResource(
    'burgieclan-vakken',
    () => fetchBurgieclanCourses(locale),
    `${locale}:${viewer?.id ?? 'anon'}`,
    Boolean(viewer) && linked,
  );

  const [query, setQuery] = useState('');
  const search = useCourseSearch(query);
  const [pending, setPending] = useState<number | null>(null);
  // Een ster die net gezet werd, staat meteen goed; de lijst haalt daarna stil op.
  const [overrides, setOverrides] = useState<Record<number, boolean>>({});

  useFocusEffect(
    useCallback(() => {
      if (viewer && linked) void resource.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewer?.id, linked]),
  );

  if (!viewer) {
    return (
      <GlassScroll {...STUDIES_HEAD} headChildren={head} contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
          <Text style={styles.body}>
            {t('Burgieclan gebruikt hetzelfde VTK-account. Eens ingelogd zie je hier je vakken en hun documenten, zonder tweede aanmelding.', 'Burgieclan uses the same VTK account. Once logged in you see your courses and their documents here, without a second login.')}
          </Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      </GlassScroll>
    );
  }

  if (!linked || resource.data?.available === false) {
    return (
      <GlassScroll {...STUDIES_HEAD} headChildren={head} contentContainerStyle={styles.content}>
        <Empty
          flush
          title={t('Burgieclan staat hier nog niet', 'Burgieclan is not available here yet')}
          hint={t('Op burgieclan.vtk.be wel, met hetzelfde VTK-account.', 'It is on burgieclan.vtk.be, with the same VTK account.')}
          action={{ label: t('Naar burgieclan.vtk.be', 'To burgieclan.vtk.be'), onPress: () => void WebBrowser.openBrowserAsync('https://burgieclan.vtk.be') }}
        />
      </GlassScroll>
    );
  }

  const toggle = async (course: AppBurgieclanCourse) => {
    const next = !(overrides[course.id] ?? course.favorite);
    setPending(course.id);
    setOverrides((current) => ({ ...current, [course.id]: next }));
    try {
      await setBurgieclanFavorite(locale, course.id, next);
      void resource.reload();
    } catch (error) {
      setOverrides((current) => ({ ...current, [course.id]: !next }));
      Alert.alert(
        next ? t('Niet bij je vakken gezet', 'Not added to your courses') : t('Niet uit je vakken gehaald', 'Not removed from your courses'),
        messageFor(error instanceof Error ? error : null),
      );
    } finally {
      setPending(null);
    }
  };

  const searching = query.trim().length >= 2;
  const favourites = (resource.data?.courses ?? []).filter((course) => overrides[course.id] ?? true);

  return (
    <GlassScroll
      {...STUDIES_HEAD}
      keyboardShouldPersistTaps="handled"
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      // Het zoekveld staat onder het segment, in de kop: zoeken is wat je hier het eerst doet.
      headChildren={
        <>
          {segments}
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={t('Zoek een vak op naam of code', 'Search a course by name or code')}
            label={t('Vakken zoeken', 'Search courses')}
            style={styles.headSearch}
          />
        </>
      }
      contentContainerStyle={styles.content}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      <Columns max={2}>
        {searching ? (
          <View style={styles.block}>
            <Text accessibilityRole="header" style={styles.heading}>{t('Gevonden', 'Found')}</Text>
            {search.loading && search.courses.length === 0 ? (
              <ActivityIndicator color={COLORS.strong} style={styles.spinner} />
            ) : search.error ? (
              <Text style={styles.note}>{search.error}</Text>
            ) : search.courses.length === 0 ? (
              <Text style={styles.note}>{t(`Geen vak gevonden voor “${query.trim()}”.`, `No course found for “${query.trim()}”.`)}</Text>
            ) : (
              <CourseList
                courses={search.courses}
                favorite={(course) => overrides[course.id] ?? course.favorite}
                pending={pending}
                onOpen={(course) => router.push({ pathname: `/vak/${course.id}`, params: { naam: course.name } })}
                onToggle={(course) => void toggle(course)}
              />
            )}
          </View>
        ) : resource.loading && !resource.data ? (
          <Loading label={t('Je vakken ophalen', 'Loading your courses')} />
        ) : !resource.data ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <View style={styles.block}>
            <Text accessibilityRole="header" style={styles.heading}>{t('Jouw vakken', 'Your courses')}</Text>
            {favourites.length === 0 ? (
              <Text style={styles.note}>
                {t('Zoek je vakken hierboven en tik op de ster. Ze staan dan hier, en op Burgieclan bij Mijn vakken.', 'Search your courses above and tap the star. They then show up here, and on Burgieclan under My courses.')}
              </Text>
            ) : (
              <CourseList
                courses={favourites}
                favorite={(course) => overrides[course.id] ?? course.favorite}
                pending={pending}
                onOpen={(course) => router.push({ pathname: `/vak/${course.id}`, params: { naam: course.name } })}
                onToggle={(course) => void toggle(course)}
              />
            )}
          </View>
        )}

        <LinkList
          title={t('Op Burgieclan', 'On Burgieclan')}
          links={[
            {
              label: t('Een document opladen', 'Upload a document'),
              hint: 'burgieclan.vtk.be',
              external: true,
              onPress: () => void WebBrowser.openBrowserAsync(resource.data?.burgieclanUrl ?? 'https://burgieclan.vtk.be'),
            },
          ]}
        />
      </Columns>
    </GlassScroll>
  );
}

/**
 * Zoeken terwijl je tikt, met een kleine pauze en zonder dat een traag antwoord
 * een sneller overschrijft.
 */
function useCourseSearch(query: string) {
  const { locale } = useApp();
  const [state, setState] = useState<{ courses: AppBurgieclanCourse[]; loading: boolean; error: string | null }>({
    courses: [],
    loading: false,
    error: null,
  });
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const id = ++latest.current;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setState((current) => ({ ...current, loading: true, error: null }));
      searchBurgieclanCourses(locale, q, controller.signal)
        .then((result) => {
          if (latest.current === id) setState({ courses: result.courses, loading: false, error: null });
        })
        .catch((error: Error) => {
          if (latest.current === id && error.name !== 'AbortError') {
            setState({ courses: [], loading: false, error: messageFor(error) });
          }
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, locale]);

  // Onder twee tekens wordt er niet gezocht; wat er van een vorige zoekopdracht bleef, telt niet.
  return query.trim().length < 2 ? NO_RESULTS : state;
}

const NO_RESULTS = { courses: [] as AppBurgieclanCourse[], loading: false, error: null };

/**
 * Je vakken als gegroepeerde lijst: een tik op het vak opent het, de ster rechts
 * zet het bij je vakken of haalt het eruit. De ster is navy, gevuld wanneer het
 * vak bij de jouwe staat; tot Glas was ze geel.
 */
export function CourseList({
  courses,
  favorite,
  pending,
  onOpen,
  onToggle,
}: {
  courses: AppBurgieclanCourse[];
  favorite: (course: AppBurgieclanCourse) => boolean;
  pending: number | null;
  onOpen: (course: AppBurgieclanCourse) => void;
  onToggle: (course: AppBurgieclanCourse) => void;
}) {
  return (
    <CardList inset={0}>
      {courses.map((course) => {
        const starred = favorite(course);
        return (
          <View key={course.id} style={styles.row}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(`${course.name}, ${course.documentCount} documenten`, `${course.name}, ${course.documentCount} documents`)}
              onPress={() => onOpen(course)}
              style={({ pressed }) => [styles.rowMain, pressed && styles.rowPressed]}
            >
              <View style={styles.flex}>
                <Text style={styles.code}>{course.code}</Text>
                <Text style={styles.name} numberOfLines={2}>
                  {course.name}
                </Text>
                <Text style={styles.meta}>{courseMeta(course)}</Text>
              </View>
              <ChevronRight color={COLORS.muted} size={18} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={starred ? t(`${course.name} uit je vakken halen`, `Remove ${course.name} from your courses`) : t(`${course.name} bij je vakken zetten`, `Add ${course.name} to your courses`)}
              accessibilityState={{ selected: starred, busy: pending === course.id }}
              disabled={pending === course.id}
              onPress={() => onToggle(course)}
              hitSlop={8}
              style={({ pressed }) => [styles.star, pressed && styles.pressed]}
            >
              <Star size={20} color={COLORS.strong} fill={starred ? COLORS.strong : 'transparent'} />
            </Pressable>
          </View>
        );
      })}
    </CardList>
  );
}

export function courseMeta(course: AppBurgieclanCourse): string {
  const parts = [
    course.documentCount === 1 ? '1 document' : t(`${course.documentCount} documenten`, `${course.documentCount} documents`),
    course.credits ? t(`${course.credits} sp`, `${course.credits} ECTS`) : null,
    course.semesters.length > 0 ? course.semesters.join(', ') : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

const styles = StyleSheet.create({
  headSearch: { margin: 0 },
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  headLine: { ...TYPE.subhead, color: COLORS.muted },
  // Op de lijn van de grote titel, zoals een kop op Home.
  heading: { ...TYPE.title2, color: COLORS.ink, paddingHorizontal: SPACING.xs },
  flex: { flex: 1 },
  block: { gap: SPACING.md },
  pressed: { opacity: 0.7 },
  rowPressed: { backgroundColor: COLORS.wash },
  spinner: { alignSelf: 'flex-start', marginVertical: SPACING.md },
  title: { ...TYPE.headline, color: COLORS.ink },
  body: { ...TYPE.bodyText, color: COLORS.body },
  // Een losse regel onder de kop, op de lijn van de tekst in de cel eronder.
  note: { ...TYPE.footnote, color: COLORS.muted, paddingHorizontal: SPACING.lg },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: 11,
    paddingLeft: SPACING.lg,
    paddingRight: SPACING.xs,
  },
  code: {
    ...TYPE.caption,
    fontFamily: FONTS.semibold,
    letterSpacing: 0.6,
    color: COLORS.muted,
    fontVariant: ['tabular-nums'],
  },
  name: { ...TYPE.headline, color: COLORS.ink, marginTop: 1 },
  meta: { ...TYPE.subhead, color: COLORS.muted, marginTop: 1 },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: SPACING.sm },
});
