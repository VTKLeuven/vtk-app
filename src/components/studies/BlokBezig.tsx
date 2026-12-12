import { ChevronDown, Lock, LockOpen, Pause, Play, SkipForward, Square } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyOverview, AppStudySession, AppStudyTask } from '../../api/contract';
import { buildingName } from '../../blokken/buildings';
import { liveBuild, nextBuilding, type LiveBuild } from '../../blokken/clock';
import { isNight } from '../../blokken/daylight';
import { themeToday } from '../../blokken/kerst';
import { CAN_LOCK, missingPermissions, setFocusChoice } from '../../focus';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { IS_DARK, IS_NAVY } from '../../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { CardList } from '../ui';
import { BuildingImage } from './blokArt';
import { CANNOT_LOCK, LockLine, lockRequired } from './BlokSlot';
import { TaskList } from './BlokTaken';
import { FocusSheet } from './FocusSheet';

/** "54:12", en "1:04:12" boven het uur. */
export function shortClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const pad = (value: number) => String(value).padStart(2, '0');
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor(safe / 60) % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(safe % 60)}` : `${minutes}:${pad(safe % 60)}`;
}

/**
 * De werf: je gebouw in aanbouw op het vlak onder de kop, met de klok eronder. Na
 * zonsondergang is het vlak donker en branden de lichten.
 */
export function BlokBezig({
  overview,
  session,
  elapsed,
  busy,
  onLock,
  onPause,
  onSkipBreak,
  onStop,
  onTasks,
  footer,
}: {
  overview: AppStudyOverview;
  session: AppStudySession;
  /** Seconden sinds het laatste antwoord van de server. */
  elapsed: number;
  busy: boolean;
  onLock: () => void;
  onPause: () => void;
  onSkipBreak: () => void;
  onStop: () => void;
  onTasks: (buildId: string, tasks: AppStudyTask[]) => void;
  /** Je groep, als rij onder je taken. */
  footer?: React.ReactNode;
}) {
  const [focusSheet, setFocusSheet] = useState(false);
  const [showTasks, setShowTasks] = useState(false);
  const tasks = session.build?.tasks ?? [];
  const night = isNight();
  const live = liveBuild(session, elapsed);
  const required = lockRequired(overview);
  const resting = Boolean(live?.pomodoro?.resting) && !session.paused;
  // In het navy thema is het vlak altijd navy, zodat het één geheel is met de kop.
  const dark = night || IS_DARK || IS_NAVY;
  const { big, line } = clockText(session, live, elapsed);

  const stop = () => {
    const unfinished = live && session.build?.targetSeconds && !live.finished && live.seconds >= 300;
    if (!unfinished) return onStop();
    Alert.alert(
      t('Stoppen?', 'Stop?'),
      t(
        'Het gebouw is nog niet af, en afmaken kan daarna niet meer: de werf stort in. Je tijd telt gewoon.',
        'The building is not finished, and you cannot finish it afterwards: the site collapses. Your time still counts.',
      ),
      [
        { text: t('Verder bouwen', 'Keep building'), style: 'cancel' },
        { text: t('Stoppen', 'Stop'), style: 'destructive', onPress: onStop },
      ],
    );
  };

  return (
    <View>
      {live ? (
        <View style={[styles.site, dark && styles.siteDark]}>
          <BuildingImage
            building={live.building}
            progress={live.progress}
            look={{ theme: themeToday(overview.theme), night }}
            width={220}
            crane
            label={
              live.progress < 1
                ? t(`${buildingName(live.building)} in aanbouw`, `${buildingName(live.building)} under construction`)
                : buildingName(live.building)
            }
          />
        </View>
      ) : null}

      <View style={styles.body}>
        <View style={styles.time}>
          <Text style={styles.clock} accessibilityRole="timer" numberOfLines={1} adjustsFontSizeToFit>
            {big}
          </Text>
          <View style={styles.lineRow}>
            {session.locked ? (
              session.paused || resting ? (
                <LockOpen color={COLORS.body} size={16} accessibilityLabel={t('Je apps zijn open', 'Your apps are open')} />
              ) : (
                <Lock color={COLORS.body} size={16} accessibilityLabel={t('Je andere apps staan op slot', 'Your other apps are locked')} />
              )
            ) : null}
            <Text style={styles.line}>{line}</Text>
          </View>
        </View>

        {session.locked ? null : CAN_LOCK && !session.paused ? (
          <LockLine
            locked={false}
            text={
              required
                ? t('Zet je apps op slot voor de ranglijst', 'Lock your apps for the leaderboard')
                : t('Zet je apps op slot voor bakstenen', 'Lock your apps for bricks')
            }
            onPress={() => (missingPermissions().length === 0 ? onLock() : setFocusSheet(true))}
          />
        ) : required && !CAN_LOCK ? (
          <Text style={styles.hint}>{CANNOT_LOCK}</Text>
        ) : null}

        <View style={styles.controls}>
          {resting ? (
            <Control label={t('Pauze overslaan', 'Skip break')} icon={SkipForward} disabled={busy} onPress={onSkipBreak} />
          ) : (
            <Control
              label={session.paused ? t('Hervatten', 'Resume') : t('Pauze', 'Pause')}
              icon={session.paused ? Play : Pause}
              disabled={busy}
              onPress={onPause}
            />
          )}
          <Control label={t('Stoppen', 'Stop')} icon={Square} primary disabled={busy} onPress={stop} />
        </View>

        <CardList>
          {tasks.length > 0 ? (
            <View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showTasks }}
                onPress={() => setShowTasks((current) => !current)}
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <Text style={styles.rowTitle}>{t('Taken', 'Tasks')}</Text>
                <Text style={styles.rowValue}>
                  {t(`${tasks.filter((task) => task.done).length} van ${tasks.length}`, `${tasks.filter((task) => task.done).length} of ${tasks.length}`)}
                </Text>
                <View style={showTasks ? styles.flipped : null}>
                  <ChevronDown color={COLORS.muted} size={18} />
                </View>
              </Pressable>
              {showTasks ? <TaskList tasks={tasks} onChange={(next) => onTasks(session.build!.id, next)} /> : null}
            </View>
          ) : null}
          {footer}
        </CardList>
      </View>

      {focusSheet ? (
        <FocusSheet
          onClose={() => setFocusSheet(false)}
          onChoose={(locked) => {
            setFocusChoice(locked ? 'on' : 'off');
            setFocusSheet(false);
            if (locked) onLock();
          }}
        />
      ) : null}
    </View>
  );
}

function clockText(session: AppStudySession, live: LiveBuild | null, elapsed: number): { big: string; line: string } {
  const at = session.subject ? t(`, aan ${session.subject}`, `, on ${session.subject}`) : '';
  if (!live || !session.build) {
    return { big: shortClock(session.seconds + (session.paused ? 0 : elapsed)), line: session.subject ?? t('Bezig', 'Busy') };
  }
  const target = session.build.targetSeconds;
  const paused = session.paused ? t('Gepauzeerd. ', 'Paused. ') : '';

  if (target === null) {
    const next = nextBuilding(live.seconds);
    const left = next ? Math.ceil((next.minutes * 60 - live.seconds) / 60) : 0;
    return {
      big: shortClock(live.seconds),
      line:
        paused +
        (next
          ? t(`Nog ${left} min tot je ${live.finished ? 'volgende' : 'eerste'} gebouw${at}`, `${left} min to your ${live.finished ? 'next' : 'first'} building${at}`)
          : t(`Groter wordt het niet${at}`, `It does not get bigger${at}`)),
    };
  }
  if (live.finished) {
    return {
      big: shortClock(live.seconds),
      line: paused + t(`Het gebouw is af. Je tijd telt verder tot je stopt${at}`, `The building is finished. Your time counts until you stop${at}`),
    };
  }
  if (live.pomodoro) {
    const { resting, secondsLeft, round, rounds } = live.pomodoro;
    return {
      big: shortClock(secondsLeft),
      line:
        paused +
        (resting
          ? t(`Pauze, daarna ronde ${round + 1} van ${rounds}`, `Break, then round ${round + 1} of ${rounds}`)
          : t(`Ronde ${round} van ${rounds}${at}`, `Round ${round} of ${rounds}${at}`)),
    };
  }
  return {
    big: shortClock(target - live.seconds),
    line: paused + t(`nog te gaan van ${formatSpan(target)}${at}`, `to go of ${formatSpan(target)}${at}`),
  };
}

function Control({
  label,
  icon: Icon,
  primary = false,
  disabled,
  onPress,
}: {
  label: string;
  icon: typeof Pause;
  primary?: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.control, primary && styles.controlPrimary, (pressed || disabled) && styles.pressed]}
    >
      <Icon color={primary ? COLORS.onSelectedAccent : COLORS.strong} size={17} />
      <Text style={[styles.controlLabel, primary && styles.controlLabelPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Schuift onder de ronde hoeken van de kop door, zodat het in het lichte thema
  // één geel vlak is.
  site: {
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: -32,
    paddingTop: 32 + SPACING.md,
    paddingBottom: SPACING.xl,
    backgroundColor: COLORS.yellow,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  siteDark: { backgroundColor: COLORS.band },
  body: { padding: SPACING.lg, gap: SPACING.md },
  time: { alignItems: 'center' },
  clock: {
    fontFamily: FONTS.bold,
    fontSize: 68,
    lineHeight: 76,
    letterSpacing: -2.6,
    color: COLORS.strong,
    fontVariant: ['tabular-nums'],
  },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { ...TYPE.body, flexShrink: 1, color: COLORS.body, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  rowValue: { ...TYPE.body, color: COLORS.body },
  flipped: { transform: [{ rotate: '180deg' }] },
  hint: { ...TYPE.small, color: COLORS.muted, textAlign: 'center' },
  controls: { flexDirection: 'row', gap: SPACING.md },
  control: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 50,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  controlPrimary: { backgroundColor: COLORS.selected },
  controlLabel: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  controlLabelPrimary: { color: COLORS.onSelectedAccent },
  pressed: { opacity: 0.65 },
});
