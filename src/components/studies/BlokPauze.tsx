import { ChevronRight, Coffee } from 'lucide-react-native';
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
 * antwoorden valt ook als kaart bovenaan de groep en op Blokken (28 december 2026: wie niet op
 * de melding tikte, zag nergens wie er kwam). Of het nog kan, beslist de server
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

/** "Lotte P vraagt pauze om 14:10". */
function breakAsked(request: AppStudyBreakRequest, viewerId: string | null): string {
  const asked =
    request.fromId === viewerId
      ? t('Je vroeg pauze', 'You asked for a break')
      : t(`${request.fromName} vraagt pauze`, `${request.fromName} asks for a break`);
  return `${asked} ${t('om', 'at')} ${formatTime(request.at, LANG)}`;
}

/** Zoveel namen passen op de kaart; de rest is een getal. */
const NAMES = 3;

/** "Jij, Daan M en Noor C komen eraan". */
function breakComing(request: AppStudyBreakRequest, viewerId: string | null): string {
  const count = request.coming.length;
  if (count === 0) return t('Nog niemand komt eraan', 'Nobody is coming yet');
  // Jezelf eerst, zodat je meteen ziet dat je antwoord aankwam.
  const you = request.coming.filter((entry) => entry.userId === viewerId).map(() => t('Jij', 'You'));
  const names = [...you, ...request.coming.filter((entry) => entry.userId !== viewerId).map((entry) => entry.name)];
  const shown = names.length > NAMES ? [...names.slice(0, NAMES), t(`${names.length - NAMES} anderen`, `${names.length - NAMES} more`)] : names;
  const list = shown.length === 1 ? shown[0] : `${shown.slice(0, -1).join(', ')} ${t('en', 'and')} ${shown[shown.length - 1]}`;
  if (count === 1) return you.length ? t('Jij komt eraan', 'You are coming') : t(`${list} komt eraan`, `${list} is coming`);
  return t(`${list} komen eraan`, `${list} are coming`);
}

const viewerIn = (group: AppStudyGroup) => group.members.find((member) => member.isYou)?.userId ?? null;

/** De groepen waar nu op een vraag om pauze te antwoorden valt, de nieuwste vraag eerst. */
export function groupsOnBreak(groups: AppStudyGroup[], now: number): AppStudyGroup[] {
  return groups
    .filter((group) => group.breakRequest && breakIsOpen(group.breakRequest, now))
    .sort((a, b) => Date.parse(b.breakRequest!.at) - Date.parse(a.breakRequest!.at));
}

/**
 * Bovenaan de groep en op Blokken, zolang er op een vraag om pauze te antwoorden valt: wie
 * vroeg en wie eraan komt, met de knop erbij. Een tik opent het pauzescherm. `showGroup` zet de
 * naam van de groep erbij, waar die niet al in de kop staat; `row` is de vorm zonder eigen
 * kaart, voor in de lijst onder een lopende teller.
 */
export function BreakCard({
  group,
  onOpen,
  onChanged,
  showGroup = false,
  row = false,
}: {
  group: AppStudyGroup;
  onOpen: (id: string) => void;
  onChanged: () => void;
  showGroup?: boolean;
  row?: boolean;
}) {
  const now = useNow();
  const { busy, reply } = useBreakReply(() => onChanged());
  const request = group.breakRequest;
  if (!request || !breakIsOpen(request, now)) return null;
  const viewerId = viewerIn(group);
  const mine = request.fromId === viewerId;
  const coming = request.coming.some((entry) => entry.userId === viewerId);
  // De knop staat naast wat je aantikt en niet erin: een knop in een knop kan op het web niet.
  return (
    <View style={row ? styles.row : styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('Toont wie eraan komt', 'Shows who is coming')}
        onPress={() => onOpen(request.id)}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={styles.icon}>
          <Coffee color={COLORS.strong} size={20} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.title} numberOfLines={2}>
            {showGroup ? t(`Pauze in ${group.name}`, `Break in ${group.name}`) : t('Pauze', 'Break')}
          </Text>
          <Text style={styles.line}>{breakAsked(request, viewerId)}</Text>
          <Text style={styles.line}>{breakComing(request, viewerId)}</Text>
        </View>
        {mine || coming ? <ChevronRight color={COLORS.muted} size={18} /> : null}
      </Pressable>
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
    </View>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md },
  open: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
  flex: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  line: { ...TYPE.small, color: COLORS.body },
  pill: { minHeight: 38, justifyContent: 'center', paddingHorizontal: SPACING.md, borderRadius: RADIUS.pill, backgroundColor: COLORS.selected },
  pillText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.onSelected },
  pressed: { opacity: 0.6 },
});
