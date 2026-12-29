import { Check, ChevronRight, LockKeyhole } from 'lucide-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import type { AppStudyGroup, AppStudyMemberState, AppStudyPeriod } from '../../api/contract';
import { fetchStudyGroupBoard } from '../../api/endpoints';
import { messageFor, useResource } from '../../api/useResource';
import { buildingName } from '../../blokken/buildings';
import { studyTier, studyTierHours } from '../../blokken/status';
import type { FigureKey } from '../../blokken/sprites';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { getPref, setPref } from '../../storage';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { MarqueeText } from '../MarqueeText';
import { Sheet } from '../planning/PlanningSheets';
import { GroupPhotoCard } from './Figuur';
import { Button, Card, CardList } from '../ui';
import { MemberAvatar, ProgressBar, Segments } from './blokArt';
import { NudgeButton, useNudges } from './BlokBerichten';
import { PeriodPager, PeriodStepper, rangeText, useOlderMap } from './BlokPeriode';
import { InfoButton } from './InfoButton';
import { PostEmblem, PostPodium, type PostStanding } from './BlokPodium';
import { BirdImage, birdLabel, birdOf } from './BlokVogels';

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

/**
 * Een groep waar je vanzelf in zit: het praesidium, of al je vrienden (26 december 2026). Zonder
 * code en zonder eigenaar. Die met je vrienden is voor iedereen een andere, dus pauze vragen kan
 * er niet: wie de vraag krijgt, vindt ze in zijn eigen groep niet terug.
 */
export const isAutomaticGroup = (group: AppStudyGroup) => group.kind === 'praesidium' || group.kind === 'allFriends';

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
  return member.subject
    ? t(`bouwt ${name}, aan ${member.subject}`, `builds ${name}, on ${member.subject}`)
    : t(`bouwt ${name}`, `builds ${name}`);
}

/** Wie bezig is in het groen, met een slotje wanneer zijn andere apps op slot staan. `timed`: ook hoelang al. */
function Status({ member, timed = false }: { member: AppStudyMemberState; timed?: boolean }) {
  const line = statusLine(member);
  if (!line) return null;
  const live = !member.paused;
  return (
    <View style={styles.status}>
      {live && member.locked ? <LockKeyhole color={COLORS.okInk} size={12} accessibilityLabel={t('Apps op slot', 'Apps locked')} /> : null}
      {/* Te lang ("bouwt KBC, het paleis, aan Elektrotechniek") schuift de regel heen en weer. */}
      <MarqueeText style={[styles.sub, live && styles.live]}>
        {`${line}${timed && member.liveSeconds ? `, ${formatSpan(member.liveSeconds)}` : ''}`}
      </MarqueeText>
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
  onFriends,
  onRejoin,
  onRejoinFriends,
  onClose,
}: {
  groups: AppStudyGroup[];
  activeId: string | null;
  onPick: (id: string) => void;
  onNew: () => void;
  /** Naar je vrienden: de lijst, je verzoeken, en iemand toevoegen. */
  onFriends: () => void;
  /** Enkel wie uit de praesidiumgroep stapte. */
  onRejoin?: () => void;
  /** Enkel wie uit de groep met al zijn vrienden stapte. */
  onRejoinFriends?: () => void;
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
      {onRejoinFriends ? (
        <Button label={t('Terug in de groep met je vrienden', 'Rejoin the group with your friends')} variant="ghost" onPress={onRejoinFriends} />
      ) : null}
      {onRejoin ? (
        <Button label={t('Terug in de praesidiumgroep', 'Rejoin the praesidium group')} variant="ghost" onPress={onRejoin} />
      ) : null}
      <Button label={t('Vrienden bekijken of toevoegen', 'View or add friends')} variant="ghost" onPress={onFriends} />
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
const PresentRow = memo(function PresentRow({ group }: { group: AppStudyGroup }) {
  const [open, setOpen] = useState(false);
  const present = useMemo(() => presentMembers(group), [group]);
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
});

function MoreButton({ all, count, onPress }: { all: boolean; count: number; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.more, pressed && styles.pressed]}>
      <Text style={styles.moreText}>{all ? t('Toon minder', 'Show less') : t(`Toon alle ${count}`, `Show all ${count}`)}</Text>
    </Pressable>
  );
}

