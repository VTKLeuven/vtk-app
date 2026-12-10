import { useFocusEffect } from 'expo-router';
import { Check, ChevronRight, MapPin, Settings, TrainFront } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBusLineColor } from '../api/contract';
import { formatTime } from '../format';
import { alertHereDenied, askHere, useHere } from '../here';
import { useTabRouter } from '../navigation';
import { addDays } from '../planning/grid';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TRAIN_KIND, TYPE } from '../theme/tokens';
import {
  chooseOnce,
  currentTrip,
  currentWeekend,
  DAY_NAMES_LONG,
  fetchStations,
  cachedTrains,
  fetchTrains,
  isLeuvenStation,
  placeLabel,
  placeStations,
  recentStations,
  searchKey,
  stationForWeek,
  updateTrainPrefs,
  useTrainPrefs,
  type Station,
  type Train,
  type TrainPrefs,
  type Trip,
} from '../trains';
import {
  busLegs,
  currentTime,
  usePinnedTrip,
  CAMPUS_ARENBERG,
  homePlaceFor,
  moveHomePlace,
  setHomePlace,
  setFromHere,
  setLeuvenPlace,
  updateBusPrefs,
  useBusPrefs,
  useStationWithCoords,
  type BusPlace,
} from '../bus';
import { BusPlaceSheet } from './BusPlaceSheet';
import { BusTripCard, PinnedCard } from './BusTripCard';
import { HomePlaceSheet } from './HomePlaceSheet';
import { CARD_SHADOW } from './HomeSection';
import { Sheet } from './planning/PlanningSheets';
import { SearchField } from './SearchField';
import { t } from '../i18n';

/** Zo vaak vernieuwen de treinen zolang Home open staat: de vertragingen veranderen. */
const REFRESH_MS = 60_000;
/** Meer dan er getoond worden (`SHOWN` in `BusTripCard`): een trein waarvoor je de bus al mist, valt weg. */
const COUNT = 8;

/** Een tik per minuut, en meteen een wanneer de app terug vooraan komt. */
export function useMinuteTick(): number {
  const [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setTick((n) => n + 1);
      const timer = setInterval(() => setTick((n) => n + 1), REFRESH_MS);
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') setTick((n) => n + 1);
      });
      return () => {
        clearInterval(timer);
        sub.remove();
      };
    }, []),
  );
  return tick;
}

type TrainsState = {
  key: string;
  trains: Train[] | null;
  failed: boolean;
  /** De treinen komen van het toestel: wanneer ze het laatst opgehaald werden. */
  savedAt: number | null;
};

/**
 * De treinen van de rit, elke minuut opnieuw (via de cache van vtk.be, en anders van
 * iRail zelf). Tot het eerste antwoord, en wanneer het niet lukt, staan de treinen die
 * het laatst op het toestel bewaard werden er, zolang ze nog niet weg zijn.
 */
function useTrains(trip: Trip | null, tick: number, count = COUNT): TrainsState & { retry: () => void } {
  const [state, setState] = useState<TrainsState>({ key: '', trains: null, failed: false, savedAt: null });
  const [attempt, setAttempt] = useState(0);
  const key = trip ? `${trip.from.id}>${trip.to.id}` : '';
  const from = trip?.from;
  const to = trip?.to;
  useEffect(() => {
    if (!from || !to) return;
    let live = true;
    const at = `${from.id}>${to.id}`;
    fetchTrains(from, to, count).then(
      (trains) => live && setState({ key: at, trains, failed: false, savedAt: null }),
      () => {
        if (!live) return;
        const kept = cachedTrains(from, to, count);
        setState({ key: at, trains: kept?.trains ?? null, failed: true, savedAt: kept?.savedAt ?? null });
      },
    );
    return () => {
      live = false;
    };
    // `tick` vraagt elke minuut opnieuw, `attempt` wanneer je op Opnieuw tikt.
  }, [from, to, tick, attempt, count]);
  const retry = useCallback(() => {
    setState((current) => ({ ...current, failed: false }));
    setAttempt((n) => n + 1);
  }, []);
  if (state.key === key) return { ...state, retry };
  // Een rit naar een ander station toont niet de treinen van het vorige; wel wat het toestel nog weet.
  const kept = from && to ? cachedTrains(from, to, count) : null;
  return { key, trains: kept?.trains ?? null, failed: false, savedAt: null, retry };
}

