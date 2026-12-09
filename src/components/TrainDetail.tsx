import { Accessibility, Bike, ChevronDown, ChevronUp, Pin, Plug, Snowflake, Toilet, TrainFront, Users } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { formatTime } from '../format';
import { t } from '../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { fetchComposition, type Train, type TrainComposition, type TrainLeg, type TrainStop, type TrainUnit } from '../trains';
import { PixelSprite } from '../pixel/PixelSprite';
import { seriesName, unitSprite } from '../pixel/trains';
import { Sheet } from './planning/PlanningSheets';

/**
 * De reisdetails van één rit (december 2026), zoals in de app van de NMBS: per trein waar
 * je instapt, het nummer en de richting, de tussenstops en de samenstelling, en tussen twee
 * treinen hoelang je hebt om over te stappen. Alles komt van iRail; de samenstelling pas
 * wanneer je erom vraagt, want die vraag kost een eigen aanvraag per trein.
 */
export function TrainDetail({
  train,
  locale,
  onClose,
  onPin,
}: {
  train: Train;
  locale: 'nl' | 'en';
  onClose: () => void;
  /** "Ik neem deze trein": zet hem vast bovenaan Voor jou op Home. */
  onPin?: () => void;
}) {
  const first = train.legs[0];
  const last = train.legs[train.legs.length - 1];
  const minutes = Math.round(train.duration / 60);
  const span = minutes >= 60 ? `${Math.floor(minutes / 60)}u ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`;
  const changes =
    train.transfers === 0
      ? t('rechtstreeks', 'direct')
      : train.transfers === 1
        ? t('1 overstap', '1 change')
        : t(`${train.transfers} overstappen`, `${train.transfers} changes`);

  return (
    <Sheet visible title={t('Reisdetails', 'Journey details')} onClose={onClose}>
      {first && last ? (
        <Text style={styles.summary}>{`${first.from.station} → ${last.to.station} · ${span} · ${changes}`}</Text>
      ) : null}
      {onPin ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t('Zet deze trein vast bovenaan Voor jou op Home, tot je aankomt', 'Pins this train at the top of For you on Home until you arrive')}
          onPress={onPin}
          style={({ pressed }) => [styles.pin, pressed && styles.pinPressed]}
        >
          <Pin color={COLORS.onSelectedAccent} size={16} />
          <Text style={styles.pinText}>{t('Ik neem deze trein', 'I’ll take this train')}</Text>
        </Pressable>
      ) : null}
      <View>
        {train.legs.map((leg, index) => (
          <View key={`${leg.vehicle}-${index}`}>
            <LegView leg={leg} locale={locale} />
            {index < train.legs.length - 1 ? <Transfer arrive={leg.to} leave={train.legs[index + 1].from} /> : null}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

function at(stop: TrainStop, locale: 'nl' | 'en'): string {
  return formatTime(new Date(stop.time).toISOString(), locale);
}

function Delay({ stop }: { stop: TrainStop }) {
  const minutes = Math.round(stop.delay / 60);
  if (stop.canceled) return <Text style={styles.late}>{t('afgeschaft', 'cancelled')}</Text>;
  return minutes > 0 ? <Text style={styles.late}>{`+${minutes}`}</Text> : null;
}

function Platform({ stop }: { stop: TrainStop }) {
  if (!stop.platform) return null;
  return (
    <Text style={[styles.platform, stop.platformChanged && styles.changed]}>
      {t(`Spoor ${stop.platform}`, `Track ${stop.platform}`)}
      {stop.platformChanged ? t(', gewijzigd', ', changed') : ''}
    </Text>
  );
}

const OCCUPANCY = {
  low: t('Rustig verwacht', 'Expected quiet'),
  medium: t('Gemiddeld druk verwacht', 'Expected moderately busy'),
  high: t('Druk verwacht', 'Expected busy'),
} as const;

/** Instappen, de trein, de tussenstops, en uitstappen. */
function LegView({ leg, locale }: { leg: TrainLeg; locale: 'nl' | 'en' }) {
  const [showStops, setShowStops] = useState(false);
  const [showComposition, setShowComposition] = useState(false);
  return (
    <>
      <View style={styles.row}>
        <View style={styles.timeCol}>
          <Text style={[styles.time, leg.from.canceled && styles.struck]}>{at(leg.from, locale)}</Text>
          <Delay stop={leg.from} />
        </View>
        <View style={styles.rail}>
          <View style={styles.board}>
            <TrainFront color={COLORS.onSelected} size={13} />
          </View>
          <View style={styles.line} />
        </View>
        <View style={styles.body}>
          <Text style={styles.station}>{leg.from.station}</Text>
          <Platform stop={leg.from} />
          <Text style={styles.vehicle}>
            <Text style={styles.vehicleName}>{leg.name}</Text>
            {leg.direction ? t(`  naar ${leg.direction}`, `  to ${leg.direction}`) : ''}
          </Text>
          {leg.occupancy ? (
            <View style={styles.inline}>
              <Users color={leg.occupancy === 'high' ? COLORS.dangerInk : COLORS.muted} size={14} />
              <Text style={[styles.small, leg.occupancy === 'high' && styles.late]}>{OCCUPANCY[leg.occupancy]}</Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showComposition }}
            onPress={() => setShowComposition((open) => !open)}
            style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
          >
            <Text style={styles.toggleText}>{t('Treinsamenstelling', 'Train composition')}</Text>
            {showComposition ? <ChevronUp color={COLORS.strong} size={16} /> : <ChevronDown color={COLORS.strong} size={16} />}
          </Pressable>
          {showComposition ? <Composition leg={leg} /> : null}

          {leg.stops.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showStops }}
              onPress={() => setShowStops((open) => !open)}
              style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}
            >
              <Text style={styles.toggleText}>
                {leg.stops.length === 1 ? t('1 tussenstop', '1 intermediate stop') : t(`${leg.stops.length} tussenstops`, `${leg.stops.length} intermediate stops`)}
              </Text>
              {showStops ? <ChevronUp color={COLORS.strong} size={16} /> : <ChevronDown color={COLORS.strong} size={16} />}
            </Pressable>
          ) : (
            <Text style={styles.small}>{t('Geen tussenstops', 'No intermediate stops')}</Text>
          )}
        </View>
      </View>

      {showStops
        ? leg.stops.map((stop, index) => (
            <View key={`${stop.station}-${index}`} style={styles.row}>
              <View style={styles.timeCol}>
                <Text style={[styles.stopTime, stop.canceled && styles.struck]}>{at(stop, locale)}</Text>
                <Delay stop={stop} />
              </View>
              <View style={styles.rail}>
                <View style={styles.stopDot} />
                <View style={styles.line} />
              </View>
              <View style={styles.stopBody}>
                <Text style={[styles.stopName, stop.canceled && styles.struck]}>{stop.station}</Text>
              </View>
            </View>
          ))
        : null}

      <View style={styles.row}>
        <View style={styles.timeCol}>
          <Text style={[styles.time, leg.to.canceled && styles.struck]}>{at(leg.to, locale)}</Text>
          <Delay stop={leg.to} />
        </View>
        <View style={styles.rail}>
          <View style={styles.dot} />
        </View>
        <View style={styles.body}>
          <Text style={styles.station}>{leg.to.station}</Text>
          <Platform stop={leg.to} />
        </View>
      </View>
    </>
  );
}

