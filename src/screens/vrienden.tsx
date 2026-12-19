import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import type { AppFriend, AppFriendCode, AppFriendError, AppFriendLink, AppFriends } from '../api/contract';
import {
  addFriend,
  createFriendLink,
  fetchFriendCode,
  fetchFriendInvite,
  fetchFriendLink,
  fetchFriends,
  removeFriend,
} from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { PageHead } from '../components/PageHead';
import { FriendBadge } from '../components/planning/FriendSheets';
import { QrScanner } from '../components/QrScanner';
import { Button, Card, CardList, SectionHeading } from '../components/ui';
import { VtkQr } from '../components/VtkQr';
import { formatShortDate } from '../format';
import { useTabRouter } from '../navigation';
import { scanKindOf } from '../scanKind';
import { useApp } from '../state/app';
import { writeCache } from '../storage';
import { COLORS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { LANG, t } from '../i18n';
import { useScreenSize } from '../layout';

/** Hoe vaak we kijken of iemand je code scande, zolang ze op het scherm staat. */
const POLL_MS = 3_000;

/**
 * Vrienden: een link sturen, je QR-code tonen of die van een ander scannen, en de lijst.
 *
 * **De link is voor een groepschat** (december 2026): `vtk.be/vriend/<code>`, veertien
 * dagen geldig, en de site stuurt door naar dit scherm met `?link=`. Iedereen die hem
 * opent en bevestigt, wordt je vriend. Die ene bevestiging moet: je deelt er ook je
 * eigen rooster mee. Een nieuwe link maken zet de vorige uit.
 *
 * Er is bewust geen zoekveld. Je QR-code vervalt na vijf minuten en vernieuwt zichzelf, zodat een foto ervan
 * niemand blijvend toont waar je zit. Wie ze toont, ziet de nieuwe vriend vanzelf
 * in de lijst verschijnen.
 */
export default function VriendenScreen() {
  const { link } = useLocalSearchParams<{ link?: string }>();
  const { viewer } = useApp();
  const router = useTabRouter();
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<AppFriends | null>(null);
  const resource = useResource('vrienden', fetchFriends, '', viewer !== null);
  const friends = (fresh ?? resource.data)?.friends ?? [];

  // Wie we al kenden, om te zien wie erbij kwam terwijl je code openstond.
  const known = useRef<Set<string> | null>(null);
  const accept = useCallback((next: AppFriends) => {
    const before = known.current;
    known.current = new Set(next.friends.map((friend) => friend.id));
    const joined = before && !next.added ? next.friends.filter((friend) => !before.has(friend.id)) : [];
    if (joined.length > 0) {
      const names = joined.map((friend) => friend.name).join(', ');
      Alert.alert(
        t('Jullie zijn vrienden', 'You are friends'),
        t(`${names} scande je code. Jullie zien nu elkaars lessen.`, `${names} scanned your code. You now see each other's classes.`),
      );
    }
    setFresh(next);
    writeCache('vrienden:', { friends: next.friends });
  }, []);

  const loaded = resource.data;
  useEffect(() => {
    if (loaded && !known.current) known.current = new Set(loaded.friends.map((friend) => friend.id));
  }, [loaded]);

  // Zolang je code openstaat, kijken of iemand ze scande.
  useFocusEffect(
    useCallback(() => {
      if (scanning || !viewer) return;
      let alive = true;
      const timer = setInterval(() => {
        fetchFriends()
          .then((next) => alive && accept(next))
          .catch(() => undefined);
      }, POLL_MS);
      return () => {
        alive = false;
        clearInterval(timer);
      };
    }, [scanning, viewer, accept]),
  );

  // Binnengekomen met een link uit een groepschat: zeggen van wie hij is, en vragen.
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (!link || !viewer || handled.current === link) return;
    handled.current = link;
    const failed = (error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), friendErrorText(error));
    fetchFriendInvite(link)
      .then(({ name, alreadyFriends }) => {
        if (alreadyFriends) {
          Alert.alert(t('Jullie zijn al vrienden', 'You are already friends'), name);
          return;
        }
        Alert.alert(
          t(`Vrienden worden met ${name}?`, `Become friends with ${name}?`),
          t('Jullie zien dan elkaars lessen, met uur en lokaal.', "You will then see each other's classes, with time and room."),
          [
            { text: t('Annuleren', 'Cancel'), style: 'cancel' },
            { text: t('Vrienden worden', 'Become friends'), onPress: () => void addFriend(link).then(accept).catch(failed) },
          ],
        );
      })
      .catch(failed);
  }, [link, viewer, accept]);

  const scan = async (value: string) => {
    if (busy) return;
    setBusy(true);
    try {
      if (scanKindOf(value) !== 'friend') throw new ApiError('', 400, 'CODE_INVALID' satisfies AppFriendError);
      const next = await addFriend(value);
      accept(next);
      setScanning(false);
      if (next.added) {
        Alert.alert(
          t('Jullie zijn vrienden', 'You are friends'),
          t(
            `Jij en ${next.added.name} zien nu elkaars lessen. Kies ${next.added.name} linksboven in de week van je planning.`,
            `You and ${next.added.name} now see each other's classes. Select ${next.added.name} at the top left of the week in your planning.`,
          ),
        );
      }
      setBusy(false);
    } catch (error) {
      // Pas na de melding opnieuw lezen: de code staat nog in beeld.
      Alert.alert(t('Dat lukte niet', 'That did not work'), friendErrorText(error), [
        { text: 'OK', onPress: () => setBusy(false) },
      ], { onDismiss: () => setBusy(false) });
    }
  };

  const remove = (friend: AppFriend) =>
    Alert.alert(
      t(`${friend.name} verwijderen?`, `Remove ${friend.name}?`),
      t(
        'Jullie zien elkaars lessen niet meer. Lessen die jullie van elkaar in je rooster zetten, gaan er bij allebei uit. Je eigen rooster blijft zoals het is.',
        "You will no longer see each other's classes. Classes you took over from each other are removed from both timetables. Your own timetable stays as it is.",
      ),
      [
        { text: t('Annuleren', 'Cancel'), style: 'cancel' },
        {
          text: t('Verwijderen', 'Remove'),
          style: 'destructive',
          onPress: () =>
            void removeFriend(friend.id)
              .then((next) => {
                accept(next);
                // Zijn lessen horen hier ook niet in de cache te blijven.
                writeCache(`vriend-rooster:${friend.id}`, null);
              })
              .catch((error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null))),
        },
      ],
    );

  if (!viewer) {
    return (
      <HeadScroll head={<PageHead title={t('Vrienden', 'Friends')} />} style={styles.root} contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.caption}>
            {t('Log in om vrienden te worden. Daarna gaat de link verder.', 'Log in to become friends. The link then continues.')}
          </Text>
        </Card>
        <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
      </HeadScroll>
    );
  }

  return (
    <HeadScroll
      head={<PageHead title={t('Vrienden', 'Friends')} subtitle={t('Zie elkaars lessenrooster', "See each other's timetable")} />}
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      <FriendLinkCard />
      <SectionHeading>{t('Of met een QR-code', 'Or with a QR code')}</SectionHeading>
      {scanning ? (
        <View style={styles.camera}>
          <QrScanner onScan={(value) => void scan(value)} paused={busy} hint={t('Richt op de code van je vriend', "Point at your friend's code")} />
        </View>
      ) : (
        <Card>
          <FriendCode />
        </Card>
      )}
      <Button
        label={scanning ? t('Mijn code tonen', 'Show my code') : t('Code van een vriend scannen', "Scan a friend's code")}
        onPress={() => setScanning(!scanning)}
      />
      <Text style={styles.hint}>
        {t('Vrienden zien je lessen met uur en lokaal, behalve wat je verborg. Wat je afvinkt, je deadlines en je eigen items zien ze niet.', 'Friends see your classes with time and room, except the ones you hid. They do not see what you check off, your deadlines or your own items.')}
      </Text>

      {friends.length > 0 ? (
        <>
          <SectionHeading>{t('Je vrienden', 'Your friends')}</SectionHeading>
          <CardList>
            {friends.map((friend) => (
              <View key={friend.id} style={styles.friend}>
                <FriendBadge name={friend.name} />
                <Text style={styles.name}>{friend.name}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(`Verwijderen: ${friend.name}`, `Remove: ${friend.name}`)}
                  onPress={() => remove(friend)}
                  hitSlop={6}
                  style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
                >
                  <Trash2 size={18} color={COLORS.muted} />
                </Pressable>
              </View>
            ))}
          </CardList>
        </>
      ) : resource.error && !resource.data ? (
        <Text style={styles.hint}>{messageFor(resource.error)}</Text>
      ) : null}
    </HeadScroll>
  );
}

