import { CalendarClock, Check } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppCudiTimeslot, AppCudiTimeslots } from '../api/contract';
import { fetchCudiTimeslots, releaseCudiTimeslot, reserveCudiTimeslot } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { GlassScroll } from '../components/head';
import { Card, CardList, Empty, ErrorState, Loading, Section, StaleNotice } from '../components/ui';
import { formatDay, formatTime } from '../format';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Een tijdslot kiezen om je cursussen af te halen, zoals *Tijdslot reserveren* op
 * cudi: per dag de vrije momenten, met hoeveel plaatsen er nog zijn.
 *
 * De regels zijn die van cudi (`lib/student-timeslots.ts` daar): niet voorbij,
 * niet volzet, één slot per dag als de cursusdienst dat vraagt, en verwijderen tot
 * een aantal uur voor de start. Dit scherm schakelt enkel knoppen uit; weigert
 * cudi toch, dan zegt een melding waarom.
 *
 * Bovenaan staat je tijdslot (of de uitleg wanneer je er nog geen hebt), en per
 * dag staan de momenten als rijen van een gegroepeerde lijst, met hoeveel er nog
 * vrij zijn en een navy knop om te kiezen. Een tik kiest meteen; er is geen
 * bevestiging, want een tijdslot verwijder je even makkelijk. Tot eind november
 * 2026 waren het drie tegels naast elkaar per dag, en die lazen als een rooster.
 */
