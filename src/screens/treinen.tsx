import { useLocalSearchParams } from 'expo-router';
import { ArrowUpDown, Check, ChevronRight, House } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { currentTime } from '../bus';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { PageHead } from '../components/PageHead';
import { TrainHeader, TrainRow, useStationResults } from '../components/TrainCard';
import { TrainDetail } from '../components/TrainDetail';
import { Wheel } from '../components/Wheel';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { addDays, shortDay } from '../planning/grid';
import { nowInLeuven } from '../planning/now';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import {
  brusselsMoment,
  fetchTrains,
  lastJourney,
  LEUVEN,
  placeLabel,
  recentStations,
  rememberJourney,
  useTrainPrefs,
  type Station,
  type Train,
  type TrainWhen,
} from '../trains';

/** Zoveel treinen per keer; "Latere treinen" vraagt er nog zoveel bij. */
const PAGE = 6;
/** Zoveel dagen vooruit kan je kiezen, vandaag inbegrepen. */
const DAYS = 8;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const MINUTES = Array.from({ length: 60 }, (_, minute) => minute);
/** "Morgen" is morgen vanaf dit uur. */
const TOMORROW_AT = 8 * 60;

type Field = 'from' | 'to';
/** De tijd als één rij pillen; de wielen en Aankomst zitten achter "Kies". */
type Preset = 'now' | 'hour' | 'tomorrow' | 'custom';

/**
 * Treinen (december 2026, scherm 4 uit
 * https://claude.ai/artifact/Df6wG3rinCi5QzLx9iiGLm): elke rit, van en naar waar
 * je wil. Zo kort mogelijk: Naar is meteen een invoerveld (vanaf Home met het
 * toetsenbord open), je plekken en je laatste bestemmingen staan als pillen, en
 * de tijd staat op Nu. Over een uur en Morgen zijn één tik; een ander moment,
 * een andere dag of op aankomst zit achter Kies. Een tik op een trein opent
 * dezelfde reisdetails als op de kaart van Home. De laatste rit blijft op het
 * toestel staan.
 *
 * De kaart onder "Voor jou" toont enkel de rit naar huis binnen je vensters; hier
 * heb je die grenzen niet. Haar instellingen staan onderaan.
 */
