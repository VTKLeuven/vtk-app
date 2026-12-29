import { ChevronDown, ChevronRight, LockKeyhole } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { ApiError } from '../../api/client';
import { STUDY_MAX_SECONDS, type AppPlanning, type AppStudyOverview, type AppStudyPause, type AppStudySitting } from '../../api/contract';
import { addForgottenBreak, deleteStudySitting, editStudySitting, setStudySittingSubject } from '../../api/endpoints';
import { cachedResource, messageFor } from '../../api/useResource';
import { buildingName, buildingSpan } from '../../blokken/buildings';
import { cacheStudyOverview } from '../../blokken/keepAlive';
import { pendingSteps } from '../../blokken/offline';
import { addDays, brusselsInstant } from '../../brussels';
import { syncFocus } from '../../focus';
import { formatSpan, formatTime } from '../../format';
import { IS_EN, LANG, t } from '../../i18n';
import { shortDay } from '../../planning/grid';
import { useApp } from '../../state/app';
import { COLORS, FONTS, PLANNING, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { Wheel } from '../planning/Wheel';
import { Button, Card, CardList } from '../ui';
import { SubjectPicker } from './BlokVak';

/**
 * Elke keer dat iemand ging zitten (december 2026): de tijdlijn van een dag of een week,
 * zoals in YeolPumTa, en de lijst om een vorige keer in te korten of weg te gooien.
 */

const PARTS = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Brussels',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const WEEKDAY = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', weekday: 'short' });

