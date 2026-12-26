import { useFestivity } from '../blokken/feest';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { ArrowLeftRight, ChevronRight, Maximize2, RefreshCw, Trash2, X } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { STUDY_RUIN_CLEAR_PRICE, STUDY_VISITORS, studyBuildingsFor, type AppStudyBuild, type AppStudyCollection, type AppStudyCity, type AppStudyLandmark, type AppStudyCityPeriod, type AppStudyNote, type AppStudyOverview, type AppStudyVisitorFind, type AppStudyVisitorKey } from '../api/contract';
import { clearStudyRuin, demolishStudyBuild, fetchStudyCity, fetchStudyCollection, fetchStudyOverview, findStudyVisitor, removeStudyNote, replaceStudyBuild, swapStudyBuilds } from '../api/endpoints';
import { ApiError } from '../api/client';
import { messageFor, useKeptData, useResource } from '../api/useResource';
import { buildingName, buildingSpan, landmarkLine, landmarkProgress } from '../blokken/buildings';
import { skyColor, useDarkness } from '../blokken/daylight';
import { isChristmas, themeToday } from '../blokken/kerst';
import { lookAt } from '../blokken/sprites';
import { useStrollers, type Stroller } from '../blokken/stroll';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { VisitorSheet } from '../components/studies/BlokBezoeker';
import { BlokDoelen, shopErrorText } from '../components/studies/BlokDoelen';
import { NoteRow, noteFigures, sharedGroupId } from '../components/studies/BlokBezoek';
import { Island, type IslandFigure, type IslandPerson } from '../components/studies/BlokEiland';
import { LandmarkCard } from '../components/studies/BlokGroot';
import { BuildingChoice } from '../components/studies/BlokKlaar';
import { EilandViewer } from '../components/studies/EilandViewer';
import { PERIODS, PeriodStepper, PeriodSwipe, rangeText } from '../components/studies/BlokPeriode';
import { ShowcaseTiles } from '../components/studies/BlokTegels';
import { MyBirdsCard, myBirds } from '../components/studies/BlokVogels';
import { buildProgress, BuildingImage, Coins, LandmarkImage, plotsOf, ProgressBar, Segments } from '../components/studies/blokArt';
import { Button, Card, CardList, ErrorState, Loading, SectionHeading, StaleNotice } from '../components/ui';
import { formatSpan } from '../format';
import { IS_EN, t } from '../i18n';
import { useTabRouter } from '../navigation';
import { IS_DARK } from '../theme/mode';
import { COLORS, FONTS, PIXEL, SPACING, TYPE } from '../theme/tokens';
import { useScreenSize } from '../layout';

/** Meer percelen worden te klein om nog iets te zien; dan staan de nieuwste er. */
const MAX_PLOTS = 120;
/** Zoveel vakken krijgen een eigen kleur en regel; de rest staat samen onder "Andere". */
const MAX_SUBJECTS = 5;
const FEW_BUILDS = 4;
/** Zoveel vrienden lopen er hoogstens tegelijk over je eiland. */
const FRIENDS_OUT = 3;
const NOBODY: Stroller[] = [];
const MAX_BUILDS = 20;

const DAYS = IS_EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

const WHEN = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', {
  timeZone: 'Europe/Brussels',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Mijn Leuven: alles over jou (december 2026). Je eiland per dag, week, maand of
 * academiejaar, je verzameling en de winkel, je laatste zeven dagen met je reeks en je
 * doelen, je tijd per vak, en wat je bouwde. Na zonsondergang is het eiland donker.
 */
