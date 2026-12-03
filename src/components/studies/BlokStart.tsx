import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import {
  STUDY_BUILDINGS,
  STUDY_COIN_MINUTES,
  STUDY_POMODOROS,
  type AppStudyMode,
  type AppStudyOverview,
  type AppStudyTask,
} from '../../api/contract';
import { buildingName, minutesOf } from '../../blokken/buildings';
import { CAN_LOCK, focusChoice, missingPermissions, setFocusChoice } from '../../focus';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { getPref, setPref } from '../../storage';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Sheet } from '../planning/PlanningSheets';
import { Button } from '../ui';
import { BuildingImage, Choices, Segments } from './blokArt';
import { CANNOT_LOCK, LockLine, lockRequired } from './BlokSlot';
import { TaskInputs } from './BlokTaken';
import { SubjectRow } from './BlokVak';
import { FocusSheet } from './FocusSheet';

/** Wat je koos om te beginnen. */
export type StartInput = {
  subject?: string;
  mode: AppStudyMode;
  building?: string;
  pomodoro?: number;
  tasks: AppStudyTask[];
};

const MODE_PREF = 'blok.mode';
const BUILDING_PREF = 'blok.building';
const POMODORO_PREF = 'blok.pomodoro';

function savedMode(): AppStudyMode {
  const mode = getPref(MODE_PREF);
  return mode === 'stopwatch' || mode === 'pomodoro' ? mode : 'timer';
}

function savedBuilding(): string {
  const key = getPref(BUILDING_PREF);
  return STUDY_BUILDINGS.some((entry) => entry.key === key) ? key! : 'cba';
}

/**
 * Kiezen wat je bouwt. Het gebouw bepaalt de tijd: een timer van 45 minuten is de
 * CBA. Bij een stopwatch kies je niets en krijg je wat je tijd waard is.
 */
