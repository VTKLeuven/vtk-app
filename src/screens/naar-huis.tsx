import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import {
  setHomePlace,
  TRANSFER_MAX,
  TRANSFER_MIN,
  updateBusPrefs,
  useBusPrefs,
  WALK_MAX,
  WALK_MIN,
  type BusPlace,
} from '../bus';
import { BusPlaceSheet } from '../components/BusPlaceSheet';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { PageHead } from '../components/PageHead';
import { StationSheet } from '../components/TrainCard';
import { addDays, shortDay } from '../planning/grid';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import {
  activeOnce,
  anchorFor,
  chooseOnce,
  currentWeekend,
  DAY_NAMES,
  DEFAULT_PREFS,
  LEUVEN,
  stationForWeek,
  updateTrainPrefs,
  useTrainPrefs,
  windowLabel,
  type Station,
  type TripWindow,
} from '../trains';
import { t } from '../i18n';

type Picking = 'home' | 'second' | 'once' | null;
/** Welk adres je kiest: in Leuven om te vertrekken of aan te komen, of thuis bij een station. */
type BusPicking = { kind: 'leave' } | { kind: 'arrive' } | { kind: 'home'; station: Station } | null;

/**
 * Naar huis: de instellingen van de treinkaart op Home (december 2026). Of je
 * ze wil, je station of twee stations om de week, en wanneer ze verschijnt.
 * Alles staat op het toestel.
 *
 * Te openen vanaf de kaart zelf ("Wijzig", alles meteen, ook een ander station
 * voor één weekend) en onder Meer › Treinen, want wie de kaart verborg, moet ze
 * ergens terug kunnen aanzetten.
 */
