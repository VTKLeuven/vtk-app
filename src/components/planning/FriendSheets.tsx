import { CalendarPlus, Check, Clock, Eye, EyeOff, MapPin, Repeat, Trash2, User, UserPlus, Users } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppPlanning, AppPlanningSession } from '../../api/contract';
import { messageFor } from '../../api/useResource';
import { firstName, initials, sameLesson, type FriendLesson } from '../../planning/friends';
import { mondayOf, shortDay, TYPE_LABELS } from '../../planning/grid';
import type { FriendsHandle } from '../../planning/useFriends';
import type { PlanningHandle } from '../../planning/usePlanning';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Button, CardList } from '../ui';
import { t } from '../../i18n';
import { ActionRow, MetaLine, Sheet } from './PlanningSheets';

/** Wiens rooster je bekijkt, en of dat bij het jouwe komt of in de plaats ervan. */
export function FriendsSheet({
  visible,
  handle,
  onClose,
  onManage,
}: {
  visible: boolean;
  handle: FriendsHandle;
  onClose: () => void;
  /** Het scherm met je QR-code, de camera en de lijst. */
  onManage: () => void;
}) {
  const { friends, selected, mode } = handle;
  const waiting = handle.resource.data?.incoming?.length ?? 0;
  return (
    <Sheet visible={visible} title={t('Roosters van vrienden', "Friends' timetables")} onClose={onClose}>
      {friends.length === 0 ? (
        <Text style={styles.text}>
          {handle.resource.error && !handle.resource.data
            ? messageFor(handle.resource.error)
            : t('Zoek een vriend op naam, stuur een link naar je groepschat, of laat een vriend je QR-code scannen. Daarna zien jullie elkaars lessen en studietijd, en kan je een les van een vriend in je eigen rooster zetten.', "Search for a friend by name, send a link to your group chat, or let a friend scan your QR code. Then you see each other's classes and study time, and you can put a friend's class in your own timetable.")}
        </Text>
      ) : (
        <>
          <View style={styles.modes} accessibilityRole="radiogroup">
            {(
              [
                ['overlay', t('Bij mijn rooster', 'With my timetable')],
                ['only', t('Enkel vrienden', 'Friends only')],
              ] as const
            ).map(([value, label]) => (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ checked: mode === value }}
                onPress={() => handle.setMode(value)}
                style={[styles.mode, mode === value && styles.modeActive]}
              >
                <Text style={[styles.modeLabel, mode === value && styles.modeLabelActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <CardList>
            {friends.map((friend) => {
              const checked = selected.some((known) => known.id === friend.id);
              const note = !checked
                ? null
                : handle.empty.some((known) => known.id === friend.id)
                  ? t('Nog geen lessenrooster gekoppeld', 'No timetable linked yet')
                  : handle.failed.some((known) => known.id === friend.id)
                    ? t('Kon niet opgehaald worden', 'Could not be loaded')
                    : null;
              return (
                <Pressable
                  key={friend.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  accessibilityLabel={note ? `${friend.name}, ${note}` : friend.name}
                  onPress={() => handle.toggle(friend.id)}
                  style={({ pressed }) => [styles.friend, pressed && styles.pressed]}
                >
                  <FriendBadge name={friend.name} />
                  <View style={styles.flex}>
                    <Text style={styles.name}>{friend.name}</Text>
                    {note ? <Text style={styles.hint}>{note}</Text> : null}
                  </View>
                  <View style={[styles.box, checked && styles.boxOn]}>
                    {checked ? <Check size={16} color={COLORS.onSelectedAccent} strokeWidth={3} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </CardList>
        </>
      )}
      {waiting > 0 ? (
        <Text style={styles.text}>
          {waiting === 1
            ? t(`${handle.resource.data?.incoming?.[0]?.name ?? 'Iemand'} wil je vriend worden.`, `${handle.resource.data?.incoming?.[0]?.name ?? 'Someone'} wants to be your friend.`)
            : t(`${waiting} mensen willen je vriend worden.`, `${waiting} people want to be your friend.`)}
        </Text>
      ) : null}
      <Button
        label={
          waiting > 0
            ? t('Verzoeken bekijken', 'View requests')
            : friends.length === 0
              ? t('Vriend toevoegen', 'Add a friend')
              : t('Vrienden toevoegen of beheren', 'Add or manage friends')
        }
        variant={friends.length === 0 || waiting > 0 ? 'primary' : 'ghost'}
        onPress={() => {
          onClose();
          onManage();
        }}
      />
    </Sheet>
  );
}

/** De initialen van een vriend, zoals ze ook op zijn lessen staan. */
export function FriendBadge({ name }: { name: string }) {
  return (
    <View style={styles.badge} accessible={false}>
      <Text style={styles.badgeText}>{initials(name)}</Text>
    </View>
  );
}

const when = (session: { date: string; start: string }) => `${shortDay(session.date)} ${session.start}`;

/**
 * Een les van een vriend: in je eigen planning zetten, één keer of elke week, of
 * er weer uithalen. Heb je die week zelf een les van dezelfde soort voor dat vak
 * (je eigen reeks), dan vraagt de app na het toevoegen of die weg mag: samen
 * oefenzitting doen is in de praktijk altijd die twee samen.
 */
export function FriendLessonSheet({
  lesson,
  planning,
  handle,
  onClose,
}: {
  lesson: FriendLesson | null;
  planning: AppPlanning;
  handle: PlanningHandle;
  onClose: () => void;
}) {
  // De inhoud blijft staan terwijl het blad wegschuift; zie `SlideSheet`.
  const [shown, setShown] = useState(lesson);
  if (lesson && lesson !== shown) setShown(lesson);
  if (!shown) return null;

  const { session, friends } = shown;
  const { busy, run } = handle;
  const friend = friends[0];
  const names = friends.map((known) => known.name).join(', ');
  const own = planning.sessions.find((other) => sameLesson(other, session));
  // Uit de nieuwste planning en niet uit het blok: dat weet het enkel van je eigen rooster.
  const added = (planning.friendLessons ?? []).find((known) => known.sessions.some((other) => sameLesson(other, session)));

  const add = async (weekly: boolean) => {
    if (!(await run({ op: 'addFriendLesson', friendId: friend.id, uid: session.uid, weekly }))) return;
    const mine = planning.sessions.filter(
      (other) =>
        other.hidden === null &&
        other.subject === session.subject &&
        other.type === session.type &&
        mondayOf(other.date) === mondayOf(session.date) &&
        !sameLesson(other, session),
    );
    if (mine.length === 0) {
      onClose();
      return;
    }
    const list = mine.map(when).join(', ');
    Alert.alert(
      t('Je eigen les verbergen?', 'Hide your own class?'),
      weekly
        ? t(
            `Je hebt voor dit vak zelf ook: ${list}. Verberg je die elke week? Dat geldt ook op Burgieclan, en je kan het altijd terugzetten.`,
            `For this course you also have: ${list}. Hide it every week? This also applies on Burgieclan, and you can always undo it.`,
          )
        : t(
            `Je hebt voor dit vak zelf ook: ${list}. Verberg je die deze week? Dat geldt ook op Burgieclan, en je kan het altijd terugzetten.`,
            `For this course you also have: ${list}. Hide it this week? This also applies on Burgieclan, and you can always undo it.`,
          ),
      [
        { text: t('Laten staan', 'Keep it'), style: 'cancel', onPress: onClose },
        { text: t('Verbergen', 'Hide'), onPress: () => void hide(mine, weekly).then(onClose) },
      ],
    );
  };

  const hide = async (sessions: AppPlanningSession[], weekly: boolean) => {
    for (const other of sessions) {
      const ok = await run(
        weekly ? { op: 'addRule', uid: other.uid, action: 'hide' } : { op: 'hide', uid: other.uid, value: true },
      );
      if (!ok) return;
    }
  };

  const unhide = (hidden: AppPlanningSession) =>
    run(
      hidden.hidden === 'rule' && hidden.hiddenRule
        ? { op: 'removeRule', id: hidden.hiddenRule }
        : { op: 'hide', uid: hidden.uid, value: false },
    );

  return (
    <Sheet visible={lesson !== null} title={session.course} onClose={onClose}>
      <Text style={styles.kicker}>
        {TYPE_LABELS[session.type] ?? TYPE_LABELS.other}
        {session.code ? `, ${session.code}` : ''}
      </Text>
      <View style={styles.meta}>
        <MetaLine icon={Clock} text={`${shortDay(session.date)}, ${session.end ? `${session.start} - ${session.end}` : session.start}`} />
        <MetaLine icon={MapPin} text={session.location} />
        <MetaLine icon={Users} text={names} />
        <MetaLine icon={User} text={session.people} muted />
      </View>
      <View style={styles.actions}>
        {own && own.hidden === null ? (
          <Text style={styles.text}>{t('Deze les staat ook in jouw rooster.', 'This class is also in your timetable.')}</Text>
        ) : own ? (
          <ActionRow
            icon={Eye}
            label={own.hidden === 'rule' ? t('Elke week weer tonen in mijn rooster', 'Show in my timetable every week again') : t('Weer tonen in mijn rooster', 'Show in my timetable again')}
            hint={t('Deze les staat in je eigen rooster, maar je verborg ze.', 'This class is in your own timetable, but you hid it.')}
            disabled={busy}
            onPress={() => void unhide(own).then((ok) => ok && onClose())}
          />
        ) : added ? (
          <>
            {added.weekly ? (
              <ActionRow
                icon={EyeOff}
                label={t('Enkel deze week weghalen', 'Remove this week only')}
                disabled={busy}
                onPress={() =>
                  void run({
                    op: 'removeFriendLesson',
                    id: added.id,
                    uid: added.sessions.find((other) => sameLesson(other, session))?.uid ?? session.uid,
                  }).then((ok) => ok && onClose())
                }
              />
            ) : null}
            <ActionRow
              icon={Trash2}
              label={added.weekly ? t('Elke week uit mijn rooster halen', 'Remove from my timetable every week') : t('Uit mijn rooster halen', 'Remove from my timetable')}
              hint={t('Het rooster van je vriend verandert niet.', "Your friend's timetable does not change.")}
              destructive
              disabled={busy}
              onPress={() => void run({ op: 'removeFriendLesson', id: added.id, uid: null }).then((ok) => ok && onClose())}
            />
          </>
        ) : (
          <>
            <ActionRow
              icon={CalendarPlus}
              label={t('Deze les in mijn rooster zetten', 'Put this class in my timetable')}
              hint={t('Enkel deze ene keer.', 'Just this once.')}
              disabled={busy}
              onPress={() => void add(false)}
            />
            <ActionRow
              icon={Repeat}
              label={t('Elke week in mijn rooster zetten', 'Put it in my timetable every week')}
              hint={t(
                `Elke les van dit vak op deze dag en dit uur, zoals bij ${firstName(friend.name)}.`,
                `Every class of this course on this day at this time, as ${firstName(friend.name)} has it.`,
              )}
              disabled={busy}
              onPress={() => void add(true)}
            />
          </>
        )}
      </View>
      {own ? null : (
        <Text style={styles.hint}>
          {t('Een les van een vriend staat in de app, en nog niet op Burgieclan of in je geëxporteerde agenda.', "A friend's class shows in the app, and not yet on Burgieclan or in your exported calendar.")}
        </Text>
      )}
    </Sheet>
  );
}

/** De knop in de lege hoek linksboven in het raster: zo kost hij geen plaats. */
export function FriendsCorner({ width, count, onPress }: { width: number; count: number; onPress: () => void }) {
  const Icon = count > 0 ? Users : UserPlus;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        count > 0
          ? t(`Roosters van vrienden, ${count} gekozen`, `Friends' timetables, ${count} selected`)
          : t('Roosters van vrienden', "Friends' timetables")
      }
      onPress={onPress}
      hitSlop={10}
      style={({ pressed }) => [styles.corner, { width }, pressed && styles.pressed]}
    >
      <View style={[styles.cornerIcon, count > 0 && styles.cornerActive]}>
        <Icon size={15} color={count > 0 ? COLORS.onYellow : COLORS.ink} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  text: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  kicker: { ...TYPE.kicker, color: COLORS.muted, textTransform: 'uppercase' },
  meta: { gap: 6 },
  actions: { borderTopWidth: 1, borderTopColor: COLORS.line2, marginTop: SPACING.xs, paddingTop: SPACING.xs },
  modes: { flexDirection: 'row', padding: 3, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  mode: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill },
  modeActive: { backgroundColor: COLORS.selected },
  modeLabel: { fontFamily: FONTS.semibold, fontSize: 13.5, color: COLORS.body },
  modeLabelActive: { color: COLORS.onSelected },
  friend: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: 12 },
  name: { ...TYPE.cardTitle, color: COLORS.ink },
  badge: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.band,
  },
  badgeText: { fontFamily: FONTS.bold, fontSize: 13, color: COLORS.onDark },
  box: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: COLORS.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  corner: { alignItems: 'center', justifyContent: 'center' },
  cornerIcon: { width: 28, height: 28, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.paper2 },
  cornerActive: { backgroundColor: COLORS.yellow },
  pressed: { opacity: 0.6 },
});
