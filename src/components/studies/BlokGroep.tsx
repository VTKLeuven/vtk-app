import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';

import type { AppStudyGroup, AppStudyMemberState, AppStudyPeriod } from '../../api/contract';
import { buildingName } from '../../blokken/buildings';
import { formatSpan } from '../../format';
import { IS_EN, t } from '../../i18n';
import { getPref, setPref } from '../../storage';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { Button, Card, CardList } from '../ui';
import { MemberAvatar, Segments } from './blokArt';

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
        <View key={member.userId} style={index > 0 && styles.stacked}>
          <MemberAvatar member={member} size={size} />
        </View>
      ))}
    </View>
  );
}

/** "Bouwt CBA, aan Analyse": wat iemand bouwt, en waaraan als dat niet verborgen is. */
function statusLine(member: AppStudyMemberState): string | null {
  if (member.paused) return t('Pauze', 'On a break');
  if (!member.studying) return null;
  if (!member.building) return member.subject ?? t('Aan het studeren', 'Studying');
  const name = buildingName(member.building);
  return member.subject ? t(`Bouwt ${name}, aan ${member.subject}`, `Builds ${name}, on ${member.subject}`) : t(`Bouwt ${name}`, `Builds ${name}`);
}

// ── Kiezen ──────────────────────────────────────────────────────────────────

/** Een stille keuze: de tekst met een pijltje, en de opties in een blad. */
export function Picker<T extends string>({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (next: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value)?.label ?? '';
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${current}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.picker, pressed && styles.pressed]}
      >
        <Text style={styles.pickerText}>{current}</Text>
        <ChevronDown color={COLORS.muted} size={17} />
      </Pressable>
      {open ? (
        <Sheet visible title={title} onClose={() => setOpen(false)}>
          <CardList>
            {options.map((option) => (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: option.value === value }}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              >
                <Text style={styles.optionText}>{option.label}</Text>
                {option.value === value ? <Check color={COLORS.strong} size={19} /> : null}
              </Pressable>
            ))}
          </CardList>
        </Sheet>
      ) : null}
    </>
  );
}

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

/** Zoveel plaatsen staan er meteen; in de praesidiumgroep kunnen het er tientallen zijn. */
const SEATS = 5;

