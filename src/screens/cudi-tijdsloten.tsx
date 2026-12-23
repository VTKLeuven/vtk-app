import { CalendarClock, CalendarPlus } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { AppCudiTimeslot, AppCudiTimeslots } from '../api/contract';
import { fetchCudiTimeslots, releaseCudiTimeslot, reserveCudiTimeslot } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { chooseCalendar } from '../addToCalendar';
import { YellowHead } from '../components/YellowHead';
import { Button, Card, CardList, Empty, ErrorState, Loading, StaleNotice } from '../components/ui';
import { formatDay, formatTime } from '../format';
import { capital } from '../components/planning/BlokForms';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { CARD_SHADOW } from '../components/HomeSection';
import { t } from '../i18n';
import { dayKeyOf } from '../monthGrid';
import { TabBarSpacer } from '../components/TabBar';

/**
 * Een tijdslot kiezen om je cursussen af te halen, zoals *Tijdslot reserveren* op
 * cudi: per dag de vrije momenten, met hoeveel plaatsen er nog zijn.
 *
 * De regels zijn die van cudi (`lib/student-timeslots.ts` daar): niet voorbij,
 * niet volzet, één slot per dag als de cursusdienst dat vraagt, en verwijderen tot
 * een aantal uur voor de start. Dit scherm schakelt enkel knoppen uit; weigert
 * cudi toch, dan zegt een melding waarom.
 *
 * Sinds eind november 2026 in de gele kop: daarin staat je tijdslot (of de uitleg
 * wanneer je er nog geen hebt), en per dag staan de momenten als rijen in één
 * witte kaart, met hoeveel er nog vrij zijn en een knop om te kiezen. Tot dan
 * waren het drie tegels naast elkaar per dag, en die lazen als een rooster.
 */
