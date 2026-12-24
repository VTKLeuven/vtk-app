import { ChevronRight, LockKeyhole } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { STUDY_MAX_SECONDS, type AppPlanning, type AppStudyOverview, type AppStudyPause, type AppStudySitting } from '../../api/contract';
import { deleteStudySitting, editStudySitting, setStudySittingSubject } from '../../api/endpoints';
import { cachedResource, messageFor } from '../../api/useResource';
import { buildingName, buildingSpan } from '../../blokken/buildings';
import { addDays, brusselsInstant } from '../../brussels';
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
};

const minutesBetween = (from: string, to: string) => (new Date(to).getTime() - new Date(from).getTime()) / 60_000;

/**
 * Een blok per keer op een balk van 24 uur, een balk per dag. Een pauze die je nam, is een
 * dunne lijn binnen het blok (december 2026): zo zie je dat het één keer was, met een gat.
 */
export function Timeline({ title, days, sittings }: { title: string; days: string[]; sittings: TimelineSitting[] }) {
  if (sittings.length === 0) return null;
  const now = new Date().toISOString();
  // Een keer over middernacht staat op twee dagen (15 december 2026): tot dan hield ze op de
  // eerste dag op aan 24u, en stond ze op de dag erna nergens.
  const blocks = sittings.flatMap((sitting) => {
    const start = brussels(sitting.startedAt);
    const end = start.minutes + Math.max(minutesBetween(sitting.startedAt, sitting.endedAt ?? now), 4);
    const pauses = (sitting.pauses ?? []).map((pause) => ({
      from: start.minutes + minutesBetween(sitting.startedAt, pause.from),
      to: start.minutes + minutesBetween(sitting.startedAt, pause.to),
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
        pauses: pauses
          .map((pause) => ({ from: Math.max(from, pause.from) - day * 1440, to: Math.min(to, pause.to) - day * 1440 }))
          .filter((pause) => pause.to > pause.from),
      });
    }
    return pieces;
  });
  const single = days.length === 1;
  const paused = blocks.some((block) => block.pauses.length > 0);
  return (
    <Card>
      <Text style={styles.title}>{title}</Text>
      {days.map((day) => (
        <View key={day} style={styles.timelineRow}>
          {single ? null : <Text style={styles.timelineDay}>{WEEKDAY.format(new Date(`${day}T12:00:00Z`)).replace('.', '')}</Text>}
          <View style={[styles.track, single && styles.trackTall]}>
            {[6, 12, 18].map((hour) => (
              <View key={hour} style={[styles.tick, { left: `${(hour / 24) * 100}%` }]} />
            ))}
            {blocks
              .filter((block) => block.date === day)
              .map((block, index) => (
                <View key={index} style={StyleSheet.absoluteFill} pointerEvents="none">
                  <View
                    style={[
                      styles.block,
                      block.open && styles.blockOpen,
                      { left: `${(block.from / 1440) * 100}%`, width: `${((block.to - block.from) / 1440) * 100}%` },
                    ]}
                  />
                  {block.pauses.map((pause, at) => (
                    <View
                      key={at}
                      style={[styles.pause, { left: `${(pause.from / 1440) * 100}%`, width: `${((pause.to - pause.from) / 1440) * 100}%` }]}
                    >
                      <View style={[styles.pauseLine, block.open && styles.pauseLineOpen]} />
                    </View>
                  ))}
                </View>
              ))}
          </View>
        </View>
      ))}
      <View style={[styles.axis, !single && styles.axisIndent]} accessible={false} importantForAccessibility="no-hide-descendants">
        {[0, 6, 12, 18, 24].map((hour) => (
          <Text key={hour} style={styles.axisLabel}>
            {t(`${hour}u`, `${hour}h`)}
          </Text>
        ))}
      </View>
      {paused ? (
        <View style={[styles.legend, !single && styles.axisIndent]}>
          <View style={styles.legendItem}>
            <View style={styles.legendStudy} />
            <Text style={styles.axisLabel}>{t('Gestudeerd', 'Studied')}</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={styles.legendPause} />
            <Text style={styles.axisLabel}>{t('Pauze', 'Break')}</Text>
          </View>
        </View>
      ) : null}
    </Card>
  );
}

/** "14:05 - 16:30", of "sinds 14:05" zolang ze loopt. */
function rangeLine(sitting: { startedAt: string; endedAt: string | null }): string {
  if (!sitting.endedAt) return t(`Sinds ${formatTime(sitting.startedAt, LANG)}`, `Since ${formatTime(sitting.startedAt, LANG)}`);
  return `${formatTime(sitting.startedAt, LANG)} - ${formatTime(sitting.endedAt, LANG)}`;
}

/**
 * Elke keer, per dag. Een afgesloten keer tik je aan om ze in te korten of weg te gooien.
 * Wat nog loopt, stop je eerst.
 */
