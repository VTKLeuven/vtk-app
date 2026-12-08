import { ArrowUpDown, ChevronRight } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { PageHead } from '../components/PageHead';
import { StationSheet, TrainHeader, TrainRow } from '../components/TrainCard';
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

type Picking = 'from' | 'to' | null;

/**
 * Treinen (december 2026): elke rit, van en naar waar je wil, nu of op een ander
 * moment, met vertrek of aankomst als vertrekpunt. Zoals de reisplanner van de
 * NMBS, op dezelfde gegevens (iRail). Een tik op een trein opent dezelfde
 * reisdetails als op de kaart van Home. De laatste rit blijft op het toestel staan.
 *
 * De kaart onder "Voor jou" toont enkel de rit naar huis binnen je vensters; hier
 * heb je die grenzen niet. Haar instellingen staan onderaan.
 */
export default function TreinenScreen() {
  const router = useTabRouter();
  const { locale } = useApp();
  const prefs = useTrainPrefs();
  const [journey, setJourney] = useState(() => {
    const last = lastJourney();
    return last ?? { from: LEUVEN, to: prefs.home };
  });
  const [picking, setPicking] = useState<Picking>(null);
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

  const suggestions = useMemo(() => {
    const list = [LEUVEN, prefs.home, prefs.second, journey.from, journey.to].filter((s): s is Station => s !== null);
    return list.filter((station, index) => list.findIndex((other) => other.id === station.id) === index);
  }, [prefs.home, prefs.second, journey.from, journey.to]);

  return (
    <HeadScroll
      head={<PageHead title={t('Treinen', 'Trains')} subtitle={t('Plan een rit', 'Plan a journey')} />}
      contentContainerStyle={styles.content}
      style={styles.root}
    >
      <View style={styles.card}>
        <View style={styles.stations}>
          <View style={styles.stationList}>
            <StationLine label={t('Van', 'From')} station={from} onPress={() => setPicking('from')} />
            <View style={styles.hairline} />
            <StationLine label={t('Naar', 'To')} station={to} onPress={() => setPicking('to')} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Van en naar omwisselen', 'Swap from and to')}
            disabled={!to}
            onPress={() => to && setStations({ from: to, to: from })}
            hitSlop={6}
            style={({ pressed }) => [styles.swap, !to && styles.disabled, pressed && styles.pressed]}
          >
            <ArrowUpDown color={COLORS.strong} size={18} />
          </Pressable>
        </View>
      </View>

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

      {!to ? (
        <Text style={styles.note}>{t('Kies waar je naartoe wil.', 'Pick where you want to go.')}</Text>
      ) : from.id === to.id ? (
        <Text style={styles.note}>{t('Van en naar zijn hetzelfde station.', 'From and to are the same station.')}</Text>
      ) : (
        <View style={styles.card}>
          <View style={styles.resultHead}>
            <Text style={styles.route} numberOfLines={1}>{`${from.name} → ${to.name}`}</Text>
          </View>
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
            <Text style={styles.linkHint}>
              {t('Je station, week om week, en wanneer de kaart verschijnt', 'Your station, alternating weeks, and when the card shows')}
            </Text>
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

      <StationSheet
        visible={picking !== null}
        title={picking === 'from' ? t('Van', 'From') : t('Naar', 'To')}
        suggestions={suggestions}
        current={picking === 'from' ? from : to}
        onPick={(station) => {
          if (picking === 'from') setStations({ from: station, to });
          else setStations({ from, to: station });
          setPicking(null);
        }}
        onClose={() => setPicking(null)}
      />
      {opened ? <TrainDetail train={opened} locale={locale} onClose={() => setOpened(null)} /> : null}
    </HeadScroll>
  );
}

function StationLine({ label, station, onPress }: { label: string; station: Station | null; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${station?.name ?? t('nog niet gekozen', 'not chosen yet')}`}
      onPress={onPress}
      style={({ pressed }) => [styles.stationLine, pressed && styles.rowPressed]}
    >
      <Text style={styles.stationLabel}>{label}</Text>
      <Text style={[styles.stationName, !station && styles.stationEmpty]} numberOfLines={1}>
        {station?.name ?? t('Kies een station', 'Pick a station')}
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
  stationEmpty: { color: COLORS.strong },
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

  resultHead: { paddingHorizontal: 14, paddingTop: 14, paddingBottom: 4 },
  route: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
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
