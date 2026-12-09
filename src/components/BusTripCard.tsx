import {
  Bell,
  BellRing,
  Bus,
  Check,
  ChevronLeft,
  ChevronRight,
  Footprints,
  House,
  TrainFront,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBusRide } from '../api/contract';
import {
  alarmAt,
  chooseBus,
  currentTime,
  planTrip,
  homeAfter,
  leaveFor,
  setBusAlarm,
  shortPlace,
  syncBusAlarm,
  trainArrives,
  trainDeparts,
  transferMinutes,
  useBusAlarm,
  useBusChoices,
  useBusPrefs,
  useBusRides,
  type BusLegSpec,
  type LegPlan,
  type Side,
  type TripPlan,
} from '../bus';
import { formatTime } from '../format';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import type { Train, Trip } from '../trains';
import { CARD_SHADOW } from './HomeSection';
import { Sheet } from './planning/PlanningSheets';
import { TrainDetail } from './TrainDetail';
import { TrainHeader, TrainRow } from './TrainCard';

type Locale = 'nl' | 'en';

const clockOf = (ms: number, locale: Locale) => formatTime(new Date(ms).toISOString(), locale);
const ms = (iso: string) => Date.parse(iso);
const minutesBetween = (a: number, b: number) => Math.max(0, Math.round((b - a) / 60_000));

function span(minutes: number): string {
  return minutes >= 60 ? `${Math.floor(minutes / 60)}u ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`;
}

/**
 * Naar huis met de bus erbij (december 2026, voorstel B uit
 * https://claude.ai/artifact/RiqScNhdzRXnvRvCNFG3eg): per trein wanneer je weg moet,
 * de rit deur tot deur als balk (stappen, bus, wachten, trein, bus), en wanneer je
 * aankomt. Een tik op een rit toont ze als lijn (voorstel C), en daar kies je een
 * andere bus. Onderaan het seintje en de twee borden: alle bussen, alle treinen.
 *
 * Komt in de plaats van de treinkaart zodra er een adres gekozen is; zie `src/bus.ts`.
 */
