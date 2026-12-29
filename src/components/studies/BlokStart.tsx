import { Image } from 'expo-image';
import { ChevronDown, ChevronRight, Lock } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { STUDY_POMODOROS, studyBuildingsFor, type AppPlanning, type AppStudyCollection, type AppStudyMode, type AppStudyOverview, type AppStudyTask } from '../../api/contract';
import { fetchStudyOverview, updateStudyShop } from '../../api/endpoints';
import { buildingName, buildingSpan, landmarkLine, minutesOf } from '../../blokken/buildings';
import { buildingSprite, type Look } from '../../blokken/sprites';
import { useNewYear } from '../../blokken/middernacht';
import { TOTAL_CLOCK_PREF } from '../../blokken/totalClock';
import { CAN_LOCK, allowedCount, focusChoice, missingPermissions, setFocusChoice } from '../../focus';
import { t } from '../../i18n';
import { getPref, setPref } from '../../storage';
import { COLORS, FONTS, KERST, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { useWebScrollRest } from '../../webScroll';
import { usePagerLock } from '../TabPager';
import { Sheet, SHEET_SIDE } from '../planning/PlanningSheets';
import { Button, CardList } from '../ui';
import { BuildingImage, Choices, Coins, DAY_LOOK, LandmarkImage, Segments } from './blokArt';
import { shopErrorText } from './BlokDoelen';
import { LANDMARK_TITLE, LandmarkPicker, canChooseLandmark, currentLandmark } from './BlokGroot';
import { CANNOT_LOCK, LockLine, lockRequired } from './BlokSlot';
import { SubjectPicker, SubjectsEditor } from './BlokVak';
import { DENNEN_KEUZE, KerstHeuvel, KerstLucht, KERST_LOOK, KERST_NACHT } from './BlokWerfKerst';
import { FocusContent, FOCUS_TITLE } from './FocusSheet';
import { useShowClock, Vuurwerk } from './Middernacht';
import { useScreenSize } from '../../layout';

/** Wat je koos om te beginnen. */
export type StartInput = {
  subject?: string;
  mode: AppStudyMode;
  building?: string;
  pomodoro?: number;
  /** Bij een pomodoro: de pauze zelf nemen (intake #43). */
  manualBreaks?: boolean;
  tasks: AppStudyTask[];
};

const MODE_PREF = 'blok.mode';
const BUILDING_PREF = 'blok.building';
const POMODORO_PREF = 'blok.pomodoro';
const MANUAL_BREAKS_PREF = 'blok.pomodoro.zelf';

/** De breedte van één gebouw in de rij; wat ernaast ligt, steekt er half uit. */
const STEP = 220;

function savedMode(): AppStudyMode {
  const mode = getPref(MODE_PREF);
  return mode === 'stopwatch' || mode === 'pomodoro' ? mode : 'timer';
}

type Choice = ReturnType<typeof studyBuildingsFor>;

/** Welk blad open staat. Er is er altijd maar één: een blad boven een blad loopt op iOS vast. */
type Open = 'settings' | 'focus' | 'start' | 'subject' | 'subjects' | 'buildings' | 'landmark';

/**
 * Kiezen wat je bouwt. **Eén gebouw, je vak en de knop** (voorstel A, december
 * 2026): alles wat je zelden verandert, zit in een blad. De ronde knop in de kop
 * opent Instellingen (`settingsOpen`), de pil je vak en je taken, en een tik op het
 * gebouw de lijst met alle gebouwen.
 *
 * Het gebouw bepaalt de tijd: een timer van 60 minuten is de CBA. Bij een stopwatch
 * kies je niets en krijg je wat je tijd waard is.
 */
export function BlokStart({
  overview,
  planning,
  collection = null,
  busy,
  settingsOpen,
  onCloseSettings,
  landmarkOpen = false,
  onCloseLandmark,
  onStart,
  onSaveSubjects,
  onOverview,
  kerst = false,
}: {
  overview: AppStudyOverview;
  planning: AppPlanning | null;
  /** Hoe vaak je elk gebouw al bouwde; zonder staat er niets bij. */
  collection?: AppStudyCollection | null;
  busy: boolean;
  settingsOpen: boolean;
  onCloseSettings: () => void;
  /** Het blad met de grote bouwwerken, geopend van onder de tegels. */
  landmarkOpen?: boolean;
  onCloseLandmark?: () => void;
  onStart: (input: StartInput, withLock: boolean) => void;
  onSaveSubjects: (subjects: string[]) => Promise<void>;
  /** Je koos een ander groot bouwwerk. */
  onOverview: (next: AppStudyOverview) => void;
  /** In de kerstperiode (`src/kerst.ts`): dan loopt dit van rand tot rand en schuift het onder de kop. */
  kerst?: boolean;
}) {
  const { height } = useScreenSize();
  const [mode, setMode] = useState<AppStudyMode>(savedMode);
  const [picked, setBuilding] = useState(() => getPref(BUILDING_PREF));
  // Met de verborgen gebouwen die jij mag bouwen; wat je koos en niet meer mag, valt terug op de CBA.
  const secret = overview.secretBuildings?.join(' ') ?? '';
  const buildings = useMemo(() => studyBuildingsFor(secret.split(' ')), [secret]);
  const building: string = buildings.find((entry) => entry.key === picked)?.key ?? 'cba';
  const [pomodoro, setPomodoro] = useState(() => (getPref(POMODORO_PREF) === '1' ? 1 : 0));
  const [manualBreaks, setManualBreaks] = useState(() => getPref(MANUAL_BREAKS_PREF) === '1');
  const [totalClock, setTotalClock] = useState(() => getPref(TOTAL_CLOCK_PREF) === '1');
  const [subject, setSubject] = useState('');
  const [tasks, setTasks] = useState<string[]>([]);
  const [choice, setChoice] = useState(focusChoice);
  const [sheet, setSheet] = useState<Open | null>(null);
  const open: Open | null = sheet ?? (settingsOpen ? 'settings' : landmarkOpen ? 'landmark' : null);
  const required = lockRequired(overview);
  const landmark = currentLandmark(overview);

  // Op een klein toestel een kleiner gebouw, zodat de knop in beeld blijft.
  const image = height < 740 ? 140 : height < 900 ? 172 : 200;
  // Oudejaarsnacht zonder lopende teller: hetzelfde vuurwerk als boven de werf, achter het gebouw dat je kiest.
  const newYear = useNewYear();
  const still = useReducedMotion();
  const fireworks = kerst && newYear.phase !== 'off';
  const showClock = useShowClock(newYear, fireworks && !still);
  const [siteWidth, setSiteWidth] = useState(0);
  // In de kerstperiode staan de gebouwen in het beeld van Winter.
  const look = kerst ? (fireworks ? KERST_NACHT : KERST_LOOK) : DAY_LOOK;
  const minutes = minutesOf(building);
  // Klein naast de naam (26 december 2026), zodat je ziet wat je nog niet hebt zonder dat het opvalt.
  const built = useMemo(() => new Map((collection?.buildings ?? []).map((entry) => [entry.key, entry.count])), [collection]);
  const had = built.get(building);
  const cycle = STUDY_POMODOROS[pomodoro];
  const withLock = CAN_LOCK && choice !== 'off';
  const taskCount = tasks.filter((text) => text.trim()).length;

  const close = () => {
    setSheet(null);
    onCloseSettings();
    onCloseLandmark?.();
  };

  // Een gebouw dat het bestuur vergrendelde (Admin › Website › App › Gebouwen), met zijn prijs.
  const lockedBuildings = new Map((overview.lockedBuildings ?? []).map((entry) => [entry.key, entry.price]));
  const price = mode === 'stopwatch' ? undefined : lockedBuildings.get(building);

  /** Eerst ontgrendelen; daarna kies je opnieuw om te beginnen. */
  const unlock = (cost: number) =>
    Alert.alert(
      t(`${buildingName(building)} is nog dicht`, `${buildingName(building)} is still locked`),
      overview.coins !== undefined && overview.coins < cost
        ? t(
            `Ontgrendelen kost ${cost} bakstenen, en je hebt er ${overview.coins}. Kies intussen een ander gebouw.`,
            `Unlocking costs ${cost} bricks, and you have ${overview.coins}. Choose another building in the meantime.`,
          )
        : t(`Ontgrendelen kost ${cost} bakstenen. Daarna bouw je het zo vaak je wil.`, `Unlocking costs ${cost} bricks. After that, build it as often as you like.`),
      overview.coins !== undefined && overview.coins < cost
        ? [{ text: t('Oké', 'OK') }]
        : [
            { text: t('Annuleren', 'Cancel'), style: 'cancel' },
            {
              text: t(`Ontgrendelen voor ${cost}`, `Unlock for ${cost}`),
              onPress: () => {
                updateStudyShop({ buy: `building:${building}` })
                  .then(() => fetchStudyOverview())
                  .then(onOverview)
                  .catch((error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), shopErrorText(error)));
              },
            },
          ],
    );

  const begin = (locked: boolean) =>
    price !== undefined
      ? unlock(price)
      : onStart(
      {
        subject: subject.trim() || undefined,
        mode,
        ...(mode === 'stopwatch' ? {} : { building }),
        ...(mode === 'pomodoro' ? { pomodoro, ...(manualBreaks ? { manualBreaks } : {}) } : {}),
        tasks: tasks.map((text) => ({ text: text.trim(), done: false })).filter((task) => task.text),
      },
      locked,
    );

  const chooseLock = (locked: boolean) => {
    const next = locked ? 'on' : 'off';
    setFocusChoice(next);
    setChoice(next);
  };

  const pickBuilding = (key: string) => {
    setBuilding(key);
    setPref(BUILDING_PREF, key);
  };

  const titles: Record<Open, string> = {
    settings: t('Instellingen', 'Settings'),
    focus: FOCUS_TITLE,
    start: FOCUS_TITLE,
    subject: t('Waaraan werk je?', 'What are you working on?'),
    subjects: t('Vakken beheren', 'Manage courses'),
    buildings: t('Wat bouw je?', 'What will you build?'),
    landmark: LANDMARK_TITLE,
  };

  const chooseMode = (next: AppStudyMode) => {
    setMode(next);
    setPref(MODE_PREF, next);
  };

  /* Drie manieren van studeren, zichtbaar en niet weggestopt in Instellingen (december 2026). */
  const modes = (
    <Segments
      value={mode}
      options={[
        { value: 'timer', label: 'Timer' },
        { value: 'stopwatch', label: 'Stopwatch' },
        { value: 'pomodoro', label: 'Pomodoro' },
      ]}
      onChange={chooseMode}
      style={styles.column}
    />
  );
  const art =
    mode === 'stopwatch' ? (
      <View style={[styles.growing, { height: image * 1.12 }]}>
        <BuildingImage building="bos" progress={0} look={look} width={image} />
      </View>
    ) : (
      <BuildingPager
        buildings={buildings}
        value={building}
        image={image}
        look={look}
        edge={kerst}
        locked={lockedBuildings}
        onChange={pickBuilding}
        onOpen={() => setSheet('buildings')}
      />
    );
  const time = (
    <View style={styles.time}>
      <Text style={styles.big} numberOfLines={1} adjustsFontSizeToFit>
        {mode === 'stopwatch'
          ? '0:00'
          : mode === 'timer'
            ? buildingSpan(building)
            : `${Math.ceil(minutes / cycle.focus)} x ${cycle.focus} min`}
      </Text>
      <Text style={styles.sub}>
        {mode === 'stopwatch' ? t('Je gebouw groeit mee met je tijd', 'Your building grows with your time') : buildingName(building)}
        {mode !== 'stopwatch' && had !== undefined ? (
          <Text style={styles.had}>{`   ${had === 0 ? t('nog niet gebouwd', 'not built yet') : t(`${had}× gebouwd`, `built ${had}×`)}`}</Text>
        ) : null}
      </Text>
    </View>
  );
  const course = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        subject.trim()
          ? t(`Vak: ${subject.trim()}. Tik om te wijzigen`, `Course: ${subject.trim()}. Tap to change`)
          : t('Vak kiezen', 'Choose a course')
      }
      onPress={() => setSheet('subject')}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
    >
      <Text style={styles.pillText} numberOfLines={1}>
        {subject.trim() || t('Vak kiezen', 'Choose a course')}
      </Text>
      {taskCount > 0 ? (
        <Text style={styles.pillCount}>{`${taskCount} ${taskCount === 1 ? t('taak', 'task') : t('taken', 'tasks')}`}</Text>
      ) : null}
      <ChevronDown color={COLORS.muted} size={17} />
    </Pressable>
  );
  const actions = (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={withLock ? t('Beginnen, met je andere apps op slot', 'Start, with your other apps locked') : t('Beginnen', 'Start')}
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={() => {
          if (!withLock) begin(false);
          else if (choice === 'on' && missingPermissions().length === 0) begin(true);
          else setSheet('start');
        }}
        style={({ pressed }) => [styles.start, styles.column, (pressed || busy) && styles.pressed]}
      >
        {busy ? (
          <ActivityIndicator color={COLORS.onSelectedAccent} size="small" />
        ) : (
          <>
            {withLock ? <Lock color={COLORS.onSelectedAccent} size={18} /> : null}
            <Text style={styles.startText}>{t('Beginnen', 'Start')}</Text>
          </>
        )}
      </Pressable>

      {/* Nog geen groot bouwwerk: hier, zodat je ziet dat het kan. Wie er een bouwt, ziet het onder de tegels (`BlokkenView`). */}
      {!landmark && canChooseLandmark(overview) ? <LandmarkPill landmark={null} onPress={() => setSheet('landmark')} /> : null}

      {/* Enkel wanneer het gevolgen heeft voor de ranglijst; de rest staat in Instellingen. */}
      {required && !CAN_LOCK ? <Text style={styles.warning}>{CANNOT_LOCK}</Text> : null}
      {required && CAN_LOCK && !withLock ? (
        <LockLine
          locked={false}
          text={t('Zonder slot tel je niet mee in de ranglijst', 'Without the lock you are not on the leaderboard')}
          onPress={() => setSheet('settings')}
        />
      ) : null}
    </>
  );
  const sheets = open ? (
    <Sheet visible title={titles[open]} onClose={close}>
      {open === 'settings' ? (
        <>
          {/* Timer, stopwatch of pomodoro staat sinds december 2026 op Blokken zelf; hier enkel de lengte van een pomodoro. */}
          {mode === 'pomodoro' ? (
            <Choices
              value={pomodoro}
              options={STUDY_POMODOROS.map((entry, index) => ({ value: index, label: `${entry.focus} / ${entry.rest}` }))}
              onChange={(next) => {
                setPomodoro(next);
                setPref(POMODORO_PREF, String(next));
              }}
            />
          ) : null}
          {/* Intake #43 (20 december 2026): wie langer doorwerkt dan het werkblok, kiest zelf wanneer de pauze begint. */}
          {mode === 'pomodoro' ? (
            <CardList>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>{t('Zelf pauze nemen', 'Take breaks yourself')}</Text>
                  <Text style={styles.rowSub}>
                    {t(
                      `Na ${cycle.focus} minuten krijg je een seintje, en de tijd telt door tot je op pauze tikt`,
                      `After ${cycle.focus} minutes you get a nudge, and the time keeps counting until you tap pause`,
                    )}
                  </Text>
                </View>
                <Switch
                  value={manualBreaks}
                  onValueChange={(next) => {
                    setManualBreaks(next);
                    setPref(MANUAL_BREAKS_PREF, next ? '1' : '0');
                  }}
                  trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
                  thumbColor={COLORS.plate}
                  accessibilityLabel={t('Zelf pauze nemen', 'Take breaks yourself')}
                />
              </View>
            </CardList>
          ) : null}
          {/* Intake #48 (21 december 2026). */}
          <CardList>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>{t('Totaal van vandaag tonen', "Show today's total")}</Text>
                <Text style={styles.rowSub}>
                  {t('Onder de klok van je werf: hoelang je vandaag al studeerde', 'Below the clock of your site: how long you studied today')}
                </Text>
              </View>
              <Switch
                value={totalClock}
                onValueChange={(next) => {
                  setTotalClock(next);
                  setPref(TOTAL_CLOCK_PREF, next ? '1' : '0');
                }}
                trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
                thumbColor={COLORS.plate}
                accessibilityLabel={t('Totaal van vandaag tonen', "Show today's total")}
              />
            </View>
          </CardList>
          {CAN_LOCK ? (
            <CardList>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>{t('Andere apps op slot', 'Lock other apps')}</Text>
                  <Text style={styles.rowSub}>{t('Nodig voor bakstenen', 'Needed for bricks')}</Text>
                </View>
                <Switch
                  value={withLock}
                  // Ontbreekt er een toestemming, dan eerst de uitleg waarvoor ze dient.
                  onValueChange={(next) => (next && missingPermissions().length > 0 ? setSheet('focus') : chooseLock(next))}
                  trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
                  thumbColor={COLORS.plate}
                  accessibilityLabel={t('Andere apps op slot', 'Lock other apps')}
                />
              </View>
              <Pressable accessibilityRole="button" onPress={() => setSheet('focus')} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                <Text style={[styles.rowTitle, styles.flex]}>{t('Toegelaten apps', 'Allowed apps')}</Text>
                {allowedCount() > 0 ? <Text style={styles.rowValue}>{allowedCount()}</Text> : null}
                <ChevronRight color={COLORS.muted} size={18} />
              </Pressable>
            </CardList>
          ) : (
            <Text style={styles.explain}>
              {t('Bakstenen verdien je in een versie van de app met het slot.', 'You earn bricks in a version of the app with the lock.')}
            </Text>
          )}
          <Button label={t('Klaar', 'Done')} onPress={close} />
        </>
      ) : open === 'focus' || open === 'start' ? (
        <FocusContent
          starting={open === 'start'}
          onChoose={(locked) => {
            chooseLock(locked);
            close();
            if (open === 'start') begin(locked);
          }}
        />
      ) : open === 'subject' ? (
        <SubjectPicker
          value={subject}
          onChange={setSubject}
          subjects={overview.subjects}
          planning={planning}
          tasks={tasks}
          onTasks={setTasks}
          onManage={() => setSheet('subjects')}
          onDone={close}
        />
      ) : open === 'subjects' ? (
        <SubjectsEditor
          subjects={overview.subjects}
          onSave={async (next) => {
            await onSaveSubjects(next);
            setSheet('subject');
          }}
        />
      ) : open === 'landmark' ? (
        <LandmarkPicker overview={overview} onChange={onOverview} onDone={close} />
      ) : (
        <>
          {landmark || canChooseLandmark(overview) ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setSheet('landmark')}
              style={({ pressed }) => [styles.landmark, pressed && styles.pressed]}
            >
              {landmark ? <LandmarkImage landmark={landmark} width={56} /> : null}
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>{landmark ? buildingName(landmark.key) : LANDMARK_TITLE}</Text>
                <Text style={styles.rowSub}>
                  {landmark
                    ? t(`${landmarkLine(landmark)}, groeit met elke sessie`, `${landmarkLine(landmark)}, grows with every session`)
                    : t('Kies er een om naartoe te studeren', 'Choose one to study towards')}
                </Text>
              </View>
              <ChevronRight color={COLORS.muted} size={18} />
            </Pressable>
          ) : null}
          <BuildingGrid
            buildings={buildings}
            value={building}
            locked={lockedBuildings}
            built={built}
            onPick={(key) => {
              pickBuilding(key);
              close();
            }}
          />
        </>
      )}
    </Sheet>
  ) : null;

  // In de kerstperiode staat de keuze op de besneeuwde heuvel van de werf (`BlokWerfKerst`), van rand tot rand onder de kop.
  if (kerst) {
    return (
      <View>
        <View style={styles.site} onLayout={(event) => setSiteWidth(Math.round(event.nativeEvent.layout.width))}>
          <KerstLucht dark={fireworks} />
          {fireworks && siteWidth > 0 ? (
            <View pointerEvents="none" style={styles.fireworks} accessible={newYear.phase === 'show'} accessibilityLabel={t('Er is vuurwerk.', 'There are fireworks.')}>
              <Vuurwerk moment={newYear} clock={showClock} width={siteWidth} sky={image * 0.9 + 60} floor={image + 90} textAt={96} pixel={Math.min(2.1, siteWidth / 185)} />
            </View>
          ) : null}
          <View style={styles.modesKerst}>
            <View style={[styles.solid, styles.column]}>{modes}</View>
          </View>
          <View>
            <View style={[styles.hill, { top: image * 1.12 }]}>
              <KerstHeuvel dennen={DENNEN_KEUZE} rise={Math.round(image * 0.42)} />
            </View>
            {art}
            <View style={styles.snow}>
              {time}
              {course}
            </View>
          </View>
        </View>
        <View style={styles.actions}>{actions}</View>
        {sheets}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      {modes}
      {art}
      {time}
      {course}
      {actions}
      {sheets}
    </View>
  );
}

