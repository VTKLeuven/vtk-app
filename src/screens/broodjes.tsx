import { Image } from 'expo-image';
import { Bell, CircleAlert } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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
import { Columns } from '../components/Columns';
import { DatePin } from '../components/DatePin';
import { GlassSurface } from '../components/glass/GlassSurface';
import { GlassScroll } from '../components/head';
import { Stepper } from '../components/Stepper';
import {
  Button,
  Card,
  CardList,
  Empty,
  ErrorState,
  ListRow,
  Loading,
  ROW_ICON_INSET,
  RowIcon,
  Section,
  StaleNotice,
  Toggle,
} from '../components/ui';
import { formatDate, formatDay, formatEuro, formatTime, formatTimeRange } from '../format';
import { enablePush, pushIsOn } from '../push';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/** Onder dit aantal zegt de voorraad iets; daarboven staat ze er niet, zoals op /theokot. */
const LOW_STOCK = 5;

/**
 * Broodjes: bestellen, in de vorm van de bestelpagina van /theokot.
 *
 * Eén verkoopdag tegelijk, gekozen met de datumpinnen onder de titel; het broodje
 * van de week uitgelicht met zijn foto; het aanbod als lijst met een stapper; en
 * het totaal met de knop in een glazen balk boven de tabbalk, zoals de site dat
 * op een gsm onderaan doet. Op een tablet staan het broodje van de week en het
 * aanbod naast elkaar, en zo ook je bestelling en wat er vrijkwam.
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
 */
export default function BroodjesScreen() {
  const router = useTabRouter();
  const { locale, viewer, gate, refresh: refreshApp } = useApp();
  const resource = useResource('theokot', () => fetchTheokot(locale), locale);

  const title = t('Broodjes', 'Sandwiches');
  const subtitle = t('Bestellen en afhalen in het Theokot', 'Order and pick up at the Theokot');

  if (!viewer) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
          <Text style={styles.body}>
            {t('Een bestelling hangt aan jouw naam, dus die kan enkel met een account. Hetzelfde account als op vtk.be.', 'An order is linked to your name, so it needs an account. The same account as on vtk.be.')}
          </Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      </GlassScroll>
    );
  }

  if (gate) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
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
      </GlassScroll>
    );
  }

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (!resource.data) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        {resource.loading ? (
          <Loading label={t('Aanbod ophalen', 'Loading the menu')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  return (
    <Ordering
      title={title}
      subtitle={subtitle}
      data={resource.data}
      stale={resource.stale}
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      locale={locale}
      onChanged={() => {
        void resource.reload();
        void refreshApp();
      }}
    />
  );
}

/**
 * Bestellen: de verkoopdagen als datumpinnen, en van de gekozen dag het aanbod.
 * Standaard de eerste dag waarop je nog kan bestellen of al iets hebt staan.
 */
function Ordering({
  title,
  subtitle,
  data,
  stale,
  refreshing,
  onRefresh,
  locale,
  onChanged,
}: {
  title: string;
  subtitle: string;
  data: AppTheokot;
  stale: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  locale: AppLocale;
  onChanged: () => void;
}) {
  const layout = useLayout();
  const { sessions, ban, message, maxItemsPerOrder, maxWeeklySpecialPerOrder } = data;
  const [picked, setPicked] = useState<string | null>(null);
  const fallback =
    sessions.find((session) => session.canOrder || session.order || session.canTakeOver) ?? sessions[0];
  const session = sessions.find((item) => item.id === picked) ?? fallback;

  // Wat bovenaan de inhoud staat: oude gegevens, een schorsing, een bericht van
  // de Theokot-ploeg.
  const notices = (
    <>
      {stale ? <StaleNotice onRetry={onRefresh} /> : null}

      {ban ? (
        <Card featured>
          <View style={styles.titleRow}>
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
    </>
  );

  // De verkoopdagen als datumpinnen onder de titel (voorstel 1, november 2026),
  // tot tegen de rand van het scherm. Wit wat je kan kiezen, navy wat gekozen is.
  const pins =
    sessions.length > 1 ? (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.daysScroll, { marginHorizontal: -layout.gutter }]}
        contentContainerStyle={[styles.days, { paddingHorizontal: layout.gutter }]}
      >
        {sessions.map((item) => {
          const active = item.id === session?.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={item.order ? t(`${formatDay(item.date, locale)}, besteld`, `${formatDay(item.date, locale)}, ordered`) : formatDay(item.date, locale)}
              onPress={() => setPicked(item.id)}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <DatePin iso={item.date} locale={locale} tone={active ? 'ink' : 'plain'} month={false} />
              {/* Een stipje onder de dag waarop je al iets besteld hebt; even
                  hoog gehouden op de andere dagen, zodat de rij niet verspringt. */}
              <View collapsable={false} style={[styles.dayDot, item.order && styles.dayDotOn]} />
            </Pressable>
          );
        })}
      </ScrollView>
    ) : null;

  if (!session) {
    return (
      <GlassScroll
        title={title}
        subtitle={subtitle}
        headChildren={pins}
        refreshing={refreshing}
        onRefresh={onRefresh}
        contentContainerStyle={styles.content}
      >
        {notices}
        <Empty
          flush
          title={t('Geen verkoopdagen open', 'No sales days open')}
          hint={t('Er staat nu niets klaar om te bestellen. Het Theokot zet de dagen meestal een paar dagen op voorhand open.', 'There is nothing to order right now. The Theokot usually opens the days a few days in advance.')}
        />
      </GlassScroll>
    );
  }

  return (
    <SessionView
      session={session}
      title={title}
      subtitle={subtitle}
      pins={pins}
      notices={notices}
      refreshing={refreshing}
      onRefresh={onRefresh}
      locale={locale}
      banned={Boolean(ban)}
      maxItems={maxItemsPerOrder}
      maxWeeklySpecial={maxWeeklySpecialPerOrder}
      onChanged={onChanged}
    />
  );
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
        <Text style={[styles.title, styles.tabular]}>{formatEuro(order.totalCents)}</Text>
      </View>
    </View>
  );
}