export default function LeuvenScreen() {
  const router = useTabRouter();
  const festivity = useFestivity();
  const { width } = useScreenSize();
  const [period, setPeriod] = useState<AppStudyCityPeriod>('week');
  const [back, setBack] = useState(0);
  const [allBuilds, setAllBuilds] = useState(false);
  const [find, setFind] = useState<AppStudyVisitorFind | null>(null);
  // Het eiland over het hele scherm, en het gebouw dat je daar aantikte.
  const [zoomed, setZoomed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  // Het gebouw dat je verplaatst: de volgende tik kiest waarmee het van plaats wisselt.
  const [moving, setMoving] = useState<string | null>(null);
  const [swapping, setSwapping] = useState(false);
  const collection = useResource('studeren-verzameling', fetchStudyCollection);
  const resource = useResource('studeren-stad', () => fetchStudyCity(period, back), `${period}:${back}`);
  const you = useResource<AppStudyOverview>('studeren', fetchStudyOverview, 'detail');
  // Wat een nieuw doel of een vrije dag teruggaf, tot de gewone ophaling volgt.
  const [changed, setChanged] = useState<AppStudyOverview | null>(null);
  const overview = changed ?? you.data;
  const dusk = useDarkness();
  // Bij een andere dag blijft je vorige eiland gedimd staan tot het nieuwe er is.
  const { data: city, stale } = useKeptData(resource.data, 'mij');

  // Terug uit de winkel: je saldo en je thema kunnen veranderd zijn.
  const { reload } = you;
  const { reload: reloadCity } = resource;
  const { reload: reloadCollection } = collection;
  useFocusEffect(
    useCallback(() => {
      void reload().then(() => setChanged(null));
    }, [reload]),
  );

  const meet = useCallback(
    (key: AppStudyVisitorKey) => {
      findStudyVisitor(key)
        .then((result) => {
          setFind(result);
          void reloadCollection();
          void reload().then(() => setChanged(null));
        })
        .catch((error: unknown) => {
          // Na middernacht lopen er anderen rond.
          const gone = error instanceof ApiError && error.status === 409;
          if (gone) void reloadCity();
          Alert.alert(
            gone ? t('Net weg', 'Just left') : t('Dat lukte niet', 'That did not work'),
            gone ? t('Die liep hier gisteren.', 'They were here yesterday.') : messageFor(error instanceof Error ? error : null),
          );
        });
    },
    [reload, reloadCity, reloadCollection],
  );

  const theme = themeToday(overview?.theme);
  const islandPlots = useMemo(() => (city ? plotsOf(city.builds.slice(-MAX_PLOTS)) : []), [city]);
  const islandLook = useMemo(() => lookAt(theme, dusk), [theme, dusk]);
  const islandVisitors = useMemo(
    () => (city ? (city.visitors ?? []).map((visitor) => visitor.key).filter((key) => STUDY_VISITORS.includes(key)) : []),
    [city],
  );
  const currentOverview = back === 0 ? overview : null;
  const islandFigures = useMemo(
    () => (city ? buildIslandFigures(city, islandPlots, currentOverview) : []),
    [city, islandPlots, currentOverview],
  );

  // Je figuur wandelt mee over je eiland, zodra je er een bewaarde. En soms komen er een paar
  // van je vrienden langs (26 december 2026), telkens anderen (`src/blokken/stroll.ts`).
  const myLook = overview?.look ?? null;
  const friends = useMemo<Stroller[]>(() => {
    const members = overview?.groups?.find((group) => group.kind === 'allFriends')?.members;
    if (!members) return NOBODY;
    return members.flatMap((member) => (!member.isYou && member.look ? [{ key: member.userId, look: member.look }] : []));
  }, [overview?.groups]);
  const focused = useIsFocused();
  const out = useStrollers(friends, FRIENDS_OUT, { active: focused, sometimes: true });
  const people = useMemo<(IslandPerson | null)[]>(() => [myLook ? { key: 'jij', look: myLook } : null, ...out], [myLook, out]);

  /** Een gebouw aangetikt op het grote eiland: tonen, of er een ander mee van plaats wisselen. */
  const onPlot = (key: string) => {
    if (!moving) return setPicked(key);
    if (swapping || key === moving || !city?.builds.some((build) => build.id === key)) return;
    setSwapping(true);
    swapStudyBuilds(moving, key)
      .then(() => resource.reload())
      .then(() => setMoving(null))
      .catch((error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null)))
      .finally(() => setSwapping(false));
  };
  const movingBuild = city?.builds.find((build) => build.id === moving) ?? null;

  /** Het eiland, op Mijn Leuven en over het hele scherm; daar tik je ook op een gebouw. */
  const renderIsland = (islandWidth: number, alive: boolean, onPlot?: (key: string) => void) =>
    city ? (
      <Island
        plots={islandPlots}
        landmarks={city.landmarks}
        look={islandLook}
        size={period === 'dag' ? 4 : 6}
        width={islandWidth}
        alive={alive}
        festivity={festivity}
        parade={city.parade}
        visitors={islandVisitors}
        onVisitor={meet}
        figures={islandFigures}
        people={people}
        onPlot={onPlot}
        label={t(`Je eiland met ${city.builds.length} gebouwen`, `Your island with ${city.builds.length} buildings`)}
      />
    ) : null;
  const pickedBuild = city?.builds.find((build) => build.id === picked) ?? null;
  const ruins = city ? city.builds.slice(-MAX_PLOTS).filter((build) => !build.completed).length : 0;
  const pickedLandmark = city?.landmarks?.find((landmark) => landmark.key === picked) ?? null;

  return (
    <HeadScroll
      head={<YellowHead title={t('Mijn Leuven', 'My Leuven')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={resource.refreshing}
          tintColor={COLORS.strong}
          onRefresh={() => {
            void resource.refresh();
            void collection.reload();
            void reload().then(() => setChanged(null));
          }}
        />
      }
    >
      <Segments
        value={period}
        options={PERIODS}
        onChange={(next) => {
          setPeriod(next);
          setBack(0);
          setAllBuilds(false);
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
          <PeriodSwipe back={back} hasOlder={city.hasOlder} onBack={setBack}>
            <PeriodStepper
              title={stale ? '...' : formatSpan(city.seconds)}
              line={
                stale
                  ? '...'
                  : `${rangeText(city)}, ${city.builds.length} ${city.builds.length === 1 ? t('gebouw', 'building') : t('gebouwen', 'buildings')}`
              }
              hasOlder={city.hasOlder}
              back={back}
              onBack={setBack}
            />
          </PeriodSwipe>
          {/* Een tik op het eiland opent het over het hele scherm, om in te zoomen en gebouwen aan te tikken. */}
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('Opent je eiland over het hele scherm', 'Opens your island full screen')}
            onPress={() => setZoomed(true)}
            style={[
              styles.island,
              // Op kerstdag een winterlucht, waar de sneeuw tegen te zien is; 's avonds gaat ze onder.
              { backgroundColor: skyColor(!IS_DARK && isChristmas() ? PIXEL.tiles.sky : COLORS.paper2, COLORS.band, dusk) },
              stale && styles.stale,
            ]}
          >
            {renderIsland(Math.min(width - SPACING.lg * 2 - SPACING.md * 2, 520), !zoomed)}
            <View style={styles.zoomBadge} pointerEvents="none">
              <Maximize2 color={COLORS.strong} size={16} />
            </View>
          </Pressable>
          {city.builds.length === 0 && !city.landmarks?.length ? (
            <Text style={styles.hint}>{t('Hier staat nog niets. Werk in Blokken een gebouw af.', 'Nothing here yet. Finish a building under Studying.')}</Text>
          ) : city.builds.length > MAX_PLOTS ? (
            <Text style={styles.hint}>{t(`Je laatste ${MAX_PLOTS} gebouwen staan erop.`, `Your last ${MAX_PLOTS} buildings are shown.`)}</Text>
          ) : null}
          {ruins > 0 ? (
            <Text style={styles.hint}>
              {ruins === 1
                ? t(
                    'Een werf die niet af raakte, is ingestort. Tik op je eiland en dan op de ruïne om ze te ruimen.',
                    'A site that was never finished has collapsed. Tap your island, then the ruin, to clear it.',
                  )
                : t(
                    `${ruins} werven die niet af raakten, zijn ingestort. Tik op je eiland en dan op een ruïne om ze te ruimen.`,
                    `${ruins} sites that were never finished have collapsed. Tap your island, then a ruin, to clear it.`,
                  )}
            </Text>
          ) : null}
          {back === 0 && overview ? <MyBirdsCard overview={overview} /> : null}
          {city.notes && city.notes.length > 0 ? (
            <>
              <SectionHeading>{t('Op bezoek geweest', 'Visitors')}</SectionHeading>
              <CardList>
                {city.notes.map((note) => {
                  const groupId = sharedGroupId(overview, note.from.userId);
                  const built = city.builds.find((build) => build.id === note.buildId);
                  return (
                    <NoteRow
                      key={note.id}
                      note={note}
                      building={built ? buildingName(built.building) : null}
                      onVisit={groupId ? () => router.push(`/bezoek/${note.from.userId}?groep=${encodeURIComponent(groupId)}`) : undefined}
                      onRemove={note.removable ? () => removeNote(note, () => void resource.reload()) : undefined}
                    />
                  );
                })}
              </CardList>
            </>
          ) : null}
        </>
      )}

      {overview ? (
        <LandmarkCard
          overview={overview}
          look={lookAt(themeToday(overview.theme), dusk)}
          onChange={(next) => {
            setChanged(next);
            // Een lopende sessie telt nu voor een ander bouwwerk.
            void resource.reload();
          }}
        />
      ) : null}
      {overview ? <ShowcaseTiles overview={overview} collection={collection.data} large /> : null}
      {overview ? <YourWeek overview={overview} onChange={setChanged} onStats={() => router.push('/blok-statistieken')} /> : null}
      {city ? <Subjects city={city} /> : null}
      {city && city.builds.length > 0 ? (
        <>
          <SectionHeading>{t('Wat je bouwde', 'What you built')}</SectionHeading>
          <Builds city={city} theme={themeToday(overview?.theme)} all={allBuilds} onToggle={() => setAllBuilds((current) => !current)} />
        </>
      ) : null}

      {find ? <VisitorSheet find={find} onClose={() => setFind(null)} /> : null}
      {zoomed && city ? (
        <EilandViewer
          title={t('Mijn Leuven', 'My Leuven')}
          dusk={dusk}
          island={(islandWidth) => renderIsland(islandWidth, true, onPlot)}
          footer={
            movingBuild ? (
              <MoveCard build={movingBuild} theme={themeToday(overview?.theme)} busy={swapping} onCancel={() => setMoving(null)} />
            ) : pickedBuild || pickedLandmark ? (
              <PlotCard
                key={picked}
                build={pickedBuild}
                landmark={pickedLandmark}
                theme={themeToday(overview?.theme)}
                onClose={() => setPicked(null)}
                collection={collection.data}
                locked={(overview?.lockedBuildings ?? []).map((entry) => entry.key)}
                secret={overview?.secretBuildings}
                onMove={
                  city.builds.length > 1
                    ? () => {
                        setMoving(picked);
                        setPicked(null);
                      }
                    : undefined
                }
                onReplaced={() => {
                  void resource.reload();
                  void reloadCollection();
                }}
                onCleared={() => {
                  setPicked(null);
                  void resource.reload();
                  void reloadCollection();
                  void reload().then(() => setChanged(null));
                }}
              />
            ) : null
          }
          onClose={() => {
            setZoomed(false);
            setPicked(null);
            setMoving(null);
          }}
        />
      ) : null}
    </HeadScroll>
  );
}

