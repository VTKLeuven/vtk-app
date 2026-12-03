import { Check, ChevronDown, ChevronLeft, ChevronRight, LockKeyhole } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import type { AppStudyGroup, AppStudyMemberState, AppStudyPeriod } from '../../api/contract';
import { fetchStudyGroupBoard } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { buildingName } from '../../blokken/buildings';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { getPref, setPref } from '../../storage';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { Button, Card, CardList } from '../ui';
import { MemberAvatar, ProgressBar } from './blokArt';
import { rangeText } from './BlokPeriode';

/** De bouwstenen van je blokgroep: de tegel op Blokken en het scherm van de groep. */

const GROUP_PREF = 'blok.group';

/** De groep die je het laatst bekeek, en anders de eerste. */
export function currentGroup(groups: AppStudyGroup[]): AppStudyGroup | null {
  const saved = getPref(GROUP_PREF);
  return groups.find((item) => item.id === saved) ?? groups[0] ?? null;
}

export function rememberGroup(id: string): void {
  setPref(GROUP_PREF, id);
}

export const presentMembers = (group: AppStudyGroup) => group.members.filter((member) => member.studying || member.paused);

/** Hoogstens drie avatars die over elkaar liggen. */
export function AvatarStack({ members, size = 32 }: { members: AppStudyMemberState[]; size?: number }) {
  return (
    <View style={styles.stack} accessible={false} importantForAccessibility="no-hide-descendants">
      {members.slice(0, 3).map((member, index) => (
        <View key={member.userId} style={[styles.stackItem, { borderRadius: size * 0.34 }, index > 0 && styles.stacked]}>
          <MemberAvatar member={member} size={size} ring={false} />
        </View>
      ))}
    </View>
  );
}

/** "bouwt CBA, aan Analyse": wat iemand bouwt, en waaraan als dat niet verborgen is. */
function statusLine(member: AppStudyMemberState): string | null {
  if (member.paused) return t('pauze', 'on a break');
  if (!member.studying) return null;
  if (!member.building) return member.subject ?? t('aan het studeren', 'studying');
  const name = buildingName(member.building);
  return member.subject ? t(`bouwt ${name}, aan ${member.subject}`, `builds ${name}, on ${member.subject}`) : t(`bouwt ${name}`, `builds ${name}`);
}

/** Wie bezig is in het groen, met een slotje wanneer zijn andere apps op slot staan. `timed`: ook hoelang al. */
function Status({ member, timed = false }: { member: AppStudyMemberState; timed?: boolean }) {
  const line = statusLine(member);
  if (!line) return null;
  const live = !member.paused;
  return (
    <View style={styles.status}>
      {live && member.locked ? <LockKeyhole color={COLORS.okInk} size={12} accessibilityLabel={t('Apps op slot', 'Apps locked')} /> : null}
      <Text style={[styles.sub, styles.statusText, live && styles.live]} numberOfLines={1}>
        {line}
        {timed && member.liveSeconds ? `, ${formatSpan(member.liveSeconds)}` : ''}
      </Text>
    </View>
  );
}

// ── Kiezen ──────────────────────────────────────────────────────────────────

/** Je groepen, en onderaan een nieuwe maken of er een binnengaan met een code. */
export function GroupSheet({
  groups,
  activeId,
  onPick,
  onNew,
  onRejoin,
  onClose,
}: {
  groups: AppStudyGroup[];
  activeId: string | null;
  onPick: (id: string) => void;
  onNew: () => void;
  /** Enkel wie uit de praesidiumgroep stapte. */
  onRejoin?: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible title={t('Je groepen', 'Your groups')} onClose={onClose}>
      <CardList>
        {groups.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: item.id === activeId }}
            accessibilityLabel={t(`${item.name}, ${item.liveCount} nu bezig`, `${item.name}, ${item.liveCount} studying now`)}
            onPress={() => onPick(item.id)}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
          >
            <View style={styles.flex}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.sub}>{liveLine(item)}</Text>
            </View>
            {item.id === activeId ? <Check color={COLORS.strong} size={19} /> : null}
          </Pressable>
        ))}
      </CardList>
      {onRejoin ? (
        <Button label={t('Terug in de praesidiumgroep', 'Rejoin the praesidium group')} variant="ghost" onPress={onRejoin} />
      ) : null}
      <Button label={t('Groep maken of deelnemen', 'Create or join a group')} variant="ghost" onPress={onNew} />
    </Sheet>
  );
}

