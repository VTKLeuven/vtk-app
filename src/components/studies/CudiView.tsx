import * as WebBrowser from 'expo-web-browser';
import { Image } from 'expo-image';
import { useFocusEffect, useScrollToTop } from 'expo-router';
import { CalendarClock, Check, ChevronDown, ChevronRight, ShoppingBag, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type {
  AppCudiArticle,
  AppCudiCatalog,
  AppCudiOverview,
  AppCudiOrder,
  AppCudiOrderResult,
  AppCudiTimeslots,
  AppLocale,
} from '../../api/contract';
import {
  cudiCheckout,
  fetchCudiCatalog,
  fetchCudiOverview,
  fetchCudiTimeslots,
  placeCudiOrder,
} from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { formatDayShort, formatTime } from '../../format';
import { useTabRouter } from '../../navigation';
import { useApp } from '../../state/app';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, HEAD, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { SearchField } from '../SearchField';
import { Stepper } from '../Stepper';
import { Button, Card, CardList, Empty, ErrorState, Loading, MarginRegister, StaleNotice } from '../ui';
import { SlideSheet } from '../SlideSheet';
import { YellowHead, YellowHeadButton } from '../YellowHead';
import { CudiOrderCard, euro } from './CudiOrderCard';
import type { StudiesTabs } from './tabs';
import { CARD_SHADOW } from '../HomeSection';
import { HeadScroll } from '../HeadScroll';
import { IS_EN, t } from '../../i18n';
import { barMargin, TabBarSpacer, useTabBarSpace } from '../TabBar';

/**
 * Wanneer een oudere cudi geen maximum meestuurt: één. Strenger dan cudi kan nooit
 * kwaad, soepeler wel (Regel 1).
 */
const FALLBACK_MAX = 1;

type Cart = Record<string, number>;
type Placed = Extract<AppCudiOrderResult, { ok: true }>;

/**
 * De cursusdienst, het tweede tabblad van Studies.
 *
 * Van boven naar onder in de volgorde waarin je het nodig hebt:
 *
 * 1. **De openingsuren** van deze week: wanneer kan ik langs.
 * 2. **Wat klaarligt**, met tot wanneer en de knop om een tijdslot te kiezen,
 *    of anders de tijdsloten zelf.
 * 3. Wat nog op levering wacht, en de link naar al je bestellingen.
 * 4. **Zoeken** en de cursussen van jouw vakken, als register met een stapper,
 *    en de balk met het totaal onder de lijst, zoals bij Broodjes.
 * 5. Het algemene materiaal ("Voor iedereen"), dichtgeklapt: het is lang en
 *    zelden waarvoor je komt.
 *
 * **Cudi beslist alles**: reserveren gaat door dezelfde functie als de knop in de
 * webshop (`placeOrderForUser`), ook het maximum per artikel en de wachtlijst.
 */
export function CudiView({ tabs, linked }: { tabs: StudiesTabs; linked: boolean }) {
  const router = useTabRouter();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { locale, viewer } = useApp();
  const enabled = Boolean(viewer) && linked;
  const scroll = useRef<ScrollViewInstance>(null);
  // Een tik op de tab waar je al staat, scrolt naar boven.
  useScrollToTop(scroll);

  const overview = useResource('cudi', () => fetchCudiOverview(locale), `${locale}:${viewer?.id ?? 'anon'}`, enabled);
  const catalog = useResource(
    'cudi-catalogus',
    () => fetchCudiCatalog(locale),
    `${locale}:${viewer?.id ?? 'anon'}`,
    enabled,
  );
  const timeslots = useResource(
    'cudi-tijdsloten',
    () => fetchCudiTimeslots(locale),
    `${locale}:${viewer?.id ?? 'anon'}`,
    enabled,
  );

  const [query, setQuery] = useState('');
  const search = useCatalogSearch(query, locale, enabled);
  const [generalOpen, setGeneralOpen] = useState(false);
  const [cart, setCart] = useState<Cart>({});
  // Wat er in het mandje zit, blijft gekend ook als het niet meer in de zoekresultaten staat.
  const [known, setKnown] = useState<Record<string, AppCudiArticle>>({});
  const [confirming, setConfirming] = useState(false);
  const [paymentChoice, setPaymentChoice] = useState<'ONSITE' | 'ONLINE'>('ONSITE');
  const [busy, setBusy] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Placed | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      void overview.reload();
      void catalog.reload();
      void timeslots.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enabled]),
  );

  const articles = useMemo(() => {
    const map = new Map<string, AppCudiArticle>(Object.entries(known));
    for (const source of [catalog.data, search.catalog]) {
      for (const subject of source?.subjects ?? []) for (const a of subject.articles) map.set(a.id, a);
      for (const group of source?.general ?? []) for (const a of group.articles) map.set(a.id, a);
    }
    return map;
  }, [catalog.data, search.catalog, known]);

  const lines = Object.entries(cart)
    .filter(([id, quantity]) => quantity > 0 && articles.has(id))
    .map(([id, quantity]) => ({ article: articles.get(id) as AppCudiArticle, quantity }));
  const total = lines.reduce((sum, line) => sum + line.article.price * line.quantity, 0);
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);

  const hours = overview.data?.hours ?? null;
  // De uren van de week staan dicht, zoals bij Alma.
  const [hoursOpen, setHoursOpen] = useState(false);
  const showHours = Boolean(hours && !hours.unavailable && hours.entries.length > 0);
  /**
   * De gele kop: de pillen en rechts al je bestellingen. Het logo en wanneer de
   * cursusdienst open is, stonden hier tot eind november 2026 ook, maar dat stond
   * dan twee keer op het scherm: de openingsuren staan eronder (`HoursCard`), met
   * het logo. De knop naar de tijdsloten staat in de kaart daaronder (`ReadyCard`
   * of `TimeslotCard`), die er altijd is wanneer cudi met tijdsloten werkt.
   */
  const head = (
    <YellowHead
      title="Studies"
      tabs={tabs}
      right={
        viewer ? (
          <YellowHeadButton label={t('Al je bestellingen', 'All your orders')} onPress={() => router.push('/cudi-bestellingen')}>
            <ShoppingBag color={HEAD.onButton} size={19} />
          </YellowHeadButton>
        ) : undefined
      }
    />
  );

  if (!viewer) {
    return (
      <>
        <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content}>
          <Card>
            <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
            <Text style={styles.body}>
              {t('Een reservatie hangt aan jouw naam. Met je VTK-account reserveer je hier, zonder apart account bij de cursusdienst.', 'A reservation is linked to your name. With your VTK account you reserve here, without a separate course shop account.')}
            </Text>
            <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
          </Card>
        </HeadScroll>
      </>
    );
  }

  if (!linked || overview.data?.available === false) {
    return (
      <>
        {head}
        <Empty
          title={t('Reserveren kan hier nog niet', 'Reserving is not possible here yet')}
          hint={t('Op cudi.vtk.be wel, met hetzelfde VTK-account.', 'It is on cudi.vtk.be, with the same VTK account.')}
          action={{ label: t('Naar cudi.vtk.be', 'To cudi.vtk.be'), onPress: () => void WebBrowser.openBrowserAsync('https://cudi.vtk.be/vtk/shop') }}
        />
      </>
    );
  }

  if (overview.loading && !overview.data) {
    return (
      <>
        {head}
        <Loading label={t('De cursusdienst ophalen', 'Loading the course shop')} />
      </>
    );
  }
  if (!overview.data) {
    return (
      <>
        {head}
        <ErrorState message={messageFor(overview.error)} onRetry={() => void overview.refresh()} />
      </>
    );
  }

  const data = overview.data;
  const ordering = catalog.data?.ordering ?? data.ordering;
  const cudiBase = data.shopUrl.replace(/\/shop\/?$/, '');
  const openStep = (url: string, title: string) => router.push({ pathname: '/web', params: { url, title } });

  const setQuantity = (article: AppCudiArticle, quantity: number) => {
    setPlaced(null);
    setKnown((current) => ({ ...current, [article.id]: article }));
    setCart((current) => ({ ...current, [article.id]: quantity }));
  };

  const clearCart = () =>
    Alert.alert(t('Mandje leegmaken?', 'Empty basket?'), t(
      `${count} ${count === 1 ? 'artikel' : 'artikels'} uit je mandje halen.`,
      `Remove ${count} ${count === 1 ? 'item' : 'items'} from your basket.`,
    ), [
      { text: t('Behouden', 'Keep'), style: 'cancel' },
      { text: t('Leegmaken', 'Empty'), style: 'destructive', onPress: () => setCart({}) },
    ]);

  const startConfirm = () => {
    setPaymentChoice(ordering.paymentMode === 'ONLINE_ONLY' ? 'ONLINE' : 'ONSITE');
    setConfirming(true);
  };

  const submit = async () => {
    setBusy('submit');
    try {
      const result = await placeCudiOrder(locale, {
        items: lines.map((line) => ({ articleId: line.article.id, quantity: line.quantity })),
        paymentChoice: ordering.paymentMode === 'BOTH' ? paymentChoice : undefined,
      });
      setConfirming(false);
      if (!result.ok) {
        // Wat cudi weigerde, gaat uit het mandje; de rest blijft staan.
        if (result.articleIds.length > 0) {
          setCart((current) => {
            const next = { ...current };
            for (const id of result.articleIds) delete next[id];
            return next;
          });
        }
        Alert.alert(t('Niet gereserveerd', 'Not reserved'), result.message);
        void catalog.reload();
        return;
      }
      setCart({});
      setPlaced(result);
      scroll.current?.scrollTo({ y: 0, animated: true });
      if (result.checkoutUrl) await WebBrowser.openBrowserAsync(result.checkoutUrl);
      void overview.reload();
      void catalog.reload();
    } catch (error) {
      setConfirming(false);
      Alert.alert(t('Niet gereserveerd', 'Not reserved'), messageFor(error instanceof Error ? error : null));
    } finally {
      setBusy(null);
    }
  };

  const pay = async (order: AppCudiOrder) => {
    setBusy(order.id);
    try {
      const { checkoutUrl } = await cudiCheckout(locale, order.id);
      await WebBrowser.openBrowserAsync(checkoutUrl);
      void overview.reload();
    } catch (error) {
      Alert.alert(t('Betalen lukte niet', 'Payment failed'), messageFor(error instanceof Error ? error : null));
    } finally {
      setBusy(null);
    }
  };

  const open = data.orders.filter((order) => order.open);
  const ready = open.flatMap((order) =>
    order.lines.filter((line) => line.status === 'ASSIGNED').map((line) => ({ order, line })),
  );
  const waiting = open.filter((order) => !order.lines.some((line) => line.status === 'ASSIGNED'));
  const closedMessage = !data.gate && !ordering.open ? ordering.message : null;
  const searching = query.trim().length >= 2;
  const shown = searching ? search.catalog : catalog.data;

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroll}
        style={styles.root}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={overview.refreshing}
            onRefresh={() => {
              void overview.refresh();
              void catalog.reload();
              void timeslots.reload();
            }}
          />
        }
      >
        <View style={styles.overscroll} />
        {head}
        <View style={styles.content}>
        {overview.stale ? <StaleNotice onRetry={() => void overview.refresh()} /> : null}

        {data.gate ? (
          <Card featured>
            <Text style={styles.title}>
              {data.gate.kind === 'TERMS' ? t('Eerst één keer naar de cursusdienst', 'Visit the course shop once first') : t('De webshop staat dicht', 'The webshop is closed')}
            </Text>
            <Text style={styles.body}>
              {data.gate.kind === 'TERMS'
                ? t('Log er eenmalig in met je VTK-account en aanvaard de voorwaarden. Daarna reserveer je hier.', 'Log in there once with your VTK account and accept the terms. After that you reserve here.')
                : t('De cursusdienst heeft online bestellen voorlopig uitgezet.', 'The course shop has turned off online ordering for now.')}
            </Text>
            {data.gate.kind === 'TERMS' ? (
              <Button label={t('Verder op de cursusdienst', 'Continue at the course shop')} onPress={() => openStep(data.gate!.url, t('Cursusdienst', 'Course shop'))} />
            ) : null}
          </Card>
        ) : null}

        {closedMessage ? (
          <Card featured>
            <Text style={styles.title}>{t('Reserveren kan nu niet', 'Reserving is not possible now')}</Text>
            <Text style={styles.body}>{closedMessage}</Text>
          </Card>
        ) : null}

        {placed ? <PlacedNotice result={placed} /> : null}

        {/* Wanneer je langs kan en wanneer je komt, horen samen: dichter bij elkaar
            dan de rest van het scherm. */}
        {showHours || ready.length > 0 || timeslots.data?.enabled ? (
          <View style={styles.pickup}>
            {showHours && hours ? (
              <HoursCard hours={hours} open={hoursOpen} onToggle={() => setHoursOpen((current) => !current)} />
            ) : null}

            {ready.length > 0 ? (
              <ReadyCard
                ready={ready}
                locale={locale}
                timeslots={timeslots.data}
                onTimeslots={() => router.push('/cudi-tijdsloten')}
              />
            ) : timeslots.data?.enabled ? (
              <TimeslotCard
                timeslots={timeslots.data}
                locale={locale}
                onOpen={() => router.push('/cudi-tijdsloten')}
              />
            ) : null}
          </View>
        ) : null}

        {waiting.map((order) => (
          <CudiOrderCard
            key={order.id}
            order={order}
            ordering={data.ordering}
            locale={locale}
            busy={busy}
            onPay={() => void pay(order)}
          />
        ))}

        {!data.gate ? (
          <View style={styles.block}>
            <Text accessibilityRole="header" style={styles.heading}>{searching ? t('Zoeken', 'Search') : t('Voor jouw vakken', 'For your courses')}</Text>
            <SearchField
              value={query}
              onChange={setQuery}
              placeholder={t('Zoek een vak of cursus', 'Search a course or course book')}
              label={t('Zoeken in de cursusdienst', 'Search the course shop')}
              style={styles.search}
            />
            {searching ? (
              search.loading && !search.catalog ? (
                <ActivityIndicator color={COLORS.strong} style={styles.spinner} />
              ) : search.error ? (
                <Text style={styles.hint}>{search.error}</Text>
              ) : search.catalog ? (
                <>
                  <Text style={styles.hint}>
                    {search.catalog.searchedAll ? t('In het hele aanbod van de cursusdienst.', 'In the whole course shop catalogue.') : t('In de vakken op je profiel.', 'In the courses on your profile.')}
                  </Text>
                  {/* Eerst wat voor iedereen is, dan je eigen vakken, dan de rest
                      van het aanbod. Welke vakken van jou zijn, zegt de catalogus
                      zonder zoekterm ("Voor jouw vakken"). */}
                  {search.catalog.general.length > 0 ? (
                    <>
                      <Text style={styles.searchGroup}>{t('Algemeen', 'General')}</Text>
                      <GeneralGroups
                        groups={search.catalog.general}
                        cart={cart}
                        orderingOpen={ordering.open}
                        onQuantity={setQuantity}
                      />
                    </>
                  ) : null}
                  {(() => {
                    const ownIds = new Set((catalog.data?.subjects ?? []).map((subject) => subject.id));
                    const own = search.catalog.subjects.filter((subject) => ownIds.has(subject.id));
                    const other = search.catalog.subjects.filter((subject) => !ownIds.has(subject.id));
                    return (
                      <>
                        {own.length > 0 ? (
                          <>
                            <Text style={styles.searchGroup}>{t('Je vakken', 'Your courses')}</Text>
                            <SubjectList
                              catalog={{ ...search.catalog, subjects: own }}
                              cart={cart}
                              orderingOpen={ordering.open}
                              onQuantity={setQuantity}
                            />
                          </>
                        ) : null}
                        {other.length > 0 ? (
                          <>
                            <Text style={styles.searchGroup}>{own.length > 0 || ownIds.size > 0 ? t('Andere vakken', 'Other courses') : t('Vakken', 'Courses')}</Text>
                            <SubjectList
                              catalog={{ ...search.catalog, subjects: other }}
                              cart={cart}
                              orderingOpen={ordering.open}
                              onQuantity={setQuantity}
                            />
                          </>
                        ) : null}
                      </>
                    );
                  })()}
                  {search.catalog.subjects.length === 0 && search.catalog.general.length === 0 ? (
                    <Text style={styles.hint}>{t(`Niets gevonden voor “${query.trim()}”.`, `Nothing found for “${query.trim()}”.`)}</Text>
                  ) : null}
                </>
              ) : null
            ) : catalog.loading && !catalog.data ? (
              <Loading label={t('Het aanbod ophalen', 'Loading the catalogue')} />
            ) : !catalog.data ? (
              <ErrorState message={messageFor(catalog.error)} onRetry={() => void catalog.refresh()} />
            ) : !catalog.data.hasProfileSubjects ? (
              <Card>
                <Text style={styles.title}>{t('Duid eerst je vakken aan', 'Select your courses first')}</Text>
                <Text style={styles.body}>
                  {t(
                    'Je ziet hier de cursussen van de vakken op je profiel bij de cursusdienst. Kies ze één keer; daarna staan ze hier.',
                    'Here you see the course books for the courses on your course shop profile. Choose them once; after that they are listed here.',
                  )}
                </Text>
                <Button
                  label={t('Vakken kiezen', 'Choose courses')}
                  variant="ghost"
                  onPress={() => openStep(catalog.data!.subjectsUrl, t('Je vakken', 'Your courses'))}
                />
              </Card>
            ) : catalog.data.subjects.length === 0 ? (
              <Text style={styles.hint}>
                {t('Voor je vakken is er dit semester (nog) niets te reserveren.', 'There is nothing to reserve for your courses this semester (yet).')}
              </Text>
            ) : (
              <SubjectList catalog={catalog.data} cart={cart} orderingOpen={ordering.open} onQuantity={setQuantity} />
            )}
          </View>
        ) : null}

        {!data.gate && !searching && shown && shown.general.length > 0 ? (
          <View style={styles.block}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: generalOpen }}
              onPress={() => setGeneralOpen((value) => !value)}
              style={({ pressed }) => [styles.collapse, pressed && styles.pressed]}
            >
              <View style={styles.flex}>
                <Text style={styles.collapseTitle}>{t('Voor iedereen', 'For everyone')}</Text>
                <Text style={styles.hint} numberOfLines={1}>
                  {`${articleCount(shown.general.reduce((sum, group) => sum + group.articles.length, 0))}: ${shown.general.map((group) => group.type.toLocaleLowerCase('nl')).join(', ')}`}
                </Text>
              </View>
              <ChevronDown size={20} color={COLORS.muted} style={generalOpen ? styles.chevronOpen : undefined} />
            </Pressable>
            {generalOpen ? (
              <GeneralGroups groups={shown.general} cart={cart} orderingOpen={ordering.open} onQuantity={setQuantity} />
            ) : null}
          </View>
        ) : null}

        <MarginRegister
          title={t('Op cudi.vtk.be', 'On cudi.vtk.be')}
          links={[
            { label: t('Tweedehands', 'Second-hand'), url: `${cudiBase}/secondhand` },
            { label: t('Printen', 'Printing'), url: `${cudiBase}/printer` },
          ].map((link) => ({
            label: link.label,
            external: true,
            onPress: () => void WebBrowser.openBrowserAsync(link.url),
          }))}
        />
        </View>
        {count > 0 ? <View style={styles.barSpace} /> : <TabBarSpacer />}
      </ScrollView>

      {/* Boven de zwevende tabbalk: eronder was Reserveren op een telefoon niet te raken. */}
      {count > 0 ? (
        <View style={[styles.bar, { marginBottom: barMargin(tabSpace) }]}>
          <View style={styles.flex}>
            <Text style={styles.barTotal}>
              {articleCount(count)}, {euro(total)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Mandje leegmaken', 'Empty basket')}
              onPress={clearCart}
              hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
            >
              <Text style={styles.barLink}>{t('Mandje leegmaken', 'Empty basket')}</Text>
            </Pressable>
          </View>
          <View style={styles.barButton}>
            <Button label={t('Reserveren', 'Reserve')} disabled={!ordering.open} onPress={startConfirm} />
          </View>
        </View>
      ) : null}

      <SlideSheet
        visible={confirming}
        onClose={() => busy === null && setConfirming(false)}
        style={[styles.sheet, { paddingBottom: insets.bottom + SPACING.lg }]}
      >
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>{t('Je reservatie', 'Your reservation')}</Text>
          <Pressable
            onPress={() => setConfirming(false)}
            disabled={busy !== null}
            hitSlop={12}
            accessibilityLabel={t('Sluiten', 'Close')}
            accessibilityRole="button"
          >
            <X size={20} color={COLORS.muted} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.sheetBody}>
          <CardList inset={0} style={styles.sheetList}>
            {lines.map(({ article, quantity }) => (
              <View key={article.id} style={styles.sheetLine}>
                <View style={styles.flex}>
                  <Text style={styles.name} numberOfLines={2}>
                    {quantity > 1 ? `${quantity} × ` : ''}
                    {article.title}
                  </Text>
                  <Text style={[styles.meta, article.availableNow ? styles.readyText : styles.waitText]}>
                    {article.availableNow ? t('Ligt meteen klaar', 'Ready right away') : t('Op de wachtlijst tot er een binnen is', 'On the waiting list until one comes in')}
                  </Text>
                </View>
                <Text style={styles.price}>{euro(article.price * quantity)}</Text>
              </View>
            ))}
            <View style={styles.sheetTotal}>
              <Text style={styles.title}>{t('Totaal', 'Total')}</Text>
              <Text style={styles.price}>{euro(total)}</Text>
            </View>
          </CardList>

          {ordering.paymentMode === 'BOTH' && ordering.onlineCheckout ? (
            <View style={styles.choices} accessibilityRole="radiogroup">
              {(
                [
                  { value: 'ONSITE', label: t('Betalen bij het afhalen', 'Pay at pickup'), hint: t('Aan de balie van de cursusdienst', 'At the course shop desk') },
                  { value: 'ONLINE', label: t('Nu online betalen', 'Pay online now'), hint: t('Daarna opent de betaalpagina', 'Then the payment page opens') },
                ] as const
              ).map((choice) => {
                const active = paymentChoice === choice.value;
                return (
                  <Pressable
                    key={choice.value}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => setPaymentChoice(choice.value)}
                    style={[styles.choice, active && styles.choiceActive]}
                  >
                    <View style={[styles.radio, active && styles.radioActive]}>
                      {active ? <Check size={12} color={COLORS.onSelected} /> : null}
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.name}>{choice.label}</Text>
                      <Text style={styles.meta}>{choice.hint}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <Text style={styles.hint}>
              {ordering.paymentMode === 'ONLINE_ONLY'
                ? t('Je betaalt meteen online; na het reserveren opent de betaalpagina.', 'You pay online right away; the payment page opens after reserving.')
                : t('Je betaalt bij het afhalen, aan de balie van de cursusdienst.', 'You pay at pickup, at the course shop desk.')}
            </Text>
          )}
        </ScrollView>

        <View style={styles.sheetButtons}>
          <Button label={t('Reserveren', 'Reserve')} busy={busy === 'submit'} onPress={() => void submit()} />
        </View>
      </SlideSheet>
    </View>
  );
}