/** De Brusselse datum (`yyyy-mm-dd`) en de minuten na middernacht van een moment. */
export function brussels(iso: string): { date: string; minutes: number } {
  const parts = Object.fromEntries(PARTS.formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** "9:05"; na middernacht van de dag ervoor "1:30 +1". */
export function clockText(minutes: number): string {
  // Tot middernacht, en niet "0:00 +1": sinds 15 december 2026 stopt een dag daar.
  if (minutes === 1440) return '24:00';
  const day = Math.floor(minutes / 1440);
  const rest = ((minutes % 1440) + 1440) % 1440;
  const text = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
  return day > 0 ? `${text} +${day}` : text;
}

export type TimelineSitting = {
  startedAt: string;
  endedAt: string | null;
  seconds: number;
  /** Wanneer je pauzeerde; ontbreekt of `null` als dat niet bewaard is. */
  pauses?: AppStudyPause[] | null;
  /** De pauzes die een pomodoro zelf nam; `null` als we ze niet weten. */
  breaks?: AppStudyPause[] | null;
};

const minutesBetween = (from: string, to: string) => (new Date(to).getTime() - new Date(from).getTime()) / 60_000;

/** Alle pauzes van een keer, die je zelf nam en die van je pomodoro, op volgorde. */
function restsOf(sitting: TimelineSitting): AppStudyPause[] {
  return [...(sitting.pauses ?? []), ...(sitting.breaks ?? [])].sort((a, b) => Date.parse(a.from) - Date.parse(b.from));
}

/** Een stuk van een keer: een blok waarin je werkte, of de pauze erna. In milliseconden. */
type SittingPiece = { rest: boolean; from: number; to: number; open: boolean };

/**
 * Een keer in stukken (26 december 2026, intake #68): elk werkblok apart, met de pauze
 * ertussen. Zonder pauze is het één stuk. Een splinter van minder dan een halve minuut
 * tussen twee pauzes is geen blok en valt weg.
 */
function piecesOf(sitting: TimelineSitting, now: number): SittingPiece[] {
  const end = sitting.endedAt ? Date.parse(sitting.endedAt) : now;
  const pieces: SittingPiece[] = [];
  let at = Date.parse(sitting.startedAt);
  for (const rest of restsOf(sitting)) {
    const from = Math.max(at, Date.parse(rest.from));
    const to = Math.min(end, Date.parse(rest.to));
    if (to <= from) continue;
    if (from - at >= 30_000) pieces.push({ rest: false, from: at, to: from, open: false });
    pieces.push({ rest: true, from, to, open: false });
    at = to;
  }
  if (end - at >= 30_000 || pieces.length === 0) pieces.push({ rest: false, from: at, to: end, open: !sitting.endedAt });
  return pieces;
}

/** Minstens zoveel uur op de balk, anders wordt één kwartier een heel blok. */
const MIN_HOURS = 4;
/** Zo ver naast een blok mag je tikken, in punten. */
const REACH = 14;

/** Welke uren de balk toont: van het eerste tot het laatste uur waarop je studeerde. */
function hoursShown(blocks: { from: number; to: number }[]): { from: number; to: number; step: number } {
  let from = Math.floor(Math.min(...blocks.map((block) => block.from)) / 60);
  let to = Math.ceil(Math.max(...blocks.map((block) => block.to)) / 60);
  if (to - from < MIN_HOURS) {
    from = Math.max(0, Math.min(from - Math.floor((MIN_HOURS - (to - from)) / 2), 24 - MIN_HOURS));
    to = from + MIN_HOURS;
  }
  const span = to - from;
  return { from: from * 60, to: to * 60, step: span <= 7 ? 1 : span <= 13 ? 2 : span <= 18 ? 3 : 4 };
}

/**
 * Een blok per keer, een balk per dag. Een pauze, die je zelf nam of van je pomodoro, is een
 * dunne lijn binnen het blok (december 2026): zo zie je dat het één keer was, met een gat.
 *
 * De balk toont enkel de uren waarin je studeerde, en een tik of een ingedrukte vinger zegt
 * van wanneer tot wanneer een stuk exact liep (26 december 2026, intake #68); tot dan stond
 * ze altijd van 0 tot 24 uur, met om de zes uur een streepje. Slepen begint pas na even
 * ingedrukt houden, want een gewone veeg opzij bladert naar een andere dag.
 */
export function Timeline({ title, days, sittings }: { title: string; days: string[]; sittings: TimelineSitting[] }) {
  const [picked, setPicked] = useState<{ day: string; from: number; to: number; rest: boolean; open: boolean } | null>(null);
  const [width, setWidth] = useState(0);
  if (sittings.length === 0) return null;
  const now = new Date().toISOString();
  // Een keer over middernacht staat op twee dagen (15 december 2026): tot dan hield ze op de
  // eerste dag op aan 24u, en stond ze op de dag erna nergens.
  const blocks = sittings.flatMap((sitting) => {
    const start = brussels(sitting.startedAt);
    const end = start.minutes + Math.max(minutesBetween(sitting.startedAt, sitting.endedAt ?? now), 1);
    const rests = restsOf(sitting).map((rest) => ({
      from: start.minutes + minutesBetween(sitting.startedAt, rest.from),
      to: start.minutes + minutesBetween(sitting.startedAt, rest.to),
    }));
    const pieces = [];
    for (let day = 0; day * 1440 < end; day += 1) {
      const from = Math.max(start.minutes, day * 1440);
      const to = Math.min(end, (day + 1) * 1440);
      if (to <= from) continue;
      pieces.push({
        date: addDays(start.date, day),
        from: from - day * 1440,
        to: to - day * 1440,
        open: !sitting.endedAt && to === end,
        rests: rests
          .map((rest) => ({ from: Math.max(from, rest.from) - day * 1440, to: Math.min(to, rest.to) - day * 1440 }))
          .filter((rest) => rest.to > rest.from),
      });
    }
    return pieces;
  });
  const visible = blocks.filter((block) => days.includes(block.date));
  if (visible.length === 0) return null;
  const single = days.length === 1;
  const paused = visible.some((block) => block.rests.length > 0);
  const shown = hoursShown(visible);
  const span = shown.to - shown.from;
  const at = (minutes: number) => `${((minutes - shown.from) / span) * 100}%` as const;
  const long = (minutes: number) => `${(minutes / span) * 100}%` as const;
  const hours: number[] = [];
  for (let hour = shown.from / 60; hour <= shown.to / 60; hour += shown.step) hours.push(hour);

  /** Het stuk onder een vinger, of het dichtste binnen `REACH`. */
  const pick = (day: string, x: number) => {
    if (width === 0) return;
    const minute = shown.from + (x / width) * span;
    const pieces = visible
      .filter((block) => block.date === day)
      .flatMap((block) => {
        const list = [];
        let from = block.from;
        for (const rest of block.rests) {
          if (rest.from > from) list.push({ from, to: rest.from, rest: false, open: false });
          list.push({ ...rest, rest: true, open: false });
          from = rest.to;
        }
        if (block.to > from) list.push({ from, to: block.to, rest: false, open: block.open });
        return list;
      })
      .map((piece) => ({ ...piece, off: Math.max(piece.from - minute, minute - piece.to, 0) }))
      .sort((a, b) => a.off - b.off);
    const best = pieces[0];
    setPicked(
      best && (best.off / span) * width <= REACH ? { day, from: best.from, to: best.to, rest: best.rest, open: best.open } : null,
    );
  };
  const chosen = picked && days.includes(picked.day) ? picked : null;

  return (
    <Card>
      <Text style={styles.title}>{title}</Text>
      {days.map((day) => (
        <View key={day} style={styles.timelineRow}>
          {single ? null : <Text style={styles.timelineDay}>{WEEKDAY.format(new Date(`${day}T12:00:00Z`)).replace('.', '')}</Text>}
          <PickArea onPick={(x) => pick(day, x)}>
            <View
              style={[styles.track, single && styles.trackTall]}
              onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
              collapsable={false}
            >
              {hours.map((hour) => (
                <View key={hour} style={[styles.tick, { left: at(hour * 60) }]} />
              ))}
              {visible
                .filter((block) => block.date === day)
                .map((block, index) => (
                  <View key={index} style={StyleSheet.absoluteFill} pointerEvents="none">
                    <View
                      style={[styles.block, block.open && styles.blockOpen, { left: at(block.from), width: long(block.to - block.from) }]}
                    />
                    {block.rests.map((rest, place) => (
                      <View key={place} style={[styles.pause, { left: at(rest.from), width: long(rest.to - rest.from) }]}>
                        <View style={[styles.pauseLine, block.open && styles.pauseLineOpen]} />
                      </View>
                    ))}
                  </View>
                ))}
              {chosen?.day === day ? (
                <View
                  pointerEvents="none"
                  style={[styles.picked, { left: at(chosen.from), width: long(chosen.to - chosen.from) }]}
                />
              ) : null}
            </View>
          </PickArea>
        </View>
      ))}
      <View style={[styles.axis, !single && styles.axisIndent]} accessible={false} importantForAccessibility="no-hide-descendants">
        {hours.map((hour) => (
          <Text
            key={hour}
            numberOfLines={1}
            style={[
              styles.axisLabel,
              styles.axisHour,
              { left: at(hour * 60) },
              hour * 60 === shown.from && styles.axisFirst,
              hour * 60 === shown.to && styles.axisLast,
            ]}
          >
            {t(`${hour}u`, `${hour}h`)}
          </Text>
        ))}
      </View>
      {/* Altijd even hoog, zodat er niets verspringt wanneer je een stuk aantikt. */}
      <View style={[styles.readout, !single && styles.axisIndent]} accessibilityLiveRegion="polite">
        {chosen ? (
          <Text style={styles.readoutText} numberOfLines={1}>
            {`${single ? '' : `${WEEKDAY.format(new Date(`${chosen.day}T12:00:00Z`)).replace('.', '')} `}${clockText(Math.round(chosen.from))} - ${chosen.open ? t('nu', 'now') : clockText(Math.round(chosen.to))}`}
            <Text style={styles.readoutKind}>
              {`  ${chosen.rest ? t('pauze', 'break') : t('gestudeerd', 'studied')}, ${formatSpan(Math.round(chosen.to - chosen.from) * 60)}`}
            </Text>
          </Text>
        ) : (
          <>
            {paused ? (
              <>
                <View style={styles.legendItem}>
                  <View style={styles.legendStudy} />
                  <Text style={styles.axisLabel}>{t('Gestudeerd', 'Studied')}</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={styles.legendPause} />
                  <Text style={styles.axisLabel}>{t('Pauze', 'Break')}</Text>
                </View>
              </>
            ) : null}
            <Text style={[styles.axisLabel, styles.flex, paused && styles.right]} numberOfLines={1}>
              {t('Tik voor het exacte uur', 'Tap for the exact time')}
            </Text>
          </>
        )}
      </View>
    </Card>
  );
}

/** Een tik, of even ingedrukt houden en slepen: `onPick` krijgt waar je vinger staat, in punten van links. */
function PickArea({ onPick, children }: { onPick: (x: number) => void; children: React.ReactElement }) {
  const tap = Gesture.Tap()
    .runOnJS(true)
    .hitSlop({ top: 6, bottom: 6 })
    .onEnd((event, success) => {
      if (success) onPick(event.x);
    });
  const hold = Gesture.Pan()
    .runOnJS(true)
    .activateAfterLongPress(180)
    .hitSlop({ top: 6, bottom: 6 })
    .onStart((event) => onPick(event.x))
    .onUpdate((event) => onPick(event.x));
  return <GestureDetector gesture={Gesture.Exclusive(hold, tap)}>{children}</GestureDetector>;
}

/** Zo hoog is een blok van zoveel minuten in de lijst: langer is hoger, zoals in een agenda. */
const blockHeight = (minutes: number) => Math.round(Math.max(30, Math.min(72, 18 + minutes * 0.6)));
const REST_HEIGHT = 24;

/**
 * De werkblokken en pauzes van één keer onder elkaar, zoals in een agenda: elk met zijn begin,
 * einde en duur. Enkel als er een pauze in zat; `open` klapt ze meteen uit.
 */
export function SittingPieces({ sitting, open = false }: { sitting: TimelineSitting; open?: boolean }) {
  const [shown, setShown] = useState(open);
  const pieces = piecesOf(sitting, new Date().getTime());
  const blocks = pieces.filter((piece) => !piece.rest).length;
  const rests = pieces.length - blocks;
  if (rests === 0) return null;
  const clock = (ms: number) => formatTime(new Date(ms).toISOString(), LANG);
  const summary = `${blocks} ${blocks === 1 ? t('blok', 'block') : t('blokken', 'blocks')}, ${rests} ${rests === 1 ? t('pauze', 'break') : t('pauzes', 'breaks')}`;
  return (
    <View style={styles.pieces}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: shown }}
        onPress={() => setShown((current) => !current)}
        hitSlop={8}
        style={({ pressed }) => [styles.piecesHead, pressed && styles.pressed]}
      >
        <Text style={styles.sub}>{summary}</Text>
        <View style={shown ? styles.turned : undefined}>
          <ChevronDown color={COLORS.muted} size={15} />
        </View>
      </Pressable>
      {shown
        ? pieces.map((piece) => {
            const span = formatSpan(Math.round((piece.to - piece.from) / 1000));
            const range = piece.open ? t(`Sinds ${clock(piece.from)}`, `Since ${clock(piece.from)}`) : `${clock(piece.from)} - ${clock(piece.to)}`;
            return (
              <View
                key={piece.from}
                accessible
                accessibilityLabel={`${piece.rest ? t('Pauze', 'Break') : t('Gestudeerd', 'Studied')}, ${range}, ${span}`}
                style={[styles.piece, { height: piece.rest ? REST_HEIGHT : blockHeight((piece.to - piece.from) / 60_000) }]}
              >
                <View style={styles.rail}>
                  <View style={[piece.rest ? styles.railRest : styles.railWork, piece.open && styles.blockOpen]} />
                </View>
                <Text style={[styles.pieceTime, piece.rest && styles.pieceRest]}>
                  {range}
                  {piece.rest ? <Text style={styles.pieceRest}>{t('  pauze', '  break')}</Text> : null}
                </Text>
                <Text style={[styles.pieceSpan, piece.rest && styles.pieceRest]}>{span}</Text>
              </View>
            );
          })
        : null}
    </View>
  );
}

