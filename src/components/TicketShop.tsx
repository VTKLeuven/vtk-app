import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { AppTicketEventDetail } from '../api/contract';
import { formatDayShort, formatEuro, formatTime } from '../format';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { Stepper } from './Stepper';
import { barMargin, useTabBarSpace } from './TabBar';
import { Button, Card, CardList, Empty } from './ui';
import { LANG, t } from '../i18n';
import { maxForLine, ticketLineName, ticketLines, type TicketLine } from '../ticketOrder';

/**
 * Tickets kiezen: de types met een stapper en de balk onderaan met het totaal en
 * "Bestellen". Een eigen component sinds november 2026, omdat het op twee
 * plaatsen staat: op de ticketpagina (`ticket/[slug]`), en op de pagina van het
 * evenement waaraan de verkoop gekoppeld is. Zoals op de site is dat dan één
 * pagina: wie het evenement opent, koopt er meteen zijn ticket.
 *
 * **Een type met een ledenprijs toont een regel per prijs** (december 2026), zoals
 * de webshop: "Lid" en "Niet-lid", elk met een eigen stapper. Welke prijzen je
 * ziet, zegt de server (`prices`).
 *
 * Wat hier beslist wordt, beslist enkel om knoppen uit te schakelen. De
 * voorraad, de limieten per bestelling en of een type nog te koop staat, worden
 * bij het afrekenen opnieuw en bindend gecontroleerd.
 */
export type TicketSelection = {
  lines: TicketLine[];
  /** Per regel (`TicketLine.key`). */
  quantities: Record<string, number>;
  setQuantity: (lineKey: string, next: number) => void;
  totals: { count: number; cents: number };
  /** Een type onder zijn minimum per bestelling; dan kan "Bestellen" nog niet. */
  belowMinimum: AppTicketEventDetail['ticketTypes'][number] | undefined;
};

export function useTicketSelection(event: AppTicketEventDetail | null): TicketSelection {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const types = useMemo(() => event?.ticketTypes ?? [], [event]);
  const lines = useMemo(() => ticketLines(types), [types]);

  const totals = useMemo(() => {
    let count = 0;
    let cents = 0;
    for (const line of lines) {
      const quantity = quantities[line.key] ?? 0;
      count += quantity;
      cents += quantity * line.price.priceCents;
    }
    return { count, cents };
  }, [lines, quantities]);

  const setQuantity = useCallback((lineKey: string, next: number) => {
    setQuantities((current) => ({ ...current, [lineKey]: next }));
  }, []);

  // Het minimum per type, zodat "Bestellen" niet opent op iets dat de checkout weigert.
  const belowMinimum = types.find((type) => {
    const quantity = lines.reduce(
      (sum, line) => sum + (line.type.id === type.id ? (quantities[line.key] ?? 0) : 0),
      0,
    );
    return quantity > 0 && (type.minPerOrder ?? 1) > quantity;
  });

  return { lines, quantities, setQuantity, totals, belowMinimum };
}

/** De kop van een deel, een titel in navy zoals op Home. */
export function ShopHeading({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      {children}
    </Text>
  );
}

/** Hoeveel er nog zijn: uitverkocht in grijs, tien of minder in het geel van "bijna op". */
function Availability({ available }: { available: number }) {
  if (available > 10) return null;
  const soldOut = available === 0;
  return (
    <View style={[styles.chip, soldOut ? styles.chipFull : styles.chipLow]}>
      <Text style={[styles.chipLabel, soldOut ? styles.chipLabelFull : styles.chipLabelLow]}>
        {soldOut ? t('uitverkocht', 'sold out') : t(`nog ${available}`, `${available} left`)}
      </Text>
    </View>
  );
}

/**
 * Het huidige moment, dat opschuift zodra de volgende prijs opengaat: wie met de
 * pagina open op de verkoop wacht, krijgt dan vanzelf de stapper.
 */
function useSalesClock(lines: TicketLine[]): number {
  const [now, setNow] = useState(() => Date.now());
  const next = Math.min(
    ...lines.flatMap((line) => {
      const opens = line.price.opensAt ? Date.parse(line.price.opensAt) : 0;
      return opens > now ? [opens] : [];
    }),
  );
  useEffect(() => {
    if (!Number.isFinite(next)) return;
    // Hoogstens een uur vooruit: een langere timer is op een telefoon niet
    // betrouwbaar, en daarna rekent hij gewoon opnieuw.
    const timer = setTimeout(() => setNow(Date.now()), Math.min(Math.max(next - Date.now(), 0) + 50, 3_600_000));
    return () => clearTimeout(timer);
  }, [next, now]);
  return now;
}

