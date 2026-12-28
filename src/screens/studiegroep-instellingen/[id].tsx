import { useLocalSearchParams } from 'expo-router';

import { LogOut, Share2 } from 'lucide-react-native';
import { useState } from 'react';
import {
  Alert,
  Keyboard,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  leaveStudyGroup,
  updateStudyGroup,
} from '../../api/endpoints';
import { messageFor } from '../../api/useResource';
import { useStudyOverview } from '../../blokken/keepAlive';
import { HeadButton, PageHead } from '../../components/PageHead';
import { isAutomaticGroup, shareGroupCode } from '../../components/studies/BlokGroep';
import { Button, Card, ErrorState, Loading, SectionHeading } from '../../components/ui';
import { formatSpan } from '../../format';
import { useTabRouter } from '../../navigation';
import { useApp } from '../../state/app';
import { COLORS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { groupErrorText } from '../studiegroep/nieuw';
import { HeadScroll } from '../../components/HeadScroll';
import { t } from '../../i18n';

/**
 * De instellingen van een blokgroep: de code, de naam, het doel en eruit stappen. De leden staan
 * enkel in de ranglijst op het scherm van de groep zelf (`studiegroep/[id].tsx`), dat
 * dit opent; daar haalt wie de groep maakte iemand eruit met lang drukken.
 */

/** Zoveel uur per lid per week geven de voorstellen; de groep kiest er een, of vult zelf een getal in. */
const PER_MEMBER = [5, 10, 20];
/** Dezelfde grens als op de site (`appStudyGroupUpdateSchema`). */
const MAX_GOAL_HOURS = Math.floor(1_000_000 / 60);

/**
 * De voorstellen groeien mee met de groep (december 2026): 100 uur was voor de
 * praesidiumgroep van 79 mensen geen doel. Afgerond op 10 uur, en minstens 10.
 */
function goalOptions(memberCount: number, current: number | null): { label: string; minutes: number | null }[] {
  const hours = [...new Set(PER_MEMBER.map((each) => Math.max(10, Math.round((each * Math.max(1, memberCount)) / 10) * 10)))];
  const options = [{ label: t('Geen doel', 'No goal'), minutes: null as number | null }, ...hours.map((hour) => ({ label: `${hour}u`, minutes: hour * 60 }))];
  // Een doel dat iemand zelf invulde, blijft als pil staan.
  if (current && !options.some((option) => option.minutes === current)) options.push({ label: formatSpan(current * 60), minutes: current });
  return options;
}

export default function StudiegroepInstellingenScreen() {
  const router = useTabRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [busy, setBusy] = useState(false);
  const [custom, setCustom] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);

  const { viewer } = useApp();
  const resource = useStudyOverview(viewer?.id);
  const group = resource.data?.groups.find((item) => item.id === id) ?? null;
  const [draftName, setDraftName] = useState<string | null>(null);
  const name = draftName ?? group?.name ?? '';

  const trimmedName = name.trim().replace(/\s+/g, ' ');
  const canSaveName = Boolean(group) && !busy && trimmedName.length >= 2 && trimmedName !== group?.name;

  const share = async () => {
    if (!group) return;
    await shareGroupCode(group);
  };

  const saveName = async () => {
    if (!group || !canSaveName) return;
    Keyboard.dismiss();
    setBusy(true);
    setSavingName(true);
    try {
      await updateStudyGroup(group.id, { name: trimmedName });
      await resource.reload();
      setDraftName(null);
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), groupErrorText(error));
    } finally {
      setSavingName(false);
      setBusy(false);
    }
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

  const leave = () => {
    if (!group) return;
    if (group.kind === 'praesidium') {
      Alert.alert(
        t(`Uit ${group.name} stappen`, `Leave ${group.name}`),
        t(
          'Je verdwijnt uit de lijst en uit het gemiddelde van je post, en je ziet hun tijden niet meer. Je eigen studietijd blijft staan, en onder Blokken kan je later terugkomen.',
          'You disappear from the list and from the average of your post, and no longer see their times. Your own study time stays, and you can come back later under Study.',
        ),
        [
          { text: t('Blijven', 'Stay'), style: 'cancel' },
          {
            text: t('Eruit stappen', 'Leave'),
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
      return;
    }
    if (group.kind === 'allFriends') {
      Alert.alert(
        t('Niet meer samen blokken met al je vrienden', 'Stop studying with all your friends'),
        t(
          'Je ziet hier hun studietijd niet meer, en je vrienden zien de jouwe niet in hun groep. Jullie blijven vrienden, en je andere groepen veranderen niet. Onder Blokken kan je later terugkomen.',
          'You no longer see their study time here, and your friends no longer see yours in their group. You stay friends, and your other groups do not change. You can come back later under Study.',
        ),
        [
          { text: t('Blijven', 'Stay'), style: 'cancel' },
          {
            text: t('Eruit stappen', 'Leave'),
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
      return;
    }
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

  if (resource.loading && !resource.data) return <Loading label={t('Groep ophalen', 'Loading group')} />;
  if (!group) {
    return (
      <>
        <PageHead title={t('Blokgroep', 'Study group')} />
        <ErrorState
          message={resource.data ? t('Deze groep bestaat niet meer.', 'This group no longer exists.') : messageFor(resource.error)}
          onRetry={() => void resource.refresh()}
        />
      </>
    );
  }

  const praesidium = group.kind === 'praesidium';
  // Het praesidium en al je vrienden: daar zit je vanzelf in, zonder code, naam of doel om te kiezen.
  const automatic = isAutomaticGroup(group);

  return (
    <>
      <HeadScroll head={<PageHead
        title={group.name}
        kicker={t('Instellingen', 'Settings')}
        subtitle={`${group.memberCount} ${group.memberCount === 1 ? t('lid', 'member') : t('leden', 'members')}`}
        right={
          <>
            {automatic ? null : (
              <HeadButton accessibilityLabel={t('Code delen', 'Share code')} onPress={() => void share()}>
                <Share2 color={COLORS.ink} size={21} />
              </HeadButton>
            )}
            <HeadButton
              accessibilityLabel={group.memberCount === 1 && !automatic ? t('Groep verwijderen', 'Delete group') : t('Uit deze groep stappen', 'Leave this group')}
              onPress={leave}
            >
              <LogOut color={COLORS.ink} size={21} />
            </HeadButton>
          </>
        }
      />}
        style={styles.root}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={resource.refreshing}
            onRefresh={() => void resource.refresh()}
          />
        }
      >
        {praesidium ? (
          <View style={styles.part}>
            <SectionHeading>{t('Het praesidium', 'The praesidium')}</SectionHeading>
            <Card>
              <Text style={styles.hint}>
                {t(
                  'Iedereen op een post van dit werkingsjaar zit hier vanzelf in, zonder code. In de groep zie je de competitie per persoon en per post, per week en per maand.',
                  'Everyone on a post this year is in here automatically, without a code. In the group you see the competition per person and per post, by week and by month.',
                )}
              </Text>
            </Card>
          </View>
        ) : group.kind === 'allFriends' ? (
          <View style={styles.part}>
            <SectionHeading>{t('Al je vrienden', 'All your friends')}</SectionHeading>
            <Card>
              <Text style={styles.hint}>
                {t(
                  'Wie je als vriend toevoegt, staat hier vanzelf in, zonder code. Je vrienden zien in hun groep hun eigen vrienden, dus deze groep is voor iedereen anders. Daarom kan je hier geen pauze vragen of een doel zetten; maak daarvoor een gewone groep.',
                  'Everyone you add as a friend is in here automatically, without a code. Your friends see their own friends in their group, so this group is different for everyone. That is why you cannot suggest a break or set a goal here; create a regular group for that.',
                )}
              </Text>
              <Button label={t('Vrienden toevoegen', 'Add friends')} variant="ghost" onPress={() => router.push('/vrienden')} />
            </Card>
          </View>
        ) : (
          <View style={styles.part}>
            <SectionHeading>{t('Code om te delen', 'Code to share')}</SectionHeading>
            <Card>
              <Text style={styles.code}>{group.code}</Text>
              <Text style={styles.hint}>
                {t('Wie deze code heeft, kan erbij. Deel ze dus alleen met wie je erbij wil.', 'Anyone with this code can join. So only share it with people you want in the group.')}
              </Text>
              <Button label={t('Code doorsturen', 'Send code')} variant="ghost" onPress={() => void share()} />
            </Card>
          </View>
        )}

        {group.isOwner && !praesidium ? (
          <View style={styles.part}>
            <SectionHeading>{t('Naam', 'Name')}</SectionHeading>
            <Card>
              <TextInput
                value={name}
                onChangeText={setDraftName}
                placeholder={t('Blokgroep Arenberg', 'Study group Arenberg')}
                placeholderTextColor={COLORS.muted}
                accessibilityLabel={t('Naam van de groep', 'Group name')}
                maxLength={40}
                returnKeyType="done"
                onSubmitEditing={() => void saveName()}
                editable={!busy}
                style={styles.input}
              />
              <Button
                label={t('Naam opslaan', 'Save name')}
                busy={savingName}
                disabled={!canSaveName}
                variant={canSaveName ? 'primary' : 'ghost'}
                onPress={() => void saveName()}
              />
            </Card>
          </View>
        ) : null}

        <View style={styles.part}>
          <SectionHeading>{t('Samen deze week', 'Together this week')}</SectionHeading>
          <Card>
            <Text style={styles.big}>
              {formatSpan(group.weekSeconds)}
              {group.weeklyGoalMinutes ? t(` van de ${formatSpan(group.weeklyGoalMinutes * 60)}`, ` of ${formatSpan(group.weeklyGoalMinutes * 60)}`) : ''}
            </Text>
            {group.isOwner ? (
              <>
                <Text style={styles.hint}>
                  {t('Een doel voor de hele groep samen. Ook wie onderaan staat, telt mee.', 'A goal for the whole group together. Everyone counts, also at the bottom.')}
                </Text>
                <View style={styles.goals}>
                  {goalOptions(group.memberCount, group.weeklyGoalMinutes ?? null).map((goal) => {
                    const active = (group.weeklyGoalMinutes ?? null) === goal.minutes;
                    return (
                      <Pressable
                        key={goal.label}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={goal.label}
                        disabled={busy}
                        onPress={() => void setGoal(goal.minutes)}
                        style={[styles.goal, active && styles.goalOn]}
                      >
                        <Text style={[styles.goalText, active && styles.goalTextOn]}>
                          {goal.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: custom !== null }}
                    disabled={busy}
                    onPress={() => setCustom((current) => (current === null ? '' : null))}
                    style={[styles.goal, custom !== null && styles.goalOn]}
                  >
                    <Text style={[styles.goalText, custom !== null && styles.goalTextOn]}>{t('Zelf kiezen', 'Custom')}</Text>
                  </Pressable>
                </View>
                {custom !== null ? (
                  <View style={styles.customRow}>
                    <TextInput
                      value={custom}
                      onChangeText={(value) => setCustom(value.replace(/[^0-9]/g, ''))}
                      placeholder={t('Aantal uur', 'Number of hours')}
                      placeholderTextColor={COLORS.muted}
                      keyboardType="number-pad"
                      maxLength={5}
                      accessibilityLabel={t('Groepsdoel in uren per week', 'Group goal in hours a week')}
                      style={[styles.input, styles.goalInput]}
                    />
                    <Text style={styles.unit}>{t('uur per week', 'hours a week')}</Text>
                    <Button
                      label={t('Bewaren', 'Save')}
                      busy={busy}
                      variant={Number(custom) > 0 ? 'primary' : 'ghost'}
                      onPress={() => {
                        const hours = Math.min(MAX_GOAL_HOURS, Number(custom));
                        if (!hours) return;
                        void setGoal(hours * 60).then(() => setCustom(null));
                      }}
                    />
                  </View>
                ) : null}
              </>
            ) : automatic ? null : (
              <Text style={styles.hint}>
                {t('Alleen wie de groep maakte, kan het doel wijzigen.', 'Only the person who created the group can change the goal.')}
              </Text>
            )}
          </Card>
        </View>

        {group.isOwner && !praesidium && group.memberCount > 1 ? (
          <Text style={styles.hint}>
            {t(
              'Iemand uit de groep halen? Hou zijn naam lang ingedrukt in de ranglijst van de groep.',
              'Want to remove someone? Press and hold their name in the group leaderboard.',
            )}
          </Text>
        ) : null}
      </HeadScroll>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg, paddingBottom: SPACING.xxl },
  part: { gap: SPACING.sm },
  hint: { ...TYPE.small, color: COLORS.muted },
  big: { ...TYPE.sectionTitle, color: COLORS.ink },
  code: {
    ...TYPE.pageTitle,
    color: COLORS.ink,
    letterSpacing: 6,
    marginBottom: SPACING.sm,
  },
  input: {
    ...TYPE.body,
    color: COLORS.ink,
    backgroundColor: COLORS.paper2,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
  },

  goals: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginTop: SPACING.md },
  goal: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.line2,
  },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.md },
  goalInput: { width: 96 },
  unit: { ...TYPE.body, flex: 1, color: COLORS.body },
  goalOn: { backgroundColor: COLORS.yellow, borderColor: COLORS.yellow },
  goalText: { ...TYPE.small, color: COLORS.body },
  goalTextOn: { color: COLORS.onYellow, fontFamily: TYPE.cardTitle.fontFamily },

  pressed: { opacity: 0.6 },
});
