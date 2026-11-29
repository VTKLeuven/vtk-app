import { useLocalSearchParams } from 'expo-router';

import { Share2, UserMinus } from 'lucide-react-native';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type { AppStudyGroup, AppStudyMemberState } from '../../api/contract';
import {
  fetchStudyOverview,
  leaveStudyGroup,
  updateStudyGroup,
} from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { GlassButton } from '../../components/glass/GlassButton';
import { GlassScroll } from '../../components/head';
import { Skyline, relativeBuildings } from '../../components/Skyline';
import { Button, Card, CardList, ErrorState, Loading, Section } from '../../components/ui';
import { formatSpan } from '../../format';
import { useTabRouter } from '../../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { groupErrorText } from './nieuw';
import { t } from '../../i18n';

/**
 * Eén blokgroep: de code, de leden, het doel.
 *
 * De skyline bovenaan is de groep zelf: elk lid een gebouw, hoog naar wat het deze
 * week zat, met licht achter de ramen bij wie nu bezig is. Dat zegt in één beeld
 * wat de lijst eronder in cijfers herhaalt, en het is meteen de reden dat de
 * cijfers niet bovenaan hoeven te staan.
 *
 * In Glas (eind november 2026) staat delen als ronde knop in de balk, en is het
 * gekozen doel navy zoals alles wat gekozen is; tot dan was het geel.
 */

/** De hoogte van het skylinepaneel; bepaalt hoeveel verdiepingen er passen. */
const SKYLINE_HEIGHT = 132;

/** De doelen die je kan kiezen. Een vrij getal invullen levert niets extra op. */
const GOALS: { label: string; minutes: number | null }[] = [
  { label: t('Geen doel', 'No goal'), minutes: null },
  { label: '20u', minutes: 20 * 60 },
  { label: '40u', minutes: 40 * 60 },
  { label: '60u', minutes: 60 * 60 },
  { label: '100u', minutes: 100 * 60 },
];

