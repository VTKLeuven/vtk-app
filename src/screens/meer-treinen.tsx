import { Footprints, MapPin } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBusRide } from '../api/contract';
import { fetchBusRides } from '../api/endpoints';
import {
  currentTime,
  leaveFor,
  placeParam,
  setLeuvenPlace,
  shortPlace,
  stationParam,
  useBusPrefs,
  WALK_REACH,
  type BusPlace,
} from '../bus';
import { BusPlaceSheet } from '../components/BusPlaceSheet';
import { BusTripCard } from '../components/BusTripCard';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { LineBadge } from '../components/JourneySheet';
import { useHomeTrains } from '../components/TrainCard';
import { YellowHead } from '../components/YellowHead';
import { Segments } from '../components/studies/blokArt';
import { Button, Empty } from '../components/ui';
import { formatTime } from '../format';
import { alertHereDenied, askHere, useHere } from '../here';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { LEUVEN } from '../trains';

type Tab = 'treinen' | 'bussen';
/** Naar het station, of naar je kot. */
type Towards = 'station' | 'kot';
/** Van je plek (je kot of het station, naargelang de richting), of van waar je nu bent. */
type From = 'vast' | 'hier';

/** Zoveel treinen worden er opgehaald; er vallen er weg waarvoor je de bus al mist. */
const TRAINS_FETCHED = 20;
const TRAINS_SHOWN = 15;
/** Zoveel bussen in een lijst. */
const BUSES_SHOWN = 15;

/**
 * "Meer treinen" onder de treinkaart op Home (december 2026): dezelfde rit met meer
 * treinen, en de bussen apart, zonder trein. Naar het station van Leuven (van je kot of
 * van waar je nu bent) of naar je kot (van het station of van waar je nu bent). De
 * bussen komen van De Lijn via vtk.be (`/bus/ritten`), zoals bij de kaart zelf.
 */
export default function MeerTreinenScreen() {
  const router = useTabRouter();
  const { locale } = useApp();
  const { tick, full, trains, legs } = useHomeTrains(TRAINS_FETCHED);
  const [tab, setTab] = useState<Tab>('treinen');
  const [towards, setTowards] = useState<Towards>(full?.direction === 'back' ? 'kot' : 'station');

  return (
    <HeadScroll
      head={
        <YellowHead
          title={t('Treinen en bussen', 'Trains and buses')}
          back
          tabs={{
            value: tab,
            onChange: setTab,
            options: [
              { value: 'treinen', label: t('Treinen', 'Trains') },
              { value: 'bussen', label: t('Bussen', 'Buses') },
            ],
          }}
        />
      }
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      {tab === 'treinen' ? (
        full && legs ? (
          <BusTripCard
            trip={full}
            legs={legs}
            trains={trains.trains}
            trainsFailed={trains.failed}
            trainsSavedAt={trains.savedAt}
            onRetry={trains.retry}
            tick={tick}
            locale={locale}
            limit={TRAINS_SHOWN}
            ignorePin
          />
        ) : (
          <Empty
            flush
            title={t('Nu geen rit naar huis', 'No trip home right now')}
            hint={t(
              'Buiten je vensters staat hier niets. In Treinen plan je elke rit, en de bussen staan ernaast.',
              'Outside your windows there is nothing here. In Trains you can plan any journey, and the buses are next to it.',
            )}
            action={{ label: t('Naar Treinen', 'Open Trains'), onPress: () => router.push('/treinen') }}
          />
        )
      ) : (
        <BusList towards={towards} onTowards={setTowards} tick={tick} locale={locale} />
      )}
    </HeadScroll>
  );
}

