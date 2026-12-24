import * as WebBrowser from 'expo-web-browser';
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CalendarSync,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Columns3,
  Eye,
  EyeOff,
  Flag,
  Link2,
  MapPin,
  Navigation,
  Pencil,
  RefreshCw,
  Repeat,
  ExternalLink,
  Trash2,
  Unlink,
  User,
  Users,
  X,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppPlanning, AppPlanningSession, AppRooms } from '../../api/contract';
import { cachedResource } from '../../api/useResource';
import { placeFor, ROOMS_RESOURCE } from '../../campus/match';
import { mondayOf, shortDay, toneOf, TYPE_LABELS, type Ref, type Tone } from '../../planning/grid';
import type { BlokView } from '../../planning/blok';
import { setCourseColour, TONE_LOOK, useCourseColours } from '../../planning/courseColors';
import type { PlanningHandle } from '../../planning/usePlanning';
import { useWide } from '../../layout';
import { COLORS, FONTS, LESSON_COLORS, ON_COURSE, PLANNING, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Button } from '../ui';
import { CARD_SHADOW } from '../HomeSection';
import { SlideSheet } from '../SlideSheet';
import { DeadlineForm } from './DeadlineForm';
import { t } from '../../i18n';
import { useKeyboardInset } from '../../keyboard';

/** De marge links en rechts in een blad, voor wie er een rooster in legt. */
export const SHEET_SIDE = SPACING.xl - 4;

/** Een blad dat van onder inschuift, op papier, zoals de rest van de app. */
export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  // Het blad ligt in een eigen Modal; zonder dit verdween een tekstveld erin
  // (een lessenrooster koppelen, een examen, een eigen item) achter het klavier.
  const keyboard = useKeyboardInset();
  const [scrollRef, onScrollLayout, onScroll] = useRevealFocused(keyboard);
  return (
    <SlideSheet
      visible={visible}
      onClose={onClose}
      style={[styles.sheet, { paddingBottom: keyboard }]}
    >
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={3}>
          {title}
        </Text>
        <Pressable onPress={onClose} hitSlop={12} accessibilityLabel={t('Sluiten', 'Close')} accessibilityRole="button">
          <X size={20} color={COLORS.muted} />
        </Pressable>
      </View>
      <ScrollView
        ref={scrollRef}
        // De marge onderaan hoort bij wat scrolt: onder de scroll bleef er een lege strook staan waar de lijst afbrak.
        contentContainerStyle={[styles.body, { paddingBottom: (keyboard > 0 ? 0 : insets.bottom) + SPACING.lg }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onLayout={onScrollLayout}
        onScroll={onScroll}
        scrollEventThrottle={32}
      >
        {children}
      </ScrollView>
    </SlideSheet>
  );
}

/**
 * Het tekstveld waarin je typt, in beeld boven het klavier (december 2026).
 *
 * Het blad groeit mee met het klavier (`useKeyboardInset`), maar zijn scroll bleef staan
 * waar ze stond: een veld onderaan, zoals "Wat wil je afwerken?" bij Waaraan werk je, viel
 * dan net achter het klavier en je zag niet wat je typte. Zodra het klavier er is en de
 * scroll daardoor korter werd, schuift die tot het veld met wat marge erboven staat.
 */
export function useRevealFocused(keyboard: number) {
  const ref = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const height = useRef(0);

  const reveal = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    const inner = ref.current?.getInnerViewRef();
    if (!input || !inner) return;
    input.measureLayout(
      inner,
      (_x, y, _width, inputHeight) => {
        const margin = SPACING.lg;
        const bottom = y + inputHeight + margin;
        if (bottom > offset.current + height.current) {
          ref.current?.scrollTo({ y: Math.max(0, bottom - height.current), animated: true });
        } else if (y - margin < offset.current) {
          ref.current?.scrollTo({ y: Math.max(0, y - margin), animated: true });
        }
      },
      // Het veld ligt niet in dit blad: niets te doen.
      () => {},
    );
  }, []);

  // Na het opkomen van het klavier, als de nieuwe paddingBottom al getekend is.
  useEffect(() => {
    if (keyboard <= 0) return;
    const timer = setTimeout(reveal, 80);
    return () => clearTimeout(timer);
  }, [keyboard, reveal]);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      height.current = event.nativeEvent.layout.height;
      if (keyboard > 0) reveal();
    },
    [keyboard, reveal],
  );
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.y;
  }, []);
  return [ref, onLayout, onScroll] as const;
}

