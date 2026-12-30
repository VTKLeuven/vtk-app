import { useState } from 'react';
import { Check, MessageCircle, ThumbsUp } from 'lucide-react-native';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import type { AppFriendError, AppStudyGroup, AppStudyMemberState, AppStudyNudgeErrorCode } from '../../api/contract';
import { askStudyMemberAsFriend, sendStudyNudge } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { t } from '../../i18n';
import { todayKey } from '../../monthGrid';
import { getPref, setPref } from '../../storage';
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
    case 'ENOUGH_TODAY':
      return t('Die persoon werd vandaag al drie keer gepord. Morgen kan het weer.', 'That person was already nudged three times today. Try again tomorrow.');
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

/**
 * "Lotte vraagt om pauze te nemen", naar de groep. Wie het kreeg, kan "Ik kom eraan!"
 * aanduiden; `onOpen` toont wie (`pauze/[id]`, december 2026) en opent meteen na het vragen.
 */
export async function askForBreak(group: AppStudyGroup, onOpen?: (pauseId: string) => void): Promise<void> {
  try {
    const { sent, pauseId } = await sendStudyNudge(group.id, { kind: 'pause' });
    // Meteen naar het scherm waar je ziet wie eraan komt, zonder nog een venster ertussen.
    if (sent > 0 && pauseId && onOpen) {
      onOpen(pauseId);
      return;
    }
    const message = sent > 0
      ? t(
          `${sent} ${sent === 1 ? 'persoon kreeg' : 'mensen kregen'} het bericht. Wie eraan komt, krijg je als melding.`,
          `${sent} ${sent === 1 ? 'person' : 'people'} received the message. You get a notification for everyone who is coming.`,
        )
      : NOBODY;
    Alert.alert(
      t('Pauze gevraagd', 'Break suggested'),
      message,
      pauseId && onOpen
        ? [
            { text: t('OK', 'OK'), style: 'cancel' },
            { text: t('Wie komt er?', "Who's coming?"), onPress: () => onOpen(pauseId) },
          ]
        : undefined,
    );
  } catch (error) {
    Alert.alert(t('Dat lukte niet', 'That did not work'), nudgeErrorText(error));
  }
}

/**
 * Wie je vandaag al aanmoedigde of porde, per groep en op het toestel. De server laat het
 * maar een keer per dag toe; zonder dit stond de knop na het herladen of in het blad
 * terug klaar, en antwoordde een tik dan met een fout.
 */
function sentKey(groupId: string): string {
  return `blokken.porren.${groupId}`;
}

function readSent(groupId: string): string[] {
  try {
    const stored = JSON.parse(getPref(sentKey(groupId)) ?? 'null') as { day?: string; ids?: string[] } | null;
    return stored?.day === todayKey() && Array.isArray(stored.ids) ? stored.ids : [];
  } catch {
    return [];
  }
}

function rememberSent(groupId: string, userId: string): string[] {
  const ids = [...new Set([...readSent(groupId), userId])];
  setPref(sentKey(groupId), JSON.stringify({ day: todayKey(), ids }));
  return ids;
}

