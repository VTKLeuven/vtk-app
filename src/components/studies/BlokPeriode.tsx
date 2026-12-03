import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import type { AppStudyCityPeriod } from '../../api/contract';
import { IS_EN, t } from '../../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { YellowRoundButton } from '../YellowHead';

/** Een dag, week, maand of academiejaar, en terugbladeren: Mijn Leuven en Statistieken. */

export const PERIODS: { value: AppStudyCityPeriod; label: string }[] = [
  { value: 'dag', label: t('Dag', 'Day') },
  { value: 'week', label: t('Week', 'Week') },
  { value: 'maand', label: t('Maand', 'Month') },
  { value: 'jaar', label: t('Jaar', 'Year') },
];

const formatter = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', ...options });
const LONG_DAY = formatter({ weekday: 'long', day: 'numeric', month: 'long' });
const SHORT_DAY = formatter({ day: 'numeric', month: 'short' });
const MONTH = formatter({ month: 'long', year: 'numeric' });

export function rangeText(range: { period: AppStudyCityPeriod; from: string; to: string }): string {
  const from = new Date(`${range.from}T12:00:00Z`);
  const to = new Date(`${range.to}T12:00:00Z`);
  if (range.period === 'dag') return LONG_DAY.format(from);
  if (range.period === 'week') return `${SHORT_DAY.format(from)} ${t('tot', 'to')} ${SHORT_DAY.format(to)}`;
  if (range.period === 'maand') return MONTH.format(from);
  return t(
    `Academiejaar ${range.from.slice(0, 4)}-${range.to.slice(2, 4)}`,
    `Academic year ${range.from.slice(0, 4)}-${range.to.slice(2, 4)}`,
  );
}

/** Een groot getal met de periode eronder, en een pijl terug en een vooruit. */
export function PeriodStepper({
  title,
  line,
  hasOlder,
  back,
  onBack,
}: {
  title: string;
  line: string;
  hasOlder: boolean;
  /** 0 is de lopende periode. */
  back: number;
  onBack: (next: number) => void;
}) {
  return (
    <View style={styles.root}>
      <YellowRoundButton label={t('Vroeger', 'Earlier')} disabled={!hasOlder} onPress={() => onBack(back + 1)}>
        <ChevronLeft color={COLORS.strong} size={18} />
      </YellowRoundButton>
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.line}>{line}</Text>
      </View>
      <YellowRoundButton label={t('Later', 'Later')} disabled={back === 0} onPress={() => onBack(back - 1)}>
        <ChevronRight color={COLORS.strong} size={18} />
      </YellowRoundButton>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  text: { flex: 1, alignItems: 'center' },
  title: { fontFamily: FONTS.bold, fontSize: 34, letterSpacing: -1.2, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  line: { ...TYPE.small, fontSize: 14, color: COLORS.body, textAlign: 'center' },
});
