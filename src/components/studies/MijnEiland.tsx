import { useIsFocused } from 'expo-router';
import { ArrowLeftRight, Maximize2, Trash2, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import {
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
import {
  clearStudyRuin,
  demolishStudyBuild,
  fetchStudyCity,
  fetchStudyCollection,
  findStudyVisitor,
  removeStudyNote,
  swapStudyBuilds,
} from '../../api/endpoints';
import { messageFor, useKeptData, useResource } from '../../api/useResource';
import { buildingName, buildingSpan, landmarkLine, landmarkProgress } from '../../blokken/buildings';
import { skyColor, useDarkness } from '../../blokken/daylight';
import { useFestivity } from '../../blokken/feest';
import { useStudyOverview } from '../../blokken/keepAlive';
import { isChristmas, themeToday } from '../../blokken/kerst';
import { markVisitsSeen, useNewVisits } from '../../blokken/seenVisits';
import { lookAt } from '../../blokken/sprites';
import { useStrollers, type Stroller } from '../../blokken/stroll';
import { formatSpan } from '../../format';
import { IS_EN, t } from '../../i18n';
import { useScreenSize } from '../../layout';
import { useTabRouter } from '../../navigation';
import { useApp } from '../../state/app';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, PIXEL, SPACING, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { Card, CardList, ErrorState, Loading, StaleNotice } from '../ui';
import { CARD_SHADOW } from '../HomeSection';
import { VisitorSheet } from './BlokBezoeker';
import { noteFigures, NoteRow, sharedGroupId } from './BlokBezoek';
import { shopErrorText } from './BlokDoelen';
import { Island, type IslandFigure, type IslandPerson } from './BlokEiland';
import { PERIODS, PeriodStepper, PeriodSwipe, rangeText } from './BlokPeriode';
import { OwnRuin, ruinProgress } from './BlokPuin';
import { myBirds } from './BlokVogels';
import { buildProgress, BuildingImage, Coins, LandmarkImage, plotsOf, ProgressBar, Segments } from './blokArt';
import { EilandViewer } from './EilandViewer';

/** Meer percelen worden te klein om nog iets te zien; dan staan de nieuwste er. */
const MAX_PLOTS = 120;
const FEW_BUILDS = 4;
/** Zoveel vrienden lopen er hoogstens tegelijk over je eiland. */
const FRIENDS_OUT = 3;
const NOBODY: Stroller[] = [];
const MAX_BUILDS = 20;

const WHEN = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', {
  timeZone: 'Europe/Brussels',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** Welke periode er open staat. */
export type MyIslandView = { period: AppStudyCityPeriod; back: number };

/**
 * Je eiland in een periode, voor Mijn Leuven en voor zijn eigen pagina (`mijn-eiland.tsx`), allebei met
 * hetzelfde overzicht. Tot 29 december 2026 stond alles samen op Mijn Leuven.
 */
export function useMyIsland({ period, back }: MyIslandView) {
  const collection = useResource('studeren-verzameling', fetchStudyCollection);
  const resource = useResource('studeren-stad', () => fetchStudyCity(period, back), `${period}:${back}`);
  const { viewer } = useApp();
  const you = useStudyOverview(viewer?.id);
  // Bij een andere dag blijft je vorige eiland gedimd staan tot het nieuwe er is.
  const { data: city, stale } = useKeptData(resource.data, 'mij');
  const { reload: reloadCity } = resource;
  const { reload: reloadCollection } = collection;
  const { reload: reloadOverview } = you;
  /** Na iets dat je bakstenen, je verzameling of je eiland raakt. */
  const reloadAll = useCallback(() => {
    void reloadCity();
    void reloadCollection();
    void reloadOverview();
  }, [reloadCity, reloadCollection, reloadOverview]);
  return { resource, collection, you, overview: you.data, city, stale, reloadCity, reloadAll };
}

export type MyIsland = ReturnType<typeof useMyIsland>;

/** Wat een melding meteen opent: de bezoekjes, of een gebouw op het grote eiland. */
export type IslandTarget = 'visits' | { build: string };

/** Waar we iets zoeken dat deze week niet op je eiland staat. */
const SEEK: AppStudyCityPeriod[] = ['week', 'maand', 'jaar'];
/** iOS toont geen venster zolang het scherm zelf nog binnenschuift. */
const SETTLE_MS = 500;

/**
 * De periode, je tijd en je eiland. `onOpen`: een tik opent de pagina van je eiland (op Mijn Leuven); zonder
 * opent een tik het over het hele scherm, om in te zoomen en een gebouw aan te tikken.
 */
export function MyIslandSection({
  mine,
  view,
  onView,
  onOpen,
  target = null,
}: {
  mine: MyIsland;
  view: MyIslandView;
  onView: (view: MyIslandView) => void;
  onOpen?: () => void;
  /** Opent één keer, zodra het eiland vers binnen is. */
  target?: IslandTarget | null;
}) {
  const { resource, overview, city, stale, reloadCity, reloadAll } = mine;
  const { period, back } = view;
  const { width } = useScreenSize();
  const [find, setFind] = useState<AppStudyVisitorFind | null>(null);
  // Het eiland over het hele scherm, en het gebouw dat je daar aantikte.
  const [zoomed, setZoomed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  // Het gebouw dat je verplaatst: de volgende tik kiest waarmee het van plaats wisselt.
  const [moving, setMoving] = useState<string | null>(null);
  const [swapping, setSwapping] = useState(false);
  const festivity = useFestivity();
  const dusk = useDarkness();
  const setBack = (next: number) => onView({ period, back: next });

  const meet = useCallback(
    (key: AppStudyVisitorKey) => {
      findStudyVisitor(key)
        .then((result) => {
          setFind(result);
          reloadAll();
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
    [reloadAll, reloadCity],
  );

  const theme = themeToday(overview?.theme);
  const islandPlots = useMemo(() => {
    if (!city) return [];
    const builds = city.builds.slice(-MAX_PLOTS);
    // Elke kar puin die iemand nam, maakt de ruïne kleiner.
    return plotsOf(builds).map((plot, index) =>
      builds[index].ruin ? { ...plot, progress: ruinProgress(plot.building, builds[index].seconds, builds[index].ruin) } : plot,
    );
  }, [city]);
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

  const notes = city?.notes?.length ?? 0;
  const fresh = useNewVisits(city?.notes);
  // De bezoekjes in een blad, met welke er nieuw waren toen je het opende: vanaf dan zijn ze gezien.
  const [visits, setVisits] = useState<ReadonlySet<string> | null>(null);
  const openVisits = () => {
    setVisits(new Set(fresh.map((note) => note.id)));
    markVisitsSeen(city?.notes ?? []);
  };

  const seeking = useRef(target);
  const { settled } = resource;
  const seek = () => {
    const wanted = seeking.current;
    if (!wanted || !city) return;
    const there = wanted === 'visits' ? notes > 0 : city.builds.some((build) => build.id === wanted.build);
    // Staat het er deze week niet op, dan deze maand, dan dit jaar; en anders (het laatste puin is weg) gewoon je eiland.
    const wider = there ? undefined : SEEK[SEEK.indexOf(period) + 1];
    if (wider) return onView({ period: wider, back: 0 });
    seeking.current = null;
    if (!there) return onView({ period: 'week', back: 0 });
    if (wanted === 'visits') return openVisits();
    setPicked(wanted.build);
    setZoomed(true);
  };
  const latestSeek = useRef(seek);
  useEffect(() => {
    latestSeek.current = seek;
  });
  // Pas op een vers antwoord: het bezoekje van de melding staat nog niet in wat het toestel bewaarde.
  useEffect(() => {
    if (!seeking.current || !settled || stale) return;
    const timer = setTimeout(() => latestSeek.current(), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [settled, stale, period]);

  return (
    <>
      <Segments
        value={period}
        options={PERIODS}
        onChange={(next) => onView({ period: next, back: 0 })}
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
          <View>
            <Pressable
              accessibilityRole="button"
              accessibilityHint={
                onOpen ? t('Toont wat er op je eiland staat', 'Shows what is on your island') : t('Opent je eiland over het hele scherm', 'Opens your island full screen')
              }
              onPress={onOpen ?? (() => setZoomed(true))}
              style={[
                styles.island,
                // Op kerstdag een winterlucht, waar de sneeuw tegen te zien is; 's avonds gaat ze onder.
                { backgroundColor: skyColor(!IS_DARK && isChristmas() ? PIXEL.tiles.sky : COLORS.paper2, COLORS.band, dusk) },
                stale && styles.stale,
              ]}
            >
              {renderIsland(Math.min(width - SPACING.lg * 2 - SPACING.md * 2, 520), !zoomed)}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Je eiland over het hele scherm', 'Your island full screen')}
              onPress={() => setZoomed(true)}
              hitSlop={10}
              style={({ pressed }) => [styles.zoomBadge, pressed && styles.pressed]}
            >
              <Maximize2 color={COLORS.strong} size={16} />
            </Pressable>
            {/* Puin ruim je op het grote eiland, wat iemand achterliet lees je in een blad. */}
            {ruins > 0 ? (
              <Pill
                side="left"
                label={ruins === 1 ? t('Puin', 'Rubble') : t(`${ruins} ruïnes`, `${ruins} ruins`)}
                onPress={() => setZoomed(true)}
              />
            ) : null}
            {onOpen && notes > 0 ? (
              <Pill
                side="right"
                label={
                  fresh.length > 0
                    ? fresh.length === 1
                      ? t('1 nieuw bezoekje', '1 new visit')
                      : t(`${fresh.length} nieuwe bezoekjes`, `${fresh.length} new visits`)
                    : notes === 1
                      ? t('1 bezoekje', '1 visit')
                      : t(`${notes} bezoekjes`, `${notes} visits`)
                }
                fresh={fresh.length > 0}
                onPress={openVisits}
              />
            ) : null}
          </View>
          {city.builds.length === 0 && !city.landmarks?.length ? (
            <Text style={styles.hint}>{t('Hier staat nog niets. Werk in Blokken een gebouw af.', 'Nothing here yet. Finish a building under Studying.')}</Text>
          ) : city.builds.length > MAX_PLOTS ? (
            <Text style={styles.hint}>{t(`Je laatste ${MAX_PLOTS} gebouwen staan erop.`, `Your last ${MAX_PLOTS} buildings are shown.`)}</Text>
          ) : null}
        </>
      )}

      {find ? <VisitorSheet find={find} onClose={() => setFind(null)} /> : null}
      <Sheet visible={visits !== null && notes > 0} title={t('Op bezoek geweest', 'Visitors')} onClose={() => setVisits(null)}>
        {city ? <VisitList city={city} overview={overview} fresh={visits} onLeave={() => setVisits(null)} onRemoved={() => void resource.reload()} /> : null}
      </Sheet>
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
                onMove={
                  city.builds.length > 1
                    ? () => {
                        setMoving(picked);
                        setPicked(null);
                      }
                    : undefined
                }
                onCleared={() => {
                  setPicked(null);
                  reloadAll();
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
    </>
  );
}

/** Wie er op bezoek kwam en wat die achterliet, het nieuwste eerst: in een blad op Mijn Leuven, en op de pagina van je eiland. */
export function VisitList({
  city,
  overview,
  fresh = null,
  onLeave,
  onRemoved,
}: {
  city: AppStudyCity;
  overview: AppStudyOverview | null;
  /** Welke je nog niet zag. */
  fresh?: ReadonlySet<string> | null;
  /** Je gaat naar iemands eiland: een blad sluit dan eerst. */
  onLeave?: () => void;
  onRemoved: () => void;
}) {
  const router = useTabRouter();
  return (
    <CardList>
      {[...(city.notes ?? [])].reverse().map((note) => {
        const groupId = sharedGroupId(overview, note.from.userId);
        const built = city.builds.find((build) => build.id === note.buildId);
        return (
          <NoteRow
            key={note.id}
            note={note}
            building={built ? buildingName(built.building) : null}
            fresh={fresh?.has(note.id)}
            onVisit={
              groupId
                ? () => {
                    onLeave?.();
                    router.push(`/bezoek/${note.from.userId}?groep=${encodeURIComponent(groupId)}`);
                  }
                : undefined
            }
            onRemove={note.removable ? () => removeNote(note, onRemoved) : undefined}
          />
        );
      })}
    </CardList>
  );
}

/**
 * Een klein woord op het eiland zelf: er ligt puin, of er kwam iemand op bezoek. Is er iets nieuws bij (`fresh`), dan
 * is het geel en groter.
 */
function Pill({ side, label, fresh = false, onPress }: { side: 'left' | 'right'; label: string; fresh?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => [styles.pill, side === 'left' ? styles.pillLeft : styles.pillRight, fresh && styles.pillFresh, pressed && styles.pressed]}
    >
      <Text style={[styles.pillText, fresh && styles.pillTextFresh]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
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

export function removeNote(note: AppStudyNote, done: () => void) {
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
 * Wat je aantikte op je eiland (december 2026): wanneer je het bouwde, aan welk vak en
 * hoelang die keer duurde. Zo is je stad ook je blokdagboek.
 */
function PlotCard({
  build,
  landmark,
  theme,
  onClose,
  onMove,
  onCleared,
}: {
  build: AppStudyBuild | null;
  landmark: AppStudyLandmark | null;
  theme: string;
  onClose: () => void;
  /** Van plaats wisselen; ontbreekt als er niets is om mee te wisselen. */
  onMove?: () => void;
  /** Het staat er niet meer: afgebroken, of de ruïne geruimd. */
  onCleared: () => void;
}) {
  const [clearing, setClearing] = useState(false);
  const [busy, setBusy] = useState(false);
  const failed = (error: unknown) =>
    Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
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
  const clear = (price: number) => {
    if (!build) return;
    Alert.alert(
      t(`${name} ruimen?`, `Clear ${name}?`),
      t(
        `De ruïne verdwijnt van je eiland voor ${price} bakstenen. Je tijd blijft meetellen.`,
        `The ruin disappears from your island for ${price} bricks. Your time still counts.`,
      ),
      [
        { text: t('Laten staan', 'Keep it'), style: 'cancel' },
        {
          text: t('Ruimen', 'Clear'),
          onPress: () => {
            setClearing(true);
            clearStudyRuin(build.id, price)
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
            progress={build.ruin ? ruinProgress(build.building, build.seconds, build.ruin) : buildProgress(build)}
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
              {build.ruin ? <OwnRuin ruin={build.ruin} busy={clearing} onClear={clear} /> : null}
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
            <PlotAction icon={Trash2} label={t('Afbreken', 'Demolish')} disabled={busy} onPress={demolish} />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

/** Een kleine knop onder een gebouw dat je aantikte: een icoon met één woord. */
function PlotAction({
  icon: Icon,
  label,
  disabled,
  onPress,
}: {
  icon: typeof Trash2;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8 }}
      style={({ pressed }) => [styles.plotAction, (pressed || disabled) && styles.pressed]}
    >
      <Icon color={COLORS.strong} size={14} />
      <Text style={styles.plotActionText} numberOfLines={1}>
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

/** Je laatste gebouwen van deze periode, nieuwste eerst: vier, en op vraag de laatste twintig. */
export function Builds({ city, theme }: { city: AppStudyCity; theme: string }) {
  const [all, setAll] = useState(false);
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
        <Pressable accessibilityRole="button" onPress={() => setAll((current) => !current)} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
          <Text style={styles.moreText}>{all ? t('Toon minder', 'Show less') : t(`Toon de laatste ${total}`, `Show the last ${total}`)}</Text>
        </Pressable>
      ) : null}
    </CardList>
  );
}

const styles = StyleSheet.create({
  stale: { opacity: 0.45 },
  more: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    backgroundColor: COLORS.wash,
  },
  plotActionText: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.strong },
  plotLine: { ...TYPE.body, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  build: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm },
  flex: { flex: 1 },
  buildName: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  right: { alignItems: 'flex-end', gap: 2 },
  buildTime: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body, fontVariant: ['tabular-nums'] },
  pill: {
    position: 'absolute',
    bottom: SPACING.sm,
    height: 28,
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
  },
  pillLeft: { left: SPACING.sm },
  pillRight: { right: SPACING.sm },
  pillText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },
  pillFresh: { height: 38, paddingHorizontal: 16, borderRadius: 19, backgroundColor: COLORS.yellow, ...CARD_SHADOW },
  pillTextFresh: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.onYellow },
});