export default function StudiegroepScreen() {
  const router = useTabRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [busy, setBusy] = useState(false);

  const resource = useResource('studeren', () => fetchStudyOverview(), 'detail');
  const group = resource.data?.groups.find((item) => item.id === id) ?? null;

  const share = async () => {
    if (!group) return;
    await Share.share({
      message: t(
        `Kom blokken met ${group.name}. Open de VTK-app, tab Studies, en gebruik code ${group.code}.`,
        `Come study with ${group.name}. Open the VTK app, Studies tab, and use code ${group.code}.`,
      ),
    });
  };

  const setGoal = async (minutes: number | null) => {
    if (!group) return;
    setBusy(true);
    try {
      await updateStudyGroup(group.id, { weeklyGoalMinutes: minutes });
      await resource.reload();
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), groupErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  const remove = (member: AppStudyMemberState) => {
    if (!group) return;
    Alert.alert(
      t(`${member.name} verwijderen`, `Remove ${member.name}`),
      t(
        `${member.name} verdwijnt uit ${group.name} en ziet jullie tijden niet meer. De gestudeerde tijd zelf blijft van ${member.name}.`,
        `${member.name} is removed from ${group.name} and no longer sees your times. The studied time itself stays with ${member.name}.`,
      ),
      [
        { text: t('Laten staan', 'Keep'), style: 'cancel' },
        {
          text: t('Verwijderen', 'Remove'),
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveStudyGroup(group.id, member.userId);
              await resource.reload();
            } catch (error) {
              Alert.alert(t('Dat lukte niet', 'That did not work'), groupErrorText(error));
            }
          },
        },
      ],
    );
  };

  const leave = () => {
    if (!group) return;
    const last = group.memberCount === 1;
    Alert.alert(
      last ? t(`${group.name} verwijderen`, `Delete ${group.name}`) : t(`Uit ${group.name} stappen`, `Leave ${group.name}`),
      last
        ? t('Je bent het laatste lid, dus de groep verdwijnt en de code werkt niet meer. Je eigen studietijd blijft gewoon staan.', 'You are the last member, so the group disappears and the code stops working. Your own study time stays.')
        : t('Je verdwijnt uit de lijst en ziet hun tijden niet meer. Je eigen studietijd blijft gewoon staan, en met de code kan je later terugkomen.', 'You disappear from the list and no longer see their times. Your own study time stays, and you can come back later with the code.'),
      [
        { text: t('Blijven', 'Stay'), style: 'cancel' },
        {
          text: last ? t('Verwijderen', 'Remove') : t('Eruit stappen', 'Leave'),
          style: 'destructive',
          onPress: async () => {
            try {
              await leaveStudyGroup(group.id);
              router.back();
            } catch (error) {
              Alert.alert(t('Dat lukte niet', 'That did not work'), groupErrorText(error));
            }
          },
        },
      ],
    );
  };

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (resource.loading && !resource.data) {
    return (
      <GlassScroll title="">
        <Loading label={t('Groep ophalen', 'Loading group')} />
      </GlassScroll>
    );
  }
  if (!group) {
    return (
      <GlassScroll title={t('Blokgroep', 'Study group')}>
        <ErrorState
          message={resource.data ? t('Deze groep bestaat niet meer.', 'This group no longer exists.') : messageFor(resource.error)}
          onRetry={() => void resource.refresh()}
        />
      </GlassScroll>
    );
  }

  return (
    <GlassScroll
      title={group.name}
      kicker={t('Blokgroep', 'Study group')}
      subtitle={t(
        `${group.memberCount} ${group.memberCount === 1 ? 'lid' : 'leden'}`,
        `${group.memberCount} ${group.memberCount === 1 ? 'member' : 'members'}`,
      )}
      right={<GlassButton icon={Share2} accessibilityLabel={t('Code delen', 'Share code')} onPress={() => void share()} />}
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      contentContainerStyle={styles.content}
    >
      <Skyline buildings={skylineOf(group)} height={SKYLINE_HEIGHT} moon />

      <Section title={t('Code om te delen', 'Code to share')}>
        <Card>
          <Text style={styles.code}>{group.code}</Text>
          <Text style={styles.hint}>
            {t('Wie deze code heeft, kan erbij. Deel ze dus alleen met wie je erbij wil.', 'Anyone with this code can join. So only share it with people you want in the group.')}
          </Text>
          <Button label={t('Code doorsturen', 'Send code')} variant="ghost" onPress={() => void share()} />
        </Card>
      </Section>

      <Section title={t('Samen deze week', 'Together this week')}>
        <Card>
          <Text style={styles.big}>
            {formatSpan(group.weekSeconds)}
            {group.weeklyGoalMinutes ? t(` van de ${formatSpan(group.weeklyGoalMinutes * 60)}`, ` of ${formatSpan(group.weeklyGoalMinutes * 60)}`) : ''}
          </Text>
          {group.isOwner ? (
            <>
              <Text style={styles.hint}>
                {t(
                  'Een groepsdoel maakt het samenwerken in plaats van enkel wedijveren; ook wie onderaan staat, telt mee.',
                  'A group goal turns it into working together instead of only competing; whoever is at the bottom counts too.',
                )}
              </Text>
              <View style={styles.goals}>
                {GOALS.map((goal) => {
                  const active = (group.weeklyGoalMinutes ?? null) === goal.minutes;
                  return (
                    <Pressable
                      key={goal.label}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active, disabled: busy }}
                      accessibilityLabel={goal.label}
                      disabled={busy}
                      onPress={() => void setGoal(goal.minutes)}
                      style={({ pressed }) => [styles.goal, active && styles.goalOn, pressed && styles.pressed]}
                    >
                      <Text style={[styles.goalText, active && styles.goalTextOn]}>
                        {goal.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : (
            <Text style={styles.hint}>
              {t('Alleen wie de groep maakte, kan het doel wijzigen.', 'Only the person who created the group can change the goal.')}
            </Text>
          )}
        </Card>
      </Section>

      <Section title={t('Leden', 'Members')}>
        <CardList>
          {group.members.map((member) => (
            <View key={member.userId} style={styles.member}>
              <View style={styles.memberText}>
                <Text style={styles.memberName} numberOfLines={1}>
                  {member.isYou ? t(`${member.name} (jij)`, `${member.name} (you)`) : member.name}
                </Text>
                <Text style={styles.memberSub}>
                  {member.studying
                    ? t(`Nu bezig, ${formatSpan(member.liveSeconds ?? 0)}`, `Studying now, ${formatSpan(member.liveSeconds ?? 0)}`)
                    : t(`${formatSpan(member.weekSeconds)} deze week`, `${formatSpan(member.weekSeconds)} this week`)}
                </Text>
              </View>
              {group.isOwner && !member.isYou ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(`Verwijderen: ${member.name}`, `Remove: ${member.name}`)}
                  onPress={() => remove(member)}
                  hitSlop={8}
                  style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
                >
                  <UserMinus color={COLORS.muted} size={18} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </CardList>
      </Section>

      <Button
        label={group.memberCount === 1 ? t('Groep verwijderen', 'Delete group') : t('Uit deze groep stappen', 'Leave this group')}
        variant="ghost"
        onPress={leave}
      />
    </GlassScroll>
  );
}

/** Elk lid een gebouw, hoog naar wat het deze week zat. */
function skylineOf(group: AppStudyGroup) {
  return relativeBuildings(
    group.members.slice(0, 8).map((member) => ({
      key: member.userId,
      seconds: member.weekSeconds,
      active: member.studying,
    })),
    SKYLINE_HEIGHT,
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  hint: { ...TYPE.footnote, color: COLORS.muted },
  big: { ...TYPE.title3, color: COLORS.ink },
  code: {
    ...TYPE.largeTitle,
    color: COLORS.ink,
    letterSpacing: 6,
    fontVariant: ['tabular-nums'],
  },

  goals: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginTop: SPACING.xs },
  // Een doel als chip: een navy waas, en navy met wit wanneer het gekozen is.
  goal: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  goalOn: { backgroundColor: COLORS.selected },
  goalText: { ...TYPE.subhead, color: COLORS.strong },
  goalTextOn: { color: COLORS.onSelected, fontFamily: FONTS.semibold },

  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 48,
    paddingVertical: 10,
  },
  memberText: { flex: 1, minWidth: 0, gap: 1 },
  memberName: { ...TYPE.bodyText, color: COLORS.ink },
  memberSub: { ...TYPE.subhead, color: COLORS.muted },
  remove: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