/** Tussen uitstappen en instappen: hoeveel minuten, met de vertraging erbij. */
function Transfer({ arrive, leave }: { arrive: TrainStop; leave: TrainStop }) {
  const minutes = Math.round((leave.time + leave.delay * 1000 - (arrive.time + arrive.delay * 1000)) / 60000);
  const tight = minutes < 4;
  return (
    <View style={styles.row}>
      <View style={styles.timeCol} />
      <View style={styles.rail}>
        <View style={styles.dashed} />
      </View>
      <View style={styles.transfer}>
        <Text style={[styles.transferText, tight && styles.late]}>
          {minutes === 1 ? t('Overstaptijd 1 minuut', 'Transfer time 1 minute') : t(`Overstaptijd ${minutes} minuten`, `Transfer time ${minutes} minutes`)}
        </Text>
        {arrive.platform && leave.platform && arrive.platform !== leave.platform ? (
          <Text style={styles.small}>{t(`Van spoor ${arrive.platform} naar spoor ${leave.platform}`, `From track ${arrive.platform} to track ${leave.platform}`)}</Text>
        ) : arrive.platform && arrive.platform === leave.platform ? (
          <Text style={styles.small}>{t('Op hetzelfde spoor', 'On the same track')}</Text>
        ) : null}
      </View>
    </View>
  );
}

