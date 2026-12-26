import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Check, Trash2, UserPlus, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../api/client';
import type {
  AppFriend,
  AppFriendCandidate,
  AppFriendCode,
  AppFriendError,
  AppFriendLink,
  AppFriendRequest,
  AppFriends,
} from '../api/contract';
import {
  addFriend,
  answerFriendRequest,
  createFriendLink,
  fetchFriendCode,
  fetchFriendInvite,
  fetchFriendLink,
  fetchFriends,
  removeFriend,
  searchFriends,
  sendFriendRequest,
  withdrawFriendRequest,
} from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { PageHead } from '../components/PageHead';
import { FriendBadge } from '../components/planning/FriendSheets';
import { QrScanner } from '../components/QrScanner';
import { SearchField } from '../components/SearchField';
import { Button, Card, CardList, SectionHeading } from '../components/ui';
import { VtkQr } from '../components/VtkQr';
import { formatShortDate } from '../format';
import { useTabRouter } from '../navigation';
import { scanKindOf } from '../scanKind';
import { useApp } from '../state/app';
import { writeCache } from '../storage';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { LANG, t } from '../i18n';
import { useScreenSize } from '../layout';

/** Hoe vaak we kijken of iemand je code scande, zolang ze op het scherm staat. */
const POLL_MS = 3_000;

/** Zoveel vrienden staan er meteen; de rest achter een knop, zodat de link en je QR-code bereikbaar blijven. */
const FEW = 6;

/** Zolang wacht het zoeken na de laatste letter. */
const SEARCH_DELAY_MS = 300;
/** Zoveel letters vraagt de site minstens (`FRIEND_SEARCH_MIN`). */
const SEARCH_MIN = 3;

/**
 * Vrienden: iemand zoeken op naam, een link sturen, je QR-code tonen of die van een
 * ander scannen, en de lijst.
 *
 * **Zoeken op naam** (21 december 2026) stuurt een verzoek, en pas wie aanvaardt,
 * wordt vriend: vrienden zien elkaars lessen met uur en lokaal, en staan sinds 26
 * december 2026 vanzelf in elkaars groep "Vrienden" van Blokken. Verzoeken aan jou
 * staan bovenaan, de jouwe die nog openstaan onder het zoeken, en dan je vrienden (sinds
 * 26 december 2026; tot dan stonden die helemaal onderaan, onder je QR-code). Een geweigerd
 * verzoek blijft voor de afzender "verstuurd"; de site zegt hem niets.
 *
 * **De link is voor een groepschat** (december 2026): `vtk.be/vriend/<code>`, veertien
 * dagen geldig, en de site stuurt door naar dit scherm met `?link=`. Iedereen die hem
 * opent en bevestigt, wordt je vriend. Die ene bevestiging moet: je deelt er ook je
 * eigen rooster mee. Een nieuwe link maken zet de vorige uit.
 *
 * Je QR-code vervalt na vijf minuten en vernieuwt zichzelf, zodat een foto ervan
 * niemand blijvend toont waar je zit. Wie ze toont, ziet de nieuwe vriend vanzelf
 * in de lijst verschijnen.
 */