/** Wie nu bezig is of pauze heeft: wat hij bouwt, hoelang al, en of zijn apps op slot staan. */
export function NowStudying({ group }: { group: AppStudyGroup }) {
  const [all, setAll] = useState(false);
  const present = presentMembers(group);
  return (
    <Card>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>{t('Nu bezig', 'Studying now')}</Text>
        <Text style={styles.sub}>{t(`${group.liveCount} van de ${group.memberCount}`, `${group.liveCount} of ${group.memberCount}`)}</Text>
      </View>
      {present.length === 0 ? (
        <Text style={styles.body}>{t('Niemand zit nu. Begin jij als eerste?', 'Nobody is studying now. Will you be the first?')}</Text>
      ) : (
        (all ? present : present.slice(0, SEATS)).map((member) => (
          <View key={member.userId} style={styles.rank}>
            <MemberAvatar member={member} size={40} />
            <View style={styles.flex}>
              <Text style={styles.name} numberOfLines={1}>
                {member.isYou ? t('Jij', 'You') : member.name}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                {member.locked && !member.paused ? t('Op slot, ', 'Locked, ') : ''}
                {statusLine(member)}
              </Text>
            </View>
            <Text style={[styles.time, member.paused && styles.dim]}>{formatSpan(member.liveSeconds ?? 0)}</Text>
          </View>
        ))
      )}
      {present.length > SEATS ? <MoreButton all={all} count={present.length} onPress={() => setAll((current) => !current)} /> : null}
    </Card>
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

/** 1e, 2e, 12e; 1st, 2nd, 3rd, 11th, 12th, 21st. */
function ordinal(place: number): string {
  if (!IS_EN) return `${place}e`;
  const tens = place % 100;
  if (tens >= 11 && tens <= 13) return `${place}th`;
  return `${place}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[place % 10] ?? 'th'}`;
}

type Row = { key: string; name: string; sub: string | null; mine: boolean; seconds: number; member?: AppStudyMemberState };

/** De ranglijst per persoon, en in de praesidiumgroep ook per post, met waar jij staat. */
export function GroupBoard({ group, period }: { group: AppStudyGroup; period: AppStudyPeriod | null }) {
  const [scope, setScope] = useState<'week' | 'period'>('week');
  const [by, setBy] = useState<'person' | 'post'>('person');
  const [all, setAll] = useState(false);
  const posts = group.posts ?? [];
  const week = scope === 'week' || !period;
  const perPost = by === 'post' && posts.length > 0;
  const myPosts = new Set(group.members.filter((member) => member.isYou).flatMap((member) => (member.post ?? '').split(' · ')));

  const rows: Row[] = perPost
    ? posts.map((post) => ({
        key: post.slug,
        name: post.name,
        sub: `${post.memberCount} ${post.memberCount === 1 ? t('lid', 'member') : t('leden', 'members')}`,
        mine: myPosts.has(post.name),
        seconds: week ? post.weekAverageSeconds : post.periodAverageSeconds,
      }))
    : group.members.map((member) => ({
        key: member.userId,
        name: member.isYou ? t('Jij', 'You') : member.name,
        sub: member.post ?? null,
        mine: member.isYou,
        seconds: week ? member.weekSeconds : (member.periodSeconds ?? 0),
        member,
      }));
  const ranked = rows
    .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name, 'nl'))
    .map((row, index) => ({ ...row, place: index + 1 }));
  const best = Math.max(1, ranked[0]?.seconds ?? 0);
  const me = ranked.find((row) => row.mine);
  const long = ranked.length > SMALL_GROUP;
  const shown = long && !all ? ranked.filter((row) => row.place <= 3 || row.mine) : ranked;

  return (
    <Card>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>{t('Ranglijst', 'Leaderboard')}</Text>
        {period ? (
          <Picker
            title={t('Periode', 'Period')}
            value={scope}
            options={[
              { value: 'week', label: t('Deze week', 'This week') },
              { value: 'period', label: period.kind === 'blok' ? t('Sinds de blok', 'Since exams began') : t('Dit semester', 'This semester') },
            ]}
            onChange={setScope}
          />
        ) : (
          <Text style={styles.sub}>{t('Deze week', 'This week')}</Text>
        )}
      </View>
      {posts.length > 0 ? (
        <Segments
          value={by}
          options={[
            { value: 'person', label: t('Per persoon', 'Per person') },
            { value: 'post', label: t('Per post', 'Per post') },
          ]}
          onChange={setBy}
        />
      ) : null}
      {me && ranked.length > 1 ? (
        <Text style={styles.summary}>
          {perPost
            ? t(
                `${me.name} staat ${ordinal(me.place)} van de ${ranked.length}, met gemiddeld ${formatSpan(me.seconds)}`,
                `${me.name} is ${ordinal(me.place)} of ${ranked.length}, with ${formatSpan(me.seconds)} on average`,
              )
            : t(
                `Je staat ${ordinal(me.place)} van de ${ranked.length}, met ${formatSpan(me.seconds)}`,
                `You are ${ordinal(me.place)} of ${ranked.length}, with ${formatSpan(me.seconds)}`,
              )}
        </Text>
      ) : null}
      {shown.map((row) => (
        <View key={row.key} style={styles.rank}>
          <Text style={styles.place}>{row.place}</Text>
          {row.member ? <MemberAvatar member={row.member} size={40} /> : null}
          <View style={[styles.flex, styles.rankText]}>
            <Text style={[styles.name, row.mine && styles.mine]} numberOfLines={1}>
              {row.name}
              {row.sub ? <Text style={styles.sub}>{`  ${row.sub}`}</Text> : null}
            </Text>
            <View style={styles.bar}>
              <View style={[styles.barFill, row.mine && styles.barMine, { width: `${Math.round((row.seconds / best) * 100)}%` }]} />
            </View>
          </View>
          <Text style={styles.time}>{formatSpan(row.seconds)}</Text>
        </View>
      ))}
      {long ? <MoreButton all={all} count={ranked.length} onPress={() => setAll((current) => !current)} /> : null}
      {perPost ? (
        <Text style={styles.hint}>{t('Gemiddeld per lid, zodat elke post evenveel kans heeft.', 'Average per member, so every post has the same chance.')}</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  stack: { flexDirection: 'row', alignItems: 'center' },
  stacked: { marginLeft: -8 },
  picker: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  pickerText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  option: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 56, paddingVertical: SPACING.xs },
  optionText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  rank: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 62 },
  // Breed genoeg voor drie cijfers: de praesidiumgroep telt er gauw zestig.
  place: { ...TYPE.small, fontFamily: FONTS.bold, minWidth: 22, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  name: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  mine: { fontFamily: FONTS.bold },
  sub: { ...TYPE.small, color: COLORS.muted },
  time: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  dim: { color: COLORS.muted },
  body: { ...TYPE.body, color: COLORS.body },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.md, minHeight: 44 },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  summary: { ...TYPE.small, fontSize: 14, color: COLORS.body, marginTop: SPACING.sm, marginBottom: SPACING.xs },
  rankText: { gap: 6 },
  bar: { height: 4, borderRadius: RADIUS.pill, backgroundColor: COLORS.paper2, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: RADIUS.pill, backgroundColor: COLORS.strong },
  barMine: { backgroundColor: COLORS.yellowDeep },
  more: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  hint: { ...TYPE.small, color: COLORS.muted, marginTop: SPACING.sm, paddingHorizontal: SPACING.xs },
});
