import { useState } from 'react';
import { RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { STUDY_BUILDINGS, STUDY_VISITORS_PER_DAY, type AppStudyCollection } from '../api/contract';
import { fetchStudyCollection } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { ACHIEVEMENT_TEXT, buildingFact, buildingName, landmarkLine, minutesOf } from '../blokken/buildings';
import { VISITORS } from '../blokken/visitors';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { YellowHead } from '../components/YellowHead';
import { VisitorImage } from '../components/studies/BlokBezoeker';
import { BuildingImage, LandmarkImage, ProgressBar, Segments } from '../components/studies/blokArt';
import { Card, ErrorState, Loading, SectionHeading, StaleNotice } from '../components/ui';
import { formatShortDate, formatSpan } from '../format';
import { LANG, t } from '../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';

type Tab = 'gebouwen' | 'figuren' | 'prestaties';

/**
 * De verzameling: elk gebouw dat er is, met een weetje bij wat je afwerkte, en je
 * prestaties. Wat je nog niet bouwde, staat er vaag bij zodat je ziet wat er komt.
 */
export default function VerzamelingScreen() {
  const [tab, setTab] = useState<Tab>('gebouwen');
  const resource = useResource('studeren-verzameling', fetchStudyCollection);
  const data = resource.data;

  return (
    <HeadScroll
      head={<YellowHead title={t('Verzameling', 'Collection')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />
      }
    >
      <Segments
        value={tab}
        options={[
          { value: 'gebouwen', label: t('Gebouwen', 'Buildings') },
          ...(data?.visitors ? [{ value: 'figuren' as const, label: t('Figuren', 'Characters') }] : []),
          { value: 'prestaties', label: t('Prestaties', 'Achievements') },
        ]}
        onChange={setTab}
      />
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      {!data ? (
        resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Verzameling ophalen', 'Loading collection')} />
        )
      ) : tab === 'gebouwen' ? (
        <Buildings data={data} />
      ) : tab === 'figuren' ? (
        <Characters data={data} />
      ) : (
        <Achievements data={data} />
      )}
    </HeadScroll>
  );
}

function Buildings({ data }: { data: AppStudyCollection }) {
  const { width } = useWindowDimensions();
  const image = Math.min(150, (width - SPACING.lg * 3) / 2 - SPACING.md * 2);
  const counts = new Map(data.buildings.map((entry) => [entry.key, entry]));
  const done = STUDY_BUILDINGS.filter((entry) => (counts.get(entry.key)?.count ?? 0) > 0).length;
  return (
    <>
      <Text style={styles.lead}>
        {t(`${done} van de ${STUDY_BUILDINGS.length} gebouwen`, `${done} of ${STUDY_BUILDINGS.length} buildings`)}
      </Text>
      {data.landmarks?.length ? (
        <>
          <SectionHeading>{t('Grote bouwwerken', 'Landmarks')}</SectionHeading>
          <View style={styles.grid}>
            {data.landmarks.map((landmark) => (
              <View key={landmark.key} style={styles.tile}>
                <View style={!landmark.completed && styles.missing}>
                  <LandmarkImage landmark={{ ...landmark, completed: true }} width={image} />
                </View>
                <Text style={styles.name}>{buildingName(landmark.key)}</Text>
                <Text style={styles.small}>{landmarkLine(landmark)}</Text>
                {landmark.completed ? <Text style={styles.fact}>{buildingFact(landmark.key)}</Text> : null}
              </View>
            ))}
          </View>
          <SectionHeading>{t('Gebouwen', 'Buildings')}</SectionHeading>
        </>
      ) : null}
      <View style={styles.grid}>
        {STUDY_BUILDINGS.map(({ key }) => {
          const count = counts.get(key)?.count ?? 0;
          return (
            <View key={key} style={styles.tile}>
              <View style={count === 0 && styles.missing}>
                <BuildingImage building={key} width={image} />
              </View>
              <Text style={styles.name}>{buildingName(key)}</Text>
              <Text style={styles.small}>
                {count === 0
                  ? t(`Nog niet, ${formatSpan(minutesOf(key) * 60)}`, `Not yet, ${formatSpan(minutesOf(key) * 60)}`)
                  : t(`${count} keer gebouwd`, `Built ${count} ${count === 1 ? 'time' : 'times'}`)}
              </Text>
              {count > 0 ? <Text style={styles.fact}>{buildingFact(key)}</Text> : null}
            </View>
          );
        })}
      </View>
    </>
  );
}

/** Wie je op je eiland aantikte. Van de rest zie je enkel de omtrek. */
function Characters({ data }: { data: AppStudyCollection }) {
  const known = (data.visitors ?? []).filter((visitor) => VISITORS[visitor.key]);
  const done = known.filter((visitor) => visitor.count > 0).length;
  return (
    <>
      <Text style={styles.lead}>{t(`${done} van de ${known.length} gevonden`, `${done} of ${known.length} found`)}</Text>
      <Text style={styles.small}>
        {t(
          `Elke dag lopen er ${STUDY_VISITORS_PER_DAY} over je eiland. Tik ze aan voor bakstenen.`,
          `Every day, ${STUDY_VISITORS_PER_DAY} of them walk around your island. Tap them for bricks.`,
        )}
      </Text>
      <View style={styles.grid}>
        {known.map(({ key, count }) => (
          <View key={key} style={styles.tile}>
            <VisitorImage visitor={key} size={84} hidden={count === 0} />
            <Text style={styles.name}>{count > 0 ? VISITORS[key].name : t('Nog niet gezien', 'Not seen yet')}</Text>
            {count > 0 ? (
              <>
                <Text style={styles.small}>{t(`${count} keer gevonden`, `Found ${count} ${count === 1 ? 'time' : 'times'}`)}</Text>
                <Text style={styles.fact}>{VISITORS[key].fact}</Text>
              </>
            ) : null}
          </View>
        ))}
      </View>
    </>
  );
}

function Achievements({ data }: { data: AppStudyCollection }) {
  const done = data.achievements.filter((entry) => entry.achievedAt).length;
  return (
    <>
      <Text style={styles.lead}>
        {t(`${done} van de ${data.achievements.length} gehaald`, `${done} of ${data.achievements.length} unlocked`)}
      </Text>
      {data.achievements.map((entry) => {
        const text = ACHIEVEMENT_TEXT[entry.key];
        // Een prestatie die deze app nog niet kent.
        if (!text) return null;
        const amount = (value: number) => (entry.key === 'week25' ? formatSpan(value) : String(value));
        return (
          <Card key={entry.key} style={styles.achievement}>
            <BuildingImage building={text.building} width={72} />
            <View style={styles.flex}>
              <Text style={styles.name}>{text.name}</Text>
              <Text style={styles.small}>
                {entry.achievedAt
                  ? t(`Gehaald op ${formatShortDate(entry.achievedAt, LANG, true)}`, `Unlocked on ${formatShortDate(entry.achievedAt, LANG, true)}`)
                  : text.hint}
              </Text>
              {entry.achievedAt ? null : (
                <>
                  <ProgressBar share={entry.progress / entry.target} />
                  <Text style={styles.small}>
                    {t(`${amount(entry.progress)} van ${amount(entry.target)}`, `${amount(entry.progress)} of ${amount(entry.target)}`)}
                  </Text>
                </>
              )}
            </View>
          </Card>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  lead: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.strong },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.lg },
  tile: {
    flexBasis: '42%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 3,
    padding: SPACING.md,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  missing: { opacity: 0.22 },
  name: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  small: { ...TYPE.small, color: COLORS.muted },
  fact: { ...TYPE.small, color: COLORS.body, textAlign: 'center', marginTop: 2 },
  achievement: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  flex: { flex: 1, gap: 4 },
});