/** Zoeken terwijl je tikt, met een korte pauze; een traag antwoord overschrijft geen sneller. */
function useCatalogSearch(query: string, locale: AppLocale, enabled: boolean) {
  const [state, setState] = useState<{ catalog: AppCudiCatalog | null; loading: boolean; error: string | null }>({
    catalog: null,
    loading: false,
    error: null,
  });
  const latest = useRef(0);

  useEffect(() => {
    const q = query.trim();
    if (!enabled || q.length < 2) return;
    const id = ++latest.current;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setState((current) => ({ ...current, loading: true, error: null }));
      fetchCudiCatalog(locale, q, controller.signal)
        .then((result) => {
          if (latest.current === id) setState({ catalog: result, loading: false, error: null });
        })
        .catch((error: Error) => {
          if (latest.current === id && error.name !== 'AbortError') {
            setState({ catalog: null, loading: false, error: messageFor(error) });
          }
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, locale, enabled]);

  return query.trim().length < 2 ? NO_SEARCH : state;
}

const NO_SEARCH = { catalog: null as AppCudiCatalog | null, loading: false, error: null };

/**
 * Wat er klaarligt, bovenaan: per cursus tot wanneer, en de knop voor een
 * tijdslot. Een gereserveerd slot staat erbij, zodat je weet wanneer je gaat.
 */
function ReadyCard({
  ready,
  locale,
  timeslots,
  onTimeslots,
}: {
  ready: { order: AppCudiOrder; line: AppCudiOrder['lines'][number] }[];
  locale: AppLocale;
  timeslots: AppCudiTimeslots | null;
  onTimeslots: () => void;
}) {
  const next = timeslots?.mine[0] ?? null;
  const usesSlots = timeslots ? timeslots.enabled : true;
  return (
    <Card featured>
      <View style={styles.readyHead}>
        <Text style={[styles.title, styles.flex]}>{t('Klaar om af te halen', 'Ready for pickup')}</Text>
        <Text style={[styles.pill, styles.pillOk]}>{ready.length}</Text>
      </View>
      <View style={styles.readyLines}>
        {ready.map(({ order, line }) => (
          <View key={line.id} style={styles.readyLine}>
            <Text style={styles.readyTitle} numberOfLines={2}>
              {line.quantity > 1 ? `${line.quantity} × ` : ''}
              {line.title}
            </Text>
            <Text style={styles.meta}>
              {line.pickupDeadline
                ? t(
                    `Tot ${formatDayShort(line.pickupDeadline, locale)} ${formatTime(line.pickupDeadline, locale)}`,
                    `Until ${formatDayShort(line.pickupDeadline, locale)} ${formatTime(line.pickupDeadline, locale)}`,
                  )
                : t('Ligt klaar', 'Ready')}
              {' · '}#{order.number}
            </Text>
          </View>
        ))}
      </View>
      {next ? (
        <View style={styles.slot}>
          <CalendarClock size={18} color={COLORS.okInk} />
          <Text style={[styles.slotText, styles.flex]}>
            {t('Je tijdslot:', 'Your time slot:')} {formatDayShort(next.start, locale)} {formatTime(next.start, locale)} -{' '}
            {formatTime(next.end, locale)}
          </Text>
        </View>
      ) : null}
      {usesSlots ? (
        <Button
          label={next ? t('Tijdslot wijzigen', 'Change time slot') : t('Tijdslot reserveren', 'Book a time slot')}
          variant={next ? 'ghost' : 'primary'}
          onPress={onTimeslots}
        />
      ) : (
        <Text style={styles.hint}>{t('Kom langs tijdens de openingsuren, hierboven.', 'Come by during the opening hours, above.')}</Text>
      )}
    </Card>
  );
}

/**
 * De tijdsloten, ook zonder iets dat klaarligt: op cudi.vtk.be kan je altijd een
 * tijdslot nemen, dus hier ook. Tot november 2026 stond de knop enkel in
 * `ReadyCard`, en wie niets klaar had liggen, vond de tijdsloten nergens.
 */
function TimeslotCard({
  timeslots,
  locale,
  onOpen,
}: {
  timeslots: AppCudiTimeslots;
  locale: AppLocale;
  onOpen: () => void;
}) {
  const next = timeslots.mine[0] ?? null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        next
          ? t(
              `Je tijdslot, ${formatDayShort(next.start, locale)} ${formatTime(next.start, locale)}. Wijzigen`,
              `Your time slot, ${formatDayShort(next.start, locale)} ${formatTime(next.start, locale)}. Change`,
            )
          : t('Een tijdslot reserveren om af te halen', 'Book a time slot for pickup')
      }
      onPress={onOpen}
      style={({ pressed }) => [styles.slotCard, pressed && styles.pressed]}
    >
      <View style={styles.slotIcon}>
        <CalendarClock size={20} color={COLORS.onYellow} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.title}>{next ? t('Je tijdslot', 'Your time slot') : t('Tijdslot reserveren', 'Book a time slot')}</Text>
        <Text style={styles.meta}>
          {next
            ? `${formatDayShort(next.start, locale)} ${formatTime(next.start, locale)} - ${formatTime(next.end, locale)}`
            : t('Kies wanneer je je cursussen komt afhalen', 'Choose when you come to collect your course books')}
        </Text>
      </View>
      <ChevronRight size={18} color={COLORS.muted} />
    </Pressable>
  );
}

