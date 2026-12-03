import { useFocusEffect, useLocalSearchParams } from 'expo-router';

import { ChevronRight, Settings2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, RefreshControl, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { fetchStudyOverview, rejoinPraesidiumGroup } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { isNight } from '../../blokken/daylight';
import { HeadScroll } from '../../components/HeadScroll';
import { YellowHead, YellowHeadButton } from '../../components/YellowHead';
import { Island, ProgressBar } from '../../components/studies/blokArt';
import { askForBreak, NudgeSheet } from '../../components/studies/BlokBerichten';
import { GroupBoard, GroupSheet, NowStudying, rememberGroup, shareGroupCode } from '../../components/studies/BlokGroep';
import { lockRequired } from '../../components/studies/BlokSlot';
import { Button, Card, CardList, ErrorState, Loading, StaleNotice } from '../../components/ui';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { COLORS, FONTS, HEAD, SPACING, TYPE } from '../../theme/tokens';

/** Hoe vaak de lijst ververst terwijl ze openstaat. */
const REFRESH_MS = 45_000;
/** Zoveel percelen passen nog leesbaar op een telefoon; wie bezig is, staat vooraan in de lijst. */
const MAX_PLOTS = 24;

/**
 * Je blokgroep (december 2026; tot dan stond dit onder de teller op Blokken): het
 * eiland van de groep nu, wat jullie samen deden, wie er zit, berichten, de
 * ranglijst, en onderaan de code, het doel, de leden en je andere groepen. Alles wat
 * een groep kan, moet van hier zichtbaar zijn; een tweede ingang (de titel, de ronde
 * knop) mag, maar is nooit de enige.
 */
export default function StudiegroepScreen() {
  const router = useTabRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const [id, setId] = useState(params.id);
  const [asking, setAsking] = useState(false);
  const [sheet, setSheet] = useState<'groups' | 'nudge' | null>(null);

  const resource = useResource('studeren', () => fetchStudyOverview(), 'detail');
  const { reload } = resource;
  // De cache kan ouder zijn dan een pas gemaakte groep: pas na een ophaling weten we of ze weg is.
  const [checked, setChecked] = useState(false);
  const overview = resource.data;
  const group = overview?.groups.find((item) => item.id === id) ?? null;

  useFocusEffect(
    useCallback(() => {
      void reload().then(() => setChecked(true));
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') void reload();
      }, REFRESH_MS);
      return () => clearInterval(timer);
    }, [reload]),
  );

  // Uit de groep gestapt in de instellingen: dan is er hier niets meer te zien.
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (group) {
      seen.current = group.id;
      rememberGroup(group.id);
    } else if (overview && seen.current === id) {
      seen.current = null;
      router.back();
    }
  }, [group, overview, id, router]);

  if (!group || !overview) {
    return (
      <>
        <YellowHead title={t('Blokgroep', 'Study group')} back />
        {resource.loading || !checked ? (
          <Loading label={t('Groep ophalen', 'Loading group')} />
        ) : (
          <ErrorState
            message={overview ? t('Deze groep bestaat niet meer.', 'This group no longer exists.') : messageFor(resource.error)}
            onRetry={() => void resource.refresh()}
          />
        )}
      </>
    );
  }

  const night = isNight();
  const goal = (group.weeklyGoalMinutes ?? 0) * 60;

  return (
    <>
      <HeadScroll
        head={
          <YellowHead
            title={group.name}
            back
            onTitlePress={() => setSheet('groups')}
            right={
              <YellowHeadButton
                label={t(`Instellingen van ${group.name}`, `Settings of ${group.name}`)}
                onPress={() => router.push(`/studiegroep-instellingen/${group.id}`)}
              >
                <Settings2 color={HEAD.onButton} size={19} />
              </YellowHeadButton>
            }
          />
        }
        style={styles.root}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />
        }
      >
        {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

        <View style={[styles.island, night && styles.islandNight]}>
          <Island
            plots={group.members
              .slice(0, MAX_PLOTS)
              .filter((member) => member.building)
              .map((member) => ({ key: member.userId, building: member.building!, progress: 0.6 }))}
            look={{ theme: overview.theme ?? 'gewoon', night }}
            size={Math.min(group.memberCount, MAX_PLOTS)}
            width={Math.min(width - SPACING.lg * 4, 260)}
            label={t(`${group.liveCount} van de ${group.memberCount} leden bouwen nu`, `${group.liveCount} of ${group.memberCount} members are building now`)}
          />
        </View>

        <Card>
          <Text style={styles.label}>{t('Samen deze week', 'Together this week')}</Text>
          <View style={styles.goalLine}>
            <Text style={styles.total}>{formatSpan(group.weekSeconds)}</Text>
            {goal > 0 ? <Text style={styles.goalText}>{t(`van de ${formatSpan(goal)}`, `of ${formatSpan(goal)}`)}</Text> : null}
          </View>
          {goal > 0 ? (
            <>
              <ProgressBar share={group.weekSeconds / goal} />
              <Text style={styles.hint}>
                {group.weekSeconds >= goal
                  ? t('Gehaald. Iedereen heeft eraan meegedaan.', 'Reached. Everyone contributed.')
                  : t(`Nog ${formatSpan(goal - group.weekSeconds)} te gaan.`, `${formatSpan(goal - group.weekSeconds)} to go.`)}
              </Text>
            </>
          ) : null}
        </Card>

        <NowStudying key={`nu-${group.id}`} group={group} />

        {group.memberCount > 1 ? (
          <View style={styles.buttons}>
            {overview.session && !overview.session.paused ? (
              <View style={styles.flex}>
                <Button
                  label={t('Vraag pauze', 'Suggest a break')}
                  variant="ghost"
                  busy={asking}
                  onPress={() => {
                    setAsking(true);
                    void askForBreak(group).finally(() => setAsking(false));
                  }}
                />
              </View>
            ) : null}
            <View style={styles.flex}>
              <Button label={t('Stuur een bericht', 'Send a message')} variant="ghost" onPress={() => setSheet('nudge')} />
            </View>
          </View>
        ) : null}

        <GroupBoard key={group.id} group={group} period={overview.period ?? null} />
        {lockRequired(overview) ? (
          <Text style={styles.hint}>
            {t('In de ranglijst telt enkel tijd met je andere apps op slot.', 'Only time with your other apps locked counts on the leaderboard.')}
          </Text>
        ) : null}

        <CardList>
          {group.kind === 'praesidium' ? null : (
            <Row title={t('Code delen', 'Share code')} value={group.code} onPress={() => void shareGroupCode(group)} />
          )}
          {group.isOwner ? (
            <Row
              title={t('Groepsdoel', 'Group goal')}
              value={goal > 0 ? formatSpan(goal) : t('Geen', 'None')}
              onPress={() => router.push(`/studiegroep-instellingen/${group.id}`)}
            />
          ) : null}
          <Row
            title={t('Leden en instellingen', 'Members and settings')}
            value={String(group.memberCount)}
            onPress={() => router.push(`/studiegroep-instellingen/${group.id}`)}
          />
          <Row title={t('Andere groep', 'Another group')} value={String(overview.groups.length)} onPress={() => setSheet('groups')} />
        </CardList>
      </HeadScroll>

      {sheet === 'groups' ? (
        <GroupSheet
          groups={overview.groups}
          activeId={group.id}
          onPick={(next) => {
            setId(next);
            setSheet(null);
          }}
          onNew={() => {
            setSheet(null);
            router.push('/studiegroep/nieuw');
          }}
          onRejoin={
            overview.praesidiumGroup === 'left'
              ? () => {
                  setSheet(null);
                  rejoinPraesidiumGroup()
                    .then(() => reload())
                    .catch((error: unknown) =>
                      Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null)),
                    );
                }
              : undefined
          }
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === 'nudge' ? (
        <NudgeSheet
          group={group}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </>
  );
}

function Row({ title, value, onPress }: { title: string; value: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text style={styles.rowTitle}>{title}</Text>
      <Text style={styles.rowValue}>{value}</Text>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, paddingTop: SPACING.xl, gap: SPACING.lg },
  label: { ...TYPE.cardTitle, color: COLORS.ink },
  goalLine: { flexDirection: 'row', alignItems: 'baseline', gap: SPACING.sm, marginBottom: SPACING.xs },
  flex: { flex: 1 },
  buttons: { flexDirection: 'row', gap: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 56 },
  rowTitle: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  rowValue: { ...TYPE.body, color: COLORS.body },
  pressed: { opacity: 0.6 },
  total: { fontFamily: FONTS.bold, fontSize: 30, letterSpacing: -1, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  goalText: { ...TYPE.small, fontSize: 14, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted, marginTop: SPACING.xs },
  island: { alignItems: 'center', padding: SPACING.lg, borderRadius: 26, backgroundColor: COLORS.paper2 },
  islandNight: { backgroundColor: COLORS.band },
});
