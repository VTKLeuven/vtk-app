import { Bell, BellRing, CalendarPlus, Check, ChevronLeft, ChevronRight, Footprints, House, MapPin, Pin, TrainFront } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBusRide, AppPoint } from '../api/contract';
import {
  alarmAt,
  chooseBus,
  currentTime,
  homeAfter,
  leaveFor,
  setBusAlarm,
  setBusOff,
  shortPlace,
  trainArrives,
  trainDeparts,
  transferMinutes,
  useBusPrefs,
  type LegPlan,
  type Side,
  type TripPlan,
} from '../bus';
import { formatTime } from '../format';
import { t } from '../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import type { Train, Trip } from '../trains';
import { chooseTripCalendar } from '../tripCalendar';
import { useApp } from '../state/app';
import { Sheet } from './planning/PlanningSheets';
import { hasInAppMap, openInMaps, StopMapSheet } from './StopMap';
import { LegView, timeline, Transfer } from './TrainDetail';

type Locale = 'nl' | 'en';

const clockOf = (ms: number, locale: Locale) => formatTime(new Date(ms).toISOString(), locale);
const ms = (iso: string) => Date.parse(iso);
const minutesBetween = (a: number, b: number) => Math.max(0, Math.round((b - a) / 60_000));

export function span(minutes: number): string {
  return minutes >= 60 ? `${Math.floor(minutes / 60)}u ${String(minutes % 60).padStart(2, '0')}` : `${minutes} min`;
}

function changesOf(train: Train): string {
  return train.transfers === 0
    ? t('rechtstreeks', 'direct')
    : train.transfers === 1
      ? t('1 overstap', '1 change')
      : t(`${train.transfers} overstappen`, `${train.transfers} changes`);
}

/**
 * De hele reis in één scherm (9 december 2026): tot dan waren "Je reis" (met de bus)
 * en "Reisdetails" (de treinen) twee bladen die grotendeels hetzelfde toonden. Nu staat
 * alles hier, in de rustige vorm van de reisdetails: stappen, de bus in de kleur van
 * zijn lijn met een speldje naar de kaart, elke trein met zijn tussenstops en
 * samenstelling, de overstappen, en thuis. Bovenaan de melding en "Ik neem deze".
 *
 * Zonder `plan` (Treinen) enkel de treinen. Een andere bus kiezen, of deze keer zonder
 * bus, gebeurt in hetzelfde blad.
 */
