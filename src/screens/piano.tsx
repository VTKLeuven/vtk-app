import { ChevronDown, Music } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import type { AppPiano, AppPianoSlot } from '../api/contract';
import { cancelPianoSlot, fetchPiano, reservePianoSlot } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { GlassScroll } from '../components/head';
import { Prose } from '../components/Prose';
import {
  Button,
  Card,
  CardList,
  Empty,
  ErrorState,
  ListRow,
  Loading,
  Section,
  StaleNotice,
} from '../components/ui';
import { formatDay, formatTime } from '../format';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * De piano in het kasteel reserveren.
 *
 * Sinds eind november 2026 zoals Alma: onder de titel hoeveel uren je deze week
 * nog mag nemen en de dagen als vierkantjes, en daaronder de uren van de gekozen
 * dag als één lijst. Tot dan was elke dag een kaart vol knopjes met een naam
 * eronder, en zag je pas na lang scrollen welke uren van jou waren. Wat van jou is,
 * staat nu bovenaan ("Jouw uren"), los van de dag die je bekijkt.
 *
 * In Glas (eind november 2026) staan het quotum en de dagen onder de grote titel,
 * waar vroeger het gele vlak was. Wat van jou is, heeft de kleur van wat gekozen
 * is: navy bij "Jouw uren", een navy waas voor je uur in de lijst van de dag.
 * Elk vrij uur heeft zijn eigen knop "Neem" en is met één tik geboekt; daarom is
 * er hier geen gele knop, want dat zouden er dan evenveel zijn als vrije uren.
 *
 * De naam van wie een slot heeft, staat erbij. Dat is een keuze van de site en
 * geen lek: zo weet je met wie je kan ruilen. Daarom vraagt dit scherm ook een
 * login.
 */
