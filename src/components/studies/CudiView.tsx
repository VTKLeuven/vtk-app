import * as WebBrowser from 'expo-web-browser';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { CalendarClock, Check, ChevronDown, ChevronRight, Clock, ShoppingBag, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type Animated from 'react-native-reanimated';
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
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Columns } from '../Columns';
import { GlassButton } from '../glass/GlassButton';
import { GlassSurface } from '../glass/GlassSurface';
import { GlassScroll } from '../head';
import { SearchField } from '../SearchField';
import { Stepper } from '../Stepper';
import { Button, Card, CardList, Empty, ErrorState, LinkList, Loading, SectionHeading, StaleNotice } from '../ui';
import { CudiOrderCard, euro } from './CudiOrderCard';
import { STUDIES_HEAD } from './tabs';
import { IS_EN, t } from '../../i18n';
import { MODAL_ORIENTATIONS } from '../../theme/layout';

/**
 * Wanneer een oudere cudi geen maximum meestuurt: één. Strenger dan cudi kan nooit
 * kwaad, soepeler wel (Regel 1).
 */
const FALLBACK_MAX = 1;

/** Waar de tekst van een betaalwijze begint, na het rondje: daar begint ook de haarlijn. */
const CHOICE_TEXT_INSET = SPACING.lg + 22 + SPACING.md;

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
 * 3. Wat nog op levering wacht; al je bestellingen staan achter de knop in de balk.
 * 4. **Zoeken** en de cursussen van jouw vakken, als gegroepeerde lijst met een
 *    stapper, en de zwevende balk met het totaal boven de tabbalk, zoals bij de
 *    tickets van een evenement.
 * 5. Het algemene materiaal ("Voor iedereen"), dichtgeklapt: het is lang en
 *    zelden waarvoor je komt.
 *
 * Op een tablet staan 1 tot 3 links en het aanbod rechts, in twee kolommen.
 *
 * **Cudi beslist alles**: reserveren gaat door dezelfde functie als de knop in de
 * webshop (`placeOrderForUser`), ook het maximum per artikel en de wachtlijst.
 */