export default function NaarHuisScreen() {
  const prefs = useTrainPrefs();
  const [picking, setPicking] = useState<Picking>(null);
  const bus = useBusPrefs();
  const [busPicking, setBusPicking] = useState<BusPicking>(null);
  const weekend = currentWeekend(prefs);
  const thisWeekend = stationForWeek(prefs, weekend);
  const nextWeekend = stationForWeek(prefs, addDays(weekend, 7));
  const alternate = prefs.mode === 'alternate';
  const once = activeOnce(prefs);
  // De stations thuis, elk met een eigen adres: je station, het tweede bij week om week, en dat van dit weekend.
  const homeStations = [prefs.home, alternate ? prefs.second : null, once?.station ?? null].filter(
    (station, index, list): station is Station => station !== null && list.findIndex((other) => other?.id === station.id) === index,
  );
  // Met twee stations (week om week of dit weekend) zegt de plaatsnaam welk thuis het is.
  const homeLabel = (station: Station) =>
    homeStations.length > 1 ? t(`Adres thuis (${station.name})`, `Home address (${station.name})`) : t('Adres thuis', 'Home address');
  const pickBus = (place: BusPlace | null) => {
    if (busPicking?.kind === 'leave') updateBusPrefs({ leave: place });
    if (busPicking?.kind === 'arrive') updateBusPrefs({ arrive: place });
    if (busPicking?.kind === 'home') setHomePlace(busPicking.station, place);
    setBusPicking(null);
  };

  const pick = (station: Station) => {
    if (picking === 'home') updateTrainPrefs({ home: station });
    if (picking === 'once') chooseOnce(thisWeekend && station.id === thisWeekend.id ? null : station);
    if (picking === 'second') {
      // Het eerste station gaat standaard dit weekend; je kiest het hieronder anders.
      updateTrainPrefs({ second: station, anchor: prefs.anchor ?? weekend });
    }
    setPicking(null);
  };

  return (
    <HeadScroll
      head={<PageHead title={t('Naar huis', 'Going home')} subtitle={t('De treinen op Home', 'The trains on Home')} />}
      contentContainerStyle={styles.content}
      style={styles.root}
    >
      <View style={styles.list}>
        <View style={styles.row}>
          <View style={styles.text}>
            <Text style={styles.label}>{t('Toon op Home', 'Show on Home')}</Text>
            <Text style={styles.hint}>
              {t(
                'Onder Voor jou, met de volgende vier treinen. Enkel op de momenten hieronder.',
                'Under For you, with the next four trains. Only at the times below.',
              )}
            </Text>
          </View>
          <Switch
            value={prefs.show}
            onValueChange={(show) => updateTrainPrefs({ show })}
            trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
            thumbColor={COLORS.plate}
          />
        </View>
      </View>

      <Text style={styles.sectionTitle}>{t('Je station', 'Your station')}</Text>
      <View style={styles.list}>
        <View style={[styles.row, styles.first]}>
          <View style={styles.segment}>
            {(['one', 'alternate'] as const).map((mode) => {
              const active = prefs.mode === mode;
              return (
                <Pressable
                  key={mode}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() =>
                    updateTrainPrefs(mode === 'alternate' ? { mode, anchor: prefs.anchor ?? weekend } : { mode })
                  }
                  style={[styles.segmentItem, active && styles.segmentActive]}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {mode === 'one' ? t('Eén station', 'One station') : t('Week om week', 'Alternating weeks')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <StationRow
          label={alternate ? t('Station 1', 'Station 1') : t('Je station', 'Your station')}
          station={prefs.home}
          onPress={() => setPicking('home')}
        />
        {alternate ? (
          <StationRow label={t('Station 2', 'Station 2')} station={prefs.second} onPress={() => setPicking('second')} />
        ) : null}

        {alternate && prefs.home && prefs.second ? (
          <View style={styles.row}>
            <View style={styles.text}>
              <Text style={styles.label}>
                {t(`Weekend van ${shortDay(addDays(weekend, 4))}`, `Weekend of ${shortDay(addDays(weekend, 4))}`)}
              </Text>
              <Text style={styles.hint}>
                {t(
                  `Daarna wisselt het elke week vanzelf. Het weekend erna: ${nextWeekend?.name ?? ''}.`,
                  `After that it switches every week. The weekend after: ${nextWeekend?.name ?? ''}.`,
                )}
              </Text>
              <View style={[styles.chips, styles.chipsBelow]}>
                {(['home', 'second'] as const).map((which) => {
                  const station = which === 'home' ? prefs.home : prefs.second;
                  const active = thisWeekend?.id === station?.id;
                  return (
                    <Pressable
                      key={which}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      onPress={() => updateTrainPrefs({ anchor: anchorFor(weekend, which) })}
                      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
                    >
                      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{station?.name}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        ) : null}

        {once ? (
          <View style={styles.row}>
            <View style={styles.text}>
              <Text style={styles.label}>{t(`Dit weekend: ${once.station.name}`, `This weekend: ${once.station.name}`)}</Text>
              <Text style={styles.hint}>
                {t('Gekozen op de kaart, enkel voor dit weekend.', 'Chosen on the card, only for this weekend.')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => chooseOnce(null)}
              hitSlop={6}
              style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
            >
              <Text style={styles.smallButtonText}>{t('Wissen', 'Clear')}</Text>
            </Pressable>
          </View>
        ) : prefs.home ? (
          <StationRow
            label={t('Dit weekend een ander station', 'Another station this weekend')}
            station={null}
            empty={t('Enkel voor dit weekend, daarna weer je gewone', 'Just this weekend, then back to your usual one')}
            onPress={() => setPicking('once')}
          />
        ) : null}
      </View>
      <Text style={styles.note}>
        {t(
          `De treinen vertrekken in ${LEUVEN.name}. Een andere rit, van en naar waar je wil, plan je onder Meer › Treinen.`,
          `Trains leave from ${LEUVEN.name}. Plan any other journey under More › Trains.`,
        )}
      </Text>

      <Text style={styles.sectionTitle}>{t('Met de bus', 'By bus')}</Text>
      <View style={styles.list}>
        <View style={[styles.row, styles.first]}>
          <View style={styles.text}>
            <Text style={styles.label}>{t('Bus naar en van het station', 'Bus to and from the station')}</Text>
            <Text style={styles.hint}>
              {t(
                'Bij elke trein de bus die erop aansluit, in Leuven en thuis. De kaart toont dan je rit deur tot deur.',
                'With every train the bus that connects, in Leuven and at home. The card then shows your journey door to door.',
              )}
            </Text>
          </View>
          <Switch
            value={bus.on}
            onValueChange={(on) => updateBusPrefs({ on })}
            trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
            thumbColor={COLORS.plate}
          />
        </View>
        {bus.on ? (
          <>
            <BusPlaceRow
              label={t('Naar huis vertrek je van', 'Going home, you leave from')}
              place={bus.leave}
              empty={t('Kies een adres, bv. je kot of campus', 'Pick an address, e.g. your room or campus')}
              onPress={() => setBusPicking({ kind: 'leave' })}
            />
            <BusPlaceRow
              label={t('Terug ga je naar', 'Coming back, you go to')}
              place={bus.arrive}
              empty={t('Kies een adres, bv. je kot', 'Pick an address, e.g. your room')}
              onPress={() => setBusPicking({ kind: 'arrive' })}
            />
            {homeStations.map((station) => (
              <BusPlaceRow
                key={station.id}
                label={homeLabel(station)}
                place={bus.home[station.id] ?? null}
                empty={t('Geen bus', 'No bus')}
                muted
                onPress={() => setBusPicking({ kind: 'home', station })}
              />
            ))}
            <MinuteStepper
              label={t('Overstappen', 'Changing')}
              hint={t(
                'Minstens zoveel tijd tussen bus en trein. Een krappere bus zie je wel als je op een bus tikt.',
                'At least this much time between bus and train. Tap a bus to also see tighter ones.',
              )}
              value={bus.transfer}
              min={TRANSFER_MIN}
              max={TRANSFER_MAX}
              onChange={(transfer) => updateBusPrefs({ transfer })}
            />
            <MinuteStepper
              label={t('Stappen naar een halte', 'Walking to a stop')}
              hint={t(
                'Elke halte binnen zoveel minuten van je adres telt mee. Per bus zie je hoe ver je stapt, en daarmee wanneer je weg moet.',
                'Every stop within this many minutes of your address counts. Each bus shows how far you walk, and so when you leave.',
              )}
              value={bus.maxWalk}
              min={WALK_MIN}
              max={WALK_MAX}
              onChange={(maxWalk) => updateBusPrefs({ maxWalk })}
            />
          </>
        ) : null}
      </View>
      <Text style={styles.note}>
        {t(
          'De bussen en hun vertragingen komen van De Lijn, via vtk.be.',
          'Buses and their delays come from De Lijn, through vtk.be.',
        )}
      </Text>

      <Text style={styles.sectionTitle}>{t('Wanneer', 'When')}</Text>
      <WindowEditor
        title={t('Naar huis', 'Going home')}
        route={t(`${LEUVEN.name} naar je station`, `${LEUVEN.name} to your station`)}
        value={prefs.out}
        onChange={(out) => updateTrainPrefs({ out })}
      />
      <WindowEditor
        title={t('Terug naar Leuven', 'Back to Leuven')}
        route={t(`Je station naar ${LEUVEN.name}`, `Your station to ${LEUVEN.name}`)}
        value={prefs.back}
        onChange={(back) => updateTrainPrefs({ back })}
      />
      <Pressable
        accessibilityRole="button"
        onPress={() => updateTrainPrefs({ out: DEFAULT_PREFS.out, back: DEFAULT_PREFS.back })}
        style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
      >
        <Text style={styles.resetText}>{t('Standaard herstellen', 'Restore defaults')}</Text>
      </Pressable>
      <Text style={styles.note}>
        {t(
          'De dienstregeling en de vertragingen komen van iRail, op de gegevens van de NMBS.',
          'Timetables and delays come from iRail, based on NMBS/SNCB data.',
        )}
      </Text>

      <StationSheet
        visible={picking !== null}
        title={
          picking === 'second'
            ? t('Station 2', 'Station 2')
            : picking === 'once'
              ? t('Dit weekend een ander station', 'Another station this weekend')
              : t('Je station', 'Your station')
        }
        suggestions={picking === 'once' ? [prefs.home, alternate ? prefs.second : null].filter((x): x is Station => x !== null) : []}
        current={picking === 'second' ? prefs.second : picking === 'once' ? (once?.station ?? thisWeekend) : prefs.home}
        onPick={pick}
        onClose={() => setPicking(null)}
      />
      <BusPlaceSheet
        visible={busPicking !== null}
        title={
          busPicking?.kind === 'leave'
            ? t('Naar huis vertrek je van', 'Going home, you leave from')
            : busPicking?.kind === 'arrive'
              ? t('Terug ga je naar', 'Coming back, you go to')
              : busPicking
                ? homeLabel(busPicking.station)
                : ''
        }
        current={
          busPicking?.kind === 'leave'
            ? bus.leave
            : busPicking?.kind === 'arrive'
              ? bus.arrive
              : busPicking?.kind === 'home'
                ? (bus.home[busPicking.station.id] ?? null)
                : null
        }
        suggestions={busPicking?.kind === 'home' ? [] : [bus.leave, bus.arrive].filter((place): place is BusPlace => place !== null)}
        allowNone={busPicking?.kind === 'home'}
        onPick={pickBus}
        onClose={() => setBusPicking(null)}
      />
    </HeadScroll>
  );
}

function StationRow({
  label,
  station,
  empty,
  onPress,
}: {
  label: string;
  station: Station | null;
  /** Wat er staat zonder station. */
  empty?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${station?.name ?? empty ?? t('nog niet gekozen', 'not chosen yet')}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.hint, !station && !empty && styles.hintEmpty]}>
          {station?.name ?? empty ?? t('Kies een station', 'Pick a station')}
        </Text>
      </View>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

function BusPlaceRow({
  label,
  place,
  empty,
  muted = false,
  onPress,
}: {
  label: string;
  place: BusPlace | null;
  empty: string;
  /** Zonder adres is dat een keuze ("Geen bus") en geen vraag. */
  muted?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${place?.name ?? empty}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.hint, !place && !muted && styles.hintEmpty]}>{place?.name ?? empty}</Text>
      </View>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

/** Een aantal minuten met min en plus. */
function MinuteStepper({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <View style={styles.stepper}>
        <StepButton icon="minus" label={t(`${label}: een minuut minder`, `${label}: one minute less`)} onPress={() => onChange(Math.max(min, value - 1))} />
        <Text style={[styles.value, styles.minutes]} accessibilityLiveRegion="polite">
          {`${value} min`}
        </Text>
        <StepButton icon="plus" label={t(`${label}: een minuut meer`, `${label}: one minute more`)} onPress={() => onChange(Math.min(max, value + 1))} />
      </View>
    </View>
  );
}

/** Een venster: aan of uit, en van wanneer tot wanneer, per dag en per uur. */
function WindowEditor({
  title,
  route,
  value,
  onChange,
}: {
  title: string;
  route: string;
  value: TripWindow;
  onChange: (next: TripWindow) => void;
}) {
  const set = (change: Partial<TripWindow>) => onChange({ ...value, ...change });
  return (
    <View style={styles.list}>
      <View style={[styles.row, styles.first]}>
        <View style={styles.text}>
          <Text style={styles.label}>{title}</Text>
          <Text style={styles.hint}>{value.on ? `${route}, ${windowLabel(value)}` : route}</Text>
        </View>
        <Switch
          value={value.on}
          onValueChange={(on) => set({ on })}
          trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
          thumbColor={COLORS.plate}
        />
      </View>
      {value.on ? (
        <>
          <Moment
            label={t('Van', 'From')}
            day={value.fromDay}
            hour={value.fromHour}
            onChange={(fromDay, fromHour) => set({ fromDay, fromHour })}
          />
          <Moment
            label={t('Tot', 'Until')}
            day={value.toDay}
            hour={value.toHour}
            onChange={(toDay, toHour) => set({ toDay, toHour })}
          />
        </>
      ) : null}
    </View>
  );
}

function Moment({
  label,
  day,
  hour,
  onChange,
}: {
  label: string;
  day: number;
  hour: number;
  onChange: (day: number, hour: number) => void;
}) {
  // Het uur loopt over middernacht naar de volgende of vorige dag.
  const shiftHour = (delta: number) => {
    const total = (day * 24 + hour + delta + 7 * 24) % (7 * 24);
    onChange(Math.floor(total / 24), total % 24);
  };
  return (
    <View style={styles.row}>
      <Text style={[styles.label, styles.momentLabel]}>{label}</Text>
      <View style={styles.stepper}>
        <StepButton icon="left" label={t(`${label}: een dag vroeger`, `${label}: a day earlier`)} onPress={() => onChange((day + 6) % 7, hour)} />
        <Text style={styles.value} accessibilityLiveRegion="polite">
          {DAY_NAMES[day]}
        </Text>
        <StepButton icon="right" label={t(`${label}: een dag later`, `${label}: a day later`)} onPress={() => onChange((day + 1) % 7, hour)} />
      </View>
      <View style={styles.stepper}>
        <StepButton icon="minus" label={t(`${label}: een uur vroeger`, `${label}: an hour earlier`)} onPress={() => shiftHour(-1)} />
        <Text style={[styles.value, styles.clock]} accessibilityLiveRegion="polite">
          {`${hour}:00`}
        </Text>
        <StepButton icon="plus" label={t(`${label}: een uur later`, `${label}: an hour later`)} onPress={() => shiftHour(1)} />
      </View>
    </View>
  );
}

function StepButton({ icon, label, onPress }: { icon: 'left' | 'right' | 'minus' | 'plus'; label: string; onPress: () => void }) {
  const Icon = icon === 'left' ? ChevronLeft : icon === 'right' ? ChevronRight : icon === 'minus' ? Minus : Plus;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed]}
    >
      <Icon color={COLORS.strong} size={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  sectionTitle: { ...TYPE.sectionTitle, color: COLORS.ink, marginTop: SPACING.md },
  note: { ...TYPE.small, color: COLORS.muted, paddingHorizontal: SPACING.xs },
  pressed: { opacity: 0.6 },

  list: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  first: { borderTopWidth: 0 },
  rowPressed: { backgroundColor: COLORS.paper2 },
  text: { flex: 1, gap: 2 },
  label: { ...TYPE.body, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  hintEmpty: { color: COLORS.strong, fontFamily: FONTS.semibold },

  segment: { flex: 1, flexDirection: 'row', padding: 3, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  segmentItem: { flex: 1, height: 38, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: COLORS.selected },
  segmentText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body },
  segmentTextActive: { color: COLORS.onSelected },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chipsBelow: { marginTop: SPACING.sm },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
  },
  chipActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  chipLabel: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body },
  chipLabelActive: { fontFamily: FONTS.semibold, color: COLORS.onSelected },

  smallButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  smallButtonText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },

  momentLabel: { flex: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  step: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
  value: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.ink, minWidth: 30, textAlign: 'center' },
  clock: { minWidth: 46, fontVariant: ['tabular-nums'] },
  minutes: { minWidth: 52, fontVariant: ['tabular-nums'] },

  reset: { alignSelf: 'flex-start', paddingVertical: SPACING.sm, paddingHorizontal: SPACING.xs },
  resetText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
});
