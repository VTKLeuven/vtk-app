import { ChevronLeft, ChevronRight, Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { AppStudyCity, AppStudyCityPeriod, AppStudyOverview } from '../api/contract';
import { fetchStudyCity, fetchStudyOverview } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { buildingName, minutesOf } from '../blokken/buildings';
import { isNight } from '../blokken/daylight';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead, YellowHeadButton, YellowRoundButton } from '../components/YellowHead';
import { BuildingImage, Coins, Island, Segments } from '../components/studies/blokArt';
import { Card, CardList, ErrorState, Loading, SectionHeading, StaleNotice } from '../components/ui';
import { formatSpan } from '../format';
import { IS_EN, t } from '../i18n';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, HEAD, SPACING, TYPE } from '../theme/tokens';

/** Meer percelen worden te klein om nog iets te zien; dan staan de nieuwste er. */
const MAX_PLOTS = 120;
/** Zoveel vakken krijgen een eigen kleur en regel; de rest staat samen onder "Andere". */
const MAX_SUBJECTS = 5;

const PERIODS: { value: AppStudyCityPeriod; label: string }[] = [
  { value: 'dag', label: t('Dag', 'Day') },
  { value: 'week', label: t('Week', 'Week') },
  { value: 'maand', label: t('Maand', 'Month') },
  { value: 'jaar', label: t('Jaar', 'Year') },
];

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', ...options });
const LONG_DAY = formatter({ weekday: 'long', day: 'numeric', month: 'long' });
const SHORT_DAY = formatter({ day: 'numeric', month: 'short' });
const MONTH = formatter({ month: 'long', year: 'numeric' });
const WHEN = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', {
  timeZone: 'Europe/Brussels',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

function rangeText(city: AppStudyCity): string {
  const from = new Date(`${city.from}T12:00:00Z`);
  const to = new Date(`${city.to}T12:00:00Z`);
  if (city.period === 'dag') return LONG_DAY.format(from);
  if (city.period === 'week') return `${SHORT_DAY.format(from)} ${t('tot', 'to')} ${SHORT_DAY.format(to)}`;
  if (city.period === 'maand') return MONTH.format(from);
  return t(`Academiejaar ${city.from.slice(0, 4)}-${city.to.slice(2, 4)}`, `Academic year ${city.from.slice(0, 4)}-${city.to.slice(2, 4)}`);
}

/**
 * Mijn Leuven: alles wat je bouwde in een dag, week, maand of academiejaar, met de
 * tijd per vak. Na zonsondergang is het eiland donker.
 */
export default function LeuvenScreen() {
  const router = useTabRouter();
  const { width } = useWindowDimensions();
  const [period, setPeriod] = useState<AppStudyCityPeriod>('week');
  const [back, setBack] = useState(0);
  const resource = useResource('studeren-stad', () => fetchStudyCity(period, back), `${period}:${back}`);
  // Enkel voor het thema van je eiland; meestal staat het al in de cache van Blokken.
  const overview = useResource<AppStudyOverview>('studeren', fetchStudyOverview, 'detail');
  const night = isNight();
  const look = { theme: overview.data?.theme ?? 'gewoon', night };
  const city = resource.data;

  return (
    <HeadScroll
      head={
        <YellowHead
          title={t('Mijn Leuven', 'My Leuven')}
          back
          right={
            <YellowHeadButton label={t('Verzameling', 'Collection')} onPress={() => router.push('/verzameling')}>
              <Trophy color={HEAD.onButton} size={19} />
            </YellowHeadButton>
          }
        />
      }
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />
      }
    >
      <Segments
        value={period}
        options={PERIODS}
        onChange={(next) => {
          setPeriod(next);
          setBack(0);
        }}
      />

      {!city ? (
        resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Je eiland ophalen', 'Loading your island')} />
        )
      ) : (
        <>
          {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
          <View style={styles.when}>
            <YellowRoundButton label={t('Vroeger', 'Earlier')} disabled={!city.hasOlder} onPress={() => setBack(back + 1)}>
              <ChevronLeft color={COLORS.strong} size={18} />
            </YellowRoundButton>
            <View style={styles.whenText}>
              <Text style={styles.total}>{formatSpan(city.seconds)}</Text>
              <Text style={styles.range}>
                {rangeText(city)} &middot; {city.builds.length}{' '}
                {city.builds.length === 1 ? t('gebouw', 'building') : t('gebouwen', 'buildings')}
              </Text>
            </View>
            <YellowRoundButton label={t('Later', 'Later')} disabled={back === 0} onPress={() => setBack(back - 1)}>
              <ChevronRight color={COLORS.strong} size={18} />
            </YellowRoundButton>
          </View>

          <View style={[styles.island, night && styles.islandNight]}>
            <Island
              plots={city.builds.slice(-MAX_PLOTS).map((build) => ({
                key: build.id,
                building: build.building,
                progress: build.completed ? 1 : Math.min(0.99, build.seconds / (minutesOf(build.building) * 60)),
              }))}
              look={look}
              size={period === 'dag' ? 4 : 6}
              width={Math.min(width - SPACING.lg * 2 - SPACING.md * 2, 520)}
              label={t(`Je eiland met ${city.builds.length} gebouwen`, `Your island with ${city.builds.length} buildings`)}
            />
          </View>
          {city.builds.length === 0 ? (
            <Text style={styles.hint}>{t('Hier staat nog niets. Werk in Blokken een gebouw af.', 'Nothing here yet. Finish a building under Studying.')}</Text>
          ) : city.builds.length > MAX_PLOTS ? (
            <Text style={styles.hint}>{t(`Je laatste ${MAX_PLOTS} gebouwen staan erop.`, `Your last ${MAX_PLOTS} buildings are shown.`)}</Text>
          ) : null}

          <Subjects city={city} />

          {city.builds.length > 0 ? (
            <>
              <SectionHeading>{t('Wat je bouwde', 'What you built')}</SectionHeading>
              <CardList>
                {[...city.builds]
                  .reverse()
                  .slice(0, 20)
                  .map((build) => (
                    <View key={build.id} style={styles.build}>
                      <BuildingImage
                        building={build.building}
                        progress={build.completed ? 1 : Math.min(0.99, build.seconds / (minutesOf(build.building) * 60))}
                        look={{ theme: look.theme, night: false }}
                        width={56}
                      />
                      <View style={styles.flex}>
                        <Text style={styles.buildName} numberOfLines={1}>
                          {buildingName(build.building)}
                          {build.completed ? '' : t(', werf', ', site')}
                        </Text>
                        <Text style={styles.hint} numberOfLines={1}>
                          {WHEN.format(new Date(build.startedAt))}
                          {build.subject ? `, ${build.subject}` : ''}
                        </Text>
                      </View>
                      <View style={styles.right}>
                        <Text style={styles.buildTime}>{formatSpan(build.seconds)}</Text>
                        {build.coins > 0 ? <Coins amount={build.coins} prefix="+" color={COLORS.body} /> : null}
                      </View>
                    </View>
                  ))}
              </CardList>
            </>
          ) : null}
        </>
      )}
    </HeadScroll>
  );
}

