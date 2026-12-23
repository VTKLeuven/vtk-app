import { useCallback, useEffect, useMemo, useState } from 'react';

import type { AppFriend, AppFriends, AppFriendTimetable } from '../api/contract';
import { fetchFriends, fetchFriendTimetable } from '../api/endpoints';
import { useResource, type Resource } from '../api/useResource';
import { readCache, writeCache } from '../storage';
import type { FriendView, FriendViewMode } from './friends';

const timetableKey = (id: string) => `vriend-rooster:${id}`;

export type FriendsHandle = {
  resource: Resource<AppFriends>;
  friends: AppFriend[];
  selected: AppFriend[];
  mode: FriendViewMode;
  setMode: (mode: FriendViewMode) => void;
  toggle: (id: string) => void;
  /** Enkel deze vriend, naast je eigen rooster (een tik op een naam in Vrienden). */
  show: (id: string) => void;
  clear: () => void;
  /** `null` zolang er geen vriend gekozen is: dan staat enkel je eigen rooster er. */
  view: FriendView | null;
  /** Vrienden zonder gekoppeld lessenrooster, en wie niet opgehaald kon worden. */
  empty: AppFriend[];
  failed: AppFriend[];
  loading: boolean;
  reload: () => void;
};

/**
 * Welke vrienden je in de planning bekijkt, en hun roosters.
 *
 * De keuze wordt bewust niet bewaard: wie morgen zijn planning opent om te zien
 * waar hij moet zijn, hoort niet het rooster van een ander te zien.
 */
export function useFriends(enabled: boolean): FriendsHandle {
  const resource = useResource('vrienden', fetchFriends, '', enabled);
  const [ids, setIds] = useState<string[]>([]);
  const [mode, setMode] = useState<FriendViewMode>('overlay');
  const [timetables, setTimetables] = useState<Record<string, AppFriendTimetable>>({});
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const [round, setRound] = useState(0);

  const friends = useMemo(() => resource.data?.friends ?? [], [resource.data]);
  // Wie intussen geen vriend meer is, valt vanzelf uit de keuze.
  const selected = useMemo(() => friends.filter((friend) => ids.includes(friend.id)), [friends, ids]);
  const wanted = selected.map((friend) => friend.id).join(',');

  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    for (const id of wanted.split(',')) {
      fetchFriendTimetable(id)
        .then((timetable) => {
          writeCache(timetableKey(id), timetable);
          if (!alive) return;
          setTimetables((current) => ({ ...current, [id]: timetable }));
          setFailedIds((current) => current.filter((known) => known !== id));
        })
        .catch(() => {
          if (alive) setFailedIds((current) => (current.includes(id) ? current : [...current, id]));
        });
    }
    return () => {
      alive = false;
    };
  }, [wanted, round]);

  const toggle = useCallback((id: string) => {
    // Wat er van de vorige keer nog in de cache staat, staat er meteen.
    const cached = readCache<AppFriendTimetable>(timetableKey(id))?.value;
    if (cached) setTimetables((current) => (current[id] ? current : { ...current, [id]: cached }));
    setIds((current) => (current.includes(id) ? current.filter((known) => known !== id) : [...current, id]));
  }, []);

  const show = useCallback((id: string) => {
    const cached = readCache<AppFriendTimetable>(timetableKey(id))?.value;
    if (cached) setTimetables((current) => (current[id] ? current : { ...current, [id]: cached }));
    setMode('overlay');
    setIds([id]);
  }, []);

  const view = useMemo<FriendView | null>(
    () =>
      selected.length === 0
        ? null
        : {
            mode,
            friends: selected.map((friend) => ({ ...friend, sessions: timetables[friend.id]?.sessions ?? [] })),
          },
    [selected, mode, timetables],
  );

  const reloadList = resource.reload;
  return {
    resource,
    friends,
    selected,
    mode,
    setMode,
    toggle,
    show,
    clear: useCallback(() => setIds([]), []),
    view,
    empty: selected.filter((friend) => timetables[friend.id]?.subscribed === false),
    failed: selected.filter((friend) => failedIds.includes(friend.id)),
    loading: selected.some((friend) => !timetables[friend.id] && !failedIds.includes(friend.id)),
    reload: useCallback(() => {
      void reloadList();
      setRound((current) => current + 1);
    }, [reloadList]),
  };
}