export function JourneySheet({
  train,
  plan = null,
  trip = null,
  locale,
  now: givenNow,
  alarmActive = false,
  onPin,
  onClose,
}: {
  train: Train;
  plan?: TripPlan | null;
  trip?: Trip | null;
  locale: Locale;
  now?: number;
  alarmActive?: boolean;
  /** "Ik neem deze": enkel waar de rit nog niet vaststaat. */
  onPin?: () => void;
  onClose: () => void;
}) {
  const prefs = useBusPrefs();
  const signedIn = Boolean(useApp().viewer);
  const [picking, setPicking] = useState<Side | null>(null);
  const now = givenNow ?? currentTime();
  const legs = train.legs;
  const firstLeg = legs[0];
  const lastLeg = legs[legs.length - 1];

  if (picking && plan) {
    const legPlan = picking === 'first' ? plan.first : plan.last;
    return (
      <Sheet
        visible
        title={picking === 'first' ? t('Bus naar het station', 'Bus to the station') : t('Bus van het station', 'Bus from the station')}
        onClose={onClose}
      >
        <Pressable accessibilityRole="button" onPress={() => setPicking(null)} hitSlop={6} style={({ pressed }) => [styles.backRow, pressed && styles.pressed]}>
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

  // Zonder bus en te ver om te stappen begint (of eindigt) de reis aan het station.
  const atPlace = (leg: LegPlan | null | undefined): leg is LegPlan => Boolean(leg) && !(leg!.skipped && leg!.spec.walk === null);
  const start = atPlace(plan?.first) ? shortPlace(plan.first.spec.place) : (firstLeg?.from.station ?? trip?.from.name ?? '');
  const end = atPlace(plan?.last) ? shortPlace(plan.last.spec.place) : (lastLeg?.to.station ?? trip?.to.name ?? '');
  const leaveAt = plan ? plan.leaveAt : trainDeparts(train);
  const endAt = plan ? plan.endAt : trainArrives(train);
  const showAlarm = plan !== null && plan.reachable && (alarmActive || alarmAt(plan) > now);
  const reachable = plan ? plan.reachable : !train.canceled;

  return (
    <Sheet visible title={t('Je reis', 'Your journey')} onClose={onClose}>
      <Text style={styles.route}>{`${start} → ${end}`}</Text>
      <Text style={styles.summary}>
        {`${clockOf(leaveAt, locale)} → ${clockOf(endAt, locale)} · ${span(minutesBetween(leaveAt, endAt))} · ${changesOf(train)}`}
      </Text>

      {reachable ? (
        <View style={styles.actions}>
          {showAlarm && plan ? <AlarmButton plan={plan} active={alarmActive} now={now} locale={locale} /> : null}
          {onPin ? (
            <Pressable
              accessibilityRole="button"
              accessibilityHint={t('Zet deze rit vast bovenaan Voor jou op Home, tot je aankomt', 'Pins this journey at the top of For you on Home until you arrive')}
              onPress={onPin}
              style={({ pressed }) => [styles.pin, showAlarm ? styles.pinQuiet : styles.pinMain, pressed && styles.pressed]}
            >
              <Pin color={showAlarm ? COLORS.strong : COLORS.onSelectedAccent} size={16} />
              <Text style={showAlarm ? styles.pinQuietText : styles.pinMainText} numberOfLines={1}>
                {t('Ik neem deze', 'I’ll take this')}
              </Text>
            </Pressable>
          ) : null}
          {/* De rit in de agenda van je telefoon (december 2026), om vooruit te plannen. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('In agenda', 'Add to calendar')}
            accessibilityHint={t(
              'Zet deze rit, met de bus, in je VTK-planning of in de agenda van je telefoon',
              'Adds this journey, with the bus, to your VTK planning or your phone calendar',
            )}
            onPress={() => chooseTripCalendar(train, plan, trip, locale, signedIn)}
            style={({ pressed }) => [styles.pin, showAlarm || onPin ? styles.calendarRound : styles.pinQuiet, pressed && styles.pressed]}
          >
            <CalendarPlus color={COLORS.strong} size={17} />
            {showAlarm || onPin ? null : <Text style={styles.pinQuietText}>{t('In agenda', 'Add to calendar')}</Text>}
          </Pressable>
        </View>
      ) : !reachable && plan ? (
        <Text style={styles.gone}>{t('Deze rit haal je niet meer.', 'You can no longer make this journey.')}</Text>
      ) : null}

      <View>
        {plan?.first ? <FirstPart plan={plan} leg={plan.first} transfer={prefs.transfer} locale={locale} onPick={() => setPicking('first')} /> : null}

        {legs.length > 0 ? (
          legs.map((leg, index) => (
            <View key={`${leg.vehicle}-${index}`}>
              <LegView leg={leg} locale={locale} />
              {index < legs.length - 1 ? <Transfer arrive={leg.to} leave={legs[index + 1].from} /> : null}
            </View>
          ))
        ) : (
          <PlainTrain train={train} trip={trip} locale={locale} />
        )}

        {plan?.last ? <LastPart plan={plan} leg={plan.last} transfer={prefs.transfer} locale={locale} onPick={() => setPicking('last')} /> : null}
      </View>

      {plan?.first?.picked || plan?.last?.picked ? (
        <Text style={styles.note}>{t('Je koos zelf een bus; die blijft bewaard voor deze trein.', 'You picked a bus yourself; it stays saved for this train.')}</Text>
      ) : null}
    </Sheet>
  );
}

/* ---------- De regels van de reis ---------- */

/** Een regel: het uur, de rail (een teken en de lijn naar de volgende regel), en wat er gebeurt. */
function Row({
  time,
  late,
  strongTime = false,
  mark,
  line,
  children,
}: {
  time?: string | null;
  late?: string | null;
  strongTime?: boolean;
  mark: React.ReactNode;
  line: 'train' | 'walk' | { color: string } | null;
  children: React.ReactNode;
}) {
  return (
    <View style={timeline.row}>
      <View style={timeline.timeCol}>
        {time ? <Text style={[timeline.time, strongTime && styles.timeStrong]}>{time}</Text> : null}
        {late ? <Text style={timeline.late}>{late}</Text> : null}
      </View>
      <View style={timeline.rail}>
        {mark}
        {line === 'train' ? (
          <View style={timeline.line} />
        ) : line === 'walk' ? (
          <View style={styles.walkLine} />
        ) : line ? (
          <View style={[timeline.line, { backgroundColor: line.color }]} />
        ) : null}
      </View>
      <View style={timeline.body}>{children}</View>
    </View>
  );
}

/** Een stuk zonder eigen uur: stappen of overstappen, met een stippellijn. */
function Between({ children }: { children: React.ReactNode }) {
  return (
    <View style={timeline.row}>
      <View style={timeline.timeCol} />
      <View style={timeline.rail}>
        <View style={timeline.dashed} />
      </View>
      <View style={timeline.transfer}>{children}</View>
    </View>
  );
}

function WalkMark() {
  return (
    <View style={styles.walkMark}>
      <Footprints color={COLORS.strong} size={13} />
    </View>
  );
}

function HomeMark() {
  return (
    <View style={styles.homeMark}>
      <House color={COLORS.onYellow} size={13} />
    </View>
  );
}

/** Een knop als de toggles van de reisdetails: "Andere bus", "Zonder bus". */
function Link({ label, onPress, hint }: { label: string; onPress: () => void; hint?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint={hint} onPress={onPress} hitSlop={4} style={({ pressed }) => [timeline.toggle, pressed && styles.pressed]}>
      <Text style={timeline.toggleText}>{label}</Text>
      <ChevronRight color={COLORS.strong} size={16} />
    </Pressable>
  );
}

function busDelay(ride: AppBusRide): string | null {
  const minutes = Math.round((ms(ride.departs) - ms(ride.departsPlanned)) / 60_000);
  return minutes > 0 ? `+${minutes}` : null;
}

/** De bus zelf: de halte met het speldje, de lijn in haar kleur en waar ze naartoe rijdt. */
function BusBoard({
  ride,
  locale,
  from,
  children,
}: {
  ride: AppBusRide;
  locale: Locale;
  /** Van waar je naar de halte stapt: je kot, waar je bent, of het station. */
  from?: { name: string; at: AppPoint } | null;
  children?: React.ReactNode;
}) {
  return (
    <Row time={clockOf(ms(ride.departs), locale)} late={busDelay(ride)} mark={<LineBadge ride={ride} small />} line={{ color: lineTint(ride) }}>
      <StopName name={ride.from} at={ride.fromAt ?? null} from={from} />
      <Text style={timeline.vehicle}>
        <Text style={timeline.vehicleName}>{t(`Bus ${ride.line}`, `Bus ${ride.line}`)}</Text>
        {ride.headsign ? t(`  naar ${ride.headsign}`, `  to ${ride.headsign}`) : ''}
      </Text>
      <Text style={timeline.small}>
        {[t(`${minutesBetween(ms(ride.departs), ms(ride.arrives))} min rijden`, `${minutesBetween(ms(ride.departs), ms(ride.arrives))} min ride`), ride.realtime ? t('live', 'live') : null]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      {ride.cancelled ? <Text style={timeline.late}>{t('Rijdt niet', 'Cancelled')}</Text> : null}
      {children}
    </Row>
  );
}

/**
 * De naam van een halte, met een speldje: de kaart in de app (`StopMap.tsx`), met de halte
 * en van waar je stapt, of in een build zonder kaart de kaart-app met de weg ernaartoe.
 */
function StopName({ name, at, from }: { name: string; at: AppPoint | null; from?: { name: string; at: AppPoint } | null }) {
  const [open, setOpen] = useState(false);
  if (!at) return <Text style={timeline.station}>{name}</Text>;
  const inApp = hasInAppMap();
  return (
    <>
      <StopMapSheet visible={open} stop={{ name, at }} from={from ?? null} onClose={() => setOpen(false)} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`${name}, toon op de kaart`, `${name}, show on the map`)}
        accessibilityHint={
          inApp
            ? t('Toont de halte op de kaart', 'Shows the stop on the map')
            : t('Opent de kaart met de weg naar deze halte', 'Opens the map with the way to this stop')
        }
        onPress={() => (inApp ? setOpen(true) : openInMaps(at, name))}
        hitSlop={6}
        style={({ pressed }) => [styles.stopName, pressed && styles.pressed]}
      >
        <Text style={[timeline.station, styles.stopNameText]}>{name}</Text>
        <View style={styles.mapButton}>
          <MapPin color={COLORS.strong} size={15} />
        </View>
      </Pressable>
    </>
  );
}


/** Van je adres naar het station: stappen, de bus, overstappen. Of zonder bus. */
function FirstPart({ plan, leg, transfer, locale, onPick }: { plan: TripPlan; leg: LegPlan; transfer: number; locale: Locale; onPick: () => void }) {
  const place = shortPlace(leg.spec.place);
  const bus = leg.chosen;
  const platform = plan.train.legs[0]?.from.platform ?? plan.train.platform;
  if (leg.skipped) {
    return (
      <>
        <Row time={leg.spec.walk !== null ? clockOf(plan.leaveAt, locale) : null} strongTime mark={<WalkMark />} line="walk">
          <Text style={timeline.station}>{place}</Text>
          <Text style={timeline.small}>
            {leg.spec.walk !== null
              ? t(`Zonder bus: ${leg.spec.walk} min stappen naar het station`, `No bus: ${leg.spec.walk} min walk to the station`)
              : t('Zonder bus naar het station', 'To the station without the bus')}
          </Text>
          <SkipNote leg={leg} />
        </Row>
      </>
    );
  }
  if (!bus) {
    return (
      <Row time="--:--" mark={<WalkMark />} line="walk">
        <Text style={timeline.station}>{place}</Text>
        <Text style={timeline.small}>{t('Geen bus die op tijd aan het station is.', 'No bus reaches the station in time.')}</Text>
        {leg.options.length > 0 ? <Link label={t('Kies een bus', 'Pick a bus')} onPress={onPick} /> : null}
      </Row>
    );
  }
  const wait = transferMinutes(plan, 'first', bus);
  return (
    <>
      <Row time={clockOf(plan.leaveAt, locale)} strongTime mark={<WalkMark />} line="walk">
        <Text style={timeline.station}>{place}</Text>
        <Text style={timeline.small}>{t(`${bus.walk} min stappen naar de halte`, `${bus.walk} min walk to the stop`)}</Text>
      </Row>
      <BusBoard ride={bus} locale={locale} from={{ name: place, at: { lat: leg.spec.place.lat, lon: leg.spec.place.lon } }}>
        <Link label={t('Andere bus', 'Other bus')} onPress={onPick} />
      </BusBoard>
      <Row time={clockOf(ms(bus.arrives), locale)} mark={<View style={timeline.dot} />} line={null}>
        <Text style={timeline.station}>{bus.to}</Text>
      </Row>
      <Between>
        <Text style={[timeline.transferText, wait < transfer && styles.tight]}>
          {wait < transfer
            ? t(`Krap: ${wait} min om over te stappen`, `Tight: ${wait} min to change`)
            : t(`${wait} min om over te stappen`, `${wait} min to change`)}
        </Text>
        {platform ? <Text style={timeline.small}>{t(`Naar spoor ${platform}`, `To track ${platform}`)}</Text> : null}
      </Between>
    </>
  );
}

/** Van het station naar je adres: overstappen, de bus, stappen, thuis. Of zonder bus. */
function LastPart({ plan, leg, transfer, locale, onPick }: { plan: TripPlan; leg: LegPlan; transfer: number; locale: Locale; onPick: () => void }) {
  const place = shortPlace(leg.spec.place);
  const bus = leg.chosen;
  if (leg.skipped) {
    return (
      <>
        <Between>
          <Text style={timeline.transferText}>
            {leg.spec.walk !== null
              ? t(`Zonder bus: ${leg.spec.walk} min stappen`, `No bus: ${leg.spec.walk} min walk`)
              : t('Zonder bus', 'No bus')}
          </Text>
          <SkipNote leg={leg} />
        </Between>
        {leg.spec.walk !== null ? (
          <Row time={clockOf(plan.endAt, locale)} strongTime mark={<HomeMark />} line={null}>
            <Text style={[timeline.station, styles.endName]}>{place}</Text>
          </Row>
        ) : null}
      </>
    );
  }
  if (!bus) {
    return (
      <Between>
        <Text style={timeline.transferText}>{t('Geen bus meer die aansluit.', 'No connecting bus.')}</Text>
        {leg.options.length > 0 ? <Link label={t('Kies een bus', 'Pick a bus')} onPress={onPick} /> : null}
      </Between>
    );
  }
  const wait = transferMinutes(plan, 'last', bus);
  return (
    <>
      <Between>
        <Text style={[timeline.transferText, wait < transfer && styles.tight]}>
          {wait < transfer ? t(`Krap: ${wait} min tot de bus`, `Tight: ${wait} min until the bus`) : t(`${wait} min tot de bus`, `${wait} min until the bus`)}
        </Text>
      </Between>
      <BusBoard
        ride={bus}
        locale={locale}
        from={
          leg.spec.station.lat !== undefined && leg.spec.station.lon !== undefined
            ? { name: leg.spec.station.name, at: { lat: leg.spec.station.lat, lon: leg.spec.station.lon } }
            : null
        }
      >
        <Link label={t('Andere bus', 'Other bus')} onPress={onPick} />
      </BusBoard>
      <Row time={clockOf(ms(bus.arrives), locale)} mark={<View style={timeline.dot} />} line="walk">
        <Text style={timeline.station}>{bus.to}</Text>
        <Text style={timeline.small}>{t(`${bus.walk} min stappen`, `${bus.walk} min walk`)}</Text>
      </Row>
      <Row time={clockOf(plan.endAt, locale)} strongTime mark={<HomeMark />} line={null}>
        <Text style={[timeline.station, styles.endName]}>{place}</Text>
      </Row>
    </>
  );
}

/** Onder een stuk zonder bus: waarom, en de weg terug naar de bus. */
function SkipNote({ leg }: { leg: LegPlan }) {
  if (leg.skipped === 'always') {
    return (
      <Text style={timeline.small}>
        {t('Je neemt hier nooit de bus. Dat zet je aan onder Naar huis.', 'You never take the bus here. Change that under Going home.')}
      </Text>
    );
  }
  return <Link label={t('Bus weer aan', 'Bus back on')} onPress={() => setBusOff(null)} />;
}

/** Een trein zonder stukken (gegevens van voor december 2026): één regel. */
function PlainTrain({ train, trip, locale }: { train: Train; trip: Trip | null; locale: Locale }) {
  const delay = Math.round(train.delay / 60);
  return (
    <Row time={clockOf(train.departs, locale)} late={delay > 0 ? `+${delay}` : null} mark={<View style={timeline.board}><TrainFront color={COLORS.onSelected} size={13} /></View>} line="train">
      <Text style={timeline.station}>{trip?.from.name ?? ''}</Text>
      {train.platform ? <Text style={timeline.platform}>{t(`Spoor ${train.platform}`, `Track ${train.platform}`)}</Text> : null}
      <Text style={timeline.vehicle}>{train.kind}</Text>
    </Row>
  );
}

/* ---------- De lijn ---------- */

const isWhite = (hex: string) => /^#F{6}$/i.test(hex);

/** De kleur van de lijn op de rail: het vlak, of de rand als het vlak wit is. */
function lineTint(ride: AppBusRide): string {
  const color = ride.color;
  if (!color) return COLORS.strong;
  return isWhite(color.background) ? color.border : color.background;
}

/** Het lijnnummer zoals op de bus en aan de halte: lijn 2 geel met zwart. */
export function LineBadge({ ride, small = false }: { ride: AppBusRide; small?: boolean }) {
  const color = ride.color;
  const background = color?.background ?? COLORS.strong;
  const border = color && color.border !== color.background ? color.border : null;
  return (
    <View
      style={[styles.badge, small && styles.badgeSmall, { backgroundColor: background }, border ? { borderColor: border, borderWidth: 1.5 } : null]}
      accessibilityLabel={t(`Bus ${ride.line}`, `Bus ${ride.line}`)}
    >
      <Text style={[styles.badgeText, small && styles.badgeTextSmall, { color: color?.text ?? COLORS.surface }]}>{ride.line}</Text>
    </View>
  );
}

/* ---------- De melding ---------- */

export function AlarmButton({ plan, active, now, locale, wide = true }: { plan: TripPlan; active: boolean; now: number; locale: Locale; wide?: boolean }) {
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
        t('Zet meldingen voor VTK aan in de instellingen van je toestel om een melding te krijgen.', 'Turn on notifications for VTK in your device settings to get a notification.'),
      );
    }
  };
  // Kort, want de knop staat naast "Ik neem deze" en de agenda; dat ze aan staat, zegt het belletje.
  const label = t(`Melding om ${clockOf(when, locale)}`, `Notify at ${clockOf(when, locale)}`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, busy }}
      accessibilityLabel={active ? t(`Melding om ${clockOf(when, locale)} staat aan`, `Notification at ${clockOf(when, locale)} is on`) : label}
      accessibilityHint={
        active
          ? t('Tik om de melding weg te halen', 'Tap to remove the notification')
          : t(`Een melding vijf minuten voor je om ${clockOf(plan.leaveAt, locale)} weg moet`, `A notification five minutes before you leave at ${clockOf(plan.leaveAt, locale)}`)
      }
      onPress={toggle}
      style={({ pressed }) => [styles.alarm, active ? styles.alarmOn : styles.alarmOff, wide && styles.flex, pressed && styles.pressed]}
    >
      {active ? <BellRing color={COLORS.okInk} size={16} /> : <Bell color={COLORS.onSelectedAccent} size={16} />}
      <Text style={active ? styles.alarmOnText : styles.alarmOffText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {label}
      </Text>
    </Pressable>
  );
}

/* ---------- Een andere bus ---------- */

/** De bussen die je voor dit stuk kan nemen, ook de krappe, en deze keer zonder bus. */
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
  const first = leg.spec.side === 'first';
  return (
    <>
      <Text style={styles.sheetLead}>
        {first
          ? [
              t(`Je trein vertrekt om ${clockOf(trainDeparts(plan.train), locale)}`, `Your train leaves at ${clockOf(trainDeparts(plan.train), locale)}`),
              plan.train.platform ? t(`spoor ${plan.train.platform}`, `track ${plan.train.platform}`) : null,
            ]
              .filter(Boolean)
              .join(', ')
          : t(`Je trein komt aan om ${clockOf(trainArrives(plan.train), locale)}`, `Your train arrives at ${clockOf(trainArrives(plan.train), locale)}`)}
      </Text>
      <View style={styles.boardCard}>
        {leg.options.length === 0 ? (
          <Text style={[styles.optionSub, styles.noOptions]}>{t('Geen bussen voor deze trein.', 'No buses for this train.')}</Text>
        ) : null}
        {leg.options.map((ride, index) => {
          const minutes = transferMinutes(plan, leg.spec.side, ride);
          const tight = minutes < transfer;
          const chosen = ride === leg.chosen;
          const recommended = ride === leg.recommended;
          const left = first && ms(ride.departs) < now - 60_000;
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
              <LineBadge ride={ride} />
              <View style={styles.optionBody}>
                <Text style={[styles.optionTime, ride.cancelled && styles.struck]}>
                  {first
                    ? `${clockOf(leaveFor(ride), locale)} → ${clockOf(ms(ride.arrives), locale)}`
                    : `${clockOf(ms(ride.departs), locale)} → ${clockOf(homeAfter(ride), locale)}`}
                  {busDelay(ride) ? <Text style={styles.late}>{`  ${busDelay(ride)}`}</Text> : null}
                </Text>
                <Text style={styles.optionSub} numberOfLines={2}>
                  {first
                    ? t(`${ride.from} om ${clockOf(ms(ride.departs), locale)} · ${ride.walk} min stappen`, `${ride.from} at ${clockOf(ms(ride.departs), locale)} · ${ride.walk} min walk`)
                    : t(`tot ${ride.to} · ${ride.walk} min stappen`, `to ${ride.to} · ${ride.walk} min walk`)}
                </Text>
                <View style={styles.inline}>
                  {ride.cancelled ? (
                    <Text style={styles.late}>{t('Rijdt niet', 'Cancelled')}</Text>
                  ) : left ? (
                    <Text style={styles.optionSub}>{t('Al weg', 'Already left')}</Text>
                  ) : (
                    <Text style={[styles.optionSub, tight ? styles.tight : styles.okText]}>
                      {tight ? t(`Krap: ${minutes} min overstappen`, `Tight: ${minutes} min to change`) : t(`${minutes} min overstappen`, `${minutes} min to change`)}
                    </Text>
                  )}
                  {recommended ? (
                    <View style={styles.recommended}>
                      <Text style={styles.recommendedText}>{t('Aangeraden', 'Recommended')}</Text>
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
          'Wat je kiest, blijft bewaard voor deze trein, ook als je de app sluit. De melding schuift mee.',
          'Your choice stays saved for this train, even if you close the app. The notification moves along.',
        )}
      </Text>
    </>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  flex: { flex: 1 },
  route: { fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.ink },
  summary: { ...TYPE.body, color: COLORS.body, marginBottom: SPACING.md, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.lg },
  pin: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    height: 44,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
  },
  pinMain: { flex: 1, backgroundColor: COLORS.selected },
  pinMainText: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.onSelected },
  pinQuiet: { backgroundColor: COLORS.wash, paddingHorizontal: SPACING.md, gap: 6 },
  pinQuietText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },
  calendarRound: { width: 44, paddingHorizontal: 0, backgroundColor: COLORS.wash },
  gone: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.dangerInk, marginBottom: SPACING.md },
  note: { ...TYPE.small, color: COLORS.body, marginTop: SPACING.sm },
  timeStrong: { fontFamily: FONTS.bold },
  endName: { fontFamily: FONTS.bold },
  tight: { fontFamily: FONTS.semibold, color: COLORS.lowInk },
  walkLine: { flex: 1, width: 0, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: COLORS.body, minHeight: 10 },
  walkMark: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.strong,
    backgroundColor: COLORS.surface,
  },
  homeMark: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.yellow },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: SPACING.lg },
  stopName: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, alignSelf: 'flex-start' },
  stopNameText: { flexShrink: 1 },
  mapButton: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },

  badge: { minWidth: 30, height: 24, paddingHorizontal: 5, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  badgeSmall: { minWidth: 24, height: 20, borderRadius: 5, paddingHorizontal: 4 },
  badgeText: { fontFamily: FONTS.bold, fontSize: 13 },
  badgeTextSmall: { fontSize: 11 },

  alarm: { height: 44, borderRadius: RADIUS.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: SPACING.md },
  alarmOff: { backgroundColor: COLORS.selected },
  alarmOffText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 13, color: COLORS.onSelected },
  alarmOn: { backgroundColor: COLORS.okBg },
  alarmOnText: { flexShrink: 1, fontFamily: FONTS.bold, fontSize: 13, color: COLORS.okInk },
  alarmIdle: { backgroundColor: COLORS.wash },
  alarmIdleText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },

  sheetLead: { ...TYPE.small, color: COLORS.body, marginBottom: SPACING.md },
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: SPACING.sm, marginBottom: SPACING.sm },
  backText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  boardCard: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden' },
  option: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.md, paddingVertical: 12 },
  optionLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  optionChosen: { backgroundColor: COLORS.okBg },
  optionBody: { flex: 1, gap: 2 },
  optionTime: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  optionSub: { fontFamily: FONTS.regular, fontSize: 12, lineHeight: 16, color: COLORS.body },
  noOptions: { paddingHorizontal: SPACING.md, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  walkBadge: { minWidth: 30, height: 24, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
  rowGone: { opacity: 0.45 },
  struck: { textDecorationLine: 'line-through' },
  late: { fontFamily: FONTS.bold, fontSize: 12, color: COLORS.dangerInk },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  okText: { color: COLORS.okInk },
  recommended: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill, backgroundColor: COLORS.okBg },
  recommendedText: { fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.okInk },
});
