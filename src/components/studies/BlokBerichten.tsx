import { useState } from 'react';
import { Check, MessageCircle, ThumbsUp } from 'lucide-react-native';
import { Alert, Pressable, StyleSheet } from 'react-native';

import { ApiError } from '../../api/client';
import type { AppStudyGroup, AppStudyMemberState, AppStudyNudgeErrorCode } from '../../api/contract';
import { sendStudyNudge } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { t } from '../../i18n';
import { getPref, setPref } from '../../storage';
import { COLORS, RADIUS } from '../../theme/tokens';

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

/** Aanmoedigen of porren, per persoon: de knop staat naast elke naam in de ranglijst. */
export function useNudges(group: AppStudyGroup) {
  const [sent, setSent] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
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
  /** De eerste keren zegt een venster eerst wat er gebeurt: een ballonnetje alleen zegt dat niet. */
  const press = (member: AppStudyMemberState) => {
    const shown = Number(getPref(EXPLAINED) ?? 0);
    if (shown >= EXPLAIN_TIMES) return void send(member);
    setPref(EXPLAINED, String(shown + 1));
    const first = member.name.split(' ')[0];
    Alert.alert(
      member.studying ? t(`${first} aanmoedigen?`, `Cheer on ${first}?`) : t(`${first} porren?`, `Nudge ${first}?`),
      member.studying
        ? t(
            `${first} is nu aan het studeren en krijgt een melding dat je aanmoedigt. Een keer per dag per persoon.`,
            `${first} is studying right now and gets a notification that you are cheering them on. Once a day per person.`,
          )
        : t(
            `${first} krijgt een melding met de vraag of het geen tijd is om te studeren, en dat die van jou komt. Een keer per dag per persoon.`,
            `${first} gets a notification asking whether it is time to study, and that it comes from you. Once a day per person.`,
          ),
      [
        { text: t('Annuleren', 'Cancel'), style: 'cancel' },
        { text: member.studying ? t('Aanmoedigen', 'Cheer on') : t('Porren', 'Nudge'), onPress: () => void send(member) },
      ],
    );
  };
  return { sent, busy, send, press };
}

/** Zo vaak legt het venster uit wat het ballonnetje doet, op dit toestel. */
const EXPLAIN_TIMES = 3;
const EXPLAINED = 'blokken.porren.uitgelegd';

/** Het ballonnetje naast een naam. Wie bezig is, moedig je aan; wie dat niet is, por je. Wie pauzeert, laten we met rust. */
export function NudgeButton({ member, nudges }: { member: AppStudyMemberState; nudges: ReturnType<typeof useNudges> }) {
  if (member.isYou || member.paused) return null;
  const done = nudges.sent.includes(member.userId);
  const label = done
    ? t(`Verstuurd naar ${member.name}`, `Sent to ${member.name}`)
    : member.studying
      ? t(`${member.name} aanmoedigen`, `Cheer on ${member.name}`)
      : t(`${member.name} porren`, `Nudge ${member.name}`);
  const Icon = done ? Check : member.studying ? ThumbsUp : MessageCircle;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: nudges.busy || done }}
      disabled={nudges.busy || done}
      hitSlop={6}
      onPress={() => nudges.press(member)}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, done && styles.done]}
    >
      <Icon color={COLORS.strong} size={17} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  pressed: { opacity: 0.5 },
  done: { opacity: 0.45 },
});
