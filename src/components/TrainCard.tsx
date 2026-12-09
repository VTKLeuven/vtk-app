import { useFocusEffect } from 'expo-router';
import { Check, ChevronRight, TrainFront } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';

import { formatTime } from '../format';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import {
  currentTrip,
  fetchStations,
  fetchTrains,
  searchKey,
  updateTrainPrefs,
  useTrainPrefs,
  type Station,
  type Train,
  type Trip,
} from '../trains';
import { busLegs, useBusPrefs, useStationWithCoords } from '../bus';
import { BusTripCard } from './BusTripCard';
import { CARD_SHADOW } from './HomeSection';
import { Sheet } from './planning/PlanningSheets';
import { TrainDetail } from './TrainDetail';
import { SearchField } from './SearchField';
import { t } from '../i18n';

/** Zo vaak vernieuwen de treinen zolang Home open staat: de vertragingen veranderen. */
const REFRESH_MS = 60_000;
const COUNT = 4;

/** Een tik per minuut, en meteen een wanneer de app terug vooraan komt. */
function useMinuteTick(): number {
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

function useTrains(trip: Trip | null, tick: number) {
  const [state, setState] = useState<{ key: string; trains: Train[] | null; failed: boolean }>({
    key: '',
    trains: null,
    failed: false,
  });
  const key = trip ? `${trip.from.id}>${trip.to.id}` : '';
  const from = trip?.from;
  const to = trip?.to;
  useEffect(() => {
    if (!from || !to) return;
    let live = true;
    fetchTrains(from, to, COUNT).then(
      (trains) => live && setState({ key: `${from.id}>${to.id}`, trains, failed: false }),
      () => live && setState((s) => ({ ...s, key: `${from.id}>${to.id}`, failed: true })),
    );
    return () => {
      live = false;
    };
    // `tick` vraagt elke minuut opnieuw.
  }, [from, to, tick]);
  // Een rit naar een ander station toont niet de treinen van het vorige.
  return state.key === key ? state : { key, trains: null, failed: false };
}

/**
 * Onder "Voor jou" op Home: naar huis op vrijdag, en terug in het weekend.
 * Voorstel A uit https://claude.ai/artifact/XfeHPrGnrnwffTkWG4wf5V, een
 * vertrekbord met de volgende vier treinen: vertrek (met vertraging), soort
 * trein en reistijd, wanneer je thuis bent, en het spoor.
 *
 * Enkel binnen de vensters die je onder Naar huis instelt (standaard vrijdag
 * van 6:00 tot 22:00 naar huis, en zaterdag 6:00 tot zondag 22:00 terug), en
 * enkel wanneer je hem wil. Zonder station vraagt de kaart er een.
 */
export function TrainCard() {
  const router = useTabRouter();
  const { locale } = useApp();
  const prefs = useTrainPrefs();
  const tick = useMinuteTick();
  const [picking, setPicking] = useState(false);
  /** De rit waarvan de details openstaan. */
  const [opened, setOpened] = useState<Train | null>(null);
  // Opnieuw bij elke render, en de tik rendert elke minuut: zo verschijnt de
  // kaart om 6:00 en gaat ze om 22:00 weg.
  const trip = currentTrip(prefs);
  const full = trip && trip.home ? (trip as Trip) : null;
  const trains = useTrains(full, tick);
  // De bus naar en van het station (`src/bus.ts`): het station thuis heeft daarvoor zijn coördinaten nodig.
  const busPrefs = useBusPrefs();
  const homeStation = useStationWithCoords(full?.home ?? null);

  if (!prefs.show || !trip) return null;

  const title = trip.direction === 'out' ? t('Naar huis', 'Going home') : t('Terug naar Leuven', 'Back to Leuven');

  // Enkel zonder station: dan is dit je station. Een ander station voor een weekend kies je onder Wijzig.
  const sheet = (
    <StationSheet
      visible={picking}
      title={t('Je station', 'Your station')}
      onPick={(station) => {
        setPicking(false);
        updateTrainPrefs({ home: station });
      }}
      onClose={() => setPicking(false)}
      footer={
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setPicking(false);
            router.push('/naar-huis');
          }}
          style={({ pressed }) => [styles.sheetLink, pressed && styles.pressed]}
        >
          <Text style={styles.sheetLinkText}>
            {t('Je stations, week om week, en wanneer dit verschijnt', 'Your stations, alternating weeks, and when this shows')}
          </Text>
          <ChevronRight color={COLORS.muted} size={16} />
        </Pressable>
      }
    />
  );

  if (!full) {
    return (
      <View style={styles.card}>
        <View style={styles.head}>
          <View style={styles.icon}>
            <TrainFront color={COLORS.onYellow} size={20} />
          </View>
          <View style={styles.headText}>
            <Text style={styles.title}>{t('Naar huis met de trein?', 'Going home by train?')}</Text>
            <Text style={styles.sub}>
              {t(
                'Kies je station, dan staan hier op vrijdag de volgende treinen, en in het weekend die terug.',
                'Pick your station and the next trains show up here on Friday, and the ones back at the weekend.',
              )}
            </Text>
          </View>
        </View>
        <View style={styles.askRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setPicking(true)}
            style={({ pressed }) => [styles.askButton, pressed && styles.pressed]}
          >
            <Text style={styles.askButtonText}>{t('Kies je station', 'Pick your station')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('Je zet hem terug aan onder Meer, Treinen', 'Turn it back on under More, Trains')}
            onPress={() => updateTrainPrefs({ show: false })}
            hitSlop={8}
            style={({ pressed }) => [styles.askLater, pressed && styles.pressed]}
          >
            <Text style={styles.askLaterText}>{t('Niet tonen', 'Hide')}</Text>
          </Pressable>
        </View>
        {sheet}
      </View>
    );
  }

  // Met een adres voor de bus wordt dit de kaart deur tot deur.
  const legs = busLegs(full, busPrefs, homeStation ?? full.home);
  if (legs.first || legs.last) {
    return <BusTripCard trip={full} legs={legs} trains={trains.trains} trainsFailed={trains.failed} tick={tick} locale={locale} />;
  }

  const list = trains.trains;
  const firstOk = list?.find((train) => !train.canceled) ?? null;
  const route = `${full.from.name} → ${full.to.name}`;

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <TrainFront color={COLORS.onYellow} size={20} />
        </View>
        <View style={styles.headText}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {full.once ? `${route} · ${t('dit weekend', 'this weekend')}` : route}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Instellingen van naar huis', 'Going home settings')}
          onPress={() => router.push('/naar-huis')}
          hitSlop={6}
          style={({ pressed }) => [styles.change, pressed && styles.pressed]}
        >
          <Text style={styles.changeText}>{t('Wijzig', 'Change')}</Text>
        </Pressable>
      </View>

      <TrainHeader />

      {list === null ? (
        <View style={styles.status}>
          <Text style={styles.statusText}>
            {trains.failed
              ? t('De treinen konden niet geladen worden. Over een minuut opnieuw.', 'Could not load the trains. Trying again in a minute.')
              : t('Treinen ophalen', 'Loading trains')}
          </Text>
        </View>
      ) : list.length === 0 ? (
        <View style={styles.status}>
          <Text style={styles.statusText}>{t('Geen treinen meer gevonden.', 'No more trains found.')}</Text>
        </View>
      ) : (
        list.map((train) => (
          <TrainRow
            key={train.key}
            train={train}
            first={train === firstOk}
            direction={full.direction}
            locale={locale}
            onOpen={() => setOpened(train)}
          />
        ))
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/treinen')}
        style={({ pressed }) => [styles.more, pressed && styles.pressed]}
      >
        <Text style={styles.moreText}>{t('Andere rit plannen', 'Plan another journey')}</Text>
        <ChevronRight color={COLORS.muted} size={16} />
      </Pressable>
      {sheet}
      {opened ? <TrainDetail train={opened} locale={locale} onClose={() => setOpened(null)} /> : null}
    </View>
  );
}

