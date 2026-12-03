import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import type { AppStudyGroup, AppStudyMemberState, AppStudyNudgeErrorCode } from '../../api/contract';
import { sendStudyNudge } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { t } from '../../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { CardList } from '../ui';
import { MemberAvatar } from './blokArt';

/** De grenzen staan op de server (`lib/app-api/studyNudges.ts`); hier enkel de zinnen. */
function nudgeErrorText(error: unknown): string {
  const code = error instanceof ApiError ? (error.code as AppStudyNudgeErrorCode | undefined) : undefined;
  switch (code) {
    case 'TOO_SOON':
      return t('Dat bericht is al verstuurd. Probeer het later opnieuw.', 'That message was already sent. Try again later.');
    case 'NOT_STUDYING':
      return t('Dat kan enkel bij iemand die bezig is.', 'That only works for someone who is studying.');
    case 'IS_STUDYING':
      return t('Intussen is die persoon al bezig.', 'That person is already studying.');
    case 'QUIET_HOURS':
      return t('Dit bericht kan enkel tussen 9 en 21 uur.', 'This message can only be sent between 9 am and 9 pm.');
    case 'NOT_FOUND':
      return t('Die persoon zit niet meer in deze groep.', 'That person is no longer in this group.');
    default:
      return messageFor(error instanceof Error ? error : null);
  }
}

const NOBODY = t(
  'Niemand kreeg het bericht: de meldingen staan uit, of de app staat niet op hun telefoon.',
  'Nobody received the message: notifications are off, or the app is not on their phone.',
);

/** "Lotte vraagt om pauze te nemen", naar de groep. */
export async function askForBreak(group: AppStudyGroup): Promise<void> {
  try {
    const { sent } = await sendStudyNudge(group.id, { kind: 'pause' });
    Alert.alert(
      t('Pauze gevraagd', 'Break suggested'),
      sent > 0 ? t(`${sent} ${sent === 1 ? 'persoon kreeg' : 'mensen kregen'} het bericht.`, `${sent} ${sent === 1 ? 'person' : 'people'} received the message.`) : NOBODY,
    );
  } catch (error) {
    Alert.alert(t('Dat lukte niet', 'That did not work'), nudgeErrorText(error));
  }
}

/** Iedereen in de groep, met één knop: aanmoedigen wie bezig is, porren wie dat niet is. */
export function NudgeSheet({ group, onClose }: { group: AppStudyGroup; onClose: () => void }) {
  const [sent, setSent] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const others = group.members.filter((member) => !member.isYou);

  const send = async (member: AppStudyMemberState) => {
    setBusy(true);
    try {
      const result = await sendStudyNudge(group.id, { kind: member.studying ? 'cheer' : 'nudge', userId: member.userId });
      setSent((current) => [...current, member.userId]);
      if (result.sent === 0) Alert.alert(t('Niet aangekomen', 'Not delivered'), NOBODY);
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), nudgeErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible title={t('Stuur een bericht', 'Send a message')} onClose={onClose}>
      <Text style={styles.hint}>
        {t(
          'Wie bezig is, moedig je aan. Wie dat niet is, krijgt "Zou jij niet moeten studeren?". Eén keer per dag per persoon.',
          'Cheer on whoever is studying. Everyone else gets "Shouldn\'t you be studying?". Once a day per person.',
        )}
      </Text>
      <CardList>
        {others.map((member) => {
          const done = sent.includes(member.userId);
          const label = done ? t('Verstuurd', 'Sent') : member.studying ? t('Aanmoedigen', 'Cheer on') : t('Porren', 'Nudge');
          return (
            <View key={member.userId} style={styles.row}>
              <MemberAvatar member={member} />
              <Text style={styles.name} numberOfLines={1}>
                {member.name}
              </Text>
              {/* Wie even pauzeert, laten we met rust. */}
              {member.paused ? (
                <Text style={styles.hint}>{t('Pauze', 'Break')}</Text>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${label}: ${member.name}`}
                  disabled={busy || done}
                  onPress={() => void send(member)}
                  style={({ pressed }) => [styles.button, (pressed || done) && styles.pressed]}
                >
                  <Text style={styles.buttonText}>{label}</Text>
                </Pressable>
              )}
            </View>
          );
        })}
      </CardList>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hint: { ...TYPE.small, color: COLORS.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 58 },
  name: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  button: {
    minHeight: 38,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  buttonText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  pressed: { opacity: 0.5 },
});