/** Het algemene materiaal (syllabi voor iedereen, labojassen), per soort. */
function GeneralGroups({
  groups,
  cart,
  orderingOpen,
  onQuantity,
}: {
  groups: AppCudiCatalog['general'];
  cart: Cart;
  orderingOpen: boolean;
  onQuantity: (article: AppCudiArticle, quantity: number) => void;
}) {
  return (
    <>
      {groups.map((group) => (
        <View key={group.type} style={styles.subject}>
          <View style={styles.subjectHead}>
            <Text style={styles.subjectName}>{group.type}</Text>
          </View>
          <CardList>
            {group.articles.map((article) => (
              <ArticleRow
                key={article.id}
                article={article}
                quantity={cart[article.id] ?? 0}
                orderingOpen={orderingOpen}
                onQuantity={(q) => onQuantity(article, q)}
              />
            ))}
          </CardList>
        </View>
      ))}
    </>
  );
}

function SubjectList({
  catalog,
  cart,
  orderingOpen,
  onQuantity,
}: {
  catalog: AppCudiCatalog;
  cart: Cart;
  orderingOpen: boolean;
  onQuantity: (article: AppCudiArticle, quantity: number) => void;
}) {
  return (
    <>
      {catalog.subjects.map((subject) => (
        <View key={subject.id} style={styles.subject}>
          <View style={styles.subjectHead}>
            {subject.code ? <Text style={styles.code}>{subject.code}</Text> : null}
            <Text style={styles.subjectName}>{subject.name}</Text>
          </View>
          <CardList>
            {subject.articles.map((article) => (
              <ArticleRow
                key={article.id}
                article={article}
                quantity={cart[article.id] ?? 0}
                orderingOpen={orderingOpen}
                onQuantity={(q) => onQuantity(article, q)}
              />
            ))}
          </CardList>
        </View>
      ))}
    </>
  );
}