/** De rit van nu met haar treinen en de bus erbij. `full` is `null` buiten je vensters of zonder station. */
function useHomeTrains(count = COUNT) {
  const prefs = useTrainPrefs();
  const tick = useMinuteTick();
  // Opnieuw bij elke render, en de tik rendert elke minuut: zo verschijnt de
  // kaart om 6:00 en gaat ze om 22:00 weg.
  const trip = currentTrip(prefs);
  const full = trip && trip.home ? (trip as Trip) : null;
  const trains = useTrains(full, tick, count);
  // De bus naar en van het station (`src/bus.ts`): het station thuis heeft daarvoor zijn coördinaten nodig.
  const busPrefs = useBusPrefs();
  const homeStation = useStationWithCoords(full?.home ?? null);
  // Naar huis vanaf waar je bent, als je dat koos; enkel op de heenweg.
  const here = useHere(busPrefs.fromHere && full?.direction === 'out', tick);
  const legs = full ? busLegs(full, busPrefs, homeStation ?? full.home, here) : null;
  return { prefs, tick, trip, full, trains, legs };
}

/**
 * Onder "Voor jou" op Home: naar huis op vrijdag, en terug in het weekend
 * (december 2026, vereenvoudigd volgens
 * https://claude.ai/artifact/Df6wG3rinCi5QzLx9iiGLm).
 *
 * - **Binnen je vensters** (standaard vrijdag naar huis, zaterdag en zondag
 *   terug) de volgende vier treinen, even groot, als vertrekbord (tijd, trein,
 *   spoor). Een tik opent de hele reis: wanneer je weg moet, de rit, de melding.
 *   Met een adres komt de bus er vanzelf bij (`BusTripCard`).
 * - **Zonder station** twee vragen op de kaart zelf: waar thuis is (een adres,
 *   het station volgt) en van waar je in Leuven vertrekt. Binnen je vensters
 *   staan ze er meteen; daarbuiten opent een tik op de kaart ze, zolang je
 *   station of je plek in Leuven ontbreekt en je ze nog niet afrondde (`asked`).
 * - **Daarbuiten** één regel, "Waar wil je naartoe?", naar Treinen. Zo staat een
 *   andere rit altijd twee tikken ver, ook op een dinsdag.
 */
export function TrainCard() {
  const router = useTabRouter();
  const { locale } = useApp();
  const { prefs, tick, trip, full, trains, legs } = useHomeTrains();
  const bus = useBusPrefs();
  // Na de eerste vraag blijft de kaart op de tweede staan tot "Klaar". Buiten je
  // vensters opent een tik de vragen zolang je station of je plek in Leuven ontbreekt.
  const [asking, setAsking] = useState<'auto' | 'tap' | null>(null);
  const needsSetup = !prefs.home || (!prefs.asked && !bus.leave && !bus.fromHere);
  // De trein die je neemt, blijft staan: ook buiten je vensters, na het vertrek, en ook
  // een rit uit Treinen. Valt ze samen met de rit van de kaart, dan toont die kaart haar.
  const now = currentTime();
  const pinned = usePinnedTrip(now);
  const pinnedOnCard = pinned && full && pinned.trip.direction === full.direction && pinned.trip.from.id === full.from.id && pinned.trip.to.id === full.to.id;

  if (pinned && !pinnedOnCard) return <PinnedCard pinned={pinned} plan={pinned.plan} now={now} locale={locale} />;
  if (!prefs.show) return null;
  if (asking || (trip && !prefs.home)) {
    return (
      <SetupCard
        byTap={asking === 'tap'}
        onAsked={() => setAsking((current) => current ?? 'auto')}
        onDone={() => setAsking(null)}
      />
    );
  }
  if (!full || !legs) {
    return (
      <TrainSearchRow
        prefs={prefs}
        needsSetup={needsSetup}
        onPress={() => (needsSetup ? setAsking('tap') : router.push({ pathname: '/treinen', params: { kies: '1' } }))}
      />
    );
  }

  return (
    <BusTripCard
      trip={full}
      legs={legs}
      onMore={() => router.push('/treinen')}
      trains={trains.trains}
      trainsFailed={trains.failed}
      trainsSavedAt={trains.savedAt}
      onRetry={trains.retry}
      tick={tick}
      locale={locale}
    />
  );
}