/** "Tickets" met de types en hun stappers, of de vraag om in te loggen. */
export function TicketTypes({
  event,
  selection,
  onNeedsLogin,
}: {
  event: AppTicketEventDetail;
  selection: TicketSelection;
  onNeedsLogin: () => void;
}) {
  const now = useSalesClock(selection.lines);

  if (event.requiresLogin) {
    return (
      <>
        <ShopHeading>Tickets</ShopHeading>
        <Card>
          <Text style={styles.title}>{t('Enkel voor leden', 'Members only')}</Text>
          <Text style={styles.body}>
            {t('De tickets voor dit event zijn voorbehouden aan leden. Log in met je VTK-account om ze te zien.', 'The tickets for this event are for members only. Log in with your VTK account to see them.')}
          </Text>
          <Button label={t('Inloggen', 'Log in')} onPress={onNeedsLogin} />
        </Card>
      </>
    );
  }

  const { lines, quantities, setQuantity } = selection;

  const price = (line: TicketLine) => (
    <View style={styles.priceRow}>
      <Text style={styles.price}>{line.price.priceCents === 0 ? t('Gratis', 'Free') : formatEuro(line.price.priceCents)}</Text>
      <Availability available={line.price.available} />
    </View>
  );
  // Nog niet open voor deze koper: zeg vanaf wanneer, in plaats van een stapper
  // waarmee de checkout toch weigert.
  const control = (line: TicketLine) =>
    line.price.opensAt && Date.parse(line.price.opensAt) > now && line.price.available > 0 ? (
      <Text style={styles.opens}>
        {t('Vanaf', 'From')} {formatDayShort(line.price.opensAt, LANG)}, {formatTime(line.price.opensAt, LANG)}
      </Text>
    ) : (
      <Stepper
        value={quantities[line.key] ?? 0}
        max={maxForLine(line, lines, quantities, event.maxTicketsPerOrder)}
        label={ticketLineName(line)}
        disabled={line.price.available === 0 || event.maxTicketsPerOrder === 0}
        onChange={(next) => setQuantity(line.key, next)}
      />
    );

  return (
    <>
      <ShopHeading>Tickets</ShopHeading>
      {event.honoraryOneTicket ? (
        <Card featured>
          <Text style={styles.body}>
            {event.honoraryOneTicket.used
              ? t('Als erelid koop je voor dit event één ticket, en dat heb je al.', 'As an honorary member you can buy one ticket for this event, and you already have it.')
              : t('Als erelid koop je voor dit event één ticket.', 'As an honorary member you can buy one ticket for this event.')}
          </Text>
        </Card>
      ) : null}

      {event.ticketTypes.length === 0 ? (
        <Empty title={t('Geen tickets beschikbaar', 'No tickets available')} hint={t('Er staat op dit moment niets te koop voor dit event.', 'Nothing is on sale for this event right now.')} />
      ) : null}

      <CardList>
        {event.ticketTypes.map((type) => {
          const typeLines = lines.filter((line) => line.type.id === type.id);
          const single = typeLines.length === 1 ? typeLines[0] : null;

          return (
            <View key={type.id} style={styles.typeBlock}>
              <View style={styles.typeRow}>
                <View style={styles.typeText}>
                  <Text style={styles.title}>{type.name}</Text>
                  {type.description ? <Text style={styles.hint}>{type.description}</Text> : null}
                  {single ? price(single) : null}
                </View>
                {single ? control(single) : null}
              </View>
              {single
                ? null
                : typeLines.map((line) => (
                    <View key={line.key} style={styles.typeRow}>
                      <View style={styles.typeText}>
                        <Text style={styles.audience}>{line.audience}</Text>
                        {price(line)}
                      </View>
                      {control(line)}
                    </View>
                  ))}
              {type.minPerOrder && type.minPerOrder > 1 ? (
                <Text style={styles.hint}>
                  {t(`Minstens ${type.minPerOrder} per bestelling.`, `At least ${type.minPerOrder} per order.`)}
                </Text>
              ) : null}
            </View>
          );
        })}
      </CardList>
    </>
  );
}

/**
 * Zodra er een ticket gekozen is: het totaal en "Bestellen", vast onderaan. De
 * namen, je gegevens en betalen staan op het volgende scherm.
 */
export function TicketOrderBar({ selection, onOrder }: { selection: TicketSelection; onOrder: () => void }) {
  const { totals, belowMinimum } = selection;
  const tabSpace = useTabBarSpace();
  if (totals.count === 0) return null;
  return (
    // Boven de zwevende tabbalk: zonder die marge lag ze eronder, en kon je op een telefoon niet bestellen.
    <View style={[styles.bar, { marginBottom: barMargin(tabSpace) }]}>
      <View style={styles.flex}>
        <Text style={styles.barTotal}>
          {totals.count} {totals.count === 1 ? 'ticket' : 'tickets'}, {totals.cents === 0 ? t('gratis', 'free') : formatEuro(totals.cents)}
        </Text>
        {belowMinimum ? (
          <Text style={styles.hint} numberOfLines={1}>
            {t('Minstens', 'At least')} {belowMinimum.minPerOrder} x {belowMinimum.name}
          </Text>
        ) : null}
      </View>
      <View style={styles.barButton}>
        <Button label={t('Bestellen', 'Order')} disabled={Boolean(belowMinimum)} onPress={onOrder} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  heading: {
    fontFamily: FONTS.bold,
    fontSize: 22,
    letterSpacing: -0.5,
    color: COLORS.strong,
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.xs,
  },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  typeBlock: { paddingVertical: SPACING.lg, gap: SPACING.sm },
  typeRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  typeText: { flex: 1, gap: 2 },
  audience: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  opens: { ...TYPE.small, color: COLORS.muted, flexShrink: 1, textAlign: 'right' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: 2 },
  price: { ...TYPE.small, fontSize: 14, color: COLORS.body, fontVariant: ['tabular-nums'] },
  chip: { height: 22, justifyContent: 'center', paddingHorizontal: SPACING.sm, borderRadius: RADIUS.pill },
  chipLow: { backgroundColor: COLORS.lowBg },
  chipFull: { backgroundColor: COLORS.paper2 },
  chipLabel: { fontFamily: FONTS.semibold, fontSize: 12 },
  chipLabelLow: { color: COLORS.lowInk },
  chipLabelFull: { color: COLORS.body },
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
  barTotal: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  barButton: { minWidth: 132 },
});
