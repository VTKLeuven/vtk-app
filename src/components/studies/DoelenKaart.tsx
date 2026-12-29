import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyOverview } from '../../api/contract';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Card } from '../ui';
import { BlokDoelen } from './BlokDoelen';
import { ProgressBar } from './blokArt';

/**
 * Hoe ver je doelen staan, bovenaan Statistieken, met je reeks en het blad om ze te wijzigen.
 *
 * Het blad hoort bij deze kaart en niet bij het scherm: anders tekent openen alle grafieken opnieuw, net
 * terwijl het blad opkomt, en hapert het. Het blijft getekend tot het dicht is, zodat het ook wegschuift.
 */
export function GoalsCard({ overview, onChange }: { overview: AppStudyOverview; onChange: (next: AppStudyOverview) => void }) {
  const [visible, setVisible] = useState(false);
  const [opened, setOpened] = useState(false);
  const { streak } = overview;
  return (
    <Card>
      <View style={styles.goals}>
        <Goal label={t('Doel vandaag', 'Goal today')} seconds={overview.todaySeconds} minutes={overview.dailyGoalMinutes} />
        {overview.weeklyGoalMinutes ? (
          <Goal label={t('Doel deze week', 'Goal this week')} seconds={overview.weekSeconds} minutes={overview.weeklyGoalMinutes} />
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          setOpened(true);
          setVisible(true);
        }}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <Text style={styles.rowTitle} numberOfLines={1}>
          {t('Doelen en vrije dagen', 'Goals and days off')}
        </Text>
        {streak > 0 ? <Text style={styles.hint}>{streak === 1 ? t('1 dag op rij', '1 day streak') : t(`${streak} dagen op rij`, `${streak} day streak`)}</Text> : null}
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>
      {opened ? <BlokDoelen visible={visible} overview={overview} onChange={onChange} onClose={() => setVisible(false)} /> : null}
    </Card>
  );
}

function Goal({ label, seconds, minutes }: { label: string; seconds: number; minutes: number }) {
  const goal = formatSpan(minutes * 60);
  return (
    <View style={styles.goal}>
      <View style={styles.goalHead}>
        <Text style={styles.goalLabel}>{label}</Text>
        <Text style={styles.hint}>
          {seconds >= minutes * 60 ? t('Gehaald', 'Reached') : t(`${formatSpan(seconds)} van ${goal}`, `${formatSpan(seconds)} of ${goal}`)}
        </Text>
      </View>
      <ProgressBar share={seconds / (minutes * 60)} />
    </View>
  );
}

const styles = StyleSheet.create({
  goals: { gap: SPACING.md },
  goal: { gap: 6 },
  goalHead: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.md },
  goalLabel: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 48, marginTop: SPACING.sm, marginBottom: -SPACING.sm },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  pressed: { opacity: 0.6 },
  hint: { ...TYPE.small, color: COLORS.muted },
});
