import { useFocusEffect } from 'expo-router';
import { ChevronRight, Maximize2, Palette, PencilLine, X } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import {
  STUDY_AVATARS,
  STUDY_BUILDINGS,
  STUDY_RUIN_CLEAR_PRICE,
  STUDY_VISITORS,
  type AppStudyBuild,
  type AppStudyCity,
  type AppStudyCityPeriod,
  type AppStudyLandmark,
  type AppStudyNote,
  type AppStudyOverview,
  type AppStudyVisitorFind,
  type AppStudyVisitorKey,
} from '../../api/contract';
import { ApiError } from '../../api/client';
import { clearStudyRuin, fetchStudyCity, fetchStudyCollection, findStudyVisitor, removeStudyNote } from '../../api/endpoints';
import { messageFor, useKeptData, useResource } from '../../api/useResource';
import { buildingName, landmarkLine, landmarkProgress } from '../../blokken/buildings';
import { isNight } from '../../blokken/daylight';
import { useFestivity } from '../../blokken/feest';
import { isChristmas, themeToday } from '../../blokken/kerst';
import { formatSpan } from '../../format';
import { IS_EN, t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { usePagerLock } from '../TabPager';
import { Sheet } from '../planning/PlanningSheets';
import { Button, Card, CardList, ErrorState, Loading, SectionHeading, StaleNotice } from '../ui';
import { AvatarImage, buildProgress, BuildingImage, Coins, LandmarkImage, MemberAvatar, plotsOf, ProgressBar } from './blokArt';
import { VisitorSheet } from './BlokBezoeker';
import { NoteRow, noteFigures, sharedGroupId } from './BlokBezoek';
import { BlokDoelen, shopErrorText } from './BlokDoelen';
import { Island, type IslandFigure } from './BlokEiland';
import { LANDMARK_TITLE, LandmarkPicker, canChooseLandmark, currentLandmark } from './BlokGroot';
import { chooseLock, SettingsList } from './BlokInstellingen';
import { ScopeMenu } from './BlokKamers';
import { PERIODS, PeriodStepper, rangeText } from './BlokPeriode';
import { MyBirdsCard, myBirds } from './BlokVogels';
import { EilandViewer } from './EilandViewer';
import { FigurePortrait } from './Figuur';
import { FocusContent, FOCUS_TITLE } from './FocusSheet';

/** Meer percelen worden te klein om nog iets te zien; dan staan de nieuwste er. */
const MAX_PLOTS = 120;
/** Zoveel vakken krijgen een eigen kleur en regel; de rest staat samen onder "Andere". */
const MAX_SUBJECTS = 5;
/** Zoveel gebouwen in de strook; Alles toont er tot twintig. */
const STRIP_BUILDS = 12;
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

const PERIOD_NOW: Record<AppStudyCityPeriod, string> = {
  dag: t('vandaag', 'today'),
  week: t('deze week', 'this week'),
  maand: t('deze maand', 'this month'),
  jaar: t('dit academiejaar', 'this academic year'),
};

/**
 * De kamer Leuven (16 december 2026, "A, ronde 2"): je stad. Het eiland met de periode als
 * kleine pil erop, je grote bouwwerk als kaart, wat je bouwde als strook met de tekeningen,
 * wie op bezoek kwam, en je tijd per vak. Geen hoofdstukken: het is één ding, je stad.
 * Ook het scherm Mijn Leuven (`leuven.tsx`) toont dit, met daaronder de kamer Jij.
 */
export function LeuvenRoom({
  overview,
  onChanged,
  onReload,
}: {
  overview: AppStudyOverview | null;
  /** Wat een ander bouwwerk of het ruimen van een ruïne teruggaf. */
  onChanged: (next: AppStudyOverview) => void;
  /** Je saldo of je bouwwerk kan veranderd zijn: haal het overzicht opnieuw. */
  onReload: () => void;
}) {
  const router = useTabRouter();
  const festivity = useFestivity();
  const { width } = useWindowDimensions();
  const [period, setPeriod] = useState<AppStudyCityPeriod>('week');
  const [back, setBack] = useState(0);
  const [find, setFind] = useState<AppStudyVisitorFind | null>(null);
  // Het eiland over het hele scherm, en het gebouw dat je daar of in de strook aantikte.
  const [zoomed, setZoomed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'plot' | 'all' | 'landmark' | null>(null);
  const resource = useResource('studeren-stad', () => fetchStudyCity(period, back), `${period}:${back}`);
  const { reload: reloadCity } = resource;
  const night = isNight();
  // Bij een andere periode blijft je vorige eiland gedimd staan tot het nieuwe er is.
  const { data: city, stale } = useKeptData(resource.data, 'mij');

  const meet = useCallback(
    (key: AppStudyVisitorKey) => {
      findStudyVisitor(key)
        .then((result) => {
          setFind(result);
          onReload();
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
    [onReload, reloadCity],
  );

  const theme = themeToday(overview?.theme);
  const islandPlots = useMemo(() => (city ? plotsOf(city.builds.slice(-MAX_PLOTS)) : []), [city]);
  const islandLook = useMemo(() => ({ theme, night }), [theme, night]);
  const islandVisitors = useMemo(
    () => (city ? (city.visitors ?? []).map((visitor) => visitor.key).filter((key) => STUDY_VISITORS.includes(key)) : []),
    [city],
  );
  const currentOverview = back === 0 ? overview : null;
  const islandFigures = useMemo(() => (city ? buildIslandFigures(city, islandPlots, currentOverview) : []), [city, islandPlots, currentOverview]);

  /** Het eiland, in de kaart en over het hele scherm; daar tik je ook op een gebouw. */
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
        onPlot={onPlot}
        label={t(`Je eiland met ${city.builds.length} gebouwen`, `Your island with ${city.builds.length} buildings`)}
      />
    ) : null;
  const pickedBuild = city?.builds.find((build) => build.id === picked) ?? null;
  const pickedLandmark = city?.landmarks?.find((landmark) => landmark.key === picked) ?? null;
  const ruins = city ? city.builds.slice(-MAX_PLOTS).filter((build) => !build.completed).length : 0;
  const onCleared = () => {
    setPicked(null);
    setSheet(null);
    void resource.reload();
    onReload();
  };
  const changePeriod = (next: AppStudyCityPeriod) => {
    setPeriod(next);
    setBack(0);
  };
  const count = city ? `${city.builds.length} ${city.builds.length === 1 ? t('gebouw', 'building') : t('gebouwen', 'buildings')}` : '';

  return (
    <View style={styles.root}>
      {!city ? (
        resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Je eiland ophalen', 'Loading your island')} />
        )
      ) : (
        <>
          {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
          {/* Een tik op het eiland opent het over het hele scherm, om in te zoomen en gebouwen aan te tikken. */}
          {/* De periode ligt naast de knop van het eiland en niet erin, zodat een schermlezer ze bereikt. */}
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityHint={t('Opent je eiland over het hele scherm', 'Opens your island full screen')}
              onPress={() => setZoomed(true)}
              style={[styles.island, night && styles.islandNight, !night && !IS_DARK && isChristmas() && styles.islandChristmas]}
            >
              <View style={stale ? styles.stale : null}>{renderIsland(Math.min(width - SPACING.lg * 2 - SPACING.md * 2, 520), !zoomed)}</View>
              <View style={styles.zoomBadge} pointerEvents="none">
                <Maximize2 color={COLORS.strong} size={16} />
              </View>
            </Pressable>
            <ScopeMenu value={period} options={PERIODS} onChange={changePeriod} title={t('Periode', 'Period')} style={styles.islandScope} />
          </View>
          <PeriodStepper
            title={stale ? '...' : formatSpan(city.seconds)}
            line={stale ? '...' : back === 0 ? `${PERIOD_NOW[period]}, ${count}` : `${rangeText(city)}, ${count}`}
            hasOlder={city.hasOlder}
            back={back}
            onBack={setBack}
          />
          {city.builds.length === 0 && !city.landmarks?.length ? (
            <Text style={styles.hint}>{t('Hier staat nog niets. Werk eerst een gebouw af.', 'Nothing here yet. Finish a building first.')}</Text>
          ) : city.builds.length > MAX_PLOTS ? (
            <Text style={styles.hint}>{t(`Je laatste ${MAX_PLOTS} gebouwen staan erop.`, `Your last ${MAX_PLOTS} buildings are shown.`)}</Text>
          ) : null}
        </>
      )}

      {overview ? <LandmarkTile overview={overview} theme={theme} onPress={() => setSheet('landmark')} /> : null}

      {city && city.builds.length > 0 ? (
        <>
          <View style={styles.headingRow}>
            <SectionHeading>{t('Wat je bouwde', 'What you built')}</SectionHeading>
            <Pressable accessibilityRole="button" onPress={() => setSheet('all')} hitSlop={10} style={({ pressed }) => [styles.allLink, pressed && styles.pressed]}>
              <Text style={styles.allText}>{t('Alles', 'All')}</Text>
              <ChevronRight color={COLORS.strong} size={16} />
            </Pressable>
          </View>
          {ruins > 0 ? (
            <Text style={styles.hint}>
              {ruins === 1
                ? t('Een werf die niet af raakte, is ingestort. Tik erop om ze te ruimen.', 'A site that was never finished has collapsed. Tap it to clear it.')
                : t(`${ruins} werven raakten niet af en stortten in. Tik erop om ze te ruimen.`, `${ruins} sites were never finished and collapsed. Tap one to clear it.`)}
            </Text>
          ) : null}
          <BuildStrip
            city={city}
            theme={theme}
            onPick={(id) => {
              setPicked(id);
              setSheet('plot');
            }}
          />
        </>
      ) : null}

      {back === 0 && overview ? <MyBirdsCard overview={overview} /> : null}

      {city?.notes && city.notes.length > 0 ? (
        <>
          <SectionHeading>{t('Op bezoek geweest', 'Visitors')}</SectionHeading>
          <CardList>
            {city.notes.map((note) => {
              const groupId = sharedGroupId(overview ?? undefined, note.from.userId);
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

      {city ? <Subjects city={city} /> : null}

      {find ? <VisitorSheet find={find} onClose={() => setFind(null)} /> : null}
      {/* Eén blad dat van inhoud wisselt: twee bladen na elkaar lopen op iOS vast. */}
      {sheet && overview ? (
        <Sheet
          visible
          title={sheet === 'plot' && pickedBuild ? buildingName(pickedBuild.building) : sheet === 'landmark' ? LANDMARK_TITLE : t('Wat je bouwde', 'What you built')}
          onClose={() => setSheet(null)}
        >
          {sheet === 'plot' && pickedBuild ? (
            <PlotCard build={pickedBuild} landmark={null} theme={theme} onClose={() => setSheet(null)} onCleared={onCleared} />
          ) : sheet === 'landmark' ? (
            <LandmarkPicker
              overview={overview}
              onChange={(next) => {
                onChanged(next);
                // Een lopende sessie telt nu voor een ander bouwwerk.
                void resource.reload();
              }}
              onDone={() => setSheet(null)}
            />
          ) : city ? (
            <Builds
              city={city}
              theme={theme}
              onPick={(id) => {
                setPicked(id);
                setSheet('plot');
              }}
            />
          ) : null}
        </Sheet>
      ) : null}
      {zoomed && city ? (
        <EilandViewer
          title={t('Mijn Leuven', 'My Leuven')}
          night={night}
          island={(islandWidth) => renderIsland(islandWidth, true, setPicked)}
          footer={
            pickedBuild || pickedLandmark ? (
              <PlotCard build={pickedBuild} landmark={pickedLandmark} theme={theme} onClose={() => setPicked(null)} onCleared={onCleared} />
            ) : null
          }
          onClose={() => {
            setZoomed(false);
            setPicked(null);
          }}
        />
      ) : null}
    </View>
  );
}

/**
 * De kamer Jij (16 december 2026): je profiel, je cijfers met je doelen, de winkel, de
 * verzameling, je figuur en tekenen als vier tegels, en de instellingen van samen blokken.
 * Wat over jou gaat en niet over je stad.
 */
export function JijRoom({
  overview,
  name,
  exam,
  onChanged,
}: {
  overview: AppStudyOverview;
  name: string | null;
  /** Je volgende examen, of de vraag om ze in te vullen. */
  exam?: React.ReactNode;
  onChanged: (next: AppStudyOverview) => void;
}) {
  const router = useTabRouter();
  const collection = useResource('studeren-verzameling', fetchStudyCollection, '');
  const { reload: reloadCollection } = collection;
  const [focusOpen, setFocusOpen] = useState(false);
  // Terug uit de winkel of de verzameling: wat je hebt, kan veranderd zijn.
  useFocusEffect(
    useCallback(() => {
      void reloadCollection();
    }, [reloadCollection]),
  );

  const self = overview.groups.flatMap((group) => group.members).find((member) => member.isYou) ?? null;
  const total = STUDY_BUILDINGS.length;
  const known = new Set<string>(STUDY_BUILDINGS.map((entry) => entry.key));
  const built = (collection.data?.buildings ?? []).filter((entry) => entry.count > 0 && known.has(entry.key));
  const newest = [...built].sort((a, b) => (b.firstAt ?? '').localeCompare(a.firstAt ?? ''))[0]?.key ?? 'cba';
  const avatar = overview.avatar && STUDY_AVATARS.some((entry) => entry.key === overview.avatar) ? overview.avatar : 'raket';
  const shop = overview.coins !== undefined;

  return (
    <View style={styles.root}>
      <View style={styles.profile}>
        {self ? (
          <MemberAvatar member={self} size={56} ring={false} />
        ) : overview.look ? (
          <FigurePortrait look={overview.look} size={56} />
        ) : (
          <AvatarImage avatar={avatar} size={56} />
        )}
        <View style={styles.flex}>
          <Text style={styles.profileName} numberOfLines={1}>
            {name ?? t('Jij', 'You')}
          </Text>
          <Text style={styles.hint} numberOfLines={1}>
            {overview.streak > 0
              ? t(`${overview.streak} ${overview.streak === 1 ? 'dag' : 'dagen'} op rij`, `${overview.streak} ${overview.streak === 1 ? 'day' : 'days'} in a row`)
              : t('Nog geen reeks', 'No streak yet')}
          </Text>
        </View>
        {shop ? (
          <View style={styles.coins}>
            <Coins amount={overview.coins ?? 0} size={20} />
          </View>
        ) : null}
      </View>

      {exam}

      <YourWeek overview={overview} onChange={onChanged} onStats={() => router.push('/blok-statistieken')} />

      <View style={styles.tiles}>
        <Tile
          title={t('Verzameling', 'Collection')}
          line={collection.data ? t(`${built.length} van ${total} gebouwen`, `${built.length} of ${total} buildings`) : t('Gebouwen', 'Buildings')}
          art={<BuildingImage building={newest} width={54} />}
          onPress={() => router.push('/verzameling')}
        />
        {shop ? (
          <>
            <Tile
              title={t('Winkel', 'Shop')}
              line={t("Avatars en thema's", 'Avatars and themes')}
              art={<AvatarImage avatar={avatar} size={46} />}
              onPress={() => router.push('/blok-winkel')}
            />
            <Tile
              title={t('Je figuur', 'Your figure')}
              line={overview.look ? t('Aanpassen', 'Edit') : t('Maak jezelf', 'Make yourself')}
              art={overview.look ? <FigurePortrait look={overview.look} size={50} /> : <Palette color={COLORS.strong} size={30} />}
              onPress={() => router.push('/figuur')}
            />
            <Tile
              title={t('Tekenen', 'Drawing')}
              line={t('Je eigen avatar', 'Your own avatar')}
              art={<PencilLine color={COLORS.strong} size={30} />}
              onPress={() => router.push('/tekenen')}
            />
          </>
        ) : null}
      </View>

      <SectionHeading>{t('Instellingen', 'Settings')}</SectionHeading>
      <SettingsList onOpenFocus={() => setFocusOpen(true)} pomodoro />

      {focusOpen ? (
        <Sheet visible title={FOCUS_TITLE} onClose={() => setFocusOpen(false)}>
          <FocusContent
            starting={false}
            onChoose={(locked) => {
              chooseLock(locked);
              setFocusOpen(false);
            }}
          />
        </Sheet>
      ) : null}
    </View>
  );
}

/** Een tegel van Jij: een tekening, een naam en een regel. */
function Tile({ title, line, art, onPress }: { title: string; line: string; art: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${line}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={styles.tileArt}>{art}</View>
      <Text style={styles.tileTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.hint} numberOfLines={1}>
        {line}
      </Text>
    </Pressable>
  );
}

/**
 * Je grote bouwwerk als kaart: de tekening op een lichtgele tegel, hoever het staat, en een
 * tik om er een te kiezen. Zonder bouwwerk de vraag om er een te kiezen.
 */
function LandmarkTile({ overview, theme, onPress }: { overview: AppStudyOverview; theme: string; onPress: () => void }) {
  const landmark = currentLandmark(overview);
  if (!landmark && !canChooseLandmark(overview)) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={landmark ? t('Kies een ander bouwwerk', 'Choose another landmark') : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.landmark, pressed && styles.pressed]}
    >
      <View style={styles.landmarkArt}>
        {landmark ? (
          <LandmarkImage landmark={landmark} look={{ theme, night: false }} width={70} crane />
        ) : (
          <BuildingImage building="bib" progress={0.4} width={56} />
        )}
      </View>
      <View style={styles.flex}>
        <Text style={styles.cardKicker}>{LANDMARK_TITLE}</Text>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {landmark ? buildingName(landmark.key) : t('Bouw iets groots', 'Build something big')}
        </Text>
        {landmark ? (
          <>
            <ProgressBar share={landmarkProgress(landmark)} />
            <Text style={styles.hint}>{landmarkLine(landmark)}</Text>
          </>
        ) : (
          <Text style={styles.hint}>{t('Kies er een om naartoe te studeren', 'Choose one to study towards')}</Text>
        )}
      </View>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

/** Wat je bouwde als strook met de tekeningen, nieuwste eerst; een ruïne draagt "Ruimen". */
function BuildStrip({ city, theme, onPick }: { city: AppStudyCity; theme: string; onPick: (id: string) => void }) {
  // In de kamer Leuven ligt de strook in de pager van Studies.
  const lock = usePagerLock();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} style={styles.stripFrame} {...lock}>
      {[...city.builds]
        .reverse()
        .slice(0, STRIP_BUILDS)
        .map((build) => (
          <Pressable
            key={build.id}
            accessibilityRole="button"
            accessibilityLabel={`${buildingName(build.building)}, ${formatSpan(build.seconds)}${build.completed ? '' : t(', ingestort', ', collapsed')}`}
            onPress={() => onPick(build.id)}
            style={({ pressed }) => [styles.stripItem, pressed && styles.pressed]}
          >
            <View style={styles.stripArt}>
              <BuildingImage building={build.building} progress={buildProgress(build)} ruin={!build.completed} look={{ theme, night: false }} width={64} />
              {build.completed ? null : (
                <View style={styles.ruinChip}>
                  <Text style={styles.ruinText}>{t(`Ruimen · ${STUDY_RUIN_CLEAR_PRICE}`, `Clear · ${STUDY_RUIN_CLEAR_PRICE}`)}</Text>
                </View>
              )}
            </View>
            <Text style={styles.stripName} numberOfLines={1}>
              {buildingName(build.building)}
            </Text>
            <Text style={styles.stripTime}>{formatSpan(build.seconds)}</Text>
          </Pressable>
        ))}
    </ScrollView>
  );
}

/**
 * Wat er bij je gebouwen staat: wat groepsgenoten achterlieten, en de haan of de uil op je
 * nieuwste gebouw als jij die in een groep bent. Enkel in de lopende periode.
 */
function buildIslandFigures(city: AppStudyCity, plots: ReturnType<typeof plotsOf>, overview: AppStudyOverview | null): IslandFigure[] {
  const keys = plots.map((plot) => plot.key);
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
      <Text style={styles.cardTitle}>{t('Je cijfers', 'Your numbers')}</Text>
      <View style={styles.stats}>
        <Stat label={t('Vandaag', 'Today')} value={formatSpan(overview.todaySeconds)} />
        <Stat label={t('Deze week', 'This week')} value={formatSpan(overview.weekSeconds)} />
        <Stat label={t('Op rij', 'Streak')} value={`${overview.streak} ${overview.streak === 1 ? t('dag', 'day') : t('dagen', 'days')}`} />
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
              <Text style={[styles.dayLabel, index === today && styles.dayToday]} numberOfLines={1} adjustsFontSizeToFit>
                {exam ? t('examen', 'exam') : free ? t('vrij', 'off') : label}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={styles.goals}>
        <Goal label={t('Doel vandaag', 'Goal today')} seconds={overview.todaySeconds} minutes={overview.dailyGoalMinutes} />
        {overview.weeklyGoalMinutes ? <Goal label={t('Doel deze week', 'Goal this week')} seconds={overview.weekSeconds} minutes={overview.weeklyGoalMinutes} /> : null}
      </View>
      <Pressable accessibilityRole="button" onPress={onGoals} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <Text style={styles.rowTitle}>{t('Doelen en vrije dagen', 'Goals and days off')}</Text>
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onStats} style={({ pressed }) => [styles.row, styles.rowLine, pressed && styles.pressed]}>
        <Text style={styles.rowTitle}>{t('Statistieken', 'Statistics')}</Text>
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
        <Text style={styles.hint}>{seconds >= minutes * 60 ? t('Gehaald', 'Reached') : t(`${formatSpan(seconds)} van ${goal}`, `${formatSpan(seconds)} of ${goal}`)}</Text>
      </View>
      <ProgressBar share={seconds / (minutes * 60)} />
    </View>
  );
}

/**
 * Wat je aantikte op je eiland of in de strook (december 2026): wanneer je het bouwde, aan
 * welk vak en hoelang die keer duurde. Zo is je stad ook je blokdagboek. Een ruïne ruim je hier.
 */
function PlotCard({
  build,
  landmark,
  theme,
  onClose,
  onCleared,
}: {
  build: AppStudyBuild | null;
  landmark: AppStudyLandmark | null;
  theme: string;
  onClose: () => void;
  onCleared: () => void;
}) {
  const [clearing, setClearing] = useState(false);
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
    <Card style={styles.plotCard}>
      {build ? (
        <BuildingImage building={build.building} progress={buildProgress(build)} ruin={!build.completed} look={{ theme, night: false }} width={64} />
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
              {build.subject ? t(`${formatSpan(build.seconds)} aan ${build.subject}`, `${formatSpan(build.seconds)} on ${build.subject}`) : formatSpan(build.seconds)}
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
    </Card>
  );
}

/** Je laatste twintig gebouwen van deze periode als lijst, nieuwste eerst. */
function Builds({ city, theme, onPick }: { city: AppStudyCity; theme: string; onPick: (id: string) => void }) {
  return (
    <CardList>
      {[...city.builds]
        .reverse()
        .slice(0, MAX_BUILDS)
        .map((build) => (
          <Pressable key={build.id} accessibilityRole="button" onPress={() => onPick(build.id)} style={({ pressed }) => [styles.build, pressed && styles.pressed]}>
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
              <Text style={styles.buildTime}>{formatSpan(build.seconds)}</Text>
              {build.coins > 0 ? <Coins amount={build.coins} prefix="+" color={COLORS.body} /> : null}
            </View>
          </Pressable>
        ))}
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
  root: { gap: SPACING.md },
  stale: { opacity: 0.45 },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  hint: { ...TYPE.small, color: COLORS.muted },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  cardKicker: { ...TYPE.small, fontSize: 12, fontFamily: FONTS.semibold, color: COLORS.muted },
  subjectsTitle: { marginBottom: SPACING.sm },
  island: { alignItems: 'center', padding: SPACING.md, paddingTop: SPACING.xl + SPACING.sm, borderRadius: 26, backgroundColor: COLORS.paper2 },
  islandNight: { backgroundColor: COLORS.band },
  /** Op kerstdag een winterlucht, waar de sneeuw tegen te zien is. */
  islandChristmas: { backgroundColor: PIXEL.tiles.sky },
  islandScope: { position: 'absolute', top: SPACING.sm, left: SPACING.sm },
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
  landmark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: 20,
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  landmarkArt: { width: 84, height: 84, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 6, borderRadius: 16, backgroundColor: COLORS.paper2, overflow: 'hidden' },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: SPACING.xs },
  allLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  allText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  stripFrame: { marginHorizontal: -SPACING.lg, flexGrow: 0 },
  strip: { gap: SPACING.sm, paddingHorizontal: SPACING.lg, paddingBottom: SPACING.sm },
  stripItem: { width: 104, alignItems: 'center', padding: SPACING.sm, borderRadius: 18, backgroundColor: COLORS.raised, ...CARD_SHADOW },
  stripArt: { height: 76, justifyContent: 'flex-end', alignItems: 'center' },
  stripName: { fontFamily: FONTS.semibold, fontSize: 12.5, color: COLORS.ink, marginTop: 4, maxWidth: '100%' },
  stripTime: { ...TYPE.small, fontSize: 12, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  ruinChip: { position: 'absolute', top: 0, alignSelf: 'center', paddingHorizontal: 7, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: COLORS.selected },
  ruinText: { fontFamily: FONTS.semibold, fontSize: 10.5, color: COLORS.onSelectedAccent },
  profile: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginTop: SPACING.xs },
  profileName: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.4, color: COLORS.strong },
  coins: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.pill, backgroundColor: COLORS.raised, ...CARD_SHADOW },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  tile: { flexBasis: '46%', flexGrow: 1, padding: 14, gap: 2, borderRadius: 20, backgroundColor: COLORS.raised, ...CARD_SHADOW },
  tileArt: { height: 58, justifyContent: 'center', marginBottom: 4 },
  tileTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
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
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  plotCard: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  clear: { marginTop: SPACING.sm, alignSelf: 'flex-start' },
  plotLine: { ...TYPE.body, color: COLORS.ink },
  bar: { flexDirection: 'row', gap: 3, height: 14, marginBottom: SPACING.sm },
  subject: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 30 },
  dot: { width: 12, height: 12, borderRadius: 3 },
  subjectName: { ...TYPE.body, flex: 1, color: COLORS.ink },
  build: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm },
  buildName: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  right: { alignItems: 'flex-end', gap: 2 },
  buildTime: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body, fontVariant: ['tabular-nums'] },
});