// ── De ranglijst ────────────────────────────────────────────────────────────

/** Tot zoveel posten toont de lijst onder het podium meteen alles (3 op podium + 2 eronder). */
const POST_PREVIEW = 5;
/** Zoveel mensen toont het raster eerst (vier rijen), en jezelf; de rest achter "Toon alle". */
const GRID_PREVIEW = 16;

/**
 * Korte namen voor het raster: de voornaam, en wie dezelfde voornaam heeft als iemand
 * anders in de groep, krijgt de eerste letter van de achternaam erbij ("Jarne P", "Jarne N").
 * Is dat nog niet genoeg, dan komen er letters bij. Jezelf geef je niet mee: jij staat er als
 * "Jij", dus wie enkel met jou zijn voornaam deelt, houdt gewoon die voornaam.
 */
export function shortNames(members: { userId: string; name: string }[]): Map<string, string> {
  type Person = { id: string; first: string; last: string };
  const byFirst = new Map<string, Person[]>();
  for (const member of members) {
    const words = member.name.trim().split(/\s+/);
    const person: Person = { id: member.userId, first: words[0] ?? member.name, last: words.slice(1).join(' ') };
    const key = person.first.toLowerCase();
    const bucket = byFirst.get(key);
    if (bucket) bucket.push(person);
    else byFirst.set(key, [person]);
  }
  const result = new Map<string, string>();
  for (const same of byFirst.values()) {
    for (const person of same) {
      if (same.length === 1 || !person.last) {
        result.set(person.id, person.first);
        continue;
      }
      let length = 1;
      const prefix = (last: string) => last.slice(0, length).toLowerCase();
      while (length < person.last.length && same.some((other) => other.id !== person.id && prefix(other.last) === prefix(person.last)))
        length += 1;
      result.set(person.id, `${person.first} ${person.last.slice(0, length)}`);
    }
  }
  return result;
}

type Row = {
  key: string;
  name: string;
  sub: string | null;
  mine: boolean;
  seconds: number;
  memberCount?: number;
  member?: AppStudyMemberState;
};
type RankedRow = Row & { place: number };
export type Scope = 'dag' | 'week' | 'maand' | 'period';

const EMPTY_POSTS: NonNullable<AppStudyGroup['posts']> = [];
const EMPTY_NUMBER_MAP = new Map<string, number>();
const EMPTY_STANDINGS: PostStanding[] = [];
const EMPTY_RANKED: RankedRow[] = [];

function toStanding(row: RankedRow): PostStanding {
  return {
    key: row.key,
    name: row.name,
    memberCount: row.memberCount ?? 0,
    mine: row.mine,
    seconds: row.seconds,
    place: row.place,
  };
}

/**
 * De kop van je groep en de ranglijst (december 2026, naar de mockups "Je groep" en
 * "Grote groep"). Een grote groep opent met wie er zit. Daaronder, zoals op Mijn Leuven,
 * dag, week, maand of het semester (de blok) als witte balk, en het totaal met een pijl terug
 * en een vooruit. Per persoon, en in de praesidiumgroep ook per post. Naast elke naam
 * staat het ballonnetje om iemand te porren of aan te moedigen; wie de groep maakte,
 * houdt een naam lang ingedrukt om iemand te verwijderen, en een tik opent de cijfers
 * van die persoon (`studiegenoot/[id]`). De lopende week komt uit het
 * overzicht, want dat ververst vanzelf; de rest vraagt ze apart op.
 */
