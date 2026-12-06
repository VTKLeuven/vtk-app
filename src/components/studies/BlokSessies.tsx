import { ChevronRight, LockKeyhole, Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudySitting } from '../../api/contract';
import { deleteStudySitting, shortenStudySitting } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { buildingName } from '../../blokken/buildings';
import { formatSpan, formatTime } from '../../format';
import { IS_EN, LANG, t } from '../../i18n';
import { shortDay } from '../../planning/grid';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { Button, Card, CardList } from '../ui';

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
  const day = Math.floor(minutes / 1440);
  const rest = ((minutes % 1440) + 1440) % 1440;
  const text = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
  return day > 0 ? `${text} +${day}` : text;
}

export type TimelineSitting = { startedAt: string; endedAt: string | null; seconds: number };

/** Een blok per keer op een balk van 24 uur, een balk per dag. */
export function Timeline({ title, days, sittings }: { title: string; days: string[]; sittings: TimelineSitting[] }) {
  if (sittings.length === 0) return null;
  const now = new Date().toISOString();
  const blocks = sittings.map((sitting) => {
    const start = brussels(sitting.startedAt);
    const endIso = sitting.endedAt ?? now;
    const span = (new Date(endIso).getTime() - new Date(sitting.startedAt).getTime()) / 60_000;
    return { date: start.date, from: start.minutes, to: Math.min(1440, start.minutes + Math.max(span, 4)), open: !sitting.endedAt };
  });
  const single = days.length === 1;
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
                <View
                  key={index}
                  style={[
                    styles.block,
                    block.open && styles.blockOpen,
                    { left: `${(block.from / 1440) * 100}%`, width: `${((block.to - block.from) / 1440) * 100}%` },
                  ]}
                />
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
export function SittingList({ sittings, onChanged }: { sittings: AppStudySitting[]; onChanged: () => void }) {
  const [open, setOpen] = useState<AppStudySitting | null>(null);
  const shown = sittings.filter((sitting) => sitting.seconds > 0 || !sitting.endedAt);
  if (shown.length === 0) return null;
  const days = [...new Set(shown.map((sitting) => brussels(sitting.startedAt).date))].reverse();
  return (
    <View style={styles.list}>
      <Text style={styles.listTitle}>{t('Elke keer', 'Every session')}</Text>
      {days.map((day) => (
        <View key={day} style={styles.list}>
          {days.length > 1 ? <Text style={styles.dayLabel}>{shortDay(day)}</Text> : null}
          <CardList>
            {shown
              .filter((sitting) => brussels(sitting.startedAt).date === day)
              .reverse()
              .map((sitting) => {
                const what = [sitting.subject, sitting.building ? buildingName(sitting.building) : null].filter(Boolean).join(', ');
                return (
                  <Pressable
                    key={sitting.id}
                    accessibilityRole="button"
                    accessibilityHint={sitting.endedAt ? t('Inkorten of verwijderen', 'Shorten or delete') : undefined}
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
                    <Text style={styles.time}>{formatSpan(sitting.seconds)}</Text>
                    {sitting.endedAt ? <ChevronRight color={COLORS.muted} size={18} /> : null}
                  </Pressable>
                );
              })}
          </CardList>
        </View>
      ))}
      <Text style={styles.hint}>
        {t(
          'Een timer vergeten stoppen? Tik op die keer om ze korter te maken of weg te gooien. Langer maken kan niet.',
          'Forgot to stop a timer? Tap that session to shorten or delete it. Making it longer is not possible.',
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

const STEPS = [15, 5, 1];

function SittingSheet({ sitting, onClose, onChanged }: { sitting: AppStudySitting; onClose: () => void; onChanged: () => void }) {
  const [seconds, setSeconds] = useState(sitting.seconds);
  const [busy, setBusy] = useState(false);
  const min = Math.min(60, sitting.seconds);
  const change = (minutes: number) => setSeconds((value) => Math.max(min, Math.min(sitting.seconds, value + minutes * 60)));
  const end = sitting.endedAt ? new Date(new Date(sitting.endedAt).getTime() - (sitting.seconds - seconds) * 1000).toISOString() : null;
  const coinsNote = sitting.coins > 0 ? t(' Wat die tijd aan bakstenen opleverde, gaat er ook af.', ' The bricks that time earned are taken off too.') : '';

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
      const result = await shortenStudySitting(sitting.id, seconds);
      done(result.coinsLost);
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
    } finally {
      setBusy(false);
    }
  };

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
              const result = await deleteStudySitting(sitting.id);
              done(result.coinsLost);
            } catch (error) {
              Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );

  return (
    <Sheet visible title={rangeLine(sitting)} onClose={onClose}>
      <View style={styles.editor} accessible accessibilityLabel={t(`Nieuwe duur ${formatSpan(seconds)}`, `New duration ${formatSpan(seconds)}`)}>
        <Text style={styles.big}>{formatSpan(seconds)}</Text>
        <Text style={styles.sub}>
          {end
            ? t(`tot ongeveer ${formatTime(end, LANG)}, in plaats van ${formatSpan(sitting.seconds)}`, `until about ${formatTime(end, LANG)}, instead of ${formatSpan(sitting.seconds)}`)
            : null}
        </Text>
      </View>
      <View style={styles.steps}>
        {STEPS.map((minutes) => (
          <Step key={`min${minutes}`} minutes={-minutes} disabled={seconds <= min} onPress={() => change(-minutes)} />
        ))}
        {[...STEPS].reverse().map((minutes) => (
          <Step key={`plus${minutes}`} minutes={minutes} disabled={seconds >= sitting.seconds} onPress={() => change(minutes)} />
        ))}
      </View>
      <Text style={styles.hint}>
        {t('Korter maken kan, langer niet.', 'You can make it shorter, not longer.')}
        {coinsNote}
      </Text>
      <Button label={t('Bewaren', 'Save')} onPress={() => void save()} busy={busy} disabled={seconds >= sitting.seconds} />
      <Button label={t('Deze keer verwijderen', 'Delete this session')} variant="ghost" onPress={remove} disabled={busy} />
    </Sheet>
  );
}

function Step({ minutes, disabled, onPress }: { minutes: number; disabled: boolean; onPress: () => void }) {
  const Icon = minutes < 0 ? Minus : Plus;
  const label = `${Math.abs(minutes)} min`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={minutes < 0 ? t(`${label} korter`, `${label} shorter`) : t(`${label} langer`, `${label} longer`)}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.step, (pressed || disabled) && styles.pressed]}
    >
      <Icon color={COLORS.strong} size={14} />
      <Text style={styles.stepText}>{Math.abs(minutes)}</Text>
    </Pressable>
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
  steps: { flexDirection: 'row', justifyContent: 'center', gap: SPACING.sm, flexWrap: 'wrap' },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minWidth: 48,
    minHeight: 44,
    paddingHorizontal: SPACING.sm,
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    backgroundColor: COLORS.surface,
  },
  stepText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
});