export default function TreinenScreen() {
  const router = useTabRouter();
  const { locale } = useApp();
  const prefs = useTrainPrefs();
  const params = useLocalSearchParams<{ kies?: string }>();
  const [journey, setJourney] = useState(() => {
    const last = lastJourney();
    return last ?? { from: LEUVEN, to: prefs.home };
  });
  /** Welk veld je typt; vanaf Home ("Waar wil je naartoe?") meteen Naar. */
  const [editing, setEditing] = useState<Field | null>(() => (params.kies === '1' || !journey.to ? 'to' : null));
  const [query, setQuery] = useState('');
  const { results: found, failed: stationsFailed } = useStationResults(query, editing !== null);
  const [recent] = useState(recentStations);
  const [preset, setPreset] = useState<Preset>('now');
  /** `null`: nu. */
  const [moment, setMoment] = useState<{ date: string; minutes: number } | null>(null);
  const [by, setBy] = useState<TrainWhen['by']>('departure');
  const [result, setResult] = useState<{ key: string; trains: Train[] | null; failed: boolean; more: boolean }>({
    key: '',
    trains: null,
    failed: false,
    more: false,
  });
  const [opened, setOpened] = useState<Train | null>(null);

  const { from, to } = journey;
  /** Wat de wielen tonen: het gekozen uur, of nu. */
  const shownMinutes = moment?.minutes ?? nowInLeuven().minutes;
  const key = `${from.id}>${to?.id ?? ''}@${moment ? `${moment.date} ${moment.minutes}` : 'nu'}/${by}`;

  useEffect(() => {
    if (!to || from.id === to.id) return;
    let live = true;
    const when: TrainWhen | undefined = moment ? { ...moment, by } : by === 'arrival' ? { ...nowInLeuven(), by } : undefined;
    fetchTrains(from, to, PAGE, when).then(
      (trains) => live && setResult({ key, trains, failed: false, more: false }),
      () => live && setResult({ key, trains: null, failed: true, more: false }),
    );
    return () => {
      live = false;
    };
  }, [from, to, moment, by, key]);

  const shown = result.key === key ? result : { key, trains: null, failed: false, more: false };

  const later = () => {
    const list = shown.trains;
    if (!list || list.length === 0 || !to || shown.more) return;
    const last = list[list.length - 1];
    const next = brusselsMoment(last.departs + 60_000);
    setResult({ ...shown, more: true });
    fetchTrains(from, to, PAGE, { ...next, by: 'departure' }).then(
      (more) =>
        setResult((current) =>
          current.key !== key || !current.trains
            ? current
            : {
                ...current,
                more: false,
                trains: [...current.trains, ...more.filter((train) => !current.trains!.some((had) => had.key === train.key))],
              },
        ),
      () => setResult((current) => ({ ...current, more: false })),
    );
  };

  const setStations = (next: { from: Station; to: Station | null }) => {
    setJourney(next);
    rememberJourney(next.from, next.to);
  };

  /** Een station gekozen voor het veld dat open staat (of Naar, met een pil). */
  const pick = (station: Station) => {
    const field = editing ?? 'to';
    if (field === 'from') setStations({ from: station, to: to?.id === station.id ? from : to });
    else setStations({ from: from.id === station.id && to ? to : from, to: station });
    setEditing(null);
    setQuery('');
  };

  const choosePreset = (next: Preset) => {
    setPreset(next);
    if (next === 'now') {
      setMoment(null);
      setBy('departure');
    } else if (next === 'hour') {
      setMoment(brusselsMoment(currentTime() + 60 * 60_000));
      setBy('departure');
    } else if (next === 'tomorrow') {
      setMoment({ date: addDays(nowInLeuven().date, 1), minutes: TOMORROW_AT });
      setBy('departure');
    }
  };

  // Je plekken eerst (Thuis, je tweede thuis, Leuven), dan waar je onlangs naartoe ging.
  const field = editing ?? 'to';
  const other = field === 'from' ? to : from;
  const pills = useMemo(() => {
    const list = [prefs.home, prefs.mode === 'alternate' ? prefs.second : null, LEUVEN, ...recent].filter(
      (s): s is Station => s !== null,
    );
    return list
      .filter((station, index) => list.findIndex((o) => o.id === station.id) === index)
      .filter((station) => station.id !== other?.id)
      .slice(0, 6);
  }, [prefs.home, prefs.second, prefs.mode, recent, other?.id]);
  const current = field === 'from' ? from : to;

  return (
    <HeadScroll
      head={<PageHead title={t('Treinen', 'Trains')} />}
      contentContainerStyle={styles.content}
      style={styles.root}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <View style={styles.stations}>
          <View style={styles.stationList}>
            <StationLine
              label={t('Van', 'From')}
              station={from}
              editing={editing === 'from'}
              query={query}
              onQuery={setQuery}
              onPress={() => {
                setQuery('');
                setEditing('from');
              }}
              onSubmit={() => found[0] && pick(found[0])}
            />
            <View style={styles.hairline} />
            <StationLine
              label={t('Naar', 'To')}
              station={to}
              editing={editing === 'to'}
              query={query}
              onQuery={setQuery}
              onPress={() => {
                setQuery('');
                setEditing('to');
              }}
              onSubmit={() => found[0] && pick(found[0])}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Van en naar omwisselen', 'Swap from and to')}
            disabled={!to}
            onPress={() => {
              if (!to) return;
              setEditing(null);
              setQuery('');
              setStations({ from: to, to: from });
            }}
            hitSlop={6}
            style={({ pressed }) => [styles.swap, !to && styles.disabled, pressed && styles.pressed]}
          >
            <ArrowUpDown color={COLORS.strong} size={18} />
          </Pressable>
        </View>
        {editing !== null && query.trim().length > 0 ? (
          <View style={styles.results}>
            {stationsFailed ? (
              <Text style={styles.status}>
                {t('De stations konden niet geladen worden. Probeer later opnieuw.', 'Could not load the stations. Try again later.')}
              </Text>
            ) : found.length === 0 ? (
              <Text style={styles.status}>{t('Geen station gevonden.', 'No station found.')}</Text>
            ) : (
              found.slice(0, 8).map((station) => (
                <Pressable
                  key={station.id}
                  accessibilityRole="button"
                  onPress={() => pick(station)}
                  style={({ pressed }) => [styles.result, pressed && styles.rowPressed]}
                >
                  <Text style={styles.resultText}>{station.name}</Text>
                </Pressable>
              ))
            )}
          </View>
        ) : null}
      </View>

      {pills.length > 0 ? (
        <View style={styles.pills} accessibilityLabel={field === 'from' ? t('Van', 'From') : t('Naar', 'To')}>
          {pills.map((station) => {
            const active = current?.id === station.id;
            const isHome = prefs.home?.id === station.id;
            return (
              <Pressable
                key={station.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${field === 'from' ? t('Van', 'From') : t('Naar', 'To')}: ${placeLabel(prefs, station)}`}
                onPress={() => pick(station)}
                style={({ pressed }) => [styles.pill, isHome && styles.pillHome, active && styles.pillActive, pressed && styles.pressed]}
              >
                {isHome ? (
                  <House color={active ? COLORS.onSelected : COLORS.onYellow} size={15} />
                ) : active ? (
                  <Check color={COLORS.onSelected} size={14} />
                ) : null}
                <Text style={[styles.pillText, isHome && styles.pillTextHome, active && styles.pillTextActive]} numberOfLines={1}>
                  {placeLabel(prefs, station)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
        {(
          [
            ['now', t('Nu', 'Now')],
            ['hour', t('Over een uur', 'In an hour')],
            ['tomorrow', t('Morgen 8:00', 'Tomorrow 8:00')],
            ['custom', t('Kies…', 'Pick…')],
          ] as const
        ).map(([value, label]) => (
          <Chip key={value} active={preset === value} label={label} onPress={() => choosePreset(value)} />
        ))}
      </ScrollView>

      {preset === 'custom' ? (
        <View style={styles.card}>
          <View style={styles.block}>
            <View style={styles.segment}>
              {(['departure', 'arrival'] as const).map((value) => {
                const active = by === value;
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setBy(value)}
                    style={[styles.segmentItem, active && styles.segmentActive]}
                  >
                    <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                      {value === 'departure' ? t('Vertrek', 'Depart') : t('Aankomst', 'Arrive')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <DayChips
              value={moment?.date ?? null}
              onChange={(date) => setMoment(date === null ? null : { date, minutes: moment?.minutes ?? nowInLeuven().minutes })}
            />
            <View style={styles.timeRow}>
              <View style={styles.timeText}>
                <Text style={styles.timeLabel}>{by === 'departure' ? t('Vertrek om', 'Leave at') : t('Aankomst voor', 'Arrive by')}</Text>
                {moment ? null : <Text style={styles.timeHint}>{t('Nu; draai om een ander uur te kiezen', 'Now; turn to pick another time')}</Text>}
              </View>
              <Wheel
                label={t('Uur', 'Hour')}
                values={HOURS}
                value={Math.floor(shownMinutes / 60)}
                format={(hour) => String(hour)}
                onChange={(hour) => setMoment({ date: moment?.date ?? nowInLeuven().date, minutes: hour * 60 + (shownMinutes % 60) })}
                width={56}
              />
              <Text style={styles.colon}>:</Text>
              <Wheel
                label={t('Minuten', 'Minutes')}
                values={MINUTES}
                value={shownMinutes % 60}
                format={(minute) => String(minute).padStart(2, '0')}
                onChange={(minute) => setMoment({ date: moment?.date ?? nowInLeuven().date, minutes: Math.floor(shownMinutes / 60) * 60 + minute })}
                width={56}
              />
            </View>
          </View>
        </View>
      ) : null}

      {!to ? (
        <Text style={styles.note}>{t('Typ of kies waar je naartoe wil.', 'Type or pick where you want to go.')}</Text>
      ) : from.id === to.id ? (
        <Text style={styles.note}>{t('Van en naar zijn hetzelfde station.', 'From and to are the same station.')}</Text>
      ) : (
        <View style={styles.card}>
          <TrainHeader />
          {shown.trains === null ? (
            <Text style={styles.status}>
              {shown.failed
                ? t('De treinen konden niet geladen worden. Probeer later opnieuw.', 'Could not load the trains. Try again later.')
                : t('Treinen ophalen', 'Loading trains')}
            </Text>
          ) : shown.trains.length === 0 ? (
            <Text style={styles.status}>{t('Geen treinen gevonden op dit moment.', 'No trains found at this time.')}</Text>
          ) : (
            <>
              {shown.trains.map((train, index) => (
                <TrainRow
                  key={train.key}
                  train={train}
                  first={index === 0 && moment === null && by === 'departure'}
                  direction="plain"
                  locale={locale}
                  onOpen={() => setOpened(train)}
                />
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={later}
                disabled={shown.more}
                style={({ pressed }) => [styles.later, pressed && styles.pressed]}
              >
                <Text style={styles.laterText}>{shown.more ? t('Ophalen', 'Loading') : t('Latere treinen', 'Later trains')}</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      <View style={styles.card}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/naar-huis')}
          style={({ pressed }) => [styles.link, pressed && styles.rowPressed]}
        >
          <View style={styles.linkText}>
            <Text style={styles.linkTitle}>{t('Naar huis op Home', 'Going home on Home')}</Text>
            <Text style={styles.linkHint}>{t('Je plekken en wanneer de kaart verschijnt', 'Your places and when the card shows')}</Text>
          </View>
          <ChevronRight color={COLORS.muted} size={18} />
        </Pressable>
      </View>
      <Text style={styles.note}>
        {t(
          'De dienstregeling en de vertragingen komen van iRail, op de gegevens van de NMBS.',
          'Timetables and delays come from iRail, based on NMBS/SNCB data.',
        )}
      </Text>

      {opened ? <TrainDetail train={opened} locale={locale} onClose={() => setOpened(null)} /> : null}
    </HeadScroll>
  );
}

/** Van of Naar: de naam, en met een tik een invoerveld op dezelfde plek. */
function StationLine({
  label,
  station,
  editing,
  query,
  onQuery,
  onPress,
  onSubmit,
}: {
  label: string;
  station: Station | null;
  editing: boolean;
  query: string;
  onQuery: (query: string) => void;
  onPress: () => void;
  onSubmit: () => void;
}) {
  if (editing) {
    return (
      <View style={styles.stationLine}>
        <Text style={styles.stationLabel}>{label}</Text>
        <TextInput
          value={query}
          onChangeText={onQuery}
          autoFocus
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          onSubmitEditing={onSubmit}
          placeholder={station?.name ?? t('Zoek een station', 'Search a station')}
          placeholderTextColor={COLORS.muted}
          accessibilityLabel={`${label}: ${t('zoek een station', 'search a station')}`}
          style={[styles.stationName, styles.stationInput]}
        />
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${station?.name ?? t('nog niet gekozen', 'not chosen yet')}`}
      accessibilityHint={t('Typ een ander station', 'Type another station')}
      onPress={onPress}
      style={({ pressed }) => [styles.stationLine, pressed && styles.rowPressed]}
    >
      <Text style={styles.stationLabel}>{label}</Text>
      <Text style={[styles.stationName, !station && styles.stationEmpty]} numberOfLines={1}>
        {station?.name ?? t('Waar naartoe?', 'Where to?')}
      </Text>
    </Pressable>
  );
}

/** Nu, of een van de komende dagen. */
function DayChips({ value, onChange }: { value: string | null; onChange: (date: string | null) => void }) {
  const today = nowInLeuven().date;
  const days = Array.from({ length: DAYS }, (_, index) => addDays(today, index));
  const label = (date: string, index: number) =>
    index === 0 ? t('Vandaag', 'Today') : index === 1 ? t('Morgen', 'Tomorrow') : shortDay(date);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      <Chip active={value === null} label={t('Nu', 'Now')} onPress={() => onChange(null)} />
      {days.map((date, index) => (
        <Chip key={date} active={value === date} label={label(date, index)} onPress={() => onChange(date)} />
      ))}
    </ScrollView>
  );
}

function Chip({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
    >
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.4 },
  rowPressed: { backgroundColor: COLORS.paper2 },
  note: { ...TYPE.small, color: COLORS.muted, paddingHorizontal: SPACING.xs },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  hairline: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.line, marginLeft: SPACING.lg },

  stations: { flexDirection: 'row', alignItems: 'center' },
  stationList: { flex: 1 },
  stationLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingVertical: 14 },
  stationLabel: { width: 44, fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.muted },
  stationName: { flex: 1, fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.ink },
  stationEmpty: { color: COLORS.muted },
  stationInput: { padding: 0, margin: 0 },
  results: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  result: { paddingHorizontal: SPACING.lg, paddingVertical: 13, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  resultText: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
  },
  pillHome: { backgroundColor: COLORS.yellow, borderColor: COLORS.yellow },
  pillActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  pillText: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body },
  pillTextHome: { fontFamily: FONTS.semibold, color: COLORS.onYellow },
  pillTextActive: { fontFamily: FONTS.semibold, color: COLORS.onSelected },
  swap: {
    width: 44,
    height: 44,
    marginRight: SPACING.md,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },

  block: { padding: SPACING.lg, gap: SPACING.md },
  segment: { flexDirection: 'row', padding: 3, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  segmentItem: { flex: 1, height: 38, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: COLORS.selected },
  segmentText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body },
  segmentTextActive: { color: COLORS.onSelected },
  chips: { gap: 6 },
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
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },
  timeText: { flex: 1, gap: 2 },
  timeLabel: { ...TYPE.body, fontFamily: FONTS.semibold, color: COLORS.ink },
  timeHint: { ...TYPE.small, color: COLORS.muted },
  colon: { fontFamily: FONTS.bold, fontSize: 22, color: COLORS.ink },

  status: { ...TYPE.small, color: COLORS.muted, paddingHorizontal: 14, paddingVertical: SPACING.lg },
  later: {
    alignItems: 'center',
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  laterText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },

  link: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  linkText: { flex: 1, gap: 2 },
  linkTitle: { ...TYPE.body, fontFamily: FONTS.semibold, color: COLORS.ink },
  linkHint: { ...TYPE.small, color: COLORS.muted },
});
