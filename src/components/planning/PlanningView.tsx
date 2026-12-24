import { Image } from 'expo-image';
import { useFocusEffect, useScrollToTop } from 'expo-router';
import { AlertTriangle, CalendarPlus, Check, ChevronLeft, ChevronRight, Flag, GraduationCap, Settings2 } from 'lucide-react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  type FlatList,
  PixelRatio,
  Pressable,
  RefreshControl,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import type { AppLocale, AppPlanningPersonal } from '../../api/contract';
import { messageFor } from '../../api/useResource';
import {
  addDays,
  contentByDay,
  dayNumber,
  dayRange,
  monthShort,
  shortDay,
  place,
  weekdayOf,
  weekdayShort,
  type Block,
  type Chip,
  type DayContent,
  type Ref,
} from '../../planning/grid';
import { buildBlok } from '../../planning/blok';
import { useExamParts } from '../../planning/examParts';
import { nowInLeuven } from '../../planning/now';
import { buildSemester, defaultSemester, semesterKeys, semesterName, type Totals } from '../../planning/overview';
import { firstName, type FriendLesson } from '../../planning/friends';
import { useFriends } from '../../planning/useFriends';
import { usePlanning } from '../../planning/usePlanning';
import { getPref, setPref } from '../../storage';
import { useTrackView } from '../../usage';
import { IS_DARK } from '../../theme/mode';
import { COLORS, COURSE_COLORS, FONTS, LESSON_COLORS, ON_COURSE, PLANNING, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { useWebScrollRest } from '../../webScroll';
import { useCourseColours } from '../../planning/courseColors';
import { Empty, ErrorState, Loading, StaleNotice } from '../ui';
import { DetailSheet, ExportSheet, selectionOf, SettingsSheet, SetupForm, Sheet, type Selection } from './PlanningSheets';
import { CARD_SHADOW } from '../HomeSection';
import { BlokView } from './BlokView';
import { DeadlineForm } from './DeadlineForm';
import { DeadlineList } from './DeadlineList';
import { FriendLessonSheet, FriendsCorner, FriendsSheet } from './FriendSheets';
import { PersonalSheet, type ItemDraft, type PersonalTarget } from './PersonalSheet';
import { PhoneCalendarsSheet, PhoneEventSheet } from './PhoneSheets';
import { usePhoneEvents, type PhoneEvent } from '../../phoneAgenda';
import { CourseList, SemesterGrid } from './OverviewViews';
import { ModeBar, PLANNING_MODES, ToolbarButton, type PlanningMode } from './ViewPicker';
import { YellowRoundButton } from '../YellowHead';
import { t } from '../../i18n';
import { TabBarSpacer, useTabBarSpace } from '../TabBar';
import { usePagerLock } from '../TabPager';
import { useScreenSize, useWide } from '../../layout';
import { AFTER_PUSH_MS } from '../../navigation';

const GUTTER = 44;
/** De hoogte van een uur in de week waarmee ze de eerste keer opent. Knijpen verandert ze; zie `usePinchZoom`. */
const HOUR = 52;
/** Helemaal uitgezoomd: bijna de hele dag in beeld. */
const MIN_HOUR = 24;
/** Helemaal ingezoomd: een kwartier is 40 pt hoog. */
const MAX_HOUR = 160;
/** De uurhoogte die iemand het laatst koos; de week opent weer zo. */
const HOUR_KEY = 'planning-uurhoogte';
/** Eén stap inzoomen met VoiceOver of TalkBack (veeg omhoog op de urenkolom). */
const ZOOM_STEP = 1.25;
/** Hoeveel dagen de week naast elkaar toont: standaard drie, en zelf te kiezen van één tot zeven (december 2026, op vraag van een student). */
export const DEFAULT_VISIBLE_DAYS = 3;
/** Op een tablet of laptop past er meer. */
const WIDE_VISIBLE_DAYS = 5;
export const MAX_VISIBLE_DAYS = 7;
const VISIBLE_DAYS_KEY = 'planning-dagen';
/** Smaller dan dit staan de naam en het nummer van een dag onder elkaar, en worden de blokken krapper. */
const NARROW = 64;
/** Aantal dagen voor en na het zichtbare venster waarvoor dagkoppen gemount blijven. */
const HEAD_BUFFER = 14;
const CHIP_ROW = 20;
const EMPTY_BLOCKS: Block[] = [];
const EMPTY_CHIPS: Chip[] = [];
/** De marge links en rechts van de witte kaart rond het raster. */
const GRID_MARGIN = 12;
const SHOW_HIDDEN_KEY = 'planning-verborgen';
/** Hoe lang je drukt voor er een nieuw blok verschijnt, hoe lang dat blok is, en per hoeveel minuten het verschuift. */
const LONG_PRESS_MS = 350;
const DRAFT_MINUTES = 60;
const SNAP = 15;
/** De weergave die iemand het laatst koos; in de blok wil je niet elke keer opnieuw naar Blok. */
const MODE_KEY = 'planning-weergave';

/** De laatste opdracht van Home die al toegepast is; zie `focus`. */
let appliedFocus: string | null = null;

const clampHour = (hour: number) => Math.min(MAX_HOUR, Math.max(MIN_HOUR, hour));

function storedHour(): number {
  const value = Number(getPref(HOUR_KEY));
  return Number.isFinite(value) && value > 0 ? clampHour(value) : HOUR;
}

/** `null` zolang je niets koos: dan volgt het de breedte van je scherm. */
function storedVisibleDays(): number | null {
  const value = Number(getPref(VISIBLE_DAYS_KEY));
  return Number.isInteger(value) && value >= 1 && value <= MAX_VISIBLE_DAYS ? value : null;
}

function storedMode(): PlanningMode | null {
  const value = getPref(MODE_KEY);
  return value && (PLANNING_MODES as readonly string[]).includes(value) ? (value as PlanningMode) : null;
}

/**
 * `borderColor` is de rand die je ziet, `edge` de rand van een verborgen les (een
 * stippellijn). Een les heeft sinds eind november 2026 geen zichtbare rand meer
 * ("pastel, bijgestemd"): de rand heeft de kleur van het vlak, zodat de rode rail
 * van een verplichte les en de stippels van een verborgen les nog werken.
 */
const BLOCK_STYLE = {
  lecture: { backgroundColor: PLANNING.lectureBg, borderColor: PLANNING.lectureBg, edge: PLANNING.lectureBorder, color: PLANNING.lectureText, title: PLANNING.lectureTitle },
  practice: { backgroundColor: PLANNING.practiceBg, borderColor: PLANNING.practiceBg, edge: PLANNING.practiceBorder, color: PLANNING.practiceText, title: PLANNING.practiceTitle },
  other: { backgroundColor: PLANNING.otherBg, borderColor: PLANNING.otherBg, edge: PLANNING.otherBorder, color: PLANNING.otherText, title: PLANNING.otherTitle },
  // VTK: lichtgeel met een gele rand en het logo, als een vierde soort naast de lessen
  // (voorstel B van november 2026). Geen gekleurde rail aan één kant.
  vtk: { backgroundColor: COLORS.lowBg, borderColor: COLORS.yellowDeep, edge: COLORS.yellowDeep, color: COLORS.lowInk, title: COLORS.ink },
  // Je eigen privé items: papier met een stippelrand, want geel is sinds dan van VTK.
  personal: { backgroundColor: COLORS.paper, borderColor: COLORS.controlBorder, edge: COLORS.controlBorder, color: COLORS.body, title: COLORS.ink },
  // De les van een vriend over je eigen rooster heen: wit met een volle rand en zijn
  // initialen. Geen kleur van een les, want je hebt ze zelf niet.
  friend: { backgroundColor: COLORS.surface, borderColor: COLORS.controlBorder, edge: COLORS.controlBorder, color: COLORS.body, title: COLORS.ink },
  // Een afspraak uit een agenda van je toestel: wit, met de kleur van die agenda als bolletje.
  phone: { backgroundColor: COLORS.surface, borderColor: COLORS.controlBorder, edge: COLORS.controlBorder, color: COLORS.body, title: COLORS.ink },
} as const;

/**
 * De planning van Burgieclan in de kalender: drie dagen naast elkaar, verticaal
 * door alle uren van de dag, horizontaal per dag verder. Bovenaan elke dag een
 * strook voor wat geen uur heeft (deadlines, iets dat de hele dag duurt).
 *
 * **Dit is de planning van Burgieclan, niet een kopie ervan.** Alles wat hier
 * gebeurt, gaat via de site naar Burgieclan (`usePlanning`); afvinken in de app
 * is afvinken op burgieclan.be. Een VTK-evenement zet je erin vanaf zijn eigen
 * scherm ("In mijn planning").
 *
 * Waarom standaard drie dagen en geen week: zeven kolommen op een telefoon zijn
 * elk 50 punten breed, en daarin past amper een vaknaam. Drie is wat je vandaag
 * en morgen nodig hebt, en vegen brengt je verder. Wie liever de hele week ziet,
 * kiest onder de instellingen van één tot zeven (`planning-dagen`).
 */
export const PlanningView = memo(function PlanningView({
  locale,
  renderHead,
  onOpenEvent,
  onOpenCourse,
  onOpenFriends,
  onOpenRoom,
  focus,
}: {
  locale: AppLocale;
  /**
   * Een opdracht van buitenaf, van Home: open de week, en met `session` meteen
   * het venster van die les. `nonce` maakt twee tikken op dezelfde les twee
   * opdrachten, en `item` is een deadline in plaats van een les. Met `mode: 'blok'` (de examenlijn op Home) opent Blok in de
   * plaats van de week, met `course` meteen het blad van dat vak.
   */
  focus?: { session?: string; item?: string; nonce: string; mode?: 'blok'; course?: string; friend?: string; sheet?: 'instellingen' | 'agenda' } | null;
  /**
   * De gele kop van Kalender, met wat deze weergave erin zet: de dagen die je ziet
   * in de week, de voortgang per vak. De planning tekent hem zelf, omdat de week
   * hem vast boven het raster wil en de andere weergaven hem laten meeschuiven.
   */
  renderHead: (extra: React.ReactNode) => React.ReactNode;
  onOpenEvent: (id: string) => void;
  /** Een vak uit de catalogus van Burgieclan (`/vak/<id>`). */
  onOpenCourse: (id: string) => void;
  /** Je vriendencode tonen of scannen (`/vrienden`). */
  onOpenFriends: () => void;
  /** De weg naar het lokaal van een les (`/lokalen?waar=...`). */
  onOpenRoom: (location: string) => void;
}) {
  const handle = usePlanning(locale);
  const { resource, data } = handle;
  // Een server van voor december 2026 stuurt geen `friendLessons` en kent geen vrienden.
  const hasFriends = data?.subscribed === true && data.friendLessons !== undefined;
  const friends = useFriends(hasFriends);
  const [choosingFriends, setChoosingFriends] = useState(false);
  const [friendLesson, setFriendLesson] = useState<FriendLesson | null>(null);
  const [phoneEvent, setPhoneEvent] = useState<PhoneEvent | null>(null);
  const [choosingCalendars, setChoosingCalendars] = useState(false);
  const [chosenMode, setChosenMode] = useState<PlanningMode | null>(storedMode);
  // Wat Blok opent: de dag van een examen of taak waarop je in de week tikte, of een vak (`focus`).
  const [blokDate, setBlokDate] = useState<{ date?: string; course?: string; nonce: string } | null>(null);
  // Een eigen item om in te vullen: een nieuw blok dat iemand in de week neerzette door
  // lang te drukken, of een bestaand item waarop getikt werd.
  const [personal, setPersonal] = useState<PersonalTarget | null>(null);
  const draft = personal?.kind === 'new' ? personal.draft : null;
  const [semesterChoice, setSemesterChoice] = useState<string | null>(null);
  const [openCourse, setOpenCourse] = useState<string | null>(null);
  const handleSelect = useCallback(
    (ref: Ref) => {
      if (ref.kind === 'blok') {
        // Niet bewaard als voorkeur, zoals de examenlijn op Home: de volgende keer opent de week weer.
        setBlokDate({ date: ref.date, nonce: String(Date.now()) });
        setChosenMode('blok');
      } else if (ref.kind === 'phone') setPhoneEvent(ref.event);
      else if (ref.kind === 'personal') setPersonal({ kind: 'edit', item: ref.item });
      else if (ref.kind === 'friend') setFriendLesson(ref.lesson);
      else setSelection(selectionOf(ref));
    },
    [],
  );
  // Zonder lessenrooster maar met iets in de blokkalender: dat is wat er te zien is.
  const hasBlok = data?.block ? data.block.exams.length + data.block.tasks.length > 0 : false;
  const mode: PlanningMode = chosenMode ?? (data && !data.subscribed && hasBlok ? 'blok' : 'week');
  // Een tik op "Week" terwijl de week al open staat, brengt je terug naar vandaag.
  const [toToday, setToToday] = useState(0);
  const setMode = (next: PlanningMode) => {
    if (next === 'week' && mode === 'week') setToToday((n) => n + 1);
    setResume(null);
    setBlokDate(null);
    setPref(MODE_KEY, next);
    setChosenMode(next);
  };
  useTrackView(data ? `kalender:planning${mode === 'week' ? '' : `:${mode}`}` : null);
  const [selection, setSelection] = useState<Selection>(null);
  // Elke keer openen een hoger nummer, zodat het formulier leeg begint; negatief is dicht, met
  // dezelfde inhoud terwijl het blad wegschuift.
  const [addingDeadline, setAddingDeadline] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [settings, setSettings] = useState(false);
  const [relinking, setRelinking] = useState(false);
  const [showHidden, setShowHiddenState] = useState(() => getPref(SHOW_HIDDEN_KEY) === '1');
  const wide = useWide();
  const [chosenDays, setVisibleDaysState] = useState(storedVisibleDays);
  const visibleDays = chosenDays ?? (wide ? WIDE_VISIBLE_DAYS : DEFAULT_VISIBLE_DAYS);
  // De eerste dag die je ziet: een ander aantal dagen tekent de week opnieuw, en
  // dan blijf je waar je was in plaats van terug naar vandaag te springen. Enkel
  // daarvoor; wie naar Per vak en terug gaat, opent zoals altijd op vandaag.
  const firstDay = useRef<string | null>(null);
  const [resume, setResume] = useState<{ today: string; date: string } | null>(null);
  // Dan begint de week opnieuw op vandaag, en een nieuw item hoort niet meer bij de dag van daarvoor.
  useEffect(() => {
    firstDay.current = null;
  }, [mode, data?.today]);

  // Van Home: naar de week, en de les die je aantikte meteen open (of naar Blok,
  // vanaf de examenlijn). Niet bewaard als voorkeur; wie Blok koos, krijgt Blok
  // de volgende keer weer.
  const focusNonce = focus?.nonce;
  const focusSession = focus?.session;
  const focusItem = focus?.item;
  const focusMode = focus?.mode;
  const focusCourse = focus?.course;
  const focusFriend = focus?.friend;
  const focusSheet = focus?.sheet;
  const showFriend = friends.show;
  useEffect(() => {
    // Eén keer per opdracht: het adres houdt ze vast, en wie daarna naar
    // Evenementen en terug gaat, wil die les niet opnieuw open zien springen.
    if (!focusNonce || focusNonce === appliedFocus) return;
    appliedFocus = focusNonce;
    setBlokDate(focusCourse ? { course: focusCourse, nonce: focusNonce } : null);
    setChosenMode(focusMode ?? 'week');
    setResume(null);
    setSelection(focusItem ? { kind: 'item', id: focusItem } : focusSession ? { kind: 'session', id: focusSession } : null);
    if (focusFriend) showFriend(focusFriend);
    // Van Meer › Instellingen: het blad waar je het instelt, eens de tab er staat.
    if (focusSheet) setTimeout(() => (focusSheet === 'agenda' ? setExporting(true) : setSettings(true)), AFTER_PUSH_MS);
  }, [focusNonce, focusSession, focusItem, focusMode, focusCourse, focusFriend, focusSheet, showFriend]);

  // Terug op dit scherm (na een evenement in je planning gezet te hebben): opnieuw.
  const reload = resource.reload;
  const reloadFriends = friends.reload;
  // De afspraken uit je eigen agenda's, voor dezelfde dagen als het raster. Enkel wie
  // een planning heeft: de keuze staat in haar instellingen.
  const days = useMemo(() => (data ? dayRange(data) : []), [data]);
  const phone = usePhoneEvents(data?.subscribed ? (days[0] ?? null) : null, data?.subscribed ? (days[days.length - 1] ?? null) : null);
  const reloadPhone = phone.reload;
  const focusedOnce = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) {
        void reload();
        reloadFriends();
        reloadPhone();
      }
      focusedOnce.current = true;
      // Ook als de app terug op de voorgrond komt: bleef ze de nacht open, dan is het een andere dag.
      const subscription = AppState.addEventListener('change', (next) => {
        if (next === 'active') void reload();
      });
      return () => subscription.remove();
    }, [reload, reloadFriends, reloadPhone]),
  );

  const friendView = friends.view;
  // Vandaag van de klok, zoals in Blok: anders kon een vak na middernacht in de twee een andere kleur hebben.
  const { date: clockToday } = nowInLeuven();
  const examParts = useExamParts();
  const blok = useMemo(() => (data ? buildBlok({ ...data, today: clockToday }, examParts) : null), [data, clockToday, examParts]);
  const phoneEvents = phone.events;
  const content = useMemo(
    () => (data ? contentByDay(data, showHidden, friendView, blok, phoneEvents) : new Map<string, DayContent>()),
    [data, showHidden, friendView, blok, phoneEvents],
  );
  const keys = useMemo(() => (data ? semesterKeys(data) : []), [data]);
  const fallbackSemester = data ? defaultSemester(data, keys) : null;
  const semester = semesterChoice && keys.includes(semesterChoice) ? semesterChoice : fallbackSemester;
  const overview = useMemo(() => {
    if (!data || !semester) return null;
    const now = nowInLeuven();
    return buildSemester(data, semester, data.today === now.date ? now.minutes : data.now);
  }, [data, semester]);

  const onDraft = (next: ItemDraft) => {
    // Een nieuw item is van jou; met enkel vrienden in beeld zag je het niet verschijnen.
    friends.setMode('overlay');
    setPersonal({ kind: 'new', draft: next });
  };
  /** Met de knop: vandaag het volgende hele uur, of de eerste dag die je ziet als vandaag niet in beeld staat. */
  const addItem = () => {
    const now = nowInLeuven();
    const first = firstDay.current ?? now.date;
    const here = first <= now.date && now.date < addDays(first, visibleDays);
    const hour = Math.min(here ? Math.floor(now.minutes / 60) + 1 : 10, 22);
    onDraft({ date: here ? now.date : first, startMin: hour * 60, endMin: hour * 60 + DRAFT_MINUTES });
  };

  const modeBar = (right?: React.ReactNode) => (
    <ModeBar mode={mode} onChange={setMode}>
      {right}
    </ModeBar>
  );
  const settingsButton = data?.subscribed ? (
    <ToolbarButton label={t('Instellingen van de planning', 'Planning settings')} onPress={() => setSettings(true)}>
      <Settings2 size={17} color={COLORS.ink} />
    </ToolbarButton>
  ) : null;
  const sheets = data ? (
    <>
      {data.subscribed && personal ? (
        <PersonalSheet
          key={personal.kind === 'new' ? `${personal.draft.date}-${personal.draft.startMin}` : personal.item.id}
          view={blok}
          target={personal}
          handle={handle}
          onClose={() => setPersonal(null)}
        />
      ) : null}
      <DetailSheet handle={handle} view={blok} selection={selection} onClose={() => setSelection(null)} onOpenEvent={onOpenEvent} onOpenCourse={onOpenCourse} onOpenRoom={onOpenRoom} />
      <Sheet visible={addingDeadline > 0} title={t('Toevoegen bij een vak', 'Add to a course')} onClose={() => setAddingDeadline((n) => -Math.abs(n))}>
        {blok ? (
          <DeadlineForm key={Math.abs(addingDeadline)} view={blok} handle={handle} onDone={() => setAddingDeadline((n) => -Math.abs(n))} />
        ) : null}
      </Sheet>
      <FriendLessonSheet lesson={friendLesson} planning={data} handle={handle} onClose={() => setFriendLesson(null)} />
      <FriendsSheet
        visible={choosingFriends}
        handle={friends}
        onClose={() => setChoosingFriends(false)}
        onManage={onOpenFriends}
      />
      <ExportSheet
        visible={exporting && data.subscribed}
        handle={handle}
        onPhoneCalendars={() => {
          setExporting(false);
          setChoosingCalendars(true);
        }}
        onClose={() => setExporting(false)}
      />
      <PhoneEventSheet event={phoneEvent} onClose={() => setPhoneEvent(null)} />
      <PhoneCalendarsSheet visible={choosingCalendars} onClose={() => setChoosingCalendars(false)} />
      <SettingsSheet
        visible={settings && data.subscribed}
        handle={handle}
        showHidden={showHidden}
        visibleDays={visibleDays}
        onVisibleDays={(next) => {
          setPref(VISIBLE_DAYS_KEY, String(next));
          setVisibleDaysState(next);
          const date = firstDay.current;
          setResume(date ? { today: data.today, date } : null);
        }}
        onToggleHidden={() => {
          setPref(SHOW_HIDDEN_KEY, showHidden ? '0' : '1');
          setShowHiddenState(!showHidden);
        }}
        onExport={() => {
          setSettings(false);
          setExporting(true);
        }}
        onChangeLink={() => {
          setSettings(false);
          setRelinking(true);
        }}
        onClose={() => setSettings(false)}
      />
      <Sheet visible={relinking} title={t('Ander lessenrooster koppelen', 'Link another timetable')} onClose={() => setRelinking(false)}>
        <Text style={styles.setupText}>
          {t('Met een andere link begint een nieuw rooster: wat je bij lessen aanduidde, gaat weg. Je wekelijkse regels, je deadlines en je VTK-evenementen blijven.', 'A different link starts a new timetable: what you marked on classes is removed. Your weekly rules, deadlines and VTK events stay.')}
        </Text>
        <SetupForm handle={handle} initial={data.icsUrl} onDone={() => setRelinking(false)} />
      </Sheet>
    </>
  ) : null;

  if (resource.loading && !data) {
    return (
      <View style={styles.root}>
        {renderHead(null)}
        <Loading label={t('Planning ophalen', 'Loading planning')} />
      </View>
    );
  }
  if (!data) {
    return (
      <View style={styles.root}>
        {renderHead(null)}
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      </View>
    );
  }

  if (!data.available) {
    return (
      <View style={styles.root}>
        {renderHead(null)}
        <View style={styles.padded}>
          <Empty
            title={t('Planning nog niet beschikbaar', 'Planning not available yet')}
            hint={t('De koppeling met Burgieclan staat op deze server nog niet aan.', 'The Burgieclan link is not enabled on this server yet.')}
          />
        </View>
      </View>
    );
  }

  const refresh = <RefreshControl refreshing={resource.refreshing} onRefresh={() => void resource.refresh()} />;

  if (mode === 'blok') {
    return (
      <View style={styles.root}>
        <ScrollView
          style={styles.root}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          refreshControl={refresh}
        >
          <View style={styles.overscroll} />
          <BlokView
            key={blokDate?.nonce ?? 'blok'}
            initialDate={blokDate?.date}
            initialCourse={blokDate?.course}
            handle={handle}
            header={
              <>
                {renderHead(null)}
                {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
                {modeBar(settingsButton)}
              </>
            }
          />
          <TabBarSpacer />
        </ScrollView>
        {sheets}
      </View>
    );
  }

  if (!data.subscribed) {
    return (
      <View style={styles.root}>
      {/* Het formulier staat onderaan: zonder de klavierinset bleef het
          tekstveld achter het klavier en zag je niet wat je plakte. */}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        refreshControl={refresh}
      >
        <View style={styles.overscroll} />
        {renderHead(null)}
        {modeBar()}
        <View style={styles.padded}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMode('blok')}
          style={({ pressed }) => [styles.blokHint, pressed && styles.pressed]}
        >
          <GraduationCap size={18} color={COLORS.ink} />
          <Text style={styles.blokHintText}>
            {t('Enkel je examens plannen? De blokkalender werkt ook zonder lessenrooster.', 'Only planning your exams? The exam calendar also works without a timetable.')}
          </Text>
          <ChevronRight size={18} color={COLORS.muted} />
        </Pressable>
        <Text style={styles.setupTitle}>{t('Je lessenrooster en VTK in één agenda', 'Your timetable and VTK in one calendar')}</Text>
        <Text style={styles.setupText}>
          {t('Koppel je KU Leuven-lessenrooster één keer. Je planning is dezelfde als die op Burgieclan: vink lessen af, verberg de groepen waar je niet naartoe gaat, zet VTK-evenementen erbij, en abonneer je agenda-app op het geheel.', 'Link your KU Leuven timetable once. Your planning is the same as on Burgieclan: check off classes, hide the groups you do not attend, add VTK events, and subscribe your calendar app to all of it.')}
        </Text>
        <SetupForm handle={handle} />
        </View>
        <TabBarSpacer />
      </ScrollView>
      {sheets}
      </View>
    );
  }

  if (mode === 'vak' || mode === 'semester') {
    const index = semester ? keys.indexOf(semester) : -1;
    const eyebrow = overview
      ? overview.current
        ? t(
            `${semesterName(overview.key)} · week ${overview.current} van ${overview.totalWeeks}`,
            `${semesterName(overview.key)} · week ${overview.current} of ${overview.totalWeeks}`,
          )
        : `${semesterName(overview.key)} · ${shortDay(overview.firstDate)} - ${shortDay(overview.lastDate)}`
      : null;
    return (
      <View style={styles.root}>
        <ScrollView style={styles.root} refreshControl={refresh}>
          <View style={styles.overscroll} />
          {renderHead(null)}
          {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
          {modeBar(settingsButton)}
          <View style={styles.overview}>
            {overview ? (
              <Progress
                eyebrow={eyebrow}
                totals={overview.totals}
                previous={keys.length > 1 ? { disabled: index <= 0, onPress: () => setSemesterChoice(keys[index - 1]) } : null}
                next={
                  keys.length > 1
                    ? { disabled: index < 0 || index >= keys.length - 1, onPress: () => setSemesterChoice(keys[index + 1]) }
                    : null
                }
              />
            ) : null}
            {mode === 'vak' && data.subjects.length > 0 ? (
              <DeadlineList
                planning={data}
                today={clockToday}
                busy={handle.busy}
                onAdd={() => setAddingDeadline((n) => Math.abs(n) + 1)}
                onOpen={(id) => setSelection({ kind: 'item', id })}
                onDone={(id) => void handle.run({ op: 'itemDone', id, value: true })}
              />
            ) : null}
            {!overview ? (
              <Empty
                title={t('Nog geen lessen', 'No classes yet')}
                hint={t('Zodra je lessenrooster lessen bevat, zie je hier per vak wat je afvinkte en wat je nog moet inhalen.', 'As soon as your timetable has classes, you see here per course what you checked off and what you still need to catch up on.')}
              />
            ) : mode === 'vak' ? (
              <CourseList
                data={overview}
                open={openCourse}
                onToggle={(key) => setOpenCourse(openCourse === key ? null : key)}
                handle={handle}
                onSelect={(uid) => setSelection({ kind: 'session', id: uid })}
                onOpenCourse={onOpenCourse}
              />
            ) : (
              <SemesterGrid
                data={overview}
                onCourse={(key) => {
                  setOpenCourse(key);
                  setMode('vak');
                }}
              />
            )}
          </View>
          <TabBarSpacer />
        </ScrollView>
        {sheets}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Grid
        notice={
          data.syncError ? (
            <Pressable style={styles.warning} onPress={() => setSettings(true)} accessibilityRole="button">
              <AlertTriangle size={16} color={COLORS.ink} />
              <Text style={styles.warningText}>
                {t('Je lessenrooster kon niet bijgewerkt worden:', 'Your timetable could not be updated:')} {data.syncError}{' '}
                {t('Tik om opnieuw te proberen of een andere link te koppelen.', 'Tap to try again or link another link.')}
              </Text>
            </Pressable>
          ) : null
        }
        key={`${data.today}:${visibleDays}`}
        planningToday={data.today}
        visibleDays={visibleDays}
        startDate={resume && resume.today === data.today ? resume.date : null}
        onFirstDay={(date) => {
          firstDay.current = date;
        }}
        content={content}
        days={days}
        refreshing={resource.refreshing}
        onRefresh={() => {
          void resource.refresh();
          reloadFriends();
        }}
        onSelect={handleSelect}
        corner={
          hasFriends ? (
            <FriendsCorner width={GUTTER} count={friends.selected.length} onPress={() => setChoosingFriends(true)} />
          ) : null
        }
        legend={
          friends.view ? (
            <View style={styles.friendLegend}>
              <Text style={styles.friendLegendText} numberOfLines={1}>
                {friends.mode === 'only' ? t('Enkel', 'Only') : t('Jij en', 'You and')}{' '}
                {friends.selected.map((friend) => firstName(friend.name)).join(', ')}
                {friends.loading
                  ? t(', bezig met laden', ', loading')
                  : friends.failed.length > 0
                    ? t(', niet bijgewerkt', ', not up to date')
                    : friends.empty.length > 0
                      ? t(', niet iedereen heeft een rooster', ', not everyone has a timetable')
                      : ''}
              </Text>
              <Pressable accessibilityRole="button" onPress={friends.clear} hitSlop={12}>
                <Text style={styles.friendLegendAction}>{t('Mijn rooster', 'My timetable')}</Text>
              </Pressable>
            </View>
          ) : null
        }
        renderHead={(extra) => (
          <>
            {renderHead(extra)}
            {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
          </>
        )}
        modeBar={modeBar}
        draft={draft}
        onDraft={onDraft}
        toToday={toToday}
        onMovePersonal={(item, date, startMin, endMin) =>
          void handle.run({
            op: 'updatePersonal',
            id: item.id,
            item: {
              title: item.title,
              location: item.location,
              note: item.note,
              date,
              allDay: false,
              start: clock(startMin),
              end: endMin >= 24 * 60 ? '24:00' : clock(endMin),
            },
          })
        }
        toolbarRight={
          <>
            <ToolbarButton label={t('Nieuw item', 'New item')} onPress={addItem}>
              <CalendarPlus size={17} color={COLORS.ink} />
            </ToolbarButton>
            <ToolbarButton label={t('Instellingen van de planning', 'Planning settings')} onPress={() => setSettings(true)}>
              <Settings2 size={17} color={COLORS.ink} />
            </ToolbarButton>
          </>
        }
      />

      {sheets}
    </View>
  );
});

function Grid({
  planningToday,
  visibleDays,
  startDate,
  onFirstDay,
  days,
  content,
  refreshing,
  onRefresh,
  onSelect,
  renderHead,
  modeBar,
  notice,
  draft,
  onDraft,
  onMovePersonal,
  toolbarRight,
  corner,
  legend,
  toToday,
}: {
  /** De gele kop, met de dagen die je ziet en de knoppen om te bladeren erin. */
  renderHead: (extra: React.ReactNode) => React.ReactNode;
  modeBar: (right?: React.ReactNode) => React.ReactNode;
  notice: React.ReactNode;
  draft: ItemDraft | null;
  onDraft: (draft: ItemDraft) => void;
  onMovePersonal: (item: AppPlanningPersonal, date: string, startMin: number, endMin: number) => void;
  planningToday: string;
  /** Hoeveel dagen er naast elkaar staan, van één tot zeven. */
  visibleDays: number;
  /** De eerste dag die in beeld komt; zonder is dat vandaag. */
  startDate: string | null;
  /** Bij elke dag die vooraan komt te staan, zodat een nieuw aantal dagen daar opent. */
  onFirstDay: (date: string) => void;
  days: string[];
  content: Map<string, DayContent>;
  refreshing: boolean;
  onRefresh: () => void;
  onSelect: (ref: Ref) => void;
  toolbarRight: React.ReactNode;
  /** Linksboven, boven de uren: de knop naar de roosters van vrienden. */
  corner: React.ReactNode;
  /** Wiens rooster je ziet, zolang er een vriend gekozen is. */
  legend: React.ReactNode;
  /** Telt op bij elke vraag om terug naar vandaag te gaan. */
  toToday: number;
}) {
  const { width } = useScreenSize();
  // Het raster staat in een witte kaart met een marge links en rechts.
  const column = (width - GRID_MARGIN * 2 - GUTTER) / visibleDays;
  const startIndex = startDate ? days.indexOf(startDate) : -1;
  const todayIndex = Math.max(0, startIndex >= 0 ? startIndex : days.indexOf(planningToday));
  const [first, setFirstState] = useState(todayIndex);
  const setFirst = useCallback(
    (index: number) => {
      setFirstState(index);
      if (days[index]) onFirstDay(days[index]);
    },
    [days, onFirstDay],
  );
  const [now, setNow] = useState(nowInLeuven);
  const [scrollX] = useState(() => new Animated.Value(todayIndex * column));
  const list = useRef<FlatList<string>>(null);
  const vertical = useRef<ScrollViewInstance>(null);
  const zoom = usePinchZoom(vertical);
  const hour = zoom.hour;

  useEffect(() => {
    const id = setInterval(() => setNow(nowInLeuven()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Open op het uur dat ertoe doet: een uur voor nu, of 's ochtends om half acht.
  const [initialY] = useState(() => {
    const start = Math.min(Math.max(nowInLeuven().minutes - 60, 7.5 * 60), 17 * 60);
    return (start / 60) * hour;
  });
  useEffect(() => {
    const id = requestAnimationFrame(() => vertical.current?.scrollTo({ y: initialY, animated: false }));
    return () => cancelAnimationFrame(id);
  }, [initialY]);

  // Terug naar vandaag en dit uur: met de pil "Week", of met een tik op de tab Kalender als je er al bent.
  const goToday = useCallback(() => {
    const index = days.indexOf(planningToday);
    if (index < 0) return;
    list.current?.scrollToOffset({ offset: index * column, animated: true });
    setFirst(index);
    vertical.current?.scrollTo({ y: (Math.min(Math.max(nowInLeuven().minutes - 60, 7.5 * 60), 17 * 60) / 60) * hour, animated: true });
  }, [column, days, hour, planningToday, setFirst]);
  const top = useRef({ scrollToTop: () => {} });
  useEffect(() => {
    top.current.scrollToTop = goToday;
  }, [goToday]);
  useScrollToTop(top);
  const asked = useRef(toToday);
  useEffect(() => {
    if (asked.current === toToday) return;
    asked.current = toToday;
    goToday();
  }, [toToday, goToday]);

  const drag = useDragToPlace({
    days,
    content,
    column,
    visibleDays,
    hour,
    initialX: todayIndex * column,
    initialY,
    list,
    vertical,
    disabled: zoom.pinching,
    onDraft,
    onMovePersonal,
    onFirst: setFirst,
  });
  // Twee vingers terwijl je een blok versleept, zoomen niet.
  const pinch = zoom.gesture.enabled(!drag.active);
  const scrolling = !drag.active && !zoom.pinching;
  const hoursInView = zoom.viewport > 0 ? Math.round(zoom.viewport / hour) : null;

  // Zoveel regels als de dagen die je nu ziet nodig hebben, niet de drukste dag van het hele
  // rooster: sinds je blok in de week staat (december 2026), had bijna elke week anders twee lege
  // regels boven de uren.
  const chipRows = useMemo(() => {
    let most = 0;
    for (const date of days.slice(first, first + visibleDays)) most = Math.max(most, content.get(date)?.chips.length ?? 0);
    return Math.min(most, 2);
  }, [content, days, first, visibleDays]);

  const headStart = Math.max(0, first - HEAD_BUFFER);
  const headEnd = Math.min(days.length, first + visibleDays + HEAD_BUFFER);
  const headDays = days.slice(headStart, headEnd);


  const onSettle = (x: number) => setFirst(Math.max(0, Math.min(days.length - 1, Math.round(x / column))));
  // Een veeg of een pijltje laat de week in de browser tussen twee dagen hangen: dan zetten we ze recht.
  const onRest = useWebScrollRest(({ x }) => {
    if (drag.active) return;
    const at = Math.max(0, Math.min(days.length - visibleDays, Math.round(x / column))) * column;
    if (Math.abs(x - at) > 1) list.current?.scrollToOffset({ offset: at, animated: true });
  });
  // Een muiswiel of trackpad geeft in de browser geen einde van een veeg, en dan bleven de dagkoppen achter.
  const onHorizontal = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    drag.onHorizontalScroll(event);
    if (!onRest) return;
    onRest(event);
    const index = Math.max(0, Math.min(days.length - 1, Math.round(event.nativeEvent.contentOffset.x / column)));
    if (index !== first) setFirst(index);
  };
  // In welke maand je zit: bij de eerste van een maand, en bij de eerste dag die je ziet als dat een andere maand is dan nu.
  const monthOf = (date: string) =>
    date.endsWith('-01') || (date === days[first] && date.slice(0, 7) !== now.date.slice(0, 7)) ? monthShort(date) : null;
  // De pager van Kalender (Planning, Evenementen, Mijn lijst) houdt stil zolang je vinger op de
  // week ligt (15 december 2026). Op Android ziet een ouder een horizontale veeg voor het kind,
  // dus nam de pager ze soms over en kwam je niet verder in de week (gemeld op een S24 Ultra).
  const pagerLock = usePagerLock();

  return (
    <View style={styles.root}>
      {/* Geen rij met "Week 48 · nov 2026" en pijlen meer (november 2026): je veegt
          zelf door de dagen, en die hoogte gaat nu naar de agenda. */}
      {renderHead(null)}
      {notice}
      {modeBar(toolbarRight)}
      {legend}

      <View style={styles.grid}>
      {/* De dagkoppen schuiven mee met het raster eronder, op de native thread. */}
      <View style={styles.headRow}>
        {corner ?? <View style={{ width: GUTTER }} />}
        <View style={styles.headClip}>
          <Animated.View
            style={{
              flexDirection: 'row',
              width: column * days.length,
              paddingLeft: headStart * column,
              transform: [{ translateX: Animated.multiply(scrollX, -1) }],
            }}
          >
            {headDays.map((date) => (
              <DayHead
                key={date}
                date={date}
                month={monthOf(date)}
                width={column}
                today={date === now.date}
                chips={content.get(date)?.chips ?? EMPTY_CHIPS}
                chipRows={chipRows}
                onSelect={onSelect}
              />
            ))}
          </Animated.View>
        </View>
      </View>

      {/* Knijpen zoomt de uren; de vingers liggen in deze view, dus `focalY` telt
          vanaf de bovenkant van wat je ziet en niet van de hele dag. */}
      <GestureDetector gesture={pinch}>
      <View style={styles.pane}>
      <ScrollView
        ref={vertical}
        scrollEnabled={scrolling}
        style={styles.root}
        contentOffset={{ x: 0, y: initialY }}
        scrollEventThrottle={16}
        onScroll={(event) => {
          zoom.onScroll(event);
          drag.onVerticalScroll(event);
        }}
        onLayout={(event) => {
          zoom.onLayout(event);
          drag.onVerticalLayout(event);
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={[styles.body, { height: 24 * hour }]}>
          {/* Zonder twee vingers: met VoiceOver of TalkBack is de urenkolom een
              regelaar, omhoog vegen zoomt in. */}
          <View
            style={styles.gutter}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={t('Zoom van de week', 'Week zoom')}
            accessibilityHint={t(
              'Veeg omhoog om in te zoomen en omlaag om uit te zoomen. Met twee vingers knijpen kan ook.',
              'Swipe up to zoom in and down to zoom out. You can also pinch with two fingers.',
            )}
            accessibilityValue={hoursInView ? { text: t(`${hoursInView} uur in beeld`, `${hoursInView} hours in view`) } : undefined}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(event) =>
              zoom.step(event.nativeEvent.actionName === 'increment' ? ZOOM_STEP : 1 / ZOOM_STEP)
            }
          >
            {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
              <Text key={h} style={[styles.hour, { top: h * hour - 7 }]}>
                {String(h).padStart(2, '0')}:00
              </Text>
            ))}
          </View>
          <GestureDetector gesture={drag.gesture}>
          <View style={styles.columns}>
            {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
              <View key={h} pointerEvents="none" style={[styles.hourLine, { top: h * hour }]} />
            ))}
            <Animated.FlatList
              ref={list}
              horizontal
              data={days}
              keyExtractor={(date) => date}
              getItemLayout={(_, index) => ({ length: column, offset: column * index, index })}
              initialScrollIndex={todayIndex}
              scrollEnabled={scrolling}
              snapToInterval={column}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              initialNumToRender={visibleDays + 4}
              maxToRenderPerBatch={6}
              windowSize={7}
              scrollEventThrottle={16}
              onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
                useNativeDriver: true,
                listener: onHorizontal,
              })}
              onTouchStart={pagerLock.onTouchStart}
              onTouchEnd={pagerLock.onTouchEnd}
              onTouchCancel={pagerLock.onTouchCancel}
              onScrollBeginDrag={pagerLock.onScrollBeginDrag}
              onMomentumScrollEnd={(e) => onSettle(e.nativeEvent.contentOffset.x)}
              onScrollEndDrag={(e) => {
                pagerLock.onScrollEndDrag();
                onSettle(e.nativeEvent.contentOffset.x);
              }}
              extraData={`${now.date}:${now.minutes}:${content.size}:${drag.movingKey ?? ''}:${draft?.date ?? ''}:${draft?.startMin ?? ''}:${hour}`}
              renderItem={({ item }) => (
                <DayColumn
                  date={item}
                  width={column}
                  hour={hour}
                  blocks={content.get(item)?.blocks ?? EMPTY_BLOCKS}
                  nowMinutes={item === now.date ? now.minutes : null}
                  onSelect={onSelect}
                  movingKey={drag.movingKey}
                  draft={draft?.date === item ? draft : null}
                />
              )}
            />
            <DragBlock state={drag.overlay} width={column} hour={hour} />
          </View>
          </GestureDetector>
        </View>
        <TabBarSpacer />
      </ScrollView>
      </View>
      </GestureDetector>
      </View>
    </View>
  );
}

