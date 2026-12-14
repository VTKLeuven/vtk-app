import { Check, ChevronDown, ChevronRight, MessageCircle, PencilLine, Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { AppStudyExam, AppStudyGroup, AppStudyGroupExams, AppStudyMemberState } from '../../api/contract';
import { STUDY_EXAM_MESSAGE_MAX } from '../../api/contract';
import { fetchStudyGroupExams, wishExamLuck } from '../../api/endpoints';
import { useResource } from '../../api/useResource';
import {
  examDayLabel,
  examLine,
  examStarted,
  examWhen,
  firstName,
  personColors,
  weeksBetween,
  WISH_SUGGESTIONS,
  wishProblem,
} from '../../exams';
import { LANG, t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { dayNumber, daysBetween, mondayOf, weekdayShort } from '../../planning/grid';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { CARD_SHADOW } from '../HomeSection';
import { Sheet } from '../planning/PlanningSheets';
import { Button, SectionHeading } from '../ui';
import { MemberAvatar, Segments } from './blokArt';
import { InfoButton } from './InfoButton';

/**
 * De examens van een groep (december 2026): een examenkalender zoals de spreadsheet waar
 * een blokgroep ze eerder in bijhield (per dag wie, in zijn kleur), en daaronder de
 * eerstvolgende, met "Succes 🍀" en een eigen berichtje. In de praesidiumgroep (tachtig
 * mensen) is het anders: standaard enkel je eigen post, en bij Iedereen per dag hoeveel,
 * met de examens van die dag per post.
 *
 * Het klavertje is de enige emoji in de app, op uitdrukkelijke vraag (regel 6 in AGENTS.md).
 */

/** Hoeveel examens de lijst eerst toont; "Toon meer" voegt er zoveel bij. */
const LIST_STEP = 6;
/** Zoveel weken toont de kalender hoogstens, vanaf de eerste week met een examen. */
const MAX_WEEKS = 10;
/** Zoveel namen passen in een vakje; de rest wordt "+2". */
const BARS = 3;

type Scope = 'post' | 'all';

export function GroupExams({ group }: { group: AppStudyGroup }) {
  const router = useTabRouter();
  const resource = useResource<AppStudyGroupExams>(
    'studiegroep-examens',
    () => fetchStudyGroupExams(group.id, LANG),
    group.id,
  );
  const data = resource.data;
  const [selected, setSelected] = useState<string | null>(null);
  const [wished, setWished] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState(LIST_STEP);
  const praesidium = group.kind === 'praesidium';
  const [scope, setScope] = useState<Scope>('post');

  const memberOf = useMemo(() => new Map(group.members.map((member) => [member.userId, member])), [group.members]);
  const colorOf = useMemo(() => personColors(group.members), [group.members]);
  const me = group.members.find((member) => member.isYou);
  const myPosts = useMemo(() => postsOf(me), [me]);

  const exams = useMemo(() => {
    const all = (data?.exams ?? []).filter((exam) => memberOf.has(exam.userId));
    if (!praesidium || scope === 'all') return all;
    // Mijn post: wie een post met je deelt, en jezelf.
    return all.filter((exam) => {
      const member = memberOf.get(exam.userId);
      return member?.isYou || postsOf(member).some((post) => myPosts.includes(post));
    });
  }, [data, memberOf, praesidium, scope, myPosts]);

  const openPlanning = () =>
    router.push({ pathname: '/kalender', params: { tab: 'planning', blok: '1', n: String(Date.now()) } });

  const info = (
    <InfoButton
      title={t('Examens in de groep', 'Exams in the group')}
      text={t(
        'Je examens vul je in onder Kalender › Planning › Blok. Je groepen zien er het vak, de dag en het uur van, je taken niet; daar zet je het delen ook uit. Een examendag telt niet mee voor je dagdoel en breekt je reeks niet. Wie examen heeft, kan je één keer succes wensen, tot het examen begint: met één tik, of met een eigen berichtje.',
        'You add your exams under Calendar › Planning › Exams. Your groups see the course, the day and the time, not your tasks; that is also where you stop sharing them. An exam day does not count towards your daily goal and does not break your streak. You can wish someone luck once per exam until it starts: with one tap, or with a message of your own.',
      )}
    />
  );

  if (!data) {
    return (
      <>
        <SectionHeading right={info}>{t('Examens', 'Exams')}</SectionHeading>
        <View style={styles.loading}>
          {resource.error ? (
            <Text style={styles.hint}>{t('De examens konden niet geladen worden.', 'The exams could not be loaded.')}</Text>
          ) : (
            <ActivityIndicator color={COLORS.muted} />
          )}
        </View>
      </>
    );
  }

  const today = data.today;
  const day = selected ?? today;
  const markWished = (id: string) => setWished((previous) => new Set(previous).add(id));
  const withWish = (exam: AppStudyExam): AppStudyExam => (wished.has(exam.id) ? { ...exam, wished: true } : exam);

  return (
    <>
      <SectionHeading right={info}>{t('Examens', 'Exams')}</SectionHeading>
      {praesidium ? (
        <Segments
          value={scope}
          options={[
            { value: 'post', label: t('Mijn post', 'My post') },
            { value: 'all', label: t(`Iedereen (${group.members.length})`, `Everyone (${group.members.length})`) },
          ]}
          onChange={(next) => {
            setScope(next);
            setShown(LIST_STEP);
          }}
        />
      ) : null}

      {exams.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('Nog geen examens', 'No exams yet')}</Text>
          <Text style={styles.hint}>
            {data.shareExams
              ? t(
                  'Wie zijn examens invult onder Planning › Blok, staat hier met zijn kleur in de kalender.',
                  'Anyone who adds their exams under Planning › Exams shows up here in their colour.',
                )
              : t(
                  'Je deelt je examens niet met je groepen. Dat zet je aan onder Planning › Blok.',
                  'You are not sharing your exams with your groups. Turn it on under Planning › Exams.',
                )}
          </Text>
          <Button label={t('Naar je examens', 'Go to your exams')} variant="ghost" onPress={openPlanning} />
        </View>
      ) : (
        <>
          <ExamCalendar
            exams={exams}
            today={today}
            selected={day}
            heat={praesidium && scope === 'all'}
            memberOf={memberOf}
            colorOf={colorOf}
            onSelect={(next) => {
              setSelected(next === today ? null : next);
              setShown(LIST_STEP);
            }}
          />
          {praesidium && scope === 'all' ? (
            <DayByPost
              exams={exams.filter((exam) => exam.date === day).map(withWish)}
              day={day}
              today={today}
              memberOf={memberOf}
              myPosts={myPosts}
              onWished={markWished}
            />
          ) : (
            <ExamList
              exams={exams.filter((exam) => exam.date >= day).map(withWish)}
              day={day}
              today={today}
              shown={shown}
              memberOf={memberOf}
              onMore={() => setShown((count) => count + LIST_STEP)}
              onToday={day === today ? undefined : () => setSelected(null)}
              onWished={markWished}
              onOwn={openPlanning}
            />
          )}
        </>
      )}
      {!data.shareExams && exams.length > 0 ? (
        <Text style={styles.hint}>
          {t('Je deelt je eigen examens niet; dat zet je aan onder Planning › Blok.', 'You are not sharing your own exams; turn it on under Planning › Exams.')}
        </Text>
      ) : null}
    </>
  );
}

