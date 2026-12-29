import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { Bell, Check, CircleAlert } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import type { AppLocale, AppTheokot, AppTheokotItem, AppTheokotSession } from '../api/contract';
import {
  cancelTheokotOrder,
  fetchNotificationSettings,
  fetchTheokot,
  setNotificationTopic,
  placeTheokotOrder,
  releaseTheokotOrder,
  takeOverTheokotSandwich,
  updateTheokotOrder,
} from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { CARD_SHADOW } from '../components/HomeSection';
import { YellowHead } from '../components/YellowHead';
import { Stepper } from '../components/Stepper';
import { Button, Card, CardList, Empty, ErrorState, Loading, StaleNotice } from '../components/ui';
import { formatDate, formatDay, formatDayShort, formatEuro, formatTime, formatTimeRange } from '../format';
import { alertPushResult, enablePush, pushIsOn } from '../push';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { HeadScroll } from '../components/HeadScroll';
import { dayKeyOf } from '../monthGrid';
import { t } from '../i18n';
import { TabBarSpacer, barMargin, useTabBarSpace } from '../components/TabBar';

/** Onder dit aantal zegt de voorraad iets; daarboven staat ze er niet, zoals op /theokot. */
const LOW_STOCK = 5;

/**
 * Broodjes: bestellen, met het aanbod van /theokot.
 *
 * De verkoopdagen onder elkaar (zie `Ordering`); een opengeklapte dag toont het
 * broodje van de week met zijn foto, het aanbod als lijst met een stapper, en het
 * totaal met de knop vast onderaan het scherm, zoals de site dat op een gsm doet.
 *
 * Alle regels staan op de server (`lib/theokot-orders.ts` in vtk-website-new): de
 * ban, het bestelvenster, hoeveel er per bestelling mag en wat er nog is. Dit
 * scherm rekent er wel mee, maar enkel om knoppen uit te schakelen; het beslist
 * niets. Is het hier soepeler dan op de server, dan is dat een bug in dit scherm.
 *
 * **Er is geen tabblad Afhalen.** Aan de balie van het Theokot scant men je
 * studentenkaart en geen QR-code; een code tonen heeft daar geen zin. Wat je
 * besteld hebt, staat bij de verkoopdag zelf, met het afhaaluur erbij. Een oud
 * adres met `?tab=afhalen` (een pushbericht, een taak op Home) komt dus gewoon
 * hier uit.
 *
 * `?dag=2027-01-05` klapt die verkoopdag meteen open: zo opent een melding op wat ze zegt.
 */
export default function BroodjesScreen() {
  const router = useTabRouter();
  const params = useLocalSearchParams<{ dag?: string }>();
  const { locale, viewer, gate, refresh: refreshApp } = useApp();
  const resource = useResource('theokot', () => fetchTheokot(locale), locale);

  // De gele kop van de andere schermen. Sinds eind november 2026 staat er niets
  // meer in: de dagen en je bestelling staan eronder, als lijst.
  const head = () => (
    <YellowHead title={t('Broodjes', 'Sandwiches')} subtitle={t('Bestellen en afhalen in het Theokot', 'Order and pick up at the Theokot')} back />
  );

  if (!viewer) {
    return (
      <>
        <HeadScroll head={head()} contentContainerStyle={styles.content} style={styles.root}>
          <Card>
            <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
            <Text style={styles.body}>
              {t('Een bestelling hangt aan jouw naam, dus die kan enkel met een account. Hetzelfde account als op vtk.be.', 'An order is linked to your name, so it needs an account. The same account as on vtk.be.')}
            </Text>
            <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
          </Card>
        </HeadScroll>
      </>
    );
  }

  if (gate) {
    return (
      <>
        <HeadScroll head={head()} contentContainerStyle={styles.content} style={styles.root}>
          <Card featured>
            <Text style={styles.title}>
              {gate === 'onboarding' ? t('Werk eerst je profiel af', 'Complete your profile first') : t('Bevestig eerst je studie', 'Confirm your studies first')}
            </Text>
            <Text style={styles.body}>
              {t('Zolang dit openstaat kan je niet bestellen. Het duurt een minuut.', 'As long as this is open you cannot order. It takes a minute.')}
            </Text>
            <Button
              label={t('Nu doen', 'Do it now')}
              onPress={() => router.push({ pathname: '/poort', params: { gate } })}
            />
          </Card>
        </HeadScroll>
      </>
    );
  }

  if (resource.loading) return <Loading label={t('Aanbod ophalen', 'Loading the menu')} />;
  if (!resource.data) {
    return (
      <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
    );
  }

  return (
    <View style={styles.root}>
      <Ordering
        head={head}
        data={resource.data}
        openDay={params.dag ?? null}
        stale={resource.stale}
        refreshing={resource.refreshing}
        onRefresh={() => void resource.refresh()}
        locale={locale}
        onChanged={() => {
          void resource.reload();
          void refreshApp();
        }}
      />
    </View>
  );
}

/**
 * Bestellen: de verkoopdagen onder elkaar (voorstel C, eind november 2026), zoals
 * de shiften. Per dag zie je meteen of je besteld hebt, tot wanneer het kan, of
 * wanneer het opent; een tik klapt de dag open met het aanbod of je bestelling.
 * Tot dan waren het datumpinnen in het geel met één dag tegelijk eronder, en
 * stond je bestelling als witte kaart in de kop.
 *
 * Eén dag staat tegelijk open, en wat je daar aantikt, zit in `useDayOrder`; de
 * balk onderaan hoort bij die dag.
 */