export function BlokStart({
  overview,
  planningSubjects,
  busy,
  onStart,
  onSaveSubjects,
}: {
  overview: AppStudyOverview;
  planningSubjects: string[];
  busy: boolean;
  onStart: (input: StartInput, withLock: boolean) => void;
  onSaveSubjects: (subjects: string[]) => Promise<void>;
}) {
  const [mode, setMode] = useState<AppStudyMode>(savedMode);
  const [building, setBuilding] = useState(savedBuilding);
  const [pomodoro, setPomodoro] = useState(() => (getPref(POMODORO_PREF) === '1' ? 1 : 0));
  const [subject, setSubject] = useState('');
  const [tasks, setTasks] = useState<string[]>([]);
  const [choice, setChoice] = useState(focusChoice);
  const [sheet, setSheet] = useState<'start' | 'settings' | 'buildings' | null>(null);
  const required = lockRequired(overview);

  const minutes = minutesOf(building);
  const cycle = STUDY_POMODOROS[pomodoro];
  const rounds = Math.ceil(minutes / cycle.focus);
  const withLock = CAN_LOCK && choice !== 'off';

  const begin = (locked: boolean) =>
    onStart(
      {
        subject: subject.trim() || undefined,
        mode,
        ...(mode === 'stopwatch' ? {} : { building }),
        ...(mode === 'pomodoro' ? { pomodoro } : {}),
        tasks: tasks.map((text) => ({ text: text.trim(), done: false })).filter((task) => task.text),
      },
      locked,
    );

  const pickBuilding = (key: string) => {
    setBuilding(key);
    setPref(BUILDING_PREF, key);
  };

  return (
    <View style={styles.root}>
      <Segments
        value={mode}
        options={[
          { value: 'timer', label: 'Timer' },
          { value: 'stopwatch', label: 'Stopwatch' },
          { value: 'pomodoro', label: 'Pomodoro' },
        ]}
        onChange={(next) => {
          setMode(next);
          setPref(MODE_PREF, next);
        }}
      />

      <View style={styles.time}>
        <Text style={styles.big}>
          {mode === 'stopwatch' ? '0:00' : mode === 'timer' ? formatSpan(minutes * 60) : `${rounds} x ${cycle.focus} min`}
        </Text>
        <Text style={styles.sub}>
          {mode === 'stopwatch'
            ? t('Hoe langer je blijft, hoe groter het gebouw', 'The longer you stay, the bigger the building')
            : mode === 'pomodoro'
              ? `${buildingName(building)}, ${
                  withLock
                    ? t(`in de pauze van ${cycle.rest} minuten zijn je apps open`, `your apps are open in the ${cycle.rest}-minute breaks`)
                    : t(`met telkens ${cycle.rest} minuten pauze`, `with ${cycle.rest}-minute breaks`)
                }`
              : withLock
                ? `${buildingName(building)}, ${t(
                    `goed voor ${Math.floor(minutes / STUDY_COIN_MINUTES) + Math.floor(minutes / 30)} muntjes`,
                    `worth ${Math.floor(minutes / STUDY_COIN_MINUTES) + Math.floor(minutes / 30)} coins`,
                  )}`
                : buildingName(building)}
        </Text>
      </View>

      {mode === 'pomodoro' ? (
        <View style={styles.centered}>
          <Choices
            value={pomodoro}
            options={STUDY_POMODOROS.map((entry, index) => ({ value: index, label: `${entry.focus} / ${entry.rest}` }))}
            onChange={(next) => {
              setPomodoro(next);
              setPref(POMODORO_PREF, String(next));
            }}
          />
        </View>
      ) : null}

      {mode === 'stopwatch' ? null : (
        <View style={styles.pick}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.strip}
            contentContainerStyle={styles.stripRow}
          >
            {STUDY_BUILDINGS.map((entry) => (
              <BuildingTile
                key={entry.key}
                building={entry.key}
                width={116}
                active={entry.key === building}
                onPress={() => pickBuilding(entry.key)}
              />
            ))}
          </ScrollView>
          <Pressable accessibilityRole="button" onPress={() => setSheet('buildings')} style={styles.all} hitSlop={6}>
            <Text style={styles.allText}>{t('Alle gebouwen', 'All buildings')}</Text>
            <ChevronRight color={COLORS.muted} size={16} />
          </Pressable>
        </View>
      )}

      <SubjectRow
        value={subject}
        onChange={setSubject}
        subjects={overview.subjects}
        fromPlanning={planningSubjects}
        onSave={onSaveSubjects}
      />
      <TaskInputs tasks={tasks} onChange={setTasks} />

      {CAN_LOCK ? (
        <LockLine
          locked={withLock}
          text={
            withLock
              ? t('Je andere apps gaan op slot', 'Your other apps will be locked')
              : required
                ? t('Zonder slot: geen muntjes, en niet in de ranglijst', 'Without the lock: no coins, and not on the leaderboard')
                : t('Zonder slot: geen muntjes', 'Without the lock: no coins')
          }
          onPress={() => setSheet('settings')}
        />
      ) : (
        <Text style={styles.hint}>{required ? CANNOT_LOCK : t('Muntjes verdien je in een versie van de app met het slot.', 'You earn coins in a version of the app with the lock.')}</Text>
      )}

      <Button
        label={t('Beginnen met bouwen', 'Start building')}
        busy={busy}
        onPress={() => {
          if (!withLock) begin(false);
          else if (choice === 'on' && missingPermissions().length === 0) begin(true);
          else setSheet('start');
        }}
      />

      {sheet === 'start' || sheet === 'settings' ? (
        <FocusSheet
          starting={sheet === 'start'}
          onClose={() => setSheet(null)}
          onChoose={(locked) => {
            const next = locked ? 'on' : 'off';
            setFocusChoice(next);
            setChoice(next);
            setSheet(null);
            if (sheet === 'start') begin(locked);
          }}
        />
      ) : null}
      {sheet === 'buildings' ? (
        <BuildingsSheet
          value={building}
          onPick={(key) => {
            pickBuilding(key);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </View>
  );
}

function BuildingTile({
  building,
  width,
  active,
  onPress,
}: {
  building: string;
  width: number;
  active: boolean;
  onPress: () => void;
}) {
  const time = formatSpan(minutesOf(building) * 60);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      accessibilityLabel={`${buildingName(building)}, ${time}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { width }, active && styles.tileOn, pressed && styles.pressed]}
    >
      <BuildingImage building={building} width={width - 18} />
      <Text style={styles.tileName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
        {buildingName(building)}
      </Text>
      <Text style={styles.tileTime}>{time}</Text>
    </Pressable>
  );
}

function BuildingsSheet({ value, onPick, onClose }: { value: string; onPick: (key: string) => void; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const tile = Math.floor((Math.min(width, 560) - SPACING.lg * 2 - SPACING.sm * 2) / 3);
  return (
    <Sheet visible title={t('Wat bouw je?', 'What will you build?')} onClose={onClose}>
      <View style={styles.grid}>
        {STUDY_BUILDINGS.map((entry) => (
          <BuildingTile
            key={entry.key}
            building={entry.key}
            width={tile}
            active={entry.key === value}
            onPress={() => onPick(entry.key)}
          />
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.lg },
  time: { alignItems: 'center', gap: 2 },
  big: { fontFamily: FONTS.bold, fontSize: 48, lineHeight: 54, letterSpacing: -1.8, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  sub: { ...TYPE.small, fontSize: 14, color: COLORS.body, textAlign: 'center' },
  centered: { alignItems: 'center' },
  pick: { gap: SPACING.xs },
  // Tot tegen de rand, zodat je ziet dat er nog meer gebouwen zijn.
  strip: { marginHorizontal: -SPACING.lg, flexGrow: 0 },
  stripRow: { paddingHorizontal: SPACING.lg, paddingTop: 4, paddingBottom: 18, gap: 10, alignItems: 'flex-end' },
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
    ...CARD_SHADOW,
  },
  tileOn: { borderColor: COLORS.selected },
  pressed: { opacity: 0.7 },
  tileName: { fontFamily: FONTS.semibold, fontSize: 12.5, color: COLORS.ink, marginTop: 4 },
  tileTime: { ...TYPE.small, fontSize: 12, color: COLORS.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  all: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 2, minHeight: 32, borderRadius: RADIUS.pill },
  allText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
});
