import { Coffee } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../../api/client';
import type { AppStudyBreakErrorCode, AppStudyBreakRequest, AppStudyGroup } from '../../api/contract';
import { replyToStudyBreak } from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { formatTime } from '../../format';
import { LANG, t } from '../../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';

/**
 * "Ik kom eraan!" op een vraag om pauze (december 2026). Wie pauze vroeg, krijgt een
 * melding per persoon die komt; de lijst staat op `pauze/[id]`, en zolang er nog op te
 * antwoorden valt ook als kaart bovenaan de groep. Of het nog kan, beslist de server
 * (`openUntil`, `lib/app-api/studyNudges.ts`); hier enkel de zinnen.
 */

export function breakErrorText(error: unknown): string {
  const code = error instanceof ApiError ? (error.code as AppStudyBreakErrorCode | undefined) : undefined;
  switch (code) {
    case 'PAUSE_OVER':
      return t('Deze pauze is al voorbij.', 'This break is already over.');
    case 'OWN_PAUSE':
      return t('Je vroeg deze pauze zelf.', 'You asked for this break yourself.');
    case 'NOT_FOUND':
      return t('Deze pauze bestaat niet meer, of je zit niet meer in die groep.', 'This break no longer exists, or you are no longer in that group.');
    default:
      return messageFor(error instanceof Error ? error : null);
  }
}

/** Telt mee met de klok, zodat "nog 12 min" en het einde vanzelf kloppen. */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}

export function breakIsOpen(request: AppStudyBreakRequest, now: number): boolean {
  return Date.parse(request.openUntil) > now;
}

/** Aanduiden en weer weghalen, met wat de server teruggeeft als nieuwe stand. */
export function useBreakReply(onChanged: (request: AppStudyBreakRequest) => void) {
  const [busy, setBusy] = useState(false);
  const reply = async (id: string, coming: boolean) => {
    setBusy(true);
    try {
      onChanged(await replyToStudyBreak(id, coming));
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), breakErrorText(error));
    } finally {
      setBusy(false);
    }
  };
  return { busy, reply };
}

/** "Lotte vraagt pauze, 2 komen eraan", in een zin. */
export function breakSummary(request: AppStudyBreakRequest, viewerId: string | null): string {
  const mine = request.fromId === viewerId;
  const asked = mine ? t('Je vroeg pauze', 'You asked for a break') : t(`${request.fromName} vraagt pauze`, `${request.fromName} asks for a break`);
  const count = request.coming.length;
  const coming =
    count === 0
      ? t('nog niemand komt eraan', 'nobody is coming yet')
      : t(`${count} ${count === 1 ? 'komt' : 'komen'} eraan`, `${count} ${count === 1 ? 'is' : 'are'} coming`);
  return `${asked} ${t('om', 'at')} ${formatTime(request.at, LANG)}, ${coming}`;
}

/**
 * Bovenaan de groep zolang er op een vraag om pauze te antwoorden valt: wie vroeg en hoeveel
 * er komen, met de knop erbij. Een tik op de kaart toont wie.
 */
export function BreakCard({
  group,
  onOpen,
  onChanged,
}: {
  group: AppStudyGroup;
  onOpen: (id: string) => void;
  onChanged: () => void;
}) {
  const now = useNow();
  const { busy, reply } = useBreakReply(() => onChanged());
  const request = group.breakRequest;
  if (!request || !breakIsOpen(request, now)) return null;
  const viewerId = group.members.find((member) => member.isYou)?.userId ?? null;
  const mine = request.fromId === viewerId;
  const coming = request.coming.some((entry) => entry.userId === viewerId);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('Toont wie eraan komt', 'Shows who is coming')}
      onPress={() => onOpen(request.id)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        <Coffee color={COLORS.strong} size={20} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.title}>{t('Pauze', 'Break')}</Text>
        <Text style={styles.line}>{breakSummary(request, viewerId)}</Text>
      </View>
      {mine || coming ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          disabled={busy}
          onPress={() => void reply(request.id, true)}
          style={({ pressed }) => [styles.pill, (pressed || busy) && styles.pressed]}
        >
          <Text style={styles.pillText}>{t('Ik kom eraan!', "I'm coming!")}</Text>
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
  flex: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  line: { ...TYPE.small, color: COLORS.body },
  pill: { minHeight: 38, justifyContent: 'center', paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, backgroundColor: COLORS.selected },
  pillText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.onSelected },
  pressed: { opacity: 0.6 },
});