/** De bussen naar het station of naar je kot, zonder trein. */
function BusList({
  towards,
  onTowards,
  tick,
  locale,
}: {
  towards: Towards;
  onTowards: (next: Towards) => void;
  tick: number;
  locale: 'nl' | 'en';
}) {
  const prefs = useBusPrefs();
  const kot = prefs.leave ?? prefs.arrive;
  const [from, setFrom] = useState<From>('vast');
  const [picking, setPicking] = useState(false);
  const here = useHere(from === 'hier', tick);

  const station = stationParam(LEUVEN);
  // Naar het station: van je kot of van hier. Naar je kot: van het station of van hier.
  const start = from === 'hier' ? here : towards === 'station' ? kot : null;
  const van = start ? placeParam(start) : towards === 'kot' && from === 'vast' ? station : null;
  const naar = towards === 'station' ? station : kot ? placeParam(kot) : null;
  const rides = useRides(van, naar, tick);

  const chooseFrom = (next: From) => {
    if (next === 'vast') return setFrom('vast');
    void askHere().then((ok) => (ok ? setFrom('hier') : alertHereDenied()));
  };

  const now = currentTime();
  const upcoming = (rides.rides ?? [])
    .filter((ride) => leaveFor(ride) >= now - 60_000)
    .sort((a, b) => Date.parse(a.departs) - Date.parse(b.departs))
    .slice(0, BUSES_SHOWN);
  const at = (iso: string) => formatTime(iso, locale);

  const needsKot = !kot && (towards === 'kot' || from === 'vast');

  return (
    <>
      <Segments
        value={towards}
        onChange={onTowards}
        options={[
          { value: 'station', label: t('Naar het station', 'To the station') },
          { value: 'kot', label: t('Naar je kot', 'To your room') },
        ]}
      />
      <Segments
        value={from}
        onChange={chooseFrom}
        options={[
          { value: 'vast', label: towards === 'station' ? t('Van je kot', 'From your room') : t('Van het station', 'From the station') },
          { value: 'hier', label: t('Van waar je bent', 'From where you are') },
        ]}
      />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={kot ? t(`Je kot: ${kot.name}. Wijzigen`, `Your room: ${kot.name}. Change`) : t('Kies je kot', 'Choose your room')}
        onPress={() => setPicking(true)}
        style={({ pressed }) => [styles.place, pressed && styles.pressed]}
      >
        <MapPin color={COLORS.strong} size={16} />
        <Text style={styles.placeText} numberOfLines={1}>
          {kot ? t(`Je kot: ${shortPlace(kot)}`, `Your room: ${shortPlace(kot)}`) : t('Nog geen kot gekozen', 'No room chosen yet')}
        </Text>
        <Text style={styles.placeLink}>{kot ? t('Wijzigen', 'Change') : t('Kiezen', 'Choose')}</Text>
      </Pressable>

      {needsKot ? (
        <View style={styles.card}>
          <Text style={styles.body}>
            {t(
              'Kies eerst je kot. Dat is ook de plek waar de treinkaart op Home van vertrekt en naar teruggaat.',
              'Choose your room first. It is also where the train card on Home leaves from and returns to.',
            )}
          </Text>
          <Button label={t('Kies je kot', 'Choose your room')} onPress={() => setPicking(true)} />
        </View>
      ) : from === 'hier' && !here ? (
        <Status
          text={t(
            'Je locatie zoeken. Ben je verder dan 12 km van Leuven, dan lukt dit niet.',
            'Finding your location. This does not work more than 12 km from Leuven.',
          )}
        />
      ) : rides.unavailable ? (
        <Status text={t('De bussen van De Lijn zijn nu niet te lezen.', 'The De Lijn buses cannot be read right now.')} />
      ) : rides.rides === null ? (
        rides.failed ? (
          <Status text={t('De bussen konden niet geladen worden.', 'Could not load the buses.')} />
        ) : (
          <Status text={t('Bussen ophalen', 'Loading buses')} />
        )
      ) : upcoming.length === 0 ? (
        <Status
          text={
            rides.rides.length === 0
              ? t('Geen bus tussen die twee: je stapt beter.', 'No bus between those two: better to walk.')
              : t('Vandaag geen bussen meer.', 'No more buses today.')
          }
        />
      ) : (
        <View style={styles.card}>
          {upcoming.map((ride, index) => (
            <RideRow key={ride.id} ride={ride} first={index === 0} at={at} />
          ))}
        </View>
      )}

      <Text style={styles.hint}>
        {from === 'hier'
          ? t('Van waar je nu bent: elke halte tot twintig minuten stappen telt mee.', 'From where you are now: every stop up to twenty minutes on foot counts.')
          : t(
              'Elke halte tot twintig minuten stappen van je kot telt mee, met de wandeltijd erbij.',
              'Every stop up to twenty minutes on foot from your room counts, walking time included.',
            )}
      </Text>

      <BusPlaceSheet
        visible={picking}
        title={t('Je kot', 'Your room')}
        current={kot}
        onPick={(place: BusPlace | null) => {
          if (place) setLeuvenPlace(place);
          setPicking(false);
        }}
        onClose={() => setPicking(false)}
      />
    </>
  );
}