export const GroupBoard = memo(function GroupBoard({
  group,
  period,
  onRemove,
  onOpen,
  onPeriod,
}: {
  group: AppStudyGroup;
  period: AppStudyPeriod | null;
  /** Enkel voor wie de groep maakte. */
  onRemove?: (member: AppStudyMemberState) => void;
  /** Een tik op een naam: de cijfers van die persoon. */
  onOpen?: (member: AppStudyMemberState) => void;
  /** Welke periode er open staat, zodat het eiland van de groep ze volgt. */
  onPeriod?: (scope: Scope, back: number) => void;
}) {
  // Zoals in YeolPumTa opent de ranglijst op vandaag (december 2026).
  const [scope, setScope] = useState<Scope>('dag');
  const [back, setBack] = useState(0);
  const [by, setBy] = useState<'person' | 'post'>('person');
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState<PickedPost | null>(null);
  const nudges = useNudges(group);
  const nudgesPressRef = useRef(nudges.press);
  useEffect(() => {
    nudgesPressRef.current = nudges.press;
  });
  const onNudgeMember = useCallback((member: AppStudyMemberState) => {
    nudgesPressRef.current(member);
  }, []);
  const older = useOlderMap(scope);
  useEffect(() => {
    onPeriod?.(scope, scope === 'period' ? 0 : back);
  }, [scope, back, onPeriod]);
  const others = useMemo(() => group.members.some((member) => !member.isYou && !member.paused), [group.members]);
  const big = group.memberCount > 8;
  const periodName = period?.kind === 'blok' ? t('Blok', 'Exams') : t('Semester', 'Semester');
  const hasPeriod = Boolean(period);
  const scopes = useMemo<{ value: Scope; label: string }[]>(
    () => [
      { value: 'dag', label: t('Dag', 'Day') },
      { value: 'week', label: t('Week', 'Week') },
      { value: 'maand', label: t('Maand', 'Month') },
      ...(hasPeriod ? [{ value: 'period' as const, label: periodName }] : []),
    ],
    [hasPeriod, periodName],
  );
  const onScopeChange = useCallback((next: Scope) => {
    setScope(next);
    setBack(0);
  }, []);
  const page = useCallback(
    (pageBack: number) => (
      <BoardPage
        group={group}
        period={period}
        scope={scope}
        back={pageBack}
        by={by}
        onBy={setBy}
        all={all}
        onAll={setAll}
        nudgedIds={nudges.sent}
        onNudge={onNudgeMember}
        onOpen={onOpen}
        onRemove={onRemove}
        onPick={setPicked}
        onBack={setBack}
        onOlder={older.report}
      />
    ),
    [group, period, scope, by, all, nudges.sent, onNudgeMember, onOpen, onRemove, older.report],
  );
  const pickedMembers = useMemo(() => {
    if (!picked) return [];
    const postName = picked.standing.name;
    return group.members
      .filter((member) => (member.post ?? '').split(' · ').includes(postName))
      .sort((a, b) => (picked.seconds.get(b.userId) ?? 0) - (picked.seconds.get(a.userId) ?? 0) || a.name.localeCompare(b.name, 'nl'));
  }, [picked, group.members]);

  return (
    <>
      {big ? <PresentRow group={group} /> : null}

      <Segments value={scope} options={scopes} onChange={onScopeChange} />
      {/* De dagen als pagina's: opzij vegen zoals tussen de tabbladen van Studies (december 2026). */}
      {scope === 'period' ? (
        <View style={styles.swipe}>{page(0)}</View>
      ) : (
        <PeriodPager key={scope} back={back} hasOlder={older.hasOlder} onBack={setBack} renderPage={page} />
      )}

      {picked ? (
        <Sheet visible title={picked.standing.name} onClose={() => setPicked(null)}>
          <View style={styles.postSheetHead}>
            <PostEmblem slug={picked.standing.key} size={42} />
            <View style={styles.flex}>
              <Text style={styles.name}>
                {t(
                  `Plaats ${picked.standing.place}, gemiddeld ${formatSpan(picked.standing.seconds)}`,
                  `Place ${picked.standing.place}, average ${formatSpan(picked.standing.seconds)}`,
                )}
              </Text>
              <Text style={styles.sub}>
                {`${picked.standing.memberCount} ${picked.standing.memberCount === 1 ? t('lid', 'member') : t('leden', 'members')}`}
              </Text>
            </View>
          </View>
          <GroupPhotoCard title={picked.standing.name} members={pickedMembers} total={picked.standing.memberCount} />
          <CardList>
            {pickedMembers.map((member) => (
              <Pressable
                key={member.userId}
                disabled={!onOpen}
                accessibilityRole={onOpen ? 'button' : undefined}
                accessibilityHint={onOpen ? t('Toont de cijfers', 'Shows the statistics') : undefined}
                onPress={() => {
                  setPicked(null);
                  onOpen?.(member);
                }}
                style={({ pressed }) => [styles.rank, pressed && styles.pressed]}
              >
                <MemberAvatar member={member} size={40} ring={false} />
                <View style={styles.flex}>
                  <Text style={[styles.name, member.isYou && styles.mine]} numberOfLines={1}>
                    {member.isYou ? t('Jij', 'You') : member.name}
                  </Text>
                  {picked.now ? <Status member={member} timed /> : null}
                </View>
                <Text style={styles.time}>{formatSpan(picked.seconds.get(member.userId) ?? 0)}</Text>
                {others && !member.isYou && !member.paused ? (
                  <View style={styles.nudge}>
                    <NudgeButton member={member} nudges={nudges} />
                  </View>
                ) : null}
              </Pressable>
            ))}
          </CardList>
        </Sheet>
      ) : null}
    </>
  );
});