/** Zoveel dagen staan er eerst; een week staat er altijd helemaal. */
const DAYS_FIRST = 7;

/** "14:05 - 16:30", of "sinds 14:05" zolang ze loopt. */
function rangeLine(sitting: { startedAt: string; endedAt: string | null }): string {
  if (!sitting.endedAt) return t(`Sinds ${formatTime(sitting.startedAt, LANG)}`, `Since ${formatTime(sitting.startedAt, LANG)}`);
  return `${formatTime(sitting.startedAt, LANG)} - ${formatTime(sitting.endedAt, LANG)}`;
}

/**
 * Elke keer, per dag. Een afgesloten keer tik je aan om ze in te korten of weg te gooien.
 * In wat nog loopt, zet je een vergeten pauze (`ForgottenBreakSheet`). Eronder staan de werkblokken en pauzes van die keer
 * (`SittingPieces`), met `pieces` meteen open. Van een maand staan eerst de laatste `DAYS_FIRST` dagen er; de rest
 * komt met een knop.
 */
export function SittingList({
  sittings,
  onChanged,
  colorOf,
  pieces = false,
}: {
  sittings: AppStudySitting[];
  onChanged: () => void;
  /** De kleur van een vak, als blokje ervoor. */
  colorOf: (subject: string | null) => string;
  pieces?: boolean;
}) {
  const [open, setOpen] = useState<AppStudySitting | null>(null);
  const [all, setAll] = useState(false);
  const shown = sittings.filter((sitting) => sitting.seconds > 0 || !sitting.endedAt);
  if (shown.length === 0) return null;
  const every = [...new Set(shown.map((sitting) => brussels(sitting.startedAt).date))].reverse();
  const days = all ? every : every.slice(0, DAYS_FIRST);
  const totalOf = (day: string) => shown.reduce((sum, sitting) => (brussels(sitting.startedAt).date === day ? sum + sitting.seconds : sum), 0);
  return (
    <View style={styles.list}>
      {days.map((day) => (
        <View key={day} style={styles.list}>
          {every.length > 1 ? (
            <View style={styles.dayHead}>
              <Text style={[styles.dayLabel, styles.flex]}>{shortDay(day)}</Text>
              <Text style={styles.dayLabel}>{formatSpan(totalOf(day))}</Text>
            </View>
          ) : null}
          <CardList>
            {shown
              .filter((sitting) => brussels(sitting.startedAt).date === day)
              .reverse()
              .map((sitting) => {
                // Weten we wanneer de pauzes vielen, dan staan ze eronder (`SittingPieces`).
                const pause = !restsOf(sitting).length && sitting.pausedSeconds && sitting.pausedSeconds >= 60 ? t(`${formatSpan(sitting.pausedSeconds)} pauze`, `${formatSpan(sitting.pausedSeconds)} break`) : null;
                const what = [sitting.subject, sitting.building ? buildingName(sitting.building) : null, pause].filter(Boolean).join(', ');
                return (
                  <View key={sitting.id}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityHint={
                        sitting.endedAt
                          ? t('Vak, begin en einde aanpassen of verwijderen', 'Change the course, start and end, or delete')
                          : t('Een vergeten pauze toevoegen', 'Add a break you forgot')
                      }
                      onPress={() => setOpen(sitting)}
                      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                    >
                      <View style={styles.flex}>
                        <Text style={styles.rowTitle}>{rangeLine(sitting)}</Text>
                        {what ? (
                          <View style={styles.what}>
                            {sitting.subject ? <View style={[styles.course, { backgroundColor: colorOf(sitting.subject) }]} /> : null}
                            <Text style={[styles.sub, styles.flex]} numberOfLines={1}>
                              {what}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      {sitting.lockedSeconds > 0 ? (
                        <LockKeyhole color={COLORS.okInk} size={14} accessibilityLabel={t('Met slot', 'Locked')} />
                      ) : null}
                      <Text style={styles.time}>{sitting.building ? buildingSpan(sitting.building, sitting.seconds) : formatSpan(sitting.seconds)}</Text>
                      <ChevronRight color={COLORS.muted} size={18} />
                    </Pressable>
                    <SittingPieces sitting={sitting} open={pieces} />
                  </View>
                );
              })}
          </CardList>
        </View>
      ))}
      {days.length < every.length ? (
        <Button label={t(`Nog ${every.length - days.length} dagen`, `${every.length - days.length} more days`)} variant="ghost" onPress={() => setAll(true)} />
      ) : null}
      <Text style={styles.hint}>
        {t(
          'Een timer vergeten starten of stoppen, of geen vak gekozen? Tik op die keer om het vak, het begin en het einde aan te passen, of om ze weg te gooien. In een keer die nog loopt, zet je zo een pauze die je vergat.',
          'Forgot to start or stop a timer, or to pick a course? Tap that session to change its course, when it started and ended, or to delete it. In one that is still running, you add a break you forgot.',
        )}
      </Text>
      {open && !open.endedAt ? (
        <ForgottenBreakSheet
          sitting={open}
          onClose={() => setOpen(null)}
          onChanged={() => {
            setOpen(null);
            onChanged();
          }}
        />
      ) : null}
      {open?.endedAt ? (
        <SittingSheet
          sitting={open}
          onClose={() => setOpen(null)}
          onChanged={() => {
            setOpen(null);
            onChanged();
          }}
        />
      ) : null}
    </View>
  );
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const MINUTES = Array.from({ length: 60 }, (_, minute) => minute);
const two = (value: number) => String(value).padStart(2, '0');
const hhmm = (minutes: number) => `${Math.floor(minutes / 60)}:${two(minutes % 60)}`;
/** Zoveel mag het einde na nu liggen, zoals op de server. */
const CLOCK_MARGIN_MS = 60_000;

/** Een uur en een minuut kiezen; `minutes` telt vanaf middernacht. */
function TimeWheels({ minutes, onChange, what }: { minutes: number; onChange: (next: number) => void; what: 'start' | 'end' }) {
  return (
    <View style={styles.wheels}>
      <Wheel
        values={HOURS}
        value={Math.floor(minutes / 60)}
        onChange={(hour) => onChange(hour * 60 + (minutes % 60))}
        width={56}
        render={two}
        accessibilityLabel={what === 'start' ? t('Uur van het begin', 'Start hour') : t('Uur van het einde', 'End hour')}
      />
      <Wheel
        values={MINUTES}
        value={minutes % 60}
        onChange={(minute) => onChange(Math.floor(minutes / 60) * 60 + minute)}
        width={56}
        render={two}
        accessibilityLabel={what === 'start' ? t('Minuten van het begin', 'Start minutes') : t('Minuten van het einde', 'End minutes')}
      />
    </View>
  );
}

/** De duur van `[from, to]` in milliseconden, zonder de pauzes erin. */
function activeMs(from: number, to: number, pauses: { from: number; to: number }[]): number {
  const paused = pauses.reduce((total, pause) => total + Math.max(0, Math.min(to, pause.to) - Math.max(from, pause.from)), 0);
  return Math.max(0, to - from - paused);
}

/**
 * Hoeveel er ongeveer overblijft met een ander begin en einde: wat binnen de oude keer
 * valt naar verhouding van haar netto tijd (zo rekent ook een pomodoro juist), en de tijd
 * erbij helemaal. De server rekent het precies.
 */
function estimate(sitting: AppStudySitting, from: number, to: number): { seconds: number; added: number; removed: boolean } {
  const oldFrom = new Date(sitting.startedAt).getTime();
  const oldTo = new Date(sitting.endedAt as string).getTime();
  // Van een pomodoro weten we de pauzes enkel als de server ze meestuurde (`breaks`).
  const known = (sitting.pauses && sitting.breaks !== null ? restsOf(sitting) : undefined)?.map((pause) => ({ from: new Date(pause.from).getTime(), to: new Date(pause.to).getTime() }));
  const overlapFrom = Math.max(from, oldFrom);
  const overlapTo = Math.min(to, oldTo);
  const wall = Math.max(1, oldTo - oldFrom);
  const active = (a: number, b: number) =>
    b <= a ? 0 : known ? activeMs(a, b, known) : Math.max(0, b - a - ((sitting.pausedSeconds ?? 0) * 1000 * (b - a)) / wall);
  const all = active(oldFrom, oldTo);
  const kept = all > 0 ? (sitting.seconds * active(overlapFrom, overlapTo)) / all : 0;
  const before = from < oldFrom ? Math.min(to, oldFrom) - from : 0;
  const after = to > oldTo ? to - Math.max(from, oldTo) : 0;
  const added = Math.round((before + after) / 1000);
  return { seconds: Math.round(kept) + added, added, removed: from > oldFrom || to < oldTo };
}

const sittingError = (error: unknown): string => {
  if (error instanceof ApiError && error.code === 'OVERLAP') {
    return t('Zo loopt deze keer over een andere. Pas eerst die andere aan.', 'This would overlap another session. Change that one first.');
  }
  if (error instanceof ApiError && error.code === 'TOO_LONG') {
    return t('Eén keer telt hoogstens twaalf uur.', 'One session counts for at most twelve hours.');
  }
  return messageFor(error instanceof Error ? error : null);
};

/**
 * Een vorige keer aanpassen (13 december 2026): je kiest wanneer je begon en stopte, ook
 * vroeger of later dan de teller zei. Dat is op vertrouwen; tijd erbij levert wel nooit
 * bakstenen op, en wat je weghaalt, kost de bakstenen die het opleverde. Een einde voor
 * het begin valt op de dag erna.
 */
function SittingSheet({ sitting, onClose, onChanged }: { sitting: AppStudySitting; onClose: () => void; onChanged: () => void }) {
  const first = brussels(sitting.startedAt);
  const last = brussels(sitting.endedAt as string);
  const [start, setStart] = useState(first.minutes);
  const [end, setEnd] = useState(last.minutes);
  const [open, setOpen] = useState<'start' | 'end' | null>(null);
  const [busy, setBusy] = useState(false);
  // Het vak, ook achteraf (16 december 2026: wie het vergat te kiezen, kon het nergens meer
  // zetten). Je vakken en je rooster komen uit de leescache van Blokken en de planning.
  const { viewer, locale } = useApp();
  const [subject, setSubject] = useState(sitting.subject ?? '');
  const [picking, setPicking] = useState(false);
  const [lists] = useState(() => ({
    subjects: cachedResource<AppStudyOverview>('studeren', viewer?.id ?? 'anon')?.subjects ?? [],
    planning: cachedResource<AppPlanning>('planning', locale),
  }));
  const subjectChanged = subject.trim() !== (sitting.subject ?? '').trim();
  // Het moment dat het blad openging volstaat om een einde in de toekomst te weigeren.
  const [openedAt] = useState(() => Date.now());

  const nextDay = end <= start;
  // Een kant die je niet verzette, blijft op de seconde wat ze was.
  const from = start === first.minutes ? new Date(sitting.startedAt) : brusselsInstant(first.date, start);
  const to =
    end === last.minutes && nextDay === (last.date !== first.date)
      ? new Date(sitting.endedAt as string)
      : brusselsInstant(nextDay ? addDays(first.date, 1) : first.date, end);
  const changed = start !== first.minutes || end !== last.minutes;
  const result = estimate(sitting, from.getTime(), to.getTime());
  const future = to.getTime() > openedAt + CLOCK_MARGIN_MS;
  const tooLong = result.seconds > STUDY_MAX_SECONDS && result.seconds > sitting.seconds;
  const empty = start === end;
  const valid = changed && !future && !tooLong && !empty;
  const canSave = subjectChanged ? !changed || valid : valid;

  const done = (lost: number) => {
    if (lost > 0) {
      Alert.alert(
        t('Aangepast', 'Changed'),
        t(`Er gingen ${lost} bakstenen van je saldo af.`, `${lost} ${lost === 1 ? 'brick was' : 'bricks were'} taken off your balance.`),
      );
    }
    onChanged();
  };

  const save = async () => {
    setBusy(true);
    try {
      if (subjectChanged) await setStudySittingSubject(sitting.id, subject.trim());
      const change = changed ? await editStudySitting(sitting.id, from.toISOString(), to.toISOString()) : null;
      done(change?.coinsLost ?? 0);
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), sittingError(error));
    } finally {
      setBusy(false);
    }
  };

  const coinsNote = sitting.coins > 0 ? t(' Wat die tijd aan bakstenen opleverde, gaat er ook af.', ' The bricks that time earned are taken off too.') : '';
  const remove = () =>
    Alert.alert(
      t('Deze keer verwijderen?', 'Delete this session?'),
      t(
        `${formatSpan(sitting.seconds)} verdwijnt uit je cijfers en uit de ranglijsten.${coinsNote}`,
        `${formatSpan(sitting.seconds)} disappears from your statistics and the leaderboards.${coinsNote}`,
      ),
      [
        { text: t('Laten staan', 'Keep'), style: 'cancel' },
        {
          text: t('Verwijderen', 'Delete'),
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              const change = await deleteStudySitting(sitting.id);
              done(change.coinsLost);
            } catch (error) {
              Alert.alert(t('Dat lukte niet', 'That did not work'), sittingError(error));
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  const notes = [
    result.added > 0 && valid ? t('De tijd erbij telt mee, maar levert geen bakstenen op.', 'The added time counts, but earns no bricks.') : null,
    result.removed && valid && sitting.coins > 0
      ? t('Wat je weghaalt, kost de bakstenen die het opleverde.', 'What you take away costs the bricks it earned.')
      : null,
  ].filter(Boolean);
  const error = future
    ? t('Het einde ligt in de toekomst.', 'The end is in the future.')
    : tooLong
      ? t('Eén keer telt hoogstens twaalf uur.', 'One session counts for at most twelve hours.')
      : empty
        ? t('Het einde moet na het begin liggen.', 'The end must be after the start.')
        : null;

  return (
    <Sheet visible title={shortDay(first.date)} onClose={onClose}>
      <View
        style={styles.editor}
        accessible
        accessibilityLabel={t(`Gestudeerd: ongeveer ${formatSpan(result.seconds)}`, `Studied: about ${formatSpan(result.seconds)}`)}
      >
        <Text style={styles.big}>{formatSpan(valid ? result.seconds : sitting.seconds)}</Text>
        <Text style={styles.sub}>
          {valid
            ? t(`ongeveer, in plaats van ${formatSpan(sitting.seconds)}`, `about, instead of ${formatSpan(sitting.seconds)}`)
            : sitting.pausedSeconds && sitting.pausedSeconds >= 60
              ? t(`gestudeerd, met ${formatSpan(sitting.pausedSeconds)} pauze`, `studied, with ${formatSpan(sitting.pausedSeconds)} of breaks`)
              : t('gestudeerd', 'studied')}
        </Text>
      </View>
      <View style={styles.group}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: picking }}
          onPress={() => {
            setOpen(null);
            setPicking((current) => !current);
          }}
          style={styles.whenRow}
        >
          <Text style={styles.whenLabel}>{t('Vak', 'Course')}</Text>
          <Text style={[styles.whenPill, styles.subjectPill, picking && styles.whenPillOpen]} numberOfLines={1}>
            {subject.trim() || t('Kies een vak', 'Pick a course')}
          </Text>
        </Pressable>
        {picking ? (
          <View style={styles.picker}>
            <SubjectPicker
              value={subject}
              onChange={setSubject}
              subjects={lists.subjects}
              planning={lists.planning}
              onDone={() => setPicking(false)}
            />
          </View>
        ) : null}
        <View style={styles.groupLine} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open === 'start' }}
          onPress={() => {
            setPicking(false);
            setOpen(open === 'start' ? null : 'start');
          }}
          style={styles.whenRow}
        >
          <Text style={styles.whenLabel}>{t('Begonnen', 'Started')}</Text>
          <Text style={[styles.whenPill, open === 'start' && styles.whenPillOpen]}>{hhmm(start)}</Text>
        </Pressable>
        {open === 'start' ? <TimeWheels minutes={start} onChange={setStart} what="start" /> : null}
        <View style={styles.groupLine} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open === 'end' }}
          onPress={() => {
            setPicking(false);
            setOpen(open === 'end' ? null : 'end');
          }}
          style={styles.whenRow}
        >
          <Text style={styles.whenLabel}>{t('Gestopt', 'Stopped')}</Text>
          <Text style={[styles.whenPill, open === 'end' && styles.whenPillOpen]}>
            {nextDay && !empty ? t(`${hhmm(end)} +1 dag`, `${hhmm(end)} +1 day`) : hhmm(end)}
          </Text>
        </Pressable>
        {open === 'end' ? <TimeWheels minutes={end} onChange={setEnd} what="end" /> : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notes.length > 0 ? <Text style={styles.hint}>{notes.join(' ')}</Text> : null}
      <Button label={t('Bewaren', 'Save')} onPress={() => void save()} busy={busy} disabled={!canSave} />
      <Button label={t('Deze keer verwijderen', 'Delete this session')} variant="ghost" onPress={remove} disabled={busy} />
    </Sheet>
  );
}