/** De rijtuigen als strookje, het materieel en wat er aan boord is. Pas opgehaald bij het openklappen. */
function Composition({ leg }: { leg: TrainLeg }) {
  const [state, setState] = useState<{ vehicle: string; data: TrainComposition | null; failed: boolean } | null>(null);
  const current = state?.vehicle === leg.vehicle ? state : null;
  useEffect(() => {
    let gone = false;
    fetchComposition(leg.vehicle, leg.from.station)
      .then((data) => {
        if (!gone) setState({ vehicle: leg.vehicle, data, failed: false });
      })
      .catch(() => {
        if (!gone) setState({ vehicle: leg.vehicle, data: null, failed: true });
      });
    return () => {
      gone = true;
    };
  }, [leg.vehicle, leg.from.station]);

  if (!current) {
    return (
      <View style={styles.inline}>
        <ActivityIndicator size="small" color={COLORS.muted} />
        <Text style={styles.small}>{t('Samenstelling ophalen', 'Loading composition')}</Text>
      </View>
    );
  }
  const data = current.data;
  if (!data) {
    return (
      <Text style={styles.small}>
        {current.failed
          ? t('De samenstelling kon niet geladen worden.', 'Could not load the composition.')
          : t('De NMBS kent de samenstelling van deze trein nog niet.', 'The NMBS does not know the composition of this train yet.')}
      </Text>
    );
  }
  const coaches = data.units.filter((unit) => !unit.loco).length;
  type Fact = { key: string; icon: React.ReactElement; label: string };
  const facts: Fact[] = [
    data.toilets ? { key: 'wc', icon: <Toilet color={COLORS.strong} size={15} />, label: t('Toilet', 'Toilet') } : null,
    data.bikes ? { key: 'fiets', icon: <Bike color={COLORS.strong} size={15} />, label: t('Fietsruimte', 'Bike space') } : null,
    data.airco ? { key: 'airco', icon: <Snowflake color={COLORS.strong} size={15} />, label: 'Airco' } : null,
    data.outlets ? { key: 'stroom', icon: <Plug color={COLORS.strong} size={15} />, label: t('Stopcontact', 'Power outlet') } : null,
    data.accessible ? { key: 'prm', icon: <Accessibility color={COLORS.strong} size={15} />, label: t('Rolstoeltoegankelijk', 'Wheelchair access') } : null,
  ].filter((fact): fact is Fact => fact !== null);

  return (
    <View style={styles.composition}>
      <Consist units={data.units} />
      <View style={styles.chips}>
        <Text style={styles.chip}>{coaches === 1 ? t('1 rijtuig', '1 carriage') : t(`${coaches} rijtuigen`, `${coaches} carriages`)}</Text>
        {data.materials.length > 0 ? <Text style={styles.chip}>{t(`Materieel ${[...new Set(data.materials.map(seriesName))].join(', ')}`, `Rolling stock ${[...new Set(data.materials.map(seriesName))].join(', ')}`)}</Text> : null}
        {data.seats > 0 ? <Text style={styles.chip}>{t(`${data.seats} zitplaatsen`, `${data.seats} seats`)}</Text> : null}
      </View>
      {facts.length > 0 ? (
        <View style={styles.chips}>
          {facts.map((fact) => (
            <View key={fact.key} style={styles.fact}>
              {fact.icon}
              <Text style={styles.factText}>{fact.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {data.units.some((unit) => unit.first) ? (
        <Text style={styles.small}>{t('De gele lijn boven de ramen is eerste klas, zoals op de trein zelf.', 'The yellow line above the windows is first class, as on the train itself.')}</Text>
      ) : null}
    </View>
  );
}

/** Een pixel van de tekening, in punten: een rijtuig van 26 meter is zo 156 breed. */
const PX = 3;

/**
 * De trein zoals hij aan het perron staat (december 2026), in pixels zoals de stad:
 * elk rijtuig in de vorm van zijn reeks, met de gele lijn van eerste klas, en eronder
 * het nummer, de klasse en of er een toilet of fietsruimte is. Veeg opzij voor de rest.
 */
function Consist({ units }: { units: TrainUnit[] }) {
  // Enkel de rijtuigen tellen: een locomotief krijgt geen nummer.
  const labelled = units.map((unit, index) => ({ unit, number: units.slice(0, index + 1).filter((other) => !other.loco).length }));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.consist}>
      {labelled.map(({ unit, number: n }, index) => {
        const sprite = unitSprite(unit);
        const width = sprite.rows[0].length * PX;
        const what = unit.loco
          ? t(`Locomotief ${seriesName(unit.type)}`, `Locomotive ${seriesName(unit.type)}`)
          : unit.first
            ? t(`Rijtuig ${n}, eerste klas`, `Carriage ${n}, first class`)
            : t(`Rijtuig ${n}, tweede klas`, `Carriage ${n}, second class`);
        const extras = [unit.toilet ? t('toilet', 'toilet') : null, unit.bikes ? t('fietsen', 'bikes') : null].filter(Boolean);
        return (
          <View
            key={index}
            style={[styles.unit, { width }]}
            accessible
            accessibilityLabel={[what, unit.loco ? null : seriesName(unit.type), ...extras].filter(Boolean).join(', ')}
          >
            <View style={styles.unitIcons}>
              {unit.toilet ? <Toilet color={COLORS.muted} size={13} /> : null}
              {unit.bikes ? <Bike color={COLORS.muted} size={13} /> : null}
            </View>
            <PixelSprite sprite={sprite} size={width} />
            <View style={styles.track} />
            <Text style={[styles.unitLabel, unit.first && styles.unitFirst]} numberOfLines={1}>
              {unit.loco ? t('Locomotief', 'Locomotive') : unit.first ? t(`${n} · 1e klas`, `${n} · 1st class`) : t(`${n} · 2e klas`, `${n} · 2nd class`)}
            </Text>
            <Text style={styles.unitSeries} numberOfLines={1}>
              {seriesName(unit.type)}
            </Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

const RAIL = 28;

const styles = StyleSheet.create({
  summary: { ...TYPE.body, color: COLORS.body, marginBottom: SPACING.md },
  pin: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    height: 48,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
    marginBottom: SPACING.lg,
  },
  pinPressed: { opacity: 0.7 },
  pinText: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.onSelected },
  row: { flexDirection: 'row', gap: SPACING.sm },
  timeCol: { width: 52, alignItems: 'flex-end', paddingTop: 1 },
  time: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  stopTime: { ...TYPE.small, color: COLORS.body, fontVariant: ['tabular-nums'] },
  late: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.dangerInk },
  struck: { textDecorationLine: 'line-through', color: COLORS.muted },
  rail: { width: RAIL, alignItems: 'center' },
  line: { flex: 1, width: 3, backgroundColor: COLORS.strong, minHeight: 10 },
  dashed: { flex: 1, width: 0, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: COLORS.muted, minHeight: 40 },
  board: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.selected,
  },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: COLORS.strong, backgroundColor: COLORS.surface },
  stopDot: { width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: COLORS.strong, backgroundColor: COLORS.surface, marginTop: 3 },
  body: { flex: 1, gap: 3, paddingBottom: SPACING.lg },
  stopBody: { flex: 1, paddingBottom: SPACING.sm },
  station: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  stopName: { ...TYPE.body, fontSize: 15, color: COLORS.body },
  platform: { ...TYPE.small, color: COLORS.muted },
  changed: { color: COLORS.dangerInk, fontFamily: FONTS.semibold },
  vehicle: { ...TYPE.body, fontSize: 15, color: COLORS.body },
  vehicleName: { fontFamily: FONTS.semibold, color: COLORS.strong },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  small: { ...TYPE.small, color: COLORS.muted },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, alignSelf: 'flex-start' },
  toggleText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  pressed: { opacity: 0.6 },
  transfer: { flex: 1, justifyContent: 'center', gap: 2, paddingVertical: SPACING.md },
  transferText: { ...TYPE.body, fontSize: 15, color: COLORS.ink },
  composition: { gap: SPACING.sm, paddingBottom: SPACING.xs },
  consist: { gap: PX, paddingVertical: SPACING.xs },
  unit: { alignItems: 'center', gap: 4 },
  unitIcons: { flexDirection: 'row', gap: 4, height: 14 },
  track: { alignSelf: 'stretch', height: 2, marginTop: -4, marginHorizontal: -PX, backgroundColor: COLORS.line2 },
  unitLabel: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.body },
  unitFirst: { color: COLORS.strong },
  unitSeries: { ...TYPE.small, fontSize: 12, marginTop: -4, color: COLORS.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    ...TYPE.small,
    color: COLORS.body,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
    overflow: 'hidden',
  },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  factText: { ...TYPE.small, color: COLORS.body },
});
