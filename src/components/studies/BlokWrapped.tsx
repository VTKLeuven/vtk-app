import { Image } from 'expo-image';
import { ChevronRight, X } from 'lucide-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Alert, AppState, Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppStudyWrapped, AppStudyWrappedReady } from '../../api/contract';
import { fetchStudyWrapped } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { pngUri } from '../../avatar/png';
import { useFigureImage } from '../../avatar/render';
import { buildingName } from '../../blokken/buildings';
import { buildingSprite, lookAt, type Sprite } from '../../blokken/sprites';
import { birdPicture } from '../../blokken/wrapped/birds';
import { planCity } from '../../blokken/wrapped/city';
import { forgetRasters } from '../../blokken/wrapped/decode';
import { CITY, EAGER, filmSteps, HILL, posterSteps, QUIET, runSteps, STARS } from '../../blokken/wrapped/film';
import { textWidth } from '../../blokken/wrapped/raster';
import { DAY_HOURS, dropFrom, easeInOut, easeOut, hop, land, LIGHT_FROM, ramp, SKY, skyAt, SWEEP, towerFrom } from '../../blokken/wrapped/motion';
import {
  brickLabel,
  builtLabel,
  cardsOf,
  cityMoment,
  dayLabel,
  daysLabel,
  DUSK_MS,
  hoursLabel,
  isOf,
  longestBuilding,
  oneAtATime,
  peakHour,
  periodLabel,
  rhythmText,
  WALL_COLUMNS,
  wallOf,
  type Words,
} from '../../blokken/wrapped/story';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { keepMadeFile, type MadeFile } from '../../savePhoto';
import { getPref, setPref } from '../../storage';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING, TYPE, WRAPPED } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { BuildingImage } from './blokArt';

/**
 * Blok Wrapped (28 december 2026): na je laatste examen je blok als verhaal over het hele scherm.
 * Tik rechts voor verder, links voor terug, houd ingedrukt om stil te zetten en veeg omlaag om te
 * sluiten. De cijfers komen
 * van de server; wat er verteld wordt en wanneer elk gebouw verschijnt, staat in
 * `src/blokken/wrapped/`, dat Burgieclan ook gebruikt.
 *
 * Alles beweegt op een klok (`time`, hoelang de kaart al staat): zie `motion.ts`.
 */

const WORDS: Words = { t, span: formatSpan, buildingName };
const SKIES = [WRAPPED.dawn, WRAPPED.day, WRAPPED.noon, WRAPPED.dusk, WRAPPED.night];
const SKY_STOPS = SKIES.map((_, index) => index);
/** Zo hoog is het vel waarop alles getekend is, bij 360 breed; een hogere telefoon krijgt meer lucht. */
const SHEET = { w: 360, h: 640 };
/** Breder dan dit wordt het verhaal een staand vlak in het midden. */
const WIDE_FROM = 0.72;
/** Langer dan dit drukken is stilzetten en geen tik. */
const HOLD_MS = 220;
/** De tweede tik van een dubbele tik op de ingang valt op het verhaal: die telt niet. */
const DEAF_MS = 450;
/** Zo ver of zo snel omlaag geveegd is sluiten. */
const CLOSE = { distance: 110, speed: 900 };
const HOME_DAYS = 7;
const SEEN = 'wrapped.seen';

type Clock = SharedValue<number>;
/** De maat van het vlak: `u` is een eenheid van het vel. */
type Stage = { w: number; h: number; u: number; top: number };

// ── De ingang ───────────────────────────────────────────────────────────────

/** Nog niet bekeken, en net klaar: dan staat ze op Home. */
export function isFreshWrapped(ready: AppStudyWrappedReady): boolean {
  return getPref(SEEN) !== ready.to && Date.now() - new Date(ready.since).getTime() < HOME_DAYS * 86_400_000;
}

/**
 * De kaart die je Wrapped opent, op Home (`onOpen`) en op Mijn Leuven. Pas wie de laatste kaart zag,
 * bekeek ze; dan gaat ze weg van Home, en het verhaal zegt die ene keer waar je ze terugvindt.
 */