/** De kolommen boven een lijst treinen. */
export function TrainHeader() {
  return (
    <View style={[styles.grid, styles.gridHead]}>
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
}: {
  train: Train;
  first: boolean;
  /** `out` en `back` zeggen voor de schermlezer "thuis om" en "in Leuven om"; `plain` "aankomst om". */
  direction: 'out' | 'back' | 'plain';
  locale: 'nl' | 'en';
  onOpen: () => void;
}) {
  const at = (ms: number) => formatTime(new Date(ms).toISOString(), locale);
  const delayMin = Math.round(train.delay / 60);
  const minutes = Math.round(train.duration / 60);
  const span = minutes >= 60 ? `${Math.floor(minutes / 60)}u ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`;
  const transfers =
    train.transfers === 0
      ? null
      : train.transfers === 1
        ? t('1 overstap', '1 change')
        : t(`${train.transfers} overstappen`, `${train.transfers} changes`);
  const what = [train.kind || null, transfers, span].filter(Boolean).join(' · ');
  const arrival = at(train.arrives + train.arrivalDelay * 1000);
  const where =
    direction === 'out'
      ? t(`thuis om ${arrival}`, `home at ${arrival}`)
      : direction === 'back'
        ? t(`in Leuven om ${arrival}`, `in Leuven at ${arrival}`)
        : t(`aankomst om ${arrival}`, `arrives at ${arrival}`);
  // Vertrek en aankomst staan samen links; hier de richting van de eerste trein.
  const heading = train.legs[0]?.direction;
  const towards = heading ? t(`richting ${heading}`, `towards ${heading}`) : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('Toont de reisdetails: overstappen, tussenstops en de trein', 'Shows the journey details: changes, stops and the train')}
      onPress={onOpen}
      accessibilityLabel={[
        at(train.departs),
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
      <View style={styles.colTime}>
        <Text style={[styles.time, train.canceled && styles.struck]} numberOfLines={1}>
          {at(train.departs)}
          <Text style={styles.arrow}>{' → '}</Text>
          <Text style={styles.arrive}>{arrival}</Text>
        </Text>
        {delayMin > 0 && !train.canceled ? <Text style={styles.delay}>{`+${delayMin} min`}</Text> : null}
      </View>
      <View style={styles.colTrain}>
        <Text style={styles.what} numberOfLines={1}>
          {what}
        </Text>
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

/**
 * Een station kiezen: je eigen stations bovenaan, daaronder zoeken in alle
 * Belgische stations van iRail.
 */
export function StationSheet({
  visible,
  title,
  suggestions = [],
  current,
  onPick,
  onClose,
  footer,
}: {
  visible: boolean;
  title: string;
  suggestions?: Station[];
  current?: Station | null;
  onPick: (station: Station) => void;
  onClose: () => void;
  footer?: React.ReactNode;
}) {
  const [query, setQuery] = useState('');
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

  const pick = (station: Station) => {
    setQuery('');
    onPick(station);
  };

  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      {suggestions.length > 0 ? (
        <View style={styles.chips}>
          {suggestions.map((station) => {
            const active = current?.id === station.id;
            return (
              <Pressable
                key={station.id}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => pick(station)}
                style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
              >
                {active ? <Check color={COLORS.onSelected} size={14} /> : null}
                <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{station.name}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={t('Zoek een station', 'Search a station')}
        label={t('Zoek een station', 'Search a station')}
        style={styles.search}
      />
      {failed && !stations ? (
        <Text style={styles.statusText}>
          {t('De stations konden niet geladen worden. Probeer later opnieuw.', 'Could not load the stations. Try again later.')}
        </Text>
      ) : null}
      {results.length > 0 ? (
        <View style={styles.results}>
          {results.map((station, i) => (
            <Pressable
              key={station.id}
              accessibilityRole="button"
              onPress={() => pick(station)}
              style={({ pressed }) => [styles.result, i > 0 && styles.resultLine, pressed && styles.resultPressed]}
            >
              <Text style={styles.resultText}>{station.name}</Text>
              {current?.id === station.id ? <Check color={COLORS.strong} size={16} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
      {footer}
    </Sheet>
  );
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
  change: { paddingVertical: 12, paddingHorizontal: 4 },
  changeText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },

  grid: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: 14 },
  gridHead: { paddingVertical: 6 },
  colHead: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1, color: COLORS.muted },
  colTime: { width: 122 },
  colTrain: { flex: 1 },
  row: { paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  rowCanceled: { opacity: 0.7 },
  time: { fontFamily: FONTS.bold, fontSize: 17, letterSpacing: -0.4, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  arrow: { fontFamily: FONTS.regular, color: COLORS.muted },
  arrive: { fontFamily: FONTS.semibold, color: COLORS.body },
  struck: { textDecorationLine: 'line-through' },
  delay: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.dangerInk },
  what: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  where: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.muted },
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
  status: { paddingHorizontal: 14, paddingVertical: SPACING.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  statusText: { ...TYPE.small, color: COLORS.muted },

  askRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: 14, paddingBottom: 14 },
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
  resultText: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  moreText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  sheetLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingVertical: SPACING.md,
  },
  sheetLinkText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
});
