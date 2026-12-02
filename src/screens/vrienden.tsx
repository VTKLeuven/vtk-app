import { useFocusEffect } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ApiError } from '../api/client';
import type { AppFriend, AppFriendCode, AppFriendError, AppFriends } from '../api/contract';
import { addFriend, fetchFriendCode, fetchFriends, removeFriend } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { PageHead } from '../components/PageHead';
import { FriendBadge } from '../components/planning/FriendSheets';
import { QrScanner } from '../components/QrScanner';
import { Button, Card, CardList, SectionHeading } from '../components/ui';
import { VtkQr } from '../components/VtkQr';
import { scanKindOf } from '../scanKind';
import { writeCache } from '../storage';
import { COLORS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/** Hoe vaak we kijken of iemand je code scande, zolang ze op het scherm staat. */
const POLL_MS = 3_000;

/**
 * Vrienden: je QR-code tonen, die van een ander scannen, en de lijst.
 *
 * De ene toont, de andere scant, en dan zien jullie elkaars lessen. Er is bewust
 * geen zoekveld en geen uitnodiging: je staat naast elkaar, of je wordt het niet.
 * Je code vervalt na vijf minuten en vernieuwt zichzelf, zodat een foto ervan
 * niemand blijvend toont waar je zit. Wie ze toont, ziet de nieuwe vriend vanzelf
 * in de lijst verschijnen.
 */
export default function VriendenScreen() {
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<AppFriends | null>(null);
  const resource = useResource('vrienden', fetchFriends);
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
      if (scanning) return;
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
    }, [scanning, accept]),
  );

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

  return (
    <HeadScroll
      head={<PageHead title={t('Vrienden', 'Friends')} subtitle={t('Zie elkaars lessenrooster', "See each other's timetable")} />}
      style={styles.root}
      contentContainerStyle={styles.content}
    >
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

/** Je eigen code; ze vernieuwt zichzelf een halve minuut voor ze vervalt. */
function FriendCode() {
  const { width } = useWindowDimensions();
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
      return t('Die code is vervallen. Laat je vriend het scherm opnieuw openen.', 'That code has expired. Ask your friend to reopen the screen.');
    case 'CODE_INVALID':
      return t('Dit is geen vriendencode. Je vriend vindt ze linksboven in de week van de planning.', 'This is not a friend code. Your friend can find it at the top left of the week in the planning.');
    case 'OWN_CODE':
      return t('Dit is je eigen code.', 'This is your own code.');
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