export default function VriendenScreen() {
  const { link, zoek } = useLocalSearchParams<{ link?: string; zoek?: string }>();
  const { viewer } = useApp();
  const router = useTabRouter();
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const [fresh, setFresh] = useState<AppFriends | null>(null);
  const resource = useResource('vrienden', fetchFriends, '', viewer !== null);
  const current = fresh ?? resource.data;
  const friends = current?.friends ?? [];
  const incoming = current?.incoming ?? [];
  const outgoing = current?.outgoing ?? [];

  // Wie we al kenden, om te zien wie erbij kwam terwijl je code openstond.
  const known = useRef<Set<string> | null>(null);
  // Aan wie je een verzoek stuurde: komt die erbij, dan aanvaardde hij het.
  const asked = useRef<Set<string>>(new Set());
  const accept = useCallback((next: AppFriends) => {
    const before = known.current;
    known.current = new Set(next.friends.map((friend) => friend.id));
    const joined = before && !next.added ? next.friends.filter((friend) => !before.has(friend.id)) : [];
    if (joined.length > 0) {
      const names = joined.map((friend) => friend.name).join(', ');
      const answered = joined.every((friend) => asked.current.has(friend.name));
      Alert.alert(
        t('Jullie zijn vrienden', 'You are friends'),
        answered
          ? t(`${names} aanvaardde je verzoek. Jullie zien nu elkaars lessen en studietijd.`, `${names} accepted your request. You now see each other's classes and study time.`)
          : t(`${names} scande je code. Jullie zien nu elkaars lessen en studietijd.`, `${names} scanned your code. You now see each other's classes and study time.`),
      );
    }
    asked.current = new Set((next.outgoing ?? []).map((request) => request.name));
    setFresh(next);
    const { added: _added, ...cached } = next;
    writeCache('vrienden:', cached);
  }, []);

  /** Na een aanvaard verzoek of een gescande code: wie erbij kwam, en waar je hem vindt. */
  const welcome = (friend: AppFriend) =>
    Alert.alert(
      t('Jullie zijn vrienden', 'You are friends'),
      t(
        `Jij en ${friend.name} zien nu elkaars lessen: kies ${friend.name} linksboven in de week van je planning. Onder Studies staan jullie in elkaars groep Vrienden.`,
        `You and ${friend.name} now see each other's classes: select ${friend.name} at the top left of the week in your planning. Under Studies you are in each other's Friends group.`,
      ),
    );

  const answer = (request: AppFriendRequest, yes: boolean) =>
    void answerFriendRequest(request.id, yes)
      .then((next) => {
        accept(next);
        if (next.added) welcome(next.added);
      })
      .catch((error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), friendErrorText(error)));

  const decline = (request: AppFriendRequest) =>
    Alert.alert(
      t(`Verzoek van ${request.name} weigeren?`, `Decline ${request.name}'s request?`),
      t('Die krijgt daar geen bericht van.', 'They will not be notified.'),
      [
        { text: t('Annuleren', 'Cancel'), style: 'cancel' },
        { text: t('Weigeren', 'Decline'), style: 'destructive', onPress: () => answer(request, false) },
      ],
    );

  const withdraw = (request: AppFriendRequest) =>
    Alert.alert(t(`Verzoek aan ${request.name} intrekken?`, `Withdraw your request to ${request.name}?`), undefined, [
      { text: t('Annuleren', 'Cancel'), style: 'cancel' },
      {
        text: t('Intrekken', 'Withdraw'),
        style: 'destructive',
        onPress: () =>
          void withdrawFriendRequest(request.id)
            .then(accept)
            .catch((error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), friendErrorText(error))),
      },
    ]);

  const loaded = resource.data;
  useEffect(() => {
    if (loaded && !known.current) {
      known.current = new Set(loaded.friends.map((friend) => friend.id));
      asked.current = new Set((loaded.outgoing ?? []).map((request) => request.name));
    }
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
    if (!link) {
      handled.current = null;
      return;
    }
    if (!viewer || handled.current === link) return;
    handled.current = link;
    // De parameter uit het adres halen zodat dit scherm de uitnodiging niet opnieuw
    // opent bij herfocus of remount.
    router.setParams({ link: undefined });
    const failed = (error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), friendErrorText(error));
    fetchFriendInvite(link)
      .then(({ name, alreadyFriends }) => {
        if (alreadyFriends) {
          Alert.alert(t('Jullie zijn al vrienden', 'You are already friends'), name);
          return;
        }
        Alert.alert(
          t(`Vrienden worden met ${name}?`, `Become friends with ${name}?`),
          t('Jullie zien dan elkaars lessen, met uur en lokaal, en elkaars studietijd en examens.', "You will then see each other's classes, with time and room, and each other's study time and exams."),
          [
            { text: t('Annuleren', 'Cancel'), style: 'cancel' },
            { text: t('Vrienden worden', 'Become friends'), onPress: () => void addFriend(link).then(accept).catch(failed) },
          ],
        );
      })
      .catch(failed);
  }, [link, viewer, accept, router]);

  const scan = async (value: string) => {
    if (busy) return;
    setBusy(true);
    try {
      if (scanKindOf(value) !== 'friend') throw new ApiError('', 400, 'CODE_INVALID' satisfies AppFriendError);
      const next = await addFriend(value);
      accept(next);
      setScanning(false);
      if (next.added) welcome(next.added);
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
        'Jullie zien elkaars lessen en studietijd niet meer, tenzij jullie samen in een blokgroep zitten. Lessen die jullie van elkaar in je rooster zetten, gaan er bij allebei uit. Je eigen rooster blijft zoals het is.',
        "You will no longer see each other's classes and study time, unless you share a study group. Classes you took over from each other are removed from both timetables. Your own timetable stays as it is.",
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
      head={<PageHead title={t('Vrienden', 'Friends')} subtitle={t('Zie elkaars lessen en blok samen', "See each other's classes and study together")} />}
      style={styles.root}
      contentContainerStyle={styles.content}
    >
      {incoming.length > 0 ? (
        <>
          <SectionHeading>{t('Willen je vriend worden', 'Want to be your friend')}</SectionHeading>
          <CardList>
            {incoming.map((request) => (
              <View key={request.id} style={styles.friend}>
                <FriendBadge name={request.name} />
                <Text style={styles.name}>{request.name}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(`Weigeren: ${request.name}`, `Decline: ${request.name}`)}
                  onPress={() => decline(request)}
                  hitSlop={6}
                  style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
                >
                  <X size={20} color={COLORS.muted} />
                </Pressable>
                <SmallAction
                  label={t('Aanvaarden', 'Accept')}
                  a11y={t(`Aanvaarden: ${request.name}`, `Accept: ${request.name}`)}
                  icon="check"
                  onPress={() => answer(request, true)}
                />
              </View>
            ))}
          </CardList>
        </>
      ) : null}

      <FriendSearch onChange={accept} onAdded={welcome} autoFocus={zoek === '1'} />
      {outgoing.length > 0 ? (
        <>
          <SectionHeading>{t('Verstuurde verzoeken', 'Sent requests')}</SectionHeading>
          <CardList>
            {outgoing.map((request) => (
              <View key={request.id} style={styles.friend}>
                <FriendBadge name={request.name} />
                <View style={styles.flex}>
                  <Text style={styles.name}>{request.name}</Text>
                  <Text style={styles.hint}>{t('Wacht op antwoord', 'Waiting for an answer')}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t(`Intrekken: ${request.name}`, `Withdraw: ${request.name}`)}
                  onPress={() => withdraw(request)}
                  hitSlop={6}
                  style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
                >
                  <X size={20} color={COLORS.muted} />
                </Pressable>
              </View>
            ))}
          </CardList>
        </>
      ) : null}

      {friends.length > 0 ? (
        <>
          <SectionHeading>{t(`Je vrienden (${friends.length})`, `Your friends (${friends.length})`)}</SectionHeading>
          <CardList>
            {(all ? friends : friends.slice(0, FEW)).map((friend) => (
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
          {friends.length > FEW ? (
            <Button
              label={all ? t('Toon minder', 'Show less') : t(`Toon alle ${friends.length}`, `Show all ${friends.length}`)}
              variant="ghost"
              onPress={() => setAll(!all)}
            />
          ) : null}
        </>
      ) : resource.error && !resource.data ? (
        <Text style={styles.hint}>{messageFor(resource.error)}</Text>
      ) : null}

      <SectionHeading>{t('Met een link', 'With a link')}</SectionHeading>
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
    </HeadScroll>
  );
}

/**
 * Iemand zoeken op naam en een verzoek sturen. Wie al vriend is of al een verzoek
 * kreeg, staat er met hoe het staat, zodat niemand twee keer vraagt.
 */
function FriendSearch({
  onChange,
  onAdded,
  autoFocus,
}: {
  onChange: (next: AppFriends) => void;
  onAdded: (friend: AppFriend) => void;
  /** Met `?zoek=1`: je komt van "Toevoegen", dus het toetsenbord staat al open. */
  autoFocus: boolean;
}) {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<AppFriendCandidate[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busyRef, setBusyRef] = useState<string | null>(null);
  const trimmed = query.trim();
  const long = trimmed.replace(/\s+/g, '').length >= SEARCH_MIN;
  // Te kort: de vorige uitslag blijft bewaard maar staat er niet.
  const results = long ? found : null;
  const error = long ? failed : null;

  useEffect(() => {
    if (!long) return;
    let alive = true;
    const timer = setTimeout(() => {
      searchFriends(trimmed)
        .then((next) => {
          if (!alive) return;
          setFound(next.results);
          setFailed(null);
        })
        .catch((caught: unknown) => {
          if (alive) setFailed(messageFor(caught instanceof Error ? caught : null));
        });
    }, SEARCH_DELAY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [trimmed, long]);

  const mark = (ref: string, status: AppFriendCandidate['status']) =>
    setFound((current) => current?.map((result) => (result.ref === ref ? { ...result, status, requestId: undefined } : result)) ?? null);

  const ask = async (candidate: AppFriendCandidate) => {
    setBusyRef(candidate.ref);
    try {
      const next =
        candidate.status === 'received' && candidate.requestId
          ? await answerFriendRequest(candidate.requestId, true)
          : await sendFriendRequest(candidate.ref);
      onChange(next);
      mark(candidate.ref, next.added ? 'friend' : 'sent');
      if (next.added) onAdded(next.added);
    } catch (caught) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), friendErrorText(caught));
    } finally {
      setBusyRef(null);
    }
  };

  return (
    <View style={styles.search}>
      <SectionHeading>{t('Vriend toevoegen', 'Add a friend')}</SectionHeading>
      <SearchField
        value={query}
        onChange={setQuery}
        autoFocus={autoFocus}
        placeholder={t('Naam van je vriend', "Your friend's name")}
        label={t('Zoek een vriend op naam', 'Search for a friend by name')}
        style={styles.searchField}
      />
      {error ? (
        <Text style={styles.hint}>{error}</Text>
      ) : results && results.length === 0 ? (
        <Text style={styles.hint}>{t('Niemand gevonden met die naam.', 'Nobody found with that name.')}</Text>
      ) : results ? (
        <CardList>
          {results.map((candidate) => (
            <View key={candidate.ref} style={styles.friend}>
              <FriendBadge name={candidate.name} />
              <Text style={styles.name}>{candidate.name}</Text>
              {candidate.status === 'friend' ? (
                <Text style={styles.status}>{t('Vriend', 'Friend')}</Text>
              ) : candidate.status === 'sent' ? (
                <Text style={styles.status}>{t('Verstuurd', 'Sent')}</Text>
              ) : (
                <SmallAction
                  label={candidate.status === 'received' ? t('Aanvaarden', 'Accept') : t('Vraag', 'Ask')}
                  a11y={
                    candidate.status === 'received'
                      ? t(`Aanvaarden: ${candidate.name}`, `Accept: ${candidate.name}`)
                      : t(`Vriendschapsverzoek sturen aan ${candidate.name}`, `Send a friend request to ${candidate.name}`)
                  }
                  icon={candidate.status === 'received' ? 'check' : 'add'}
                  busy={busyRef === candidate.ref}
                  onPress={() => void ask(candidate)}
                />
              )}
            </View>
          ))}
        </CardList>
      ) : (
        <Text style={styles.hint}>
          {t('Die krijgt een verzoek, en pas als die aanvaardt, zien jullie elkaars lessen en studietijd.', 'They get a request, and only once they accept do you see each other\'s classes and study time.')}
        </Text>
      )}
    </View>
  );
}

