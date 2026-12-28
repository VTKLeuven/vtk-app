import { useLocalSearchParams } from 'expo-router';
import { LockKeyhole } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Modal, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppStudyMemberState, AppStudyMemberStats } from '../../api/contract';
import { fetchStudyMemberStats } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { useStudyOverview } from '../../blokken/keepAlive';
import { HeadScroll } from '../../components/HeadScroll';
import { YellowHead } from '../../components/YellowHead';
import { MemberAvatar, Segments } from '../../components/studies/blokArt';
import { MemberExams } from '../../components/studies/BlokExamens';
import { BarCard, RowsCard } from '../../components/studies/BlokGrafiek';
import { PeriodPager, PeriodStepper, rangeText, useOlderMap } from '../../components/studies/BlokPeriode';
import { SittingPieces, Timeline, brussels, clockText } from '../../components/studies/BlokSessies';
import { Button, Card, CardList, ErrorState, Loading, StaleNotice } from '../../components/ui';
import { formatSpan, formatTime } from '../../format';
import { IS_EN, LANG, t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { useApp } from '../../state/app';
import { shortDay } from '../../planning/grid';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { useScreenSize, useWide } from '../../layout';

type Period = AppStudyMemberStats['period'];

const PERIODS: { value: Period; label: string }[] = [
  { value: 'dag', label: t('Dag', 'Day') },
  { value: 'week', label: t('Week', 'Week') },
  { value: 'maand', label: t('Maand', 'Month') },
];
const WEEKDAY = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'UTC', weekday: 'short' });
const count = (value: number, one: string, many: string) => `${value} ${value === 1 ? one : many}`;

/**
 * De cijfers van een groepsgenoot (december 2026), zoals je die van een vriend in
 * YeolPumTa ziet: wanneer begonnen en gestopt, de langste keer, elke keer apart, en
 * welke apps open bleven met het slot erop. De server toont enkel wat ook in de
 * ranglijst van de groep telt, en een verborgen vak blijft verborgen.
 */
export default function StudiegenootScreen() {
  const params = useLocalSearchParams<{ id: string; groep?: string }>();
  const userId = params.id;
  const groupId = params.groep ?? '';
  const [period, setPeriod] = useState<Period>('dag');
  const [back, setBack] = useState(0);
  const { viewer } = useApp();
  const overview = useStudyOverview(viewer?.id).data;
  const router = useTabRouter();
  const group = overview?.groups.find((entry) => entry.id === groupId) ?? null;
  const member = group?.members.find((entry) => entry.userId === userId) ?? null;
  const older = useOlderMap(period);
  // Omlaag trekken ververst de periode in beeld (elke pagina haalt haar eigen op).
  const [nonce, setNonce] = useState(0);
  const name = member?.name ?? t('Groepsgenoot', 'Group member');

  return (
    <HeadScroll
      head={<YellowHead title={name} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={false} tintColor={COLORS.strong} onRefresh={() => setNonce((n) => n + 1)} />}
    >
      {member ? (
        <View style={styles.who}>
          <AvatarZoom member={member} />
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1}>
              {member.name}
            </Text>
            <Text style={[styles.hint, member.studying && styles.live]} numberOfLines={2}>
              {member.paused
                ? t('Neemt pauze', 'On a break')
                : member.studying
                  ? [t('Nu bezig', 'Studying now'), member.subject, member.liveSeconds ? formatSpan(member.liveSeconds) : null]
                      .filter(Boolean)
                      .join(', ')
                  : (member.post ?? t('Nu niet bezig', 'Not studying now'))}
            </Text>
          </View>
        </View>
      ) : null}

      {member && !member.isYou && group ? (
        <Button label={t('Op bezoek', 'Visit')} variant="ghost" onPress={() => router.push(`/bezoek/${userId}?groep=${encodeURIComponent(groupId)}`)} />
      ) : null}

      {/* Zijn examens, zoals de groep ze in de kalender ziet (15 december 2026). */}
      {group ? <MemberExams group={group} userId={userId} /> : null}

      <Segments
        value={period}
        options={PERIODS}
        onChange={(next) => {
          setPeriod(next);
          setBack(0);
        }}
      />
      <PeriodPager
        key={period}
        back={back}
        hasOlder={older.hasOlder}
        onBack={setBack}
        renderPage={(page) => (
          <MemberPage
            groupId={groupId}
            userId={userId}
            period={period}
            back={page}
            nonce={nonce}
            onBack={setBack}
            onOlder={older.report}
          />
        )}
      />
    </HeadScroll>
  );
}

/** Eén periode: het totaal met de pijlen, de cijfers en de apps. Haalt zichzelf op. */
/**
 * De avatar bovenaan; een tik toont hem in het groot (15 december 2026, op vraag van de
 * gebruiker), of het nu een foto, een figuur, een tekening of een avatar uit de winkel is.
 * Een tik ernaast of terug sluit hem.
 */