export function liveLine(group: AppStudyGroup): string {
  if (group.liveCount > 0) {
    return t(`${group.liveCount} van de ${group.memberCount} bezig`, `${group.liveCount} of ${group.memberCount} studying`);
  }
  return t('Niemand bezig', 'Nobody studying');
}

/** De code doorsturen, bijvoorbeeld in een groepschat. */
export async function shareGroupCode(group: AppStudyGroup): Promise<void> {
  await Share.share({
    message: t(
      `Kom blokken met ${group.name}. Open de VTK-app, tab Studies, en gebruik code ${group.code}.`,
      `Come study with ${group.name}. Open the VTK app, Studies tab, and use code ${group.code}.`,
    ),
  });
}

// ── Wie er nu zit ───────────────────────────────────────────────────────────

/** Wie nu bezig is of pauze heeft: wat hij bouwt en hoelang hij al zit. */
function PresentList({ group }: { group: AppStudyGroup }) {
  return (
    <CardList>
      {presentMembers(group).map((member) => (
        <View key={member.userId} style={styles.rank}>
          <MemberAvatar member={member} size={40} ring={false} />
          <View style={styles.flex}>
            <Text style={styles.name} numberOfLines={1}>
              {member.isYou ? t('Jij', 'You') : member.name}
            </Text>
            <Status member={member} />
          </View>
          <Text style={[styles.time, member.paused && styles.dim]}>{formatSpan(member.liveSeconds ?? 0)}</Text>
        </View>
      ))}
    </CardList>
  );
}

/** Eén regel bovenaan een grote groep; een tik toont wie er zit. */
function PresentRow({ group }: { group: AppStudyGroup }) {
  const [open, setOpen] = useState(false);
  const present = presentMembers(group);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        disabled={present.length === 0}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.present, pressed && styles.pressed]}
      >
        {present.length > 0 ? <AvatarStack members={present} size={34} /> : null}
        <Text style={styles.presentText}>{liveLine(group)}</Text>
        {present.length > 0 ? <ChevronRight color={COLORS.muted} size={19} /> : null}
      </Pressable>
      {open ? (
        <Sheet visible title={t('Nu bezig', 'Studying now')} onClose={() => setOpen(false)}>
          <PresentList group={group} />
        </Sheet>
      ) : null}
    </>
  );
}

function MoreButton({ all, count, onPress }: { all: boolean; count: number; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
      <Text style={styles.moreText}>{all ? t('Toon minder', 'Show less') : t(`Toon alle ${count}`, `Show all ${count}`)}</Text>
    </Pressable>
  );
}

// ── De ranglijst ────────────────────────────────────────────────────────────

/** Tot zoveel leden staat iedereen in de lijst; daarboven de top drie en jijzelf. */
const SMALL_GROUP = 8;

type Row = { key: string; name: string; sub: string | null; mine: boolean; seconds: number; member?: AppStudyMemberState };
type Scope = 'week' | 'maand' | 'period';

/**
 * De kop van je groep en de ranglijst (december 2026, naar de mockups "Je groep" en
 * "Grote groep"). Een kleine groep opent met wat jullie samen deden, een grote met wie er
 * zit. Per persoon, en in de praesidiumgroep ook per post. Per week en per maand, met de
 * pijltjes om terug te bladeren, of over het semester of de blok. De lopende
 * week komt uit het overzicht, want dat ververst vanzelf; de rest vraagt ze apart op.
 */
