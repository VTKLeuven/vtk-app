import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useCallback } from 'react';
import { AppState, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppStudyMemberState } from '../../api/contract';
import { fetchStudyBreak } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { useStudyOverview } from '../../blokken/keepAlive';
import { HeadScroll } from '../../components/HeadScroll';
import { YellowHead } from '../../components/YellowHead';
import { breakErrorText, breakIsOpen, useBreakReply, useNow } from '../../components/studies/BlokPauze';
import { WhoRow } from '../../components/studies/WhoRow';
import { MemberAvatar } from '../../components/studies/blokArt';
import { Button, Card, CardList, ErrorState, Loading, SectionHeading, StaleNotice } from '../../components/ui';
import { formatTime } from '../../format';
import { LANG, t } from '../../i18n';
import { useApp } from '../../state/app';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';

/** Hoe vaak de lijst ververst terwijl ze openstaat: wie eraan komt, wil je zien binnenkomen. */
const REFRESH_MS = 15_000;

/**
 * Een vraag om pauze (december 2026): wie vroeg, de knop "Ik kom eraan!" en wie er komt.
 * De melding van de vraag opent dit, net als die van elke persoon die eraan komt, en de
 * kaart bovenaan de groep. De avatars komen uit de groep in het overzicht van Samen
 * blokken; wie daar niet (meer) in staat, krijgt een rij met enkel de naam.
 */