/** Een post in het blad, met de tijden van de periode waarop je tikte. */
type PickedPost = { standing: PostStanding; seconds: Map<string, number>; now: boolean };

/** Eén periode van de ranglijst: het totaal met de pijlen, het doel en de ranglijst. Haalt zichzelf op. */
const BoardPage = memo(function BoardPage({
  group,
  period,
  scope,
  back,
  by,
  onBy,
  all,
  onAll,
  nudgedIds,
  onNudge,
  onOpen,
  onRemove,
  onPick,
  onBack,
  onOlder,
}: {
  group: AppStudyGroup;
  period: AppStudyPeriod | null;
  scope: Scope;
  back: number;
  by: 'person' | 'post';
  onBy: (next: 'person' | 'post') => void;
  all: boolean;
  onAll: (next: boolean) => void;
  nudgedIds: string[];
  onNudge: (member: AppStudyMemberState) => void;
  onOpen?: (member: AppStudyMemberState) => void;
  onRemove?: (member: AppStudyMemberState) => void;
  onPick: (picked: PickedPost) => void;
  onBack: (next: number) => void;
  onOlder: (back: number, value: boolean) => void;
}) {
  const posts = group.posts ?? EMPTY_POSTS;
  const asked = scope === 'period' ? 'week' : scope;
  const resource = useResource(
    'studiegroep-stand',
    () => fetchStudyGroupBoard(group.id, asked, back),
    `${group.id}:${asked}:${back}`,
    scope !== 'period',
  );
  const board = resource.data;
  const today = scope === 'dag' && back === 0;
  const live = (scope === 'week' || today) && back === 0;
  // De lopende maand loopt mee met de week, die het overzicht elke minuut ververst.
  const { reload } = resource;
  const running = scope === 'maand' && back === 0;
  useEffect(() => {
    if (running) void reload();
  }, [running, group.weekSeconds, reload]);
  const ready = live || scope === 'period' || board !== null;
  const needsBoard = !live && scope !== 'period';
  const secondsOf = useMemo(
    () => (needsBoard ? new Map(board?.members.map((member) => [member.userId, member.seconds])) : EMPTY_NUMBER_MAP),
    [needsBoard, board],
  );
  const averageOf = useMemo(
    () => (needsBoard ? new Map(board?.posts.map((post) => [post.slug, post.averageSeconds])) : EMPTY_NUMBER_MAP),
    [needsBoard, board],
  );
  const perPost = by === 'post' && posts.length > 0;
  const myPosts = useMemo(
    () => new Set(group.members.filter((member) => member.isYou).flatMap((member) => (member.post ?? '').split(' · '))),
    [group.members],
  );
  const short = useMemo(() => shortNames(group.members.filter((member) => !member.isYou)), [group.members]);
  const memberSeconds = useCallback(
    (member: AppStudyMemberState) =>
      today
        ? member.todaySeconds
        : live
          ? member.weekSeconds
          : scope === 'period'
            ? (member.periodSeconds ?? 0)
            : (secondsOf.get(member.userId) ?? 0),
    [today, live, scope, secondsOf],
  );

  const ranked = useMemo<RankedRow[]>(() => {
    // Het gemiddelde van vandaag per post: het overzicht geeft enkel dat van de week en de periode.
    const todayOf = (post: (typeof posts)[number]) => {
      const theirs = group.members.filter((member) => (member.post ?? '').split(' · ').includes(post.name));
      return theirs.length === 0 ? 0 : Math.round(theirs.reduce((sum, member) => sum + member.todaySeconds, 0) / theirs.length);
    };
    const rows: Row[] = perPost
      ? posts.map((post) => ({
          key: post.slug,
          name: post.name,
          sub: `${post.memberCount} ${post.memberCount === 1 ? t('lid', 'member') : t('leden', 'members')}`,
          mine: myPosts.has(post.name),
          memberCount: post.memberCount,
          seconds: today
            ? todayOf(post)
            : live
              ? post.weekAverageSeconds
              : scope === 'period'
                ? post.periodAverageSeconds
                : (averageOf.get(post.slug) ?? 0),
        }))
      : group.members.map((member) => ({
          key: member.userId,
          name: member.isYou ? t('Jij', 'You') : (short.get(member.userId) ?? member.name),
          sub: member.post ?? null,
          mine: member.isYou,
          seconds: memberSeconds(member),
          member,
        }));
    return rows
      .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name, 'nl'))
      .map((row, index) => ({ ...row, place: index + 1 }));
  }, [perPost, posts, group.members, myPosts, today, live, scope, averageOf, short, memberSeconds]);

  // Per post: top 3 op het podium, plaatsen 4-5 en de jouwe eronder; per persoon een raster van vier rijen.
  const long = ranked.length > (perPost ? POST_PREVIEW : GRID_PREVIEW);
  const shown = useMemo(
    () => (long && !all ? ranked.filter((row) => (perPost ? row.place <= POST_PREVIEW : row.place <= GRID_PREVIEW) || row.mine) : ranked),
    [long, all, ranked, perPost],
  );
  const podiumTop = useMemo(() => (perPost ? ranked.slice(0, 3).map(toStanding) : EMPTY_STANDINGS), [perPost, ranked]);
  const podiumRest = useMemo(() => (perPost ? shown.filter((row) => row.place > 3) : EMPTY_RANKED), [perPost, shown]);

  const boardSeconds = needsBoard ? (board?.seconds ?? 0) : 0;
  const total = useMemo(
    () =>
      today
        ? group.members.reduce((sum, member) => sum + member.todaySeconds, 0)
        : live
          ? group.weekSeconds
          : scope === 'period'
            ? group.members.reduce((sum, member) => sum + (member.periodSeconds ?? 0), 0)
            : boardSeconds,
    [today, live, scope, group.members, group.weekSeconds, boardSeconds],
  );
  const goal = scope === 'week' ? (group.weeklyGoalMinutes ?? 0) * 60 : 0;
  const hasOlder = board?.hasOlder;
  useEffect(() => {
    if (hasOlder !== undefined) onOlder(back, hasOlder);
  }, [back, hasOlder, onOlder]);
  const handlePick = useCallback(
    (standing: PostStanding) => {
      onPick({
        standing,
        seconds: new Map(group.members.map((member) => [member.userId, memberSeconds(member)])),
        now: back === 0,
      });
    },
    [onPick, group.members, memberSeconds, back],
  );
  const span =
    scope === 'period'
      ? period?.kind === 'blok'
        ? t('Deze blok', 'These exams')
        : t('Dit semester', 'This semester')
      : board
        ? rangeText(board)
        : back === 0
          ? scope === 'dag'
            ? t('Vandaag', 'Today')
            : scope === 'week'
              ? t('Deze week', 'This week')
              : t('Deze maand', 'This month')
          : '...';
  const others = useMemo(() => group.members.some((member) => !member.isYou && !member.paused), [group.members]);
  const nudgedSet = useMemo(() => new Set(nudgedIds), [nudgedIds]);

  return (
    <>
      <PeriodStepper
        title={ready ? formatSpan(total) : '...'}
        line={t(`${span}, samen`, `${span}, together`)}
        hasOlder={scope !== 'period' && Boolean(board?.hasOlder)}
        back={scope === 'period' ? 0 : back}
        onBack={onBack}
      />
      {goal > 0 ? (
        <View style={styles.goal}>
          <ProgressBar share={ready ? total / goal : 0} color={COLORS.strong} />
          <Text style={styles.hint}>{t(`Groepsdoel: ${formatSpan(goal)} per week`, `Group goal: ${formatSpan(goal)} a week`)}</Text>
        </View>
      ) : null}

      <View>
        {posts.length > 0 || (ready && others) ? (
          <View style={styles.pickers}>
            {posts.length > 0 ? <ByToggle value={by} onChange={onBy} /> : <View />}
            {perPost ? (
              <InfoButton
                title={t('Per post', 'Per post')}
                text={t(
                  'Gemiddeld per lid, zodat elke post evenveel kans heeft.',
                  'Average per member, so every post has the same chance.',
                )}
              />
            ) : ready && others ? (
              <InfoButton
                title={t('Ranglijst', 'Leaderboard')}
                text={t(
                  'Groen randje: nu bezig. Vanaf 2 uur vandaag krijg je een gele rand met lijnen, en om de 2 uur meer: vonken, navy, vlammen en op 10 uur vuur. Het beweegt zolang je bezig bent. Wie niet bezig is, staat grijs. Slotje: andere apps op slot. Tik op iemand voor de cijfers; lang drukken om aan te moedigen wie bezig is, of te porren wie dat niet is. Een keer per dag per persoon.',
                  'Green border: studying now. From 2 hours today you get a yellow border with lines, and more every 2 hours: sparks, navy, flames and fire at 10 hours. It moves while you are studying. Whoever is not studying is greyed out. Lock: other apps locked. Tap someone for their statistics; long press to cheer on whoever is studying, or nudge everyone else. Once a day per person.',
                )}
              />
            ) : null}
          </View>
        ) : null}

        {ready && !perPost ? (
          <Card style={styles.gridCard}>
            <View style={styles.grid}>
              {shown.map((row) =>
                row.member ? (
                  <MemberTile
                    key={row.key}
                    member={row.member}
                    name={row.name}
                    place={row.place}
                    seconds={row.seconds}
                    now={back === 0}
                    bird={birdOf(back === 0 ? group.birds : board?.birds, row.member.userId)}
                    onOpen={onOpen}
                    onNudge={others && !row.member.isYou && !row.member.paused ? onNudge : undefined}
                    nudged={nudgedSet.has(row.member.userId)}
                    onRemove={onRemove && !row.member.isYou ? onRemove : undefined}
                  />
                ) : null,
              )}
            </View>
            {long ? <MoreButton key="alles" all={all} count={ranked.length} onPress={() => onAll(!all)} /> : null}
          </Card>
        ) : ready ? (
          <CardList>
            {podiumTop.length > 0 ? <PostPodium key="podium" top={podiumTop} onOpen={handlePick} /> : null}
            {podiumRest.map((row) => (
              <Pressable
                key={row.key}
                accessibilityRole="button"
                accessibilityHint={t('Toont wie er op deze post staat', 'Shows who is in this post')}
                onPress={() => handlePick(toStanding(row))}
                style={({ pressed }) => [styles.rank, pressed && styles.pressed]}
              >
                <Text style={styles.place}>{row.place}</Text>
                <PostEmblem slug={row.key} size={34} />
                <View style={styles.flex}>
                  <Text style={[styles.name, row.mine && styles.mine]} numberOfLines={1}>
                    {row.name}
                  </Text>
                  {row.sub ? (
                    <Text style={styles.sub} numberOfLines={1}>
                      {row.mine ? `${row.sub}, ${t('jouw post', 'your post')}` : row.sub}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.time}>{formatSpan(row.seconds)}</Text>
              </Pressable>
            ))}
            {long ? <MoreButton key="alles" all={all} count={ranked.length} onPress={() => onAll(!all)} /> : null}
          </CardList>
        ) : (
          <Card>
            <Text style={styles.body}>
              {resource.error ? messageFor(resource.error) : t('Ranglijst ophalen...', 'Loading leaderboard...')}
            </Text>
          </Card>
        )}
      </View>
    </>
  );
});