export default function PianoScreen() {
  const router = useTabRouter();
  const { locale, viewer } = useApp();
  const resource = useResource('piano', () => fetchPiano(locale), locale, viewer !== null);
  const [busy, setBusy] = useState<string | null>(null);
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  const piano = resource.data;
  const days = piano?.days ?? [];
  // De gekozen dag, of anders de eerste dag waarop nog iets vrij is.
  const day =
    days.find((candidate) => candidate.date === chosenDay) ??
    days.find((candidate) => candidate.slots.some((slot) => slot.bookable)) ??
    days[0] ??
    null;

  const title = 'Piano';
  const subtitle = t('Het pianolokaal in het kasteel', 'The piano room in the castle');
  // Wat vroeger in het gele vlak stond, staat nu onder de titel.
  const headChildren = piano ? (
    <>
      <Quota piano={piano} />
      {days.length > 0 ? (
        <DaySquares piano={piano} selected={day?.date ?? null} onSelect={setChosenDay} />
      ) : null}
    </>
  ) : null;

  if (!viewer) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
          <Text style={styles.body}>{t('De agenda toont wie welk uur heeft, dus die staat achter een login.', 'The schedule shows who has which slot, so it is behind a login.')}</Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      </GlassScroll>
    );
  }

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (!piano) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        {resource.loading ? (
          <Loading label={t('Agenda ophalen', 'Loading schedule')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const press = async (slot: AppPianoSlot) => {
    setBusy(slot.startsAt);
    try {
      if (slot.state === 'MINE') {
        if (!slot.reservationId) return;
        await cancelPianoSlot(slot.reservationId);
      } else {
        await reservePianoSlot(slot.startsAt);
      }
      void resource.reload();
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), pianoErrorText(error));
      void resource.reload();
    } finally {
      setBusy(null);
    }
  };

  const confirmCancel = (slot: AppPianoSlot) => {
    Alert.alert(
      t('Reservatie loslaten', 'Release booking'),
      t(
        `Je laat ${formatDay(slot.startsAt, locale)} om ${formatTime(slot.startsAt, locale)} los. Het uur komt weer vrij voor iemand anders.`,
        `You release ${formatDay(slot.startsAt, locale)} at ${formatTime(slot.startsAt, locale)}. The slot becomes available for someone else.`,
      ),
      [
        { text: t('Houden', 'Keep'), style: 'cancel' },
        { text: t('Loslaten', 'Release'), style: 'destructive', onPress: () => void press(slot) },
      ],
    );
  };

  const full = piano.usedThisWeek >= piano.maxPerWeek;
  const mine = days.flatMap((candidate) => candidate.slots.filter((slot) => slot.state === 'MINE'));
  const free = day ? day.slots.filter((slot) => slot.bookable).length : 0;

  return (
    <GlassScroll
      title={title}
      subtitle={subtitle}
      headChildren={headChildren}
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      contentContainerStyle={styles.content}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      {mine.length > 0 ? (
        <Section title={t('Jouw uren', 'Your slots')}>
          <CardList inset={0} separatorInset={MINE_INSET}>
            {mine.map((slot) => {
              const start = formatTime(slot.startsAt, locale);
              const end = formatTime(slot.endsAt, locale);
              return (
                <ListRow
                  key={slot.startsAt}
                  leading={
                    <View style={styles.mineMark}>
                      <Music size={16} color={COLORS.onSelected} />
                    </View>
                  }
                  title={capitalize(formatDay(slot.startsAt, locale))}
                  subtitle={t(`${start} tot ${end}`, `${start} to ${end}`)}
                  accessory={
                    <SlotAction
                      label={t('Loslaten', 'Release')}
                      kind="quiet"
                      disabled={busy !== null}
                      onPress={() => confirmCancel(slot)}
                      accessibilityLabel={t(
                        `${formatDay(slot.startsAt, locale)} om ${start} loslaten`,
                        `Release ${formatDay(slot.startsAt, locale)} at ${start}`,
                      )}
                    />
                  }
                />
              );
            })}
          </CardList>
        </Section>
      ) : null}

      {day ? (
        <Section
          title={formatDay(`${day.date}T12:00:00.000Z`, locale)}
          right={
            <Text style={styles.dayCount}>
              {free === 0 ? t('Niets vrij', 'Nothing free') : free === 1 ? t('1 uur vrij', '1 slot free') : t(`${free} uur vrij`, `${free} slots free`)}
            </Text>
          }
        >
          <CardList inset={0}>
            {day.slots.map((slot) => (
              <SlotRow
                key={slot.startsAt}
                slot={slot}
                locale={locale}
                full={full}
                busy={busy}
                onReserve={() => void press(slot)}
                onCancel={() => confirmCancel(slot)}
              />
            ))}
          </CardList>
        </Section>
      ) : (
        <Empty
          flush
          title={t('Geen uren beschikbaar', 'No slots available')}
          hint={t('Er staan momenteel geen tijdsloten open. Dat kan aan een sluitingsperiode liggen.', 'There are no time slots open at the moment. That may be due to a closing period.')}
        />
      )}

      {piano.info ? (
        <View style={styles.cell}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: infoOpen }}
            onPress={() => setInfoOpen(!infoOpen)}
            style={({ pressed }) => [styles.infoRow, pressed && styles.rowPressed]}
          >
            <Text style={[styles.infoTitle, styles.flex]}>{t('Afspraken bij de piano', 'Piano rules')}</Text>
            <ChevronDown
              color={COLORS.muted}
              size={18}
              strokeWidth={2}
              style={infoOpen ? styles.chevronOpen : undefined}
            />
          </Pressable>
          {infoOpen ? (
            <View style={styles.info}>
              <Prose>{piano.info}</Prose>
            </View>
          ) : null}
        </View>
      ) : null}
    </GlassScroll>
  );
}

/** "Deze week 1 van 3", met een streepje per uur dat je mag nemen. */
function Quota({ piano }: { piano: AppPiano }) {
  const left = Math.max(0, piano.maxPerWeek - piano.usedThisWeek);
  return (
    <View
      style={styles.quota}
      accessible
      accessibilityLabel={t(
        `Deze week ${piano.usedThisWeek} van ${piano.maxPerWeek} uur genomen`,
        `${piano.usedThisWeek} of ${piano.maxPerWeek} slots taken this week`,
      )}
    >
      <View style={styles.pips}>
        {Array.from({ length: piano.maxPerWeek }, (_, index) => (
          <View key={index} style={[styles.pip, index < piano.usedThisWeek && styles.pipUsed]} />
        ))}
      </View>
      <Text style={styles.quotaText}>
        {left === 0
          ? t('Je zit aan je maximum voor deze week', 'You have reached your maximum for this week')
          : t(
              `Nog ${left} van ${piano.maxPerWeek} deze week, ${piano.slotMinutes} minuten elk`,
              `${left} of ${piano.maxPerWeek} left this week, ${piano.slotMinutes} minutes each`,
            )}
      </Text>
    </View>
  );
}

