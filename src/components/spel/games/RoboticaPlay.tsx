import * as Haptics from 'expo-haptics';
import { ArrowLeft, ArrowRight, Flag, FlipHorizontal2, Grab, Locate, MapPin, MoveHorizontal, Play, RotateCcw, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../../../i18n';
import { PLAY_TEXT, type PlayKind, type PlayRound } from '../../../spel/robotica';
import { FONTS, PIXEL, PLAY } from '../../../theme/tokens';
import { useScreenDrag } from '../ScreenDrag';
import { Key } from '../wereld/Key';
import { useKeyHeight } from '../wereld/Stage';
import { LAB_KEY, LAB_KEY_MAIN, LabChip, LabFrame } from './RoboticaFrame';
import { SCENE_W } from './RoboticaParts';
import {
  BALANCE_SCALE,
  BalanceScene,
  BalanceStrip,
  BeliefStrip,
  cellAt,
  JointStrip,
  LocalizeScene,
  ReachScene,
  useBalanceGame,
  useLocalizeGame,
  useReachGame,
} from './RoboticaPlayScenes';
import { Verdict } from './RoboticaVerdict';

/**
 * De doe-rondes van Robotdokter: hier ben je zelf de robot. De tekeningen en de
 * spellogica staan in `RoboticaPlayScenes.tsx`, gedeeld met de werkbank; hier staan
 * de knoppen, het slepen en de trillingen.
 */

type Props = { round: PlayRound; hud: ReactNode; last: boolean; onScore: (points: number) => void; onNext: () => void };

const ICONS: Record<PlayKind, LucideIcon> = { localize: Locate, reach: Grab, balance: MoveHorizontal };
const TILES: Record<PlayKind, string> = { localize: PIXEL.tiles.sand, reach: PIXEL.tiles.sky, balance: PIXEL.tiles.lilac };

export function PlayRoundView(props: Props) {
  if (props.round.kind === 'localize') return <LocalizeRoundView {...props} />;
  if (props.round.kind === 'reach') return <ReachRoundView {...props} />;
  return <BalanceRoundView {...props} />;
}

/** Het kader van elke doe-ronde: het beeld met zijn etiket, de uitleg eronder, dan de knoppen. */
function Frame({
  kind,
  hud,
  scene,
  verdict,
  done,
  children,
}: {
  kind: PlayKind;
  hud: ReactNode;
  scene: (width: number, stripH: number) => ReactNode;
  verdict: ReactNode;
  done: boolean;
  children: ReactNode;
}) {
  const text = PLAY_TEXT[kind];
  const Icon = ICONS[kind];
  return (
    <LabFrame hud={hud} tile={TILES[kind]} chip={<LabChip icon={<Icon size={14} color={PLAY.accent} strokeWidth={2.5} />}>{text.chip}</LabChip>} scene={scene} maxStrip={kind === 'reach' ? 78 : undefined}>
      <View style={styles.text}>
        <Text style={styles.title}>{text.title}</Text>
        <Text style={styles.task} accessibilityLiveRegion="polite">
          {done ? text.note : text.task}
        </Text>
      </View>
      {done ? verdict : children}
    </LabFrame>
  );
}

/** Een knop onder het beeld: geel voor wat je nu moet doen, wit voor de rest. */
function Button({
  label,
  icon: Icon,
  onPress,
  primary = false,
  disabled = false,
  wide = false,
  hint,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  wide?: boolean;
  hint?: string;
}) {
  const height = useKeyHeight(68, 56);
  return (
    <Key label={label} hint={hint} tone={primary ? LAB_KEY_MAIN : LAB_KEY} height={height} disabled={disabled} onPress={onPress} style={[wide ? styles.buttonWide : styles.button, disabled && styles.buttonDisabled]}>
      <View style={styles.buttonRow}>
        <Icon size={20} color={PIXEL.navy} strokeWidth={2.6} />
        <Text style={styles.buttonText} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Key>
  );
}

/** Roept `effect` op telkens `value` verandert, niet bij het begin. Voor trillingen. */
function useOnChange<T>(value: T, effect: (value: T, previous: T) => void) {
  const previous = useRef(value);
  const callback = useRef(effect);
  useEffect(() => {
    callback.current = effect;
  });
  useEffect(() => {
    if (previous.current !== value) callback.current(value, previous.current);
    previous.current = value;
  }, [value]);
}

// ═══ Waar is de robot? ══════════════════════════════════════════════════════════

function LocalizeRoundView({ round, hud, last, onScore, onNext }: Props) {
  const game = useLocalizeGame(round.seed);
  const [gained, setGained] = useState(0);

  const step = (direction: -1 | 1) => {
    if (game.step(direction)) void Haptics.selectionAsync();
  };
  const confirm = () => {
    const points = game.confirm();
    if (points === null) return;
    setGained(points);
    onScore(points);
    void Haptics.notificationAsync(points > 0 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  };

  return (
    <Frame
      kind="localize"
      hud={hud}
      done={game.done}
      scene={(width, stripH) => (
        <View>
          <Pressable
            accessibilityRole="adjustable"
            accessibilityLabel={t('De gang: tik op een vak om te kiezen waar de robot staat', 'The corridor: tap a cell to choose where the robot is')}
            disabled={game.done}
            onPress={(event) => {
              const cell = cellAt((event.nativeEvent.locationX * SCENE_W) / width);
              if (cell === null) return;
              void Haptics.selectionAsync();
              game.select(cell === game.selected ? null : cell);
            }}
          >
            <LocalizeScene
              doors={game.level.doors}
              shown={game.shown}
              flash={game.flash}
              reading={game.reading}
              selected={game.selected}
              truth={game.truth}
              revealT={game.revealT}
              width={width}
            />
          </Pressable>
          <BeliefStrip shown={game.shown} selected={game.selected} truth={game.truth} revealed={game.done} width={width} height={stripH} />
        </View>
      )}
      verdict={
        game.done ? (
          <Verdict good={game.correct} points={game.correct ? gained : null} last={last} onNext={onNext} width={320} title={game.correct ? PLAY_TEXT.localize.good : PLAY_TEXT.localize.bad} inline />
        ) : null
      }
    >
      <View style={styles.row}>
        <Button label={t('Links', 'Left')} icon={ArrowLeft} onPress={() => step(-1)} disabled={game.done || game.movesLeft === 0 || game.busy} />
        <Text style={styles.counter} accessibilityLiveRegion="polite">
          {game.movesLeft === 1 ? t('nog 1 stap', '1 move left') : t(`nog ${game.movesLeft} stappen`, `${game.movesLeft} moves left`)}
        </Text>
        <Button label={t('Rechts', 'Right')} icon={ArrowRight} onPress={() => step(1)} disabled={game.done || game.movesLeft === 0 || game.busy} />
      </View>
      <Button
        label={game.selected === null ? t('Tik aan waar hij staat', 'Tap where it is') : t('Hier staat hij', 'It is here')}
        icon={MapPin}
        onPress={confirm}
        primary
        wide
        disabled={game.done || game.selected === null}
      />
    </Frame>
  );
}

// ═══ Breng het blok ═════════════════════════════════════════════════════════════

function ReachRoundView({ round, hud, last, onScore, onNext }: Props) {
  const game = useReachGame(round.seed);
  const [gained, setGained] = useState<number | null>(null);
  // Het beeld meldt hoe breed het getekend is: een veeg rekent in eenheden van het beeld.
  const drawn = useRef(SCENE_W);
  const finger = (event: { nativeEvent: { pageX: number; pageY: number } }) => {
    const scale = SCENE_W / drawn.current;
    return { x: event.nativeEvent.pageX * scale, y: event.nativeEvent.pageY * scale };
  };

  // Slepen kan over het hele scherm, niet enkel over het beeld: de arm volgt het verschil.
  useScreenDrag({
    active: () => !game.done,
    start: (event) => game.dragStart(finger(event)),
    move: (event) => game.dragMove(finger(event)),
    end: game.dragEnd,
  });

  useOnChange(game.bumps, (bumps, before) => {
    if (bumps > before) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  });
  useOnChange(game.carrying, (carrying) => {
    if (carrying && !game.shown) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  });
  useOnChange(game.done, (done) => {
    if (!done) return;
    const points = game.delivered ? game.points() : 0;
    setGained(points);
    onScore(points);
    void Haptics.notificationAsync(game.delivered ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  });

  return (
    <Frame
      kind="reach"
      hud={hud}
      done={game.done}
      scene={(width, stripH) => (
        <View>
          <View
            onLayout={(event) => {
              drawn.current = event.nativeEvent.layout.width;
            }}
            accessibilityLabel={t('De arm: sleep om de grijper te bewegen', 'The arm: drag to move the gripper')}
            onStartShouldSetResponder={() => !game.done}
            onMoveShouldSetResponder={() => !game.done}
            onResponderTerminationRequest={() => false}
            onResponderGrant={(event) => game.dragStart(finger(event))}
            onResponderMove={(event) => game.dragMove(finger(event))}
            onResponderRelease={game.dragEnd}
            onResponderTerminate={game.dragEnd}
          >
            <ReachScene
              level={game.level}
              pose={game.pose}
              carrying={game.carrying}
              grip={game.grip}
              hit={game.hit}
              dropT={game.dropT}
              hint={game.hint}
              time={game.time}
              width={width}
            />
          </View>
          <JointStrip pose={game.pose} elapsed={game.elapsed} bumps={game.bumps} width={width} height={stripH} />
        </View>
      )}
      verdict={
        game.done ? (
          <Verdict
            good={game.delivered}
            points={game.delivered ? gained : null}
            last={last}
            onNext={onNext}
            width={320}
            title={game.delivered ? PLAY_TEXT.reach.good : PLAY_TEXT.reach.bad}
            inline
          />
        ) : null
      }
    >
      <View style={styles.row}>
        <Button
          label={t('Klap om', 'Flip')}
          icon={FlipHorizontal2}
          hint={t('Zet de elleboog aan de andere kant, met de grijper op dezelfde plaats', 'Moves the elbow to the other side, with the gripper in the same place')}
          onPress={() => {
            if (game.flip()) void Haptics.selectionAsync();
          }}
          primary
          wide
          disabled={game.done || game.flipping}
        />
        <Button label={t('Opgeven', 'Give up')} icon={Flag} onPress={game.giveUp} disabled={game.done} />
      </View>
    </Frame>
  );
}

// ═══ Wees zelf de regelaar ══════════════════════════════════════════════════════

function BalanceRoundView({ round, hud, last, onScore, onNext }: Props) {
  const game = useBalanceGame(round.seed);
  const [gained, setGained] = useState(0);
  const start = useRef(0);
  const drawn = useRef(SCENE_W);
  const meters = (pageX: number) => ((pageX - start.current) * (SCENE_W / drawn.current)) / BALANCE_SCALE;
  const done = game.phase === 'done';
  const survived = done && game.state.fellAt === null;

  useOnChange(game.phase, (phase) => {
    if (phase === 'run') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (phase === 'retry') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    if (phase !== 'done') return;
    const points = game.points();
    setGained(points);
    onScore(points);
    void Haptics.notificationAsync(points > 0 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  });
  // Een tikje bij elke windstoot, zodat je hem ook voelt.
  const gusts = game.phase === 'run' ? game.level.pushes.filter((push) => push.at <= game.state.time).length : 0;
  useOnChange(gusts, (count, before) => {
    if (count > before) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  });

  const drag = {
    onStartShouldSetResponder: () => game.phase === 'run' || game.phase === 'countdown',
    onMoveShouldSetResponder: () => game.phase === 'run' || game.phase === 'countdown',
    onResponderTerminationRequest: () => false,
    onResponderGrant: (event: { nativeEvent: { pageX: number } }) => {
      start.current = event.nativeEvent.pageX;
      game.dragStart();
    },
    onResponderMove: (event: { nativeEvent: { pageX: number } }) => game.dragMove(meters(event.nativeEvent.pageX)),
  };
  // Ook over de rest van het scherm: de kar volgt het verschil, dus waar je begint, maakt niet uit.
  useScreenDrag({ active: drag.onStartShouldSetResponder, start: drag.onResponderGrant, move: drag.onResponderMove });

  const k = game.replayK;
  const sample = (series: number[]) => series[Math.min(series.length - 1, k ?? 0)] ?? 0;
  const replaying = done && k !== null;

  return (
    <Frame
      kind="balance"
      hud={hud}
      done={done}
      scene={(width, stripH) => (
        <View
          {...drag}
          onLayout={(event) => {
            drawn.current = event.nativeEvent.layout.width;
          }}
        >
          <BalanceScene
            level={game.level}
            x={replaying ? sample(game.trace.x) : game.state.x}
            theta={replaying ? sample(game.trace.theta) : game.state.theta}
            effort={replaying ? 0 : game.state.effort}
            fell={replaying ? game.state.fellAt !== null && k >= game.trace.theta.length - 1 : game.state.fellAt !== null}
            ghost={replaying ? { x: sample(game.ghost.x), theta: sample(game.ghost.theta) } : null}
            runTime={replaying ? k / 30 : game.phase === 'run' ? game.state.time : null}
            countdown={game.countdown}
            remaining={game.remaining}
            held={game.phase === 'ready' || game.phase === 'countdown'}
            width={width}
          />
          <BalanceStrip trace={game.trace.theta} ghost={game.ghost.theta} showGhost={done} cursor={k} width={width} height={stripH} />
        </View>
      )}
      verdict={
        done ? (
          <Verdict good={survived} points={survived ? gained : null} last={last} onNext={onNext} width={320} title={survived ? PLAY_TEXT.balance.good : PLAY_TEXT.balance.bad} inline />
        ) : null
      }
    >
      {game.phase === 'ready' || game.phase === 'retry' ? (
        <View style={styles.column}>
          {game.phase === 'retry' ? (
            <Text style={styles.counter} accessibilityLiveRegion="polite">
              {t('Omgevallen. Je hebt nog één poging.', 'It fell. You have one more try.')}
            </Text>
          ) : null}
          <Button
            label={game.phase === 'retry' ? t('Nog een keer', 'Try again') : t('Begin', 'Start')}
            icon={game.phase === 'retry' ? RotateCcw : Play}
            onPress={game.begin}
            primary
            wide
          />
        </View>
      ) : done ? null : (
        <View style={styles.pad} {...drag} accessibilityLabel={t('Sleep hier om de kar te bewegen', 'Drag here to move the cart')}>
          <MoveHorizontal size={22} color={PLAY.accent} strokeWidth={2.5} />
          <Text style={styles.padText}>{game.countdown !== null ? t('Klaar...', 'Ready...') : t('Sleep waar je wil op het scherm', 'Drag anywhere on the screen')}</Text>
        </View>
      )}
    </Frame>
  );
}

const styles = StyleSheet.create({
  text: { gap: 3, minHeight: 84 },
  title: { fontFamily: FONTS.bold, fontSize: 16, color: '#FFFFFF' },
  task: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 19, color: '#D5DCEC' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  column: { gap: 8 },
  counter: { flex: 1, textAlign: 'center', fontFamily: FONTS.semibold, fontSize: 14.5, color: '#FFFFFF' },
  button: { minWidth: 116 },
  buttonWide: { flexGrow: 1 },
  buttonDisabled: { opacity: 0.45 },
  buttonRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6 },
  buttonText: { fontFamily: FONTS.bold, fontSize: 16, color: PIXEL.navy },
  pad: {
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: PLAY.accent,
    backgroundColor: '#0E1836',
  },
  padText: { fontFamily: FONTS.semibold, fontSize: 15, color: '#FFFFFF' },
});