/** Een kleine knop op een rij: aanvaarden of een verzoek sturen. */
function SmallAction({
  label,
  a11y,
  icon,
  busy = false,
  onPress,
}: {
  label: string;
  a11y: string;
  icon: 'check' | 'add';
  busy?: boolean;
  onPress: () => void;
}) {
  const Icon = icon === 'check' ? Check : UserPlus;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.action, (pressed || busy) && styles.pressed]}
    >
      {busy ? <ActivityIndicator size="small" color={COLORS.onSelected} /> : <Icon size={16} color={COLORS.onSelected} strokeWidth={2.5} />}
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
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
        `Word mijn vriend in de VTK-app, dan zien we elkaars lessenrooster en blokken we samen: ${target.url}`,
        `Become my friend in the VTK app, so we can see each other's timetable and study together: ${target.url}`,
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
    case 'TOO_MANY_REQUESTS':
      return t('Je hebt te veel verzoeken die nog openstaan. Trek er een paar in.', 'You have too many open requests. Withdraw a few.');
    case 'REQUEST_NOT_FOUND':
      return t('Dat verzoek bestaat niet meer.', 'That request no longer exists.');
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
  flex: { flex: 1 },
  search: { gap: SPACING.md },
  searchField: { margin: 0 },
  status: { ...TYPE.small, color: COLORS.muted },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
  },
  actionLabel: { ...TYPE.small, fontFamily: FONTS.semibold, color: COLORS.onSelected },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