/**
 * Wat er bij je gebouwen staat: wat groepsgenoten achterlieten, en de haan of de uil op je
 * nieuwste gebouw als jij die in een groep bent. Enkel in de lopende periode.
 */
function buildIslandFigures(
  city: AppStudyCity,
  plots: ReturnType<typeof plotsOf>,
  overview: AppStudyOverview | null,
): IslandFigure[] {
  // Van oud naar nieuw: de percelen zelf staan in de volgorde die je er zelf aan gaf.
  const started = new Map(city.builds.map((build) => [build.id, build.startedAt]));
  const keys = plots.map((plot) => plot.key).sort((a, b) => (started.get(a) ?? '').localeCompare(started.get(b) ?? ''));
  // Elke vogel op een eigen dak, van je nieuwste gebouw naar achter: wie de haan en de
  // specht is, ziet ze allebei. Zijn er meer vogels dan daken, dan valt de laatste weg.
  const birds: IslandFigure[] = overview
    ? myBirds(overview).flatMap(({ bird }, index) => {
        const plot = keys[keys.length - 1 - index];
        return plot ? [{ key: bird, plot, figure: bird, spot: 'roof' as const }] : [];
      })
    : [];
  return [...noteFigures(city.notes ?? [], keys), ...birds];
}

function removeNote(note: AppStudyNote, done: () => void) {
  Alert.alert(
    t('Weghalen', 'Remove'),
    t(`${note.from.name} ziet niet dat je het weghaalde.`, `${note.from.name} won't see that you removed it.`),
    [
      { text: t('Laten staan', 'Keep'), style: 'cancel' },
      {
        text: t('Weghalen', 'Remove'),
        style: 'destructive',
        onPress: () => {
          removeStudyNote(note.id)
            .then(done)
            .catch((error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null)));
        },
      },
    ],
  );
}

