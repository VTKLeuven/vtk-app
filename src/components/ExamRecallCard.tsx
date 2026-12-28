import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyExamRecallAsk } from '../api/contract';
import { dismissRecall, isDismissed } from '../examRecall';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';
import { CARD_SHADOW } from './HomeSection';
import { Coins } from './studies/blokArt';

/**
 * "Wat vroegen ze?" onder Voor jou op Home, voor wie de melding miste: een regel per examen van
 * de voorbije week waarover je nog niets instuurde (`recall` van `/studeren/examens`). Het
 * kruisje zet ze op dit toestel weg. Zonder iets staat er niets.
 */
export function ExamRecallCard({ exams }: { exams: AppStudyExamRecallAsk[] }) {
  const router = useTabRouter();
  const [gone, setGone] = useState<string[]>([]);
  const open = exams.filter((exam) => !gone.includes(exam.id) && !isDismissed(exam.id));
  if (open.length === 0) return null;
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {t('Wat vroegen ze?', 'What did they ask?')}
      </Text>
      {open.map((exam, index) => (
        <View key={exam.id} style={[styles.row, index > 0 && styles.divided]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(`Welke vragen van ${exam.subject} weet je nog?`, `Which questions from ${exam.subject} do you still remember?`)}
            onPress={() => router.push(`/examenvragen/${exam.id}`)}
            style={({ pressed }) => [styles.press, pressed && styles.pressed]}
          >
            <View style={styles.text}>
              <Text style={styles.subject} numberOfLines={2}>
                {exam.subject}
              </Text>
              <Text style={styles.detail}>{t('Welke vragen weet je nog?', 'What do you remember?')}</Text>
            </View>
            {exam.coins > 0 ? <Coins amount={exam.coins} prefix="+" size={26} /> : null}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(`Niet voor ${exam.subject}`, `Not for ${exam.subject}`)}
            hitSlop={10}
            onPress={() => {
              dismissRecall(exam);
              setGone((previous) => [...previous, exam.id]);
            }}
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <X color={COLORS.muted} size={16} />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, padding: SPACING.lg, gap: SPACING.md, ...CARD_SHADOW },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line, paddingTop: SPACING.md },
  press: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44 },
  text: { flex: 1, minWidth: 0 },
  subject: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 20, color: COLORS.ink },
  detail: { ...TYPE.small, color: COLORS.muted },
  close: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.wash, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
