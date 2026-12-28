import { useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';

import { STUDY_BUILDINGS, STUDY_VISITORS_PER_DAY, studyBuildingsFor, type AppStudyCollection, type AppStudyTier } from '../api/contract';
import { fetchStudyCollection } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { AVATARS, EARNED_HOW } from '../blokken/avatars';
import { ACHIEVEMENT_IN_TIME, ACHIEVEMENT_TEXT, TIER_NAMES, buildingFact, buildingName, buildingSpan, landmarkLine } from '../blokken/buildings';
import { VISITORS } from '../blokken/visitors';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { YellowHead } from '../components/YellowHead';
import { VisitorImage } from '../components/studies/BlokBezoeker';
import { AvatarImage, BuildingImage, LandmarkImage, ProgressBar, Segments } from '../components/studies/blokArt';
import { Card, ErrorState, Loading, SectionHeading, StaleNotice } from '../components/ui';
import { formatShortDate, formatSpan } from '../format';
import { LANG, t } from '../i18n';
import { COLORS, FONTS, PIXEL, SPACING, TYPE } from '../theme/tokens';
import { useTileGrid } from '../layout';

/** Zo breed is een tegel ongeveer; hoeveel er naast elkaar staan, volgt uit het scherm. */
const TILE = 200;
const GRID = { gap: SPACING.lg, side: SPACING.lg };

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
  const { tile, tileStyle } = useTileGrid(TILE, GRID);
  const image = Math.min(150, tile - SPACING.md * 2);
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
              <View key={landmark.key} style={[styles.tile, tileStyle]}>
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
        {/* Een verborgen gebouw staat enkel in het antwoord voor wie het mag zien, en telt hierboven niet mee. */}
        {studyBuildingsFor([...counts.keys()]).map(({ key }) => {
          const count = counts.get(key)?.count ?? 0;
          return (
            <View key={key} style={[styles.tile, tileStyle]}>
              <View style={count === 0 && styles.missing}>
                <BuildingImage building={key} width={image} />
              </View>
              <Text style={styles.name}>{buildingName(key)}</Text>
              <Text style={styles.small}>
                {count === 0
                  ? t(`Nog niet, ${buildingSpan(key)}`, `Not yet, ${buildingSpan(key)}`)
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
  const { tileStyle } = useTileGrid(TILE, GRID);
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
          <View key={key} style={[styles.tile, tileStyle]}>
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
      <Earned data={data} />
    </>
  );
}

const MEDAL: Record<AppStudyTier, string> = { brons: PIXEL.copper, zilver: PIXEL.steel, goud: PIXEL.gold };

/**
 * Je prestaties, elk in drie niveaus (december 2026): brons, zilver en goud. De kaart toont
 * het volgende niveau dat je nog niet haalde, of goud als alles binnen is.
 */
function Achievements({ data }: { data: AppStudyCollection }) {
  const known = data.achievements.filter((entry) => ACHIEVEMENT_TEXT[entry.key]);
  const tiersOf = (entry: AppStudyCollection['achievements'][number]) =>
    entry.tiers ?? [{ tier: 'brons' as const, progress: entry.progress, target: entry.target, achievedAt: entry.achievedAt }];
  const total = known.reduce((sum, entry) => sum + tiersOf(entry).length, 0);
  const done = known.reduce((sum, entry) => sum + tiersOf(entry).filter((tier) => tier.achievedAt).length, 0);
  return (
    <>
      <Text style={styles.lead}>{t(`${done} van de ${total} gehaald`, `${done} of ${total} unlocked`)}</Text>
      {known.map((entry) => {
        const text = ACHIEVEMENT_TEXT[entry.key];
        const tiers = tiersOf(entry);
        const next = tiers.find((tier) => !tier.achievedAt) ?? null;
        const last = [...tiers].reverse().find((tier) => tier.achievedAt) ?? null;
        const shown = next ?? tiers[tiers.length - 1];
        const time = ACHIEVEMENT_IN_TIME.has(entry.key);
        const amount = (value: number) => (time ? formatSpan(value) : String(value));
        return (
          <Card key={entry.key} style={styles.achievement}>
            <BuildingImage building={text.building} width={72} />
            <View style={styles.flex}>
              <Text style={styles.name}>{text.named(time ? Math.round(shown.target / 3600) : shown.target, shown.tier)}</Text>
              <View style={styles.medals} accessible accessibilityLabel={tiers.map((tier) => `${TIER_NAMES[tier.tier]}${tier.achievedAt ? t(', gehaald', ', unlocked') : ''}`).join('. ')}>
                {tiers.map((tier) => (
                  <View key={tier.tier} style={[styles.medal, tier.achievedAt ? { backgroundColor: MEDAL[tier.tier] } : styles.medalOpen]}>
                    <Text style={[styles.medalText, !tier.achievedAt && styles.medalTextOpen]}>{TIER_NAMES[tier.tier]}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.small}>
                {last
                  ? t(
                      `${TIER_NAMES[last.tier]} op ${formatShortDate(last.achievedAt as string, LANG, true)}`,
                      `${TIER_NAMES[last.tier]} on ${formatShortDate(last.achievedAt as string, LANG, true)}`,
                    )
                  : text.hint}
              </Text>
              {next ? (
                <>
                  <ProgressBar share={Math.min(1, next.progress / next.target)} />
                  <Text style={styles.small}>
                    {t(
                      `${amount(Math.min(next.progress, next.target))} van ${amount(next.target)} voor ${TIER_NAMES[next.tier].toLowerCase()}`,
                      `${amount(Math.min(next.progress, next.target))} of ${amount(next.target)} for ${TIER_NAMES[next.tier].toLowerCase()}`,
                    )}
                  </Text>
                </>
              ) : null}
            </View>
          </Card>
        );
      })}
    </>
  );
}

/** De avatars die je niet koopt maar verdient. Een verborgen staat er pas als je hem hebt. */
function Earned({ data }: { data: AppStudyCollection }) {
  const { tileStyle } = useTileGrid(TILE, GRID);
  const earned = (data.earned ?? []).filter((entry) => AVATARS[entry.key]);
  if (earned.length === 0) return null;
  return (
    <>
      <SectionHeading>{t('Verdiende avatars', 'Earned avatars')}</SectionHeading>
      <Text style={styles.small}>
        {t(
          'Die koop je niet: je krijgt ze voor een groot bouwwerk, en een paar voor hoe je studeert. Je draagt ze via de winkel.',
          'You can not buy these: you get them for a landmark, and a few for how you study. Wear them from the shop.',
        )}
      </Text>
      <View style={styles.grid}>
        {earned.map((entry) => (
          <View key={entry.key} style={[styles.tile, tileStyle]}>
            <View style={!entry.achievedAt && styles.missing}>
              <AvatarImage avatar={entry.key} size={84} />
            </View>
            <Text style={styles.name}>{AVATARS[entry.key].name}</Text>
            <Text style={styles.small}>
              {entry.achievedAt
                ? t(`Verdiend op ${formatShortDate(entry.achievedAt, LANG, true)}`, `Earned on ${formatShortDate(entry.achievedAt, LANG, true)}`)
                : (EARNED_HOW[entry.key] ?? '')}
            </Text>
          </View>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  lead: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.strong },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.lg },
  tile: {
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
  medals: { flexDirection: 'row', gap: 6 },
  medal: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  medalOpen: { borderWidth: 1, borderColor: COLORS.controlBorder },
  // Op de kleur van een medaille altijd donker, ook in het donkere thema.
  medalText: { ...TYPE.small, fontFamily: FONTS.semibold, color: PIXEL.navy },
  medalTextOpen: { color: COLORS.muted },
  flex: { flex: 1, gap: 4 },
});