/**
 * Eén persoon in het raster (december 2026, zoals YeolPumTa): de avatar met een groen
 * randje wie nu bezig is, een slotje wie zijn andere apps op slot heeft, de rang bij de
 * top drie, en de tijd. Een tik opent de cijfers; lang drukken moedigt aan of port, en
 * laat wie de groep maakte iemand verwijderen.
 */
const MemberTile = memo(function MemberTile({
  member,
  name,
  place,
  seconds,
  now,
  bird = null,
  onOpen,
  onNudge,
  nudged,
  onRemove,
}: {
  member: AppStudyMemberState;
  name: string;
  place: number;
  seconds: number;
  /** De lopende periode: dan telt wat iemand nu doet. */
  now: boolean;
  /** De vogel van de groep die deze persoon draagt (`BlokVogels.tsx`). */
  bird?: FigureKey | null;
  onOpen?: (member: AppStudyMemberState) => void;
  onNudge?: (member: AppStudyMemberState) => void;
  nudged: boolean;
  onRemove?: (member: AppStudyMemberState) => void;
}) {
  const live = now && member.studying;
  const paused = now && member.paused;
  // Wie in de lopende periode niet bezig is (pauze of helemaal niet), staat gedimd (15 december 2026).
  const idle = now && !live;
  // Hoe lang vandaag al, rond de avatar (`StudyStatus`): enkel in de lopende periode, want
  // het gaat over vandaag. Wie een trede heeft, draagt die in plaats van de groene rand.
  const tier = now ? studyTier(member.todaySeconds) : 0;
  const nudge = onNudge && !nudged ? (member.studying ? t('Aanmoedigen', 'Cheer on') : t('Porren', 'Nudge')) : null;
  const more = () => {
    if (!nudge && !onRemove) return;
    Alert.alert(member.name, undefined, [
      ...(nudge && onNudge ? [{ text: nudge, onPress: () => onNudge(member) }] : []),
      ...(onRemove
        ? [{ text: t('Uit de groep verwijderen', 'Remove from the group'), style: 'destructive' as const, onPress: () => onRemove(member) }]
        : []),
      { text: t('Annuleren', 'Cancel'), style: 'cancel' as const },
    ]);
  };
  const state = live ? t('nu bezig', 'studying now') : paused ? t('pauze', 'on a break') : null;
  const birdName = birdLabel(bird);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        `${place}. ${member.isYou ? t('Jij', 'You') : member.name}`,
        formatSpan(seconds),
        state,
        live && member.locked ? t('apps op slot', 'apps locked') : null,
        tier > 0 ? t(`vandaag al meer dan ${studyTierHours(tier)} uur`, `over ${studyTierHours(tier)} hours today`) : null,
        birdName,
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={t('Toont de cijfers', 'Shows the statistics')}
      accessibilityActions={[
        ...(nudge ? [{ name: 'nudge', label: nudge }] : []),
        ...(onRemove ? [{ name: 'remove', label: t('Uit de groep verwijderen', 'Remove from the group') }] : []),
      ]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'nudge') onNudge?.(member);
        if (event.nativeEvent.actionName === 'remove') onRemove?.(member);
      }}
      onPress={() => onOpen?.(member)}
      onLongPress={more}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={[styles.tileAvatar, tier > 0 ? idle && styles.tileDim : [live && styles.tileLive, paused && styles.tilePaused, idle && styles.tileDim]]}>
        <MemberAvatar member={member} size={TILE_AVATAR} ring={false} status={{ tier, live }} />
        {place <= 3 ? (
          <View style={[styles.badge, styles.badgeRank]}>
            <Text style={styles.badgeText}>{place}</Text>
          </View>
        ) : null}
        {bird ? (
          <View style={[styles.badge, styles.badgeBird]}>
            <BirdImage bird={bird} size={16} />
          </View>
        ) : null}
        {live && member.locked ? (
          <View style={[styles.badge, styles.badgeLock]}>
            <LockKeyhole color={COLORS.surface} size={10} />
          </View>
        ) : null}
      </View>
      <Text style={[styles.tileName, member.isYou && styles.mine]} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[styles.tileTime, live && styles.live]}>{formatSpan(seconds)}</Text>
    </Pressable>
  );
});