/**
 * De dagen als vierkantjes onder de titel, zoals bij Alma: wit wat open is, een
 * navy waas wat niets meer heeft, navy wat gekozen is, en een stip waar je een
 * uur hebt. Ze lopen tot tegen de rand van het scherm.
 */
function DaySquares({
  piano,
  selected,
  onSelect,
}: {
  piano: AppPiano;
  selected: string | null;
  onSelect: (date: string) => void;
}) {
  const layout = useLayout();
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t('nl-BE', 'en-GB'), { timeZone: 'UTC', ...options });
  const weekday = format({ weekday: 'short' });
  const dayOfMonth = format({ day: 'numeric' });
  const full = format({ weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.strip, { marginHorizontal: -layout.gutter }]}
      contentContainerStyle={[styles.squares, { paddingHorizontal: layout.gutter }]}
    >
      {piano.days.map((day) => {
        const noon = new Date(`${day.date}T12:00:00Z`);
        const active = day.date === selected;
        const own = day.slots.some((slot) => slot.state === 'MINE');
        const open = day.slots.some((slot) => slot.bookable);
        return (
          <Pressable
            key={day.date}
            accessibilityRole="button"
            accessibilityLabel={[full.format(noon), own ? t('je hebt hier een uur', 'you have a slot here') : null, open ? null : t('niets vrij', 'nothing free')]
              .filter(Boolean)
              .join(', ')}
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(day.date)}
            style={({ pressed }) => [
              styles.square,
              !open && !own && styles.squareOff,
              active && styles.squareActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.squareWeekday, active && styles.squareTextActive]} maxFontSizeMultiplier={1.3}>
              {weekday.format(noon).replace('.', '')}
            </Text>
            <Text style={[styles.squareDay, active && styles.squareTextActive]} maxFontSizeMultiplier={1.3}>
              {dayOfMonth.format(noon)}
            </Text>
            <View collapsable={false} style={[styles.squareDot, own && (active ? styles.squareDotActive : styles.squareDotOwn)]} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function SlotRow({
  slot,
  locale,
  full,
  busy,
  onReserve,
  onCancel,
}: {
  slot: AppPianoSlot;
  locale: 'nl' | 'en';
  full: boolean;
  busy: string | null;
  onReserve: () => void;
  onCancel: () => void;
}) {
  const start = formatTime(slot.startsAt, locale);
  const end = formatTime(slot.endsAt, locale);
  const mine = slot.state === 'MINE';
  const taken = slot.state === 'TAKEN';
  const status = mine ? t('Van jou', 'Yours') : taken ? (slot.takenByName ?? t('Bezet', 'Taken')) : slot.bookable ? t('Vrij', 'Free') : t('Nog niet te boeken', 'Not bookable yet');

  return (
    <View style={[styles.slot, mine && styles.slotMine]}>
      <View style={styles.time}>
        <Text style={[styles.timeStart, taken && styles.dim]}>{start}</Text>
        <Text style={styles.timeEnd}>{end}</Text>
      </View>
      <Text
        style={[styles.status, mine && styles.statusMine, (taken || (!slot.bookable && !mine)) && styles.dim]}
        numberOfLines={1}
      >
        {status}
      </Text>
      {mine ? (
        <SlotAction
          label={t('Loslaten', 'Release')}
          kind="quiet"
          disabled={busy !== null}
          onPress={onCancel}
          accessibilityLabel={t(`${start} loslaten`, `Release ${start}`)}
        />
      ) : slot.bookable ? (
        <SlotAction
          label={busy === slot.startsAt ? t('Even...', 'One moment...') : t('Neem', 'Take')}
          kind="primary"
          disabled={busy !== null || full}
          onPress={onReserve}
          accessibilityLabel={full ? t(`${start}, je zit aan je maximum`, `${start}, you have reached your maximum`) : t(`${start} tot ${end} nemen`, `Take ${start} to ${end}`)}
        />
      ) : null}
    </View>
  );
}

/** Een knopje in een rij: navy om te nemen, een navy waas om los te laten. */
function SlotAction({
  label,
  kind,
  disabled,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  kind: 'primary' | 'quiet';
  disabled: boolean;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.action,
        kind === 'primary' ? styles.actionPrimary : styles.actionQuiet,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.actionLabel, kind === 'primary' && styles.actionLabelPrimary]} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
    </Pressable>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** De melding bij een geweigerde reservatie; de codes komen van de server. */
function pianoErrorText(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return t('Geen verbinding met vtk.be. Probeer het straks opnieuw.', 'No connection to vtk.be. Try again later.');
  }
  switch (error.code) {
    case 'TAKEN':
      return t('Iemand was je net voor met dit uur.', 'Someone just beat you to this slot.');
    case 'WEEK_LIMIT':
      return t('Je zit aan je maximum voor deze week. Laat eerst een ander uur los.', 'You have reached your maximum for this week. Release another slot first.');
    case 'PAST':
      return t('Dat uur is voorbij.', 'That slot has passed.');
    case 'BEYOND_HORIZON':
      return t('Zo ver vooruit kan je nog niet boeken.', 'You cannot book that far ahead yet.');
    case 'NOT_FOUND':
      return t('Dat uur bestaat niet meer in de agenda.', 'That slot no longer exists in the schedule.');
    default:
      return error.message;
  }
}

/** Het navy rondje voor een uur van jou. */
const MARK = 34;
/** Waar de haarlijn begint in "Jouw uren": na het rondje, op de lijn van de tekst. */
const MINE_INSET = SPACING.lg + MARK + SPACING.md;

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  title: { ...TYPE.headline, color: COLORS.ink },
  body: { ...TYPE.bodyText, color: COLORS.body },

  quota: { gap: SPACING.sm },
  pips: { flexDirection: 'row', gap: 6 },
  pip: { flex: 1, maxWidth: 56, height: 8, borderRadius: 4, backgroundColor: COLORS.line2 },
  pipUsed: { backgroundColor: COLORS.strong },
  quotaText: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.strong },

  strip: { flexGrow: 0, flexShrink: 0 },
  squares: { gap: 6 },
  // Echt vierkant; de stip zweeft onderaan en duwt de dag niet omhoog.
  square: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    backgroundColor: COLORS.surface,
  },
  squareOff: { backgroundColor: COLORS.wash },
  squareActive: { backgroundColor: COLORS.selected },
  squareWeekday: {
    ...TYPE.caption2,
    fontFamily: FONTS.semibold,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: COLORS.strong,
  },
  squareDay: { ...TYPE.headline, fontFamily: FONTS.bold, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  squareTextActive: { color: COLORS.onSelected },
  // Doorzichtig als basis: een rond vlak dat pas later een kleur krijgt, tekent
  // Android vierkant.
  squareDot: {
    position: 'absolute',
    bottom: 6,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'transparent',
  },
  squareDotOwn: { backgroundColor: COLORS.strong },
  squareDotActive: { backgroundColor: COLORS.onSelected },

  dayCount: { ...TYPE.footnote, color: COLORS.muted },

  mineMark: {
    width: MARK,
    height: MARK,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.selected,
  },

  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 60,
    paddingVertical: 10,
    paddingHorizontal: SPACING.lg,
  },
  // Je eigen uur in de lijst van de dag: een navy waas over de hele rij.
  slotMine: { backgroundColor: COLORS.wash },
  time: { width: 56 },
  timeStart: { ...TYPE.headline, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  timeEnd: { ...TYPE.footnote, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  status: { ...TYPE.bodyText, flex: 1, color: COLORS.body },
  statusMine: { fontFamily: FONTS.semibold, color: COLORS.strong },
  dim: { color: COLORS.muted },

  action: {
    minHeight: 34,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionPrimary: { backgroundColor: COLORS.selected },
  actionQuiet: { backgroundColor: COLORS.wash },
  actionLabel: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.strong },
  actionLabelPrimary: { color: COLORS.onSelected },

  cell: { backgroundColor: COLORS.surface, borderRadius: RADIUS.cell, overflow: 'hidden' },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 48,
    paddingVertical: 11,
    paddingHorizontal: SPACING.lg,
  },
  rowPressed: { backgroundColor: COLORS.wash },
  infoTitle: { ...TYPE.bodyText, color: COLORS.ink },
  info: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.lg },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
});