export function CudiView({ segments, linked }: { segments: React.ReactNode; linked: boolean }) {
  const router = useTabRouter();
  const insets = useSafeAreaInsets();
  const { locale, viewer } = useApp();
  const enabled = Boolean(viewer) && linked;
  // Om na het reserveren naar boven te scrollen, naar de melding dat het gelukt is.
  const scroll = useRef<Animated.ScrollView>(null);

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

  /**
   * Onder de titel: het segment, en het logo van de cursusdienst met wanneer ze
   * open is.
   */
  const head = (
    <>
      {segments}
      <View style={styles.headRow}>
        <Image
          source={require('../../../assets/openingsuren/cursusdienst.png')}
          style={styles.headLogo}
          tintColor={IS_DARK ? COLORS.ink : undefined}
          contentFit="contain"
          accessibilityLabel={t('Cursusdienst', 'Course shop')}
        />
        <Text style={styles.headLine}>
          {hours && !hours.unavailable ? hoursLine(hours.openNow, hours.detail) : t('Je cursussen reserveren en afhalen', 'Reserve and collect your course books')}
        </Text>
      </View>
    </>
  );

  /**
   * Rechts in de balk: al je bestellingen. De knop naar de tijdsloten stond hier
   * ook, maar dan stond hij twee keer op het scherm (november 2026); hij staat in
   * de kaart eronder (`ReadyCard` of `TimeslotCard`), die er altijd is wanneer
   * cudi met tijdsloten werkt.
   */
  const right = viewer ? (
    <GlassButton
      icon={ShoppingBag}
      accessibilityLabel={t('Al je bestellingen', 'All your orders')}
      onPress={() => router.push('/cudi-bestellingen')}
    />
  ) : undefined;

  if (!viewer) {
    return (
      <GlassScroll {...STUDIES_HEAD} headChildren={head} contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
          <Text style={styles.body}>
            {t('Een reservatie hangt aan jouw naam. Met je VTK-account reserveer je hier, zonder apart account bij de cursusdienst.', 'A reservation is linked to your name. With your VTK account you reserve here, without a separate course shop account.')}
          </Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
      </GlassScroll>
    );
  }

  if (!linked || overview.data?.available === false) {
    return (
      <GlassScroll {...STUDIES_HEAD} right={right} headChildren={head} contentContainerStyle={styles.content}>
        <Empty
          flush
          title={t('Reserveren kan hier nog niet', 'Reserving is not possible here yet')}
          hint={t('Op cudi.vtk.be wel, met hetzelfde VTK-account.', 'It is on cudi.vtk.be, with the same VTK account.')}
          action={{ label: t('Naar cudi.vtk.be', 'To cudi.vtk.be'), onPress: () => void WebBrowser.openBrowserAsync('https://cudi.vtk.be/vtk/shop') }}
        />
      </GlassScroll>
    );
  }

  // Laden en fouten in het scherm zelf, zodat de titel en het segment er al staan.
  if (!overview.data) {
    return (
      <GlassScroll {...STUDIES_HEAD} right={right} headChildren={head} contentContainerStyle={styles.content}>
        {overview.loading ? (
          <Loading label={t('De cursusdienst ophalen', 'Loading the course shop')} />
        ) : (
          <ErrorState message={messageFor(overview.error)} onRetry={() => void overview.refresh()} />
        )}
      </GlassScroll>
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

  const hoursCard =
    hours && !hours.unavailable && hours.entries.length > 0 ? (
      <HoursCard hours={hours} open={hoursOpen} onToggle={() => setHoursOpen((current) => !current)} />
    ) : null;
  const slotCard =
    ready.length > 0 ? (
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
    ) : null;
  const hasStatus = hoursCard !== null || slotCard !== null || waiting.length > 0;

  return (
    <GlassScroll
      {...STUDIES_HEAD}
      ref={scroll}
      keyboardShouldPersistTaps="handled"
      refreshing={overview.refreshing}
      onRefresh={() => {
        void overview.refresh();
        void catalog.reload();
        void timeslots.reload();
      }}
      right={right}
      headChildren={head}
      contentContainerStyle={styles.content}
      floating={
        count > 0 ? (
          <GlassSurface style={styles.bar}>
            <View style={styles.flex}>
              <Text style={styles.barTotal}>
                {t(
                  `${count} ${count === 1 ? 'artikel' : 'artikels'}, ${euro(total)}`,
                  `${count} ${count === 1 ? 'item' : 'items'}, ${euro(total)}`,
                )}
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
              <Button label={t('Reserveren', 'Reserve')} variant="prominent" disabled={!ordering.open} onPress={startConfirm} />
            </View>
          </GlassSurface>
        ) : null
      }
    >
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

      {/* Op een telefoon onder elkaar, in de volgorde van boven; op een tablet
          links wat er voor jou klaarligt of wacht, rechts het aanbod. */}
      <Columns max={2}>
        {hasStatus ? (
          <View style={styles.column}>
            {hoursCard}
            {slotCard}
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
          </View>
        ) : null}

        {!data.gate ? (
          <View style={styles.column}>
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
                  <Text style={styles.note}>{search.error}</Text>
                ) : search.catalog ? (
                  <>
                    <Text style={styles.note}>
                      {search.catalog.searchedAll ? t('In het hele aanbod van de cursusdienst.', 'In the whole course shop catalogue.') : t('In de vakken op je profiel.', 'In the courses on your profile.')}
                    </Text>
                    {/* Eerst wat voor iedereen is, dan je eigen vakken, dan de rest
                        van het aanbod. Welke vakken van jou zijn, zegt de catalogus
                        zonder zoekterm ("Voor jouw vakken"). */}
                    {search.catalog.general.length > 0 ? (
                      <>
                        <SectionHeading>{t('Algemeen', 'General')}</SectionHeading>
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
                              <SectionHeading>{t('Je vakken', 'Your courses')}</SectionHeading>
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
                              <SectionHeading>{own.length > 0 || ownIds.size > 0 ? t('Andere vakken', 'Other courses') : t('Vakken', 'Courses')}</SectionHeading>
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
                      <Text style={styles.note}>{t(`Niets gevonden voor “${query.trim()}”.`, `Nothing found for “${query.trim()}”.`)}</Text>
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
                      'Here you see the course books for the courses on your course shop profile. Choose them once; after that they show up here.',
                    )}
                  </Text>
                  <Button
                    label={t('Vakken kiezen', 'Choose courses')}
                    variant="ghost"
                    onPress={() => openStep(catalog.data!.subjectsUrl, t('Je vakken', 'Your courses'))}
                  />
                </Card>
              ) : catalog.data.subjects.length === 0 ? (
                <Text style={styles.note}>
                  {t('Voor je vakken is er dit semester (nog) niets te reserveren.', 'There is nothing (yet) to reserve for your courses this semester.')}
                </Text>
              ) : (
                <SubjectList catalog={catalog.data} cart={cart} orderingOpen={ordering.open} onQuantity={setQuantity} />
              )}
            </View>

            {!searching && shown && shown.general.length > 0 ? (
              <View style={styles.block}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: generalOpen }}
                  onPress={() => setGeneralOpen((value) => !value)}
                  style={({ pressed }) => [styles.collapse, pressed && styles.pressed]}
                >
                  <View style={styles.flex}>
                    <Text style={styles.title}>{t('Voor iedereen', 'For everyone')}</Text>
                    <Text style={styles.hint} numberOfLines={1}>
                      {t(
                        `${shown.general.reduce((sum, group) => sum + group.articles.length, 0)} artikels: `,
                        `${shown.general.reduce((sum, group) => sum + group.articles.length, 0)} items: `,
                      )}
                      {shown.general.map((group) => group.type.toLocaleLowerCase('nl')).join(', ')}
                    </Text>
                  </View>
                  <ChevronDown size={20} color={COLORS.muted} style={generalOpen ? styles.chevronOpen : undefined} />
                </Pressable>
                {generalOpen ? (
                  <GeneralGroups groups={shown.general} cart={cart} orderingOpen={ordering.open} onQuantity={setQuantity} />
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </Columns>

      <LinkList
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

      <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={confirming} transparent animationType="slide" onRequestClose={() => setConfirming(false)}>
        <View style={styles.sheetRoot}>
          <Pressable
            style={styles.scrim}
            onPress={() => busy === null && setConfirming(false)}
            accessibilityLabel={t('Sluiten', 'Close')}
          />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + SPACING.lg }]}>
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
              <CardList>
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
                <View accessibilityRole="radiogroup">
                  <CardList inset={0} separatorInset={CHOICE_TEXT_INSET}>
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
                          style={({ pressed }) => [styles.choice, pressed && styles.rowPressed]}
                        >
                          <View collapsable={false} style={[styles.radio, active && styles.radioActive]}>
                            {active ? <Check size={12} color={COLORS.onSelected} /> : null}
                          </View>
                          <View style={styles.flex}>
                            <Text style={styles.choiceLabel}>{choice.label}</Text>
                            <Text style={styles.meta}>{choice.hint}</Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </CardList>
                </View>
              ) : (
                <Text style={styles.note}>
                  {ordering.paymentMode === 'ONLINE_ONLY'
                    ? t('Je betaalt meteen online; na het reserveren opent de betaalpagina.', 'You pay online right away; the payment page opens after reserving.')
                    : t('Je betaalt bij het afhalen, aan de balie van de cursusdienst.', 'You pay at pickup, at the course shop desk.')}
                </Text>
              )}
            </ScrollView>

            <View style={styles.sheetButtons}>
              <Button label={t('Reserveren', 'Reserve')} variant="prominent" busy={busy === 'submit'} onPress={() => void submit()} />
            </View>
          </View>
        </View>
      </Modal>
    </GlassScroll>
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
      <View>
        {ready.map(({ order, line }) => (
          <View key={line.id} style={styles.readyLine}>
            <Text style={styles.name} numberOfLines={2}>
              {line.quantity > 1 ? `${line.quantity} × ` : ''}
              {line.title}
            </Text>
            <Text style={styles.meta}>
              {line.pickupDeadline ? (
                t(
                  `Tot ${formatDayShort(line.pickupDeadline, locale)} ${formatTime(line.pickupDeadline, locale)}`,
                  `Until ${formatDayShort(line.pickupDeadline, locale)} ${formatTime(line.pickupDeadline, locale)}`,
                )
              ) : (
                <Text style={styles.readyText}>{t('Ligt klaar', 'Ready')}</Text>
              )}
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
        <CalendarClock size={20} color={COLORS.strong} />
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
 * (op voorraad, al gekocht, ligt voor je klaar), oker is wachten (gereserveerd,
 * wachtlijst), rood is op, grijs is niet te bestellen. Tot Glas was "ligt voor je
 * klaar" geel.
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
              <Text style={[styles.pill, styles.pillOk]}>{t('Ligt voor je klaar', 'Ready for you')}</Text>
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
        <Clock color={COLORS.strong} size={18} />
        <View style={styles.flex}>
          <Text style={styles.title}>{t('Openingsuren', 'Opening hours')}</Text>
          {!open ? (
            <Text style={[styles.hoursSummary, hours.openNow && styles.hoursSummaryOpen]} numberOfLines={1}>
              {hoursLine(hours.openNow, hours.detail)}
            </Text>
          ) : null}
        </View>
        <ChevronDown color={COLORS.muted} size={20} style={open ? styles.chevronOpen : undefined} />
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

/** "Open tot 13:50", "Gesloten, opent di 12:35": de regel van de server, als zin. */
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

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  column: { gap: SPACING.xl },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  headLogo: { width: 53, height: 38 },
  headLine: { ...TYPE.subhead, flex: 1, color: COLORS.muted },
  // Op de lijn van de grote titel, zoals een kop op Home.
  heading: { ...TYPE.title2, color: COLORS.ink, paddingHorizontal: SPACING.xs },
  flex: { flex: 1 },
  block: { gap: SPACING.md },
  pressed: { opacity: 0.7 },
  rowPressed: { backgroundColor: COLORS.wash },
  spinner: { alignSelf: 'flex-start', marginVertical: SPACING.md },
  search: { margin: 0 },
  title: { ...TYPE.headline, color: COLORS.ink },
  body: { ...TYPE.bodyText, color: COLORS.body },
  hint: { ...TYPE.footnote, color: COLORS.muted },
  // Een losse regel tussen de lijsten, op de lijn van de tekst in de cellen.
  note: { ...TYPE.footnote, color: COLORS.muted, paddingHorizontal: SPACING.lg },
  meta: { ...TYPE.subhead, color: COLORS.body },
  readyText: { color: COLORS.okInk, fontFamily: FONTS.semibold },
  waitText: { color: COLORS.lowInk },

  // Een tijdslot kiezen: een witte cel met het icoon op een navy waas.
  slotCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.surface,
  },
  slotIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.wash,
    alignItems: 'center',
    justifyContent: 'center',
  },

  readyHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  readyLine: {
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line2,
    gap: 2,
  },
  slot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.okBg,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
  },
  slotText: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.okInk },

  // "Voor iedereen": één cel die openklapt.
  collapse: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.cell,
    backgroundColor: COLORS.surface,
  },
  chevronOpen: { transform: [{ rotate: '180deg' }] },

  subject: { gap: SPACING.sm },
  // Het vak boven zijn cursussen, op de lijn van de tekst in de cel eronder.
  subjectHead: { marginTop: SPACING.xs, gap: 1, paddingHorizontal: SPACING.lg },
  code: {
    ...TYPE.caption,
    fontFamily: FONTS.semibold,
    letterSpacing: 0.6,
    color: COLORS.muted,
    fontVariant: ['tabular-nums'],
  },
  subjectName: { ...TYPE.headline, color: COLORS.ink },

  item: {
    gap: SPACING.sm,
    paddingVertical: 12,
  },
  itemTop: { flexDirection: 'row', gap: SPACING.md },
  itemBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md },
  cover: { width: 40, height: 54, borderRadius: 6, backgroundColor: COLORS.paper2 },
  name: { ...TYPE.headline, color: COLORS.ink },
  tags: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  price: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  strike: { ...TYPE.footnote, color: COLORS.muted, textDecorationLine: 'line-through' },

  pill: {
    ...TYPE.caption,
    fontFamily: FONTS.semibold,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 9,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  pillOk: { backgroundColor: COLORS.okBg, color: COLORS.okInk },
  pillLow: { backgroundColor: COLORS.lowBg, color: COLORS.lowInk },
  pillDanger: { backgroundColor: COLORS.dangerBg, color: COLORS.dangerInk },
  pillFull: { backgroundColor: COLORS.paper2, color: COLORS.muted },

  hoursCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.card, overflow: 'hidden' },
  hoursHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.lg },
  hoursSummary: { ...TYPE.subhead, color: COLORS.muted, marginTop: 1, fontVariant: ['tabular-nums'] },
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
  hoursNote: { ...TYPE.footnote, color: COLORS.muted, marginTop: SPACING.sm },
  hoursRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingVertical: 7 },
  hoursDay: { ...TYPE.subhead, color: COLORS.body },
  hoursValue: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.ink, fontVariant: ['tabular-nums'] },

  // Het totaal en "Reserveren", in een glazen balk boven de tabbalk (zoals `TicketOrderBar`).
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
  barLink: { ...TYPE.footnote, color: COLORS.strong, textDecorationLine: 'underline' },
  barButton: { minWidth: 136 },

  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(10, 15, 31, 0.45)' },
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
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  sheetTitle: { ...TYPE.title3, color: COLORS.ink, flex: 1 },
  sheetBody: { paddingHorizontal: SPACING.lg, gap: SPACING.lg, paddingBottom: SPACING.md },
  sheetLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    paddingVertical: 11,
  },
  sheetTotal: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: SPACING.md },
  // De betaalwijze: twee rijen in één cel, met een rondje voor wat gekozen is.
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
    paddingVertical: 11,
    paddingHorizontal: SPACING.lg,
  },
  choiceLabel: { ...TYPE.bodyText, color: COLORS.ink },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: COLORS.controlBorder,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  sheetButtons: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm },
});