export default function CudiTijdslotenScreen() {
  const { locale, viewer } = useApp();
  const resource = useResource(
    'cudi-tijdsloten',
    () => fetchCudiTimeslots(locale),
    `${locale}:${viewer?.id ?? 'anon'}`,
    Boolean(viewer),
  );
  const [state, setState] = useState<AppCudiTimeslots | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const data = state ?? resource.data;
  const title = t('Tijdslot', 'Time slot');
  const subtitle = t('Je cursussen afhalen bij de cursusdienst', 'Collect your course books at the course shop');

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (!data) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        {resource.loading ? (
          <Loading />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }
  if (!data.enabled) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        <Empty
          flush
          title={t('Geen tijdsloten nodig', 'No time slots needed')}
          hint={t('De cursusdienst werkt nu zonder tijdsloten. Kom gewoon langs tijdens de openingsuren.', 'The course shop works without time slots right now. Just come by during opening hours.')}
        />
      </GlassScroll>
    );
  }

  const reserve = async (slot: AppCudiTimeslot) => {
    setBusy(slot.id);
    try {
      const result = await reserveCudiTimeslot(locale, slot.id);
      if (result.ok) setState(result);
      else {
        Alert.alert(t('Niet gereserveerd', 'Not booked'), timeslotError(result.code, result.message));
        void resource.reload().then(() => setState(null));
      }
    } catch (error) {
      Alert.alert(t('Niet gereserveerd', 'Not booked'), messageFor(error instanceof Error ? error : null));
    } finally {
      setBusy(null);
    }
  };

  // Meteen verwijderen, zonder te vragen: een tijdslot neem je zo weer opnieuw.
  const release = async (registrationId: string) => {
    setBusy(registrationId);
    try {
      const result = await releaseCudiTimeslot(locale, registrationId);
      if (result.ok) setState(result);
      else Alert.alert(t('Niet verwijderd', 'Not removed'), timeslotError(result.code, result.message));
    } catch (error) {
      Alert.alert(t('Niet verwijderd', 'Not removed'), messageFor(error instanceof Error ? error : null));
    } finally {
      setBusy(null);
    }
  };

  const slotLabel = (start: string, end: string) =>
    `${formatDay(start, locale)}, ${formatTime(start, locale)} - ${formatTime(end, locale)}`;

  return (
    <GlassScroll
      title={title}
      subtitle={subtitle}
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh().then(() => setState(null))}
      contentContainerStyle={styles.content}
    >
      {/* Je tijdslot, of wat je hier doet als je er nog geen hebt. */}
      {data.mine.length > 0 ? (
        <Card featured>
          <View style={styles.mineHead}>
            <CalendarClock size={18} color={COLORS.okInk} />
            <Text style={[styles.title, styles.flex]}>{data.mine.length === 1 ? t('Je tijdslot', 'Your time slot') : t('Je tijdsloten', 'Your time slots')}</Text>
          </View>
          {data.mine.map((mine) => (
            <View key={mine.registrationId} style={styles.mineRow}>
              <Text style={[styles.body, styles.flex]}>{slotLabel(mine.start, mine.end)}</Text>
              {mine.cancelable ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(`${slotLabel(mine.start, mine.end)} verwijderen`, `Remove ${slotLabel(mine.start, mine.end)}`)}
                  disabled={busy !== null}
                  onPress={() => void release(mine.registrationId)}
                  hitSlop={4}
                  style={({ pressed }) => [styles.release, pressed && styles.pressed]}
                >
                  {busy === mine.registrationId ? (
                    <ActivityIndicator size="small" color={COLORS.strong} />
                  ) : (
                    <Text style={styles.releaseLabel}>{t('Verwijderen', 'Remove')}</Text>
                  )}
                </Pressable>
              ) : (
                <Text style={styles.hint}>{t('Staat vast', 'Confirmed')}</Text>
              )}
            </View>
          ))}
          {data.cutoffHours > 0 ? (
            <Text style={styles.hint}>
              {t(
                `Vanaf ${data.cutoffHours} uur voor de start staat een tijdslot vast. Kom je niet, dan telt dat als niet opgedaagd.`,
                `From ${data.cutoffHours} hours before the start a time slot is fixed. If you do not come, it counts as a no-show.`,
              )}
            </Text>
          ) : null}
        </Card>
      ) : (
        <Text style={styles.note}>
          {t('Kies wanneer je je cursussen komt halen.', 'Choose when you come to collect your course books.')}
          {data.oneTimeslotPerDay ? t(' Eén tijdslot per dag.', ' One time slot per day.') : ''}
        </Text>
      )}

      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      {data.days.length === 0 ? (
        <Text style={styles.note}>{t('Er staan nog geen tijdsloten open. Kijk later opnieuw.', 'There are no time slots open yet. Check again later.')}</Text>
      ) : (
        data.days.map((day) => (
          <Section key={day.date} title={formatDay(`${day.date}T12:00:00Z`, locale)}>
            <CardList inset={0}>
              {day.slots.map((slot) => {
                const free = slot.capacity - slot.taken;
                const off = (slot.full || slot.blockedByOtherSlot) && !slot.mine;
                const disabled = slot.mine || slot.full || slot.blockedByOtherSlot || busy !== null;
                return (
                  <Pressable
                    key={slot.id}
                    accessibilityRole="button"
                    accessibilityState={{ disabled, selected: slot.mine, busy: busy === slot.id }}
                    accessibilityLabel={`${formatTime(slot.start, locale)} - ${formatTime(slot.end, locale)}, ${
                      slot.mine ? t('jouw tijdslot', 'your time slot') : slot.full ? t('volzet', 'full') : t(`${free} vrij`, `${free} free`)
                    }`}
                    disabled={disabled}
                    onPress={() => void reserve(slot)}
                    style={({ pressed }) => [styles.slot, pressed && styles.rowPressed]}
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.slotTime, off && styles.slotTimeOff]}>
                        {formatTime(slot.start, locale)} - {formatTime(slot.end, locale)}
                      </Text>
                      <Text
                        style={[
                          styles.slotFree,
                          slot.full ? styles.slotFreeFull : free <= 2 ? styles.slotFreeLow : null,
                        ]}
                      >
                        {slot.full
                          ? t('Volzet', 'Full')
                          : slot.blockedByOtherSlot && !slot.mine
                            ? t(`${free} vrij, je hebt al een tijdslot op deze dag`, `${free} free, you already have a time slot on this day`)
                            : t(`${free} vrij`, `${free} free`)}
                      </Text>
                    </View>
                    {busy === slot.id ? (
                      <ActivityIndicator size="small" color={COLORS.strong} />
                    ) : slot.mine ? (
                      // Jouw slot in de kleur van wat gekozen is, met een vinkje.
                      <View style={styles.choose}>
                        <Check size={14} color={COLORS.onSelected} strokeWidth={2.6} />
                        <Text style={styles.chooseLabel}>{t('Jouw slot', 'Your slot')}</Text>
                      </View>
                    ) : !off ? (
                      <View style={styles.choose}>
                        <Text style={styles.chooseLabel}>{t('Kies', 'Pick')}</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </CardList>
          </Section>
        ))
      )}
    </GlassScroll>
  );
}

function timeslotError(code: string, message: string): string {
  switch (code) {
    case 'FULL':
      return t('Dit tijdslot is intussen volzet. Kies een ander.', 'This time slot is full in the meantime. Pick another one.');
    case 'SAME_DAY':
      return t('Je hebt al een tijdslot op deze dag. Verwijder dat eerst.', 'You already have a time slot on this day. Remove that one first.');
    case 'PASSED':
      return t('Dit tijdslot is al voorbij.', 'This time slot has already passed.');
    case 'NOT_FOUND':
      return t('Dit tijdslot bestaat niet meer.', 'This time slot no longer exists.');
    case 'ALREADY':
      return t('Je had dit tijdslot al.', 'You already had this time slot.');
    default:
      return message;
  }
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  rowPressed: { backgroundColor: COLORS.wash },
  title: { ...TYPE.headline, color: COLORS.ink },
  body: { ...TYPE.bodyText, color: COLORS.body },
  hint: { ...TYPE.footnote, color: COLORS.muted },
  // Een losse regel, op de lijn van de tekst in de cellen eronder.
  note: { ...TYPE.subhead, color: COLORS.muted, paddingHorizontal: SPACING.lg },

  mineHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  mineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line2,
  },
  // Verwijderen: een tweede keuze, als pil op een navy waas.
  release: {
    minHeight: 40,
    minWidth: 92,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.wash,
  },
  releaseLabel: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.strong },

  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 60,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  slotTime: { ...TYPE.headline, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  slotTimeOff: { color: COLORS.muted },
  slotFree: { ...TYPE.footnote, color: COLORS.okInk, marginTop: 2 },
  slotFreeLow: { color: COLORS.lowInk },
  slotFreeFull: { color: COLORS.muted },
  // Kiezen en je eigen slot: navy met wit, zoals een primaire knop en wat gekozen is.
  choose: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 36,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
  },
  chooseLabel: { ...TYPE.footnote, fontFamily: FONTS.bold, color: COLORS.onSelected },
});