/**
 * Je laatste zeven dagen, met je reeks en hoe ver je doelen staan.
 *
 * Het blad met je doelen hoort bij dit deel en niet bij het scherm: anders tekent openen
 * het hele scherm opnieuw, het eiland incluis, net terwijl het blad opkomt, en hapert het.
 * Het blijft getekend tot het dicht is, zodat het ook wegschuift in plaats van te verdwijnen.
 */
function YourWeek({ overview, onChange, onStats }: { overview: AppStudyOverview; onChange: (next: AppStudyOverview) => void; onStats: () => void }) {
  const [goals, setGoals] = useState(false);
  const [opened, setOpened] = useState(false);
  const onGoals = () => {
    setOpened(true);
    setGoals(true);
  };
  const best = Math.max(1, ...overview.week.map((day) => day.seconds));
  const today = overview.week.length - 1;
  return (
    <Card>
      <Text style={styles.cardTitle}>{t('Jouw week', 'Your week')}</Text>
      <View style={styles.stats}>
        <Stat label={t('Vandaag', 'Today')} value={formatSpan(overview.todaySeconds)} />
        <Stat label={t('Deze week', 'This week')} value={formatSpan(overview.weekSeconds)} />
        <Stat
          label={t('Op rij', 'Streak')}
          value={`${overview.streak} ${overview.streak === 1 ? t('dag', 'day') : t('dagen', 'days')}`}
        />
      </View>
      <View style={styles.days}>
        {overview.week.map((day, index) => {
          const free = overview.freeDays?.includes(day.date) ?? false;
          // Een examendag is ook vrij (je reeks breekt niet), maar heet zo.
          const exam = overview.examDays?.includes(day.date) ?? false;
          const label = DAYS[(new Date(`${day.date}T12:00:00Z`).getUTCDay() + 6) % 7];
          return (
            <View
              key={day.date}
              style={styles.day}
              accessible
              accessibilityLabel={`${label}, ${formatSpan(day.seconds)}${day.goalMet ? t(', doel gehaald', ', goal reached') : exam ? t(', examen', ', exam') : free ? t(', vrij', ', day off') : ''}`}
            >
              <View style={styles.dayTrack}>
                <View style={[styles.dayFill, day.goalMet && styles.dayMet, { height: `${Math.round((day.seconds / best) * 100)}%` }]} />
              </View>
              <Text style={[styles.dayLabel, index === today && styles.dayToday]} numberOfLines={1} adjustsFontSizeToFit>{exam ? t('examen', 'exam') : free ? t('vrij', 'off') : label}</Text>
            </View>
          );
        })}
      </View>
      <View style={styles.goals}>
        <Goal label={t('Doel vandaag', 'Goal today')} seconds={overview.todaySeconds} minutes={overview.dailyGoalMinutes} />
        {overview.weeklyGoalMinutes ? (
          <Goal label={t('Doel deze week', 'Goal this week')} seconds={overview.weekSeconds} minutes={overview.weeklyGoalMinutes} />
        ) : null}
      </View>
      <Pressable accessibilityRole="button" onPress={onGoals} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Text style={styles.rowTitle}>{t('Doelen en vrije dagen', 'Goals and days off')}</Text>
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onStats} style={({ pressed }) => [styles.row, styles.rowLine, pressed && styles.pressed]}>
        <Text style={styles.rowTitle}>{t('Alle statistieken', 'All statistics')}</Text>
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>
      {opened ? <BlokDoelen visible={goals} overview={overview} onChange={onChange} onClose={() => setGoals(false)} /> : null}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.hint}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

