import * as Linking from 'expo-linking';
import { Check, Globe, Phone, Plus } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
  type ViewInstance,
} from 'react-native';
import type Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '../api/client';
import type { AppShift } from '../api/contract';
import {
  fetchShifts,
  registerForShift,
  setShiftReplaceable,
  unregisterFromShift,
} from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { BAR_ROW, GlassScroll } from '../components/head';
import { IconButton } from '../components/IconButton';
import { RewardCoins } from '../components/RewardCoins';
import { Prose } from '../components/Prose';
import { Button, Card, CardList, Empty, ErrorState, Loading, Section, StaleNotice, Toggle } from '../components/ui';
import { formatDay, formatTime } from '../format';
import { dayKeyOf, todayKey } from '../monthGrid';
import { addDays } from '../planning/grid';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/** Tot zoveel plaatsen tonen we bolletjes; daarboven "3/12". */
const MAX_PIPS = 6;

/**
 * Shiften: de agenda van /shift.
 *
 * Per dag de shiften onder elkaar, met het uur, de naam, de plaats, wat ze
 * opleveren, bolletjes voor de bezette plaatsen en een ronde knop om in te
 * schrijven. Alles staat op één pagina; de dagen staan als vierkantjes onder de
 * titel (zoals bij Alma en Piano), en een tik erop schuift naar die dag. Bij het
 * scrollen volgt het vierkantje de dag die bovenaan staat.
 *
 * In Glas (eind november 2026) is elke dag een gegroepeerde lijst: een kop in
 * kapitalen met de datum en de shiften als rijen in één witte cel. Tot dan stond
 * de datum in de marge met een gele lijn ernaast (voorstel B); op een smalle
 * telefoon liet die marge te weinig plaats voor de naam van een shift.
 *
 * Je eigen shiften staan ertussen, met "Jij" in de kleur van wat gekozen is. Tik
 * een rij aan voor de uitleg, wie er nog op staat, de keuze om je plaats af te
 * staan en uitschrijven.
 *
 * Bij een bijrijdshift (zoals C&G) waarop je staat, tonen de details wie er
 * rijdt, met een knop om te bellen; de server stuurt dat enkel voor je eigen
 * shift (`ride`).
 *
 * Alle regels staan op de server. Of je nog kan uitschrijven is een veld dat de
 * API meestuurt (`canUnregister`) en geen berekening hier: de 24-uursgrens en de
 * bedenktijd na een misklik horen op één plek te leven, en dat is de plek die ze
 * ook afdwingt.
 */