/** Aanmoedigen of porren, per persoon: de knop staat naast elke naam in de ranglijst. */
export function useNudges(group: AppStudyGroup) {
  const [sent, setSent] = useState<string[]>(() => readSent(group.id));
  const [busy, setBusy] = useState(false);
  const send = async (member: AppStudyMemberState) => {
    setBusy(true);
    try {
      const result = await sendStudyNudge(group.id, { kind: member.studying ? 'cheer' : 'nudge', userId: member.userId });
      setSent(rememberSent(group.id, member.userId));
      if (result.sent === 0) Alert.alert(t('Niet aangekomen', 'Not delivered'), NOBODY);
    } catch (error) {
      // Vandaag al verstuurd (van een ander toestel, of voor dit bijhield): dan staat de knop ook hier op verstuurd.
      if (error instanceof ApiError && error.code === 'TOO_SOON') setSent(rememberSent(group.id, member.userId));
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

/** Wat je met dit lid kan om vrienden te worden, of `null`: al vrienden, al gevraagd, of een oudere server. */
export function friendAction(member: AppStudyMemberState): string | null {
  if (member.friendship === 'none') return t('Vriendschapsverzoek sturen', 'Send friend request');
  if (member.friendship === 'received') return t('Vriendschapsverzoek aanvaarden', 'Accept friend request');
  return null;
}

function friendErrorText(error: unknown, first: string): string {
  const code = error instanceof ApiError ? (error.code as AppFriendError | 'NOT_FOUND' | undefined) : undefined;
  switch (code) {
    case 'TOO_MANY_FRIENDS':
      return t('Je hebt het maximum aantal vrienden bereikt.', 'You have reached the maximum number of friends.');
    case 'TOO_MANY_REQUESTS':
      return t(
        'Je hebt te veel verzoeken die nog openstaan. Trek er een paar in bij Vrienden.',
        'You have too many open requests. Withdraw a few under Friends.',
      );
    case 'CODE_INVALID':
      return t(`${first} kan geen verzoeken krijgen.`, `${first} cannot receive requests.`);
    case 'NOT_FOUND':
      return t('Die persoon zit niet meer in deze groep.', 'That person is no longer in this group.');
    default:
      return messageFor(error instanceof Error ? error : null);
  }
}

/** Een groepsgenoot vragen, of het verzoek van die persoon aanvaarden. `true` als het lukte. */
export async function askAsFriend(groupId: string, member: AppStudyMemberState): Promise<boolean> {
  const first = member.name.split(' ')[0];
  try {
    const { added } = await askStudyMemberAsFriend(groupId, member.userId);
    if (added) {
      Alert.alert(
        t('Jullie zijn vrienden', 'You are friends'),
        t(`Jij en ${first} zien nu elkaars lessen en studietijd.`, `You and ${first} now see each other's classes and study time.`),
      );
    } else {
      Alert.alert(
        t('Verzoek verstuurd', 'Request sent'),
        t(
          `Als ${first} aanvaardt, zien jullie elkaars lessen en studietijd.`,
          `Once ${first} accepts, you see each other's classes and study time.`,
        ),
      );
    }
    return true;
  } catch (error) {
    Alert.alert(t('Dat lukte niet', 'That did not work'), friendErrorText(error, first));
    return false;
  }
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

/**
 * Iedereen in de groep met één knop: aanmoedigen wie bezig is, porren wie dat niet is
 * (december 2026: terug als knop onder de ranglijst, want lang drukken in het raster vond
 * niemand). Wie bezig is, staat bovenaan; wie pauzeert, laten we met rust.
 */
export function NudgeSheet({ group, onClose }: { group: AppStudyGroup; onClose: () => void }) {
  const nudges = useNudges(group);
  const others = group.members
    .filter((member) => !member.isYou)
    .sort((a, b) => Number(b.studying) - Number(a.studying) || a.name.localeCompare(b.name, 'nl'));
  return (
    <Sheet visible title={t('Porren en aanmoedigen', 'Nudge and cheer on')} onClose={onClose}>
      <Text style={styles.hint}>
        {t(
          'Wie bezig is, moedig je aan. Wie dat niet is, krijgt de vraag of het geen tijd is om te studeren. Een keer per dag per persoon.',
          'Cheer on whoever is studying. Everyone else gets asked whether it is time to study. Once a day per person.',
        )}
      </Text>
      <CardList>
        {others.map((member) => {
          const done = nudges.sent.includes(member.userId);
          const label = done ? t('Verstuurd', 'Sent') : member.studying ? t('Aanmoedigen', 'Cheer on') : t('Porren', 'Nudge');
          return (
            <View key={member.userId} style={styles.row}>
              <MemberAvatar member={member} size={40} ring={false} />
              <View style={styles.flex}>
                <Text style={styles.name} numberOfLines={1}>
                  {member.name}
                </Text>
                {member.studying || member.paused ? (
                  <Text style={[styles.hint, member.studying && styles.live]}>{member.paused ? t('pauze', 'on a break') : t('nu bezig', 'studying now')}</Text>
                ) : null}
              </View>
              {member.paused ? null : (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${label}: ${member.name}`}
                  accessibilityState={{ disabled: nudges.busy || done }}
                  disabled={nudges.busy || done}
                  onPress={() => nudges.press(member)}
                  style={({ pressed }) => [styles.pill, (pressed || done) && styles.pressed]}
                >
                  <Text style={styles.pillText}>{label}</Text>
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
  flex: { flex: 1, minWidth: 0 },
  hint: { ...TYPE.small, color: COLORS.muted },
  live: { color: COLORS.okInk },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 60 },
  name: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  pill: { minHeight: 38, justifyContent: 'center', paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  pillText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  button: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  pressed: { opacity: 0.5 },
  done: { opacity: 0.45 },
});