/**
 * Knijpen in de week, zoals in Agenda op iOS: twee vingers uit elkaar maakt een
 * uur hoger, naar elkaar toe zet meer van de dag in beeld. Het uur tussen je
 * vingers blijft onder je vingers, ook wanneer je ze tegelijk verschuift.
 *
 * Het raster wordt bij elke stap echt opnieuw getekend en niet uitgerekt (dan
 * zou de tekst mee uitrekken), maar hoogstens één keer per frame. De nieuwe
 * scrollpositie gaat in `useLayoutEffect` mee met de commit van de nieuwe
 * hoogte; met een frame ertussen sprong de dag even weg. Wat je kiest, bewaart
 * het toestel, en de week opent de volgende keer weer zo.
 */
function usePinchZoom(vertical: React.RefObject<ScrollViewInstance | null>) {
  const tabSpace = useTabBarSpace();
  const [hour, setHour] = useState(storedHour);
  const [pinching, setPinching] = useState(false);
  const [viewport, setViewport] = useState(0);
  // Wat de callbacks van het gebaar lezen en schrijven, buiten de render om.
  const live = useRef({ hour, scrollY: 0, viewport: 0, started: false, startHour: hour, startScale: 1, minute: 0 });
  const pending = useRef<{ hour: number; y: number } | null>(null);
  const frame = useRef(0);
  const scrollTarget = useRef<number | null>(null);

  useLayoutEffect(() => {
    const target = scrollTarget.current;
    if (target === null) return;
    scrollTarget.current = null;
    vertical.current?.scrollTo({ y: target, animated: false });
  }, [hour, vertical]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  /** Naar deze uurhoogte, met `y` bovenaan wat je ziet. Hoogstens één keer per frame. */
  const zoomTo = useCallback(
    (next: number, y: number) => {
      pending.current = { hour: clampHour(next), y };
      if (frame.current) return;
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        const step = pending.current;
        pending.current = null;
        if (!step) return;
        const l = live.current;
        const max = Math.max(0, 24 * step.hour + tabSpace - l.viewport);
        const target = Math.min(Math.max(0, step.y), max);
        if (step.hour === l.hour) {
          // Tegen de grens van de zoom: enkel nog meeschuiven met je vingers.
          vertical.current?.scrollTo({ y: target, animated: false });
          return;
        }
        l.hour = step.hour;
        scrollTarget.current = target;
        setHour(step.hour);
      });
    },
    [tabSpace, vertical],
  );

  const save = (value: number) => setPref(HOUR_KEY, String(Math.round(value)));

  // Zoals bij het slepen: de refs worden pas gelezen wanneer het gebaar loopt.
  /* eslint-disable react-hooks/refs */
  const gesture = Gesture.Pinch()
    .runOnJS(true)
    .onStart((event) => {
      const l = live.current;
      l.started = true;
      l.startHour = l.hour;
      // De schaal telt vanaf het neerzetten van de vingers, niet vanaf het begin
      // van het gebaar; zonder dit sprong de eerste stap.
      l.startScale = event.scale || 1;
      l.minute = ((l.scrollY + event.focalY) / l.hour) * 60;
      setPinching(true);
    })
    .onUpdate((event) => {
      const l = live.current;
      if (!l.started) return;
      const next = clampHour((l.startHour * event.scale) / l.startScale);
      zoomTo(next, (l.minute / 60) * next - event.focalY);
    })
    .onFinalize(() => {
      const l = live.current;
      if (!l.started) return;
      l.started = false;
      setPinching(false);
      save(pending.current?.hour ?? l.hour);
    });
  /* eslint-enable react-hooks/refs */

  return {
    hour,
    pinching,
    viewport,
    gesture,
    /** Eén stap in of uit, rond het midden van wat je ziet. */
    step: (factor: number) => {
      const l = live.current;
      const middle = l.viewport / 2;
      const minute = ((l.scrollY + middle) / l.hour) * 60;
      const next = clampHour(l.hour * factor);
      zoomTo(next, (minute / 60) * next - middle);
      save(next);
    },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      live.current.scrollY = event.nativeEvent.contentOffset.y;
    },
    onLayout: (event: LayoutChangeEvent) => {
      live.current.viewport = event.nativeEvent.layout.height;
      setViewport(event.nativeEvent.layout.height);
    },
  };
}

