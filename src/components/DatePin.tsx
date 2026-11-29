import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { AppLocale } from '../api/contract';
import { IS_DARK } from '../theme/mode';
import { COLORS, FONTS } from '../theme/tokens';

const TZ = 'Europe/Brussels';

type PinFormatters = {
  weekday: Intl.DateTimeFormat;
  day: Intl.DateTimeFormat;
  month: Intl.DateTimeFormat;
};

const pinFormatters: Partial<Record<AppLocale, PinFormatters>> = {};

function formattersFor(locale: AppLocale): PinFormatters {
  let cached = pinFormatters[locale];
  if (!cached) {
    const tag = locale === 'en' ? 'en-GB' : 'nl-BE';
    cached = {
      weekday: new Intl.DateTimeFormat(tag, { timeZone: TZ, weekday: 'short' }),
      day: new Intl.DateTimeFormat(tag, { timeZone: TZ, day: 'numeric' }),
      month: new Intl.DateTimeFormat(tag, { timeZone: TZ, month: 'short' }),
    };
    pinFormatters[locale] = cached;
  }
  return cached;
}

/**
 * De datumpin (`.ev-card-pin` op de site): weekdag boven, het getal groot, de
 * maand eronder, zoals een kalenderblad.
 *
 * Sinds Glas (eind november 2026) wit met navy, niet meer geel: geel staat nu
 * enkel nog op de merkkaart van Home en op de ene prominente knop van een
 * scherm. Over een affiche hangt hij met een schaduw (`shadow`), zodat hij ook
 * op een lichte foto loskomt.
 *
 * - `tone="yellow"` (de oude naam, standaard): de witte pin.
 * - `quiet`: lichtblauw, voor een dag zonder iets.
 * - `plain`: wit met een randje, een dag om te kiezen (de verkoopdagen van het
 *   Theokot).
 * - `ink`: de gekozen dag, navy met wit (in het donker wit met zwart).
 *
 * Niets kleiner dan 11 pt; daarom is hij sinds Glas iets groter.
 */
export const DatePin = memo(function DatePin({
  iso,
  locale,
  size = 'md',
  tone = 'yellow',
  month = true,
  shadow = false,
}: {
  iso: string;
  locale: AppLocale;
  size?: 'sm' | 'md';
  tone?: 'yellow' | 'quiet' | 'plain' | 'ink';
  /** De maand eronder; in een lijst per week is die overbodig. */
  month?: boolean;
  /** De schaduw van een pin die over een affiche hangt. */
  shadow?: boolean;
}) {
  const date = new Date(iso);
  const fmt = formattersFor(locale);
  const weekday = fmt.weekday.format(date).replace('.', '');
  const day = fmt.day.format(date);
  const monthLabel = month ? fmt.month.format(date).replace('.', '') : '';

  const box = size === 'sm' ? styles.sm : styles.md;
  // Op papier of wit (en niet op geel) volgt de tekst het thema.
  const onPaper = tone === 'quiet' || tone === 'plain';
  return (
    <View
      style={[
        styles.pin,
        box,
        tone === 'quiet' && styles.quiet,
        tone === 'plain' && styles.plain,
        tone === 'ink' && styles.ink,
        shadow && styles.shadow,
      ]}
    >
      <Text style={[styles.small, onPaper && styles.smallOnPaper, tone === 'ink' && styles.smallInk]}>{weekday}</Text>
      <Text style={[styles.day, size === 'sm' && styles.daySm, onPaper && styles.dayOnPaper, tone === 'ink' && styles.dayInk]}>
        {day}
      </Text>
      {month ? (
        <Text style={[styles.small, onPaper && styles.smallOnPaper, tone === 'ink' && styles.smallInk]}>{monthLabel}</Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  pin: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.plate,
  },
  md: { width: 60, height: 60, borderRadius: 16 },
  sm: { width: 48, height: 48, borderRadius: 13 },
  quiet: { backgroundColor: COLORS.paper2 },
  // Een dag om te kiezen, zoals bij de broodjes: wit met een dun randje, zonder
  // schaduw. Vier schaduwen naast elkaar liepen in elkaar over tot een grijze band.
  plain: { backgroundColor: COLORS.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.controlBorder },
  // De gekozen dag: de kleur van wat gekozen is.
  ink: { backgroundColor: COLORS.selected },
  smallInk: { color: COLORS.onSelected, opacity: 0.8 },
  dayInk: { color: COLORS.onSelected },
  shadow: {
    shadowColor: '#080D1C',
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  small: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
    color: 'rgba(10,15,31,0.62)',
  },
  smallOnPaper: { color: IS_DARK ? COLORS.muted : 'rgba(10,15,31,0.62)' },
  day: {
    fontFamily: FONTS.bold,
    fontSize: 20,
    lineHeight: 24,
    // Op de witte plaat, die ook in het donker wit blijft.
    color: COLORS.onPlate,
    fontVariant: ['tabular-nums'],
  },
  dayOnPaper: { color: COLORS.ink },
  daySm: { fontSize: 17, lineHeight: 20 },
});