const TILE_AVATAR = 52;

/** Een keuze als tekst met een pijltje, die een blad opent. */
/**
 * Per persoon of per post, met één tik (december 2026): twee pillen naast elkaar in
 * plaats van een menu dat een blad opende.
 */
function ByToggle({ value, onChange }: { value: 'person' | 'post'; onChange: (next: 'person' | 'post') => void }) {
  return (
    <View style={styles.by} accessibilityRole="tablist">
      {(['person', 'post'] as const).map((item) => {
        const active = item === value;
        return (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(item)}
            hitSlop={{ top: 4, bottom: 4 }}
            style={[styles.byItem, active && styles.byItemOn]}
          >
            <Text style={[styles.byText, active && styles.byTextOn]} numberOfLines={1}>
              {item === 'post' ? t('Per post', 'Per post') : t('Per persoon', 'Per person')}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 56, paddingVertical: SPACING.xs },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.6 },
  stack: { flexDirection: 'row', alignItems: 'center' },
  // Een randje in de kleur van de achtergrond houdt ze uit elkaar.
  stackItem: { borderWidth: 2, borderColor: COLORS.paper },
  stacked: { marginLeft: -10 },
  rank: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 62 },
  // Breed genoeg voor drie cijfers: de praesidiumgroep telt er gauw zestig.
  place: { ...TYPE.small, fontFamily: FONTS.bold, minWidth: 22, color: COLORS.muted, fontVariant: ['tabular-nums'] },
  name: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  mine: { fontFamily: FONTS.bold },
  sub: { ...TYPE.small, color: COLORS.muted },
  time: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong, fontVariant: ['tabular-nums'] },
  dim: { color: COLORS.muted },
  body: { ...TYPE.body, color: COLORS.body },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0 },
  live: { color: COLORS.okInk },
  present: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 48 },
  presentText: { flex: 1, fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.strong },
  period: { gap: SPACING.lg },
  swipe: { gap: SPACING.lg },
  goal: { gap: SPACING.xs },
  nudge: { marginLeft: -SPACING.xs },
  pickers: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm, minHeight: 44, marginBottom: 4 },
  postSheetHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginBottom: SPACING.sm },
  by: { flexDirection: 'row', padding: 3, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  byItem: { height: 36, paddingHorizontal: 14, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  byItemOn: { backgroundColor: COLORS.selected },
  byText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body },
  byTextOn: { color: COLORS.onSelected },
  more: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  moreText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },
  hint: { ...TYPE.small, color: COLORS.muted, marginTop: SPACING.sm, paddingHorizontal: SPACING.xs },
  gridCard: { paddingHorizontal: SPACING.xs, paddingBottom: SPACING.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: SPACING.lg },
  tile: { width: '25%', alignItems: 'center', gap: 4, paddingHorizontal: 2 },
  tileAvatar: { padding: 3, borderRadius: 20, borderWidth: 3, borderColor: 'transparent' },
  tileLive: { borderColor: COLORS.okInk },
  tilePaused: { borderColor: COLORS.muted, borderStyle: 'dashed', opacity: 0.6 },
  tileDim: { opacity: 0.6 },
  badge: {
    position: 'absolute',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  badgeRank: { left: -6, top: -6, backgroundColor: COLORS.yellow },
  badgeLock: { right: -6, bottom: -6, backgroundColor: COLORS.okInk },
  badgeBird: { right: -8, top: -8, width: 26, height: 26, borderRadius: 13, backgroundColor: PIXEL.tiles.yellow },
  badgeText: { fontFamily: FONTS.bold, fontSize: 11, color: COLORS.onYellow },
  tileName: { maxWidth: '100%', fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.ink },
  tileTime: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.strong, fontVariant: ['tabular-nums'] },
});
