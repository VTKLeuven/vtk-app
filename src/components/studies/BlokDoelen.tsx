import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import { STUDY_FREE_DAY_PRICE, type AppStudyOverview, type AppStudyShopErrorCode } from '../../api/contract';
import { buyStudyFreeDay, setStudyGoal } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { addDays, shortDay } from '../../planning/grid';
import { nowInLeuven } from '../../planning/now';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { Button } from '../ui';
import { Choices, Coins } from './blokArt';

const DAILY = [30, 60, 120, 180, 240, 360, 480];
const WEEKLY = [null, 300, 600, 900, 1200, 1500, 1800, 2400];

/** Wat er misging in de winkel of bij een vrije dag. */
export function shopErrorText(error: unknown): string {
  const code = error instanceof ApiError ? (error.code as AppStudyShopErrorCode | undefined) : undefined;
  switch (code) {
    case 'NOT_A_RUIN':
      return t('Die ruïne is er niet meer.', 'That ruin is no longer there.');
    case 'NEEDS_HELP':
      return t('De eerste week ruimen anderen het puin.', 'For the first week, others clear the rubble.');
    case 'PRICE_CHANGED':
      return t('De prijs veranderde net. Probeer het nog eens.', 'The price just changed. Try again.');
    case 'NOT_ALLOWED':
      return t('Hier kan je geen kar meer nemen.', 'You cannot take a cart here any more.');
    case 'NOT_ENOUGH_COINS':
      return t('Je hebt niet genoeg bakstenen.', 'You do not have enough bricks.');
    case 'ONE_PER_WEEK':
      return t('Je hebt die week al een vrije dag.', 'You already have a day off that week.');
    case 'DAY_NOT_ALLOWED':
      return t('Die dag kan niet meer, of is nog te ver weg.', 'That day is no longer possible, or still too far away.');
    case 'LOCKED':
      return t('Dat gebouw moet je eerst ontgrendelen in de winkel.', 'You have to unlock that building in the shop first.');
    case 'NOT_OWNED':
    case 'UNKNOWN_ITEM':
      return t('Dat kan je hier niet kiezen.', 'You cannot choose that here.');
    case 'BAD_LOOK':
      return t('Iets aan je figuur kent de server niet. Werk de app bij.', 'The server does not know part of your figure. Update the app.');
    case 'NO_LOOK':
      return t('Bewaar eerst je figuur.', 'Save your figure first.');
    case 'BAD_DRAWING':
      return t('Die tekening kent de server niet. Werk de app bij.', 'The server does not accept that drawing. Update the app.');
    case 'NO_DRAWING':
      return t('Bewaar eerst je tekening.', 'Save your drawing first.');
    default:
      return messageFor(error instanceof Error ? error : null);
  }
}

/** Je dagdoel, je weekdoel, en een vrije dag zodat je reeks blijft staan. */
export function BlokDoelen({
  visible,
  overview,
  onChange,
  onClose,
}: {
  /** Blijf het blad tekenen tot het dicht is, en zet dit dan op onwaar: zo schuift het mooi weg. */
  visible: boolean;
  overview: AppStudyOverview;
  onChange: (next: AppStudyOverview) => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const today = nowInLeuven().date;
  const free = overview.freeDays ?? [];
  const days = [-1, 0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(today, offset)).filter((day) => !free.includes(day));
  const [day, setDay] = useState<string | null>(null);

  const run = async (action: () => Promise<AppStudyOverview>) => {
    setBusy(true);
    try {
      onChange(await action());
      return true;
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), shopErrorText(error));
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} title={t('Je doelen', 'Your goals')} onClose={onClose}>
      <Text style={styles.label}>{t('Per dag', 'Per day')}</Text>
      <Choices
        value={overview.dailyGoalMinutes}
        options={DAILY.map((minutes) => ({ value: minutes, label: formatSpan(minutes * 60) }))}
        disabled={busy}
        onChange={(dailyGoalMinutes) => void run(() => setStudyGoal({ dailyGoalMinutes }))}
      />
      <Text style={styles.hint}>
        {t('Elke dag dat je dit haalt, telt voor je reeks.', 'Every day you reach this counts towards your streak.')}
      </Text>

      {overview.weeklyGoalMinutes === undefined ? null : (
        <>
          <Text style={styles.label}>{t('Per week', 'Per week')}</Text>
          <Choices
            value={overview.weeklyGoalMinutes}
            options={WEEKLY.map((minutes) => ({ value: minutes, label: minutes === null ? t('Geen', 'None') : formatSpan(minutes * 60) }))}
            disabled={busy}
            onChange={(weeklyGoalMinutes) => void run(() => setStudyGoal({ weeklyGoalMinutes }))}
          />
        </>
      )}

      {overview.coins === undefined ? null : (
        <>
          <View style={styles.row}>
            <Text style={[styles.label, styles.flex]}>{t('Vrije dag', 'Day off')}</Text>
            <Coins amount={overview.coins} />
          </View>
          <Text style={styles.hint}>
            {t(
              `Een vrije dag breekt je reeks niet. Ze kost ${STUDY_FREE_DAY_PRICE} bakstenen, en je kan er één per week nemen.`,
              `A day off does not break your streak. It costs ${STUDY_FREE_DAY_PRICE} bricks, and you can take one per week.`,
            )}
            {free.length > 0 ? t(` Al genomen: ${free.map(shortDay).join(', ')}.`, ` Already taken: ${free.map(shortDay).join(', ')}.`) : ''}
          </Text>
          <Choices<string | null>
            value={day}
            options={days.map((item) => ({
              value: item,
              label: item === today ? t('Vandaag', 'Today') : item < today ? t('Gisteren', 'Yesterday') : shortDay(item),
            }))}
            disabled={busy}
            onChange={setDay}
          />
          <Button
            label={
              overview.coins < STUDY_FREE_DAY_PRICE
                ? t(`Nog ${STUDY_FREE_DAY_PRICE - overview.coins} bakstenen te gaan`, `${STUDY_FREE_DAY_PRICE - overview.coins} bricks to go`)
                : t(`Nemen voor ${STUDY_FREE_DAY_PRICE} bakstenen`, `Take for ${STUDY_FREE_DAY_PRICE} bricks`)
            }
            disabled={!day || overview.coins < STUDY_FREE_DAY_PRICE}
            busy={busy}
            onPress={() => day && void run(() => buyStudyFreeDay(day)).then((ok) => ok && setDay(null))}
          />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: FONTS.bold, fontSize: 16, color: COLORS.strong },
  hint: { ...TYPE.small, color: COLORS.muted },
  row: { flexDirection: 'row', alignItems: 'center', marginTop: SPACING.sm },
  flex: { flex: 1 },
});