/** Een regel met een actie: icoon, tekst, en eventueel een korte uitleg eronder. */
export function ActionRow({
  icon: Icon,
  label,
  hint,
  onPress,
  disabled,
  destructive,
}: {
  icon: typeof Check;
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  destructive?: boolean;
}) {
  const colour = destructive ? PLANNING.dangerText : COLORS.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Icon size={18} color={colour} />
      <View style={styles.rowText}>
        <Text style={[styles.rowLabel, { color: colour }]}>{label}</Text>
        {hint ? <Text style={styles.rowHint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

/** Wat er geselecteerd is, opgezocht in de nieuwste planning zodat het blad meeverandert. */
export type Selection = { kind: 'session' | 'item' | 'vtk'; id: string; occurrence?: string } | null;

export function selectionOf(ref: Ref): Selection {
  // Een privé item opent zijn eigen blad (`PersonalSheet`), niet dit.
  if (ref.kind === 'personal') return null;
  // Een les van een vriend ook (`FriendLessonSheet`).
  if (ref.kind === 'friend') return null;
  // Een examen of taak van de blokkalender opent Blok op die dag.
  if (ref.kind === 'blok') return null;
  // Een afspraak van je toestel (`PhoneEventSheet`).
  if (ref.kind === 'phone') return null;
  if (ref.kind === 'session') return { kind: 'session', id: ref.session.uid };
  if (ref.kind === 'item') return { kind: 'item', id: ref.item.id };
  return { kind: 'vtk', id: ref.event.id, occurrence: ref.occurrence.key };
}

function resolve(planning: AppPlanning, selection: Selection): Ref | null {
  if (!selection) return null;
  if (selection.kind === 'session') {
    const session = planning.sessions.find((s) => s.uid === selection.id);
    return session ? { kind: 'session', session } : null;
  }
  if (selection.kind === 'item') {
    const item = planning.items.find((i) => i.id === selection.id);
    return item ? { kind: 'item', item } : null;
  }
  const event = planning.vtkEvents.find((v) => v.id === selection.id);
  const occurrence = event?.occurrences.find((o) => o.key === selection.occurrence) ?? event?.occurrences[0];
  return event && occurrence ? { kind: 'vtk', event, occurrence } : null;
}

const range = (start: string | null, end: string | null) => (start ? (end ? `${start} - ${end}` : start) : null);

/**
 * Wat je met één les, deadline of VTK-evenement kan doen. Dezelfde handelingen
 * als het dialoogvenster op Burgieclan; wat je hier doet, staat daar ook.
 */
export function DetailSheet({
  handle,
  view,
  selection,
  onClose,
  onOpenEvent,
  onOpenCourse,
  onOpenRoom,
}: {
  handle: PlanningHandle;
  /** Voor de maand waarin je een andere dag kiest. */
  view: BlokView | null;
  selection: Selection;
  onClose: () => void;
  onOpenEvent: (id: string) => void;
  /** Het vak van Burgieclan in de app (`/vak/<id>`). */
  onOpenCourse: (id: string) => void;
  /** De lokalenzoeker, met de plaats van een les zoals het rooster ze schrijft. */
  onOpenRoom: (location: string) => void;
}) {
  const planning = handle.data;
  // Het laatste wat open stond, blijft staan terwijl het blad wegschuift: zonder
  // inhoud kromp het blad halverwege het sluiten en verschoot het.
  const [shown, setShown] = useState<Selection>(selection);
  // De deadline die je in dit blad wijzigt; opnieuw geopend begint het weer bij de details.
  const [editing, setEditing] = useState<string | null>(null);
  if (selection && selection !== shown) {
    setShown(selection);
    setEditing(null);
  }
  const visible = selection !== null;
  const ref = planning ? resolve(planning, selection ?? shown) : null;
  const busy = handle.busy;

  if (!planning || !ref) {
    return <Sheet visible={false} title="" onClose={onClose}>{null}</Sheet>;
  }

  if (ref.kind === 'vtk') {
    const { event, occurrence } = ref;
    return (
      <Sheet visible={visible} title={event.title} onClose={onClose}>
        <Text style={styles.kicker}>{t('VTK-evenement', 'VTK event')}</Text>
        <Fact label={t('Wanneer', 'When')} value={`${shortDay(occurrence.date)}${occurrence.allDay ? '' : `, ${range(occurrence.start, occurrence.end)}`}${occurrence.endDate !== occurrence.date ? t(` tot ${shortDay(occurrence.endDate)}`, ` to ${shortDay(occurrence.endDate)}`) : ''}`} />
        <Fact label="Moment" value={occurrence.label} />
        <Fact label={t('Waar', 'Where')} value={occurrence.location ?? event.location} />
        <View style={styles.actions}>
          <ActionRow
            icon={CalendarCheck}
            label={t('Bekijk het evenement', 'View the event')}
            onPress={() => {
              onClose();
              onOpenEvent(event.id);
            }}
          />
          <ActionRow
            icon={Trash2}
            label={t('Uit mijn planning halen', 'Remove from my planning')}
            hint={t('Het evenement blijft op de kalender staan; het verdwijnt enkel uit je planning en je geëxporteerde agenda.', 'The event stays on the calendar; it is only removed from your planning and your exported calendar.')}
            disabled={busy}
            destructive
            onPress={() => {
              void handle.run({ op: 'removeVtkEvent', vtkEventId: event.id }).then((ok) => ok && onClose());
            }}
          />
        </View>
      </Sheet>
    );
  }

  if (ref.kind === 'item') {
    const { item } = ref;
    if (editing === item.id && view) {
      return (
        <Sheet visible={visible} title={item.kind === 'deadline' ? t('Deadline wijzigen', 'Edit deadline') : t('Verplichte sessie wijzigen', 'Edit mandatory session')} onClose={onClose}>
          <DeadlineForm key={item.id} view={view} handle={handle} item={item} onDone={onClose} />
        </Sheet>
      );
    }
    return (
      <Sheet visible={visible} title={item.title} onClose={onClose}>
        <Text style={styles.kicker}>{item.kind === 'deadline' ? 'Deadline' : t('Verplichte sessie', 'Mandatory session')}</Text>
        <Fact label={t('Vak', 'Course')} value={item.subjectLabel} />
        <Fact
          label={item.kind === 'deadline' ? t('Tegen', 'Due') : t('Wanneer', 'When')}
          value={`${shortDay(item.date)}${item.time ? `, ${range(item.time, item.end)}` : item.kind === 'deadline' ? t(', einde van de dag', ', end of the day') : ''}`}
        />
        <Fact label={t('Notitie', 'Note')} value={item.note} />
        <View style={styles.actions}>
          <ActionRow
            icon={Check}
            label={item.done ? t('Niet meer afgevinkt', 'Uncheck') : t('Afvinken', 'Check off')}
            disabled={busy}
            onPress={() => void handle.run({ op: 'itemDone', id: item.id, value: !item.done })}
          />
          {/* Wijzigen maakt een nieuwe (`DeadlineForm`), en dan was het vinkje weg. */}
          {view && !item.done ? <ActionRow icon={Pencil} label={t('Wijzigen', 'Edit')} disabled={busy} onPress={() => setEditing(item.id)} /> : null}
          <ActionRow
            icon={Trash2}
            label={t('Verwijderen', 'Remove')}
            disabled={busy}
            destructive
            onPress={() =>
              Alert.alert(
                t('Deze deadline verwijderen?', 'Remove this deadline?'),
                t(
                  `"${item.title}" verdwijnt uit je planning, ook op Burgieclan en uit je geëxporteerde agenda. Je lessen en je andere deadlines blijven staan.`,
                  `"${item.title}" will be removed from your planning, also on Burgieclan and from your exported calendar. Your classes and other deadlines stay.`,
                ),
                [
                  { text: t('Annuleren', 'Cancel'), style: 'cancel' },
                  {
                    text: t('Verwijderen', 'Remove'),
                    style: 'destructive',
                    onPress: () => void handle.run({ op: 'deleteItem', id: item.id }).then((ok) => ok && onClose()),
                  },
                ],
              )
            }
          />
        </View>
      </Sheet>
    );
  }

  if (ref.kind === 'personal' || ref.kind === 'friend' || ref.kind === 'blok' || ref.kind === 'phone') return <Sheet visible={false} title="" onClose={onClose}>{null}</Sheet>;

  return (
    <SessionSheet
      key={ref.session.uid}
      visible={visible}
      handle={handle}
      session={ref.session}
      planning={planning}
      onClose={onClose}
      onOpenCourse={onOpenCourse}
      onOpenRoom={onOpenRoom}
    />
  );
}

/**
 * Eén les. Dit was eerst een lijst van zeven gelijke regels (afvinken, verplicht,
 * elke week verplicht, naar deze groep, verbergen, elke week verbergen, het vak),
 * en dat was te veel voor wat je meestal wil: afvinken, of deze ene les
 * verbergen. Nu staan die drie als knoppen bovenaan, met hun stand erin, en
 * zitten de wekelijkse regels achter "Elke week op dit uur". Wat je doet, blijft
 * hetzelfde als op Burgieclan.
 */
function SessionSheet({
  visible,
  handle,
  session,
  planning,
  onClose,
  onOpenCourse,
  onOpenRoom,
}: {
  visible: boolean;
  handle: PlanningHandle;
  session: AppPlanningSession;
  planning: AppPlanning;
  onClose: () => void;
  onOpenCourse: (id: string) => void;
  onOpenRoom: (location: string) => void;
}) {
  // Een vak uit de catalogus heeft een eigen scherm in de app; enkel zonder id blijft de link van Burgieclan over.
  const catalogue = /^course:(\d+)$/.exec(session.subject)?.[1] ?? null;
  const busy = handle.busy;
  const run = handle.run;
  const week = mondayOf(session.date);
  const parallel = planning.sessions.some(
    (other) => other.uid !== session.uid && other.course === session.course && mondayOf(other.date) === week,
  );
  const hasRule = session.mandatory === 'rule' || session.hidden === 'rule';
  const [weekly, setWeekly] = useState(hasRule);

  const toggleMandatory = () => {
    if (session.mandatory === 'rule' && session.mandatoryRule) {
      void run({ op: 'removeRule', id: session.mandatoryRule });
    } else {
      void run({ op: 'mandatory', uid: session.uid, value: session.mandatory === null });
    }
  };
  const toggleHidden = () => {
    if (session.hidden === 'rule' && session.hiddenRule) {
      void run({ op: 'removeRule', id: session.hiddenRule });
    } else {
      void run({ op: 'hide', uid: session.uid, value: session.hidden === null });
    }
  };

  return (
    <Sheet visible={visible} title={session.course} onClose={onClose}>
      <Text style={styles.kicker}>
        {TYPE_LABELS[session.type] ?? TYPE_LABELS.other}
        {session.code ? `, ${session.code}` : ''}
      </Text>
      <View style={styles.meta}>
        <MetaLine icon={Clock} text={`${shortDay(session.date)}, ${range(session.start, session.end)}`} />
        <MetaLine icon={MapPin} text={session.location} />
        <MetaLine icon={User} text={session.people} muted />
      </View>

      <View style={styles.toggles}>
        <Toggle
          icon={Check}
          label={session.done ? t('Afgevinkt', 'Checked off') : t('Afvinken', 'Check off')}
          active={session.done}
          disabled={busy}
          onPress={() => void run({ op: 'done', uid: session.uid, value: !session.done })}
        />
        <Toggle
          icon={Flag}
          label={t('Verplicht', 'Mandatory')}
          note={session.mandatory === 'rule' ? t('elke week', 'every week') : undefined}
          active={session.mandatory !== null}
          disabled={busy}
          onPress={toggleMandatory}
        />
        <Toggle
          icon={EyeOff}
          label={session.hidden ? t('Verborgen', 'Hidden') : t('Verbergen', 'Hide')}
          note={session.hidden === 'rule' ? t('elke week', 'every week') : undefined}
          active={session.hidden !== null}
          disabled={busy}
          onPress={toggleHidden}
        />
      </View>

      <CourseColour subject={session.subject} tone={toneOf(session.type)} />

      <View style={styles.actions}>
        <RouteRow
          location={session.location}
          onPress={(location) => {
            onClose();
            onOpenRoom(location);
          }}
        />
        {catalogue || session.courseUrl ? (
          <ActionRow
            icon={BookOpen}
            label={catalogue ? t('Vak openen', 'Open course') : t('Vak op Burgieclan', 'Course on Burgieclan')}
            hint={t('Cursussen, examens en samenvattingen.', 'Course notes, exams and summaries.')}
            onPress={() => {
              if (!catalogue) return void WebBrowser.openBrowserAsync(session.courseUrl as string);
              onClose();
              onOpenCourse(catalogue);
            }}
          />
        ) : null}

        {parallel && session.hidden === null ? (
          <ActionRow
            icon={Users}
            label={t('Ik ga naar deze groep', 'I go to this group')}
            hint={t('Verbergt de andere groepen van dit vak deze week.', 'Hides the other groups of this course this week.')}
            disabled={busy}
            onPress={() => void run({ op: 'keepOnly', uid: session.uid })}
          />
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: weekly }}
          onPress={() => setWeekly(!weekly)}
          style={({ pressed }) => [styles.row, styles.disclosure, pressed && styles.pressed]}
        >
          <Repeat size={18} color={COLORS.ink} />
          <View style={styles.rowText}>
            <Text style={styles.rowLabel}>{t('Elke week op dit uur', 'Every week at this time')}</Text>
          </View>
          {weekly ? <ChevronUp size={18} color={COLORS.muted} /> : <ChevronDown size={18} color={COLORS.muted} />}
        </Pressable>

        {weekly ? (
          <View style={styles.nested}>
            <Text style={styles.hint}>{t('Voor elke les van dit vak op deze dag, dit uur en in dit lokaal.', 'For every class of this course on this day, at this time and in this room.')}</Text>
            {session.mandatory === 'rule' && session.mandatoryRule ? (
              <ActionRow
                icon={Flag}
                label={t('Niet meer elke week verplicht', 'No longer mandatory every week')}
                disabled={busy}
                onPress={() => void run({ op: 'removeRule', id: session.mandatoryRule as string })}
              />
            ) : (
              <ActionRow
                icon={Flag}
                label={t('Elke week verplicht', 'Mandatory every week')}
                disabled={busy}
                onPress={() => void run({ op: 'addRule', uid: session.uid, action: 'mandatory' })}
              />
            )}
            {session.hidden === 'rule' && session.hiddenRule ? (
              <ActionRow
                icon={Eye}
                label={t('Niet meer elke week verbergen', 'Stop hiding every week')}
                disabled={busy}
                onPress={() => void run({ op: 'removeRule', id: session.hiddenRule as string })}
              />
            ) : (
              <ActionRow
                icon={EyeOff}
                label={t('Elke week verbergen', 'Hide every week')}
                disabled={busy}
                onPress={() => void run({ op: 'addRule', uid: session.uid, action: 'hide' })}
              />
            )}
          </View>
        ) : null}

      </View>
    </Sheet>
  );
}

/** De namen van de kleuren in `LESSON_COLORS`, voor de schermlezer, in dezelfde volgorde. */
const COLOUR_NAMES = [
  t('Framboos', 'Raspberry'),
  t('Mandarijn', 'Tangerine'),
  t('Honing', 'Honey'),
  t('Mosterd', 'Mustard'),
  t('Limoen', 'Lime'),
  t('Gras', 'Grass'),
  t('Munt', 'Mint'),
  t('Petrol', 'Teal'),
  t('Lagune', 'Lagoon'),
  t('Hemel', 'Sky'),
  t('Kobalt', 'Cobalt'),
  t('Indigo', 'Indigo'),
  t('Lavendel', 'Lavender'),
  t('Paars', 'Purple'),
  t('Orchidee', 'Orchid'),
  t('Roze', 'Pink'),
];

/**
 * De kleur van een vak in je week (intake #50, zoals in Quivr): de kleur van de soort, of
 * een van de zestien kleuren van Pastel. Geldt voor elke les van het vak, enkel op dit toestel.
 */
function CourseColour({ subject, tone }: { subject: string; tone: Tone }) {
  const colours = useCourseColours();
  const chosen = colours[subject] ?? null;
  const swatch = (index: number) => {
    const selected = chosen === index;
    return (
      <Pressable
        key={index}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={COLOUR_NAMES[index] ?? String(index + 1)}
        hitSlop={3}
        onPress={() => setCourseColour(subject, index)}
        style={({ pressed }) => [styles.swatchRing, selected && styles.swatchRingOn, pressed && styles.pressed]}
      >
        <View style={[styles.swatch, { backgroundColor: LESSON_COLORS[index].fill }]}>
          {selected ? <Check size={15} color={ON_COURSE} strokeWidth={3} /> : null}
        </View>
      </Pressable>
    );
  };
  // Twee volle rijen van acht: zo valt er nooit één rondje alleen op een rij.
  const half = Math.ceil(LESSON_COLORS.length / 2);
  const rows = [LESSON_COLORS.slice(0, half), LESSON_COLORS.slice(half)];
  const byKind = chosen === null;
  return (
    <View style={styles.colourBlock}>
      <View style={styles.colourHead}>
        <Text style={styles.kicker}>{t('Kleur van dit vak', 'Colour of this course')}</Text>
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ selected: byKind }}
          accessibilityLabel={t('Kleur van de soort les', 'Colour of the kind of class')}
          hitSlop={6}
          onPress={() => setCourseColour(subject, null)}
          style={({ pressed }) => [styles.kindPill, byKind && styles.kindPillOn, pressed && styles.pressed]}
        >
          <View style={[styles.kindDot, { backgroundColor: TONE_LOOK[tone].fill }]} />
          <Text style={[styles.kindText, byKind && styles.kindTextOn]}>{t('Volgens soort', 'By kind')}</Text>
          {byKind ? <Check size={13} color={COLORS.onSelected} strokeWidth={3} /> : null}
        </Pressable>
      </View>
      <View accessibilityRole="radiogroup" style={styles.swatchRows}>
        {rows.map((row, r) => (
          <View key={r} style={styles.swatchRow}>
            {row.map((_, i) => swatch(r * half + i))}
          </View>
        ))}
      </View>
      <Text style={styles.colourHint}>
        {byKind
          ? t('Nu in de kleur van de soort les. Kies een kleur voor elke les van dit vak, enkel op dit toestel.', 'Now in the colour of the kind of class. Pick a colour for every class of this course, on this device only.')
          : t('Elke les van dit vak heeft deze kleur, enkel op dit toestel.', 'Every class of this course has this colour, on this device only.')}
      </Text>
    </View>
  );
}

/**
 * De weg naar het lokaal van een les.
 *
 * Kijkt in wat de lokalenzoeker laatst ophaalde en haalt zelf niets op: een les
 * aantikken hoort geen 70 kB over het netwerk te sturen. Staat de plaats in die
 * lijst, dan noemt de knop het lokaal; staat ze er niet in (een les online, of op
 * een andere campus), dan is er geen knop, want de kaart toont enkel Arenberg. Is
 * er nog niets bewaard, dan staat de knop er wel en zoekt de lokalenzoeker het.
 */
function RouteRow({ location, onPress }: { location: string | null; onPress: (location: string) => void }) {
  const place = useMemo(() => {
    if (!location) return null;
    const rooms = cachedResource<AppRooms>(ROOMS_RESOURCE);
    return rooms ? placeFor(location, rooms.buildings) : undefined;
  }, [location]);

  // null: geen plaats, of een plaats die niet op de kaart staat.
  if (!location || place === null) return null;
  const target = place ? (place.room?.label ?? place.building.shortCode ?? place.building.name) : null;
  return (
    <ActionRow
      icon={Navigation}
      label={target ? t(`Toon de weg naar ${target}`, `Show the way to ${target}`) : t('Toon de weg', 'Show the way')}
      hint={
        place
          ? place.building.name
          : t('Zoekt het lokaal op de campuskaart.', 'Looks up the room on the campus map.')
      }
      onPress={() => onPress(location)}
    />
  );
}

/** Eén feit van een les op één regel, met een icoon in plaats van een label. */
export function MetaLine({ icon: Icon, text, muted }: { icon: typeof Check; text: string | null; muted?: boolean }) {
  if (!text) return null;
  return (
    <View style={styles.metaLine}>
      <Icon size={15} color={COLORS.muted} />
      <Text style={[styles.metaText, muted && styles.metaMuted]} numberOfLines={muted ? 2 : undefined}>
        {text}
      </Text>
    </View>
  );
}

/** Een knop die een stand draagt: aan is geel, zoals de ster bij een evenement. */
function Toggle({
  icon: Icon,
  label,
  note,
  active,
  disabled,
  onPress,
}: {
  icon: typeof Check;
  label: string;
  note?: string;
  active: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      accessibilityLabel={note ? `${label}, ${note}` : label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.toggle,
        active && styles.toggleActive,
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <Icon size={18} color={active ? COLORS.onYellow : COLORS.ink} />
      <Text style={[styles.toggleLabel, active && styles.toggleTextActive]} numberOfLines={1}>
        {label}
      </Text>
      {note ? <Text style={[styles.toggleNote, active && styles.toggleTextActive]}>{note}</Text> : null}
    </Pressable>
  );
}

/**
 * Je planning en je eigen agenda, in beide richtingen: de export (lessen, deadlines en
 * VTK-evenementen in één abonnement) en de agenda's van je gsm in de planning.
 */
export function ExportSheet({
  visible,
  handle,
  onPhoneCalendars,
  onClose,
}: {
  visible: boolean;
  handle: PlanningHandle;
  /** Welke agenda's van je toestel in de planning staan (`PhoneCalendarsSheet`). */
  onPhoneCalendars: () => void;
  onClose: () => void;
}) {
  const planning = handle.data;
  const feed = planning?.feedUrl ?? null;
  const webcal = planning?.webcalUrl ?? null;

  return (
    <Sheet visible={visible} title={t('Je planning en je agenda', 'Your planning and your calendar')} onClose={onClose}>
      <Text style={styles.text}>
        {t('Je lessen, deadlines en VTK-evenementen in Apple Agenda, Google Agenda of Outlook.', 'Your classes, deadlines and VTK events in Apple Calendar, Google Calendar or Outlook.')}
      </Text>
      {feed ? (
        <Text selectable style={styles.link}>
          {feed}
        </Text>
      ) : null}
      <View style={styles.buttons}>
        {webcal ? (
          <Button
            label={t('Abonneren in mijn agenda', 'Subscribe in my calendar')}
            onPress={() =>
              void Linking.openURL(webcal).catch(() =>
                Alert.alert(t('Geen agenda-app gevonden', 'No calendar app found'), t('Deel de link en voeg hem toe als agenda via URL.', 'Share the link and add it as a calendar by URL.')),
              )
            }
          />
        ) : null}
        {feed ? (
          <Button label={t('Link delen', 'Share link')} variant="ghost" onPress={() => void Share.share({ message: feed })} />
        ) : null}
      </View>
      <Text style={styles.hint}>
        {t('Heb je het rooster van KU Leuven al in je agenda? Haal het weg, anders zie je alles dubbel.', 'Already have the KU Leuven timetable in your calendar? Remove it, or you will see everything twice.')}
      </Text>
      <View style={styles.actions}>
        {/* Een browser kan de agenda's van je toestel niet lezen (app.vtk.be). */}
        {Platform.OS === 'web' ? null : (
          <ActionRow
            icon={CalendarDays}
            label={t("Agenda's van je gsm", 'Calendars on your phone')}
            hint={t('Je eigen afspraken tussen je lessen.', 'Your own events between your classes.')}
            onPress={onPhoneCalendars}
          />
        )}
        <ActionRow
          icon={Link2}
          label={t('Maak een nieuwe link', 'Create a new link')}
          hint={t('De oude link werkt dan niet meer.', 'The old link stops working.')}
          disabled={handle.busy}
          onPress={() =>
            Alert.alert(
              t('Een nieuwe link maken?', 'Create a new link?'),
              t('De oude link stopt meteen, ook in je agenda. Daar abonneer je dan opnieuw.', 'The old link stops right away, also in your calendar. Subscribe there again.'),
              [
                { text: t('Annuleren', 'Cancel'), style: 'cancel' },
                { text: t('Nieuwe link', 'New link'), style: 'destructive', onPress: () => void handle.rotateFeed() },
              ],
            )
          }
        />
      </View>
    </Sheet>
  );
}

/** Instellingen van de planning: synchroniseren, verborgen lessen, hoeveel dagen, de link, ontkoppelen. */
export function SettingsSheet({
  visible,
  handle,
  showHidden,
  visibleDays,
  onVisibleDays,
  onToggleHidden,
  onChangeLink,
  onExport,
  onClose,
}: {
  visible: boolean;
  handle: PlanningHandle;
  showHidden: boolean;
  /** Hoeveel dagen de week naast elkaar toont, van één tot zeven. */
  visibleDays: number;
  onVisibleDays: (days: number) => void;
  onToggleHidden: () => void;
  onChangeLink: () => void;
  /** Je planning in de agenda van je gsm, en omgekeerd (`ExportSheet`). */
  onExport: () => void;
  onClose: () => void;
}) {
  const planning = handle.data;
  const wide = useWide();
  return (
    <Sheet visible={visible} title="Planning" onClose={onClose}>
      <View style={styles.actions}>
        <ActionRow
          icon={CalendarSync}
          label={t('Je planning en je agenda', 'Your planning and your calendar')}
          hint={
            Platform.OS === 'web'
              ? t('Je lessen in Apple Agenda, Google Agenda of Outlook.', 'Your classes in Apple Calendar, Google Calendar or Outlook.')
              : t('Je lessen in Google Agenda of Outlook, of je eigen afspraken hier.', 'Your classes in Google Calendar or Outlook, or your own events here.')
          }
          onPress={onExport}
        />
        <ActionRow
          icon={RefreshCw}
          label={t('Nu synchroniseren', 'Sync now')}
          hint={planning?.lastSync ? t(
                  `Laatst met KU Leuven: ${new Date(planning.lastSync).toLocaleString('nl-BE')}`,
                  `Last synced with KU Leuven: ${new Date(planning.lastSync).toLocaleString('en-GB')}`,
                ) : undefined}
          disabled={handle.busy}
          onPress={() => void handle.sync()}
        />
        <ActionRow
          icon={showHidden ? EyeOff : Eye}
          label={showHidden ? t('Verborgen lessen niet tonen', 'Do not show hidden classes') : t('Verborgen lessen tonen', 'Show hidden classes')}
          onPress={() => {
            onToggleHidden();
            onClose();
          }}
        />
        <View style={styles.row}>
          <Columns3 size={18} color={COLORS.ink} />
          <View style={styles.rowText}>
            <Text style={[styles.rowLabel, { color: COLORS.ink }]}>{t('Dagen naast elkaar', 'Days side by side')}</Text>
            <View style={styles.dayCount} accessibilityRole="radiogroup">
              {Array.from({ length: 7 }, (_, i) => i + 1).map((n) => {
                const chosen = n === visibleDays;
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: chosen }}
                    accessibilityLabel={n === 1 ? t('1 dag', '1 day') : t(`${n} dagen`, `${n} days`)}
                    onPress={() => onVisibleDays(n)}
                    hitSlop={4}
                    style={({ pressed }) => [styles.dayCountOption, chosen && styles.dayCountChosen, pressed && styles.pressed]}
                  >
                    <Text style={[styles.dayCountText, chosen && styles.dayCountTextChosen]}>{n}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
        <ActionRow icon={Link2} label={t('Ander lessenrooster koppelen', 'Link another timetable')} onPress={onChangeLink} />
        {planning ? (
          <ActionRow
            icon={ExternalLink}
            label={t('Open op Burgieclan', 'Open on Burgieclan')}
            hint={wide ? t('Dezelfde planning, op de website.', 'The same planning, on the website.') : t('Dezelfde planning, op een groter scherm.', 'The same planning, on a bigger screen.')}
            onPress={() => void WebBrowser.openBrowserAsync(planning.burgieclanUrl)}
          />
        ) : null}
        <ActionRow
          icon={Unlink}
          label={t('Lessenrooster ontkoppelen', 'Unlink timetable')}
          destructive
          disabled={handle.busy}
          onPress={() =>
            Alert.alert(
              t('Je planning wissen?', 'Clear your planning?'),
              t('Je lessenrooster wordt ontkoppeld en je hele planning gaat weg, ook op Burgieclan: wat je afvinkte, je deadlines, je wekelijkse regels en de VTK-evenementen erin. De geëxporteerde agenda werkt niet meer. De evenementen zelf blijven op de VTK-kalender.', 'Your timetable is unlinked and your whole planning is removed, also on Burgieclan: what you checked off, your deadlines, your weekly rules and the VTK events in it. The exported calendar stops working. The events themselves stay on the VTK calendar.'),
              [
                { text: t('Annuleren', 'Cancel'), style: 'cancel' },
                {
                  text: t('Wissen', 'Clear'),
                  style: 'destructive',
                  onPress: () => void handle.unsubscribe().then((ok) => ok && onClose()),
                },
              ],
            )
          }
        />
      </View>
    </Sheet>
  );
}

/**
 * Een lessenrooster koppelen. Enkel de link van KU Leuven; Burgieclan kijkt na of
 * het er een is en de site vertaalt de fout.
 */
export function SetupForm({
  handle,
  initial,
  onDone,
}: {
  handle: PlanningHandle;
  initial?: string | null;
  onDone?: () => void;
}) {
  const [link, setLink] = useState(initial ?? '');
  return (
    <View style={styles.setup}>
      <View style={styles.steps}>
        <Text style={styles.step}>{t('1. Open KU Loket en ga naar Agenda › Agenda Sync.', '1. Open KU Loket and go to Agenda › Agenda Sync.')}</Text>
        <Text style={styles.step}>{t('2. Kopieer de iCal-link van je lessenrooster.', '2. Copy the iCal link of your timetable.')}</Text>
        <Text style={styles.step}>{t('3. Plak hem hieronder.', '3. Paste it below.')}</Text>
      </View>
      <TextInput
        value={link}
        onChangeText={setLink}
        placeholder="webcal://cloud.timeedit.net/be_kuleuven/..."
        placeholderTextColor={COLORS.muted}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        accessibilityLabel={t('Abonnementslink van je KU Leuven-lessenrooster', 'Subscription link of your KU Leuven timetable')}
        style={styles.input}
      />
      <Button
        label={t('Rooster koppelen', 'Link timetable')}
        busy={handle.busy}
        disabled={link.trim() === ''}
        onPress={() => void handle.subscribe(link.trim()).then((ok) => ok && onDone?.())}
      />
      <Text style={styles.hint}>
        {t('Alleen jij ziet je planning; wie je met een QR-code als vriend toevoegt, ziet enkel je lessen. Ze is dezelfde als op Burgieclan, en Burgieclan kijkt ongeveer elk uur of je rooster veranderde.', 'Only you can see your planning; friends you add with a QR code only see your classes. It is the same as on Burgieclan, and Burgieclan checks about every hour whether your timetable changed.')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    maxHeight: '85%',
    backgroundColor: COLORS.paper,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl - 4,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  title: { ...TYPE.heading, color: COLORS.ink, flex: 1 },
  body: { paddingHorizontal: SHEET_SIDE, gap: SPACING.md, paddingBottom: SPACING.md },
  kicker: { ...TYPE.kicker, color: COLORS.muted, textTransform: 'uppercase' },
  fact: { flexDirection: 'row', gap: SPACING.md },
  factLabel: {
    width: 78,
    paddingTop: 2,
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  factValue: { ...TYPE.body, color: COLORS.ink, flex: 1 },
  actions: { borderTopWidth: 1, borderTopColor: COLORS.line2, marginTop: SPACING.xs },
  meta: { gap: 6 },
  metaLine: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm },
  metaText: { ...TYPE.body, color: COLORS.ink, flex: 1, marginTop: -3 },
  metaMuted: { ...TYPE.small, color: COLORS.muted, marginTop: -1 },
  toggles: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.xs },
  colourBlock: { gap: SPACING.sm, marginTop: SPACING.xs },
  colourHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  kindPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  kindPillOn: { backgroundColor: COLORS.selected },
  kindDot: { width: 10, height: 10, borderRadius: 5 },
  kindText: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.ink },
  kindTextOn: { color: COLORS.onSelected },
  swatchRows: { gap: 6 },
  swatchRow: { flexDirection: 'row', justifyContent: 'space-between' },
  swatchRing: { padding: 2, borderRadius: RADIUS.pill, borderWidth: 2, borderColor: 'transparent' },
  swatchRingOn: { borderColor: COLORS.strong },
  swatch: { width: 30, height: 30, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  colourHint: { ...TYPE.small, color: COLORS.muted },
  toggle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minHeight: 64,
    paddingVertical: SPACING.sm,
    paddingHorizontal: 4,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  toggleActive: { backgroundColor: COLORS.yellow, borderColor: COLORS.yellow },
  toggleLabel: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.ink },
  toggleNote: { fontFamily: FONTS.medium, fontSize: 11, color: COLORS.ink, opacity: 0.7 },
  toggleTextActive: { color: COLORS.onYellow },
  disclosure: { alignItems: 'center' },
  nested: { paddingLeft: SPACING.xl, paddingTop: SPACING.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20 },
  rowHint: { ...TYPE.small, color: COLORS.muted },
  // Hoeveel dagen de week toont: zeven pillen in één balk, zoals de weergaven boven de week.
  dayCount: {
    flexDirection: 'row',
    marginTop: SPACING.sm,
    padding: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  dayCountOption: { flex: 1, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill },
  dayCountChosen: { backgroundColor: COLORS.selected },
  dayCountText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body, fontVariant: ['tabular-nums'] },
  dayCountTextChosen: { fontFamily: FONTS.bold, color: COLORS.onSelected },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.45 },
  text: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  link: {
    ...TYPE.small,
    color: COLORS.ink,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.md,
    ...CARD_SHADOW,
  },
  buttons: { gap: SPACING.sm },
  setup: { gap: SPACING.md },
  steps: { gap: SPACING.xs },
  step: { ...TYPE.body, color: COLORS.body },
  input: {
    ...TYPE.body,
    color: COLORS.ink,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
  },
});