export default function ShiftenScreen() {
  const router = useTabRouter();
  const { locale, viewer } = useApp();
  const insets = useSafeAreaInsets();
  const resource = useResource('shiften', () => fetchShifts(locale), locale, viewer !== null);
  const days = useMemo(() => {
    const all = [...(resource.data?.mine ?? []), ...(resource.data?.available ?? [])].sort((a, b) =>
      a.start.localeCompare(b.start),
    );
    return groupByDay(all);
  }, [resource.data]);

  const scroller = useRef<Animated.ScrollView>(null);
  // Waar elke dag begint in de hele scrollinhoud (zie `measure`).
  const offsets = useRef<Record<string, number>>({});
  const dayViews = useRef<Record<string, ViewInstance | null>>({});
  const [current, setCurrent] = useState<string | null>(null);
  // Een tik op een dag scrolt; tot dat scrollen gedaan is, telt de stand van de
  // scroll niet als keuze, anders springt het vierkantje over de tussenliggende dagen.
  const jumping = useRef(false);
  const selected = current && days.some((day) => day.key === current) ? current : (days[0]?.key ?? null);

  // De balk zweeft over de inhoud: een dag staat pas bovenaan als hij eronder
  // uitkomt, niet als hij de rand van het scherm raakt.
  const barHeight = insets.top + BAR_ROW;

  /**
   * Meet waar een dag begint tegenover de scrollinhoud zelf, en niet tegenover
   * zijn ouder: de grote titel en de dagen onder de titel staan erboven en tellen
   * mee. `onLayout` alleen geeft enkel de plaats in de inhoud onder de kop.
   */
  const measure = useCallback((key: string) => {
    const node = dayViews.current[key];
    const content = scroller.current?.getInnerViewRef();
    if (!node || !content) return;
    node.measureLayout(content, (_left, top) => {
      offsets.current[key] = top;
    });
  }, []);

  const jumpTo = (key: string) => {
    const y = offsets.current[key];
    if (y === undefined) return;
    jumping.current = true;
    setCurrent(key);
    scroller.current?.scrollTo({ y: Math.max(0, y - barHeight - SPACING.md), animated: true });
  };

  // Een vaste functie, want `GlassScroll` bouwt zijn scrollhandler opnieuw zodra
  // ze verandert; enkel nieuwe gegevens of een andere balk maken een nieuwe.
  const onScrollY = useCallback(
    (y: number) => {
      if (jumping.current) return;
      let found = days[0]?.key ?? null;
      for (const day of days) {
        const top = offsets.current[day.key];
        if (top !== undefined && top - barHeight - SPACING.xl <= y) found = day.key;
      }
      if (found) setCurrent(found);
    },
    [days, barHeight],
  );

  const title = t('Shiften', 'Shifts');
  const subtitle = t('Help mee en verdien bonnetjes', 'Help out and earn vouchers');

  if (!viewer) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
          <Text style={styles.body}>{t('Inschrijven op een shift hangt aan je account.', 'Signing up for a shift is linked to your account.')}</Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      </GlassScroll>
    );
  }

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (!resource.data) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        {resource.loading ? (
          <Loading label={t('Shiften ophalen', 'Loading shifts')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  return (
    <GlassScroll
      ref={scroller}
      title={title}
      subtitle={subtitle}
      headChildren={
        days.length > 0 ? <DaySquares days={days} selected={selected} locale={locale} onSelect={jumpTo} /> : null
      }
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      onScrollY={onScrollY}
      // Alles wat de inhoud hoger of lager maakt (een melding, een rij die
      // openklapt, een titel die anders afbreekt), schuift de dagen op.
      onContentSizeChange={() => {
        for (const day of days) measure(day.key);
      }}
      onMomentumScrollEnd={() => {
        jumping.current = false;
      }}
      onScrollEndDrag={() => {
        jumping.current = false;
      }}
      onScrollBeginDrag={() => {
        jumping.current = false;
      }}
      contentContainerStyle={styles.content}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      {days.length === 0 ? (
        <Empty
          flush
          title={t('Geen shiften', 'No shifts')}
          hint={t('Er staat nu niets open. Nieuwe shiften verschijnen hier zodra ze ingepland zijn.', 'Nothing is open right now. New shifts show up here as soon as they are scheduled.')}
        />
      ) : null}

      {days.map((day) => (
        <View
          key={day.key}
          ref={(node) => {
            dayViews.current[day.key] = node;
          }}
          onLayout={() => measure(day.key)}
        >
          <Section title={dayLabel(day.key, day.shifts[0].start, locale)}>
            <CardList inset={0}>
              {day.shifts.map((shift) => (
                <ShiftRow
                  key={shift.id}
                  shift={shift}
                  locale={locale}
                  onChanged={() => void resource.reload()}
                />
              ))}
            </CardList>
          </Section>
        </View>
      ))}
    </GlassScroll>
  );
}

function groupByDay(shifts: AppShift[]): { key: string; shifts: AppShift[] }[] {
  const days = new Map<string, AppShift[]>();
  for (const shift of shifts) {
    const key = dayKeyOf(shift.start);
    days.set(key, [...(days.get(key) ?? []), shift]);
  }
  return [...days.entries()].map(([key, items]) => ({ key, shifts: items }));
}

const brussels = (locale: 'nl' | 'en', options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-BE', { timeZone: 'Europe/Brussels', ...options });

/** De kop van een dag: "maandag 30 november", met vandaag en morgen ervoor. */
function dayLabel(dayKey: string, iso: string, locale: 'nl' | 'en'): string {
  const today = todayKey();
  const word = dayKey === today ? t('Vandaag', 'Today') : dayKey === addDays(today, 1) ? t('Morgen', 'Tomorrow') : null;
  const date = formatDay(iso, locale);
  return word ? `${word}, ${date}` : date;
}

/**
 * De dagen met shiften als vierkantjes onder de titel, met een stip waar je zelf
 * op staat. Een dag waar alles volzet is, staat op een navy waas; de gekozen dag
 * is navy.
 */
function DaySquares({
  days,
  selected,
  locale,
  onSelect,
}: {
  days: { key: string; shifts: AppShift[] }[];
  selected: string | null;
  locale: 'nl' | 'en';
  onSelect: (key: string) => void;
}) {
  const layout = useLayout();
  const strip = useRef<ScrollViewInstance>(null);
  const offsets = useRef<Record<string, number>>({});
  useEffect(() => {
    const x = selected ? offsets.current[selected] : undefined;
    if (x !== undefined) strip.current?.scrollTo({ x: Math.max(0, x - SPACING.xl), animated: true });
  }, [selected]);

  return (
    <ScrollView
      ref={strip}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.strip, { marginHorizontal: -layout.gutter }]}
      contentContainerStyle={[styles.squares, { paddingHorizontal: layout.gutter }]}
    >
      {days.map((day) => {
        const date = new Date(day.shifts[0].start);
        const active = day.key === selected;
        const mine = day.shifts.some((shift) => shift.registered);
        const open = day.shifts.filter((shift) => shift.canRegister).length;
        return (
          <Pressable
            key={day.key}
            onLayout={(event) => {
              offsets.current[day.key] = event.nativeEvent.layout.x;
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={[
              formatDay(day.shifts[0].start, locale),
              mine ? t('je staat op een shift', 'you are on a shift') : null,
              open === 0 ? t('alles volzet', 'all full') : t(`${open} met plaats`, `${open} with spots left`),
            ]
              .filter(Boolean)
              .join(', ')}
            onPress={() => onSelect(day.key)}
            style={({ pressed }) => [
              styles.square,
              open === 0 && !mine && styles.squareOff,
              active && styles.squareActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.squareWeekday, active && styles.squareTextActive]} maxFontSizeMultiplier={1.3}>
              {brussels(locale, { weekday: 'short' }).format(date).replace('.', '')}
            </Text>
            <Text style={[styles.squareDay, active && styles.squareTextActive]} maxFontSizeMultiplier={1.3}>
              {brussels(locale, { day: 'numeric' }).format(date)}
            </Text>
            <View collapsable={false} style={[styles.squareDot, mine && styles.squareDotMine, mine && active && styles.squareDotActive]} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Een bolletje per plaats, gevuld wat bezet is; bij veel plaatsen "3/12". */
function Spots({ shift }: { shift: AppShift }) {
  const label = t(
    `${shift.takenSpots} van ${shift.maxParticipants} plaatsen bezet`,
    `${shift.takenSpots} of ${shift.maxParticipants} spots taken`,
  );
  if (shift.maxParticipants > MAX_PIPS) {
    return (
      <Text style={styles.spotsText} accessibilityLabel={label}>
        {shift.takenSpots}/{shift.maxParticipants}
      </Text>
    );
  }
  return (
    <View style={styles.pips} accessible accessibilityLabel={label}>
      {Array.from({ length: shift.maxParticipants }, (_, index) => (
        <View collapsable={false} key={index} style={[styles.pip, index < shift.takenSpots && styles.pipTaken]} />
      ))}
    </View>
  );
}

function ShiftRow({
  shift,
  locale,
  onChanged,
}: {
  shift: AppShift;
  locale: 'nl' | 'en';
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  // Voor het inschrijven: mag een student deze plaats later innemen? Op een
  // shift waar je al op staat, is het de opgeslagen keuze.
  const [replaceable, setReplaceable] = useState(shift.replaceable ?? false);

  const act = async (kind: 'register' | 'unregister') => {
    setBusy(true);
    try {
      if (kind === 'register') {
        await registerForShift(shift.id, { replaceable: shift.replaceableOption && replaceable });
      } else await unregisterFromShift(shift.id);
      onChanged();
    } catch (error) {
      Alert.alert(
        kind === 'register' ? t('Inschrijven lukte niet', 'Signing up failed') : t('Uitschrijven lukte niet', 'Unregistering failed'),
        shiftErrorText(error),
      );
      // Ook bij een fout opnieuw ophalen: "vol" en "al begonnen" betekenen
      // allebei dat dit scherm achterloopt.
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const confirmUnregister = () => {
    Alert.alert(
      t('Uitschrijven', 'Unregister'),
      t(
        `Je schrijft je uit voor ${shift.name} op ${formatDay(shift.start, locale)}. De plaats komt weer vrij voor iemand anders.`,
        `You unregister from ${shift.name} on ${formatDay(shift.start, locale)}. The spot becomes available for someone else.`,
      ),
      [
        { text: t('Blijven staan', 'Stay'), style: 'cancel' },
        { text: t('Uitschrijven', 'Unregister'), style: 'destructive', onPress: () => void act('unregister') },
      ],
    );
  };

  /**
   * Achteraf omzetten: meteen tonen, en bij een fout terugzetten en het zeggen.
   * Er is geen apart opslaan; de schakelaar ís de keuze.
   */
  const toggleReplaceable = async (next: boolean) => {
    setReplaceable(next);
    try {
      await setShiftReplaceable(shift.id, next);
      onChanged();
    } catch (error) {
      setReplaceable(!next);
      Alert.alert(t('Niet opgeslagen', 'Not saved'), shiftErrorText(error));
    }
  };

  const full = shift.takenSpots >= shift.maxParticipants;
  const driver = shift.ride?.driver ?? null;

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={t(
          `${shift.name}, ${formatTime(shift.start, locale)} tot ${formatTime(shift.end, locale)}, ${shift.location}`,
          `${shift.name}, ${formatTime(shift.start, locale)} to ${formatTime(shift.end, locale)}, ${shift.location}`,
        )}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [styles.shiftRow, pressed && styles.rowPressed]}
      >
        <View style={styles.flex}>
          <Text style={styles.time}>
            {formatTime(shift.start, locale)} - {formatTime(shift.end, locale)}
          </Text>
          <Text style={[styles.shiftName, shift.registered && styles.shiftNameMine]} numberOfLines={2}>
            {shift.name}
          </Text>
          <View style={styles.meta}>
            <Text style={[styles.hint, styles.metaText]} numberOfLines={1}>
              {[shift.location, shift.openToInternationals ? 'English ok' : null].filter(Boolean).join(' · ')}
            </Text>
            {shift.reward > 0 ? (
              <RewardCoins
                display={String(shift.reward)}
                label={`${shift.reward} ${shift.reward === 1 ? t('bonnetje', 'voucher') : t('bonnetjes', 'vouchers')}`}
                size="sm"
              />
            ) : null}
          </View>
        </View>
        {shift.registered ? (
          <View style={styles.mineTag}>
            <Check size={14} color={COLORS.onSelected} strokeWidth={2.8} />
            <Text style={styles.mineTagText}>{t('Jij', 'You')}</Text>
          </View>
        ) : (
          <>
            <Spots shift={shift} />
            {shift.canRegister ? (
              <IconButton
                icon={Plus}
                size={36}
                accessibilityLabel={t(`Inschrijven voor ${shift.name}`, `Sign up for ${shift.name}`)}
                disabled={busy}
                onPress={() => void act('register')}
              />
            ) : (
              <Text style={styles.closed}>{full ? t('Volzet', 'Full') : t('Gesloten', 'Closed')}</Text>
            )}
          </>
        )}
      </Pressable>

      {open ? (
        <View style={styles.details}>
          {shift.openToInternationals ? (
            <View style={styles.factRow}>
              <Globe color={COLORS.muted} size={14} />
              <Text style={styles.hint}>{t('Ook zonder Nederlands', 'Also without Dutch')}</Text>
            </View>
          ) : null}
          {shift.description ? <Text style={styles.body}>{shift.description}</Text> : null}
          {shift.instructions ? <Prose>{shift.instructions}</Prose> : null}

          {/* Een bijrijdshift waarop je zelf staat: wie er rijdt en op welk
              nummer. De server stuurt `ride` enkel mee op je eigen shift, dus
              hier is er niets af te schermen. */}
          {shift.ride ? (
            <View style={styles.driver}>
              <Text style={styles.factLabel}>{t('Chauffeur', 'Driver')}</Text>
              {driver ? (
                <>
                  <Text style={styles.driverName}>{driver.name}</Text>
                  {driver.phone ? (
                    <Pressable
                      accessibilityRole="link"
                      accessibilityLabel={`${t('Bel', 'Call')} ${driver.name}: ${driver.phone}`}
                      onPress={() => void Linking.openURL(`tel:${driver.phone?.replace(/[^\d+]/g, '')}`)}
                      hitSlop={6}
                      style={({ pressed }) => [styles.call, pressed && styles.pressed]}
                    >
                      <Phone color={COLORS.strong} size={15} />
                      <Text style={styles.callText}>{driver.phone}</Text>
                    </Pressable>
                  ) : (
                    <Text style={styles.hint}>{t('Geen nummer bekend', 'No number known')}</Text>
                  )}
                </>
              ) : (
                <Text style={styles.hint}>{t('Nog niet gekend', 'Not known yet')}</Text>
              )}
            </View>
          ) : null}

          <View style={styles.factRow}>
            <Text style={styles.factLabel}>{t('Levert op', 'Earns')}</Text>
            {shift.reward > 0 ? (
              <RewardCoins
                display={String(shift.reward)}
                label={`${shift.reward} ${shift.reward === 1 ? t('bonnetje', 'voucher') : t('bonnetjes', 'vouchers')}`}
              />
            ) : (
              // Nul is wat de shift jou oplevert, meestal omdat je dat werkingsjaar in
              // het praesidium zit; de server zegt niet waarom, dus de app ook niet.
              <Text style={styles.hint}>{t('Levert jou geen bonnetjes op', 'Earns you no vouchers')}</Text>
            )}
          </View>

          {/* Wie er al op staat: enkel namen, geen foto's, zoals op /shift. */}
          {shift.roster ? (
            <View style={styles.roster}>
              <Text style={styles.factLabel}>
                {t('Ingeschreven', 'Signed up')} ({shift.takenSpots}/{shift.maxParticipants})
              </Text>
              {shift.roster.length === 0 ? (
                <Text style={styles.hint}>{t('Nog niemand.', 'Nobody yet.')}</Text>
              ) : (
                <View style={styles.people}>
                  {shift.roster.map((person, index) => (
                    <View
                      key={`${index}-${person.name}`}
                      style={[styles.person, person.isSelf && styles.personSelf]}
                    >
                      <View style={styles.initial}>
                        <Text style={styles.initialText}>
                          {person.name.trim().slice(0, 1).toUpperCase() || '?'}
                        </Text>
                      </View>
                      <Text style={styles.personName} numberOfLines={1}>
                        {person.name}
                        {person.isSelf ? <Text style={styles.hint}>{t(' (jij)', ' (you)')}</Text> : null}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : null}

          {shift.replaceableOption && (shift.registered || shift.canRegister) ? (
            <View style={styles.switchRow}>
              <View style={styles.flex}>
                <Text style={styles.switchLabel}>{t('Een student mag mijn plaats innemen', 'A student may take my spot')}</Text>
                <Text style={styles.hint}>
                  {t('Schrijft er zich een student in terwijl de shift vol is, dan neemt die je plaats in. Je krijgt dan een mail en hoeft niet meer te komen.', 'If a student signs up while the shift is full, they take your spot. You get an email and no longer need to come.')}
                </Text>
              </View>
              <Toggle
                value={replaceable}
                onValueChange={(next) =>
                  shift.registered ? void toggleReplaceable(next) : setReplaceable(next)
                }
                accessibilityLabel={t('Een student mag mijn plaats innemen', 'A student may take my spot')}
              />
            </View>
          ) : null}

          {shift.registered ? (
            shift.canUnregister ? (
              <Button label={t('Uitschrijven', 'Unregister')} variant="ghost" busy={busy} onPress={confirmUnregister} />
            ) : (
              <Text style={styles.hint}>
                {t('Uitschrijven kan niet meer: de shift begint binnen het etmaal. Kan je echt niet, laat het dan weten aan de verantwoordelijke.', 'You can no longer unregister: the shift starts within 24 hours. If you really cannot make it, let the person in charge know.')}
              </Text>
            )
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * De melding bij een geweigerde in- of uitschrijving.
 *
 * De bestaande route antwoordt met Engelse zinnen en geen codes, dus dit leest de
 * status en de tekst. Zou die route ooit codes krijgen, dan hoort dit mee te
 * veranderen; tot dan is de status het betrouwbaarste deel.
 */
function shiftErrorText(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return t('Geen verbinding met vtk.be. Probeer het straks opnieuw.', 'No connection to vtk.be. Try again later.');
  }
  const text = error.message.toLowerCase();
  if (text.includes('overlap')) return t('Je staat al op een shift die hiermee overlapt.', 'You are already on a shift that overlaps with this one.');
  if (text.includes('full')) return t('Deze shift is intussen volzet.', 'This shift is full in the meantime.');
  if (text.includes('started')) return t('Deze shift is al begonnen.', 'This shift has already started.');
  if (text.includes('already registered')) return t('Je stond hier al op ingeschreven.', 'You were already signed up for this.');
  if (text.includes('only praesidium')) return t('Enkel een praesidiumlid kan vervangen worden.', 'Only a praesidium member can be replaced.');
  if (text.includes('not registered')) return t('Je staat niet (meer) op deze shift.', 'You are not (or no longer) on this shift.');
  if (text.includes('closed')) return t('Deze shift is al begonnen.', 'This shift has already started.');
  if (error.status === 409) {
    return t('Uitschrijven kan niet meer: de shift begint binnen het etmaal.', 'You can no longer unregister: the shift starts within 24 hours.');
  }
  if (error.isNotFound) return t('Deze shift bestaat niet meer.', 'This shift no longer exists.');
  return error.message;
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  flex: { flex: 1 },
  title: { ...TYPE.headline, color: COLORS.ink },
  body: { ...TYPE.bodyText, color: COLORS.body },
  hint: { ...TYPE.footnote, color: COLORS.muted },
  pressed: { opacity: 0.7 },
  rowPressed: { backgroundColor: COLORS.wash },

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
  // Een stip waar je zelf op een shift staat; anders blijft de plek leeg, zodat
  // alle vierkantjes even hoog zijn. Doorzichtig als basis: een rond vlak dat pas
  // later een kleur krijgt, tekent Android vierkant.
  squareDot: {
    position: 'absolute',
    bottom: 6,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'transparent',
  },
  squareDotMine: { backgroundColor: COLORS.strong },
  squareDotActive: { backgroundColor: COLORS.onSelected },

  shiftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
  },
  time: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.body, fontVariant: ['tabular-nums'] },
  shiftName: { ...TYPE.headline, color: COLORS.ink, marginTop: 1 },
  shiftNameMine: { fontFamily: FONTS.bold, color: COLORS.strong },
  meta: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: 2 },
  metaText: { flexShrink: 1 },
  pips: { flexDirection: 'row', gap: 3 },
  pip: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.strong,
    backgroundColor: 'transparent',
  },
  pipTaken: { backgroundColor: COLORS.strong },
  spotsText: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.body, fontVariant: ['tabular-nums'] },
  closed: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.muted },
  // "Jij": de kleur van wat gekozen is, navy met wit.
  mineTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
  },
  mineTagText: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.onSelected },
  details: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.lg, gap: SPACING.sm },
  factRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  factLabel: {
    ...TYPE.footnote,
    fontFamily: FONTS.semibold,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  driver: { gap: 4 },
  driverName: { ...TYPE.subhead, color: COLORS.ink },
  // Bellen: een knop in een navy waas, zoals elke tweede keuze.
  call: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    alignSelf: 'flex-start',
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  callText: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  roster: { gap: SPACING.sm, marginTop: SPACING.xs },
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    borderWidth: 1,
    borderColor: COLORS.line2,
    borderRadius: RADIUS.pill,
    paddingLeft: 3,
    paddingRight: 10,
    paddingVertical: 3,
  },
  // Jezelf: een navy rand.
  personSelf: { borderColor: COLORS.strong },
  initial: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.wash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialText: { ...TYPE.caption2, fontFamily: FONTS.semibold, color: COLORS.strong },
  personName: { ...TYPE.footnote, color: COLORS.ink, flexShrink: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  switchLabel: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.ink },
});