function Goal({ label, seconds, minutes }: { label: string; seconds: number; minutes: number }) {
  const goal = formatSpan(minutes * 60);
  return (
    <View style={styles.goal}>
      <View style={styles.goalHead}>
        <Text style={styles.goalLabel}>{label}</Text>
        <Text style={styles.hint}>
          {seconds >= minutes * 60 ? t('Gehaald', 'Reached') : t(`${formatSpan(seconds)} van ${goal}`, `${formatSpan(seconds)} of ${goal}`)}
        </Text>
      </View>
      <ProgressBar share={seconds / (minutes * 60)} />
    </View>
  );
}

/** Je laatste gebouwen van deze periode, nieuwste eerst: vier, en op vraag de laatste twintig. */
/**
 * Wat je aantikte op je eiland (december 2026): wanneer je het bouwde, aan welk vak en
 * hoelang die keer duurde. Zo is je stad ook je blokdagboek.
 */
function PlotCard({
  build,
  landmark,
  theme,
  collection,
  locked,
  secret,
  onClose,
  onMove,
  onReplaced,
  onCleared,
}: {
  build: AppStudyBuild | null;
  landmark: AppStudyLandmark | null;
  theme: string;
  /** Hoe vaak je elk gebouw al had, voor wie er een wil vervangen. */
  collection: AppStudyCollection | null;
  /** Gebouwen die nog dicht zijn, en de verborgen die je wel mag bouwen. */
  locked: string[];
  secret?: readonly string[];
  onClose: () => void;
  /** Van plaats wisselen; ontbreekt als er niets is om mee te wisselen. */
  onMove?: () => void;
  onReplaced: () => void;
  /** Het staat er niet meer: afgebroken, of de ruïne geruimd. */
  onCleared: () => void;
}) {
  const [clearing, setClearing] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [busy, setBusy] = useState(false);
  const failed = (error: unknown) =>
    Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
  // Alles wat niet langer duurt dan de tijd die je eraan zat, het grootste eerst, zoals na een stopwatch.
  const options =
    replacing && build
      ? studyBuildingsFor(secret)
          .filter((entry) => entry.minutes * 60 <= build.seconds + 10 && !locked.includes(entry.key))
          .map((entry) => entry.key)
          .reverse()
      : [];
  const replace = (key: string) => {
    if (!build || busy || key === build.building) return;
    setBusy(true);
    replaceStudyBuild(build.id, key)
      .then(onReplaced)
      .catch(failed)
      .finally(() => setBusy(false));
  };
  const demolish = () => {
    if (!build) return;
    Alert.alert(
      t(`${name} afbreken?`, `Demolish ${name}?`),
      t(
        'Het verdwijnt voorgoed van je eiland. Je tijd, je bakstenen en je verzameling blijven zoals ze zijn.',
        'It disappears from your island for good. Your time, your bricks and your collection stay as they are.',
      ),
      [
        { text: t('Laten staan', 'Keep it'), style: 'cancel' },
        {
          text: t('Afbreken', 'Demolish'),
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            demolishStudyBuild(build.id)
              .then(onCleared)
              .catch(failed)
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  };
  const name = build ? buildingName(build.building) : '';
  // Een ruïne ruimen kost bakstenen, dus eerst vragen. Laten staan kost niets.
  const clear = () => {
    if (!build) return;
    Alert.alert(
      t(`${name} ruimen?`, `Clear ${name}?`),
      t(
        `De ruïne verdwijnt van je eiland voor ${STUDY_RUIN_CLEAR_PRICE} bakstenen. Je tijd blijft meetellen.`,
        `The ruin disappears from your island for ${STUDY_RUIN_CLEAR_PRICE} bricks. Your time still counts.`,
      ),
      [
        { text: t('Laten staan', 'Keep it'), style: 'cancel' },
        {
          text: t('Ruimen', 'Clear'),
          onPress: () => {
            setClearing(true);
            clearStudyRuin(build.id)
              .then(onCleared)
              .catch((error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), shopErrorText(error)))
              .finally(() => setClearing(false));
          },
        },
      ],
    );
  };
  return (
    <Card>
      <View style={styles.plotCard}>
        {build ? (
          <BuildingImage
            building={build.building}
            progress={buildProgress(build)}
            ruin={!build.completed}
            look={{ theme, night: false }}
            width={64}
          />
        ) : landmark ? (
          <LandmarkImage landmark={landmark} look={{ theme, night: false }} width={64} />
        ) : null}
        <View style={styles.flex}>
          {build ? (
            <>
              <Text style={styles.buildName}>
                {name}
                {build.completed ? '' : t(', ingestort', ', collapsed')}
              </Text>
              <Text style={styles.hint}>{WHEN.format(new Date(build.startedAt))}</Text>
              <Text style={styles.plotLine}>
                {build.subject ? t(`${buildingSpan(build.building, build.seconds)} aan ${build.subject}`, `${buildingSpan(build.building, build.seconds)} on ${build.subject}`) : buildingSpan(build.building, build.seconds)}
              </Text>
              {build.coins > 0 ? <Coins amount={build.coins} prefix="+" color={COLORS.body} size={22} /> : null}
              {build.completed ? null : (
                <View style={styles.clear}>
                  <Button
                    label={t(`Puin ruimen voor ${STUDY_RUIN_CLEAR_PRICE} bakstenen`, `Clear the rubble for ${STUDY_RUIN_CLEAR_PRICE} bricks`)}
                    onPress={clear}
                    busy={clearing}
                  />
                </View>
              )}
            </>
          ) : landmark ? (
            <>
              <Text style={styles.buildName}>{buildingName(landmark.key)}</Text>
              <Text style={styles.hint}>{landmark.completed ? t('Af', 'Finished') : landmarkLine(landmark)}</Text>
              {landmark.completed ? null : <ProgressBar share={landmarkProgress(landmark)} />}
            </>
          ) : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Sluiten', 'Close')} onPress={onClose} hitSlop={10}>
          <X color={COLORS.muted} size={20} />
        </Pressable>
      </View>
      {build ? (
        <View style={styles.plotActions}>
          {onMove ? <PlotAction icon={ArrowLeftRight} label={t('Verplaatsen', 'Move')} disabled={busy} onPress={onMove} /> : null}
          {build.completed ? (
            <>
              <PlotAction
                icon={RefreshCw}
                label={t('Vervangen', 'Replace')}
                open={replacing}
                disabled={busy}
                onPress={() => setReplacing((current) => !current)}
              />
              <PlotAction icon={Trash2} label={t('Afbreken', 'Demolish')} disabled={busy} onPress={demolish} />
            </>
          ) : null}
        </View>
      ) : null}
      {replacing && build ? (
        <>
          <Text style={styles.hint}>
            {t('Alles wat niet langer duurt dan je eraan zat. Je bakstenen blijven gelijk.', 'Anything that takes no longer than you spent on it. Your bricks stay the same.')}
          </Text>
          <BuildingChoice
            options={options}
            value={build.building}
            had={collection ? new Map(collection.buildings.map((entry) => [entry.key, entry.count])) : null}
            saving={busy}
            theme={theme}
            onPick={replace}
          />
        </>
      ) : null}
    </Card>
  );
}

/** Een knop onder een gebouw dat je aantikte: een icoon met één woord. */
function PlotAction({
  icon: Icon,
  label,
  open,
  disabled,
  onPress,
}: {
  icon: typeof Trash2;
  label: string;
  open?: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, expanded: open }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.plotAction, open && styles.plotActionOpen, (pressed || disabled) && styles.pressed]}
    >
      <Icon color={COLORS.strong} size={18} />
      <Text style={styles.plotActionText} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </Pressable>
  );
}