export function GroupBoard({ group, period }: { group: AppStudyGroup; period: AppStudyPeriod | null }) {
  const [scope, setScope] = useState<Scope>('week');
  const [back, setBack] = useState(0);
  const [by, setBy] = useState<'person' | 'post'>('person');
  const [all, setAll] = useState(false);
  const [picking, setPicking] = useState<'by' | 'when' | null>(null);
  const posts = group.posts ?? [];
  const asked = scope === 'period' ? 'week' : scope;
  const resource = useResource(
    'studiegroep-stand',
    () => fetchStudyGroupBoard(group.id, asked, back),
    `${group.id}:${asked}:${back}`,
    scope !== 'period',
  );
  const board = resource.data;
  const live = scope === 'week' && back === 0;
  // De lopende maand loopt mee met de week, die het overzicht elke minuut ververst.
  const { reload } = resource;
  const running = scope === 'maand' && back === 0;
  useEffect(() => {
    if (running) void reload();
  }, [running, group.weekSeconds, reload]);
  const ready = live || scope === 'period' || board !== null;
  const secondsOf = new Map(board?.members.map((member) => [member.userId, member.seconds]));
  const averageOf = new Map(board?.posts.map((post) => [post.slug, post.averageSeconds]));
  const perPost = by === 'post' && posts.length > 0;
  const myPosts = new Set(group.members.filter((member) => member.isYou).flatMap((member) => (member.post ?? '').split(' · ')));

  const rows: Row[] = perPost
    ? posts.map((post) => ({
        key: post.slug,
        name: post.name,
        sub: `${post.memberCount} ${post.memberCount === 1 ? t('lid', 'member') : t('leden', 'members')}`,
        mine: myPosts.has(post.name),
        seconds: live ? post.weekAverageSeconds : scope === 'period' ? post.periodAverageSeconds : (averageOf.get(post.slug) ?? 0),
      }))
    : group.members.map((member) => ({
        key: member.userId,
        name: member.isYou ? t('Jij', 'You') : member.name,
        sub: member.post ?? null,
        mine: member.isYou,
        seconds: live ? member.weekSeconds : scope === 'period' ? (member.periodSeconds ?? 0) : (secondsOf.get(member.userId) ?? 0),
        member,
      }));
  const ranked = rows
    .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name, 'nl'))
    .map((row, index) => ({ ...row, place: index + 1 }));
  const long = ranked.length > SMALL_GROUP;
  const shown = long && !all ? ranked.filter((row) => row.place <= 3 || row.mine) : ranked;

  const big = group.memberCount > SMALL_GROUP;
  const total = live
    ? group.weekSeconds
    : scope === 'period'
      ? group.members.reduce((sum, member) => sum + (member.periodSeconds ?? 0), 0)
      : (board?.seconds ?? 0);
  const goal = scope === 'week' ? (group.weeklyGoalMinutes ?? 0) * 60 : 0;
  const periodName = period?.kind === 'blok' ? t('Deze blok', 'These exams') : t('Dit semester', 'This semester');
  const choices: { scope: Scope; back: number; label: string }[] = [
    { scope: 'week', back: 0, label: t('Deze week', 'This week') },
    { scope: 'week', back: 1, label: t('Vorige week', 'Last week') },
    { scope: 'maand', back: 0, label: t('Deze maand', 'This month') },
    { scope: 'maand', back: 1, label: t('Vorige maand', 'Last month') },
    ...(period ? [{ scope: 'period' as const, back: 0, label: periodName }] : []),
  ];
  const when = choices.find((choice) => choice.scope === scope && choice.back === back)?.label ?? (board ? rangeText(board) : '...');
  const turn = (nextScope: Scope, nextBack: number) => {
    setScope(nextScope);
    setBack(nextBack);
    setPicking(null);
  };

  return (
    <>
      {big ? <PresentRow group={group} /> : null}
      {big && goal === 0 ? null : (
        <View style={styles.together} accessible>
          <View style={styles.togetherLine}>
            <Text style={styles.total}>{ready ? formatSpan(total) : '...'}</Text>
            <Text style={styles.togetherText}>
              {goal > 0 ? t(`samen, van ${formatSpan(goal)}`, `together, of ${formatSpan(goal)}`) : t('samen', 'together')}
            </Text>
          </View>
          {goal > 0 ? <ProgressBar share={ready ? total / goal : 0} color={COLORS.strong} /> : null}
        </View>
      )}

      <View>
        <View style={styles.pickers}>
          {posts.length > 0 ? (
            <Picker label={perPost ? t('Per post', 'Per post') : t('Per persoon', 'Per person')} onPress={() => setPicking('by')} />
          ) : (
            <View />
          )}
          <View style={styles.when}>
            {scope === 'period' ? null : (
              <Arrow label={t('Vroeger', 'Earlier')} disabled={!board?.hasOlder} onPress={() => setBack(back + 1)}>
                <ChevronLeft color={COLORS.strong} size={19} />
              </Arrow>
            )}
            <Picker label={when} onPress={() => setPicking('when')} />
            {scope !== 'period' && back > 0 ? (
              <Arrow label={t('Later', 'Later')} onPress={() => setBack(back - 1)}>
                <ChevronRight color={COLORS.strong} size={19} />
              </Arrow>
            ) : null}
          </View>
        </View>

        {ready ? (
          <CardList>
            {shown.map((row) => (
              <View key={row.key} style={styles.rank}>
                <Text style={styles.place}>{row.place}</Text>
                {row.member ? <MemberAvatar member={row.member} size={40} ring={false} /> : null}
                <View style={styles.flex}>
                  <Text style={[styles.name, row.mine && styles.mine]} numberOfLines={1}>
                    {row.name}
                  </Text>
                  {row.sub ? (
                    <Text style={styles.sub} numberOfLines={1}>
                      {row.sub}
                    </Text>
                  ) : null}
                  {/* Wat iemand nu doet, hoort niet bij een vorige week. */}
                  {row.member && back === 0 ? <Status member={row.member} timed /> : null}
                </View>
                <Text style={styles.time}>{formatSpan(row.seconds)}</Text>
              </View>
            ))}
            {long ? <MoreButton key="alles" all={all} count={ranked.length} onPress={() => setAll((current) => !current)} /> : null}
          </CardList>
        ) : (
          <Card>
            <Text style={styles.body}>{resource.error ? messageFor(resource.error) : t('Ranglijst ophalen...', 'Loading leaderboard...')}</Text>
          </Card>
        )}
        {ready && big && goal === 0 ? <Text style={styles.hint}>{t(`Samen ${formatSpan(total)}.`, `Together ${formatSpan(total)}.`)}</Text> : null}
        {perPost ? (
          <Text style={styles.hint}>{t('Gemiddeld per lid, zodat elke post evenveel kans heeft.', 'Average per member, so every post has the same chance.')}</Text>
        ) : null}
      </View>

      {picking === 'when' ? (
        <Sheet visible title={t('Periode', 'Period')} onClose={() => setPicking(null)}>
          <CardList>
            {choices.map((choice) => (
              <Option
                key={choice.label}
                label={choice.label}
                active={choice.scope === scope && choice.back === back}
                onPress={() => turn(choice.scope, choice.back)}
              />
            ))}
          </CardList>
          <Text style={styles.hint}>{t('Met de pijltjes naast de periode blader je verder terug.', 'Use the arrows next to the period to go further back.')}</Text>
        </Sheet>
      ) : null}
      {picking === 'by' ? (
        <Sheet visible title={t('Ranglijst', 'Leaderboard')} onClose={() => setPicking(null)}>
          <CardList>
            {(['person', 'post'] as const).map((value) => (
              <Option
                key={value}
                label={value === 'post' ? t('Per post', 'Per post') : t('Per persoon', 'Per person')}
                active={by === value}
                onPress={() => {
                  setBy(value);
                  setPicking(null);
                }}
              />
            ))}
          </CardList>
        </Sheet>
      ) : null}
    </>
  );
}