function AvatarZoom({ member }: { member: AppStudyMemberState }) {
  const [open, setOpen] = useState(false);
  const { width } = useScreenSize();
  const size = Math.min(width - SPACING.xl * 2, 320);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Avatar van ${member.name} in het groot`, `${member.name}'s avatar, enlarged`)}
        hitSlop={6}
        onPress={() => setOpen(true)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <MemberAvatar member={member} size={52} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Sluiten', 'Close')}
          onPress={() => setOpen(false)}
          style={styles.zoom}
        >
          <MemberAvatar member={member} size={size} ring={false} />
          <Text style={styles.zoomName} numberOfLines={1}>
            {member.name}
          </Text>
        </Pressable>
      </Modal>
    </>
  );
}

function MemberPage({
  groupId,
  userId,
  period,
  back,
  nonce,
  onBack,
  onOlder,
}: {
  groupId: string;
  userId: string;
  period: Period;
  back: number;
  nonce: number;
  onBack: (next: number) => void;
  onOlder: (back: number, value: boolean) => void;
}) {
  const resource = useResource(
    'studiegenoot',
    () => fetchStudyMemberStats(groupId, userId, period, back),
    `${groupId}:${userId}:${period}:${back}`,
  );
  const stats = resource.data;
  const { refresh } = resource;
  useEffect(() => {
    if (nonce > 0) void refresh();
  }, [nonce, refresh]);
  const hasOlder = stats?.hasOlder;
  useEffect(() => {
    if (hasOlder !== undefined) onOlder(back, hasOlder);
  }, [back, hasOlder, onOlder]);

  if (!stats) {
    return (
      <>
        <PeriodStepper title="..." line="..." hasOlder={false} back={back} onBack={onBack} />
        {resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Cijfers ophalen', 'Loading statistics')} />
        )}
      </>
    );
  }
  return (
    <>
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      <PeriodStepper title={formatSpan(stats.seconds)} line={rangeText(stats)} hasOlder={stats.hasOlder} back={back} onBack={onBack} />
      {stats.seconds === 0 ? (
        <Text style={styles.hint}>{t('In deze periode nog niets gestudeerd.', 'Nothing studied in this period yet.')}</Text>
      ) : (
        <Details stats={stats} />
      )}
      <AllowedApps stats={stats} />
    </>
  );
}

function Details({ stats }: { stats: AppStudyMemberStats }) {
  const oneDay = stats.period === 'dag';
  const studied = stats.days.filter((day) => day.seconds > 0);
  return (
    <>
      <Card>
        <View style={styles.grid}>
          <Fact label={t('Begonnen om', 'Started at')} value={stats.firstStart ? formatTime(stats.firstStart, LANG) : '-'} />
          <Fact
            label={t('Gestopt om', 'Stopped at')}
            value={stats.lastEnd ? stopText(stats.firstStart, stats.lastEnd) : stats.studying ? t('Nog bezig', 'Still going') : '-'}
          />
          <Fact label={t('Langste stuk zonder pauze', 'Longest stretch without a break')} value={formatSpan(stats.longestSeconds)} />
          <Fact label={t('Gaan zitten', 'Sat down')} value={t(`${stats.sessions} keer`, count(stats.sessions, 'time', 'times'))} />
          <Fact label={t('Gemiddeld per keer', 'Average per session')} value={formatSpan(stats.seconds / Math.max(1, stats.sessions))} />
          <Fact label={t('Met de apps op slot', 'With apps locked')} value={`${Math.round((stats.lockedSeconds / Math.max(1, stats.seconds)) * 100)}%`} />
          {oneDay ? null : (
            <>
              <Fact label={t('Gestudeerd op', 'Studied on')} value={count(studied.length, t('dag', 'day'), t('dagen', 'days'))} />
              <Fact label={t('Gemiddeld per studeerdag', 'Average per study day')} value={formatSpan(stats.seconds / Math.max(1, studied.length))} />
            </>
          )}
        </View>
      </Card>

      {oneDay || stats.period === 'week' ? (
        <Timeline title={t('Wanneer', 'When')} days={stats.days.map((day) => day.date)} sittings={stats.sittings} />
      ) : null}
      {oneDay ? null : (
        <BarCard
          title={t('Per dag', 'Per day')}
          bars={stats.days.map((day) => {
            const number = Number(day.date.slice(8));
            return {
              key: day.date,
              title: shortDay(day.date),
              label:
                stats.period === 'week'
                  ? WEEKDAY.format(new Date(`${day.date}T12:00:00Z`)).replace('.', '').slice(0, IS_EN ? 3 : 2)
                  : number === 1 || number % 7 === 1
                    ? String(number)
                    : undefined,
              seconds: day.seconds,
            };
          })}
        />
      )}
      <BarCard
        title={t('Per uur', 'Per hour')}
        bars={stats.hours.map((seconds, hour) => ({
          key: String(hour),
          title: t(`${hour} tot ${hour + 1} uur`, `${hour}:00 to ${hour + 1}:00`),
          label: hour % 6 === 0 ? t(`${hour}u`, `${hour}h`) : undefined,
          seconds,
        }))}
      />
      <RowsCard
        title={t('Per vak', 'Per course')}
        rows={stats.subjects.map((subject) => ({ label: subject.name ?? t('Zonder of verborgen vak', 'No or hidden course'), seconds: subject.seconds }))}
      />
      {oneDay ? (
        <CardList>
          {[...stats.sittings].reverse().map((sitting) => (
            <View key={sitting.startedAt}>
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle}>
                    {sitting.endedAt
                      ? `${formatTime(sitting.startedAt, LANG)} - ${formatTime(sitting.endedAt, LANG)}`
                      : t(`Sinds ${formatTime(sitting.startedAt, LANG)}`, `Since ${formatTime(sitting.startedAt, LANG)}`)}
                  </Text>
                  {sitting.subject ? (
                    <Text style={styles.hint} numberOfLines={1}>
                      {sitting.subject}
                    </Text>
                  ) : null}
                </View>
                {sitting.locked ? <LockKeyhole color={COLORS.okInk} size={14} accessibilityLabel={t('Met slot', 'Locked')} /> : null}
                <Text style={styles.time}>{formatSpan(sitting.seconds)}</Text>
              </View>
              <SittingPieces sitting={sitting} />
            </View>
          ))}
        </CardList>
      ) : null}
    </>
  );
}