/** Terwijl je een gebouw verplaatst: wat er wisselt, en hoe je ermee stopt. */
function MoveCard({ build, theme, busy, onCancel }: { build: AppStudyBuild; theme: string; busy: boolean; onCancel: () => void }) {
  return (
    <Card style={styles.plotCard}>
      <BuildingImage building={build.building} progress={buildProgress(build)} ruin={!build.completed} look={{ theme, night: false }} width={48} />
      <View style={styles.flex} accessibilityLiveRegion="polite">
        <Text style={styles.buildName}>{t(`${buildingName(build.building)} verplaatsen`, `Move ${buildingName(build.building)}`)}</Text>
        <Text style={styles.hint}>
          {busy ? t('Even wisselen...', 'Swapping...') : t('Tik op het gebouw waarmee het van plaats wisselt.', 'Tap the building to swap places with.')}
        </Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Niet verplaatsen', 'Do not move')} onPress={onCancel} disabled={busy} hitSlop={10}>
        <X color={COLORS.muted} size={20} />
      </Pressable>
    </Card>
  );
}

function Builds({ city, theme, all, onToggle }: { city: AppStudyCity; theme: string; all: boolean; onToggle: () => void }) {
  const total = Math.min(city.builds.length, MAX_BUILDS);
  return (
    <CardList>
      {[...city.builds]
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
        .slice(0, all ? MAX_BUILDS : FEW_BUILDS)
        .map((build) => (
          <View key={build.id} style={styles.build}>
            <BuildingImage building={build.building} progress={buildProgress(build)} ruin={!build.completed} look={{ theme, night: false }} width={56} />
            <View style={styles.flex}>
              <Text style={styles.buildName} numberOfLines={1}>
                {buildingName(build.building)}
                {build.completed ? '' : t(', ingestort', ', collapsed')}
              </Text>
              <Text style={styles.hint} numberOfLines={1}>
                {WHEN.format(new Date(build.startedAt))}
                {build.subject ? `, ${build.subject}` : ''}
              </Text>
            </View>
            <View style={styles.right}>
              <Text style={styles.buildTime}>{buildingSpan(build.building, build.seconds)}</Text>
              {build.coins > 0 ? <Coins amount={build.coins} prefix="+" color={COLORS.body} /> : null}
            </View>
          </View>
        ))}
      {total > FEW_BUILDS ? (
        <Pressable accessibilityRole="button" onPress={onToggle} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
          <Text style={styles.moreText}>{all ? t('Toon minder', 'Show less') : t(`Toon de laatste ${total}`, `Show the last ${total}`)}</Text>
        </Pressable>
      ) : null}
    </CardList>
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
      <Text style={[styles.cardTitle, styles.subjectsTitle]}>{t('Per vak', 'Per course')}</Text>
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
  stale: { opacity: 0.45 },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  subjectsTitle: { marginBottom: SPACING.sm },
  stats: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
  stat: { flex: 1, minWidth: 0 },
  statValue: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.5, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  days: { flexDirection: 'row', gap: SPACING.sm, height: 100, marginTop: SPACING.lg },
  day: { flex: 1, gap: 5 },
  dayTrack: { flex: 1, justifyContent: 'flex-end', overflow: 'hidden', borderRadius: 8, backgroundColor: COLORS.paper2 },
  dayFill: { borderRadius: 8, backgroundColor: COLORS.strong },
  dayMet: { backgroundColor: COLORS.yellowDeep },
  dayLabel: { ...TYPE.small, fontSize: 12, color: COLORS.muted, textAlign: 'center' },
  dayToday: { fontFamily: FONTS.bold, color: COLORS.strong },
  goals: { gap: SPACING.md, marginTop: SPACING.lg, marginBottom: SPACING.xs },
  goal: { gap: 6 },
  goalHead: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.md },
  goalLabel: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  more: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  pressed: { opacity: 0.6 },
  island: { alignItems: 'center', padding: SPACING.md, borderRadius: 26, backgroundColor: COLORS.paper2 },
  zoomBadge: {
    position: 'absolute',
    top: SPACING.sm,
    right: SPACING.sm,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  plotCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  plotActions: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.md },
  plotAction: {
    flex: 1,
    minWidth: 0,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: COLORS.wash,
  },
  plotActionOpen: { backgroundColor: COLORS.lowBg },
  plotActionText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },
  clear: { marginTop: SPACING.sm, alignSelf: 'flex-start' },
  plotLine: { ...TYPE.body, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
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