/**
 * Lang drukken in de week en slepen, zoals in Agenda op iOS.
 *
 * - Op een lege plek zet lang drukken een blok van een uur neer, met je vinger in
 *   het midden; op een eigen item neem je dat item op.
 * - Zonder los te laten sleep je het naar elk uur (per kwartier) en **elke dag**.
 *   Tegen de linker- of rechterrand schuift de week een dag mee, tegen de boven-
 *   of onderrand de dag, zodat je ook bij dagen en uren buiten beeld komt.
 * - Loslaten opent bij een nieuw blok het blad om het in te vullen; een bestaand
 *   item staat meteen op zijn nieuwe plek.
 *
 * Eén gebaar over alle dagen samen en niet één per dag: enkel zo kan een blok
 * van de ene dag naar de andere. Het gebaar begint pas na het lang drukken, dus
 * een gewone veeg blijft scrollen en een tik op een les blijft een tik. Terwijl
 * je sleept, staat scrollen met de hand stil en schuift de app zelf.
 */
function useDragToPlace({
  days,
  content,
  column,
  visibleDays,
  hour,
  initialX,
  initialY,
  list,
  vertical,
  disabled,
  onDraft,
  onMovePersonal,
  onFirst,
}: {
  days: string[];
  content: Map<string, DayContent>;
  column: number;
  visibleDays: number;
  /** De hoogte van een uur, zoals je ingezoomd staat. */
  hour: number;
  initialX: number;
  initialY: number;
  list: React.RefObject<FlatList<string> | null>;
  vertical: React.RefObject<ScrollViewInstance | null>;
  /** Terwijl je knijpt om te zoomen. */
  disabled: boolean;
  onDraft: (draft: ItemDraft) => void;
  onMovePersonal: (item: AppPlanningPersonal, date: string, startMin: number, endMin: number) => void;
  onFirst: (index: number) => void;
}) {
  const [active, setActive] = useState(false);
  const [movingKey, setMovingKey] = useState<string | null>(null);
  const hOffset = useRef(initialX);
  const vOffset = useRef(initialY);
  const viewportHeight = useRef(400);
  const scrollShared = useSharedValue(initialX);
  const overlay = {
    day: useSharedValue(0),
    start: useSharedValue(0),
    duration: useSharedValue(DRAFT_MINUTES),
    visible: useSharedValue(0),
    scroll: scrollShared,
    title: useRef(t('Nieuw', 'New')),
    setLabel: useRef<((label: string) => void) | null>(null),
  };
  const state = useRef({
    active: false,
    item: null as AppPlanningPersonal | null,
    duration: DRAFT_MINUTES,
    grab: DRAFT_MINUTES / 2,
    x: 0,
    vy: 0,
    day: 0,
    start: 0,
    lastHorizontal: 0,
    timer: null as ReturnType<typeof setInterval> | null,
  });

  // Alles wat de callbacks lezen, via een ref: het gebaar wordt niet opnieuw opgebouwd bij elke render.
  const latest = useRef({ days, content, column, visibleDays, hour, onDraft, onMovePersonal, onFirst });
  useEffect(() => {
    latest.current = { days, content, column, visibleDays, hour, onDraft, onMovePersonal, onFirst };
  });

  const place = useCallback(() => {
    const d = state.current;
    const { days: list_, column: col, hour: hr } = latest.current;
    const contentY = d.vy + vOffset.current;
    const minute = (contentY / hr) * 60 - d.grab;
    d.start = Math.min(Math.max(Math.round(minute / SNAP) * SNAP, 0), 24 * 60 - d.duration);
    d.day = Math.min(Math.max(Math.floor((d.x + hOffset.current) / col), 0), list_.length - 1);
    overlay.day.value = d.day;
    overlay.start.value = d.start;
    overlay.setLabel.current?.(`${clock(d.start)} - ${clock(d.start + d.duration)}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tick = useCallback(() => {
    const d = state.current;
    if (!d.active) return;
    const { days: list_, column: col, visibleDays: shown, onFirst: first } = latest.current;
    const edgeX = 28;
    const width = col * shown;
    const nowMs = Date.now();
    if ((d.x < edgeX || d.x > width - edgeX) && nowMs - d.lastHorizontal > 550) {
      const index = Math.round(hOffset.current / col) + (d.x < edgeX ? -1 : 1);
      const target = Math.min(Math.max(index, 0), Math.max(0, list_.length - shown));
      if (target * col !== hOffset.current) {
        list.current?.scrollToOffset({ offset: target * col, animated: true });
        hOffset.current = target * col;
        scrollShared.value = target * col;
        first(target);
        d.lastHorizontal = nowMs;
      }
    }
    const edgeY = 40;
    const max = Math.max(0, 24 * latest.current.hour - viewportHeight.current);
    let next = vOffset.current;
    if (d.vy < edgeY) next = Math.max(0, next - 12);
    else if (d.vy > viewportHeight.current - edgeY) next = Math.min(max, next + 12);
    if (next !== vOffset.current) {
      vertical.current?.scrollTo({ y: next, animated: false });
      vOffset.current = next;
    }
    place();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place]);

  const begin = useCallback(
    (x: number, y: number) => {
      const d = state.current;
      const { days: list_, content: map, column: col, hour: hr } = latest.current;
      const dayIndex = Math.min(Math.max(Math.floor((x + hOffset.current) / col), 0), list_.length - 1);
      const minute = (y / hr) * 60;
      const hit = (map.get(list_[dayIndex])?.blocks ?? []).find(
        (block) => block.ref.kind === 'personal' && minute >= block.startMin && minute <= block.endMin,
      );
      if (hit && hit.ref.kind === 'personal') {
        d.item = hit.ref.item;
        d.duration = hit.endMin - hit.startMin;
        d.grab = minute - hit.startMin;
        overlay.title.current = hit.title;
        setMovingKey(hit.key);
      } else {
        d.item = null;
        d.duration = DRAFT_MINUTES;
        d.grab = DRAFT_MINUTES / 2;
        overlay.title.current = t('Nieuw', 'New');
      }
      d.active = true;
      d.x = x;
      d.vy = y - vOffset.current;
      overlay.duration.value = d.duration;
      place();
      overlay.visible.value = 1;
      setActive(true);
      d.timer = setInterval(tick, 40);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [place, tick],
  );

  const move = useCallback(
    (x: number, y: number) => {
      const d = state.current;
      if (!d.active) return;
      d.x = x;
      d.vy = y - vOffset.current;
      place();
    },
    [place],
  );

  const finish = useCallback(
    (commit: boolean) => {
      const d = state.current;
      if (!d.active) return;
      d.active = false;
      if (d.timer) clearInterval(d.timer);
      d.timer = null;
      overlay.visible.value = 0;
      setActive(false);
      setMovingKey(null);
      if (!commit) return;
      const { days: list_, onDraft: draftCb, onMovePersonal: moveCb } = latest.current;
      const date = list_[d.day];
      if (d.item) {
        if (date !== d.item.date || d.start !== d.item.startMin) moveCb(d.item, date, d.start, d.start + d.duration);
      } else {
        draftCb({ date, startMin: d.start, endMin: Math.min(d.start + d.duration, 24 * 60) });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(
    () => () => {
      if (state.current.timer) clearInterval(state.current.timer);
    },
    [],
  );

  // De callbacks lezen refs, maar pas wanneer het gebaar loopt, nooit tijdens de
  // render; de regel ziet het verschil niet.
  /* eslint-disable react-hooks/refs */
  const gesture = Gesture.Pan()
    .enabled(!disabled)
    .activateAfterLongPress(LONG_PRESS_MS)
    .onStart((event) => {
      runOnJS(begin)(event.x, event.y);
    })
    .onUpdate((event) => {
      runOnJS(move)(event.x, event.y);
    })
    .onEnd(() => {
      runOnJS(finish)(true);
    })
    .onFinalize(() => {
      runOnJS(finish)(false);
    });
  /* eslint-enable react-hooks/refs */

  return {
    gesture,
    active,
    movingKey,
    overlay,
    onHorizontalScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      hOffset.current = event.nativeEvent.contentOffset.x;
      scrollShared.value = event.nativeEvent.contentOffset.x;
    },
    onVerticalScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (!state.current.active) vOffset.current = event.nativeEvent.contentOffset.y;
    },
    onVerticalLayout: (event: LayoutChangeEvent) => {
      viewportHeight.current = event.nativeEvent.layout.height;
    },
  };
}

type DragOverlay = ReturnType<typeof useDragToPlace>['overlay'];

/** Het blok onder je vinger: zweeft boven het raster en volgt dag en kwartier. */
function DragBlock({ state, width, hour }: { state: DragOverlay; width: number; hour: number }) {
  const [label, setLabel] = useState('');
  useEffect(() => {
    state.setLabel.current = setLabel;
    return () => {
      state.setLabel.current = null;
    };
  }, [state.setLabel]);
  const animated = useAnimatedStyle(() => ({
    opacity: state.visible.value,
    top: (state.start.value / 60) * hour + 1,
    height: (state.duration.value / 60) * hour - 2,
    left: state.day.value * width - state.scroll.value + 2,
  }));
  return (
    <Reanimated.View pointerEvents="none" style={[styles.draft, styles.draftLifted, { width: width - 4 }, animated]}>
      <Text style={styles.draftTime}>{label}</Text>
      <Text style={styles.draftTitle} numberOfLines={2}>
        {state.title.current}
      </Text>
    </Reanimated.View>
  );
}

const DayHead = memo(function DayHead({
  date,
  month,
  width,
  today,
  chips,
  chipRows,
  onSelect,
}: {
  date: string;
  /** De maand erbij, waar je ze nodig hebt om te weten waar je zit. */
  month: string | null;
  width: number;
  today: boolean;
  chips: Chip[];
  chipRows: number;
  onSelect: (ref: Ref) => void;
}) {
  const shown = chips.length > chipRows ? chips.slice(0, Math.max(chipRows - 1, 0)) : chips;
  const more = chips.length - shown.length;
  const weekend = weekdayOf(date) >= 5;
  return (
    <View style={[styles.dayHead, { width }]}>
      <View style={[styles.dayLabel, width < NARROW && styles.dayLabelNarrow]}>
        <Text style={[styles.dayName, weekend && styles.muted]} numberOfLines={1}>
          {month && width < NARROW ? `${weekdayShort(date)} ${month}` : weekdayShort(date)}
        </Text>
        <View style={[styles.dayNumber, today && styles.dayNumberToday]}>
          <Text style={[styles.dayNumberText, today && styles.dayNumberTextToday]}>{dayNumber(date)}</Text>
        </View>
        {month && width >= NARROW ? <Text style={[styles.dayName, weekend && styles.muted]}>{month}</Text> : null}
      </View>
      {chipRows > 0 ? (
        <View style={{ height: chipRows * CHIP_ROW + 2, gap: 2 }}>
          {shown.map((chip) => (
            <Pressable
              key={chip.key}
              accessibilityRole="button"
              accessibilityLabel={chip.label}
              onPress={() => onSelect(chip.ref)}
              style={[
                styles.chip,
                chip.vtk && styles.chipVtk,
                chip.colour !== undefined && {
                  backgroundColor: COURSE_COLORS[chip.colour % COURSE_COLORS.length],
                  borderColor: COURSE_COLORS[chip.colour % COURSE_COLORS.length],
                },
                chip.done && styles.done,
              ]}
            >
              <View style={styles.chipRow}>
                {chip.exam ? <GraduationCap size={11} color={ON_COURSE} /> : null}
                {chip.dot ? <View style={[styles.phoneDot, { backgroundColor: chip.dot }]} /> : null}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.chipText,
                    chip.colour !== undefined && { color: ON_COURSE },
                    chip.exam && styles.chipExam,
                    chip.done && styles.struck,
                  ]}
                >
                  {chip.label}
                </Text>
              </View>
            </Pressable>
          ))}
          {more > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(`Nog ${more} op deze dag`, `${more} more on this day`)}
              onPress={() => onSelect(chips[shown.length].ref)}
              style={styles.chip}
            >
              <Text numberOfLines={1} style={styles.chipText}>
                {t(`+${more} meer`, `+${more} more`)}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
});

/** Hoe breed een letter in onze vette tekst gemiddeld is, tegenover de lettergrootte. */
const LETTER = 0.6;
const MIN_TITLE = 9.5;

/**
 * Een lang woord ("Thermodynamica") brak midden in de kolom af. Dan wordt de titel net klein
 * genoeg dat het op één regel past, tot aan `MIN_TITLE`; daaronder is het niet meer te lezen.
 */
function titleSize(title: string, room: number, base: number): { fontSize: number; lineHeight: number } | null {
  const longest = Math.max(...title.split(/[\s-]+/).map((word) => word.length));
  const fits = room / (longest * LETTER * PixelRatio.getFontScale());
  if (fits >= base) return null;
  const fontSize = Math.max(MIN_TITLE, Math.floor(fits * 2) / 2);
  return { fontSize, lineHeight: Math.ceil(fontSize * 1.25) };
}

const DayColumn = memo(function DayColumn({
  date,
  width,
  hour,
  blocks,
  nowMinutes,
  onSelect,
  movingKey,
  draft,
}: {
  date: string;
  width: number;
  /** De hoogte van een uur, zoals je ingezoomd staat. */
  hour: number;
  blocks: Block[];
  nowMinutes: number | null;
  onSelect: (ref: Ref) => void;
  /** Het item dat je aan het verslepen bent; het staat hier nog, maar vaag. */
  movingKey: string | null;
  /** Het neergezette blok op deze dag, terwijl het blad openstaat. */
  draft: ItemDraft | null;
}) {
  const placed = useMemo(() => place(blocks), [blocks]);
  const colours = useCourseColours();
  const weekend = weekdayOf(date) >= 5;
  const narrow = width < NARROW;
  return (
    <View style={[styles.column, { width, height: 24 * hour }, weekend && styles.weekend]}>
      {placed.map((block) => {
        const top = (block.startMin / 60) * hour + 1;
        // Een kort blok blijft aantikbaar: 24 pt op de hoogte waarmee de week opent,
        // wat minder wanneer je uitzoomt, zodat het niet over het volgende uur valt.
        const height = Math.max(Math.min(24, hour / 2 + 6), ((block.endMin - block.startMin) / 60) * hour - 2);
        // Te laag voor het uur en de titel onder elkaar: dan staan ze op één regel.
        const compact = height < 34;
        // Een examen in de kleur van zijn vak, zoals in Blok.
        const course = block.colour !== undefined ? COURSE_COLORS[block.colour % COURSE_COLORS.length] : null;
        // Een les van een vak waarvoor je zelf een kleur koos (intake #50): die kleur.
        const subject = block.ref.kind === 'session' ? block.ref.session.subject : block.ref.kind === 'friend' && block.tone !== 'friend' ? block.ref.lesson.session.subject : null;
        const own = subject !== null && colours[subject] !== undefined ? LESSON_COLORS[colours[subject]] : null;
        const look = course
          ? { backgroundColor: course, borderColor: course, edge: course, color: ON_COURSE, title: ON_COURSE }
          : own
            ? { backgroundColor: own.bg, borderColor: own.bg, edge: own.border, color: own.text, title: own.title }
            : BLOCK_STYLE[block.tone];
        const laneWidth = width / block.lanes;
        // De rand en de witruimte van het blok eraf: 6 aan elke kant, 3 in een smalle kolom.
        const size = titleSize(block.title, laneWidth - 4 - (narrow ? 6 : 12) - (block.mandatory ? 4 : 2), narrow ? 11 : 12);
        const lines = Math.max(1, Math.floor((height - 18) / (size?.lineHeight ?? 15)));
        return (
          <Pressable
            key={block.key}
            accessibilityRole="button"
            accessibilityLabel={[
              block.title,
              block.time,
              block.place,
              block.mandatory ? t('verplicht', 'mandatory') : null,
              block.done ? t('afgevinkt', 'checked off') : null,
              block.hidden ? t('verborgen', 'hidden') : null,
              block.friends ? t(`met ${block.friends.join(', ')}`, `with ${block.friends.join(', ')}`) : null,
            ]
              .filter(Boolean)
              .join(', ')}
            onPress={() => onSelect(block.ref)}
            style={({ pressed }) => [
              styles.block,
              {
                top,
                height,
                left: block.lane * laneWidth + 2,
                width: laneWidth - 4,
                backgroundColor: look.backgroundColor,
                borderColor: block.hidden ? look.edge : look.borderColor,
              },
              block.tone === 'vtk' && styles.blockVtk,
              block.tone === 'personal' && styles.blockPersonal,
              block.mandatory && styles.blockMandatory,
              block.done && styles.done,
              block.hidden && styles.blockHidden,
              block.key === movingKey && styles.blockMoving,
              compact && styles.blockCompact,
              narrow && styles.blockNarrow,
              pressed && styles.pressed,
            ]}
          >
            {compact ? (
              <Text numberOfLines={1} style={[styles.blockTitle, { color: look.title }, block.done && styles.struck]}>
                {block.time ? <Text style={[styles.blockTime, { color: look.color }]}>{block.time} </Text> : null}
                {block.title}
              </Text>
            ) : (
            <>
            <View style={styles.blockTop}>
              {block.tone === 'vtk' ? (
                <Image
                  source={require('../../../assets/vtk-logo.png')}
                  style={styles.blockLogo}
                  contentFit="contain"
                  tintColor={COLORS.strong}
                  accessible={false}
                />
              ) : null}
              {course ? <GraduationCap size={11} color={ON_COURSE} /> : null}
              {block.dot ? <View style={[styles.phoneDot, { backgroundColor: block.dot }]} /> : null}
              {block.time ? <Text style={[styles.blockTime, { color: look.color }]}>{block.time}</Text> : null}
              {block.mandatory ? <Flag size={10} color={PLANNING.danger} /> : null}
              {block.done ? <Check size={11} color={look.color} /> : null}
              {block.badge ? (
                <View style={styles.blockBadge}>
                  <Text style={styles.blockBadgeText} numberOfLines={1}>
                    {block.badge}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text numberOfLines={lines} style={[styles.blockTitle, narrow && styles.blockTitleNarrow, size, { color: look.title }, block.done && styles.struck]}>
              {block.title}
            </Text>
            {height > 70 && block.place ? (
              <Text numberOfLines={1} style={[styles.blockPlace, { color: look.color }]}>
                {block.place}
              </Text>
            ) : null}
            </>
            )}
          </Pressable>
        );
      })}
      {nowMinutes !== null ? (
        <View pointerEvents="none" style={[styles.nowLine, { top: (nowMinutes / 60) * hour }]}>
          <View style={styles.nowDot} />
        </View>
      ) : null}
      {draft ? (
        <View
          pointerEvents="none"
          style={[
            styles.draft,
            { top: (draft.startMin / 60) * hour + 1, height: ((draft.endMin - draft.startMin) / 60) * hour - 2 },
          ]}
        >
          <Text style={styles.draftTime}>{clock(draft.startMin)}</Text>
          <Text style={styles.draftTitle}>{t('Nieuw', 'New')}</Text>
        </View>
      ) : null}
    </View>
  );
});

/**
 * Hoe ver je staat dit semester, in de gele kop boven Per vak en Semester
 * (voorstel P1 van november 2026): de week, hoeveel lessen je afvinkte, en één
 * balk met afgevinkt in navy en in te halen in roze. Tot dan stonden er vier
 * tegels met cijfers.
 */
function Progress({
  eyebrow,
  totals,
  previous,
  next,
}: {
  eyebrow: string | null;
  totals: Totals;
  previous: { disabled: boolean; onPress: () => void } | null;
  next: { disabled: boolean; onPress: () => void } | null;
}) {
  const total = totals.past + totals.upcoming;
  const share = (n: number) => (total > 0 ? `${(n / total) * 100}%` : '0%') as `${number}%`;
  return (
    <View style={styles.progress}>
      {eyebrow || previous || next ? (
        <View style={styles.progressTop}>
          <Text style={styles.progressEyebrow} numberOfLines={1}>
            {eyebrow}
          </Text>
          {previous && next ? (
            <View style={styles.navButtons}>
              <YellowRoundButton label={t('Vorig semester', 'Previous semester')} disabled={previous.disabled} onPress={previous.onPress}>
                <ChevronLeft size={17} color={COLORS.strong} strokeWidth={2.4} />
              </YellowRoundButton>
              <YellowRoundButton label={t('Volgend semester', 'Next semester')} disabled={next.disabled} onPress={next.onPress}>
                <ChevronRight size={17} color={COLORS.strong} strokeWidth={2.4} />
              </YellowRoundButton>
            </View>
          ) : null}
        </View>
      ) : null}
      <Text style={styles.progressTitle}>
        {t(`${totals.done} van ${total} lessen afgevinkt`, `${totals.done} of ${total} classes checked off`)}
      </Text>
      <View
        style={styles.progressBar}
        accessible
        accessibilityLabel={t(
          `${totals.done} van ${total} lessen afgevinkt, ${totals.missed} in te halen`,
          `${totals.done} of ${total} classes checked off, ${totals.missed} to catch up`,
        )}
      >
        <View style={{ width: share(totals.done), backgroundColor: COLORS.strong }} />
        <View style={{ width: share(totals.missed), backgroundColor: PLANNING.catchupFill }} />
      </View>
      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.legendSwatch, { backgroundColor: COLORS.strong }]} />
          <Text style={styles.legendLabel}>{t('Afgevinkt', 'Checked off')}</Text>
        </View>
        {totals.missed > 0 ? (
          <View style={styles.legendItem}>
            <View style={[styles.legendSwatch, { backgroundColor: PLANNING.catchupFill }]} />
            <Text style={styles.legendLabel}>{t(`${totals.missed} in te halen`, `${totals.missed} to catch up`)}</Text>
          </View>
        ) : null}
        {totals.mandatoryLeft > 0 ? (
          <Text style={styles.legendLabel}>
            {totals.mandatoryLeft === 1
              ? t('1 verplichte les nog te komen', '1 mandatory class still to come')
              : t(`${totals.mandatoryLeft} verplichte lessen nog te komen`, `${totals.mandatoryLeft} mandatory classes still to come`)}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const clock = (minutes: number) => {
  'worklet';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h < 10 ? '0' : ''}${h}:${m < 10 ? '0' : ''}${m}`;
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  // Waar je knijpt om te zoomen: de uren en de dagen, zonder de dagkoppen erboven.
  pane: { flex: 1 },
  padded: { padding: SPACING.xl - 4, gap: SPACING.md },
  pressed: { opacity: 0.7 },
  muted: { color: COLORS.muted },

  setupTitle: { ...TYPE.heading, color: COLORS.ink },
  overview: { paddingHorizontal: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  blokHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  blokHintText: { ...TYPE.small, color: COLORS.ink, flex: 1 },
  setupText: { ...TYPE.body, color: COLORS.body },

  warning: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'flex-start',
    marginHorizontal: SPACING.md,
    marginTop: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  warningText: { ...TYPE.small, color: COLORS.ink, flex: 1 },

  // De dagen die je ziet, in de gele kop, met bladeren en Vandaag.
  navButtons: { flexDirection: 'row', alignItems: 'center', gap: 6 },

  // De voortgang per vak en per semester, onder de weergaven als inhoud van het
  // tabblad (tot eind november 2026 stond ze in de gele kop).
  progress: { gap: SPACING.sm, paddingHorizontal: 4, paddingTop: SPACING.xs, paddingBottom: SPACING.sm },
  progressTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  progressEyebrow: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.muted },
  progressTitle: { fontFamily: FONTS.bold, fontSize: 17, letterSpacing: -0.3, color: COLORS.strong },
  progressBar: {
    flexDirection: 'row',
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: IS_DARK ? 'rgba(255, 255, 255, 0.14)' : 'rgba(14, 26, 54, 0.12)',
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendSwatch: { width: 8, height: 8, borderRadius: 2 },
  legendLabel: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.body },

  // Trekt de gele kop door wanneer je op iOS omlaag trekt.
  overscroll: {
    position: 'absolute',
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: COLORS.head,
  },

  // Het raster als één witte kaart, zoals op het voorstel; onderaan loopt hij onder de tabbalk door.
  grid: {
    flex: 1,
    marginHorizontal: GRID_MARGIN,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    backgroundColor: COLORS.surface,
    overflow: 'hidden',
  },
  headRow: {
    flexDirection: 'row',
    paddingTop: 4,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
    backgroundColor: COLORS.surface,
  },
  headClip: { flex: 1, overflow: 'hidden' },
  dayHead: { paddingHorizontal: 3, paddingBottom: 4, gap: 3 },
  dayLabel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  dayLabelNarrow: { flexDirection: 'column', gap: 0 },
  dayName: { ...TYPE.small, fontFamily: FONTS.medium, color: COLORS.body },
  dayNumber: { minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  dayNumberToday: { backgroundColor: COLORS.yellow },
  dayNumberText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  dayNumberTextToday: { color: COLORS.onYellow },
  chip: {
    height: CHIP_ROW - 2,
    justifyContent: 'center',
    paddingHorizontal: 5,
    borderRadius: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line2,
  },
  chipVtk: { backgroundColor: COLORS.lowBg, borderColor: COLORS.yellowDeep },
  chipText: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 11, color: COLORS.ink },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  chipExam: { fontFamily: FONTS.semibold },

  body: { flexDirection: 'row' },
  gutter: { width: GUTTER },
  hour: {
    position: 'absolute',
    right: 6,
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: COLORS.muted,
    fontVariant: ['tabular-nums'],
  },
  columns: { flex: 1 },
  hourLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: COLORS.line },
  column: { borderLeftWidth: 1, borderLeftColor: COLORS.line },
  weekend: { backgroundColor: IS_DARK ? 'rgba(255, 255, 255, 0.03)' : 'rgba(14, 26, 54, 0.03)' },

  // Getinte blokken; de kleur zegt de soort. De rand van 1 px heeft bij een les
  // de kleur van het vlak (zie `BLOCK_STYLE`), bij VTK en je eigen items niet.
  block: {
    position: 'absolute',
    overflow: 'hidden',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  blockVtk: { borderWidth: 1.5 },
  blockPersonal: { borderWidth: 1.5, borderStyle: 'dashed' },
  phoneDot: { width: 7, height: 7, borderRadius: 3.5 },
  blockLogo: { width: 18, height: 10 },
  blockMandatory: { borderLeftWidth: 3, borderLeftColor: PLANNING.danger },
  blockHidden: { borderStyle: 'dashed', opacity: 0.5 },
  blockMoving: { opacity: 0.3 },
  blockCompact: { paddingVertical: 2, justifyContent: 'center' },
  blockNarrow: { paddingHorizontal: 3 },
  blockTop: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  blockBadge: { marginLeft: 'auto', paddingHorizontal: 4, borderRadius: RADIUS.pill, backgroundColor: COLORS.band, flexShrink: 1 },
  blockBadgeText: { fontFamily: FONTS.bold, fontSize: 9, lineHeight: 13, color: COLORS.onDark },
  friendLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl - 4,
    paddingBottom: SPACING.sm,
  },
  friendLegendText: { ...TYPE.small, color: COLORS.body, flex: 1 },
  friendLegendAction: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.strong, textDecorationLine: 'underline' },
  blockTime: { fontFamily: FONTS.semibold, fontSize: 10.5, fontVariant: ['tabular-nums'] },
  blockTitle: { fontFamily: FONTS.semibold, fontSize: 12, lineHeight: 15, color: COLORS.ink },
  blockTitleNarrow: { fontSize: 11, lineHeight: 14 },
  blockPlace: { fontFamily: FONTS.regular, fontSize: 10.5, marginTop: 1 },
  done: { opacity: 0.55 },
  struck: { textDecorationLine: 'line-through' },

  // Het nieuwe blok: in het geel van een actie, met een stippelrand tot het bewaard is.
  draft: {
    position: 'absolute',
    left: 2,
    right: 2,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.onYellow,
    backgroundColor: COLORS.yellow,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  draftLifted: {
    shadowColor: COLORS.navy,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  draftTime: { fontFamily: FONTS.semibold, fontSize: 10.5, color: COLORS.onYellow, fontVariant: ['tabular-nums'] },
  draftTitle: { fontFamily: FONTS.semibold, fontSize: 12, color: COLORS.onYellow },
  nowLine: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: PLANNING.danger },
  nowDot: {
    position: 'absolute',
    left: -4,
    top: -3,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: PLANNING.danger,
  },
});