/** Het einde, met "+1" wanneer het na middernacht van de begindag viel. */
function stopText(start: string | null, end: string): string {
  if (!start) return formatTime(end, LANG);
  const from = brussels(start);
  const to = brussels(end);
  if (to.date === from.date) return formatTime(end, LANG);
  const days = Math.round((Date.parse(`${to.date}T12:00:00Z`) - Date.parse(`${from.date}T12:00:00Z`)) / 86_400_000);
  return clockText(to.minutes + days * 1440);
}

function AllowedApps({ stats }: { stats: AppStudyMemberStats }) {
  const apps = stats.allowedApps;
  return (
    <Card>
      <Text style={styles.cardTitle}>{t('Toegelaten apps', 'Allowed apps')}</Text>
      <Text style={styles.body}>
        {!apps
          ? t('Nog nooit met de andere apps op slot gestudeerd.', 'Has never studied with the other apps locked.')
          : apps.count === 0
            ? t('Geen: alles staat op slot.', 'None: everything is locked.')
            : apps.names.length > 0
              ? apps.names.join(', ')
              : t(`${apps.count} ${apps.count === 1 ? 'app' : 'apps'}. Een iPhone zegt niet welke.`, `${count(apps.count, 'app', 'apps')}. An iPhone does not say which.`)}
      </Text>
      <Text style={styles.hint}>{t('Zoals de laatste keer dat het slot aanging.', 'As the last time the lock was turned on.')}</Text>
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={[styles.fact, useWide() && styles.factWide]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.hint}>{label}</Text>
      <Text style={styles.factValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  swipe: { gap: SPACING.lg },
  stale: { opacity: 0.45 },
  flex: { flex: 1, minWidth: 0 },
  who: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  pressed: { opacity: 0.7 },
  // Hetzelfde zwart als de fotoviewer (`PhotoViewer`).
  zoom: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACING.lg, padding: SPACING.xl, backgroundColor: 'rgba(0,0,0,0.94)' },
  zoomName: { fontFamily: FONTS.bold, fontSize: 20, color: COLORS.onDark },
  name: { fontFamily: FONTS.bold, fontSize: 18, color: COLORS.ink },
  live: { color: COLORS.okInk },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink, marginBottom: SPACING.sm },
  body: { ...TYPE.body, color: COLORS.body },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: SPACING.lg },
  // Eerst wat het is, dan het getal (een lid vond het omgekeerd niet vlot lezen). Naar onder
  // uitgelijnd, zodat twee getallen naast elkaar gelijk staan ook als een uitleg twee regels is.
  fact: { width: '50%', paddingRight: SPACING.sm, justifyContent: 'flex-end' },
  // Breed is er plaats voor vier naast elkaar.
  factWide: { width: '25%' },
  factValue: { fontFamily: FONTS.bold, fontSize: 20, letterSpacing: -0.5, color: COLORS.strong },
  hint: { ...TYPE.small, color: COLORS.muted },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 56 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  time: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, fontVariant: ['tabular-nums'] },
});