/** Buiten je vensters: één regel naar Treinen. */
function TrainSearchRow({ prefs, needsSetup, onPress }: { prefs: TrainPrefs; needsSetup: boolean; onPress: () => void }) {
  const day = (index: number) => {
    const name = DAY_NAMES_LONG[index];
    return name.charAt(0).toUpperCase() + name.slice(1);
  };
  const hint = needsSetup
    ? prefs.home
      ? t('Tik en geef je kot in voor de bus', 'Tap and enter your room for the bus')
      : t('Tik en geef je thuis en je kot in', 'Tap and enter your home and your room')
    : prefs.out.on
      ? t(`${day(prefs.out.fromDay)} staat hier weer je rit naar huis`, `${day(prefs.out.fromDay)} your trip home shows here again`)
      : prefs.back.on
        ? t(`${day(prefs.back.fromDay)} staat hier je rit terug`, `${day(prefs.back.fromDay)} your trip back shows here`)
        : t('Plan een rit met de trein', 'Plan a train journey');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${needsSetup ? t('Naar huis met de trein?', 'Going home by train?') : t('Waar wil je naartoe met de trein?', 'Where do you want to go by train?')} ${hint}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles.searchRow, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        <TrainFront color={COLORS.onYellow} size={20} />
      </View>
      <View style={styles.headText}>
        <Text style={styles.title}>{needsSetup ? t('Naar huis met de trein?', 'Going home by train?') : t('Waar wil je naartoe?', 'Where to?')}</Text>
        <Text style={styles.sub} numberOfLines={1}>
          {hint}
        </Text>
      </View>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

/**
 * De eerste keer: twee vragen. Waar thuis is (een adres; het dichtste station
 * volgt, en daarmee de bus thuis) en van waar je in Leuven vertrekt (een adres,
 * de campus, of stappen). Geen apart instellingenscherm.
 */
function SetupCard({ byTap, onAsked, onDone }: { byTap: boolean; onAsked: () => void; onDone: () => void }) {
  const prefs = useTrainPrefs();
  const bus = useBusPrefs();
  const [picking, setPicking] = useState<'home' | 'leuven' | null>(null);
  const home = prefs.home;
  const homePlace = homePlaceFor(bus, home);
  const leuven = bus.leave;
  /** Of je de tweede vraag al beantwoordde: een adres, of uitdrukkelijk stappen. */
  const [walk, setWalk] = useState(false);

  const setHome = (station: Station, place: BusPlace | null) => {
    moveHomePlace(home, station);
    updateTrainPrefs({ home: station });
    if (place) setHomePlace(station, place);
    if (place) updateBusPrefs({ on: true });
    setPicking(null);
    onAsked();
  };

  const chips: { key: string; label: string; active: boolean; onPress: () => void }[] = [
    {
      key: 'here',
      label: t('Mijn locatie', 'My location'),
      active: bus.fromHere,
      onPress: () => {
        void askHere().then((ok) => {
          if (ok) {
            setWalk(false);
            setFromHere(true);
          } else alertHereDenied();
        });
      },
    },
    {
      key: 'campus',
      label: t('Campus Arenberg', 'Campus Arenberg'),
      active: !bus.fromHere && leuven?.name === CAMPUS_ARENBERG.name,
      onPress: () => {
        setWalk(false);
        setLeuvenPlace(CAMPUS_ARENBERG);
      },
    },
    {
      key: 'walk',
      label: t('Ik stap naar het station', 'I walk to the station'),
      active: !bus.fromHere && walk && !leuven,
      onPress: () => {
        setWalk(true);
        setLeuvenPlace(null);
      },
    },
  ];
  const ownLeuven = leuven && leuven.name !== CAMPUS_ARENBERG.name ? leuven : null;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <TrainFront color={COLORS.onYellow} size={20} />
        </View>
        <View style={styles.headText}>
          <Text style={styles.title}>{t('Naar huis met de trein?', 'Going home by train?')}</Text>
          <Text style={styles.sub}>
            {t('Twee vragen. De app zoekt zelf je station en de bus.', 'Two questions. The app finds your station and the bus.')}
          </Text>
        </View>
      </View>

      <View style={styles.step}>
        <StepMark done={home !== null} number={1} />
        <View style={styles.stepBody}>
          {home ? (
            <>
              <Text style={styles.stepAsked}>{t('Waar is thuis?', 'Where is home?')}</Text>
              <Text style={styles.stepValue}>{homePlace?.name ?? home.name}</Text>
              <Text style={styles.stepHint}>{t(`Station ${home.name}`, `${home.name} station`)}</Text>
            </>
          ) : (
            <>
              <Text style={styles.stepQuestion}>{t('Waar is thuis?', 'Where is home?')}</Text>
              <FieldButton
                label={t('Je adres, of enkel je gemeente', 'Your address, or just your town')}
                onPress={() => setPicking('home')}
              />
            </>
          )}
        </View>
        {home ? (
          <Pressable accessibilityRole="button" onPress={() => setPicking('home')} hitSlop={6} style={({ pressed }) => [styles.stepEdit, pressed && styles.pressed]}>
            <Text style={styles.changeText}>{t('Wijzig', 'Change')}</Text>
          </Pressable>
        ) : null}
      </View>

      {home ? (
        <View style={styles.step}>
          <StepMark done={leuven !== null || walk || bus.fromHere} number={2} />
          <View style={styles.stepBody}>
            <Text style={styles.stepQuestion}>{t('Van waar vertrek je in Leuven?', 'Where do you leave from in Leuven?')}</Text>
            <FieldButton
              label={ownLeuven ? ownLeuven.name : t('Je kot, bv. Naamsestraat 80', 'Your room, e.g. Naamsestraat 80')}
              filled={ownLeuven !== null && !bus.fromHere}
              onPress={() => setPicking('leuven')}
            />
            <View style={styles.chipsInline}>
              {chips.map((chip) => (
                <Pressable
                  key={chip.key}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: chip.active }}
                  onPress={chip.onPress}
                  style={({ pressed }) => [styles.chip, chip.active && styles.chipActive, pressed && styles.pressed]}
                >
                  {chip.active ? <Check color={COLORS.onSelected} size={14} /> : null}
                  <Text style={[styles.chipLabel, chip.active && styles.chipLabelActive]}>{chip.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      ) : null}

      <View style={styles.askRow}>
        {home ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              updateTrainPrefs({ asked: true });
              onDone();
            }}
            style={({ pressed }) => [styles.askButton, pressed && styles.pressed]}
          >
            <Text style={styles.askButtonText}>{t('Klaar', 'Done')}</Text>
          </Pressable>
        ) : byTap ? (
          <Pressable accessibilityRole="button" onPress={onDone} hitSlop={8} style={({ pressed }) => [styles.askLater, pressed && styles.pressed]}>
            <Text style={styles.askLaterText}>{t('Later', 'Later')}</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('Je zet hem terug aan onder Meer, Treinen', 'Turn it back on under More, Trains')}
          onPress={() => {
            onDone();
            updateTrainPrefs({ show: false, asked: true });
          }}
          hitSlop={8}
          style={({ pressed }) => [styles.askLater, pressed && styles.pressed]}
        >
          <Text style={styles.askLaterText}>{t('Niet tonen', 'Hide')}</Text>
        </Pressable>
      </View>
      <Text style={styles.setupNote}>
        {t(
          'Op vrijdag staan hier dan je treinen naar huis, in het weekend die terug. Anders kiezen kan later.',
          'On Friday your trains home show up here, at the weekend the ones back. You can change this later.',
        )}
      </Text>

      <HomePlaceSheet
        visible={picking === 'home'}
        title={t('Waar is thuis?', 'Where is home?')}
        place={homePlace}
        station={home}
        onAddress={(place, station) => setHome(station, place)}
        onStation={(station) => setHome(station, null)}
        onClose={() => setPicking(null)}
      />
      <BusPlaceSheet
        visible={picking === 'leuven'}
        title={t('Van waar vertrek je in Leuven?', 'Where do you leave from in Leuven?')}
        current={leuven}
        allowNone
        noneLabel={t('Ik stap naar het station', 'I walk to the station')}
        onPick={(place) => {
          setWalk(place === null);
          setLeuvenPlace(place);
          setPicking(null);
        }}
        onClose={() => setPicking(null)}
      />
    </View>
  );
}