export default function CudiTijdslotenScreen() {
  const router = useTabRouter();
  const { bootstrap, locale, viewer } = useApp();
  const resource = useResource(
    'cudi-tijdsloten',
    () => fetchCudiTimeslots(locale),
    `${locale}:${viewer?.id ?? 'anon'}`,
    Boolean(viewer),
  );
  const [busy, setBusy] = useState<string | null>(null);

  const data = resource.data;
  const head = (extra?: React.ReactNode) => (
    <YellowHead title={t('Tijdslot', 'Time slot')} subtitle={t('Je cursussen afhalen bij de cursusdienst', 'Collect your course books at the course shop')} back>
      {extra}
    </YellowHead>
  );

  // Een oud adres of een verlopen login: zonder account is er niets op te halen.
  if (!viewer) {
    return (
      <View style={styles.root}>
        {head()}
        <View style={styles.login}>
          <Card>
            <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
            <Text style={styles.hint}>{t('Een tijdslot hangt aan je account.', 'A time slot is linked to your account.')}</Text>
            <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
          </Card>
        </View>
      </View>
    );
  }
  if (resource.loading && !data) {
    return (
      <View style={styles.root}>
        {head()}
        <Loading />
      </View>
    );
  }
  if (!data) {
    return (
      <View style={styles.root}>
        {head()}
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      </View>
    );
  }
  if (!data.enabled) {
    return (
      <View style={styles.root}>
        {head()}
        <Empty
          title={t('Geen tijdsloten nodig', 'No time slots needed')}
          hint={t('De cursusdienst werkt nu zonder tijdsloten. Kom gewoon langs tijdens de openingsuren.', 'The course shop works without time slots right now. Just come by during opening hours.')}
        />
      </View>
    );
  }

  const reserve = async (slot: AppCudiTimeslot) => {
    setBusy(slot.id);
    try {
      const result = await reserveCudiTimeslot(locale, slot.id);
      // Ook in de cache: Home en Studies tonen hetzelfde tijdslot.
      if (result.ok) resource.replace(result, true);
      else {
        Alert.alert(t('Niet gereserveerd', 'Not booked'), timeslotError(result.code, result.message));
        void resource.reload();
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
      if (result.ok) resource.replace(result, true);
      else Alert.alert(t('Niet verwijderd', 'Not removed'), timeslotError(result.code, result.message));
    } catch (error) {
      Alert.alert(t('Niet verwijderd', 'Not removed'), messageFor(error instanceof Error ? error : null));
    } finally {
      setBusy(null);
    }
  };

  /**
   * Een ander uur op dezelfde dag: eerst je oude weg, dan het nieuwe, want cudi laat er maar één per dag toe.
   * Lukt het nieuwe niet, dan proberen we je oude terug te nemen.
   */
  const move = async (slot: AppCudiTimeslot, old: AppCudiTimeslots['mine'][number]) => {
    setBusy(slot.id);
    const failed = t('Niet verplaatst', 'Not moved');
    try {
      const gone = await releaseCudiTimeslot(locale, old.registrationId);
      if (!gone.ok) return Alert.alert(failed, timeslotError(gone.code, gone.message));
      resource.replace(gone, true);
      const next = await reserveCudiTimeslot(locale, slot.id).catch(() => null);
      if (next?.ok) return resource.replace(next, true);
      const why = next ? timeslotError(next.code, next.message) : t('De cursusdienst antwoordde niet.', 'The course shop did not answer.');
      const back = await reserveCudiTimeslot(locale, old.timeslotId).catch(() => null);
      if (back?.ok) {
        resource.replace(back, true);
        Alert.alert(failed, `${why} ${t('Je oude tijdslot staat er nog.', 'You still have your old time slot.')}`);
      } else {
        Alert.alert(failed, `${why} ${t('Je oude tijdslot konden we niet terugnemen. Kijk welk tijdslot er nu staat, en kies er anders een.', 'We could not take your old time slot back. Check which time slot you have now, and pick one if there is none.')}`);
        void resource.reload();
      }
    } catch (error) {
      Alert.alert(failed, messageFor(error instanceof Error ? error : null));
      void resource.reload();
    } finally {
      setBusy(null);
    }
  };
  const askMove = (slot: AppCudiTimeslot, old: AppCudiTimeslots['mine'][number]) =>
    Alert.alert(
      t('Je tijdslot verplaatsen?', 'Move your time slot?'),
      t(
        `Van ${formatTime(old.start, locale)} naar ${formatTime(slot.start, locale)}, op ${formatDay(slot.start, locale)}.`,
        `From ${formatTime(old.start, locale)} to ${formatTime(slot.start, locale)}, on ${formatDay(slot.start, locale)}.`,
      ),
      [
        { text: t('Annuleren', 'Cancel'), style: 'cancel' },
        { text: t('Verplaatsen', 'Move'), onPress: () => void move(slot, old) },
      ],
    );

  const slotLabel = (start: string, end: string) =>
    `${formatDay(start, locale)}, ${formatTime(start, locale)} - ${formatTime(end, locale)}`;

  // In het geel: je tijdslot, of wat je hier doet als je er nog geen hebt.
  const mineCard =
    data.mine.length > 0 ? (
      <View style={styles.mine}>
        <View style={styles.mineHead}>
          <CalendarClock size={18} color={COLORS.okInk} />
          <Text style={[styles.title, styles.flex]}>{data.mine.length === 1 ? t('Je tijdslot', 'Your time slot') : t('Je tijdsloten', 'Your time slots')}</Text>
        </View>
        {data.mine.map((mine) => (
          <View key={mine.registrationId} style={styles.mineRow}>
            <Text style={[styles.body, styles.flex]}>{slotLabel(mine.start, mine.end)}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t(`${slotLabel(mine.start, mine.end)} in je agenda zetten`, `Add ${slotLabel(mine.start, mine.end)} to your calendar`)}
              hitSlop={4}
              onPress={() =>
                chooseCalendar(
                  {
                    title: t('Cursussen afhalen', 'Collect course books'),
                    start: mine.start,
                    end: mine.end,
                    location: t('Cursusdienst VTK', 'VTK course shop'),
                    notes: t('Verwijder je dit tijdslot, haal dit dan zelf weg.', 'If you remove this time slot, remove this yourself.'),
                  },
                  locale,
                  bootstrap?.abilities?.planning === true,
                )
              }
              style={({ pressed }) => [styles.calendar, pressed && styles.pressed]}
            >
              <CalendarPlus size={17} color={COLORS.strong} />
            </Pressable>
            {mine.cancelable ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(`${slotLabel(mine.start, mine.end)} verwijderen`, `Remove ${slotLabel(mine.start, mine.end)}`)}
                disabled={busy !== null}
                onPress={() => void release(mine.registrationId)}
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
              `From ${data.cutoffHours} hours before the start a time slot is final. If you do not come, that counts as a no-show.`,
            )}
          </Text>
        ) : null}
      </View>
    ) : null;

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={resource.refreshing}
            tintColor={COLORS.strong}
            onRefresh={() => void resource.refresh()}
          />
        }
      >
        <View style={styles.overscroll} />
        {head(mineCard)}
        <View style={styles.content}>
          {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
          {/* Onder het geel en niet erin (eind november 2026): het is uitleg, geen kop. */}
          {mineCard ? null : (
            <Text style={styles.lead}>
              {t('Kies wanneer je je cursussen komt halen.', 'Choose when you come to collect your course books.')}
              {data.oneTimeslotPerDay ? t(' Eén tijdslot per dag.', ' One time slot per day.') : ''}
            </Text>
          )}

          {data.days.length === 0 ? (
            <Text style={styles.hint}>{t('Er staan nog geen tijdsloten open. Kijk later opnieuw.', 'There are no time slots open yet. Check again later.')}</Text>
          ) : (
            data.days.map((day) => (
              <View key={day.date} style={styles.day}>
                <Text accessibilityRole="header" style={styles.dayName}>
                  {capital(formatDay(`${day.date}T12:00:00Z`, locale))}
                </Text>
                <CardList>
                  {day.slots.map((slot) => {
                    const free = slot.capacity - slot.taken;
                    // Je hebt die dag al een ander: dan verplaats je dat, zolang het nog los te maken is.
                    const old =
                      slot.blockedByOtherSlot && !slot.mine && !slot.full
                        ? data.mine.find((mine) => mine.cancelable && dayKeyOf(mine.start) === day.date) ?? null
                        : null;
                    const off = (slot.full || (slot.blockedByOtherSlot && !old)) && !slot.mine;
                    const disabled = slot.mine || off || busy !== null;
                    return (
                      <Pressable
                        key={slot.id}
                        accessibilityRole="button"
                        accessibilityState={{ disabled, selected: slot.mine, busy: busy === slot.id }}
                        accessibilityLabel={`${formatTime(slot.start, locale)} - ${formatTime(slot.end, locale)}, ${
                          slot.mine ? t('jouw tijdslot', 'your time slot') : slot.full ? t('volzet', 'full') : t(`${free} vrij`, `${free} free`)
                        }${old ? t(', je tijdslot hierheen verplaatsen', ', move your time slot here') : ''}`}
                        disabled={disabled}
                        onPress={() => (old ? askMove(slot, old) : void reserve(slot))}
                        style={({ pressed }) => [styles.slot, pressed && styles.pressed]}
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
                              : slot.blockedByOtherSlot && !slot.mine && !old
                                ? t(`${free} vrij, je hebt al een tijdslot op deze dag`, `${free} free, you already have a time slot on this day`)
                                : t(`${free} vrij`, `${free} free`)}
                          </Text>
                        </View>
                        {busy === slot.id ? (
                          <ActivityIndicator size="small" color={COLORS.strong} />
                        ) : slot.mine ? (
                          <View style={[styles.choose, styles.chooseMine]}>
                            <Text style={[styles.chooseLabel, styles.chooseLabelMine]}>{t('Jouw slot', 'Your slot')}</Text>
                          </View>
                        ) : !off ? (
                          <View style={styles.choose}>
                            <Text style={styles.chooseLabel}>{old ? t('Verplaats', 'Move') : t('Kies', 'Pick')}</Text>
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </CardList>
              </View>
            ))
          )}
        </View>
        <TabBarSpacer />
      </ScrollView>
    </View>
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
  root: { flex: 1, backgroundColor: COLORS.paper },
  scroll: { paddingBottom: SPACING.xxl },
  // Wat boven de kop verschijnt als je op iOS omlaag trekt: geel, zoals de kop.
  overscroll: {
    position: 'absolute',
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: COLORS.head,
  },
  content: { paddingHorizontal: SPACING.xl - 4, paddingTop: SPACING.xl - 2, gap: SPACING.xl },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  login: { padding: SPACING.lg },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  lead: { fontFamily: FONTS.medium, fontSize: 14, lineHeight: 20, color: COLORS.body, marginBottom: -SPACING.sm },

  // Je tijdslot: een witte kaart in het geel.
  mine: { backgroundColor: COLORS.surface, borderRadius: 20, padding: SPACING.lg, gap: SPACING.sm, ...CARD_SHADOW },
  mineHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  mineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line2,
  },
  calendar: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, backgroundColor: COLORS.paper },
  release: {
    minHeight: 40,
    minWidth: 92,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.paper,
  },
  releaseLabel: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.strong },

  day: { gap: SPACING.sm },
  dayName: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    letterSpacing: -0.4,
    color: COLORS.strong,
    paddingHorizontal: SPACING.xs,
  },
  slot: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 60, paddingVertical: SPACING.sm },
  slotTime: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  slotTimeOff: { color: COLORS.muted },
  slotFree: { ...TYPE.small, color: COLORS.okInk, marginTop: 2 },
  slotFreeLow: { color: COLORS.lowInk },
  slotFreeFull: { color: COLORS.muted },
  choose: {
    height: 36,
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.band,
  },
  chooseMine: { backgroundColor: COLORS.yellow },
  chooseLabel: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.yellow },
  chooseLabelMine: { color: COLORS.onYellow },
});