/** Een keuze als tekst met een pijltje, die een blad opent. */
function Picker({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.picker, pressed && styles.pressed]}>
      <Text style={styles.pickerText} numberOfLines={1}>
        {label}
      </Text>
      <ChevronDown color={COLORS.muted} size={18} />
    </Pressable>
  );
}

function Arrow({ label, disabled = false, onPress, children }: { label: string; disabled?: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed, disabled && styles.off]}
    >
      {children}
    </Pressable>
  );
}

function Option({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}
    >
      <Text style={[styles.name, styles.flex]}>{label}</Text>
      {active ? <Check color={COLORS.strong} size={19} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  stack: { flexDirection: 'row', alignItems: 'center' },
  // Een randje in de kleur van de achtergrond houdt ze uit elkaar.
  stackItem: { borderWidth: 2, borderColor: COLORS.paper },
  stacked: { marginLeft: -10 },
  option: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 56, paddingVertical: SPACING.xs },
  rank: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 62 },
  // Breed genoeg voor drie cijfers: de praesidiumgroep telt er gauw zestig.
  place: { ...TYPE.small, fontFamily: FONTS.bold, minWidth: 22, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  name: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  mine: { fontFamily: FONTS.bold },
  sub: { ...TYPE.small, color: COLORS.muted },
  time: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  dim: { color: COLORS.muted },
  body: { ...TYPE.body, color: COLORS.body },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statusText: { flexShrink: 1 },
  live: { color: COLORS.okInk },
  present: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 48 },
  presentText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.strong },
  together: { gap: SPACING.sm },
  togetherLine: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: SPACING.md },
  total: { fontFamily: FONTS.bold, fontSize: 32, letterSpacing: -1.1, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  togetherText: { ...TYPE.body, color: COLORS.body },
  pickers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm, minHeight: 44, marginBottom: 4 },
  when: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  picker: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, flexShrink: 1 },
  pickerText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.strong },
  arrow: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.25 },
  more: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  hint: { ...TYPE.small, color: COLORS.muted, marginTop: SPACING.sm, paddingHorizontal: SPACING.xs },
});
