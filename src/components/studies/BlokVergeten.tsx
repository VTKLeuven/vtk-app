import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { AppStudySession } from '../../api/contract';
import { countedSince } from '../../blokken/clock';
import { formatSpan, formatTime } from '../../format';
import { LANG, t } from '../../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Wheel } from '../planning/Wheel';
import { Button } from '../ui';

/**
 * "Vergeten je timer af te zetten?" (20 december 2026, intake #44).
 *
 * Een lid studeerde elke ochtend vier uur aan een stuk met zijn telefoon weg, en zijn
 * stopwatch stopte telkens op drie uur: na drie uur zonder de app sloot de server de
 * sessie. Nu wacht een lopende sessie dan op een antwoord (`awaySince`, `awaitsAnswer` op
 * de site). "Nee" laat alles meetellen en de teller loopt door; "Ja" stopt op het moment
 * dat je kiest, tussen het laatste levensteken en nu. Een pauze van drie uur blijft wel
 * meteen instorten; daar vraagt niemand iets.
 */

const HOUR = 3_600_000;
const MINUTE = 60_000;
const MINUTES = Array.from({ length: 60 }, (_, minute) => minute);
const two = (value: number) => String(value).padStart(2, '0');
const time = (ms: number) => formatTime(new Date(ms).toISOString(), LANG);

/** Hoeveel er ongeveer telt als je op `at` stopt. De server rekent het exact. */
function estimate(session: AppStudySession, counted: number, at: number): number {
  const base = session.build?.seconds ?? session.seconds;
  const seconds = at >= counted ? base + countedSince(session, (at - counted) / 1000) : base - (counted - at) / 1000;
  return Math.max(0, Math.min(session.maxSeconds, seconds));
}

export function BlokVergeten({
  session,
  busy,
  onKeep,
  onStopAt,
}: {
  session: AppStudySession;
  busy: boolean;
  /** "Nee": alles telt, de teller loopt door. */
  onKeep: () => void;
  /** "Ja": stoppen op dit moment, in milliseconden. */
  onStopAt: (at: number) => void;
}) {
  const since = Date.parse(session.awaySince as string);
  // Tot hier telt het nu; zonder antwoord blijft dat zo.
  const counted = session.closesAt ? Date.parse(session.closesAt) : since;
  const [now] = useState(() => Date.now());
  const clamp = (at: number) => Math.min(now, Math.max(since, at));
  const [picking, setPicking] = useState(false);
  const [at, setAt] = useState(() => clamp(Math.floor(counted / MINUTE) * MINUTE));

  // Het begin van elk uur tussen het laatste levensteken en nu; ook over middernacht.
  const hours = useMemo(() => {
    const list: number[] = [];
    for (let hour = Math.floor(since / HOUR) * HOUR; hour <= now; hour += HOUR) list.push(hour);
    return list;
  }, [since, now]);
  const hour = Math.floor(at / HOUR) * HOUR;
  const minute = Math.floor((at - hour) / MINUTE);

  const full = estimate(session, counted, now);
  const chosen = estimate(session, counted, at);

  if (!picking) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>{t('Vergeten je timer af te zetten?', 'Forgot to stop your timer?')}</Text>
        <Text style={styles.body}>
          {t(
            `Je teller liep nog, maar je opende de app niet meer sinds ${time(since)}. Zonder antwoord telt hij tot ${time(counted)}.`,
            `Your timer was still running, but you have not opened the app since ${time(since)}. Without an answer it counts until ${time(counted)}.`,
          )}
        </Text>
        <Button label={t('Nee, laat alles meetellen', 'No, count all of it')} onPress={onKeep} busy={busy} />
        <Text style={styles.hint}>
          {t(
            `Dan telt ${formatSpan(full)}, en je teller loopt verder tot je stopt.`,
            `Then ${formatSpan(full)} counts, and your timer keeps running until you stop.`,
          )}
        </Text>
        <Button label={t('Ja, pas aan', 'Yes, adjust it')} variant="ghost" onPress={() => setPicking(true)} disabled={busy} />
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t('Tot wanneer studeerde je?', 'Until when did you study?')}</Text>
      <View style={styles.wheels}>
        <Wheel
          values={hours}
          value={hour}
          onChange={(next) => setAt(clamp(next + minute * MINUTE))}
          width={56}
          render={(value) => time(value).slice(0, 2)}
          accessibilityLabel={t('Uur waarop je stopte', 'Hour you stopped')}
        />
        <Wheel
          values={MINUTES}
          value={minute}
          onChange={(next) => setAt(clamp(hour + next * MINUTE))}
          width={56}
          render={two}
          accessibilityLabel={t('Minuten waarop je stopte', 'Minutes you stopped')}
        />
      </View>
      <View style={styles.result} accessible accessibilityLabel={t(`Telt ongeveer ${formatSpan(chosen)}`, `Counts about ${formatSpan(chosen)}`)}>
        <Text style={styles.big}>{formatSpan(chosen)}</Text>
        <Text style={styles.hint}>{t('ongeveer', 'about')}</Text>
      </View>
      <Button label={t(`Stoppen om ${time(at)}`, `Stop at ${time(at)}`)} onPress={() => onStopAt(at)} busy={busy} />
      <Button label={t('Terug', 'Back')} variant="ghost" onPress={() => setPicking(false)} disabled={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACING.md, padding: SPACING.lg, borderRadius: 20, backgroundColor: COLORS.raised, ...CARD_SHADOW },
  title: { ...TYPE.cardTitle, color: COLORS.ink, textAlign: 'center' },
  body: { ...TYPE.body, color: COLORS.body, textAlign: 'center' },
  hint: { ...TYPE.small, color: COLORS.muted, textAlign: 'center' },
  wheels: { flexDirection: 'row', justifyContent: 'center', gap: SPACING.sm, borderRadius: RADIUS.md },
  result: { alignItems: 'center' },
  big: { fontFamily: FONTS.bold, fontSize: 34, letterSpacing: -1, color: COLORS.strong, fontVariant: ['tabular-nums'] },
});