export default function PauzeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const now = useNow();
  const resource = useResource(`studeren:pauze:${id}`, () => fetchStudyBreak(id), id);
  const { viewer } = useApp();
  const overview = useStudyOverview(viewer?.id);
  const { reload } = resource;
  // De server geeft de nieuwe stand terug, maar het scherm leest uit de cache: haal ze daar opnieuw.
  const { busy, reply } = useBreakReply(() => void reload());

  useFocusEffect(
    useCallback(() => {
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') void reload();
      }, REFRESH_MS);
      return () => clearInterval(timer);
    }, [reload]),
  );

  const request = resource.data;
  if (!request) {
    return (
      <>
        <YellowHead title={t('Pauze', 'Break')} back />
        {resource.loading ? (
          <Loading label={t('Pauze ophalen', 'Loading break')} />
        ) : (
          <ErrorState message={resource.error ? breakErrorText(resource.error) : messageFor(null)} onRetry={() => void resource.refresh()} />
        )}
      </>
    );
  }

  const group = overview.data?.groups.find((entry) => entry.id === request.groupId) ?? null;
  const members = group?.members ?? [];
  const memberOf = new Map(members.map((member) => [member.userId, member]));
  // Zonder groep in het overzicht (nog aan het laden) weet het account zelf wie je bent.
  const viewerId = members.find((member) => member.isYou)?.userId ?? viewer?.id ?? null;
  const mine = request.fromId === viewerId;
  const coming = request.coming.some((entry) => entry.userId === viewerId);
  const open = breakIsOpen(request, now);
  const minutesLeft = Math.max(1, Math.ceil((Date.parse(request.openUntil) - now) / 60_000));
  const asker = memberOf.get(request.fromId);
  const comingIds = new Set(request.coming.map((entry) => entry.userId));
  // In de praesidiumgroep ging de vraag enkel naar wie bezig was: de rest hoeft hier niet te staan.
  const waiting = members.filter(
    (member) =>
      member.userId !== request.fromId &&
      !comingIds.has(member.userId) &&
      (group?.kind !== 'praesidium' || member.studying || member.paused),
  );

  return (
    <HeadScroll
      head={<YellowHead title={t('Pauze', 'Break')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      <Card>
        <WhoRow
          people={mine ? [] : [{ name: request.fromName, fullName: request.fromFullName }]}
          style={styles.hero}
          inset={asker ? 56 + SPACING.md : 0}
        >
          {asker ? <MemberAvatar member={asker} size={56} ring={false} /> : null}
          <View style={styles.flex}>
            <Text style={styles.title}>
              {mine ? t('Je vroeg om pauze', 'You asked for a break') : t(`${request.fromName} vraagt om pauze`, `${request.fromName} asks for a break`)}
            </Text>
            <Text style={styles.line}>
              {t(`Om ${formatTime(request.at, LANG)} in ${request.groupName}`, `At ${formatTime(request.at, LANG)} in ${request.groupName}`)}
            </Text>
            <Text style={styles.hint}>
              {open
                ? t(`Nog ${minutesLeft} min om te antwoorden.`, `${minutesLeft} min left to reply.`)
                : t('Deze pauze is voorbij.', 'This break is over.')}
            </Text>
          </View>
        </WhoRow>
      </Card>

      {open && !mine ? (
        coming ? (
          <View style={styles.coming}>
            <View style={styles.comingLine}>
              <Check color={COLORS.okInk} size={18} />
              <Text style={styles.comingText}>
                {t(`${request.fromName} weet dat je eraan komt.`, `${request.fromName} knows you are coming.`)}
              </Text>
            </View>
            <Button label={t('Toch niet', 'Not after all')} variant="ghost" busy={busy} onPress={() => void reply(request.id, false)} />
          </View>
        ) : (
          <Button label={t('Ik kom eraan!', "I'm coming!")} busy={busy} onPress={() => void reply(request.id, true)} />
        )
      ) : null}

      <SectionHeading>
        {t(`Komen eraan (${request.coming.length})`, `Coming (${request.coming.length})`)}
      </SectionHeading>
      {request.coming.length === 0 ? (
        <Text style={styles.hint}>{t('Nog niemand.', 'Nobody yet.')}</Text>
      ) : (
        <CardList>
          {request.coming.map((entry) => (
            <PersonRow
              key={entry.userId}
              member={memberOf.get(entry.userId)}
              name={entry.userId === viewerId ? t('Jij', 'You') : entry.name}
              fullName={entry.userId === viewerId ? null : entry.fullName}
              detail={t(`om ${formatTime(entry.at, LANG)}`, `at ${formatTime(entry.at, LANG)}`)}
              done
            />
          ))}
        </CardList>
      )}

      {waiting.length > 0 ? (
        <>
          <SectionHeading>{t('Nog niet geantwoord', 'No reply yet')}</SectionHeading>
          <CardList>
            {waiting.map((member) => (
              <PersonRow
                key={member.userId}
                member={member}
                name={member.isYou ? t('Jij', 'You') : member.name}
                detail={member.studying ? t('nu bezig', 'studying now') : member.paused ? t('pauze', 'on a break') : null}
              />
            ))}
          </CardList>
        </>
      ) : null}
    </HeadScroll>
  );
}

function PersonRow({
  member,
  name,
  fullName,
  detail,
  done = false,
}: {
  member: AppStudyMemberState | undefined;
  name: string;
  fullName?: string | null;
  detail: string | null;
  done?: boolean;
}) {
  return (
    <WhoRow people={[{ name, fullName }]} containerStyle={styles.person} style={styles.row} inset={40 + SPACING.md}>
      {member ? <MemberAvatar member={member} size={40} ring={false} /> : <View style={styles.blank} />}
      <View style={styles.flex}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        {detail ? <Text style={styles.hint}>{detail}</Text> : null}
      </View>
      {done ? <Check color={COLORS.okInk} size={20} accessibilityLabel={t('Komt eraan', 'Coming')} /> : null}
    </WhoRow>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, paddingTop: SPACING.xl, gap: SPACING.lg },
  hero: { gap: SPACING.md },
  flex: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONTS.semibold, fontSize: 18, color: COLORS.ink },
  line: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  coming: { gap: SPACING.sm },
  comingLine: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  comingText: { ...TYPE.body, color: COLORS.ink, flex: 1 },
  person: { paddingVertical: SPACING.sm },
  row: { gap: SPACING.md, minHeight: 44 },
  name: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  blank: { width: 40, height: 40, borderRadius: 14, backgroundColor: COLORS.wash },
});