function StepMark({ done, number }: { done: boolean; number: number }) {
  return (
    <View style={[styles.stepMark, done ? styles.stepMarkDone : styles.stepMarkOpen]}>
      {done ? <Check color={COLORS.surface} size={14} /> : <Text style={styles.stepNumber}>{number}</Text>}
    </View>
  );
}

/** Ziet eruit als een invoerveld en opent een blad om te zoeken. */
function FieldButton({ label, filled = false, onPress }: { label: string; filled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.field, pressed && styles.pressed]}>
      <MapPin color={COLORS.muted} size={18} />
      <Text style={[styles.fieldText, filled && styles.fieldTextFilled]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Dit weekend ergens anders naartoe (of vandaan): vanaf de pil op de kaart
 * (scherm 3 uit https://claude.ai/artifact/Df6wG3rinCi5QzLx9iiGLm). Bovenaan je
 * plekken als keuzelijst, daaronder elk station. Wat niet je gewone regeling is,
 * geldt tot het weekend voorbij is; daarna is het weer zoals gewoonlijk.
 */
export function WeekendSheet({
  visible,
  current,
  direction,
  onClose,
  onSettings,
}: {
  visible: boolean;
  current: Station;
  direction: 'out' | 'back';
  onClose: () => void;
  /**
   * De drie puntjes op de kaart openen dit blad (9 december 2026): je plek kiezen, en
   * hieronder de weg naar de instellingen. Zo hoeft de plek niet als pil in de kop.
   */
  onSettings?: () => void;
}) {
  const prefs = useTrainPrefs();
  const weekend = currentWeekend(prefs);
  const usual = stationForWeek(prefs, weekend);
  const next = stationForWeek(prefs, addDays(weekend, 7));
  const [query, setQuery] = useState('');
  const { results, failed } = useStationResults(query, visible);
  const places = placeStations(prefs);
  const recent = recentStations()
    .filter((station) => !isLeuvenStation(station) && !places.some((place) => place.id === station.id))
    .slice(0, 4);

  const pick = (station: Station) => {
    setQuery('');
    chooseOnce(usual && station.id === usual.id ? null : station);
    onClose();
  };
  const hintOf = (station: Station) => {
    if (usual?.id === station.id) {
      return places.length > 1
        ? t(`${station.name} · om de week, nu aan de beurt`, `${station.name} · alternate weeks, this one`)
        : t(`${station.name} · zoals elke week`, `${station.name} · as every week`);
    }
    return next?.id === station.id
      ? t(`${station.name} · om de week, volgend weekend weer`, `${station.name} · alternate weeks, next weekend again`)
      : station.name;
  };
  const elsewhere = !places.some((place) => place.id === current.id);

  return (
    <Sheet
      visible={visible}
      title={direction === 'out' ? t('Dit weekend naar', 'This weekend to') : t('Dit weekend van', 'This weekend from')}
      onClose={onClose}
    >
      <View style={styles.results} accessibilityRole="radiogroup">
        {places.map((station, i) => {
          const active = current.id === station.id;
          return (
            <Pressable
              key={station.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => pick(station)}
              style={({ pressed }) => [styles.result, i > 0 && styles.resultLine, pressed && styles.resultPressed]}
            >
              <View style={styles.headText}>
                <Text style={styles.resultText}>{placeLabel(prefs, station)}</Text>
                <Text style={styles.sub}>{hintOf(station)}</Text>
              </View>
              <View style={[styles.radio, active && styles.radioOn]}>{active ? <Check color={COLORS.onSelected} size={14} /> : null}</View>
            </Pressable>
          );
        })}
        {elsewhere ? (
          <View style={[styles.result, styles.resultLine]} accessibilityRole="radio" accessibilityState={{ selected: true }}>
            <View style={styles.headText}>
              <Text style={styles.resultText}>{current.name}</Text>
              <Text style={styles.sub}>{t('Enkel dit weekend', 'Just this weekend')}</Text>
            </View>
            <View style={[styles.radio, styles.radioOn]}>
              <Check color={COLORS.onSelected} size={14} />
            </View>
          </View>
        ) : null}
      </View>
      {onSettings ? (
        <View style={styles.results}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Instellingen van naar huis', 'Going home settings')}
            onPress={() => {
              onClose();
              onSettings();
            }}
            style={({ pressed }) => [styles.result, pressed && styles.resultPressed]}
          >
            <Settings color={COLORS.strong} size={18} />
            <Text style={[styles.resultText, styles.settingsText]}>{t('Instellingen', 'Settings')}</Text>
            <ChevronRight color={COLORS.muted} size={18} />
          </Pressable>
        </View>
      ) : null}
      <Text style={styles.sheetSection}>{t('ERGENS ANDERS, ENKEL DIT WEEKEND', 'SOMEWHERE ELSE, JUST THIS WEEKEND')}</Text>
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={t('Zoek een station', 'Search a station')}
        label={t('Zoek een station', 'Search a station')}
        style={styles.search}
      />
      {failed ? (
        <Text style={styles.statusText}>
          {t('De stations konden niet geladen worden. Probeer later opnieuw.', 'Could not load the stations. Try again later.')}
        </Text>
      ) : null}
      {results.length > 0 ? (
        <View style={styles.results}>
          {results.slice(0, 12).map((station, i) => (
            <Pressable
              key={station.id}
              accessibilityRole="button"
              onPress={() => pick(station)}
              style={({ pressed }) => [styles.result, i > 0 && styles.resultLine, pressed && styles.resultPressed]}
            >
              <Text style={styles.resultText}>{station.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : query.trim().length === 0 && recent.length > 0 ? (
        <View style={styles.chips}>
          {recent.map((station) => (
            <Pressable
              key={station.id}
              accessibilityRole="button"
              onPress={() => pick(station)}
              style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
            >
              <Text style={styles.chipLabel}>{station.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Text style={styles.statusText}>
        {places.length > 1
          ? t(
              'Kies je ergens anders, dan geldt dat tot het weekend voorbij is. Daarna wisselt het weer vanzelf om de week.',
              'Somewhere else only counts until the weekend is over. After that it alternates by itself again.',
            )
          : t(
              'Kies je ergens anders, dan geldt dat tot het weekend voorbij is. Daarna is het weer zoals gewoonlijk.',
              'Somewhere else only counts until the weekend is over. After that it is back to usual.',
            )}
      </Text>
    </Sheet>
  );
}

/**
 * Het lijntje naast het uur (december 2026), zoals bij je lessen: lichtblauw een
 * L-trein, donkerblauw een IC of P-trein, geel een S-trein. Met een overstap telt de
 * eerste trein; een andere soort (EXT, ICE) is ook donkerblauw.
 */
function kindColor(train: Train): string {
  const kind = (train.legs[0]?.name.split(' ')[0] || train.kind).toUpperCase();
  if (kind === 'L') return TRAIN_KIND.local;
  if (/^S\d*$/.test(kind)) return TRAIN_KIND.suburban;
  return TRAIN_KIND.intercity;
}

/** De kolommen boven een lijst treinen. */
export function TrainHeader() {
  return (
    <View style={[styles.grid, styles.gridHead]}>
      <View style={styles.kindSpace} />
      <Text style={[styles.colHead, styles.colTime]}>{t('TIJD', 'TIME')}</Text>
      <Text style={[styles.colHead, styles.colTrain]}>{t('TREIN', 'TRAIN')}</Text>
      <Text style={styles.colHead}>{t('SPOOR', 'TRACK')}</Text>
    </View>
  );
}

/** Eén trein in een lijst: vertrek, soort en reistijd, aankomst en spoor. Een tik opent de details. */
export function TrainRow({
  train,
  first,
  direction,
  locale,
  onOpen,
  door = null,
}: {
  train: Train;
  first: boolean;
  /** `out` en `back` zeggen voor de schermlezer "thuis om" en "in Leuven om"; `plain` "aankomst om". */
  direction: 'out' | 'back' | 'plain';
  locale: 'nl' | 'en';
  onOpen: () => void;
  /**
   * Met de bus: de rit deur tot deur. De tijd is dan wanneer je vertrekt en
   * aankomt, en het uur van de trein staat eronder.
   */
  door?: { leaveAt: number; endAt: number; line: string | null; lineColor?: AppBusLineColor | null } | null;
}) {
  const at = (ms: number) => formatTime(new Date(ms).toISOString(), locale);
  const delayMin = Math.round(train.delay / 60);
  const minutes = door ? Math.round((door.endAt - door.leaveAt) / 60_000) : Math.round(train.duration / 60);
  const span = minutes >= 60 ? `${Math.floor(minutes / 60)}u ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`;
  const transfers =
    train.transfers === 0
      ? null
      : train.transfers === 1
        ? t('1 overstap', '1 change')
        : t(`${train.transfers} overstappen`, `${train.transfers} changes`);
  const what = door
    ? [door.line ? t(`Bus ${door.line}`, `Bus ${door.line}`) : null, train.kind || null, span].filter(Boolean).join(' · ')
    : [train.kind || null, transfers, span].filter(Boolean).join(' · ');
  const arrival = at(door ? door.endAt : train.arrives + train.arrivalDelay * 1000);
  const start = door ? at(door.leaveAt) : at(train.departs);
  const where =
    direction === 'out'
      ? t(`thuis om ${arrival}`, `home at ${arrival}`)
      : direction === 'back'
        ? t(`in Leuven om ${arrival}`, `in Leuven at ${arrival}`)
        : t(`aankomst om ${arrival}`, `arrives at ${arrival}`);
  // Vertrek en aankomst staan samen links; hier de richting van de eerste trein.
  const heading = train.legs[0]?.direction;
  const towards = door
    ? [t(`trein ${at(train.departs)}`, `train ${at(train.departs)}`), transfers].filter(Boolean).join(' · ')
    : heading
        ? t(`richting ${heading}`, `towards ${heading}`)
        : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('Toont de hele reis: overstappen, sporen en de bus', 'Shows the full journey: changes, tracks and the bus')}
      onPress={onOpen}
      accessibilityLabel={[
        door ? t(`vertrekken om ${start}`, `leave at ${start}`) : start,
        door ? towards : null,
        delayMin > 0 ? t(`${delayMin} minuten vertraging`, `${delayMin} minutes late`) : null,
        what,
        train.canceled ? t('afgeschaft', 'cancelled') : where,
        train.platform ? t(`spoor ${train.platform}`, `track ${train.platform}`) : null,
        train.platformChanged ? t('ander spoor dan gepland', 'track changed') : null,
      ]
        .filter(Boolean)
        .join(', ')}
      style={({ pressed }) => [styles.grid, styles.row, train.canceled && styles.rowCanceled, pressed && styles.pressed]}
    >
      <View style={[styles.kind, { backgroundColor: kindColor(train) }]} />
      <View style={styles.colTime}>
        <Text style={[styles.time, train.canceled && styles.struck]} numberOfLines={1}>
          {start}
          <Text style={styles.arrow}>{' → '}</Text>
          <Text style={styles.arrive}>{arrival}</Text>
        </Text>
        {delayMin > 0 && !train.canceled ? <Text style={styles.delay}>{`+${delayMin} min`}</Text> : null}
      </View>
      <View style={styles.colTrain}>
        <View style={styles.whatRow}>
          {door?.line && door.lineColor ? (
            // De kleur van de buslijn, zoals op de bus zelf (lijn 2 geel met zwart).
            <View
              style={[
                styles.lineDot,
                { backgroundColor: door.lineColor.background },
                door.lineColor.border !== door.lineColor.background ? { borderColor: door.lineColor.border, borderWidth: 1.5 } : null,
              ]}
            />
          ) : null}
          <Text style={[styles.what, styles.flex]} numberOfLines={1}>
            {what}
          </Text>
        </View>
        {train.canceled || towards ? (
          <Text style={[styles.where, first && styles.whereFirst, train.canceled && styles.canceled]} numberOfLines={1}>
            {train.canceled ? t('afgeschaft', 'cancelled') : towards}
          </Text>
        ) : null}
      </View>
      <View
        style={[
          styles.platform,
          first && styles.platformFirst,
          train.platformChanged && !first && styles.platformChanged,
        ]}
      >
        <Text
          style={[
            styles.platformText,
            first && styles.platformTextFirst,
            train.platformChanged && !first && styles.platformTextChanged,
          ]}
        >
          {train.platform ?? '?'}
        </Text>
      </View>
    </Pressable>
  );
}

/** Stations bij een zoekterm: wat ermee begint eerst. De lijst komt één keer van iRail. */
export function useStationResults(query: string, visible: boolean): { results: Station[]; failed: boolean } {
  const [stations, setStations] = useState<Station[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!visible || stations) return;
    let live = true;
    fetchStations().then(
      (list) => live && setStations(list),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [visible, stations]);

  const results = useMemo(() => {
    const q = searchKey(query);
    if (!stations || q.length === 0) return [];
    const starts: Station[] = [];
    const contains: Station[] = [];
    for (const station of stations) {
      const name = searchKey(station.name);
      if (name.startsWith(q)) starts.push(station);
      else if (name.includes(q)) contains.push(station);
    }
    return [...starts, ...contains].slice(0, 30);
  }, [stations, query]);
  return { results, failed: failed && !stations };
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  pressed: { opacity: 0.6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 10 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headText: { flex: 1, gap: 1 },
  title: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  sub: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted },
  changeText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },

  grid: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: 14 },
  gridHead: { paddingVertical: 6 },
  colHead: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1, color: COLORS.muted },
  colTime: { width: 122 },
  kind: { width: 4, alignSelf: 'stretch', borderRadius: 2, marginRight: -4 },
  kindSpace: { width: 4, marginRight: -4 },
  colTrain: { flex: 1 },
  row: { paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  rowCanceled: { opacity: 0.7 },
  time: { fontFamily: FONTS.bold, fontSize: 17, letterSpacing: -0.4, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  arrow: { fontFamily: FONTS.regular, color: COLORS.muted },
  arrive: { fontFamily: FONTS.semibold, color: COLORS.body },
  struck: { textDecorationLine: 'line-through' },
  delay: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.dangerInk },
  what: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  whatRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flex: { flex: 1 },
  lineDot: { width: 10, height: 10, borderRadius: 5 },
  where: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.body },
  whereFirst: { color: COLORS.okInk },
  canceled: { fontFamily: FONTS.bold, color: COLORS.dangerInk },
  platform: {
    minWidth: 36,
    height: 32,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: COLORS.wash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platformFirst: { backgroundColor: COLORS.selected },
  platformChanged: { backgroundColor: COLORS.dangerBg },
  platformText: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.strong },
  platformTextFirst: { color: COLORS.onSelectedAccent },
  platformTextChanged: { color: COLORS.dangerInk },
  statusText: { ...TYPE.small, color: COLORS.muted },

  searchRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: 14, paddingVertical: 14 },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md, paddingHorizontal: 14, paddingVertical: 10 },
  stepMark: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepMarkDone: { backgroundColor: COLORS.okInk },
  stepMarkOpen: { backgroundColor: COLORS.selected },
  stepNumber: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.onSelectedAccent },
  stepBody: { flex: 1, gap: SPACING.sm, minWidth: 0 },
  stepAsked: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.muted, marginBottom: -6 },
  stepQuestion: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  stepValue: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  stepHint: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.body, marginTop: -6 },
  stepEdit: { paddingVertical: 4 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
  },
  fieldText: { flex: 1, fontFamily: FONTS.regular, fontSize: 15, color: COLORS.muted },
  fieldTextFilled: { fontFamily: FONTS.semibold, color: COLORS.ink },
  chipsInline: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  setupNote: {
    ...TYPE.small,
    color: COLORS.muted,
    marginHorizontal: 14,
    paddingTop: SPACING.md,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  askRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: 14, paddingTop: SPACING.sm, paddingBottom: 14 },
  askButton: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
    justifyContent: 'center',
  },
  askButtonText: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.onSelected },
  askLater: { paddingVertical: 12, paddingHorizontal: 6 },
  askLaterText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.muted },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: SPACING.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
  },
  chipActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  chipLabel: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body },
  chipLabelActive: { fontFamily: FONTS.semibold, color: COLORS.onSelected },
  search: { margin: 0, marginBottom: SPACING.md },
  results: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden', marginBottom: SPACING.md },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 13,
  },
  resultLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  resultPressed: { backgroundColor: COLORS.paper2 },
  settingsText: { flex: 1, marginLeft: SPACING.md },
  resultText: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  sheetSection: { fontFamily: FONTS.semibold, fontSize: 12, letterSpacing: 0.8, color: COLORS.muted, marginBottom: SPACING.sm },
});