/** Je link voor in een groepschat: maken, doorsturen, of vervangen door een nieuwe. */
function FriendLinkCard() {
  const [link, setLink] = useState<AppFriendLink | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchFriendLink()
      .then((next) => alive && setLink(next))
      // Zonder netwerk maakt "Link sturen" er gewoon een.
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const share = (target: AppFriendLink) =>
    Share.share({
      message: t(
        `Word mijn vriend in de VTK-app, dan zien we elkaars lessenrooster: ${target.url}`,
        `Become my friend in the VTK app, so we can see each other's timetable: ${target.url}`,
      ),
    });

  const make = async (): Promise<AppFriendLink | null> => {
    setBusy(true);
    try {
      const next = await createFriendLink();
      setLink(next);
      return next;
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null));
      return null;
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card style={styles.link}>
      <Text style={styles.name}>{t('Stuur een link naar je groepschat', 'Send a link to your group chat')}</Text>
      <Text style={styles.hint}>
        {t('Iedereen die erop drukt en bevestigt, wordt je vriend.', 'Everyone who taps it and confirms becomes your friend.')}
        {link
          ? t(` Hij werkt tot ${formatShortDate(link.expiresAt, LANG, false)}.`, ` It works until ${formatShortDate(link.expiresAt, LANG, false)}.`)
          : t(' Hij werkt veertien dagen.', ' It works for fourteen days.')}
      </Text>
      <Button
        label={t('Link sturen', 'Send link')}
        busy={busy}
        onPress={() => void (async () => {
          const target = link ?? (await make());
          if (target) await share(target);
        })()}
      />
      {link ? (
        <Button
          label={t('Nieuwe link maken', 'Create a new link')}
          variant="ghost"
          disabled={busy}
          onPress={() =>
            Alert.alert(
              t('Nieuwe link maken?', 'Create a new link?'),
              t('De vorige link werkt dan niet meer. Je vrienden blijven je vrienden.', 'The previous link stops working. Your friends stay your friends.'),
              [
                { text: t('Annuleren', 'Cancel'), style: 'cancel' },
                { text: t('Maken', 'Create'), onPress: () => void make() },
              ],
            )
          }
        />
      ) : null}
    </Card>
  );
}