function Ordering({
  head,
  data,
  openDay,
  stale,
  refreshing,
  onRefresh,
  locale,
  onChanged,
}: {
  /** De gele kop; scrolt mee met de rest. */
  head: () => React.ReactNode;
  data: AppTheokot;
  /** De dag (`YYYY-MM-DD`) die open staat tot je er zelf een kiest. */
  openDay: string | null;
  stale: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  locale: AppLocale;
  onChanged: () => void;
}) {
  const { sessions, ban, message, maxItemsPerOrder, maxWeeklySpecialPerOrder } = data;
  const tabSpace = useTabBarSpace();
  // `undefined`: je koos nog niets, dan volgt het de melding die je hierheen bracht.
  const [chosen, setExpanded] = useState<string | null | undefined>(undefined);
  const asked = openDay ? sessions.find((session) => dayKeyOf(session.date) === openDay) : undefined;
  const expanded = chosen === undefined ? (asked?.id ?? null) : chosen;
  const open = sessions.find((session) => session.id === expanded) ?? null;
  const day = useDayOrder(open, {
    locale,
    banned: Boolean(ban),
    maxItems: maxItemsPerOrder,
    maxWeeklySpecial: maxWeeklySpecialPerOrder,
    onChanged,
  });

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.overscroll} />
        {head()}
        <View style={styles.content}>
          {stale ? <StaleNotice onRetry={onRefresh} /> : null}
          {ban ? (
            <Card featured>
              <View style={styles.rowIcon}>
                <CircleAlert color={COLORS.ink} size={18} />
                <Text style={styles.title}>{t('Tijdelijk geschorst', 'Temporarily suspended')}</Text>
              </View>
              <Text style={styles.body}>
                {t(
                  `Je kan tot ${formatDate(ban.until, locale)} niet bestellen, omdat er bestellingen niet opgehaald zijn. Daarna gaat het vanzelf weer.`,
                  `You cannot order until ${formatDate(ban.until, locale)}, because orders were not picked up. After that it works again automatically.`,
                )}
              </Text>
            </Card>
          ) : null}
          {message ? (
            <Card featured>
              <Text style={styles.kicker}>{t('Van het Theokot', 'From the Theokot')}</Text>
              <Text style={styles.body}>{message}</Text>
            </Card>
          ) : null}

          {sessions.length === 0 ? (
            <Empty
              title={t('Geen verkoopdagen open', 'No sales days open')}
              hint={t(
                'Er staat nu niets klaar om te bestellen. Het Theokot zet de dagen meestal een paar dagen op voorhand open.',
                'There is nothing to order right now. The Theokot usually opens the days a few days in advance.',
              )}
            />
          ) : (
            <View>
              {sessions.map((session, index) => (
                <DayRow
                  key={session.id}
                  session={session}
                  first={index === 0}
                  locale={locale}
                  day={session.id === open?.id ? day : null}
                  onToggle={() => setExpanded(session.id === expanded ? null : session.id)}
                  onRefresh={onRefresh}
                />
              ))}
            </View>
          )}
        </View>
        {open && day.ordering ? null : <TabBarSpacer />}
      </ScrollView>

      {open && day.ordering ? (
        <View style={[styles.bar, { marginBottom: barMargin(tabSpace) }]}>
          <View style={styles.flex}>
            <Text style={styles.barTotal}>
              {day.totals.items === 0
                ? t(`Kies je broodjes voor ${weekdayOf(open.date, locale)}`, `Choose your sandwiches for ${weekdayOf(open.date, locale)}`)
                : `${capitalize(weekdayOf(open.date, locale))}: ${day.totals.items} ${day.totals.items === 1 ? t('broodje', 'sandwich') : t('broodjes', 'sandwiches')}, ${formatEuro(day.totals.cents)}`}
            </Text>
            <Text style={styles.hint}>
              {day.editing ? (
                <Text style={styles.link} onPress={day.stopEditing}>
                  {t('Niet aanpassen', 'Do not edit')}
                </Text>
              ) : (
                t(`Tot ${maxItemsPerOrder} per dag`, `Up to ${maxItemsPerOrder} per day`)
              )}
            </Text>
          </View>
          <View style={styles.barButton}>
            <Button
              label={day.editing ? t('Bewaren', 'Save') : t('Bestellen', 'Order')}
              busy={day.busy}
              disabled={Boolean(ban) || day.totals.items === 0}
              onPress={() => void day.submit()}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

type DayOrder = ReturnType<typeof useDayOrder>;

/**
 * Wat je op de open dag aantikt en wat je ermee doet: bestellen, aanpassen,
 * annuleren, vrijgeven en overnemen. Een andere dag openklappen maakt de keuzes
 * leeg, zodat wat je op de ene dag aantikte niet meeschuift naar de volgende.
 */
function useDayOrder(
  session: AppTheokotSession | null,
  {
    locale,
    banned,
    maxItems,
    maxWeeklySpecial,
    onChanged,
  }: { locale: AppLocale; banned: boolean; maxItems: number; maxWeeklySpecial: number; onChanged: () => void },
) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  // Een bestaande reservatie aanpassen: dezelfde stappers, met je eigen broodjes
  // al ingevuld en als vrije voorraad meegeteld (`updateOrder` op de server).
  const [editing, setEditing] = useState(false);
  const [shownSession, setShownSession] = useState(session?.id ?? null);
  if (shownSession !== (session?.id ?? null)) {
    setShownSession(session?.id ?? null);
    setQuantities({});
    setEditing(false);
  }

  const order = session?.order ?? null;
  const items = useMemo(() => session?.items ?? [], [session]);
  const own = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of order?.lines ?? []) {
      if (line.sessionItemId) map[line.sessionItemId] = (map[line.sessionItemId] ?? 0) + line.quantity;
    }
    return map;
  }, [order]);

  const totals = useMemo(() => {
    let count = 0;
    let specials = 0;
    let cents = 0;
    for (const item of items) {
      const quantity = quantities[item.id] ?? 0;
      count += quantity;
      if (item.isWeeklySpecial) specials += quantity;
      cents += quantity * item.priceCents;
    }
    return { items: count, specials, cents };
  }, [quantities, items]);

  const setQuantity = useCallback((itemId: string, next: number) => {
    setQuantities((current) => ({ ...current, [itemId]: next }));
  }, []);

  const ordering = Boolean(session) && session?.window === 'OPEN' && (!order || editing);
  const pickupEnd = session ? formatTime(session.pickupEnd, locale) : '';

  const act = async (run: () => Promise<unknown>, failed: string) => {
    setBusy(true);
    try {
      await run();
    } catch (error) {
      Alert.alert(failed, orderErrorText(error));
    } finally {
      setBusy(false);
      onChanged();
    }
  };

  const submit = async () => {
    if (!session) return;
    setBusy(true);
    const lines = items
      .map((item) => ({ sessionItemId: item.id, quantity: quantities[item.id] ?? 0 }))
      .filter((line) => line.quantity > 0);
    try {
      if (editing && order) {
        await updateTheokotOrder({ orderId: order.orderId, lines });
        setEditing(false);
      } else {
        await placeTheokotOrder({ sessionId: session.id, lines });
      }
      setQuantities({});
      onChanged();
    } catch (error) {
      Alert.alert(editing ? t('Aanpassen lukte niet', 'Editing failed') : t('Bestellen lukte niet', 'Ordering failed'), orderErrorText(error));
      // Ook bij een fout opnieuw ophalen: "uitverkocht" en "al besteld" betekenen
      // allebei dat dit scherm achterloopt op de werkelijkheid.
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  const startEditing = () => {
    setQuantities(own);
    setEditing(true);
  };
  const stopEditing = () => {
    setEditing(false);
    setQuantities({});
  };

  /**
   * Na de deadline worden de broodjes al gemaakt: annuleren wordt vrijgeven. Een
   * ander kan ze dan overnemen; wat bij het einde van de afhaal nog vrij staat,
   * telt als no-show. Dezelfde uitleg als in de bevestiging op /theokot.
   */
  const release = () => {
    if (!order) return;
    Alert.alert(
      t('Vrijgeven voor overname', 'Release for takeover'),
      t(
        `De deadline is verstreken en je broodjes worden al gemaakt. Wat je nu annuleert, wordt vrijgegeven voor overname. Neemt iemand anders het over, dan vervalt het zonder gevolgen. Blijft het om ${pickupEnd} over, dan telt dit als een no-show.`,
        `The deadline has passed and your sandwiches are already being made. What you cancel now is released for someone else to take over. If someone takes it over, it lapses without consequences. If it is still left at ${pickupEnd}, it counts as a no-show.`,
      ),
      [
        { text: t('Behouden', 'Keep'), style: 'cancel' },
        {
          text: t('Vrijgeven', 'Release'),
          style: 'destructive',
          onPress: () => void act(() => releaseTheokotOrder({ orderId: order.orderId }), t('Vrijgeven lukte niet', 'Releasing failed')),
        },
      ],
    );
  };

  const takeOver = (item: AppTheokotItem) => {
    Alert.alert(
      t('Broodje overnemen?', 'Take over sandwich?'),
      t(
        `Je neemt 1x ${item.name} over voor ${formatEuro(item.priceCents)}. Je haalt het af en betaalt aan de balie, tot ${pickupEnd}. Haal je het niet op, dan telt dat als een no-show.`,
        `You take over 1x ${item.name} for ${formatEuro(item.priceCents)}. You pick it up and pay at the desk, until ${pickupEnd}. If you do not pick it up, it counts as a no-show.`,
      ),
      [
        { text: t('Toch niet', 'Never mind'), style: 'cancel' },
        {
          text: t('Overnemen', 'Take over'),
          onPress: () => void act(() => takeOverTheokotSandwich(item.id), t('Overnemen lukte niet', 'Taking over failed')),
        },
      ],
    );
  };

  const cancel = () => {
    if (!order || !session) return;
    Alert.alert(
      t('Bestelling annuleren', 'Cancel order'),
      t(
        `Je annuleert je bestelling van ${formatDay(session.date, locale)}. De broodjes komen weer vrij voor iemand anders.`,
        `You cancel your order for ${formatDay(session.date, locale)}. The sandwiches become available for someone else again.`,
      ),
      [
        { text: t('Behouden', 'Keep'), style: 'cancel' },
        {
          text: t('Annuleren', 'Cancel'),
          style: 'destructive',
          onPress: () => void act(() => cancelTheokotOrder(order.orderId), t('Annuleren lukte niet', 'Cancelling failed')),
        },
      ],
    );
  };

  const ownCount = order?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
  const ownWeekly = (order?.lines ?? []).reduce(
    (sum, line) => sum + (items.find((item) => item.id === line.sessionItemId)?.isWeeklySpecial ? line.quantity : 0),
    0,
  );
  /** Past er nog één overgenomen broodje bij in je bestelling van die dag? */
  const takeOverFull = (item: AppTheokotItem) =>
    ownCount + 1 > maxItems || (item.isWeeklySpecial && ownWeekly + 1 > maxWeeklySpecial);

  /** De bovengrens per item: wat er nog is, wat er nog in de bestelling past, en de aparte limiet van het broodje van de week. */
  const limitFor = (item: AppTheokotItem) => {
    const quantity = quantities[item.id] ?? 0;
    const available = item.remaining + (editing ? (own[item.id] ?? 0) : 0);
    const roomInOrder = maxItems - totals.items + quantity;
    const roomForSpecial = item.isWeeklySpecial ? maxWeeklySpecial - totals.specials + quantity : Number.POSITIVE_INFINITY;
    return { quantity, available, max: Math.max(0, Math.min(available, roomInOrder, roomForSpecial)) };
  };

  return {
    banned,
    busy,
    editing,
    ordering,
    totals,
    pickupEnd,
    setQuantity,
    limitFor,
    submit,
    startEditing,
    stopEditing,
    release,
    takeOver,
    takeOverFull,
    cancel,
  };
}

/** Wat een dag zegt zonder open te staan: besteld, tot wanneer, of wanneer het opent. */
function DayRow({
  session,
  first,
  locale,
  day,
  onToggle,
  onRefresh,
}: {
  session: AppTheokotSession;
  first: boolean;
  locale: AppLocale;
  /** De bestelstaat van deze dag, als ze openstaat; anders `null`. */
  day: DayOrder | null;
  onToggle: () => void;
  onRefresh: () => void;
}) {
  const order = session.order;
  const isOpen = day !== null;
  const offered = session.canTakeOver ? session.items.filter((item) => (item.released ?? 0) > 0) : [];
  const date = new Date(session.date);
  const weekday = new Intl.DateTimeFormat(t('nl-BE', 'en-GB'), { timeZone: 'Europe/Brussels', weekday: 'short' })
    .format(date)
    .replace('.', '')
    .toUpperCase();
  const dayNumber = new Intl.DateTimeFormat(t('nl-BE', 'en-GB'), { timeZone: 'Europe/Brussels', day: 'numeric' }).format(date);
  const pickup = formatTimeRange(session.pickupStart, session.pickupEnd, locale);
  const shortMoment = (iso: string) => `${formatDayShort(iso, locale)} ${formatTime(iso, locale)}`;

  let state: React.ReactNode;
  let action: { label: string; primary: boolean } | null;
  if (order) {
    state = (
      <>
        <View style={styles.ordered}>
          <View style={styles.tick}>
            <Check size={11} color={COLORS.onSelectedAccent} strokeWidth={3.4} />
          </View>
          <Text style={styles.dayState}>{t('Besteld', 'Ordered')}</Text>
        </View>
        {isOpen ? null : (
          <Text style={styles.daySummary} numberOfLines={2}>
            {order.lines.map((line) => `${line.quantity}x ${line.name}`).join(', ')}
          </Text>
        )}
        <Text style={styles.hint}>{t(`Afhalen ${pickup}`, `Pickup ${pickup}`)}</Text>
      </>
    );
    action = { label: isOpen ? t('Sluiten', 'Close') : order.canCancel ? t('Wijzigen', 'Change') : t('Bekijken', 'View'), primary: false };
  } else if (session.window === 'OPEN') {
    state = (
      <>
        <Text style={styles.dayState}>{t(`Bestellen tot ${shortMoment(session.orderCloseAt)}`, `Order until ${shortMoment(session.orderCloseAt)}`)}</Text>
        <Text style={styles.hint}>{t(`Afhalen ${pickup}`, `Pickup ${pickup}`)}</Text>
      </>
    );
    action = { label: isOpen ? t('Sluiten', 'Close') : t('Bestellen', 'Order'), primary: !isOpen };
  } else if (session.window === 'UPCOMING') {
    state = (
      <Text style={styles.dayMuted}>{t(`Opent ${shortMoment(session.orderOpenAt)}`, `Opens ${shortMoment(session.orderOpenAt)}`)}</Text>
    );
    action = isOpen ? { label: t('Sluiten', 'Close'), primary: false } : null;
  } else {
    state = (
      <>
        <Text style={styles.dayMuted}>{t('Bestellen is gesloten', 'Ordering is closed')}</Text>
        {offered.length > 0 ? (
          <Text style={styles.hint}>
            {t(`${offered.reduce((sum, item) => sum + (item.released ?? 0), 0)} vrijgekomen om over te nemen`, `${offered.reduce((sum, item) => sum + (item.released ?? 0), 0)} released to take over`)}
          </Text>
        ) : null}
      </>
    );
    action = offered.length > 0 ? { label: isOpen ? t('Sluiten', 'Close') : t('Bekijken', 'View'), primary: false } : null;
  }

  return (
    <View style={[styles.day, !first && styles.dayDivider]}>
      <View style={styles.dayTop}>
        <View style={styles.dayDate} accessible accessibilityLabel={formatDay(session.date, locale)}>
          <Text style={styles.dayWeekday}>{weekday}</Text>
          <Text style={styles.dayNumber}>{dayNumber}</Text>
        </View>
        <View style={[styles.dayBody, order && styles.dayBodyOrdered]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: isOpen }}
            accessibilityLabel={`${formatDay(session.date, locale)}, ${action?.label ?? ''}`}
            onPress={onToggle}
            style={({ pressed }) => [styles.dayHead, pressed && styles.pressed]}
          >
            <View style={styles.flex}>{state}</View>
            {action ? (
              <View style={[styles.dayButton, action.primary && styles.dayButtonPrimary]}>
                <Text style={[styles.dayButtonLabel, action.primary && styles.dayButtonLabelPrimary]}>{action.label}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>

      {/* Opengeklapt over de volle breedte, onder de datum en niet ernaast. */}
      {day ? <DayDetail session={session} day={day} offered={offered} locale={locale} onRefresh={onRefresh} /> : null}
    </View>
  );
}

/** Een opengeklapte dag: je bestelling, het aanbod, of het aftellen tot het opent. */
function DayDetail({
  session,
  day,
  offered,
  locale,
  onRefresh,
}: {
  session: AppTheokotSession;
  day: DayOrder;
  offered: AppTheokotItem[];
  locale: AppLocale;
  onRefresh: () => void;
}) {
  const order = session.order;
  const special = session.items.find((item) => item.isWeeklySpecial);
  const regular = session.items.filter((item) => item !== special);
  const stock = (available: number) =>
    available === 0 ? t('uitverkocht', 'sold out') : available <= LOW_STOCK ? t(`nog ${available}`, `${available} left`) : null;

  return (
    <View style={styles.detail}>
      {order && !day.editing ? (
        <>
          <OrderLines order={order} label={t('Totaal', 'Total')} />
          <Text style={styles.hint}>{t('Afhalen aan de balie, met je studentenkaart. Je betaalt daar.', 'Pick up at the desk, with your student card. You pay there.')}</Text>
          {order.releasedCount ? (
            <Text style={styles.hint}>
              {order.releasedCount === 1
                ? t('1 broodje van deze bestelling staat vrij voor overname en is niet meer van jou.', '1 sandwich from this order is available for others to take over and is no longer yours.')
                : t(
                    `${order.releasedCount} broodjes van deze bestelling staan vrij voor overname en zijn niet meer van jou.`,
                    `${order.releasedCount} sandwiches from this order are available for others to take over and are no longer yours.`,
                  )}{' '}
              {t(`Wat om ${day.pickupEnd} niet overgenomen is, telt als no-show.`, `What is not taken over by ${day.pickupEnd} counts as a no-show.`)}
            </Text>
          ) : null}
          {order.canCancel ? (
            <View style={styles.chips}>
              {order.canEdit ? <Chip label={t('Aanpassen', 'Edit')} disabled={day.busy} onPress={day.startEditing} /> : null}
              <Chip label={t('Annuleren', 'Cancel')} danger disabled={day.busy} onPress={day.cancel} />
            </View>
          ) : order.canRelease && order.lines.length > 0 ? (
            <>
              <Text style={styles.hint}>
                {t(
                  'De deadline is voorbij en je broodjes worden al gemaakt. Kan je toch niet komen, geef ze dan vrij: een ander kan ze overnemen.',
                  'The deadline has passed and your sandwiches are already being made. If you cannot come after all, release them: someone else can take them over.',
                )}
              </Text>
              <View style={styles.chips}>
                <Chip label={t('Annuleren en vrijgeven', 'Cancel and release')} danger disabled={day.busy} onPress={day.release} />
              </View>
            </>
          ) : (
            <Text style={styles.hint}>
              {t(
                'Kom je bestelling zeker afhalen: drie keer niet afhalen levert een tijdelijke schorsing op.',
                'Make sure to pick up your order: not picking up three times leads to a temporary suspension.',
              )}
            </Text>
          )}
        </>
      ) : null}

      {/* Nog niets te bestellen: aftellen tot het opent, met de melding erbij. */}
      {session.window === 'UPCOMING' && !order ? <Countdown session={session} locale={locale} onOpened={onRefresh} /> : null}

      {day.ordering ? (
        <>
          {special ? (
            <View style={styles.special}>
              {special.imageUrl ? (
                <Image cachePolicy="memory-disk" source={{ uri: special.imageUrl }} style={styles.specialPhoto} contentFit="cover" />
              ) : null}
              <View style={styles.specialBody}>
                <Text style={styles.tag}>{t('BROODJE VAN DE WEEK', 'SANDWICH OF THE WEEK')}</Text>
                <Text style={styles.specialName}>{special.name}</Text>
                {special.ingredients ? <Text style={styles.hint}>{special.ingredients}</Text> : null}
                <View style={styles.specialLine}>
                  <Text style={styles.price}>
                    {formatEuro(special.priceCents)}
                    {stock(day.limitFor(special).available) ? <Text style={styles.low}>   {stock(day.limitFor(special).available)}</Text> : null}
                  </Text>
                  <Stepper
                    value={day.limitFor(special).quantity}
                    max={day.limitFor(special).max}
                    label={special.name}
                    disabled={day.banned || day.limitFor(special).available === 0}
                    onChange={(next) => day.setQuantity(special.id, next)}
                  />
                </View>
              </View>
            </View>
          ) : null}
          <CardList style={styles.flat}>
            {regular.map((item) => {
              const { quantity, available, max } = day.limitFor(item);
              return (
                <View key={item.id} style={styles.item}>
                  {/* Het Theokot werkt zonder foto's; een leeg vakje ervoor las als een
                      afbeelding die niet laadde. Zet iemand er toch een, dan staat ze er. */}
                  {item.imageUrl ? (
                    <Image cachePolicy="memory-disk" source={{ uri: item.imageUrl }} style={styles.thumb} contentFit="cover" />
                  ) : null}
                  <View style={styles.flex}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    {item.ingredients ? (
                      <Text style={styles.hint} numberOfLines={2}>
                        {item.ingredients}
                      </Text>
                    ) : null}
                    <Text style={styles.itemMeta}>
                      {formatEuro(item.priceCents)}
                      {stock(available) ? <Text style={styles.low}>   {stock(available)}</Text> : null}
                    </Text>
                  </View>
                  <Stepper
                    value={quantity}
                    max={max}
                    label={item.name}
                    disabled={day.banned || available === 0}
                    onChange={(next) => day.setQuantity(item.id, next)}
                  />
                </View>
              );
            })}
          </CardList>
        </>
      ) : null}

      {offered.length > 0 && !day.banned ? (
        <View style={styles.takeover}>
          <Text style={styles.kicker}>{t('Vrijgekomen broodjes', 'Released sandwiches')}</Text>
          <Text style={styles.hint}>
            {t(
              `Na de deadline geannuleerd en al gemaakt. Neem je een broodje over, dan haal je het af en betaal je aan de balie, tot ${day.pickupEnd}.`,
              `Cancelled after the deadline and already made. If you take over a sandwich, you pick it up and pay at the desk, until ${day.pickupEnd}.`,
            )}
          </Text>
          <CardList style={styles.flat}>
            {offered.map((item) => {
              const full = day.takeOverFull(item);
              return (
                <View key={item.id} style={styles.item}>
                  <View style={styles.flex}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.itemMeta}>
                      {formatEuro(item.priceCents)}   {t(`${item.released} vrij`, `${item.released} free`)}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    disabled={day.busy || full}
                    onPress={() => day.takeOver(item)}
                    style={({ pressed }) => [styles.smallButton, (day.busy || full) && styles.disabled, pressed && styles.pressed]}
                  >
                    <Text style={styles.smallButtonLabel}>{t('Overnemen', 'Take over')}</Text>
                  </Pressable>
                </View>
              );
            })}
          </CardList>
        </View>
      ) : null}
    </View>
  );
}

/** Een kleine knop onder je bestelling; annuleren in het rood. */
function Chip({
  label,
  danger = false,
  disabled,
  onPress,
}: {
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <Text style={[styles.chipLabel, danger && styles.chipDanger]}>{label}</Text>
    </Pressable>
  );
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function OrderLines({
  order,
  label,
}: {
  order: NonNullable<AppTheokotSession['order']>;
  label: string;
}) {
  return (
    <View style={styles.lines}>
      {order.lines.map((line, index) => (
        <View key={`${line.name}-${index}`} style={styles.orderLine}>
          <Text style={styles.orderQty}>{line.quantity}x</Text>
          <Text style={styles.orderName}>{line.name}</Text>
          <Text style={styles.orderPrice}>{formatEuro(line.quantity * line.unitPriceCents)}</Text>
        </View>
      ))}
      <View style={styles.orderTotal}>
        <Text style={styles.title}>{label}</Text>
        <Text style={styles.title}>{formatEuro(order.totalCents)}</Text>
      </View>
    </View>
  );
}


/**
 * Tot het bestellen opengaat: hoe lang nog, groot, en de drie momenten eronder
 * (opent, sluit, afhalen). Daaronder de schakelaar voor het bericht wanneer het
 * opent (`theokot.open`, dezelfde als onder Meer › Meldingen). Loopt de klok af,
 * dan haalt het scherm het aanbod op.
 */
function Countdown({
  session,
  locale,
  onOpened,
}: {
  session: AppTheokotSession;
  locale: AppLocale;
  onOpened: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const opensAt = new Date(session.orderOpenAt).getTime();
  const left = opensAt - now;

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(id);
  }, []);
  // Eén keer verversen zodra het open zou moeten zijn; de server beslist.
  const fired = useRef(false);
  useEffect(() => {
    if (left <= 0 && !fired.current) {
      fired.current = true;
      onOpened();
    }
  }, [left, onOpened]);

  const minutes = Math.max(0, Math.ceil(left / 60_000));
  const days = Math.floor(minutes / (24 * 60));
  const hours = Math.floor((minutes % (24 * 60)) / 60);
  const mins = minutes % 60;
  const parts: { value: number; unit: string }[] =
    days > 0
      ? [
          { value: days, unit: days === 1 ? t('dag', 'day') : t('dagen', 'days') },
          { value: hours, unit: t('uur', 'hours') },
        ]
      : hours > 0
        ? [
            { value: hours, unit: t('uur', 'hours') },
            { value: mins, unit: mins === 1 ? t('minuut', 'minute') : t('minuten', 'minutes') },
          ]
        : [{ value: mins, unit: mins === 1 ? t('minuut', 'minute') : t('minuten', 'minutes') }];
  const moment = (iso: string) => `${formatDay(iso, locale)}, ${formatTime(iso, locale)}`;
  const steps = [
    { title: t('Bestellen opent', 'Ordering opens'), detail: moment(session.orderOpenAt) },
    { title: t('Bestellen sluit', 'Ordering closes'), detail: moment(session.orderCloseAt) },
    {
      title: t('Afhalen met je studentenkaart', 'Pick up with your student card'),
      detail: `${formatDay(session.pickupStart, locale)}, ${formatTimeRange(session.pickupStart, session.pickupEnd, locale)}`,
    },
  ];

  return (
    <>
      <View style={styles.countdown}>
        <View
          style={styles.countdownTop}
          accessible
          accessibilityLabel={t(
            `Bestellen voor ${weekdayOf(session.date, locale)} opent over ${parts.map((part) => `${part.value} ${part.unit}`).join(' en ')}`,
            `Ordering for ${weekdayOf(session.date, locale)} opens in ${parts.map((part) => `${part.value} ${part.unit}`).join(' and ')}`,
          )}
        >
          <Text style={styles.countdownLabel}>
            {t(
              `Bestellen voor ${weekdayOf(session.date, locale)} ${formatDate(session.date, locale)} opent ${left > 0 ? 'over' : 'nu'}`,
              `Ordering for ${weekdayOf(session.date, locale)} ${formatDate(session.date, locale)} opens ${left > 0 ? 'in' : 'now'}`,
            )}
          </Text>
          {left > 0 ? (
            <View style={styles.countdownRow}>
              {parts.map((part) => (
                <View key={part.unit} style={styles.countdownPart}>
                  <Text style={styles.countdownValue}>{part.value}</Text>
                  <Text style={styles.countdownUnit}>{part.unit}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
        <View>
          {steps.map((step, index) => (
            <View key={step.title} style={styles.step}>
              <View style={styles.stepRail}>
                <View style={[styles.stepDot, index === 0 && styles.stepDotFirst]} />
                {index < steps.length - 1 ? <View style={styles.stepLine} /> : null}
              </View>
              <View style={[styles.stepText, index < steps.length - 1 && styles.stepTextGap]}>
                <Text style={styles.stepTitle}>{step.title}</Text>
                <Text style={styles.hint}>{step.detail}</Text>
              </View>
            </View>
          ))}
        </View>
      </View>
      <OpenAlert />
    </>
  );
}

/** "Meld het als het opent": het onderwerp `theokot.open`, en zo nodig push aan. */
function OpenAlert() {
  const { locale, viewer } = useApp();
  const settings = useResource(
    'meldingen',
    () => fetchNotificationSettings(locale),
    `${locale}:${viewer?.id ?? 'anon'}`,
    viewer !== null,
  );
  const [choice, setChoice] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  if (!viewer || !settings.data) return null;

  const stored = settings.data.topics.find((entry) => entry.topic === 'theokot.open')?.enabled ?? true;
  const on = choice ?? (stored && pushIsOn());

  const toggle = async (next: boolean) => {
    setBusy(true);
    setChoice(next);
    try {
      if (next && !pushIsOn()) {
        const result = await enablePush();
        if (result !== 'on') {
          setChoice(false);
          alertPushResult(result);
          return;
        }
      }
      await setNotificationTopic('theokot.open', next);
    } catch {
      setChoice(!next);
      Alert.alert(t('Niet opgeslagen', 'Not saved'), t('Die instelling kon niet bewaard worden. Probeer opnieuw.', 'That setting could not be saved. Try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.alertRow}>
      <View style={styles.alertIcon}>
        <Bell size={18} color={COLORS.onYellow} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.stepTitle}>{t('Meld het als het opent', 'Notify me when it opens')}</Text>
        <Text style={styles.hint}>{t('Eén bericht wanneer je kan bestellen', 'One notification when you can order')}</Text>
      </View>
      <Switch
        value={on}
        disabled={busy}
        onValueChange={(next) => void toggle(next)}
        trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
        thumbColor={COLORS.plate}
        accessibilityLabel={t('Melding wanneer het bestellen opent', 'Notification when ordering opens')}
      />
    </View>
  );
}

/** "maandag", voor "Jouw bestelling voor maandag". */
function weekdayOf(iso: string, locale: AppLocale): string {
  return formatDay(iso, locale).split(' ')[0] ?? '';
}

/**
 * De melding bij een geweigerde bestelling.
 *
 * De server stuurt een code en geen zin, precies zodat die hier in het Nederlands
 * van de app staat. Wat we niet doen is de reden verzwijgen: "er ging iets mis"
 * laat iemand opnieuw proberen terwijl hij geschorst is.
 */
function orderErrorText(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return t('Geen verbinding met vtk.be. Probeer het straks opnieuw.', 'No connection to vtk.be. Try again later.');
  }
  switch (error.code) {
    case 'BANNED':
      return t('Je bent tijdelijk geschorst omdat er bestellingen niet opgehaald zijn.', 'You are temporarily suspended because orders were not picked up.');
    case 'ORDER_CLOSED':
      return t('Bestellen is intussen gesloten voor deze dag.', 'Ordering has closed for this day in the meantime.');
    case 'ALREADY_ORDERED':
      return t('Je hebt al een bestelling voor deze dag. Eén per dag.', 'You already have an order for this day. One per day.');
    case 'SESSION_NOT_FOUND':
      return t('Deze verkoopdag bestaat niet meer.', 'This sales day no longer exists.');
    case 'ORDER_NOT_FOUND':
      return t('Die bestelling is er niet meer.', 'That order no longer exists.');
    case 'NOT_CANCELABLE':
      return t('Deze bestelling kan niet meer geannuleerd worden.', 'This order can no longer be cancelled.');
    case 'CANCEL_DEADLINE_PASSED':
      return t('De annulatiedeadline is voorbij.', 'The cancellation deadline has passed.');
    case 'TAKEOVER_CLOSED':
      return t('De afhaal is voorbij: vrijgeven of overnemen kan niet meer.', 'Pickup is over: releasing or taking over is no longer possible.');
    case 'RELEASE_NOT_POSSIBLE':
      return t('Deze bestelling kan niet vrijgegeven worden. Een bestelling in de doos van een grocomeet ligt niet aan de balie.', 'This order cannot be released. An order in a group order box is not at the desk.');
    case 'NOTHING_RELEASED':
      return t('Er is niets vrijgegeven om over te nemen.', 'Nothing has been released to take over.');
    case 'TAKEOVER_UNAVAILABLE':
      return t('Dit broodje is intussen al overgenomen.', 'This sandwich has already been taken over.');
    case 'INVALID_ORDER':
      return t('Er is intussen iets veranderd aan het aanbod. Het scherm is bijgewerkt; probeer opnieuw.', 'Something changed in the menu in the meantime. The screen has been updated; try again.');
    default:
      return error.message;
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
  content: { paddingHorizontal: SPACING.xl - 4, paddingTop: SPACING.lg, gap: SPACING.md, paddingBottom: SPACING.xxl },
  flex: { flex: 1 },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  kicker: {
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  rowIcon: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  link: { color: COLORS.strong, textDecorationLine: 'underline' },

  // De week: de datum in de marge, de dag achter een lijn, zoals de shiften. Geel
  // waar je al besteld hebt.
  day: { gap: SPACING.md, paddingVertical: 14 },
  dayTop: { flexDirection: 'row', gap: 14 },
  dayDivider: { borderTopWidth: 1, borderTopColor: COLORS.line },
  dayDate: { width: 46, paddingTop: 1 },
  dayWeekday: { fontFamily: FONTS.bold, fontSize: 11, letterSpacing: 1.2, color: COLORS.muted },
  dayNumber: { fontFamily: FONTS.bold, fontSize: 26, lineHeight: 30, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  dayBody: { flex: 1, minWidth: 0, borderLeftWidth: 3, borderLeftColor: COLORS.line2, paddingLeft: 14 },
  dayBodyOrdered: { borderLeftColor: COLORS.yellow },
  dayHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  ordered: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  tick: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.selected,
  },
  dayState: { fontFamily: FONTS.bold, fontSize: 15, lineHeight: 21, color: COLORS.ink },
  daySummary: { ...TYPE.small, fontSize: 14, color: COLORS.body, marginTop: 2 },
  dayMuted: { fontFamily: FONTS.medium, fontSize: 15, lineHeight: 21, color: COLORS.muted },
  dayButton: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paper2,
  },
  dayButtonPrimary: { backgroundColor: COLORS.selected },
  dayButtonLabel: { fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.strong },
  dayButtonLabelPrimary: { fontFamily: FONTS.bold, color: COLORS.onSelectedAccent },
  detail: { gap: SPACING.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  chip: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paper2,
  },
  chipLabel: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  chipDanger: { color: COLORS.dangerInk },
  countdown: {
    gap: SPACING.lg,
    padding: SPACING.lg + 4,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  countdownTop: { gap: 4 },
  countdownLabel: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.muted },
  countdownRow: { flexDirection: 'row', alignItems: 'baseline', gap: SPACING.md, flexWrap: 'wrap' },
  countdownPart: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  countdownValue: {
    fontFamily: FONTS.bold,
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -1.6,
    color: COLORS.strong,
    fontVariant: ['tabular-nums'],
  },
  countdownUnit: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.body },
  step: { flexDirection: 'row', gap: SPACING.md },
  stepRail: { width: 14, alignItems: 'center' },
  stepDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: COLORS.line2,
    backgroundColor: COLORS.surface,
  },
  // Het eerstvolgende moment: geel met een navy rand.
  stepDotFirst: { borderWidth: 3, borderColor: COLORS.strong, backgroundColor: COLORS.yellow },
  stepLine: { flex: 1, width: 2, backgroundColor: COLORS.line2 },
  stepText: { flex: 1, gap: 1, marginTop: -2 },
  stepTextGap: { paddingBottom: SPACING.md },
  stepTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: 14,
    paddingHorizontal: SPACING.lg,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  alertIcon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.yellow,
  },

  // Op Broodjes is alles één vlak: kaarten met een dun randje en zonder schaduw,
  // want de schaduwen kleurden de grond rond de dagen en de kaarten grijzer.
  flat: { shadowOpacity: 0, elevation: 0, borderWidth: 1, borderColor: COLORS.line2 },
  lines: { gap: SPACING.xs },
  orderLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  orderQty: { ...TYPE.body, color: COLORS.muted, minWidth: 24, fontVariant: ['tabular-nums'] },
  orderName: { ...TYPE.body, color: COLORS.ink, flex: 1 },
  orderPrice: { ...TYPE.body, color: COLORS.body, fontVariant: ['tabular-nums'] },
  orderTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingTop: SPACING.sm,
    marginTop: SPACING.xs,
  },

  // Het broodje van de week: een witte kaart met een geel label.
  special: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.line2,
  },
  specialPhoto: {
    width: '100%',
    aspectRatio: 2.6,
    backgroundColor: COLORS.paper2,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  specialBody: { padding: SPACING.lg, gap: 6 },
  tag: {
    alignSelf: 'flex-start',
    fontFamily: FONTS.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: COLORS.onYellow,
    backgroundColor: COLORS.yellow,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  specialName: { fontFamily: FONTS.bold, fontSize: 21, lineHeight: 26, letterSpacing: -0.5, color: COLORS.ink },
  specialLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  price: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  low: { fontFamily: FONTS.regular, fontSize: 13, color: COLORS.muted },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
  },
  thumb: { width: 44, height: 44, borderRadius: RADIUS.sm, backgroundColor: COLORS.paper2 },
  itemName: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  itemMeta: { ...TYPE.small, color: COLORS.body, fontVariant: ['tabular-nums'] },

  takeover: { gap: SPACING.sm },
  smallButton: {
    backgroundColor: COLORS.ink,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    minHeight: 40,
    justifyContent: 'center',
  },
  smallButtonLabel: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.paper },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },


  // Het totaal en de knop, vast onderaan zoals op /theokot op een gsm.
  // Zwevend boven de tabbalk, als een kaart.
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    paddingLeft: SPACING.lg,
    paddingRight: SPACING.md,
    paddingVertical: SPACING.md,
    borderRadius: 22,
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.navy,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  barTotal: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  barButton: { minWidth: 132 },
});
