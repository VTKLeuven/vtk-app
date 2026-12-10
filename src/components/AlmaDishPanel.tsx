import { Bell, Star } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { AppAlmaRating } from '../api/contract';
import { formatRating, RATING_WORDS } from '../almaRatings';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Het blad onder de foto van een Alma-gerecht (december 2026, optie A uit
 * https://claude.ai/artifact/Xj56FPorCpZ5LSL3sdve9C, met de bel van B): de naam,
 * de bel voor een melding als het terugkomt, het gemiddelde van studenten en je
 * eigen score als vijf sterren.
 *
 * De ster is hier enkel nog een score. Wat tot december 2026 een ster was (een
 * gerecht op je lijst, met een melding), is een bel geworden; twee soorten sterren
 * naast elkaar las niemand juist.
 */
export function AlmaDishPanel({
  name,
  detail,
  rating,
  bell,
  loggedIn,
  future,
  onRate,
  onLogin,
}: {
  name: string;
  /** "Alma 3 · € 6,35". */
  detail: string;
  rating: AppAlmaRating | null;
  /** De bel; `null` voor wat geen melding kan krijgen. */
  bell: { on: boolean; onPress: () => void } | null;
  loggedIn: boolean;
  /** Het menu ligt nog in de toekomst: dan kan je nog niet scoren. */
  future: boolean;
  onRate: (score: number) => void;
  onLogin: () => void;
}) {
  const insets = useSafeAreaInsets();
  const mine = rating?.mine ?? 0;

  const hint = !rating
    ? null
    : !loggedIn
      ? t('Log in om te scoren.', 'Log in to rate.')
      : !rating.open
        ? future
          ? t('Scoren kan vanaf de dag zelf.', 'You can rate from the day itself.')
          : t('Dit menu is te lang geleden om nog te scoren.', 'This menu is too long ago to rate.')
        : mine
          ? t(`${RATING_WORDS[mine]}. Tik nog eens op dezelfde ster om je score te wissen.`, `${RATING_WORDS[mine]}. Tap the same star again to clear your rating.`)
          : t('Tik een ster. Je kan het later nog aanpassen.', 'Tap a star. You can change it later.');

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + SPACING.lg }]}>
      <View style={styles.top}>
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.name}>
            {name}
          </Text>
          <Text style={styles.detail}>{detail}</Text>
        </View>
        {bell ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: bell.on }}
            accessibilityLabel={bell.on ? t('Melding uitzetten', 'Turn off the notification') : t('Melding als het terug op het menu staat', 'Notify me when it is on the menu again')}
            onPress={bell.onPress}
            hitSlop={6}
            style={({ pressed }) => [styles.bell, bell.on && styles.bellOn, pressed && styles.pressed]}
          >
            <Bell size={21} color={bell.on ? COLORS.strong : COLORS.muted} fill={bell.on ? COLORS.strong : 'transparent'} />
          </Pressable>
        ) : null}
      </View>

      {rating ? (
        <>
          <View style={styles.average}>
            <Text style={styles.averageValue}>{rating.average !== null ? formatRating(rating.average) : '–'}</Text>
            <View style={styles.averageText}>
              {rating.average !== null ? (
                <View style={styles.smallStars}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      size={15}
                      color={COLORS.yellowDeep}
                      fill={rating.average !== null && rating.average >= n - 0.25 ? COLORS.yellow : 'transparent'}
                    />
                  ))}
                </View>
              ) : null}
              <Text style={styles.averageLabel}>
                {rating.average !== null
                  ? t(`gemiddeld, van ${rating.count} studenten`, `average of ${rating.count} students`)
                  : rating.count > 0
                    ? t(`Nog te weinig scores (${rating.count})`, `Not enough ratings yet (${rating.count})`)
                    : t('Nog geen scores', 'No ratings yet')}
              </Text>
            </View>
          </View>

          <View style={styles.mine}>
            <Text style={styles.kicker}>{t('JOUW SCORE', 'YOUR RATING')}</Text>
            <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel={t('Jouw score', 'Your rating')}>
              {[1, 2, 3, 4, 5].map((n) => {
                const on = mine >= n;
                const disabled = loggedIn && !rating.open;
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: mine === n, disabled }}
                    accessibilityLabel={`${n} ${n === 1 ? t('ster', 'star') : t('sterren', 'stars')}, ${RATING_WORDS[n]}`}
                    disabled={disabled}
                    onPress={() => (loggedIn ? onRate(mine === n ? 0 : n) : onLogin())}
                    style={({ pressed }) => [styles.star, disabled && styles.disabled, pressed && styles.pressed]}
                  >
                    <Star size={38} strokeWidth={1.6} color={on ? COLORS.yellowDeep : COLORS.muted} fill={on ? COLORS.yellow : 'transparent'} />
                  </Pressable>
                );
              })}
            </View>
            {hint ? <Text style={styles.hint}>{hint}</Text> : null}
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: SPACING.lg + 4,
    paddingHorizontal: SPACING.lg + 4,
    gap: SPACING.lg,
  },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md },
  titles: { flex: 1, gap: 4 },
  name: { fontFamily: FONTS.bold, fontSize: 20, lineHeight: 25, color: COLORS.ink },
  detail: { ...TYPE.small, color: COLORS.muted },
  bell: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paper,
  },
  bellOn: { backgroundColor: COLORS.wash },
  pressed: { opacity: 0.6 },
  average: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: SPACING.lg,
    borderRadius: 18,
    backgroundColor: COLORS.paper,
  },
  averageValue: { fontFamily: FONTS.bold, fontSize: 32, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  averageText: { flex: 1, gap: 4 },
  smallStars: { flexDirection: 'row', gap: 2 },
  averageLabel: { ...TYPE.small, color: COLORS.muted },
  mine: { gap: 4 },
  kicker: { ...TYPE.kicker, color: COLORS.muted },
  stars: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -6 },
  star: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.35 },
  hint: { ...TYPE.small, color: COLORS.muted, minHeight: 18 },
});