/** Je eigen code; ze vernieuwt zichzelf een halve minuut voor ze vervalt. */
function FriendCode() {
  const { width } = useScreenSize();
  const size = Math.min(240, width - SPACING.lg * 6);
  const [code, setCode] = useState<AppFriendCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    fetchFriendCode()
      .then((next) => {
        if (!alive) return;
        setCode(next);
        setError(null);
        timer = setTimeout(() => setRound((r) => r + 1), Math.max(10_000, Date.parse(next.expiresAt) - Date.now() - 30_000));
      })
      .catch((caught: unknown) => {
        if (!alive) return;
        // Een vervallen code tonen is erger dan geen code.
        setCode(null);
        setError(messageFor(caught instanceof Error ? caught : null));
      });
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [round]);

  return (
    <View style={styles.code}>
      <View style={styles.plate}>
        {code ? (
          <VtkQr value={code.code} size={size} />
        ) : (
          <View style={[styles.placeholder, { width: size, height: size }]}>
            {error ? <Text style={styles.plateText}>{error}</Text> : <ActivityIndicator color="#0E1A36" />}
          </View>
        )}
      </View>
      {error ? (
        <Button label={t('Opnieuw proberen', 'Try again')} variant="ghost" onPress={() => setRound((r) => r + 1)} />
      ) : (
        <Text style={styles.caption}>{t('Laat een vriend dit scannen in de VTK-app.', 'Let a friend scan this in the VTK app.')}</Text>
      )}
    </View>
  );
}

function friendErrorText(error: unknown): string {
  const code = error instanceof ApiError ? (error.code as AppFriendError | undefined) : undefined;
  switch (code) {
    case 'CODE_EXPIRED':
      return t('Die code of link is vervallen. Vraag je vriend een nieuwe.', 'That code or link has expired. Ask your friend for a new one.');
    case 'CODE_INVALID':
      return t('Deze code of link werkt niet (meer). Je vriend vindt ze linksboven in de week van de planning.', 'This code or link does not work (anymore). Your friend can find it at the top left of the week in the planning.');
    case 'OWN_CODE':
      return t('Dit is je eigen code of link.', 'This is your own code or link.');
    case 'TOO_MANY_FRIENDS':
      return t('Je hebt het maximum aantal vrienden bereikt.', 'You have reached the maximum number of friends.');
    default:
      return messageFor(error instanceof Error ? error : null);
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  camera: { height: 340, borderRadius: 20, overflow: 'hidden' },
  link: { gap: SPACING.sm },
  code: { alignItems: 'center', gap: SPACING.md },
  // Een QR-code blijft in elk thema donker op wit.
  plate: { backgroundColor: COLORS.plate, borderRadius: RADIUS.md, padding: SPACING.md },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
  plateText: { ...TYPE.small, color: '#0E1A36', textAlign: 'center' },
  caption: { ...TYPE.body, color: COLORS.body, textAlign: 'center' },
  hint: { ...TYPE.small, color: COLORS.muted },
  friend: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: 10 },
  name: { ...TYPE.cardTitle, color: COLORS.ink, flex: 1 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