/**
 * Eén cursus. Twee lagen, zodat een lange titel niet tussen de omslag en de
 * stapper geperst wordt: bovenaan de titel en de auteur over de volle breedte,
 * daaronder de prijs en de pillen, met de stapper rechts.
 *
 * De pillen spreken de kleurtaal van de shiften op de site: groen is in orde
 * (op voorraad, al gekocht), geel is van jou en ligt klaar, oker is wachten
 * (gereserveerd, wachtlijst), rood is op, grijs is niet te bestellen.
 */
function ArticleRow({
  article,
  quantity,
  orderingOpen,
  onQuantity,
}: {
  article: AppCudiArticle;
  quantity: number;
  orderingOpen: boolean;
  onQuantity: (quantity: number) => void;
}) {
  const reserved = article.mine.find((m) => m.kind === 'ASSIGNED' || m.kind === 'BOOKED');
  const bought = article.mine.find((m) => m.kind === 'SOLD');
  const byline = [article.author, article.type].filter(Boolean).join(' · ');
  const max = article.maxQuantity ?? FALLBACK_MAX;
  const stockStyle =
    article.stock?.tone === 'red' ? styles.pillDanger : article.stock?.tone === 'amber' ? styles.pillLow : styles.pillOk;

  return (
    <View style={styles.item}>
      <View style={styles.itemTop}>
        {article.coverUrl ? (
          <Image cachePolicy="memory-disk" source={{ uri: article.coverUrl }} style={styles.cover} contentFit="cover" />
        ) : null}
        <View style={styles.flex}>
          <Text style={styles.name} numberOfLines={3}>
            {article.title}
          </Text>
          {byline ? (
            <Text style={styles.meta} numberOfLines={1}>
              {byline}
            </Text>
          ) : null}
          {article.note ? (
            <Text style={styles.hint} numberOfLines={2}>
              {article.note}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.itemBottom}>
        <View style={styles.tags}>
          <Text style={styles.price}>{euro(article.price)}</Text>
          {article.memberPrice && article.listPrice > article.price ? (
            <Text style={styles.strike}>{euro(article.listPrice)}</Text>
          ) : null}
          {reserved ? (
            reserved.kind === 'ASSIGNED' ? (
              <Text style={[styles.pill, styles.pillMine]}>{t('Ligt voor je klaar', 'Ready for you')}</Text>
            ) : (
              <Text style={[styles.pill, styles.pillLow]}>{t('Gereserveerd', 'Reserved')}</Text>
            )
          ) : bought ? (
            <Text style={[styles.pill, styles.pillOk]}>{t('Al gekocht', 'Already bought')}</Text>
          ) : article.stock ? (
            <Text style={[styles.pill, stockStyle]}>{article.stock.label}</Text>
          ) : null}
          {!article.orderable && orderingOpen && !reserved && !bought ? (
            <Text style={[styles.pill, styles.pillFull]}>{t('Nu niet online te reserveren', 'Not available to reserve online now')}</Text>
          ) : null}
        </View>
        {article.orderable && max > 0 ? (
          <Stepper value={quantity} max={max} label={article.title} onChange={onQuantity} />
        ) : null}
      </View>
    </View>
  );
}

function PlacedNotice({ result }: { result: Placed }) {
  const ready = result.items.filter((item) => item.status === 'ASSIGNED').reduce((s, i) => s + i.quantity, 0);
  const waiting = result.items.filter((item) => item.status === 'BOOKED').reduce((s, i) => s + i.quantity, 0);
  const parts = [
    ready > 0 ? t(`${ready} ${ready === 1 ? 'ligt' : 'liggen'} klaar`, `${ready} ready`) : null,
    waiting > 0 ? t(`${waiting} op de wachtlijst`, `${waiting} on the waiting list`) : null,
  ].filter(Boolean);
  return (
    <Card featured>
      <View style={styles.readyHead}>
        <Check size={18} color={COLORS.okInk} />
        <Text style={[styles.title, styles.flex]}>{t('Gereserveerd', 'Reserved')}</Text>
      </View>
      <Text style={styles.body}>
        {parts.join(', ')}.{' '}
        {waiting > 0
          ? t('De cursusdienst mailt je zodra er iets voor je klaarligt.', 'The course shop emails you as soon as something is ready for you.')
          : t('Kies hierboven een tijdslot om af te halen.', 'Choose a time slot above for pickup.')}
      </Text>
    </Card>
  );
}

const pillBase = {
  ...TYPE.small,
  fontSize: 12,
  lineHeight: 16,
  fontFamily: FONTS.semibold,
  borderRadius: RADIUS.pill,
  paddingHorizontal: 9,
  paddingVertical: 3,
  overflow: 'hidden' as const,
};

function articleCount(count: number): string {
  return count === 1 ? t('1 artikel', '1 item') : t(`${count} artikels`, `${count} items`);
}

const styles = StyleSheet.create({
  slotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  slotIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // In het blad onderaan is de lijst geen kaart: het blad is zelf al wit.
  sheetList: { backgroundColor: 'transparent', borderRadius: 0, shadowOpacity: 0, elevation: 0 },
  root: { flex: 1, backgroundColor: COLORS.paper },
  scroll: { paddingBottom: SPACING.xxl },
  content: { padding: SPACING.xl - 4, gap: SPACING.xl, paddingBottom: SPACING.xxl },
  // Trekt de gele kop door wanneer je op iOS omlaag trekt.
  overscroll: {
    position: 'absolute',
    top: -1000,
    left: 0,
    right: 0,
    height: 1000,
    backgroundColor: COLORS.head,
  },
  heading: { fontFamily: FONTS.bold, fontSize: 22, letterSpacing: -0.5, color: COLORS.strong },
  pickup: { gap: SPACING.md },
  flex: { flex: 1 },
  block: { gap: SPACING.md },
  pressed: { opacity: 0.6 },
  spinner: { alignSelf: 'flex-start', marginVertical: SPACING.md },
  search: { margin: 0, marginBottom: 0 },
  // De delen van een zoekresultaat: algemeen, je vakken, andere vakken.
  searchGroup: { ...TYPE.kicker, color: COLORS.muted, marginTop: SPACING.sm },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  meta: { ...TYPE.small, color: COLORS.body },
  readyText: { color: COLORS.okInk, fontFamily: FONTS.semibold },
  waitText: { color: COLORS.lowInk },

  readyHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  readyLines: { borderTopWidth: 1, borderTopColor: COLORS.line2 },
  readyLine: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.line2, gap: 2 },
  readyTitle: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.okBg,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
  },
  slotText: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.okInk },

  collapse: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
    paddingVertical: SPACING.sm,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.line2,
  },
  collapseTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  chevronOpen: { transform: [{ rotate: '180deg' }] },

  subject: { gap: SPACING.xs },
  subjectHead: { marginTop: SPACING.sm, gap: 1 },
  code: {
    fontFamily: FONTS.semibold,
    fontSize: 11.5,
    letterSpacing: 0.7,
    color: COLORS.muted,
    fontVariant: ['tabular-nums'],
  },
  subjectName: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },

  item: {
    gap: SPACING.sm,
    paddingVertical: 12,
  },
  itemTop: { flexDirection: 'row', gap: SPACING.md },
  itemBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md },
  cover: { width: 40, height: 54, borderRadius: 6, backgroundColor: COLORS.paper2 },
  name: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  tags: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  price: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  strike: { ...TYPE.small, color: COLORS.muted, textDecorationLine: 'line-through' },

  pill: pillBase,
  pillOk: { backgroundColor: COLORS.okBg, color: COLORS.okInk },
  pillLow: { backgroundColor: COLORS.lowBg, color: COLORS.lowInk },
  pillDanger: { backgroundColor: COLORS.dangerBg, color: COLORS.dangerInk },
  pillMine: { backgroundColor: COLORS.yellow, color: COLORS.onYellow },
  pillFull: { backgroundColor: COLORS.paper2, color: COLORS.muted },

  hoursCard: { backgroundColor: COLORS.surface, borderRadius: 20, ...CARD_SHADOW },
  hoursLogo: { width: 34, height: 24 },
  hoursHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.lg },
  hoursTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  hoursSummary: { ...TYPE.small, color: COLORS.muted, marginTop: 2, fontVariant: ['tabular-nums'] },
  hoursSummaryOpen: { fontFamily: FONTS.semibold, color: COLORS.okInk },
  hoursBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line2,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.lg,
  },
  hoursClosed: { fontFamily: FONTS.regular, color: COLORS.muted },
  hoursToday: { color: COLORS.ink, fontFamily: FONTS.bold },
  hoursNote: { ...TYPE.small, fontSize: 12, color: COLORS.muted, marginTop: SPACING.sm },
  hoursRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingVertical: 7 },
  hoursDay: { ...TYPE.body, fontSize: 14, color: COLORS.body },
  hoursValue: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink, fontVariant: ['tabular-nums'] },

  // Het totaal en de knop, zwevend boven de tabbalk zoals bij de broodjes.
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginHorizontal: SPACING.md,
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
  barSpace: { height: SPACING.lg },
  barTotal: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  barLink: { ...TYPE.small, color: COLORS.strong, textDecorationLine: 'underline' },
  barButton: { minWidth: 132 },

  sheet: {
    maxHeight: '85%',
    backgroundColor: COLORS.paper,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    paddingHorizontal: SPACING.xl - 4,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  sheetTitle: { ...TYPE.heading, color: COLORS.ink, flex: 1 },
  sheetBody: { paddingHorizontal: SPACING.xl - 4, gap: SPACING.lg, paddingBottom: SPACING.md },
  sheetLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    paddingVertical: 10,
  },
  sheetTotal: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: SPACING.md },
  choices: { gap: SPACING.sm },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
    padding: SPACING.md,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  choiceActive: { borderColor: COLORS.strong },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  sheetButtons: { paddingHorizontal: SPACING.xl - 4, paddingTop: SPACING.sm },
});