function postsOf(member: AppStudyMemberState | undefined): string[] {
  return member?.post ? member.post.split(' · ') : [];
}

function nameOf(member: AppStudyMemberState | undefined): string {
  if (!member) return t('Iemand', 'Someone');
  return member.isYou ? t('Jij', 'You') : firstName(member.name);
}

// -----------------------------------------------------------------------------
// De kalender
// -----------------------------------------------------------------------------

function ExamCalendar({
  exams,
  today,
  selected,
  heat,
  memberOf,
  colorOf,
  onSelect,
}: {
  exams: AppStudyExam[];
  today: string;
  selected: string;
  /** In de praesidiumgroep bij Iedereen: per dag hoeveel, in plaats van wie. */
  heat: boolean;
  memberOf: Map<string, AppStudyMemberState>;
  colorOf: Map<string, string>;
  onSelect: (day: string) => void;
}) {
  const byDay = useMemo(() => {
    const map = new Map<string, AppStudyExam[]>();
    for (const exam of exams) {
      const list = map.get(exam.date);
      if (list) list.push(exam);
      else map.set(exam.date, [exam]);
    }
    return map;
  }, [exams]);
  const first = exams[0].date < today ? exams[0].date : today;
  const last = exams[exams.length - 1].date > today ? exams[exams.length - 1].date : today;
  const weeks = weeksBetween(first, last, mondayOf).slice(0, MAX_WEEKS);
  const people = [...new Set(exams.map((exam) => exam.userId))];

  return (
    <View style={[styles.card, styles.calendar]}>
      <View style={styles.weekRow}>
        {weeks[0].map((date) => (
          <Text key={date} style={styles.weekday}>
            {weekdayShort(date)}
          </Text>
        ))}
      </View>
      {weeks.map((week) => (
        <View key={week[0]} style={styles.weekRow}>
          {week.map((date) => {
            const list = byDay.get(date) ?? [];
            const past = date < today;
            const isSelected = date === selected;
            const label = `${examDayLabel(date, today)}, ${
              list.length === 0
                ? t('geen examens', 'no exams')
                : list.map((exam) => `${nameOf(memberOf.get(exam.userId))}: ${examLine(exam)}`).join(', ')
            }`;
            return (
              <Pressable
                key={date}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: isSelected }}
                onPress={() => onSelect(date)}
                style={[
                  styles.cell,
                  heat ? styles.heatCell : null,
                  heat && list.length > 0 ? { backgroundColor: heatColor(list.length) } : null,
                  isSelected && styles.cellSelected,
                  past && styles.past,
                ]}
              >
                <Text style={[styles.dayNumber, date === today && styles.dayToday]}>{dayNumber(date)}</Text>
                {heat ? (
                  list.length > 0 ? (
                    <Text style={styles.heatCount}>{list.length}</Text>
                  ) : null
                ) : (
                  <>
                    {list.slice(0, BARS).map((exam) => (
                      <View key={exam.id} style={[styles.bar, { backgroundColor: colorOf.get(exam.userId) ?? COLORS.muted }]}>
                        <Text style={styles.barText} numberOfLines={1}>
                          {nameOf(memberOf.get(exam.userId))}
                        </Text>
                      </View>
                    ))}
                    {list.length > BARS ? <Text style={styles.more}>+{list.length - BARS}</Text> : null}
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
      {heat ? (
        <View style={styles.legend}>
          <Text style={styles.legendText}>{t('minder', 'fewer')}</Text>
          {[1, 4, 8].map((count) => (
            <View key={count} style={[styles.heatSwatch, { backgroundColor: heatColor(count) }]} />
          ))}
          <Text style={styles.legendText}>{t('meer', 'more')}</Text>
        </View>
      ) : (
        <View style={styles.legend}>
          {people.map((userId) => (
            <View key={userId} style={styles.legendItem}>
              <View style={[styles.legendSwatch, { backgroundColor: colorOf.get(userId) ?? COLORS.muted }]} />
              <Text style={styles.legendText}>{nameOf(memberOf.get(userId))}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/** Hoe druk een dag is in de praesidiumgroep: lichtgeel, geel, dieper geel. */
function heatColor(count: number): string {
  if (count >= 8) return COLORS.yellowDeep;
  if (count >= 4) return COLORS.yellow;
  return COLORS.lowBg;
}

// -----------------------------------------------------------------------------
// De lijst
// -----------------------------------------------------------------------------

function ExamList({
  exams,
  day,
  today,
  shown,
  memberOf,
  onMore,
  onToday,
  onWished,
  onOwn,
}: {
  exams: AppStudyExam[];
  day: string;
  today: string;
  shown: number;
  memberOf: Map<string, AppStudyMemberState>;
  onMore: () => void;
  onToday?: () => void;
  onWished: (id: string) => void;
  onOwn: () => void;
}) {
  const visible = exams.slice(0, shown);
  const days = [...new Set(visible.map((exam) => exam.date))];
  return (
    <View style={styles.card}>
      <View style={styles.listHead}>
        <Text style={styles.cardTitle}>
          {day === today ? t('Eerstvolgende', 'Coming up') : t(`Vanaf ${examDayLabel(day, today).toLowerCase()}`, `From ${examDayLabel(day, today).toLowerCase()}`)}
        </Text>
        {onToday ? (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={onToday}>
            <Text style={styles.link}>{t('Naar vandaag', 'Back to today')}</Text>
          </Pressable>
        ) : null}
      </View>
      {visible.length === 0 ? (
        <Text style={styles.hint}>{t('Vanaf die dag staan er geen examens meer.', 'No more exams from that day on.')}</Text>
      ) : (
        days.map((date) => (
          <View key={date}>
            <Text style={styles.kicker}>{examDayLabel(date, today).toUpperCase()}</Text>
            {visible
              .filter((exam) => exam.date === date)
              .map((exam) => (
                <ExamRow key={exam.id} exam={exam} member={memberOf.get(exam.userId)} today={today} onWished={onWished} />
              ))}
          </View>
        ))
      )}
      {exams.length > shown ? (
        <Pressable accessibilityRole="button" onPress={onMore} style={styles.moreRow}>
          <Text style={styles.link}>{t('Toon meer', 'Show more')}</Text>
        </Pressable>
      ) : null}
      <Pressable accessibilityRole="button" onPress={onOwn} style={({ pressed }) => [styles.footRow, pressed && styles.pressed]}>
        <Text style={styles.footText}>{t('Je eigen examens', 'Your own exams')}</Text>
        <ChevronRight color={COLORS.muted} size={18} />
      </Pressable>
    </View>
  );
}

function ExamRow({
  exam,
  member,
  today,
  onWished,
}: {
  exam: AppStudyExam;
  member: AppStudyMemberState | undefined;
  today: string;
  onWished: (id: string) => void;
}) {
  return (
    <View style={styles.row}>
      {member ? <MemberAvatar member={member} size={36} ring={false} /> : <View style={styles.avatarGap} />}
      <View style={styles.rowText}>
        <Text style={styles.rowName} numberOfLines={1}>
          {nameOf(member)}
        </Text>
        <Text style={styles.rowDetail} numberOfLines={1}>
          {examLine(exam)}
        </Text>
      </View>
      <ExamStatus exam={exam} name={nameOf(member)} today={today} onWished={onWished} />
    </View>
  );
}

/** Rechts in een rij: "2 wensen" bij je eigen examen, "Gewenst", of de knoppen. */
function ExamStatus({
  exam,
  name,
  today,
  onWished,
}: {
  exam: AppStudyExam;
  name: string;
  today: string;
  onWished: (id: string) => void;
}) {
  if (exam.wishes !== undefined) {
    return exam.wishes > 0 ? (
      <Text style={styles.ok}>{exam.wishes === 1 ? t('1 wens', '1 wish') : t(`${exam.wishes} wensen`, `${exam.wishes} wishes`)}</Text>
    ) : null;
  }
  if (exam.wished) return <Wished />;
  if (examStarted(exam, today)) return null;
  return <WishButtons exam={exam} name={name} today={today} compact onWished={onWished} />;
}

export function Wished() {
  return (
    <View style={styles.wished}>
      <Check color={COLORS.okInk} size={14} strokeWidth={2.6} />
      <Text style={styles.ok}>{t('Gewenst', 'Wished')}</Text>
    </View>
  );
}

// -----------------------------------------------------------------------------
// De praesidiumgroep bij Iedereen: één dag, per post
// -----------------------------------------------------------------------------

function DayByPost({
  exams,
  day,
  today,
  memberOf,
  myPosts,
  onWished,
}: {
  exams: AppStudyExam[];
  day: string;
  today: string;
  memberOf: Map<string, AppStudyMemberState>;
  myPosts: string[];
  onWished: (id: string) => void;
}) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const groups = useMemo(() => {
    const map = new Map<string, AppStudyExam[]>();
    for (const exam of exams) {
      const post = postsOf(memberOf.get(exam.userId))[0] ?? t('Zonder post', 'No post');
      const list = map.get(post);
      if (list) list.push(exam);
      else map.set(post, [exam]);
    }
    // Je eigen post eerst, dan de drukste.
    return [...map.entries()].sort(
      ([a, x], [b, y]) => Number(myPosts.includes(b)) - Number(myPosts.includes(a)) || y.length - x.length,
    );
  }, [exams, memberOf, myPosts]);

  return (
    <View style={styles.card}>
      <View style={styles.listHead}>
        <Text style={styles.cardTitle}>{examDayLabel(day, today)}</Text>
        <Text style={styles.rowDetail}>
          {exams.length === 1 ? t('1 examen', '1 exam') : t(`${exams.length} examens`, `${exams.length} exams`)}
        </Text>
      </View>
      {exams.length === 0 ? <Text style={styles.hint}>{t('Niemand heeft die dag examen.', 'Nobody has an exam that day.')}</Text> : null}
      {groups.map(([post, list]) => {
        const mine = myPosts.includes(post);
        const expanded = mine || open.has(post);
        return (
          <View key={post} style={styles.post}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              disabled={mine}
              onPress={() =>
                setOpen((previous) => {
                  const next = new Set(previous);
                  if (next.has(post)) next.delete(post);
                  else next.add(post);
                  return next;
                })
              }
              style={styles.postHead}
            >
              <View style={styles.stack}>
                {list.slice(0, 3).map((exam, index) => {
                  const member = memberOf.get(exam.userId);
                  return member ? (
                    <View key={exam.id} style={[styles.stackItem, index > 0 && styles.stackOverlap]}>
                      <MemberAvatar member={member} size={24} ring={false} />
                    </View>
                  ) : null;
                })}
              </View>
              <View style={styles.rowText}>
                <Text style={styles.rowName} numberOfLines={1}>
                  {mine ? t(`${post}, jouw post`, `${post}, your post`) : post}
                </Text>
                {expanded ? null : (
                  <Text style={styles.rowDetail} numberOfLines={1}>
                    {list.map((exam) => nameOf(memberOf.get(exam.userId))).join(', ')}
                  </Text>
                )}
              </View>
              {mine ? null : expanded ? <ChevronDown color={COLORS.muted} size={18} /> : <ChevronRight color={COLORS.muted} size={18} />}
            </Pressable>
            {expanded
              ? list.map((exam) => (
                  <ExamRow key={exam.id} exam={exam} member={memberOf.get(exam.userId)} today={today} onWished={onWished} />
                ))
              : null}
          </View>
        );
      })}
    </View>
  );
}

// -----------------------------------------------------------------------------
// Succes wensen
// -----------------------------------------------------------------------------

/**
 * "Succes 🍀" in één tik, en ernaast een rond knopje voor een eigen berichtje.
 * `compact`: "Succes 🍀" in een rij; anders "Wens Marie succes 🍀" over de breedte (Home).
 */
export function WishButtons({
  exam,
  name,
  today,
  compact = false,
  onWished,
}: {
  exam: AppStudyExam;
  name: string;
  today: string;
  compact?: boolean;
  onWished: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const send = async (message: string | null) => {
    setBusy(true);
    try {
      await wishExamLuck(exam.id, message, LANG);
      setWriting(false);
      onWished(exam.id);
    } catch (error) {
      Alert.alert(t('Niet verstuurd', 'Not sent'), wishProblem(error));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[styles.wishButtons, !compact && styles.wishButtonsWide]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Wens ${name} succes`, `Wish ${name} good luck`)}
        accessibilityState={{ busy, disabled: busy }}
        disabled={busy}
        onPress={() => void send(null)}
        style={({ pressed }) => [styles.wish, !compact && styles.wishWide, (pressed || busy) && styles.pressed]}
      >
        <Text style={styles.wishText} numberOfLines={1}>
          {compact ? t('Succes 🍀', 'Good luck 🍀') : t(`Wens ${name} succes 🍀`, `Wish ${name} luck 🍀`)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(`Eigen berichtje aan ${name}`, `Your own message to ${name}`)}
        disabled={busy}
        hitSlop={4}
        onPress={() => setWriting(true)}
        style={({ pressed }) => [styles.message, !compact && styles.messageWide, pressed && styles.pressed]}
      >
        <MessageCircle color={COLORS.strong} size={17} />
      </Pressable>
      {writing ? (
        <WishSheet
          name={name}
          when={`${exam.subject}, ${examWhen(exam, today)}`}
          busy={busy}
          onSend={(message) => void send(message)}
          onClose={() => setWriting(false)}
        />
      ) : null}
    </View>
  );
}

function WishSheet({
  name,
  when,
  busy,
  onSend,
  onClose,
}: {
  name: string;
  when: string;
  busy: boolean;
  onSend: (message: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const clean = text.trim();
  return (
    <Sheet visible title={t(`Bericht aan ${name}`, `Message to ${name}`)} onClose={onClose}>
      <Text style={styles.hint}>{when}</Text>
      <View style={styles.chips}>
        {WISH_SUGGESTIONS.map((suggestion) => (
          <Pressable
            key={suggestion}
            accessibilityRole="button"
            onPress={() => setText(suggestion)}
            style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
          >
            <Text style={styles.chipText}>{suggestion}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={text}
        onChangeText={setText}
        maxLength={STUDY_EXAM_MESSAGE_MAX}
        multiline
        autoFocus
        placeholder={t('Je berichtje', 'Your message')}
        placeholderTextColor={COLORS.muted}
        accessibilityLabel={t('Je berichtje', 'Your message')}
        style={styles.input}
      />
      <View style={styles.sheetFoot}>
        <Text style={styles.counter}>{t(`${name} krijgt het als melding, met het klavertje.`, `${name} gets it as a notification, with the clover.`)}</Text>
        <Text style={styles.counter}>
          {text.length}/{STUDY_EXAM_MESSAGE_MAX}
        </Text>
      </View>
      <Button label={t('Stuur 🍀', 'Send 🍀')} busy={busy} disabled={clean.length === 0} onPress={() => onSend(clean)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.md,
    gap: SPACING.sm,
    ...CARD_SHADOW,
  },
  loading: { paddingVertical: SPACING.lg, alignItems: 'center' },
  cardTitle: { ...TYPE.cardTitle, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  calendar: { gap: 3, paddingHorizontal: SPACING.sm },
  weekRow: { flexDirection: 'row', gap: 3 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: FONTS.semibold, fontSize: 11, color: COLORS.muted, paddingBottom: 2 },
  cell: {
    flex: 1,
    minHeight: 58,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 2,
    gap: 2,
  },
  heatCell: { minHeight: 46, alignItems: 'center' },
  cellSelected: { borderWidth: 2, borderColor: COLORS.strong },
  past: { opacity: 0.45 },
  dayNumber: {
    alignSelf: 'flex-end',
    fontFamily: FONTS.semibold,
    fontSize: 11,
    lineHeight: 15,
    color: COLORS.ink,
    paddingHorizontal: 3,
    borderRadius: 7,
    overflow: 'hidden',
  },
  dayToday: { backgroundColor: COLORS.selected, color: COLORS.onSelectedAccent },
  bar: { borderRadius: 4, paddingHorizontal: 3 },
  barText: { fontFamily: FONTS.semibold, fontSize: 10, lineHeight: 14, color: COLORS.onDark },
  more: { fontFamily: FONTS.semibold, fontSize: 10, color: COLORS.muted, paddingLeft: 2 },
  heatCount: { fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.onYellow },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.sm, paddingTop: SPACING.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendSwatch: { width: 10, height: 10, borderRadius: 3 },
  legendText: { ...TYPE.small, color: COLORS.body },
  heatSwatch: { width: 18, height: 12, borderRadius: 3 },
  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  link: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  kicker: { ...TYPE.kicker, color: COLORS.muted, paddingTop: SPACING.sm, paddingBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: 6 },
  avatarGap: { width: 36, height: 36 },
  rowText: { flex: 1, minWidth: 0 },
  rowName: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  rowDetail: { ...TYPE.small, color: COLORS.muted },
  ok: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.okInk },
  wished: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  moreRow: { paddingVertical: SPACING.sm },
  footRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
    paddingTop: SPACING.md,
    marginTop: SPACING.xs,
  },
  footText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  pressed: { opacity: 0.6 },
  post: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line, paddingTop: SPACING.sm },
  postHead: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 44 },
  stack: { flexDirection: 'row', width: 62 },
  stackItem: { borderRadius: 9, borderWidth: 2, borderColor: COLORS.surface },
  stackOverlap: { marginLeft: -9 },
  wishButtons: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wishButtonsWide: { alignSelf: 'stretch', gap: SPACING.sm },
  wish: {
    height: 36,
    borderRadius: 18,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.selected,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wishWide: { flex: 1, height: 44, borderRadius: 22 },
  wishText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.onSelected },
  message: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.line2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageWide: { width: 44, height: 44, borderRadius: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, paddingVertical: SPACING.sm },
  chip: { borderWidth: 1, borderColor: COLORS.line2, borderRadius: RADIUS.pill, paddingHorizontal: SPACING.md, paddingVertical: 8 },
  chipText: { ...TYPE.small, color: COLORS.body },
  input: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    ...TYPE.body,
    color: COLORS.ink,
    textAlignVertical: 'top',
  },
  sheetFoot: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.sm, paddingVertical: SPACING.sm },
  counter: { ...TYPE.small, color: COLORS.muted, flexShrink: 1 },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    ...CARD_SHADOW,
  },
  nextIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.lowBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextChip: {
    fontFamily: FONTS.semibold,
    fontSize: 13,
    color: COLORS.lowInk,
    backgroundColor: COLORS.lowBg,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
    overflow: 'hidden',
  },
});

// -----------------------------------------------------------------------------
// Blokken: je volgende examen
// -----------------------------------------------------------------------------

/**
 * Onder de tegels op Blokken, boven je grote bouwwerk: je volgende examen uit je
 * blokkalender, of de vraag om ze in te vullen. Een tik opent Planning › Blok.
 */
export function NextExamCard({ exams, today }: { exams: { subjectLabel: string; date: string; time: string | null }[]; today: string }) {
  const router = useTabRouter();
  const next = exams
    .filter((exam) => !examStarted(exam, today))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99'))[0];
  const days = next ? daysBetween(today, next.date) : 0;
  const title = next
    ? `${next.subjectLabel}, ${examWhen(next, today)}`
    : t('Vul je examens in', 'Add your exams');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={next ? t(`Volgend examen: ${title}`, `Next exam: ${title}`) : title}
      onPress={() => router.push({ pathname: '/kalender', params: { tab: 'planning', blok: '1', n: String(Date.now()) } })}
      style={({ pressed }) => [styles.next, pressed && styles.pressed]}
    >
      <View style={styles.nextIcon}>
        {next ? <PencilLine color={COLORS.lowInk} size={20} /> : <Plus color={COLORS.lowInk} size={20} />}
      </View>
      <View style={styles.rowText}>
        {next ? <Text style={styles.kicker}>{t('VOLGEND EXAMEN', 'NEXT EXAM')}</Text> : null}
        <Text style={styles.rowName} numberOfLines={next ? 1 : 2}>
          {title}
        </Text>
        {next ? null : (
          <Text style={styles.rowDetail}>
            {t(
              'Dan ziet je groep wanneer je examen hebt, en telt die dag niet mee voor je dagdoel.',
              'Your group then sees when you have an exam, and that day does not count towards your daily goal.',
            )}
          </Text>
        )}
      </View>
      {next && days > 0 ? (
        <Text style={styles.nextChip}>{days === 1 ? t('morgen', 'tomorrow') : t(`over ${days} dagen`, `in ${days} days`)}</Text>
      ) : (
        <ChevronRight color={COLORS.muted} size={18} />
      )}
    </Pressable>
  );
}