/** Eén bus: lijn, vertrek en aankomst, de halte en hoever je stapt. */
function RideRow({ ride, first, at }: { ride: AppBusRide; first: boolean; at: (iso: string) => string }) {
  const late = Math.round((Date.parse(ride.departs) - Date.parse(ride.departsPlanned)) / 60_000);
  const walk = ride.walk > 0 ? t(`${ride.walk} min stappen`, `${ride.walk} min walk`) : null;
  return (
    <View
      style={[styles.ride, !first && styles.rideLine]}
      accessible
      accessibilityLabel={[
        t(`Bus ${ride.line} richting ${ride.headsign}`, `Bus ${ride.line} towards ${ride.headsign}`),
        t(`vertrekt om ${at(ride.departs)} aan ${ride.from}`, `leaves at ${at(ride.departs)} from ${ride.from}`),
        t(`komt aan om ${at(ride.arrives)} aan ${ride.to}`, `arrives at ${at(ride.arrives)} at ${ride.to}`),
        walk,
        late > 0 ? t(`${late} minuten later`, `${late} minutes late`) : null,
        ride.cancelled ? t('afgeschaft', 'cancelled') : null,
      ]
        .filter(Boolean)
        .join(', ')}
    >
      <LineBadge ride={ride} />
      <View style={styles.rideBody}>
        <Text style={[styles.rideTime, ride.cancelled && styles.struck]} numberOfLines={1}>
          {at(ride.departs)}
          <Text style={styles.arrow}>{' → '}</Text>
          {at(ride.arrives)}
          {late > 0 && !ride.cancelled ? <Text style={styles.late}>{`  +${late}`}</Text> : null}
        </Text>
        <Text style={styles.rideWhere} numberOfLines={1}>
          {ride.cancelled ? t('Afgeschaft', 'Cancelled') : ride.from}
        </Text>
        <Text style={styles.rideHint} numberOfLines={1}>
          {[t(`richting ${ride.headsign}`, `towards ${ride.headsign}`), ride.realtime ? t('live', 'live') : null].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {walk ? (
        <View style={styles.walk}>
          <Footprints color={COLORS.muted} size={14} />
          <Text style={styles.walkText}>{`${ride.walk}′`}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Status({ text }: { text: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.body}>{text}</Text>
    </View>
  );
}

type Rides = { rides: AppBusRide[] | null; failed: boolean; unavailable: boolean };

/** De bussen van `van` naar `naar`, opnieuw bij elke `tick`. */
function useRides(van: string | null, naar: string | null, tick: number): Rides {
  const key = van && naar ? `${van}>${naar}` : '';
  const [state, setState] = useState<Rides & { key: string }>({ key: '', rides: null, failed: false, unavailable: false });
  useEffect(() => {
    if (!van || !naar) return;
    let live = true;
    const at = `${van}>${naar}`;
    fetchBusRides(van, naar, WALK_REACH).then(
      (body) => live && setState({ key: at, rides: body.rides, failed: false, unavailable: body.unavailable }),
      () => live && setState((s) => ({ ...s, key: at, failed: true })),
    );
    return () => {
      live = false;
    };
    // `tick` vraagt elke minuut opnieuw.
  }, [van, naar, tick]);
  return state.key === key ? state : { rides: null, failed: false, unavailable: false };
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, padding: SPACING.md, gap: SPACING.sm, ...CARD_SHADOW },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.md,
    minHeight: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  placeText: { ...TYPE.body, color: COLORS.ink, flex: 1 },
  placeLink: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  ride: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.sm },
  rideLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  rideBody: { flex: 1, gap: 1 },
  rideTime: { fontFamily: FONTS.semibold, fontSize: 18, color: COLORS.ink },
  arrow: { color: COLORS.muted },
  late: { fontSize: 14, color: COLORS.dangerInk },
  struck: { textDecorationLine: 'line-through', color: COLORS.muted },
  rideWhere: { ...TYPE.body, color: COLORS.ink },
  rideHint: { ...TYPE.small, color: COLORS.muted },
  walk: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  walkText: { ...TYPE.small, color: COLORS.muted },
});