export function WrappedCard({ ready, onOpen }: { ready: AppStudyWrappedReady; onOpen?: (open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [leaves, setLeaves] = useState(false);
  const show = (next: boolean) => {
    setOpen(next);
    onOpen?.(next);
  };
  const night = lookAt('gewoon', 1);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Je Blok Wrapped, ${periodLabel(WORDS, ready)}`, `Your Blok Wrapped, ${periodLabel(WORDS, ready)}`)}
        onPress={() => {
          setLeaves(onOpen !== undefined && getPref(SEEN) !== ready.to);
          show(true);
        }}
        style={({ pressed }) => [styles.entry, pressed && styles.pressed]}
      >
        <View style={styles.entryText}>
          <Text style={styles.entryTitle}>Blok Wrapped</Text>
          <View style={styles.entryRow}>
            <Text style={styles.entryLine}>{t('Bekijk je blok', 'See your exam period')}</Text>
            <ChevronRight color={WRAPPED.lightSoft} size={16} />
          </View>
        </View>
        <View style={styles.entryCity} pointerEvents="none">
          <BuildingImage building="cba" look={night} width={70} />
          <View style={styles.entryFront}>
            <BuildingImage building="hal" look={night} width={84} />
          </View>
        </View>
      </Pressable>
      {open ? <WrappedStory ready={ready} leaves={leaves} onEnd={() => setPref(SEEN, ready.to)} onClose={() => show(false)} /> : null}
    </>
  );
}

// ── Het verhaal ─────────────────────────────────────────────────────────────

type StoryProps = {
  /** Bij de laatste kaart: hierna staat ze niet meer op Home. */
  leaves: boolean;
  /** De laatste kaart staat er. */
  onEnd: () => void;
  onClose: () => void;
};

/** `example`: een verzonnen blok uit developer mode (`AppVersion.tsx`); dan komt er niets van de server. */
export function WrappedStory({ ready, example, ...story }: StoryProps & { ready: AppStudyWrappedReady; example?: AppStudyWrapped }) {
  const { onClose } = story;
  const resource = useResource<AppStudyWrapped>('studeren-wrapped', fetchStudyWrapped, `${ready.from}:${ready.to}`, !example);
  // Wat er eenmaal staat, blijft: een vers antwoord mag de cijfers niet wisselen terwijl je kijkt.
  const [shown, setShown] = useState<AppStudyWrapped | null>(example ?? null);
  const answered = resource.settled && !resource.error;
  if (!shown && resource.data && (answered || isOf(resource.data, ready))) setShown(resource.data);

  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width / height > WIDE_FROM;
  const h = wide ? Math.min(height - SPACING.xl * 2, 900) : height;
  const w = wide ? (h * 9) / 16 : width;
  const stage: Stage = { w, h, u: Math.min(w / SHEET.w, h / SHEET.h), top: wide ? 0 : insets.top };

  // Omlaag vegen sluit; een tik die een veeg werd, gaat niet ook nog naar de volgende kaart.
  const pulled = useSharedValue(0);
  const [pulling] = useState(() => ({ current: false }));
  const pull = () => {
    pulling.current = true;
  };
  // De tik zelf komt soms pas na de veeg.
  const settle = () => {
    setTimeout(() => {
      pulling.current = false;
    }, 80);
  };
  const pan = Gesture.Pan()
    .activeOffsetY(16)
    .failOffsetX([-24, 24])
    .onStart(() => runOnJS(pull)())
    .onUpdate((event) => {
      pulled.value = Math.max(0, event.translationY);
    })
    .onEnd((event) => {
      if (event.translationY > CLOSE.distance || event.velocityY > CLOSE.speed) runOnJS(onClose)();
      else pulled.value = withSpring(0, { damping: 24, stiffness: 260 });
    })
    .onFinalize(() => runOnJS(settle)());
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: pulled.value }], opacity: 1 - 0.5 * ramp(pulled.value, 0, 500) }));

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* Een modal is een eigen boom: zonder deze doet de veeg op Android niets (zie `PhotoViewer`). */}
      <GestureHandlerRootView style={styles.root}>
        <GestureDetector gesture={pan}>
          <Animated.View style={[styles.stage, { width: w, height: h }, wide && styles.framed, moved]}>
            {shown ? (
              <Story wrapped={shown} stage={stage} pulling={pulling} {...story} />
            ) : (
              <View style={styles.waiting}>
                {resource.error ? (
                  <>
                    <Text style={styles.waitingText}>{messageFor(resource.error)}</Text>
                    <PillButton label={t('Opnieuw proberen', 'Try again')} onPress={() => void resource.refresh()} />
                  </>
                ) : (
                  <ActivityIndicator color={WRAPPED.accent} accessibilityLabel={t('Je blok ophalen', 'Loading your exam period')} />
                )}
                <View style={[styles.closeAlone, { top: stage.top + SPACING.sm }]}>
                  <CloseButton onPress={onClose}>
                    <X color={WRAPPED.light} size={24} />
                  </CloseButton>
                </View>
              </View>
            )}
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

function Story({ wrapped, stage, pulling, leaves, onEnd, onClose }: StoryProps & { wrapped: AppStudyWrapped; stage: Stage; pulling: { current: boolean } }) {
  const still = useReducedMotion();
  const cards = useMemo(() => cardsOf(wrapped), [wrapped]);
  const city = useMemo(() => planCity(wrapped), [wrapped]);
  // `run` gaat omhoog bij elke stap, ook als je op dezelfde kaart uitkomt: dan begint ze opnieuw.
  const [spot, setSpot] = useState({ index: 0, run: 0 });
  const index = Math.min(spot.index, cards.length - 1);
  const [opened] = useState(() => Date.now());
  const [held, setHeld] = useState(false);
  const [away, setAway] = useState(false);
  // Wie een schermlezer gebruikt, gaat zelf verder: een kaart die wegspringt, leest niemand uit.
  const [reader, setReader] = useState(false);
  const { kind, ms } = cards[index];
  const made = useMade(wrapped, kind === 'slot');
  const buildMs = city.timeline.ms;

  const time = useSharedValue(0);
  const skyBefore = useSharedValue<number>(SKY.dawn);
  const { rhythm } = wrapped;
  // Zonder beeld van je stad bij nacht wordt het geen avond.
  const dark = made.night !== null || made.failed;
  const sky = useDerivedValue(() => (kind === 'stad' && !dark && time.value > buildMs ? SKY.day : skyAt(kind, rhythm, time.value, buildMs, DUSK_MS, skyBefore.value)));

  const go = useCallback(
    (to: number) => {
      if (to >= cards.length) return;
      cancelAnimation(time);
      // Vooraan terug is opnieuw beginnen.
      skyBefore.value = to < 0 ? SKY.dawn : sky.value;
      time.value = 0;
      setSpot(({ run }) => ({ index: Math.max(0, to), run: run + 1 }));
    },
    [cards.length, sky, skyBefore, time],
  );
  const next = useCallback(() => go(index + 1), [go, index]);
  const tap = (to: number) => {
    if (!pulling.current && Date.now() - opened > DEAF_MS) go(to);
  };

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => setAway(state !== 'active'));
    let gone = false;
    // Een browser zegt het nooit, en react-native-web antwoordt daar altijd ja.
    if (Platform.OS !== 'web') void AccessibilityInfo.isScreenReaderEnabled().then((on) => !gone && setReader(on));
    const spoken = AccessibilityInfo.addEventListener('screenReaderChanged', setReader);
    return () => {
      gone = true;
      listener.remove();
      spoken.remove();
    };
  }, []);

  // De klok. Je stad wacht met de avond tot haar beeld er is; op een trage telefoon is dat nodig.
  const until = kind === 'stad' && !dark ? buildMs : ms;
  const last = index === cards.length - 1;
  useEffect(() => {
    if (still) {
      time.value = until;
      return;
    }
    if (held || away) return;
    const left = until - time.value;
    if (left <= 0) return;
    const onward = until === ms && !last && !reader;
    time.value = withTiming(until, { duration: left, easing: Easing.linear }, (finished) => {
      if (finished && onward) runOnJS(next)();
    });
    return () => cancelAnimation(time);
  }, [spot.run, until, ms, held, away, still, last, reader, next, time]);

  useEffect(() => {
    if (last) onEnd();
    // Een keer per keer dat je er komt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last]);

  useKeys({ next, back: () => go(index - 1), close: onClose, hold: () => setHeld((value) => !value) });

  const { w, h, u, top } = stage;
  const backdrop = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(sky.value, SKY_STOPS, SKIES) }));
  const starry = useAnimatedStyle(() => ({ opacity: ramp(sky.value, 3.3, 0.7) }));
  const ink = useAnimatedStyle(() => ({ color: interpolateColor(ramp(sky.value, LIGHT_FROM - 0.2, 0.2), [0, 1], [WRAPPED.ink, WRAPPED.light]) }));
  const card: CardProps = { wrapped, stage, time, ink, still };

  return (
    <Animated.View style={[styles.fill, backdrop]}>
      <Animated.View style={[styles.fill, starry]} pointerEvents="none">
        {STARS.map((star, at) => (
          <View key={at} style={[styles.star, { left: star.x * (w / SHEET.w), top: star.y * (h / SHEET.h), width: star.size * u, height: star.size * u }]} />
        ))}
      </Animated.View>
      {kind === 'slot' ? null : <Hill stage={stage} sky={sky} />}

      <View key={index} style={styles.fill} pointerEvents="none">
        {kind === 'uren' ? <HoursCard {...card} /> : null}
        {kind === 'stuk' ? <StretchCard {...card} /> : null}
        {kind === 'ritme' ? <RhythmCard {...card} /> : null}
        {kind === 'vak' ? <SubjectCard {...card} /> : null}
        {kind === 'stad' ? <CityCard {...card} plan={city} night={made.night} /> : null}
      </View>

      {/* Links terug, rechts verder; ingedrukt houden zet alles stil. */}
      <View style={styles.zones}>
        <Zone label={t('Vorige', 'Previous')} flex={3} onPress={() => tap(index - 1)} onHold={setHeld} />
        <Zone label={t('Volgende', 'Next')} flex={7} onPress={() => tap(index + 1)} onHold={setHeld} disabled={last} />
      </View>
      {kind === 'slot' ? <ShareCard stage={stage} time={time} made={made} wrapped={wrapped} leaves={leaves} /> : null}

      <View style={[styles.chrome, { top: top + SPACING.sm }]} pointerEvents="box-none">
        <View style={styles.bars} accessible accessibilityLabel={t(`Kaart ${index + 1} van ${cards.length}`, `Card ${index + 1} of ${cards.length}`)}>
          {cards.map((entry, at) => (
            <Bar key={entry.kind} time={time} sky={sky} ms={entry.ms} state={at < index ? 'done' : at > index ? 'later' : last ? 'done' : 'now'} />
          ))}
        </View>
        <CloseButton onPress={onClose}>
          <CloseIcon sky={sky} />
        </CloseButton>
      </View>
    </Animated.View>
  );
}

/** Pijltjes, spatie en Escape in een browser. */
function useKeys(on: { next: () => void; back: () => void; close: () => void; hold: () => void }) {
  const latest = useRef(on);
  useEffect(() => {
    latest.current = on;
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const press = (event: KeyboardEvent) => {
      const { next, back, close, hold } = latest.current;
      const action = { ArrowRight: next, ArrowLeft: back, Escape: close, ' ': hold }[event.key];
      // Een spatie op een knop is een druk op die knop.
      if (!action || (event.key === ' ' && document.activeElement instanceof HTMLElement && document.activeElement.role === 'button')) return;
      event.preventDefault();
      action();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);
}

// ── Wat er rond de kaarten staat ────────────────────────────────────────────

function Zone({ label, flex, onPress, onHold, disabled }: { label: string; flex: number; onPress: () => void; onHold: (held: boolean) => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      delayLongPress={HOLD_MS}
      // Meteen stil bij het aanraken, zoals je van stories kent; een korte tik gaat daarna verder.
      onPressIn={() => onHold(true)}
      onPressOut={() => onHold(false)}
      onLongPress={() => {}}
      onPress={onPress}
      style={[{ flex }, NO_OUTLINE]}
    />
  );
}

function CloseButton({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('Sluiten', 'Close')} onPress={onPress} hitSlop={10} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
      {children}
    </Pressable>
  );
}

function CloseIcon({ sky }: { sky: SharedValue<number> }) {
  const dark = useAnimatedStyle(() => ({ opacity: 1 - ramp(sky.value, LIGHT_FROM - 0.2, 0.2) }));
  const light = useAnimatedStyle(() => ({ opacity: ramp(sky.value, LIGHT_FROM - 0.2, 0.2) }));
  return (
    <>
      <Animated.View style={dark}>
        <X color={WRAPPED.ink} size={24} />
      </Animated.View>
      <Animated.View style={[styles.over, light]}>
        <X color={WRAPPED.light} size={24} />
      </Animated.View>
    </>
  );
}

function Bar({ time, sky, ms, state }: { time: Clock; sky: SharedValue<number>; ms: number; state: 'done' | 'now' | 'later' }) {
  const paint = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(ramp(sky.value, LIGHT_FROM - 0.2, 0.2), [0, 1], [WRAPPED.ink, WRAPPED.light]) }));
  const width = useAnimatedStyle(() => ({ width: `${(state === 'done' ? 1 : state === 'later' ? 0 : ramp(time.value, 0, ms)) * 100}%` }));
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.fill, styles.barTrack, paint]} />
      <Animated.View style={[styles.barFill, paint, width]} />
    </View>
  );
}

/** Dezelfde heuvel als op het beeld dat je deelt: een stuk van een grote cirkel. */
function Hill({ stage: { w, h, u }, sky }: { stage: Stage; sky: SharedValue<number> }) {
  const half = w / 2 / u;
  const radius = ((half ** 2 + HILL.side ** 2) / (2 * HILL.side)) * u;
  const paint = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(sky.value, [2, 4], [WRAPPED.hillDay, WRAPPED.hillNight]) }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.hill, { top: h - (SHEET.h - HILL.top) * u, left: w / 2 - radius, width: radius * 2, height: radius * 2, borderRadius: radius }, paint]}
    />
  );
}

// ── De kaarten ──────────────────────────────────────────────────────────────

type InkStyle = ReturnType<typeof useAnimatedStyle>;
type CardProps = { wrapped: AppStudyWrapped; stage: Stage; time: Clock; ink: InkStyle; still: boolean };

/** Waar de tekst van een kaart begint, en waar de voeten op de heuvel staan (vanaf onder). */
const TEXT_TOP = 62;
const feet = (stage: Stage) => (SHEET.h - HILL.top - 12) * stage.u;

/** Komt op vanaf `from`: van iets lager, en van doorzichtig. */
function Rise({ time, from, children, style }: { time: Clock; from: number; children: React.ReactNode; style?: object }) {
  const rise = useAnimatedStyle(() => {
    const x = easeOut(ramp(time.value, from, 520));
    return { opacity: x, transform: [{ translateY: (1 - x) * 18 }] };
  });
  return <Animated.View style={[style, rise]}>{children}</Animated.View>;
}

const fitSize = (text: string, room: number, size: number) => Math.min(size, (size * room) / (textWidth('bold', text, size) * 1.04));

/** Boven op elke kaart: een regel, het ene grote ding, en een regel eronder. */
function Headline({ stage, time, ink, before, big, after, from = 150, lines = 1 }: { stage: Stage; time: Clock; ink: InkStyle; before: string; big: string; after?: string; from?: number; lines?: number }) {
  const { u, top, w } = stage;
  // Een woord dat niet past, wordt kleiner; `adjustsFontSizeToFit` doet dat niet in een browser.
  const size = lines === 1 ? fitSize(big, w - SPACING.xl * 2, 56 * u) : 34 * u;
  return (
    <View style={[styles.headline, { top: top + TEXT_TOP, gap: 2 * u }]}>
      <Rise time={time} from={from}>
        <Animated.Text style={[styles.before, { fontSize: 18 * u, lineHeight: 24 * u }, ink]}>{before}</Animated.Text>
      </Rise>
      <Rise time={time} from={from + 120}>
        <Animated.Text
          numberOfLines={lines}
          style={[styles.big, { fontSize: size, lineHeight: size * 1.14, letterSpacing: size * -0.03 }, ink]}
        >
          {big}
        </Animated.Text>
      </Rise>
      {after ? (
        <Rise time={time} from={from + 260}>
          <Animated.Text style={[styles.after, { fontSize: 18 * u, lineHeight: 25 * u }, ink]}>{after}</Animated.Text>
        </Rise>
      ) : null}
    </View>
  );
}

/** De klok in stappen van `step` milliseconden, voor wat React zelf moet tekenen. */
function useTick(time: Clock, step: number): number {
  const [tick, setTick] = useState(0);
  useAnimatedReaction(
    () => Math.floor(time.value / step),
    (now, before) => {
      if (now !== before) runOnJS(setTick)(now);
    },
    [step],
  );
  return tick * step;
}

/** Zo groot is een pixel van je figuur. */
const FIGURE = 1.9;

/** Je figuur op de heuvel; springt een keer op vanaf `hopAt`, en valt met `dropAt` eerst uit de lucht. */
function Figure({ wrapped, stage, time, right, hopAt, bottom, dropAt }: { wrapped: AppStudyWrapped; stage: Stage; time: Clock; right: number; hopAt: number; bottom?: number; dropAt?: number }) {
  const image = useFigureImage(wrapped.look, 'figuur', 4, 0, true);
  const { u } = stage;
  const move = useAnimatedStyle(() => {
    const fall = dropAt === undefined ? 1 : ramp(time.value, dropAt, 620);
    const jump = hop(ramp(time.value, hopAt, 420)) * 26 + hop(ramp(time.value, hopAt + 420, 300)) * 10;
    return { opacity: ramp(fall, 0, 0.25), transform: [{ translateY: -(jump + (1 - land(fall)) * 120) * u }] };
  });
  if (!image) return null;
  const scale = FIGURE * u;
  return (
    <Animated.View style={[styles.free, { right: right * u, bottom: bottom ?? feet(stage) }, move]}>
      <Image source={{ uri: image.uri }} style={{ width: image.w * scale, height: image.h * scale }} contentFit="fill" />
    </Animated.View>
  );
}

const BRICK = { w: 32, h: 22, gap: 2 };
const WALL = { from: 500, ms: 3000, fall: 520 };

/** Je uren, als een muur die steen voor steen gemetst wordt. */
function HoursCard({ wrapped, stage, time, ink }: CardProps) {
  const { u } = stage;
  const { bricks, minutes } = useMemo(() => wallOf(wrapped.seconds), [wrapped.seconds]);
  const at = useTick(time, 50);
  const share = easeOut(ramp(at, WALL.from, WALL.ms + WALL.fall));
  const seconds = share >= 1 ? wrapped.seconds : wrapped.seconds * share;
  // Tijdens het tellen in de vorm van het einde, zodat de tekst niet verspringt.
  const big = wrapped.seconds < 36000 ? formatSpan(seconds) : `${Math.floor(seconds / 3600)} ${t('uur', 'hours')}`;
  return (
    <>
      <View style={[styles.free, { left: wrapped.look ? 22 * u : stage.w / 2 - 128 * u, bottom: feet(stage) }]}>
        {Array.from({ length: bricks }, (_, brick) => (
          <Brick key={brick} brick={brick} count={bricks} time={time} u={u} />
        ))}
      </View>
      <Figure wrapped={wrapped} stage={stage} time={time} right={12} hopAt={WALL.from + WALL.ms + WALL.fall + 150} />
      <Rise time={time} from={900} style={[styles.free, { left: wrapped.look ? 24 * u : stage.w / 2 - 126 * u, bottom: feet(stage) - 30 * u }]}>
        <Text style={[styles.small, { fontSize: 13 * u, color: WRAPPED.ink }]}>{brickLabel(WORDS, minutes)}</Text>
      </Rise>
      <Headline stage={stage} time={time} ink={ink} before={t('Deze blok studeerde je', 'This exam period you studied')} big={share >= 1 ? hoursLabel(WORDS, wrapped.seconds) : big} after={`${daysLabel(WORDS, wrapped.days)}.`} />
    </>
  );
}

const Brick = memo(function Brick({ brick, count, time, u }: { brick: number; count: number; time: Clock; u: number }) {
  const row = Math.floor(brick / WALL_COLUMNS);
  const column = brick % WALL_COLUMNS;
  const from = WALL.from + (brick / Math.max(1, count)) * WALL.ms;
  const height = dropFrom((row + 1) * (BRICK.h + BRICK.gap)) * u;
  const move = useAnimatedStyle(() => {
    const x = ramp(time.value, from, WALL.fall);
    return { opacity: ramp(x, 0, 0.25), transform: [{ translateY: -(1 - land(x)) * height }] };
  });
  const width = BRICK.w * u;
  return (
    <Animated.View
      style={[
        styles.free,
        {
          left: column * (BRICK.w + BRICK.gap) * u + (row % 2 === 1 ? (BRICK.w / 2) * u : 0),
          bottom: row * (BRICK.h + BRICK.gap) * u,
          width,
          height: BRICK.h * u,
          backgroundColor: (brick * 7 + row) % 3 === 0 ? PIXEL.brick2 : PIXEL.brick,
        },
        move,
      ]}
    >
      <View style={{ height: 4 * u, backgroundColor: PIXEL.orange }} />
    </Animated.View>
  );
});

const GROW = { from: 600, ms: 2600 };

/** Je langste stuk, met wat je in die tijd kan bouwen. */
function StretchCard({ wrapped, stage, time, ink }: CardProps) {
  const { u, h, top } = stage;
  const { key, fits } = useMemo(() => longestBuilding(wrapped), [wrapped]);
  const at = useTick(time, 100);
  const share = Math.min(1, Math.max(0.05, ramp(at, GROW.from, GROW.ms)));
  const done = GROW.from + GROW.ms;
  const pop = useAnimatedStyle(() => {
    const x = hop(ramp(time.value, done, 360));
    return { transform: [{ scaleX: 1 + x * 0.05 }, { scaleY: 1 - x * 0.07 }] };
  });
  // Een toren mag de tekst niet raken: dan staat hij kleiner.
  const tall = buildingSprite(key, 1, lookAt(wrapped.theme, 0)).h;
  const width = Math.min(270 * u, ((h - feet(stage) - top - TEXT_TOP - 150 * u) / Math.max(tall, 111)) * 98);
  return (
    <>
      <Headline stage={stage} time={time} ink={ink} before={t('Je langste stuk zonder pauze', 'Your longest stretch without a break')} big={formatSpan(wrapped.longestSeconds)} />
      <Animated.View style={[styles.free, styles.bottomOrigin, { left: (stage.w - width) / 2, bottom: feet(stage) - 18 * u }, pop]}>
        <BuildingImage building={key} progress={share} look={lookAt(wrapped.theme, 0)} width={width} crane working={share < 1} />
        <Dust time={time} from={done} width={width} />
      </Animated.View>
      {fits ? (
        <Rise time={time} from={done + 150} style={[styles.caption, { bottom: feet(stage) - 48 * u }]}>
          <Text style={[styles.small, styles.centered, { fontSize: 15 * u, lineHeight: 20 * u, color: WRAPPED.ink }]}>{t(`Genoeg voor: ${buildingName(key)}`, `Enough for: ${buildingName(key)}`)}</Text>
        </Rise>
      ) : null}
    </>
  );
}

/** Een paar blokjes stof aan de voet, wanneer iets neerkomt of af is. */
function Dust({ time, from, width }: { time: Clock; from: number; width: number }) {
  return (
    <>
      {Array.from({ length: 10 }, (_, index) => (
        <Puff key={index} index={index} time={time} from={from} width={width} />
      ))}
    </>
  );
}
function Puff({ index, time, from, width }: { index: number; time: Clock; from: number; width: number }) {
  const side = index % 2 === 0 ? -1 : 1;
  const reach = width * (0.3 + 0.045 * index);
  const size = width * (0.028 + 0.006 * (index % 4));
  const move = useAnimatedStyle(() => {
    const x = easeOut(ramp(time.value, from, 900));
    return { opacity: x > 0 && x < 1 ? 0.9 * (1 - x) : 0, transform: [{ translateX: side * reach * x }, { translateY: -(index % 5) * width * 0.03 * x }] };
  });
  return <Animated.View style={[styles.puff, { left: width / 2 - size / 2, bottom: width * 0.1, width: size, height: size }, move]} />;
}

const TOWER = { w: 11, gap: 2, max: 176 };

/** Een dag van 4:00 tot 4:00: elk uur is een toren, zo hoog als je er zat. Dan blijft jouw moment staan. */
function RhythmCard({ wrapped, stage, time, ink }: CardProps) {
  const { u, w, h } = stage;
  const { hours, rhythm } = wrapped;
  const text = useMemo(() => rhythmText(WORDS, wrapped), [wrapped]);
  const most = Math.max(...hours, 1);
  const bird = useMemo(() => {
    const picture = birdPicture(rhythm);
    return picture ? { uri: pngUri(picture, 8), w: picture.w, h: picture.h } : null;
  }, [rhythm]);
  // Op de hoogste toren van zijn stuk van de dag; `peakHour` van de hele dag kan een ander zijn.
  const mine = useMemo(() => {
    const own = rhythm === 'uil' ? [22, 23, 0, 1, 2, 3] : [4, 5, 6, 7, 8];
    return rhythm === 'dag' ? peakHour(hours) : own.reduce((best, hour) => (hours[hour] > hours[best] ? hour : best), own[0]);
  }, [hours, rhythm]);
  const left = (w - 24 * (TOWER.w + TOWER.gap) * u + TOWER.gap * u) / 2;
  const spot = DAY_HOURS.indexOf(mine);
  const end = SWEEP.from + SWEEP.ms + SWEEP.back;
  const arc = 60 * u;
  const base = h - feet(stage) - 250 * u;
  const light = useAnimatedStyle(() => {
    const x = ramp(time.value, SWEEP.from, SWEEP.ms);
    return { opacity: x > 0 && x < 1 ? 1 : 0, transform: [{ translateX: left + x * (w - left * 2) - 14 * u }, { translateY: base - Math.sin(x * Math.PI) * arc }] };
  });
  const sun = useAnimatedStyle(() => ({ opacity: time.value < SWEEP.from + SWEEP.ms * 0.68 ? 1 : 0 }));
  const moon = useAnimatedStyle(() => ({ opacity: time.value < SWEEP.from + SWEEP.ms * 0.68 ? 0 : 1 }));
  const size = bird ? bird.w * 2.6 * u : 0;
  const drop = useAnimatedStyle(() => {
    const x = ramp(time.value, end - 250, 620);
    return { opacity: x > 0 ? 1 : 0, transform: [{ translateY: -(1 - land(x)) * 260 * u }] };
  });
  const intro = useAnimatedStyle(() => ({ opacity: ramp(time.value, 150, 400) * (1 - ramp(time.value, end - 300, 300)) }));
  return (
    <>
      <Animated.View style={[styles.headline, { top: stage.top + TEXT_TOP }, intro]}>
        <Animated.Text style={[styles.before, { fontSize: 18 * u, lineHeight: 24 * u }, ink]}>{t('Zo zag je dag eruit', 'This is what your day looked like')}</Animated.Text>
      </Animated.View>
      <Headline stage={stage} time={time} ink={ink} from={end} before={text.before} big={text.title} after={text.line} />
      <Animated.View style={[styles.free, styles.corner, light]}>
        <Animated.View style={[styles.free, { width: 28 * u, height: 28 * u, backgroundColor: PIXEL.yellow }, sun]} />
        <Animated.View style={[styles.free, { width: 24 * u, height: 24 * u, backgroundColor: WRAPPED.light }, moon]} />
      </Animated.View>
      {DAY_HOURS.map((hour, index) => (
        <Tower key={hour} hour={hour} height={Math.max(4, (hours[hour] / most) * TOWER.max)} left={left + index * (TOWER.w + TOWER.gap) * u} from={towerFrom(index)} mine={hour === mine} time={time} stage={stage} />
      ))}
      {[4, 10, 16, 22].map((hour) => (
        <View key={hour} style={[styles.free, { left: left + DAY_HOURS.indexOf(hour) * (TOWER.w + TOWER.gap) * u, bottom: feet(stage) - 26 * u }]}>
          <Animated.Text style={[styles.small, { fontSize: 12 * u }, ink]}>{`${hour}${t('u', 'h')}`}</Animated.Text>
        </View>
      ))}
      {bird ? (
        <Animated.View
          style={[
            styles.free,
            {
              left: Math.min(w - size - 6 * u, Math.max(6 * u, left + (spot * (TOWER.w + TOWER.gap) + TOWER.w / 2) * u - size / 2)),
              bottom: feet(stage) + Math.max(4, (hours[mine] / most) * TOWER.max) * u - 2 * u,
            },
            drop,
          ]}
        >
          <Image source={{ uri: bird.uri }} style={{ width: size, height: (size * bird.h) / bird.w }} contentFit="fill" />
        </Animated.View>
      ) : null}
    </>
  );
}

function Tower({ hour, height, left, from, mine, time, stage }: { hour: number; height: number; left: number; from: number; mine: boolean; time: Clock; stage: Stage }) {
  const { u } = stage;
  const grow = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - easeOut(ramp(time.value, from, 420))) * height * u }] }));
  // 's Avonds en 's nachts brandt er licht.
  const lit = hour >= 18 || hour < 7;
  const windows = Math.floor((height - 6) / 12);
  return (
    <View style={[styles.free, styles.clip, { left, bottom: feet(stage), width: TOWER.w * u, height: height * u }]}>
      <Animated.View style={[styles.tower, { backgroundColor: mine ? PIXEL.brick : PIXEL.slate, paddingTop: 5 * u, gap: 6 * u }, grow]}>
        {Array.from({ length: Math.max(0, windows) }, (_, row) => (
          <View key={row} style={{ width: 5 * u, height: 6 * u, backgroundColor: lit && (row * 5 + hour) % 4 !== 0 ? PIXEL.yellow : PIXEL.win }} />
        ))}
      </Animated.View>
    </View>
  );
}

const BOOKS = [
  { paint: PIXEL.blue, h: 58 },
  { paint: PIXEL.green, h: 42 },
  { paint: PIXEL.violet, h: 36 },
];

/** Het vak waar je het langst aan zat, als het onderste en dikste boek van de stapel. */
function SubjectCard({ wrapped, stage, time, ink }: CardProps) {
  const { u } = stage;
  const { subjects } = wrapped;
  const [first] = subjects;
  let below = 0;
  const piles = subjects.map((subject, index) => {
    const bottom = below;
    below += BOOKS[index].h * u;
    return { ...subject, ...BOOKS[index], bottom, width: (Math.max(0.62, subject.seconds / first.seconds) * 300 - index * 6) * u };
  });
  const landed = 500 + subjects.length * 420;
  return (
    <>
      <View style={[styles.free, { left: stage.w / 2 - 150 * u, bottom: feet(stage) }]}>
        {piles.map((book, index) => (
          <Book key={book.name} {...book} index={index} time={time} u={u} from={500 + index * 420} drop={dropFrom(below / u)} />
        ))}
      </View>
      <Figure wrapped={wrapped} stage={stage} time={time} right={(stage.w / u) / 2 - 20} hopAt={landed + 700} bottom={feet(stage) + below - 5 * u} dropAt={landed} />
      <Headline stage={stage} time={time} ink={ink} before={t('Je meeste tijd ging naar', 'Most of your time went to')} big={first.name} after={formatSpan(first.seconds)} lines={3} />
    </>
  );
}

function Book({ name, paint, h, bottom, width, index, time, u, from, drop }: { name: string; paint: string; h: number; bottom: number; width: number; index: number; time: Clock; u: number; from: number; drop: number }) {
  const move = useAnimatedStyle(() => {
    const x = ramp(time.value, from, 620);
    return { opacity: ramp(x, 0, 0.25), transform: [{ translateY: -(1 - land(x)) * drop * u }] };
  });
  return (
    <Animated.View style={[styles.free, styles.book, { left: [0, 8, 20][index] * u, bottom, width, height: h * u - 2 * u, backgroundColor: paint, paddingHorizontal: 22 * u }, move]}>
      <View style={[styles.band, { left: 8 * u, width: 5 * u }]} />
      <View style={[styles.band, { right: 8 * u, width: 5 * u }]} />
      <Text numberOfLines={index === 0 ? 2 : 1} style={[styles.spine, { fontSize: (index === 0 ? 15 : 13) * u, lineHeight: (index === 0 ? 19 : 17) * u }]}>
        {name}
      </Text>
    </Animated.View>
  );
}

/** Je stad: gebouw na gebouw, in de volgorde waarin je ze bouwde, terwijl het beeld langzaam uitzoomt. */
function CityCard({ wrapped, stage, time, ink, still, plan, night }: CardProps & { plan: ReturnType<typeof planCity>; night: MadeFile | null }) {
  const { u, w, h } = stage;
  const { timeline, places, layout } = plan;
  const at = useTick(time, 50);
  const look = useMemo(() => lookAt(wrapped.theme, 0), [wrapped.theme]);
  const moment = cityMoment(wrapped, timeline, at);
  const done = at >= timeline.ms;
  // Hetzelfde vak als op het beeld dat je deelt, zodat de nacht er precies over valt.
  const unit = w / SHEET.w;
  const box = { left: CITY.x * unit, w: CITY.w * unit, h: CITY.h * unit, top: Math.max((CITY.y / SHEET.h) * h, stage.top + TEXT_TOP + 128 * u) };
  const scale = Math.min(box.w / plan.w, box.h / plan.h);
  const size = { w: plan.w * scale, h: plan.h * scale };

  // Dicht bij je eerste gebouw beginnen, en dan achteruit.
  const zoom = Math.min(1.9, Math.max(1.2, plan.w / 420));
  const start = places.find((place) => place.turn === timeline.order[0]);
  const aside = start ? (0.5 - (start.left + 49) / plan.w) * size.w : 0;
  const camera = useAnimatedStyle(() => {
    const x = easeInOut(ramp(time.value, 0, timeline.ms));
    const z = zoom + (1 - zoom) * x;
    return { transform: [{ translateX: aside * z * (1 - x) }, { scale: z }] };
  });
  const evening = useAnimatedStyle(() => ({ opacity: easeInOut(ramp(time.value, timeline.ms, DUSK_MS)) }));
  return (
    <>
      <Animated.View style={[styles.free, styles.topOrigin, { left: box.left + (box.w - size.w) / 2, top: box.top + (box.h - size.h) / 2, width: size.w, height: size.h }, camera]}>
        <Image source={{ uri: layout.ground.uri }} style={[styles.free, { left: 0, top: layout.headroom * scale, width: layout.ground.w * scale, height: layout.ground.h * scale }]} contentFit="fill" />
        {places.map((place, index) => {
          const sprite = plan.spriteAt(index, at, look);
          return sprite ? <Block key={place.key} sprite={sprite} left={place.left} bottom={place.bottom + layout.headroom} scale={scale} still={still || places.length > 120} /> : null;
        })}
        {night ? (
          <Animated.View style={[styles.free, { left: -(box.w - size.w) / 2, top: -(box.h - size.h) / 2, width: box.w, height: box.h }, evening]}>
            <Image source={{ uri: night.uri }} style={styles.whole} contentFit="fill" />
          </Animated.View>
        ) : null}
      </Animated.View>
      <Headline
        stage={stage}
        time={time}
        ink={ink}
        before={done ? periodLabel(WORDS, wrapped) : dayLabel(WORDS, moment.date)}
        big={wrapped.built > 0 ? String(moment.built) : t('Je stad', 'Your city')}
        after={wrapped.built > 0 ? builtLabel(WORDS, moment.built) : undefined}
      />
    </>
  );
}

/** Een gebouw dat bijkomt of groeit: elk nieuw beeld veert even in. */
const Block = memo(function Block({ sprite, left, bottom, scale, still }: { sprite: Sprite; left: number; bottom: number; scale: number; still: boolean }) {
  const pop = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    pop.value = 0;
    pop.value = withTiming(1, { duration: 200, easing: Easing.out(Easing.quad) });
  }, [sprite, still, pop]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.86 + 0.14 * pop.value }] }));
  return (
    <Animated.View style={[styles.free, styles.bottomOrigin, { left: left * scale, top: (bottom - sprite.h) * scale, width: sprite.w * scale, height: sprite.h * scale }, still ? null : style]}>
      <Image source={{ uri: sprite.uri }} style={styles.whole} contentFit="fill" />
    </Animated.View>
  );
});

// ── Delen ───────────────────────────────────────────────────────────────────

type Made = { poster: MadeFile | null; night: MadeFile | null; film: MadeFile | null; filmShare: number; failed: boolean; filmFailed: boolean };

/**
 * Het beeld en het filmpje, allebei gemaakt terwijl het verhaal loopt. Eerst het beeld, want de nacht
 * op de kaart van je stad komt eruit. `waiting`: je staat op de laatste kaart, dan mag het sneller.
 */
function useMade(wrapped: AppStudyWrapped, waiting: boolean): Made {
  const [made, setMade] = useState<Made>({ poster: null, night: null, film: null, filmShare: 0, failed: false, filmFailed: false });
  const name = `blok-wrapped-${wrapped.to}`;
  const hurry = useRef(waiting);
  useEffect(() => {
    hurry.current = waiting;
  }, [waiting]);

  useEffect(() => {
    const control = new AbortController();
    const start = setTimeout(async () => {
      try {
        const images = await runSteps(posterSteps(wrapped, WORDS, WRAPPED), () => {}, control.signal, () => (hurry.current ? EAGER : QUIET));
        if (!images) return;
        const [poster, night] = await Promise.all([keepMadeFile(images.poster, `${name}.png`, 'image/png'), keepMadeFile(images.night, `${name}-stad.png`, 'image/png')]);
        if (!control.signal.aborted) setMade((before) => ({ ...before, poster, night }));
      } catch {
        if (!control.signal.aborted) setMade((before) => ({ ...before, failed: true }));
      }
    }, 700);
    return () => {
      clearTimeout(start);
      control.abort();
      forgetRasters();
    };
  }, [wrapped, name]);

  const ready = made.poster !== null;
  const buildable = useMemo(() => planCity(wrapped).timeline.ms > 0, [wrapped]);
  const finished = made.film !== null;
  useEffect(() => {
    if (!ready || !buildable || finished) return;
    const control = new AbortController();
    let told = 0;
    // Elk procent zou het hele verhaal hertekenen.
    const tell = (share: number) => {
      if (share - told < 0.04) return;
      told = share;
      setMade((before) => ({ ...before, filmShare: share }));
    };
    void (async () => {
      try {
        const bytes = await runSteps(filmSteps(wrapped, WORDS, WRAPPED), tell, control.signal, () => (hurry.current ? EAGER : QUIET));
        if (!bytes) return;
        const film = await keepMadeFile(bytes, `${name}.mp4`, 'video/mp4');
        if (!control.signal.aborted) setMade((before) => ({ ...before, film, filmShare: 1 }));
      } catch {
        if (!control.signal.aborted) setMade((before) => ({ ...before, filmFailed: true }));
      }
    })();
    return () => control.abort();
  }, [ready, buildable, finished, wrapped, name]);

  return buildable ? made : { ...made, filmFailed: true };
}

/** De laatste kaart: precies het beeld dat je deelt, en twee knoppen. */
function ShareCard({ stage, time, made, wrapped, leaves }: { stage: Stage; time: Clock; made: Made; wrapped: AppStudyWrapped; leaves: boolean }) {
  const insets = useSafeAreaInsets();
  const { poster, film, filmShare, failed, filmFailed } = made;
  const [room, setRoom] = useState(0);
  const fly = useAnimatedStyle(() => {
    const x = easeOut(ramp(time.value, 80, 620));
    return { opacity: x, transform: [{ translateY: (1 - x) * 60 }, { scale: 0.92 + 0.08 * x }] };
  });
  const [single] = useState(() => oneAtATime());
  const share = async (file: MadeFile) => {
    const result = await single(file.share);
    if (result?.status === 'mislukt') Alert.alert(t('Delen lukte niet', 'Sharing failed'), result.reason);
  };
  const tall = Math.min(room, ((stage.w - SPACING.xl * 2) * 16) / 9);
  return (
    <View style={[styles.share, { top: stage.top + 60, bottom: Math.max(SPACING.lg, stage.top > 0 ? insets.bottom : 0) }]} pointerEvents="box-none">
      <View style={styles.preview} pointerEvents="none" onLayout={(event) => setRoom(event.nativeEvent.layout.height)}>
        {poster && tall > 0 ? (
          <Animated.View style={[styles.poster, { width: (tall * 9) / 16, height: tall }, fly]}>
            <Image source={{ uri: poster.uri }} style={styles.whole} contentFit="cover" accessibilityLabel={t(`Je beeld om te delen: ${hoursLabel(WORDS, wrapped.seconds)} ${daysLabel(WORDS, wrapped.days)}`, `Your image to share: ${hoursLabel(WORDS, wrapped.seconds)} ${daysLabel(WORDS, wrapped.days)}`)} />
          </Animated.View>
        ) : failed ? (
          <Text style={styles.waitingText}>{t('Je beeld maken lukte niet op dit toestel.', 'Your image could not be made on this device.')}</Text>
        ) : (
          <ActivityIndicator color={WRAPPED.accent} accessibilityLabel={t('Je beeld maken', 'Making your image')} />
        )}
      </View>
      {failed ? null : (
        <View style={styles.buttons}>
          {filmFailed ? null : (
            <PillButton
              label={film ? t('Deel filmpje', 'Share video') : t('Filmpje maken', 'Making video')}
              share={film ? undefined : filmShare}
              onPress={film ? () => void share(film) : undefined}
            />
          )}
          <PillButton label={t('Deel beeld', 'Share image')} quiet={!filmFailed} onPress={poster ? () => void share(poster) : undefined} />
          {leaves ? <Text style={styles.stays}>{t('Je vindt dit terug op Mijn Leuven.', 'You can find this again in My Leuven.')}</Text> : null}
        </View>
      )}
    </View>
  );
}

/** `share`: hoever het werk staat; dan loopt de knop vol. */
function PillButton({ label, onPress, quiet, share }: { label: string; onPress?: () => void; quiet?: boolean; share?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !onPress, busy: share !== undefined }}
      accessibilityValue={share === undefined ? undefined : { min: 0, max: 100, now: Math.round(share * 100) }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, quiet ? styles.pillQuiet : share === undefined ? styles.pillLoud : styles.pillBusy, pressed && styles.pressed]}
    >
      {share === undefined ? null : <View style={[styles.pillFill, { width: `${Math.round(share * 100)}%` }]} />}
      <Text style={[styles.pillText, { color: quiet || share !== undefined ? WRAPPED.light : WRAPPED.ink }]}>{label}</Text>
    </Pressable>
  );
}

/** In een browser tekent een druk op een helft van het scherm anders een kader. */
const NO_OUTLINE = Platform.OS === 'web' ? ({ outlineStyle: 'none', cursor: 'pointer' } as object) : null;

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: WRAPPED.night },
  stage: { overflow: 'hidden' },
  framed: { borderRadius: 28 },
  fill: { ...StyleSheet.absoluteFill },
  whole: { width: '100%', height: '100%' },
  free: { position: 'absolute' },
  corner: { left: 0, top: 0 },
  clip: { overflow: 'hidden' },
  bottomOrigin: { transformOrigin: 'bottom' },
  topOrigin: { transformOrigin: 'top' },
  star: { position: 'absolute', backgroundColor: WRAPPED.star },
  hill: { position: 'absolute' },
  zones: { ...StyleSheet.absoluteFill, flexDirection: 'row' },

  chrome: { position: 'absolute', left: SPACING.lg, right: SPACING.sm, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  barTrack: { opacity: 0.25 },
  barFill: { height: 4, borderRadius: 2 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  over: { position: 'absolute' },
  closeAlone: { position: 'absolute', right: SPACING.sm },

  headline: { position: 'absolute', left: SPACING.xl, right: SPACING.xl },
  before: { fontFamily: FONTS.semibold, letterSpacing: -0.3 },
  big: { fontFamily: FONTS.bold, fontVariant: ['tabular-nums'] },
  after: { fontFamily: FONTS.semibold, letterSpacing: -0.3 },
  small: { fontFamily: FONTS.semibold },
  centered: { textAlign: 'center' },
  caption: { position: 'absolute', left: SPACING.xl, right: SPACING.xl },
  puff: { position: 'absolute', backgroundColor: WRAPPED.light },
  tower: { width: '100%', height: '100%', alignItems: 'center' },
  book: { justifyContent: 'center' },
  band: { position: 'absolute', top: 0, bottom: 0, backgroundColor: PIXEL.cream, opacity: 0.55 },
  spine: { fontFamily: FONTS.bold, color: WRAPPED.light },

  waiting: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: SPACING.lg, padding: SPACING.xl },
  waitingText: { ...TYPE.body, color: WRAPPED.light, textAlign: 'center' },
  share: { position: 'absolute', left: SPACING.xl, right: SPACING.xl, gap: SPACING.lg },
  preview: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  poster: { borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: WRAPPED.dusk },
  buttons: { gap: SPACING.sm },
  stays: { ...TYPE.small, color: WRAPPED.lightSoft, textAlign: 'center' },
  pill: { minHeight: 50, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', paddingHorizontal: SPACING.xl },
  pillLoud: { backgroundColor: WRAPPED.accent },
  pillQuiet: { borderWidth: 1.5, borderColor: WRAPPED.lightSoft },
  pillBusy: { backgroundColor: PIXEL.slate2 },
  pillFill: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: WRAPPED.dusk },
  pillText: { fontFamily: FONTS.semibold, fontSize: 16, lineHeight: 22 },
  pressed: { opacity: 0.75 },

  entry: { backgroundColor: WRAPPED.night, borderRadius: 20, overflow: 'hidden', flexDirection: 'row', alignItems: 'flex-end', minHeight: 96, ...CARD_SHADOW },
  entryText: { flex: 1, alignSelf: 'center', paddingLeft: SPACING.lg, paddingVertical: SPACING.lg, gap: 2 },
  entryTitle: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: COLORS.yellow },
  entryRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  entryLine: { ...TYPE.small, color: WRAPPED.lightSoft },
  entryCity: { flexDirection: 'row', alignItems: 'flex-end', paddingRight: SPACING.md, paddingBottom: SPACING.sm },
  entryFront: { marginLeft: -18 },
});