/**
 * De gebouwen naast elkaar, één tegelijk in het midden. Vegen kiest; een tik op een
 * buur schuift ernaartoe, en een tik op het gekozen gebouw opent ze allemaal.
 */
function BuildingPager({
  buildings,
  value,
  image,
  look,
  edge,
  locked,
  onChange,
  onOpen,
}: {
  buildings: Choice;
  value: string;
  image: number;
  look: Look;
  /** De rij krijgt al de volle breedte en hoeft niet door de marge van het scherm. */
  edge: boolean;
  locked: ReadonlyMap<string, number>;
  onChange: (key: string) => void;
  onOpen: () => void;
}) {
  const { width } = useScreenSize();
  const scroller = useRef<ScrollViewInstance>(null);
  // Aan het laatste gebouw mag een veeg niet doorlopen naar Cursusdienst.
  const lock = usePagerLock();
  // Enkel een veeg van jou kiest. Het schuiven naar de beginstand, en dat naar een
  // keuze uit de lijst, mag onderweg geen ander gebouw bewaren.
  const dragging = useRef(false);
  const index = Math.max(0, buildings.findIndex((entry) => entry.key === value));
  const shown = useRef(index);
  // Eén keer vast: een nieuwe `contentOffset` tijdens het vegen doet iOS verspringen.
  const [initial] = useState({ x: index * STEP, y: 0 });

  const settle = (x: number) => {
    const next = Math.max(0, Math.min(buildings.length - 1, Math.round(x / STEP)));
    if (!dragging.current || next === shown.current) return;
    shown.current = next;
    onChange(buildings[next].key);
  };
  // In de browser is er geen begin van een veeg. `goTo` zet `shown` vooraf, dus een ander
  // gebouw waar de rij stilvalt, heb jij gekozen; en vastklikken doet ze daar niet vanzelf.
  const onRest = useWebScrollRest(({ x }) => {
    dragging.current = true;
    settle(x);
    goTo(shown.current, true);
  });
  const goTo = (next: number, animated: boolean) => {
    dragging.current = false;
    shown.current = next;
    scroller.current?.scrollTo({ x: next * STEP, animated });
  };
  // Gekozen in de lijst met alle gebouwen: dan schuift de rij mee.
  useEffect(() => {
    if (shown.current === index) return;
    dragging.current = false;
    shown.current = index;
    scroller.current?.scrollTo({ x: index * STEP, animated: false });
  }, [index]);

  return (
    <ScrollView
      ref={scroller}
      key={width}
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={STEP}
      decelerationRate="fast"
      contentOffset={initial}
      // Android past `contentOffset` soms toe voor de inhoud er staat.
      onContentSizeChange={() => goTo(index, false)}
      {...lock}
      onScrollBeginDrag={() => {
        dragging.current = true;
        lock.onScrollBeginDrag();
      }}
      onScroll={onRest ?? ((event) => settle(event.nativeEvent.contentOffset.x))}
      scrollEventThrottle={32}
      style={edge ? styles.pagerEdge : styles.pager}
      contentContainerStyle={{ paddingHorizontal: (width - STEP) / 2, height: image * 1.12, alignItems: 'flex-end' }}
    >
      {buildings.map((entry, at) => {
        const active = entry.key === value;
        return (
          <Pressable
            key={entry.key}
            // Met Tab enkel het gekozen gebouw en zijn buren, niet alle gebouwen voor je bij Beginnen bent.
            tabIndex={Platform.OS === 'web' ? (Math.abs(at - index) <= 1 ? 0 : -1) : undefined}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${buildingName(entry.key)}, ${buildingSpan(entry.key)}${
              locked.has(entry.key) ? t(`, dicht, ${locked.get(entry.key)} bakstenen`, `, locked, ${locked.get(entry.key)} bricks`) : ''
            }`}
            accessibilityHint={active ? t('Toont alle gebouwen', 'Shows all buildings') : undefined}
            onPress={() => {
              if (active) return onOpen();
              goTo(at, true);
              onChange(entry.key);
            }}
            style={styles.page}
          >
            {/* De buren zijn vaag. Op de heuvel met een vol vlak eronder, zodat de rand van de sneeuw er niet door schijnt. */}
            {edge && !active && Math.abs(at - index) <= 2 ? (
              <Image
                source={{ uri: buildingSprite(entry.key, 1, look).uri }}
                tintColor={KERST.winter.ground}
                contentFit="fill"
                style={[styles.under, spriteSize(entry.key, image, look)]}
              />
            ) : null}
            <View style={[!active && styles.neighbour, locked.has(entry.key) && styles.closed]}>
              <BuildingImage building={entry.key} look={look} width={fitWidth(entry.key, image, look)} />
            </View>
            {locked.has(entry.key) ? <LockBadge price={locked.get(entry.key) ?? 0} /> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * Zo breed dat het gebouw in de rij past (`image * 1.12` hoog). Enkel Sint-Maartensdal is
 * hoger; het wordt wat kleiner in plaats van bovenaan afgeknipt (Android knipt een `ScrollView`).
 */
function fitWidth(key: string, image: number, look: Look): number {
  const sprite = buildingSprite(key, 1, look);
  return Math.min(image, Math.floor((image * 1.12 * sprite.w) / sprite.h));
}

/** Hoe groot dat gebouw in de rij staat. */
function spriteSize(key: string, image: number, look: Look) {
  const sprite = buildingSprite(key, 1, look);
  const width = fitWidth(key, image, look);
  return { width, height: (sprite.h * width) / sprite.w };
}

/** Op een gebouw dat nog dicht is: een slotje en wat ontgrendelen kost. */
function LockBadge({ price }: { price: number }) {
  return (
    <View style={styles.lockBadge} pointerEvents="none">
      <Lock color={COLORS.strong} size={14} />
      <Coins amount={price} size={18} />
    </View>
  );
}

function BuildingGrid({
  buildings,
  value,
  locked,
  built,
  onPick,
}: {
  buildings: Choice;
  value: string;
  locked: ReadonlyMap<string, number>;
  /** Hoe vaak je elk gebouw al bouwde. */
  built: ReadonlyMap<string, number>;
  onPick: (key: string) => void;
}) {
  const { width } = useScreenSize();
  const tile = Math.floor((Math.min(width, 560) - SHEET_SIDE * 2 - SPACING.sm * 2) / 3);
  return (
    <View style={styles.grid}>
      {buildings.map(({ key }) => {
        const time = buildingSpan(key);
        const active = key === value;
        return (
          <Pressable
            key={key}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            accessibilityLabel={`${buildingName(key)}, ${time}${locked.has(key) ? t(`, dicht, ${locked.get(key)} bakstenen`, `, locked, ${locked.get(key)} bricks`) : ''}`}
            onPress={() => onPick(key)}
            style={({ pressed }) => [styles.tile, { width: tile }, active && styles.tileOn, pressed && styles.pressed]}
          >
            <View style={locked.has(key) && styles.closed}>
              <BuildingImage building={key} width={tile - 18} />
            </View>
            {locked.has(key) ? <LockBadge price={locked.get(key) ?? 0} /> : null}
            <Text style={styles.tileName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {buildingName(key)}
            </Text>
            <Text style={styles.tileTime}>{built.get(key) ? `${time}, ${built.get(key)}×` : time}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Het grote bouwwerk als pil: wat je bouwt en hoever, of de vraag om er een te kiezen. */
export function LandmarkPill({ landmark, onPress }: { landmark: ReturnType<typeof currentLandmark>; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        landmark
          ? t(`Groot bouwwerk: ${buildingName(landmark.key)}, ${landmarkLine(landmark)}. Tik om te wijzigen`, `Landmark: ${buildingName(landmark.key)}, ${landmarkLine(landmark)}. Tap to change`)
          : t('Kies een groot bouwwerk', 'Choose a landmark')
      }
      onPress={onPress}
      style={({ pressed }) => [styles.landmarkLine, pressed && styles.pressed]}
    >
      {landmark ? <LandmarkImage landmark={landmark} width={30} /> : null}
      <Text style={styles.landmarkText} numberOfLines={1}>
        {landmark
          ? `${buildingName(landmark.key)}, ${landmarkLine(landmark)}`
          : t('Kies een groot bouwwerk om naartoe te studeren', 'Choose a landmark to study towards')}
      </Text>
      <ChevronRight color={COLORS.muted} size={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.md + 2 },
  closed: { opacity: 0.4 },
  lockBadge: {
    position: 'absolute',
    top: SPACING.xs,
    right: SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
  },
  // Tot tegen de rand van het scherm, zodat de buren eruit steken.
  pager: { marginHorizontal: -SPACING.lg, flexGrow: 0 },
  pagerEdge: { flexGrow: 0 },
  // Schuift onder de ronde hoeken van de kop door.
  site: { marginTop: -32, paddingTop: 32 + SPACING.md, gap: SPACING.lg },
  fireworks: { position: 'absolute', left: 0, right: 0, top: 32, bottom: 0, overflow: 'hidden' },
  modesKerst: { paddingHorizontal: SPACING.lg },
  // De balk is doorschijnend; zo valt er geen sneeuw achter de tekst.
  solid: { borderRadius: RADIUS.pill, backgroundColor: KERST.winter.sky },
  hill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  snow: { gap: SPACING.sm, paddingTop: SPACING.xs, paddingHorizontal: SPACING.lg, paddingBottom: SPACING.sm },
  actions: { gap: SPACING.md + 2, paddingHorizontal: SPACING.lg, paddingTop: SPACING.md },
  page: { width: STEP, alignItems: 'center', justifyContent: 'flex-end' },
  neighbour: { opacity: 0.35 },
  under: { position: 'absolute', bottom: 0 },
  growing: { alignItems: 'center', justifyContent: 'flex-end' },
  time: { alignItems: 'center' },
  big: { fontFamily: FONTS.bold, fontSize: 52, lineHeight: 58, letterSpacing: -2, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  sub: { ...TYPE.body, fontSize: 16, color: COLORS.body, textAlign: 'center' },
  had: { ...TYPE.small, fontSize: 12, color: COLORS.muted },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    maxWidth: '100%',
    minHeight: 44,
    paddingLeft: 18,
    paddingRight: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  pillText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  pillCount: { ...TYPE.small, color: COLORS.body },
  landmark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: SPACING.sm,
    borderRadius: 18,
    backgroundColor: COLORS.wash,
  },
  start: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 56,
    marginTop: SPACING.xs,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
  },
  startText: { fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.onSelectedAccent },
  warning: { ...TYPE.small, color: COLORS.muted, textAlign: 'center' },
  pressed: { opacity: 0.7 },

  explain: { ...TYPE.small, fontSize: 14, color: COLORS.body },
  // Op een breed scherm niet uitgerekt over de hele kolom.
  column: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  landmarkLine: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: SPACING.sm,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
  },
  landmarkText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 60 },
  flex: { flex: 1 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  rowSub: { ...TYPE.small, color: COLORS.muted },
  rowValue: { ...TYPE.body, color: COLORS.body },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  tile: {
    height: 172,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    paddingHorizontal: 6,
    paddingBottom: 10,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: COLORS.surface,
    backgroundColor: COLORS.surface,
  },
  tileOn: { borderColor: COLORS.selected },
  tileName: { fontFamily: FONTS.semibold, fontSize: 12.5, color: COLORS.ink, marginTop: 4 },
  tileTime: { ...TYPE.small, fontSize: 12, color: COLORS.muted },
});