export function BusTripCard({
  trip,
  legs,
  trains,
  trainsFailed,
  tick,
  locale,
}: {
  trip: Trip;
  legs: { first: BusLegSpec | null; last: BusLegSpec | null };
  trains: Train[] | null;
  trainsFailed: boolean;
  tick: number;
  locale: Locale;
}) {
  const router = useTabRouter();
  const prefs = useBusPrefs();
  const choices = useBusChoices();
  const alarm = useBusAlarm();
  const first = useBusRides(legs.first, prefs.maxWalk, tick);
  const last = useBusRides(legs.last, prefs.maxWalk, tick);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [board, setBoard] = useState<'bus' | 'train' | null>(null);
  const [detail, setDetail] = useState<Train | null>(null);

  const now = currentTime();
  // Kan De Lijn niet gelezen worden, dan rekent de rit zonder die bus, en niet met "geen bus".
  const firstSpec = legs.first && !first.unavailable && first.rides ? legs.first : null;
  const lastSpec = legs.last && !last.unavailable && last.rides ? legs.last : null;
  const busLoading =
    (legs.first && first.rides === null && !first.failed && !first.unavailable) ||
    (legs.last && last.rides === null && !last.failed && !last.unavailable);
  const plans = useMemo(
    () =>
      (trains ?? []).map((train) =>
        planTrip(train, { spec: firstSpec, rides: first.rides }, { spec: lastSpec, rides: last.rides }, prefs, choices),
      ),
    // `tick` rekent elke minuut opnieuw, ook zonder nieuwe gegevens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trains, firstSpec, lastSpec, first.rides, last.rides, prefs, choices, tick],
  );

  // Een andere bus of een bus die later rijdt: het seintje schuift mee.
  const signature = plans.map((plan) => `${plan.train.key}:${plan.leaveAt}:${plan.first?.chosen?.id ?? ''}`).join('|');
  useEffect(() => {
    void syncBusAlarm(plans);
    // Enkel wanneer er iets veranderde dat het seintje raakt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  const firstReachable = plans.find((plan) => plan.reachable) ?? null;
  const alarmPlan = alarm ? (plans.find((plan) => plan.train.key === alarm.key) ?? null) : null;
  const buttonPlan = alarmPlan ?? firstReachable;
  const opened = plans.find((plan) => plan.train.key === openKey) ?? null;

  const title = trip.direction === 'out' ? t('Naar huis', 'Going home') : t('Terug naar Leuven', 'Back to Leuven');
  const route = `${legs.first ? shortPlace(legs.first.place) : trip.from.name} → ${legs.last ? shortPlace(legs.last.place) : trip.to.name}`;
  const busDown = (legs.first && !firstSpec && !busLoading) || (legs.last && !lastSpec && !busLoading);

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <House color={COLORS.onYellow} size={20} />
        </View>
        <View style={styles.headText}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {trip.once ? `${route} · ${t('dit weekend', 'this weekend')}` : route}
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

      <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <LegendItem swatch={styles.swatchBus} label={t('bus', 'bus')} />
        <LegendItem swatch={styles.swatchTrain} label={t('trein', 'train')} />
        <LegendItem swatch={styles.swatchWait} label={t('wachten', 'waiting')} />
        <LegendItem swatch={styles.swatchWalk} label={t('stappen', 'walking')} />
      </View>

      <View style={[styles.grid, styles.gridHead]}>
        <Text style={[styles.colHead, styles.colLeave]}>{t('WEG', 'LEAVE')}</Text>
        <Text style={[styles.colHead, styles.colBar]}>{t('DEUR TOT DEUR', 'DOOR TO DOOR')}</Text>
        <Text style={[styles.colHead, styles.colEnd, styles.right]}>
          {trip.direction === 'out' ? t('THUIS', 'HOME') : t('AANKOMST', 'ARRIVE')}
        </Text>
      </View>

      {trains === null ? (
        <Status
          text={
            trainsFailed
              ? t('De treinen konden niet geladen worden. Over een minuut opnieuw.', 'Could not load the trains. Trying again in a minute.')
              : t('Treinen ophalen', 'Loading trains')
          }
        />
      ) : trains.length === 0 ? (
        <Status text={t('Geen treinen meer gevonden.', 'No more trains found.')} />
      ) : busLoading ? (
        <Status text={t('Bussen ophalen', 'Loading buses')} />
      ) : (
        plans.map((plan) => (
          <PlanRow
            key={plan.train.key}
            plan={plan}
            first={plan === firstReachable}
            now={now}
            locale={locale}
            onOpen={() => setOpenKey(plan.train.key)}
          />
        ))
      )}
      {busDown ? (
        <Status
          text={t(
            'De bussen van De Lijn zijn nu niet te lezen; je ziet enkel de treinen.',
            'The De Lijn buses cannot be read right now; you only see the trains.',
          )}
        />
      ) : null}

      <View style={styles.footer}>
        {buttonPlan ? <AlarmButton plan={buttonPlan} active={alarmPlan === buttonPlan} now={now} locale={locale} /> : <View style={styles.flex} />}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Alle bussen', 'All buses')}
          onPress={() => setBoard('bus')}
          style={({ pressed }) => [styles.round, pressed && styles.pressed]}
        >
          <Bus color={COLORS.strong} size={20} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Alle treinen', 'All trains')}
          onPress={() => setBoard('train')}
          style={({ pressed }) => [styles.round, pressed && styles.pressed]}
        >
          <TrainFront color={COLORS.strong} size={20} />
        </Pressable>
      </View>

      {opened ? (
        <TripSheet
          plan={opened}
          trip={trip}
          locale={locale}
          now={now}
          alarmActive={alarmPlan === opened}
          onTrain={() => {
            setOpenKey(null);
            setDetail(opened.train);
          }}
          onClose={() => setOpenKey(null)}
        />
      ) : null}
      {board === 'bus' ? (
        <BusBoard plans={plans} legs={{ first: firstSpec, last: lastSpec }} first={first.rides} last={last.rides} now={now} locale={locale} onClose={() => setBoard(null)} />
      ) : null}
      {board === 'train' ? (
        <Sheet visible title={trip.direction === 'out' ? t('Treinen naar huis', 'Trains home') : t('Treinen naar Leuven', 'Trains to Leuven')} onClose={() => setBoard(null)}>
          <Text style={styles.sheetLead}>{`${trip.from.name} → ${trip.to.name}`}</Text>
          <View style={styles.boardCard}>
            <TrainHeader />
            {(trains ?? []).map((train) => (
              <TrainRow
                key={train.key}
                train={train}
                first={train === firstReachable?.train}
                direction={trip.direction}
                locale={locale}
                onOpen={() => {
                  setBoard(null);
                  setDetail(train);
                }}
              />
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setBoard(null);
              router.push('/treinen');
            }}
            style={({ pressed }) => [styles.sheetLink, pressed && styles.pressed]}
          >
            <Text style={styles.sheetLinkText}>{t('Andere rit plannen', 'Plan another journey')}</Text>
            <ChevronRight color={COLORS.muted} size={16} />
          </Pressable>
        </Sheet>
      ) : null}
      {detail ? <TrainDetail train={detail} locale={locale} onClose={() => setDetail(null)} /> : null}
    </View>
  );
}

function LegendItem({ swatch, label }: { swatch: object; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={swatch} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

function Status({ text }: { text: string }) {
  return (
    <View style={styles.status}>
      <Text style={styles.statusText}>{text}</Text>
    </View>
  );
}

function LineBadge({ line, small = false }: { line: string; small?: boolean }) {
  return (
    <View style={[styles.badge, small && styles.badgeSmall]}>
      <Text style={[styles.badgeText, small && styles.badgeTextSmall]}>{line}</Text>
    </View>
  );
}

/* ---------- Eén rij: weg, de balk, aankomst ---------- */

function PlanRow({ plan, first, now, locale, onOpen }: { plan: TripPlan; first: boolean; now: number; locale: Locale; onOpen: () => void }) {
  const { train } = plan;
  const delay = Math.round(train.delay / 60);
  const bus1 = plan.first?.chosen ?? null;
  const bus2 = plan.last?.chosen ?? null;
  const parts = [
    bus1 ? t(`${clockOf(ms(bus1.departs), locale)} bus`, `${clockOf(ms(bus1.departs), locale)} bus`) : null,
    t(`${clockOf(train.departs, locale)} trein`, `${clockOf(train.departs, locale)} train`),
    bus2 ? t(`${clockOf(ms(bus2.departs), locale)} bus`, `${clockOf(ms(bus2.departs), locale)} bus`) : null,
  ].filter(Boolean);
  const missing =
    plan.first && !bus1 ? t('geen bus die op tijd is', 'no bus in time') : plan.last && !bus2 ? t('geen bus erna', 'no bus after') : null;
  const leaveIn = minutesBetween(now, plan.leaveAt);
  const gone = !plan.reachable;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('Toont de reis als lijn, en daar kies je een andere bus', 'Shows the journey as a line, where you can pick another bus')}
      accessibilityLabel={[
        t(`Weg om ${clockOf(plan.leaveAt, locale)}`, `Leave at ${clockOf(plan.leaveAt, locale)}`),
        parts.join(', '),
        delay > 0 ? t(`trein ${delay} minuten later`, `train ${delay} minutes late`) : null,
        t(`aankomst om ${clockOf(plan.endAt, locale)}`, `arrive at ${clockOf(plan.endAt, locale)}`),
        gone ? t('niet meer haalbaar', 'no longer possible') : null,
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={onOpen}
      style={({ pressed }) => [styles.grid, styles.row, first && styles.rowFirst, gone && styles.rowGone, pressed && styles.pressed]}
    >
      <View style={styles.colLeave}>
        <Text style={[styles.leave, first && styles.leaveFirst, gone && styles.struck]}>{clockOf(plan.leaveAt, locale)}</Text>
        {first ? (
          <Text style={styles.leaveIn}>{leaveIn <= 0 ? t('nu', 'now') : t(`over ${leaveIn} min`, `in ${leaveIn} min`)}</Text>
        ) : null}
      </View>
      <View style={[styles.colBar, styles.barWrap]}>
        <TripBar plan={plan} />
        <Text style={styles.barText} numberOfLines={2}>
          {gone && plan.first ? t('Die bus is al weg', 'That bus has left') : parts.join(' · ')}
          {!gone && delay > 0 ? <Text style={styles.late}>{` +${delay}`}</Text> : null}
          {!gone && missing ? <Text style={styles.late}>{` · ${missing}`}</Text> : null}
        </Text>
      </View>
      <Text style={[styles.colEnd, styles.end, first && styles.endFirst]}>{clockOf(plan.endAt, locale)}</Text>
    </Pressable>
  );
}

/** De rit in stukken, elk zo breed als het duurt. */
function TripBar({ plan }: { plan: TripPlan }) {
  const { train } = plan;
  const bus1 = plan.first?.chosen ?? null;
  const bus2 = plan.last?.chosen ?? null;
  const dep = trainDeparts(train);
  const arr = trainArrives(train);
  const pieces: { kind: 'walk' | 'bus' | 'wait' | 'train'; minutes: number; label?: string }[] = [];
  if (bus1) {
    pieces.push({ kind: 'walk', minutes: minutesBetween(plan.leaveAt, ms(bus1.departs)) });
    pieces.push({ kind: 'bus', minutes: minutesBetween(ms(bus1.departs), ms(bus1.arrives)), label: bus1.line });
    pieces.push({ kind: 'wait', minutes: minutesBetween(ms(bus1.arrives), dep) });
  }
  pieces.push({
    kind: 'train',
    minutes: minutesBetween(dep, arr),
    label: train.platform ? t(`${train.kind || 'trein'} · sp ${train.platform}`, `${train.kind || 'train'} · tr ${train.platform}`) : train.kind,
  });
  if (bus2) {
    pieces.push({ kind: 'wait', minutes: minutesBetween(arr, ms(bus2.departs)) });
    pieces.push({ kind: 'bus', minutes: minutesBetween(ms(bus2.departs), ms(bus2.arrives)), label: bus2.line });
    pieces.push({ kind: 'walk', minutes: bus2.walk });
  }
  return (
    <View style={styles.bar}>
      {pieces
        .filter((piece) => piece.minutes > 0)
        .map((piece, index) =>
          piece.kind === 'walk' ? (
            <View key={index} style={[styles.walk, { flex: piece.minutes }]} />
          ) : piece.kind === 'wait' ? (
            <View key={index} style={[styles.wait, { flex: piece.minutes }]} />
          ) : (
            <View key={index} style={[piece.kind === 'bus' ? styles.busPiece : styles.trainPiece, { flex: piece.minutes }]}>
              <Text style={piece.kind === 'bus' ? styles.busPieceText : styles.trainPieceText} numberOfLines={1}>
                {piece.label}
              </Text>
            </View>
          ),
        )}
    </View>
  );
}

/* ---------- Het seintje ---------- */

function AlarmButton({ plan, active, now, locale, wide = true }: { plan: TripPlan; active: boolean; now: number; locale: Locale; wide?: boolean }) {
  const when = alarmAt(plan);
  const [busy, setBusy] = useState(false);
  if (!active && when <= now) {
    return (
      <View style={[styles.alarm, styles.alarmIdle, wide && styles.flex]}>
        <Text style={styles.alarmIdleText}>
          {plan.leaveAt <= now ? t('Nu vertrekken', 'Leave now') : t(`Vertrek om ${clockOf(plan.leaveAt, locale)}`, `Leave at ${clockOf(plan.leaveAt, locale)}`)}
        </Text>
      </View>
    );
  }
  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    const ok = await setBusAlarm(active ? null : plan);
    setBusy(false);
    if (!ok) {
      Alert.alert(
        t('Meldingen staan uit', 'Notifications are off'),
        t('Zet meldingen voor VTK aan in de instellingen van je toestel om een seintje te krijgen.', 'Turn on notifications for VTK in your device settings to get a reminder.'),
      );
    }
  };
  const label = active
    ? t(`Seintje om ${clockOf(when, locale)} staat aan`, `Reminder at ${clockOf(when, locale)} is on`)
    : t(`Seintje om ${clockOf(when, locale)}`, `Remind me at ${clockOf(when, locale)}`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, busy }}
      accessibilityHint={
        active
          ? t('Tik om het seintje weg te halen', 'Tap to remove the reminder')
          : t(`Een melding vijf minuten voor je om ${clockOf(plan.leaveAt, locale)} weg moet`, `A notification five minutes before you leave at ${clockOf(plan.leaveAt, locale)}`)
      }
      onPress={toggle}
      style={({ pressed }) => [styles.alarm, active ? styles.alarmOn : styles.alarmOff, wide && styles.flex, pressed && styles.pressed]}
    >
      {active ? <BellRing color={COLORS.okInk} size={16} /> : <Bell color={COLORS.onSelectedAccent} size={16} />}
      <Text style={active ? styles.alarmOnText : styles.alarmOffText} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ---------- De reis als lijn ---------- */

type RailKind = 'start' | 'stop' | 'end';
type After = 'walk' | 'bus' | 'train' | null;

function Stop({
  time,
  extra,
  title,
  rail,
  after,
  children,
  onPress,
  hint,
  strong = false,
}: {
  time: string;
  extra?: string | null;
  title: string;
  rail: RailKind;
  after: After;
  children?: React.ReactNode;
  onPress?: () => void;
  hint?: string;
  strong?: boolean;
}) {
  const body = (
    <View style={styles.stop}>
      <View style={styles.stopTime}>
        <Text style={[styles.stopClock, strong && styles.stopClockStrong]}>{time}</Text>
        {extra ? <Text style={styles.late}>{extra}</Text> : null}
      </View>
      <View style={styles.rail}>
        {rail === 'start' ? (
          <View style={styles.dotStart} />
        ) : rail === 'end' ? (
          <View style={styles.dotEnd}>
            <House color={COLORS.onYellow} size={12} />
          </View>
        ) : (
          <View style={styles.dot} />
        )}
        {after ? <View style={after === 'walk' ? styles.railWalk : after === 'bus' ? styles.railBus : styles.railTrain} /> : null}
      </View>
      <View style={styles.stopBody}>
        <Text style={[styles.stopTitle, strong && styles.stopTitleStrong]}>{title}</Text>
        {children}
      </View>
      {onPress ? (
        <View style={styles.stopMore}>
          <Text style={styles.stopMoreText}>{hint}</Text>
          <ChevronRight color={COLORS.muted} size={16} />
        </View>
      ) : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [pressed && styles.stopPressed]}>
      {body}
    </Pressable>
  );
}

function TripSheet({
  plan,
  trip,
  locale,
  now,
  alarmActive,
  onTrain,
  onClose,
}: {
  plan: TripPlan;
  trip: Trip;
  locale: Locale;
  now: number;
  alarmActive: boolean;
  onTrain: () => void;
  onClose: () => void;
}) {
  const prefs = useBusPrefs();
  const [picking, setPicking] = useState<Side | null>(null);
  const { train } = plan;
  const bus1 = plan.first?.chosen ?? null;
  const bus2 = plan.last?.chosen ?? null;
  const dep = trainDeparts(train);
  const arr = trainArrives(train);
  const delay = Math.round(train.delay / 60);
  const arrDelay = Math.round(train.arrivalDelay / 60);
  const leg = train.legs[0];
  const total = minutesBetween(plan.leaveAt, plan.endAt);

  if (picking) {
    const legPlan = picking === 'first' ? plan.first : plan.last;
    return (
      <Sheet
        visible
        title={picking === 'first' ? t('Bus naar het station', 'Bus to the station') : t('Bus van het station', 'Bus from the station')}
        onClose={onClose}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => setPicking(null)}
          hitSlop={6}
          style={({ pressed }) => [styles.backRow, pressed && styles.pressed]}
        >
          <ChevronLeft color={COLORS.strong} size={18} />
          <Text style={styles.backText}>{t('Je reis', 'Your journey')}</Text>
        </Pressable>
        {legPlan ? (
          <BusOptions
            plan={plan}
            leg={legPlan}
            transfer={prefs.transfer}
            now={now}
            locale={locale}
            onPick={(ride) => {
              chooseBus(train, legPlan.spec.side, ride === legPlan.recommended ? null : ride);
              setPicking(null);
            }}
          />
        ) : null}
      </Sheet>
    );
  }

  return (
    <Sheet visible title={t('Je reis', 'Your journey')} onClose={onClose}>
      <Text style={styles.sheetLead}>
        {t(
          `Weg om ${clockOf(plan.leaveAt, locale)} · aankomst om ${clockOf(plan.endAt, locale)} · ${span(total)}`,
          `Leave at ${clockOf(plan.leaveAt, locale)} · arrive at ${clockOf(plan.endAt, locale)} · ${span(total)}`,
        )}
      </Text>
      {plan.reachable ? (
        <View style={styles.sheetAlarm}>
          <AlarmButton plan={plan} active={alarmActive} now={now} locale={locale} />
        </View>
      ) : (
        <Text style={styles.gone}>{t('Deze rit haal je niet meer.', 'You can no longer make this journey.')}</Text>
      )}

      <View style={styles.line}>
        {plan.first ? (
          bus1 ? (
            <>
              <Stop time={clockOf(plan.leaveAt, locale)} title={shortPlace(plan.first.spec.place)} rail="start" after="walk" strong>
                <WalkText minutes={bus1.walk} to={bus1.from} />
              </Stop>
              <Stop
                time={clockOf(ms(bus1.departs), locale)}
                extra={busDelay(bus1)}
                title={bus1.from}
                rail="stop"
                after="bus"
                onPress={() => setPicking('first')}
                hint={t('Andere bus', 'Other bus')}
              >
                <BusLine ride={bus1} />
              </Stop>
              <Stop time={clockOf(ms(bus1.arrives), locale)} title={bus1.to} rail="stop" after="walk">
                <TransferText minutes={transferMinutes(plan, 'first', bus1)} wanted={prefs.transfer} what="train" />
              </Stop>
            </>
          ) : (
            <Stop
              time="--:--"
              title={shortPlace(plan.first.spec.place)}
              rail="start"
              after="walk"
              onPress={plan.first.options.length > 0 ? () => setPicking('first') : undefined}
              hint={t('Kies een bus', 'Pick a bus')}
            >
              <Text style={styles.stopSub}>{t('Geen bus die op tijd aan het station is.', 'No bus reaches the station in time.')}</Text>
            </Stop>
          )
        ) : null}

        <Stop
          time={clockOf(train.departs, locale)}
          extra={delay > 0 ? `+${delay}` : null}
          title={train.platform ? t(`${trip.from.name}, spoor ${train.platform}`, `${trip.from.name}, track ${train.platform}`) : trip.from.name}
          rail={plan.first ? 'stop' : 'start'}
          after="train"
          onPress={onTrain}
          hint={t('Details', 'Details')}
          strong={!plan.first}
        >
          <Text style={styles.stopSub}>
            {[
              train.kind,
              leg?.direction ? t(`richting ${leg.direction}`, `towards ${leg.direction}`) : null,
              span(minutesBetween(dep, arr)),
              train.transfers > 0 ? (train.transfers === 1 ? t('1 overstap', '1 change') : t(`${train.transfers} overstappen`, `${train.transfers} changes`)) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {train.canceled ? <Text style={styles.late}>{t('afgeschaft', 'cancelled')}</Text> : null}
        </Stop>

        <Stop
          time={clockOf(train.arrives, locale)}
          extra={arrDelay > 0 ? `+${arrDelay}` : null}
          title={trip.to.name}
          rail={plan.last ? 'stop' : 'end'}
          after={plan.last ? 'walk' : null}
          strong={!plan.last}
        >
          {plan.last && bus2 ? <TransferText minutes={transferMinutes(plan, 'last', bus2)} wanted={prefs.transfer} what="bus" /> : null}
        </Stop>

        {plan.last ? (
          bus2 ? (
            <>
              <Stop
                time={clockOf(ms(bus2.departs), locale)}
                extra={busDelay(bus2)}
                title={bus2.from}
                rail="stop"
                after="bus"
                onPress={() => setPicking('last')}
                hint={t('Andere bus', 'Other bus')}
              >
                <BusLine ride={bus2} />
              </Stop>
              <Stop time={clockOf(ms(bus2.arrives), locale)} title={bus2.to} rail="stop" after="walk">
                <WalkText minutes={bus2.walk} to={shortPlace(plan.last.spec.place)} />
              </Stop>
              <Stop time={clockOf(plan.endAt, locale)} title={shortPlace(plan.last.spec.place)} rail="end" after={null} strong />
            </>
          ) : (
            <Stop
              time="--:--"
              title={shortPlace(plan.last.spec.place)}
              rail="end"
              after={null}
              onPress={plan.last.options.length > 0 ? () => setPicking('last') : undefined}
              hint={t('Kies een bus', 'Pick a bus')}
            >
              <Text style={styles.stopSub}>{t('Geen bus meer die aansluit.', 'No connecting bus.')}</Text>
            </Stop>
          )
        ) : null}
      </View>

      {plan.first?.picked || plan.last?.picked ? (
        <Text style={styles.note}>
          {t('Je koos zelf een bus; die blijft bewaard voor deze trein.', 'You picked a bus yourself; it stays saved for this train.')}
        </Text>
      ) : null}
      <Text style={styles.source}>
        {t(
          'Bussen van De Lijn, treinen van iRail. Een tik op een bus toont de andere.',
          'Buses from De Lijn, trains from iRail. Tap a bus to see the others.',
        )}
      </Text>
    </Sheet>
  );
}

function busDelay(ride: AppBusRide): string | null {
  const minutes = Math.round((ms(ride.departs) - ms(ride.departsPlanned)) / 60_000);
  return minutes > 0 ? `+${minutes}` : null;
}

function BusLine({ ride }: { ride: AppBusRide }) {
  return (
    <View style={styles.inline}>
      <LineBadge line={ride.line} small />
      <Text style={styles.stopSub} numberOfLines={1}>
        {[ride.headsign ? t(`richting ${ride.headsign}`, `towards ${ride.headsign}`) : null, `${minutesBetween(ms(ride.departs), ms(ride.arrives))} min`]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      {ride.cancelled ? <Text style={styles.late}>{t('rijdt niet', 'cancelled')}</Text> : null}
    </View>
  );
}

function WalkText({ minutes, to }: { minutes: number; to: string }) {
  return (
    <View style={styles.inline}>
      <Footprints color={COLORS.muted} size={14} />
      <Text style={styles.stopSub}>{t(`${minutes} min stappen naar ${to}`, `${minutes} min walk to ${to}`)}</Text>
    </View>
  );
}

function TransferText({ minutes, wanted, what }: { minutes: number; wanted: number; what: 'train' | 'bus' }) {
  const tight = minutes < wanted;
  const text =
    what === 'train'
      ? t(`${minutes} min om over te stappen op de trein`, `${minutes} min to change to the train`)
      : t(`${minutes} min tot de bus`, `${minutes} min until the bus`);
  return <Text style={[styles.stopSub, tight && styles.tight]}>{tight ? t(`Krap: ${text}`, `Tight: ${text}`) : text}</Text>;
}

/** De bussen die je voor dit stuk kan nemen, ook de krappe. */
function BusOptions({
  plan,
  leg,
  transfer,
  now,
  locale,
  onPick,
}: {
  plan: TripPlan;
  leg: LegPlan;
  transfer: number;
  now: number;
  locale: Locale;
  onPick: (ride: AppBusRide) => void;
}) {
  if (leg.options.length === 0) {
    return <Text style={styles.statusText}>{t('Geen bussen voor deze trein.', 'No buses for this train.')}</Text>;
  }
  return (
    <>
      <Text style={styles.sheetLead}>
        {leg.spec.side === 'first'
          ? t(
              `Voor de trein van ${clockOf(plan.train.departs, locale)}. Aangeraden is de laatste met minstens ${transfer} min om over te stappen.`,
              `For the ${clockOf(plan.train.departs, locale)} train. Recommended is the last one with at least ${transfer} min to change.`,
            )
          : t(
              `Na de trein van ${clockOf(plan.train.departs, locale)}. Aangeraden is de eerste met minstens ${transfer} min om over te stappen.`,
              `After the ${clockOf(plan.train.departs, locale)} train. Recommended is the first one with at least ${transfer} min to change.`,
            )}
      </Text>
      <View style={styles.boardCard}>
        {leg.options.map((ride, index) => {
          const minutes = transferMinutes(plan, leg.spec.side, ride);
          const tight = minutes < transfer;
          const chosen = ride === leg.chosen;
          const recommended = ride === leg.recommended;
          const left = leg.spec.side === 'first' && ms(ride.departs) < now - 60_000;
          const disabled = ride.cancelled || left;
          return (
            <Pressable
              key={ride.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: chosen, disabled }}
              disabled={disabled}
              onPress={() => onPick(ride)}
              style={({ pressed }) => [styles.option, index > 0 && styles.optionLine, chosen && styles.optionChosen, disabled && styles.rowGone, pressed && styles.pressed]}
            >
              <LineBadge line={ride.line} />
              <View style={styles.optionBody}>
                <Text style={[styles.optionTime, ride.cancelled && styles.struck]}>
                  {`${clockOf(ms(ride.departs), locale)} → ${clockOf(ms(ride.arrives), locale)}`}
                  {busDelay(ride) ? <Text style={styles.late}>{`  ${busDelay(ride)}`}</Text> : null}
                </Text>
                <Text style={styles.optionSub} numberOfLines={2}>
                  {leg.spec.side === 'first'
                    ? t(
                        `${ride.from}, ${ride.walk} min stappen · weg om ${clockOf(leaveFor(ride), locale)}`,
                        `${ride.from}, ${ride.walk} min walk · leave at ${clockOf(leaveFor(ride), locale)}`,
                      )
                    : t(
                        `${ride.to}, ${ride.walk} min stappen · thuis om ${clockOf(homeAfter(ride), locale)}`,
                        `${ride.to}, ${ride.walk} min walk · home at ${clockOf(homeAfter(ride), locale)}`,
                      )}
                </Text>
                <View style={styles.inline}>
                  {ride.cancelled ? (
                    <Text style={styles.late}>{t('Rijdt niet', 'Cancelled')}</Text>
                  ) : left ? (
                    <Text style={styles.optionSub}>{t('Al weg', 'Already left')}</Text>
                  ) : (
                    <Text style={[styles.optionSub, tight ? styles.tight : styles.okText]}>
                      {tight
                        ? t(`Krap: ${minutes} min overstappen`, `Tight: ${minutes} min to change`)
                        : t(`${minutes} min overstappen`, `${minutes} min to change`)}
                    </Text>
                  )}
                  {recommended ? (
                    <View style={styles.pill}>
                      <Text style={styles.pillText}>{t('Aangeraden', 'Recommended')}</Text>
                    </View>
                  ) : null}
                </View>
              </View>
              {chosen ? <Check color={COLORS.strong} size={20} /> : null}
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.note}>
        {t(
          'Wat je kiest, blijft bewaard voor deze trein, ook als je de app sluit. Het seintje schuift mee.',
          'Your choice stays saved for this train, even if you close the app. The reminder moves along.',
        )}
      </Text>
    </>
  );
}

/* ---------- Alle bussen ---------- */

function BusBoard({
  plans,
  legs,
  first,
  last,
  now,
  locale,
  onClose,
}: {
  plans: TripPlan[];
  legs: { first: BusLegSpec | null; last: BusLegSpec | null };
  first: AppBusRide[] | null;
  last: AppBusRide[] | null;
  now: number;
  locale: Locale;
  onClose: () => void;
}) {
  const prefs = useBusPrefs();
  const [side, setSide] = useState<Side>(legs.first ? 'first' : 'last');
  const spec = side === 'first' ? legs.first : legs.last;
  const rides = ((side === 'first' ? first : last) ?? []).filter((ride) => ms(ride.departs) >= now - 60_000).slice(0, 14);
  const margin = prefs.transfer * 60_000;
  const trains = plans.map((plan) => plan.train);

  const caption = (ride: AppBusRide): { text: string; tight: boolean } | null => {
    if (side === 'first') {
      const fits = trains.find((train) => trainDeparts(train) >= ms(ride.arrives) + margin);
      const tight = trains.find((train) => trainDeparts(train) >= ms(ride.arrives) && trainDeparts(train) < ms(ride.arrives) + margin);
      if (tight && (!fits || trainDeparts(tight) < trainDeparts(fits))) {
        return { text: t(`krap voor de ${clockOf(tight.departs, locale)}`, `tight for the ${clockOf(tight.departs, locale)}`), tight: true };
      }
      return fits ? { text: t(`voor de ${clockOf(fits.departs, locale)}`, `for the ${clockOf(fits.departs, locale)}`), tight: false } : null;
    }
    const after = [...trains].reverse().find((train) => trainArrives(train) + margin <= ms(ride.departs));
    return after ? { text: t(`na de ${clockOf(after.departs, locale)}`, `after the ${clockOf(after.departs, locale)}`), tight: false } : null;
  };

  return (
    <Sheet visible title={t('Bussen', 'Buses')} onClose={onClose}>
      {legs.first && legs.last ? (
        <View style={styles.segment}>
          {(['first', 'last'] as const).map((item) => {
            const active = side === item;
            const label = item === 'first' ? t('Naar het station', 'To the station') : t('Van het station', 'From the station');
            return (
              <Pressable
                key={item}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setSide(item)}
                style={[styles.segmentItem, active && styles.segmentActive]}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {spec ? (
        <Text style={styles.sheetLead}>
          {side === 'first' ? `${shortPlace(spec.place)} → ${spec.station.name}` : `${spec.station.name} → ${shortPlace(spec.place)}`}
        </Text>
      ) : null}
      {rides.length === 0 ? (
        <Text style={styles.statusText}>{t('Geen bussen meer gevonden.', 'No more buses found.')}</Text>
      ) : (
        <View style={styles.boardCard}>
          {rides.map((ride, index) => {
            const inMin = minutesBetween(now, ms(ride.departs));
            const info = caption(ride);
            return (
              <View key={ride.id} style={[styles.option, index > 0 && styles.optionLine, ride.cancelled && styles.rowGone]}>
                <LineBadge line={ride.line} />
                <View style={styles.optionBody}>
                  <Text style={styles.optionTitle} numberOfLines={1}>
                    {side === 'first' ? ride.from : ride.headsign || ride.to}
                  </Text>
                  <Text style={[styles.optionSub, info?.tight ? styles.tight : info ? styles.okText : null]} numberOfLines={1}>
                    {ride.cancelled
                      ? t('rijdt niet', 'cancelled')
                      : [
                          side === 'first'
                            ? t(`${ride.walk} min stappen`, `${ride.walk} min walk`)
                            : t(`tot ${ride.to}`, `to ${ride.to}`),
                          info?.text,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                  </Text>
                </View>
                <View style={styles.boardTime}>
                  <Text style={[styles.boardIn, ride.cancelled && styles.struck]}>
                    {inMin <= 0 ? t('nu', 'now') : inMin < 60 ? `${inMin} min` : clockOf(ms(ride.departs), locale)}
                  </Text>
                  <Text style={styles.optionSub}>
                    {clockOf(ms(ride.departs), locale)}
                    {busDelay(ride) ? <Text style={styles.late}>{` ${busDelay(ride)}`}</Text> : null}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
      <Text style={styles.source}>{t('Realtime van De Lijn, ongeveer twee uur vooruit.', 'Real-time from De Lijn, about two hours ahead.')}</Text>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  pressed: { opacity: 0.6 },
  flex: { flex: 1 },
  right: { textAlign: 'right' },
  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 8 },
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

  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingBottom: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { fontFamily: FONTS.regular, fontSize: 12, color: COLORS.muted },
  swatchBus: { width: 14, height: 10, borderRadius: 3, backgroundColor: COLORS.yellow },
  swatchTrain: { width: 14, height: 10, borderRadius: 3, backgroundColor: COLORS.strong },
  swatchWait: { width: 14, height: 4, borderRadius: 2, backgroundColor: COLORS.line2 },
  swatchWalk: { width: 14, height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: COLORS.muted },

  grid: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  gridHead: { paddingVertical: 6 },
  colHead: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1, color: COLORS.muted },
  colLeave: { width: 60 },
  colBar: { flex: 1 },
  colEnd: { width: 50 },
  row: { paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  rowFirst: { backgroundColor: COLORS.lowBg },
  rowGone: { opacity: 0.45 },
  leave: { fontFamily: FONTS.bold, fontSize: 18, letterSpacing: -0.4, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  leaveFirst: { fontSize: 19 },
  leaveIn: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.okInk },
  struck: { textDecorationLine: 'line-through' },
  end: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, textAlign: 'right', fontVariant: ['tabular-nums'] },
  endFirst: { fontFamily: FONTS.bold, fontSize: 16 },
  barWrap: { gap: 6 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 22 },
  walk: { height: 0, borderTopWidth: 2, borderStyle: 'dashed', borderColor: COLORS.muted, minWidth: 4 },
  wait: { height: 4, borderRadius: 2, backgroundColor: COLORS.line2, minWidth: 3 },
  busPiece: {
    height: 22,
    borderRadius: 6,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 18,
    overflow: 'hidden',
  },
  busPieceText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.onYellow },
  trainPiece: {
    height: 22,
    borderRadius: 6,
    backgroundColor: COLORS.strong,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 24,
    overflow: 'hidden',
    paddingHorizontal: 2,
  },
  trainPieceText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.surface },
  barText: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16, color: COLORS.body },
  late: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.dangerInk },
  status: { paddingHorizontal: 14, paddingVertical: SPACING.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  statusText: { ...TYPE.small, color: COLORS.muted },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alarm: {
    height: 44,
    borderRadius: RADIUS.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  alarmOff: { backgroundColor: COLORS.selected },
  alarmOffText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.onSelected },
  alarmOn: { backgroundColor: COLORS.okBg },
  alarmOnText: { fontFamily: FONTS.bold, fontSize: 14, color: COLORS.okInk },
  alarmIdle: { backgroundColor: COLORS.wash },
  alarmIdleText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },

  badge: {
    minWidth: 30,
    height: 24,
    paddingHorizontal: 5,
    borderRadius: 6,
    backgroundColor: COLORS.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeSmall: { minWidth: 22, height: 18, borderRadius: 5, paddingHorizontal: 4 },
  badgeText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.surface },
  badgeTextSmall: { fontSize: 11 },

  sheetLead: { ...TYPE.small, color: COLORS.body, marginBottom: SPACING.md },
  sheetAlarm: { flexDirection: 'row', marginBottom: SPACING.lg },
  gone: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.dangerInk, marginBottom: SPACING.md },
  line: { marginBottom: SPACING.md },
  stop: { flexDirection: 'row', gap: SPACING.sm, minHeight: 52 },
  stopPressed: { opacity: 0.6 },
  stopTime: { width: 48, paddingTop: 2 },
  stopClock: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.body, fontVariant: ['tabular-nums'] },
  stopClockStrong: { fontFamily: FONTS.bold, color: COLORS.ink },
  rail: { width: 22, alignItems: 'center' },
  dot: { marginTop: 5, width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: COLORS.strong, backgroundColor: COLORS.surface },
  dotStart: { marginTop: 4, width: 14, height: 14, borderRadius: 7, backgroundColor: COLORS.okInk },
  dotEnd: {
    marginTop: 1,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railWalk: { flex: 1, width: 0, marginTop: 3, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: COLORS.muted },
  railBus: { flex: 1, marginTop: 2, width: 6, borderRadius: 3, backgroundColor: COLORS.yellow },
  railTrain: { flex: 1, marginTop: 2, width: 6, borderRadius: 3, backgroundColor: COLORS.strong },
  stopBody: { flex: 1, gap: 3, paddingBottom: SPACING.lg },
  stopTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  stopTitleStrong: { fontFamily: FONTS.bold },
  stopSub: { flexShrink: 1, fontFamily: FONTS.regular, fontSize: 13, lineHeight: 18, color: COLORS.body },
  stopMore: { flexDirection: 'row', alignItems: 'flex-start', gap: 2, paddingTop: 2 },
  stopMoreText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  tight: { fontFamily: FONTS.semibold, color: COLORS.lowInk },
  okText: { color: COLORS.okInk },
  note: { ...TYPE.small, color: COLORS.muted, marginTop: SPACING.sm },
  source: { ...TYPE.small, color: COLORS.muted, marginTop: SPACING.md },

  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: SPACING.sm, marginBottom: SPACING.sm },
  backText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  boardCard: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  option: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.md, paddingVertical: 12 },
  optionLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  optionChosen: { backgroundColor: COLORS.paper2 },
  optionBody: { flex: 1, gap: 2 },
  optionTime: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  optionTitle: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  optionSub: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16, color: COLORS.muted },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: COLORS.okBg },
  pillText: { fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.okInk },
  boardTime: { alignItems: 'flex-end' },
  boardIn: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink },

  segment: { flexDirection: 'row', padding: 3, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash, marginBottom: SPACING.md },
  segmentItem: { flex: 1, height: 38, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: COLORS.selected },
  segmentText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body },
  segmentTextActive: { color: COLORS.onSelected },
  sheetLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: SPACING.md,
    marginTop: SPACING.sm,
  },
  sheetLinkText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
});