export function SittingList({
  sittings,
  dated,
  onChanged,
}: {
  sittings: AppStudySitting[];
  /** De dag erbij, ook als het er maar een is: in een week weet je anders niet welke keer je wijzigt. */
  dated: boolean;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState<AppStudySitting | null>(null);
  const shown = sittings.filter((sitting) => sitting.seconds > 0 || !sitting.endedAt);
  if (shown.length === 0) return null;
  const days = [...new Set(shown.map((sitting) => brussels(sitting.startedAt).date))].reverse();
  return (
    <View style={styles.list}>
      <Text style={styles.listTitle}>{t('Elke keer', 'Every session')}</Text>
      {days.map((day) => (
        <View key={day} style={styles.list}>
          {dated || days.length > 1 ? <Text style={styles.dayLabel}>{shortDay(day)}</Text> : null}
          <CardList>
            {shown
              .filter((sitting) => brussels(sitting.startedAt).date === day)
              .reverse()
              .map((sitting) => {
                const pause = sitting.pausedSeconds && sitting.pausedSeconds >= 60 ? t(`${formatSpan(sitting.pausedSeconds)} pauze`, `${formatSpan(sitting.pausedSeconds)} break`) : null;
                const what = [sitting.subject, sitting.building ? buildingName(sitting.building) : null, pause].filter(Boolean).join(', ');
                return (
                  <Pressable
                    key={sitting.id}
                    accessibilityRole="button"
                    accessibilityHint={
                      sitting.endedAt ? t('Vak, begin en einde aanpassen of verwijderen', 'Change the course, start and end, or delete') : undefined
                    }
                    disabled={!sitting.endedAt}
                    onPress={() => setOpen(sitting)}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <View style={styles.flex}>
                      <Text style={styles.rowTitle}>{rangeLine(sitting)}</Text>
                      {what ? (
                        <Text style={styles.sub} numberOfLines={1}>
                          {what}
                        </Text>
                      ) : null}
                    </View>
                    {sitting.lockedSeconds > 0 ? (
                      <LockKeyhole color={COLORS.okInk} size={14} accessibilityLabel={t('Met slot', 'Locked')} />
                    ) : null}
                    <Text style={styles.time}>{sitting.building ? buildingSpan(sitting.building, sitting.seconds) : formatSpan(sitting.seconds)}</Text>
                    {sitting.endedAt ? <ChevronRight color={COLORS.muted} size={18} /> : null}
                  </Pressable>
                );
              })}
          </CardList>
        </View>
      ))}
      <Text style={styles.hint}>
        {t(
          'Een timer vergeten starten of stoppen, of geen vak gekozen? Tik op die keer om het vak, het begin en het einde aan te passen, of om ze weg te gooien.',
          'Forgot to start or stop a timer, or to pick a course? Tap that session to change its course, when it started and ended, or to delete it.',
        )}
      </Text>
      {open ? (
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
  const known = sitting.pauses?.map((pause) => ({ from: new Date(pause.from).getTime(), to: new Date(pause.to).getTime() }));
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

  const wheels = (minutes: number, set: (next: number) => void, what: 'start' | 'end') => (
    <View style={styles.wheels}>
      <Wheel
        values={HOURS}
        value={Math.floor(minutes / 60)}
        onChange={(hour) => set(hour * 60 + (minutes % 60))}
        width={56}
        render={two}
        accessibilityLabel={what === 'start' ? t('Uur van het begin', 'Start hour') : t('Uur van het einde', 'End hour')}
      />
      <Wheel
        values={MINUTES}
        value={minutes % 60}
        onChange={(minute) => set(Math.floor(minutes / 60) * 60 + minute)}
        width={56}
        render={two}
        accessibilityLabel={what === 'start' ? t('Minuten van het begin', 'Start minutes') : t('Minuten van het einde', 'End minutes')}
      />
    </View>
  );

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
        {open === 'start' ? wheels(start, setStart, 'start') : null}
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
        {open === 'end' ? wheels(end, setEnd, 'end') : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notes.length > 0 ? <Text style={styles.hint}>{notes.join(' ')}</Text> : null}
      <Button label={t('Bewaren', 'Save')} onPress={() => void save()} busy={busy} disabled={!canSave} />
      <Button label={t('Deze keer verwijderen', 'Delete this session')} variant="ghost" onPress={remove} disabled={busy} />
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
  legend: { flexDirection: 'row', gap: SPACING.md, marginTop: SPACING.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendStudy: { width: 14, height: 10, borderRadius: 2, backgroundColor: COLORS.strong },
  legendPause: { width: 14, height: 2, backgroundColor: COLORS.strong },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
  axisIndent: { marginLeft: 28 + SPACING.sm },
  axisLabel: { ...TYPE.small, fontSize: 11, color: COLORS.muted },
  list: { gap: SPACING.sm },
  listTitle: { ...TYPE.cardTitle, color: COLORS.ink, marginTop: SPACING.xs },
  dayLabel: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.muted, marginTop: SPACING.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  sub: { ...TYPE.small, color: COLORS.muted },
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