/** "Open tot 13:50", "Gesloten, opent di 12:35": de regel van de server, als zin. */
/**
 * De openingsuren als uitklapkaart, dezelfde als bij Alma: dicht de stand van
 * nu, open de hele week met vandaag vet.
 */
function HoursCard({
  hours,
  open,
  onToggle,
}: {
  hours: NonNullable<AppCudiOverview['hours']>;
  open: boolean;
  onToggle: () => void;
}) {
  const weekday = new Intl.DateTimeFormat(t('nl-BE', 'en-GB'), { timeZone: 'Europe/Brussels', weekday: 'long' })
    .format(new Date())
    .slice(0, 2)
    .toLowerCase();
  const isToday = (day: string) => day.trim().slice(0, 2).toLowerCase() === weekday;
  return (
    <View style={styles.hoursCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={t(
          `Openingsuren van de cursusdienst, ${open ? 'dichtklappen' : 'de hele week tonen'}`,
          `Opening hours of the course shop, ${open ? 'collapse' : 'show the whole week'}`,
        )}
        onPress={onToggle}
        style={({ pressed }) => [styles.hoursHead, pressed && styles.pressed]}
      >
        <Image
          source={require('../../../assets/openingsuren/cursusdienst.png')}
          style={styles.hoursLogo}
          tintColor={IS_DARK ? COLORS.ink : undefined}
          contentFit="contain"
          accessible={false}
        />
        <View style={styles.flex}>
          <Text style={styles.hoursTitle}>{t('Openingsuren', 'Opening hours')}</Text>
          {!open ? (
            <Text style={[styles.hoursSummary, hours.openNow && styles.hoursSummaryOpen]} numberOfLines={1}>
              {hoursLine(hours.openNow, hours.detail)}
            </Text>
          ) : null}
        </View>
        <ChevronDown color={COLORS.strong} size={20} style={open ? styles.chevronOpen : undefined} />
      </Pressable>
      {open ? (
        <View style={styles.hoursBody}>
          {hours.entries.map((entry) => {
            const today = isToday(entry.day);
            const closed = /^(gesloten|closed)$/i.test(entry.hours.trim());
            return (
              <View key={entry.day} style={styles.hoursRow}>
                <Text style={[styles.hoursDay, today && styles.hoursToday]}>{entry.day}</Text>
                <Text style={[styles.hoursValue, closed && styles.hoursClosed, today && styles.hoursToday]}>
                  {entry.hours}
                </Text>
              </View>
            );
          })}
          {hours.note ? <Text style={styles.hoursNote}>{hours.note}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

function hoursLine(openNow: boolean, detail: string): string {
  const text = detail.trim();
  // Met `?locale=en` schrijft de server de uren in het Engels, zoals bij `ServiceList`.
  if (IS_EN) {
    if (openNow) return text.startsWith('until') ? `Open ${text}` : 'Open now';
    if (text === 'closed') return 'Closed';
    if (text.startsWith('opens')) return `Closed, o${text.slice(1)}`;
    return `Closed, opens ${text}`;
  }
  if (openNow) return text.startsWith('tot') ? `Open ${text}` : 'Nu open';
  if (text === 'gesloten') return 'Gesloten';
  if (text.startsWith('opent')) return `Gesloten, o${text.slice(1)}`;
  return `Gesloten, opent ${text}`;
}