const MINUTE_MS = 60_000;

/** Het laatste moment met dit uur in Brussel tussen `since` en `until`, of `null` als er geen is. */
function momentWithin(minutes: number, since: number, until: number): number | null {
  const days = new Set([until, since].map((at) => brussels(new Date(at).toISOString()).date));
  for (const day of days) {
    const at = brusselsInstant(day, minutes).getTime();
    // Een keer begint zelden op de seconde: haar eigen beginminuut mag je ook kiezen.
    if (at > since - MINUTE_MS && at <= until) return Math.max(since, at);
  }
  return null;
}

/**
 * Een pauze die je vergat in een keer die nog loopt (28 december 2026, intake #74): een lid
 * liet tijdens de pauze van zijn pomodoro de teller lopen, en kon dat pas na het stoppen
 * aanpassen, en dan nog enkel aan het begin of het einde. Dit haalt enkel tijd weg; je gebouw
 * en je rondes lopen gewoon door.
 */
function ForgottenBreakSheet({ sitting, onClose, onChanged }: { sitting: AppStudySitting; onClose: () => void; onChanged: () => void }) {
  const { viewer } = useApp();
  const [openedAt] = useState(() => Date.now());
  const since = Date.parse(sitting.startedAt);
  const [start, setStart] = useState(() => brussels(new Date(Math.max(since, openedAt - 15 * MINUTE_MS)).toISOString()).minutes);
  const [end, setEnd] = useState(() => brussels(new Date(openedAt).toISOString()).minutes);
  const [open, setOpen] = useState<'start' | 'end' | null>('start');
  const [busy, setBusy] = useState(false);

  const last = momentWithin(end, since, openedAt);
  // De minuut van nu is "tot nu", anders bleven er een paar seconden over.
  const to = last !== null && openedAt - last < MINUTE_MS ? openedAt : last;
  const from = to === null ? null : momentWithin(start, since, to);
  const valid = from !== null && to !== null && to - from >= MINUTE_MS;
  const removed = valid
    ? piecesOf(sitting, openedAt)
        .filter((piece) => !piece.rest)
        .reduce((total, piece) => total + Math.max(0, Math.min(to, piece.to) - Math.max(from, piece.from)), 0) / 1000
    : 0;
  const nothing = valid && removed < 1;

  const save = async () => {
    if (!valid || !viewer) return;
    // Een pauze of stop zonder netwerk moet eerst aankomen, anders knipt de server op de verkeerde stand.
    if (pendingSteps(viewer.id).length > 0) {
      Alert.alert(
        t('Nog niet doorgestuurd', 'Not sent yet'),
        t('Wat je zonder netwerk deed, moet eerst vertrekken. Open Blokken even en probeer opnieuw.', 'What you did offline has to be sent first. Open Study for a moment and try again.'),
      );
      return;
    }
    setBusy(true);
    try {
      const next = await addForgottenBreak(new Date(from).toISOString(), new Date(to).toISOString());
      cacheStudyOverview(viewer.id, next);
      syncFocus(next);
      onChanged();
    } catch (error) {
      const code = error instanceof ApiError ? error.code : null;
      Alert.alert(
        t('Dat lukte niet', 'That did not work'),
        code === 'AWAY'
          ? t('Antwoord eerst op Blokken of je je timer vergat.', 'First answer on the study screen whether you forgot your timer.')
          : code === 'NOT_FOUND'
            ? t('Deze keer loopt niet meer. Vernieuw je statistieken.', 'This session is no longer running. Refresh your statistics.')
            : sittingError(error),
      );
    } finally {
      setBusy(false);
    }
  };

  const row = (what: 'start' | 'end', label: string, minutes: number, onChange: (next: number) => void) => (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open === what }}
        onPress={() => setOpen(open === what ? null : what)}
        style={styles.whenRow}
      >
        <Text style={styles.whenLabel}>{label}</Text>
        <Text style={[styles.whenPill, open === what && styles.whenPillOpen]}>{hhmm(minutes)}</Text>
      </Pressable>
      {open === what ? <TimeWheels minutes={minutes} onChange={onChange} what={what} /> : null}
    </>
  );

  return (
    <Sheet visible title={t('Pauze vergeten?', 'Forgot a break?')} onClose={onClose}>
      <Text style={styles.hint}>
        {t(
          'Liep je teller door terwijl je pauze nam? Kies van wanneer tot wanneer. Je gebouw bouwt gewoon verder.',
          'Did your timer keep running while you took a break? Pick from when until when. Your building keeps growing.',
        )}
      </Text>
      <View style={styles.editor} accessible>
        <Text style={styles.big}>{formatSpan(Math.max(0, sitting.seconds - removed))}</Text>
        <Text style={styles.sub}>
          {removed >= 1
            ? t(`ongeveer, in plaats van ${formatSpan(sitting.seconds)}`, `about, instead of ${formatSpan(sitting.seconds)}`)
            : t('gestudeerd', 'studied')}
        </Text>
      </View>
      <View style={styles.group}>
        {row('start', t('Pauze van', 'Break from'), start, setStart)}
        <View style={styles.groupLine} />
        {row('end', t('Tot', 'Until'), end, setEnd)}
      </View>
      {!valid ? (
        <Text style={styles.error}>
          {t(
            `Kies een begin en een einde tussen ${formatTime(sitting.startedAt, LANG)} en nu.`,
            `Pick a start and an end between ${formatTime(sitting.startedAt, LANG)} and now.`,
          )}
        </Text>
      ) : nothing ? (
        <Text style={styles.hint}>{t('Toen stond je teller al stil.', 'Your timer was already paused then.')}</Text>
      ) : null}
      <Button label={t('Pauze toevoegen', 'Add break')} onPress={() => void save()} busy={busy} disabled={!valid || nothing} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.45 },
  title: { ...TYPE.cardTitle, color: COLORS.ink, marginBottom: SPACING.md },
  timelineRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: 6 },
  timelineDay: { ...TYPE.small, fontSize: 11, width: 28, color: COLORS.muted },
  track: { flex: 1, height: 14, borderRadius: 4, backgroundColor: COLORS.paper2, overflow: 'hidden' },
  trackTall: { height: 28 },
  tick: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: COLORS.line2 },
  block: { position: 'absolute', top: 0, bottom: 0, minWidth: 2, borderRadius: 2, backgroundColor: COLORS.strong },
  blockOpen: { backgroundColor: COLORS.okInk },
  pause: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center', backgroundColor: COLORS.paper2 },
  pauseLine: { height: 2, backgroundColor: COLORS.strong },
  pauseLineOpen: { backgroundColor: COLORS.okInk },
  picked: { position: 'absolute', top: 0, bottom: 0, minWidth: 4, borderRadius: 3, borderWidth: 2, borderColor: COLORS.yellowDeep },
  readout: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, height: 22, marginTop: SPACING.sm },
  readoutText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  readoutKind: { fontFamily: FONTS.regular, fontSize: 14, color: COLORS.body },
  right: { textAlign: 'right' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendStudy: { width: 14, height: 10, borderRadius: 2, backgroundColor: COLORS.strong },
  legendPause: { width: 14, height: 2, backgroundColor: COLORS.strong },
  axis: { height: 16, marginTop: 2 },
  axisHour: { position: 'absolute', width: 36, marginLeft: -18, textAlign: 'center' },
  axisFirst: { marginLeft: 0, textAlign: 'left' },
  axisLast: { marginLeft: -36, textAlign: 'right' },
  axisIndent: { marginLeft: 28 + SPACING.sm },
  axisLabel: { ...TYPE.small, fontSize: 11, color: COLORS.muted },
  list: { gap: SPACING.sm },
  dayHead: { flexDirection: 'row', gap: SPACING.md, paddingHorizontal: 4 },
  what: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  course: { width: 10, height: 10, borderRadius: 3 },
  dayLabel: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.muted, marginTop: SPACING.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  sub: { ...TYPE.small, color: COLORS.muted },
  pieces: { paddingBottom: SPACING.sm },
  piecesHead: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 26, marginTop: -SPACING.sm },
  turned: { transform: [{ rotate: '180deg' }] },
  piece: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  rail: { width: 8, alignSelf: 'stretch', alignItems: 'center' },
  railWork: { flex: 1, width: 8, borderRadius: 4, backgroundColor: COLORS.strong },
  railRest: { flex: 1, width: 2, backgroundColor: COLORS.line2 },
  pieceTime: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  pieceSpan: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body, fontVariant: ['tabular-nums'] },
  pieceRest: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted },
  time: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  hint: { ...TYPE.small, color: COLORS.muted, paddingHorizontal: SPACING.xs },
  editor: { alignItems: 'center', gap: 2, paddingVertical: SPACING.sm },
  big: { fontFamily: FONTS.bold, fontSize: 34, letterSpacing: -1, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  group: { backgroundColor: COLORS.surface, borderRadius: RADIUS.md, overflow: 'hidden' },
  groupLine: { height: 1, backgroundColor: COLORS.line, marginLeft: SPACING.md },
  whenRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50, paddingHorizontal: SPACING.md },
  whenLabel: { ...TYPE.body, color: COLORS.ink },
  whenPill: {
    fontFamily: FONTS.medium,
    fontSize: 15,
    color: COLORS.ink,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: COLORS.paper2,
    fontVariant: ['tabular-nums'],
  },
  whenPillOpen: { color: PLANNING.lectureText, backgroundColor: PLANNING.lectureBg },
  subjectPill: { maxWidth: '65%' },
  picker: { paddingHorizontal: SPACING.md, paddingBottom: SPACING.md },
  wheels: { flexDirection: 'row', justifyContent: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm },
  error: { ...TYPE.small, color: COLORS.dangerInk, paddingHorizontal: SPACING.xs },
});