/** Eén balk met de tijd per vak, en eronder wat elke kleur is. */
function Subjects({ city }: { city: AppStudyCity }) {
  if (city.seconds === 0 || city.subjects.length === 0) return null;
  const named = city.subjects.slice(0, MAX_SUBJECTS);
  const rest = city.subjects.slice(MAX_SUBJECTS).reduce((sum, item) => sum + item.seconds, 0);
  const rows = [
    ...named.map((item) => ({ label: item.name ?? t('Zonder vak', 'No course'), seconds: item.seconds })),
    ...(rest > 0 ? [{ label: t('Andere vakken', 'Other courses'), seconds: rest }] : []),
  ];
  return (
    <Card>
      <Text style={styles.cardTitle}>{t('Per vak', 'Per course')}</Text>
      <View style={styles.bar} accessible={false}>
        {rows.map((row, index) => (
          <View key={row.label} style={{ flex: row.seconds, backgroundColor: SUBJECT_COLORS[index], borderRadius: 4 }} />
        ))}
      </View>
      {rows.map((row, index) => (
        <View key={row.label} style={styles.subject}>
          <View style={[styles.dot, { backgroundColor: SUBJECT_COLORS[index] }]} />
          <Text style={styles.subjectName} numberOfLines={1}>
            {row.label}
          </Text>
          <Text style={styles.buildTime}>{formatSpan(row.seconds)}</Text>
        </View>
      ))}
    </Card>
  );
}

const SUBJECT_COLORS = [COLORS.strong, COLORS.yellowDeep, COLORS.okInk, COLORS.lowInk, COLORS.muted, COLORS.line2];

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  when: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  whenText: { flex: 1, alignItems: 'center' },
  total: { fontFamily: FONTS.bold, fontSize: 30, letterSpacing: -1, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  range: { ...TYPE.small, color: COLORS.body, textAlign: 'center' },
  island: { alignItems: 'center', padding: SPACING.md, borderRadius: 26, backgroundColor: COLORS.paper2 },
  islandNight: { backgroundColor: COLORS.band },
  hint: { ...TYPE.small, color: COLORS.muted },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink, marginBottom: SPACING.sm },
  bar: { flexDirection: 'row', gap: 3, height: 14, marginBottom: SPACING.sm },
  subject: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 30 },
  dot: { width: 12, height: 12, borderRadius: 3 },
  subjectName: { ...TYPE.body, flex: 1, color: COLORS.ink },
  build: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm },
  flex: { flex: 1 },
  buildName: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  right: { alignItems: 'flex-end', gap: 2 },
  buildTime: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body, fontVariant: ['tabular-nums'] },
});