/**
 * Eén verkoopdag: je reservatie, het aanbod en de balk onderaan. Een eigen
 * component per dag, zodat wat je op de ene dag aantikte niet meeschuift naar de
 * volgende.
 */
function SessionView({
  session,
  title,
  subtitle,
  pins,
  notices,
  refreshing,
  onRefresh,
  locale,
  banned,
  maxItems,
  maxWeeklySpecial,
  onChanged,
}: {
  session: AppTheokotSession;
  title: string;
  subtitle: string;
  /** De verkoopdagen, onder de titel. */
  pins: React.ReactNode;
  notices: React.ReactNode;
  refreshing: boolean;
  onRefresh: () => void;
  locale: AppLocale;
  banned: boolean;
  maxItems: number;
  maxWeeklySpecial: number;
  onChanged: () => void;
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  // Een bestaande reservatie aanpassen: dezelfde stappers, met je eigen broodjes
  // al ingevuld en als vrije voorraad meegeteld (`updateOrder` op de server).
  const [editing, setEditing] = useState(false);
  // Een andere dag gekozen: de keuzes van de vorige dag weg. Hier en niet met een
  // `key` op dit scherm, want die bouwde ook de kop met de foto en de scrollstrook
  // opnieuw op, en dan flitste de foto bij elke dagwissel en sprong je naar boven.
  const [shownSession, setShownSession] = useState(session.id);
  if (shownSession !== session.id) {
    setShownSession(session.id);
    setQuantities({});
    setEditing(false);
  }
  const order = session.order;
  const own = useMemo(() => {
    const map: Record<string, number> = {};
    for (const line of order?.lines ?? []) {
      if (line.sessionItemId) map[line.sessionItemId] = (map[line.sessionItemId] ?? 0) + line.quantity;
    }
    return map;
  }, [order]);

  const totals = useMemo(() => {
    let items = 0;
    let specials = 0;
    let cents = 0;
    for (const item of session.items) {
      const quantity = quantities[item.id] ?? 0;
      items += quantity;
      if (item.isWeeklySpecial) specials += quantity;
      cents += quantity * item.priceCents;
    }
    return { items, specials, cents };
  }, [quantities, session.items]);

  const setQuantity = useCallback((itemId: string, next: number) => {
    setQuantities((current) => ({ ...current, [itemId]: next }));
  }, []);

  const pickupEnd = formatTime(session.pickupEnd, locale);
  const ordering = session.window === 'OPEN' && (!order || editing);

  const submit = async () => {
    setBusy(true);
    const lines = session.items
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
    if (!order) return;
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

  const offered = session.canTakeOver ? session.items.filter((item) => (item.released ?? 0) > 0) : [];
  const ownCount = order?.lines.reduce((sum, line) => sum + line.quantity, 0) ?? 0;
  const ownWeekly = (order?.lines ?? []).reduce(
    (sum, line) =>
      sum + (session.items.find((item) => item.id === line.sessionItemId)?.isWeeklySpecial ? line.quantity : 0),
    0,
  );
  const special = session.items.find((item) => item.isWeeklySpecial);
  const regular = session.items.filter((item) => item !== special);

  /** De bovengrens per item: wat er nog is, wat er nog in de bestelling past, en de aparte limiet van het broodje van de week. */
  const limitFor = (item: AppTheokotItem) => {
    const quantity = quantities[item.id] ?? 0;
    const available = item.remaining + (editing ? (own[item.id] ?? 0) : 0);
    const roomInOrder = maxItems - totals.items + quantity;
    const roomForSpecial = item.isWeeklySpecial
      ? maxWeeklySpecial - totals.specials + quantity
      : Number.POSITIVE_INFINITY;
    return { quantity, available, max: Math.max(0, Math.min(available, roomInOrder, roomForSpecial)) };
  };

  const stock = (available: number) =>
    available === 0
      ? t('uitverkocht', 'sold out')
      : available <= LOW_STOCK
        ? t(`nog ${available}`, `${available} left`)
        : null;

  // Wie al besteld heeft, ziet zijn bestelling bovenaan de inhoud (voorstel 3,
  // november 2026; tot Glas in het geel onder de dagen), met aanpassen,
  // annuleren of vrijgeven erbij.
  const yours =
    order && !editing ? (
      <Card>
        <Text style={styles.kicker}>
          {t(`Jouw bestelling voor ${weekdayOf(session.date, locale)}`, `Your order for ${weekdayOf(session.date, locale)}`)}
        </Text>
        <OrderLines order={order} label={t('Totaal', 'Total')} />
        <Text style={styles.hint}>
          {t(
            `Afhalen ${formatTimeRange(session.pickupStart, session.pickupEnd, locale)} aan de balie, met je studentenkaart.`,
            `Pick up ${formatTimeRange(session.pickupStart, session.pickupEnd, locale)} at the desk, with your student card.`,
          )}
        </Text>
        {order.releasedCount ? (
          <Text style={styles.hint}>
            {order.releasedCount === 1
              ? t('1 broodje van deze bestelling staat vrij voor overname en is niet meer van jou.', '1 sandwich from this order is available for others to take over and is no longer yours.')
              : t(
                  `${order.releasedCount} broodjes van deze bestelling staan vrij voor overname en zijn niet meer van jou.`,
                  `${order.releasedCount} sandwiches from this order are available for others to take over and are no longer yours.`,
                )}{' '}
            {t(`Wat om ${pickupEnd} niet overgenomen is, telt als no-show.`, `What is not taken over by ${pickupEnd} counts as a no-show.`)}
          </Text>
        ) : null}
        {order.canCancel ? (
          <View style={styles.buttons}>
            {order.canEdit ? (
              <View style={styles.flex}>
                <Button label={t('Aanpassen', 'Edit')} variant="ghost" busy={busy} onPress={startEditing} />
              </View>
            ) : null}
            <View style={styles.flex}>
              <Button label={t('Annuleren', 'Cancel')} variant="ghost" busy={busy} onPress={cancel} />
            </View>
          </View>
        ) : order.canRelease && order.lines.length > 0 ? (
          <>
            <Text style={styles.hint}>
              {t(
                'De deadline is voorbij en je broodjes worden al gemaakt. Kan je toch niet komen, geef ze dan vrij: een ander kan ze overnemen.',
                'The deadline has passed and your sandwiches are already being made. If you cannot come after all, release them: someone else can take them over.',
              )}
            </Text>
            <Button label={t('Annuleren en vrijgeven', 'Cancel and release')} variant="ghost" busy={busy} onPress={release} />
          </>
        ) : (
          <Text style={styles.hint}>
            {t(
              'Kom je bestelling zeker afhalen: drie keer niet afhalen levert een tijdelijke schorsing op.',
              'Make sure to pick up your order: not picking up three times leads to a temporary suspension.',
            )}
          </Text>
        )}
      </Card>
    ) : null;

  // Het totaal en de knop, in een glazen balk die boven de tabbalk zweeft, zoals
  // de site ze op een gsm vast onderaan zet. Bestellen is de ene gele knop.
  const bar = ordering ? (
    <GlassSurface style={styles.bar}>
      <View style={styles.flex}>
        <Text style={styles.barTotal}>
          {totals.items === 0
            ? t('Kies je broodjes', 'Choose your sandwiches')
            : `${totals.items} ${totals.items === 1 ? t('broodje', 'sandwich') : t('broodjes', 'sandwiches')}, ${formatEuro(totals.cents)}`}
        </Text>
        <Text style={styles.hint}>
          {editing ? (
            <Text
              style={styles.link}
              onPress={() => {
                setEditing(false);
                setQuantities({});
              }}
            >
              {t('Niet aanpassen', 'Do not edit')}
            </Text>
          ) : (
            t(`Tot ${maxItems} per dag`, `Up to ${maxItems} per day`)
          )}
        </Text>
      </View>
      <View style={styles.barButton}>
        <Button
          label={editing ? t('Bewaren', 'Save') : t('Bestellen', 'Order')}
          variant="prominent"
          busy={busy}
          disabled={banned || totals.items === 0}
          onPress={() => void submit()}
        />
      </View>
    </GlassSurface>
  ) : null;

  return (
    <GlassScroll
      title={title}
      subtitle={subtitle}
      headChildren={pins}
      refreshing={refreshing}
      onRefresh={onRefresh}
      contentContainerStyle={styles.content}
      floating={bar}
    >
      {notices}

      {/* Nog niets te bestellen: aftellen tot het opent (voorstel E, eind
          november 2026), in plaats van één regel op een leeg scherm. */}
      {session.window === 'UPCOMING' && !order && offered.length === 0 ? (
        <Countdown session={session} locale={locale} onOpened={onRefresh} />
      ) : (
        <Text style={styles.when}>
          {session.window === 'UPCOMING' ? (
            <>{t('Bestellen opent', 'Ordering opens')} <Text style={styles.strong}>{formatDay(session.orderOpenAt, locale)}</Text>, </>
          ) : session.window === 'OPEN' ? (
            <>{t('Bestellen tot', 'Order until')} <Text style={styles.strong}>{formatDay(session.orderCloseAt, locale)} {formatTime(session.orderCloseAt, locale)}</Text>, </>
          ) : (
            <>{t('Bestellen is gesloten, ', 'Ordering is closed, ')}</>
          )}
          {t('afhalen', 'pickup')} <Text style={styles.strong}>{formatTimeRange(session.pickupStart, session.pickupEnd, locale)}</Text>.
        </Text>
      )}

      {/* Op een tablet naast elkaar: het broodje van de week en het aanbod, of je
          bestelling en wat er vrijkwam. Op een telefoon onder elkaar, in die
          volgorde. */}
      {yours || ordering || (offered.length > 0 && !banned) ? (
        <Columns max={2}>
          {yours}

          {ordering && special ? (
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
                    {stock(limitFor(special).available) ? (
                      <Text style={styles.low}>   {stock(limitFor(special).available)}</Text>
                    ) : null}
                  </Text>
                  <Stepper
                    value={limitFor(special).quantity}
                    max={limitFor(special).max}
                    label={special.name}
                    disabled={banned || limitFor(special).available === 0}
                    onChange={(next) => setQuantity(special.id, next)}
                  />
                </View>
              </View>
            </View>
          ) : null}

          {ordering ? (
            <Section title={t('Het aanbod', 'The menu')}>
              <CardList>
                {regular.map((item) => {
                  const { quantity, available, max } = limitFor(item);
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
                        disabled={banned || available === 0}
                        onChange={(next) => setQuantity(item.id, next)}
                      />
                    </View>
                  );
                })}
              </CardList>
            </Section>
          ) : null}

          {offered.length > 0 && !banned ? (
            <Section title={t('Vrijgekomen broodjes', 'Released sandwiches')}>
              <Text style={[styles.hint, styles.loose]}>
                {t(
                  `Na de deadline geannuleerd en al gemaakt. Neem je een broodje over, dan haal je het af en betaal je aan de balie, tot ${pickupEnd}.`,
                  `Cancelled after the deadline and already made. If you take over a sandwich, you pick it up and pay at the desk, until ${pickupEnd}.`,
                )}
              </Text>
              <CardList>
                {offered.map((item) => {
                  const full =
                    ownCount + 1 > maxItems || (item.isWeeklySpecial && ownWeekly + 1 > maxWeeklySpecial);
                  return (
                    <View key={item.id} style={styles.item}>
                      <View style={styles.flex}>
                        <Text style={styles.itemName}>{item.name}</Text>
                        <Text style={styles.itemMeta}>
                          {formatEuro(item.priceCents)}   {t(`${item.released} vrij`, `${item.released} available`)}
                        </Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t(`${item.name} overnemen`, `Take over ${item.name}`)}
                        accessibilityState={{ disabled: busy || full }}
                        disabled={busy || full}
                        onPress={() => takeOver(item)}
                        hitSlop={4}
                        style={({ pressed }) => [styles.smallButton, (busy || full) && styles.disabled, pressed && styles.pressed]}
                      >
                        <Text style={styles.smallButtonLabel}>{t('Overnemen', 'Take over')}</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </CardList>
            </Section>
          ) : null}
        </Columns>
      ) : null}

      {!ordering && !order && offered.length === 0 && session.window !== 'UPCOMING' ? (
        <Text style={[styles.hint, styles.loose]}>{t('Bestellen is gesloten voor deze dag.', 'Ordering is closed for this day.')}</Text>
      ) : null}
    </GlassScroll>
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
        const ok = await enablePush();
        if (!ok) {
          setChoice(false);
          Alert.alert(
            t('Meldingen staan uit', 'Notifications are off'),
            t('Zet meldingen voor de app aan in de instellingen van je telefoon, en probeer dan opnieuw.', 'Turn on notifications for the app in your phone settings, then try again.'),
          );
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

  // Een rij zoals onder Meldingen: het icoon op een navy waas, de schakelaar rechts.
  return (
    <CardList inset={0} separatorInset={ROW_ICON_INSET}>
      <ListRow
        leading={<RowIcon icon={Bell} />}
        title={t('Meld het als het opent', 'Notify me when it opens')}
        subtitle={t('Eén bericht wanneer je kan bestellen', 'One notification when you can order')}
        accessory={
          <Toggle
            value={on}
            disabled={busy}
            onValueChange={(next) => void toggle(next)}
            accessibilityLabel={t('Melding wanneer het bestellen opent', 'Notification when ordering opens')}
          />
        }
      />
    </CardList>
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
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  flex: { flex: 1 },
  title: { ...TYPE.headline, color: COLORS.ink },
  body: { ...TYPE.bodyText, color: COLORS.body },
  hint: { ...TYPE.footnote, color: COLORS.muted },
  // Losse tekst tussen de cellen, op de lijn van de tekst erin.
  loose: { paddingHorizontal: SPACING.lg },
  strong: { fontFamily: FONTS.semibold, color: COLORS.ink },
  tabular: { fontVariant: ['tabular-nums'] },
  kicker: {
    ...TYPE.footnote,
    fontFamily: FONTS.semibold,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: COLORS.muted,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  link: { color: COLORS.strong, textDecorationLine: 'underline' },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 },

  // De dagen lopen tot tegen de rand van het scherm.
  daysScroll: { flexGrow: 0 },
  days: { gap: SPACING.sm },
  // Een stipje onder de dag waarop je al iets besteld hebt. Doorzichtig als basis:
  // een rond vlak dat pas later een kleur krijgt, tekent Android vierkant.
  dayDot: {
    alignSelf: 'center',
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 4,
    backgroundColor: 'transparent',
  },
  dayDotOn: { backgroundColor: COLORS.strong },
  when: { ...TYPE.subhead, color: COLORS.body, paddingHorizontal: SPACING.lg },

  countdown: {
    gap: SPACING.lg,
    padding: SPACING.lg + 4,
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.surface,
  },
  countdownTop: { gap: 4 },
  countdownLabel: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.muted },
  countdownRow: { flexDirection: 'row', alignItems: 'baseline', gap: SPACING.md, flexWrap: 'wrap' },
  countdownPart: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  countdownValue: { ...TYPE.largeTitle, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  countdownUnit: { ...TYPE.callout, fontFamily: FONTS.semibold, color: COLORS.body },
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
  // Het eerstvolgende moment: een volle navy stip.
  stepDotFirst: { borderColor: COLORS.strong, backgroundColor: COLORS.strong },
  stepLine: { flex: 1, width: 2, backgroundColor: COLORS.line2 },
  stepText: { flex: 1, gap: 1, marginTop: -2 },
  stepTextGap: { paddingBottom: SPACING.md },
  stepTitle: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.ink },

  buttons: { flexDirection: 'row', gap: SPACING.sm },
  lines: { gap: SPACING.xs },
  orderLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  orderQty: { ...TYPE.bodyText, color: COLORS.muted, minWidth: 28, fontVariant: ['tabular-nums'] },
  orderName: { ...TYPE.bodyText, color: COLORS.ink, flex: 1 },
  orderPrice: { ...TYPE.bodyText, color: COLORS.body, fontVariant: ['tabular-nums'] },
  orderTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line2,
    paddingTop: SPACING.sm,
    marginTop: SPACING.xs,
  },

  // Het broodje van de week: een witte kaart met zijn foto en een label op een navy waas.
  special: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    overflow: 'hidden',
  },
  specialPhoto: {
    width: '100%',
    aspectRatio: 2.6,
    backgroundColor: COLORS.paper2,
  },
  specialBody: { padding: SPACING.lg, gap: 6 },
  tag: {
    ...TYPE.caption2,
    alignSelf: 'flex-start',
    fontFamily: FONTS.bold,
    letterSpacing: 0.8,
    color: COLORS.strong,
    backgroundColor: COLORS.wash,
    borderRadius: RADIUS.pill,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  specialName: { ...TYPE.title2, color: COLORS.ink },
  specialLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md, marginTop: 4 },
  price: { ...TYPE.subhead, flexShrink: 1, fontFamily: FONTS.semibold, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  low: { ...TYPE.footnote, color: COLORS.muted },

  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.md,
  },
  thumb: { width: 44, height: 44, borderRadius: RADIUS.sm, backgroundColor: COLORS.paper2 },
  itemName: { ...TYPE.headline, color: COLORS.ink },
  itemMeta: { ...TYPE.subhead, color: COLORS.body, fontVariant: ['tabular-nums'] },

  // Overnemen: een navy knopje in de rij.
  smallButton: {
    backgroundColor: COLORS.selected,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 16,
    minHeight: 36,
    justifyContent: 'center',
  },
  smallButtonLabel: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.onSelected },

  // Het totaal en de knop, in een glazen balk boven de tabbalk.
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingLeft: SPACING.lg + 2,
    paddingRight: SPACING.sm,
    paddingVertical: SPACING.sm,
    borderRadius: 32,
  },
  barTotal: { ...TYPE.headline, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  barButton: { minWidth: 132 },
});
