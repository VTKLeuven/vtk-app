import type { AppFriendSession, AppPlanningSession } from '../api/contract';

/**
 * Het rekenwerk rond lessen van vrienden in de planning. Wie je vrienden zijn en
 * welke lessen je ziet, beslist de server; hier wordt enkel vergeleken en getekend.
 */

/** De vrienden die je nu bekijkt: over je eigen rooster heen, of in de plaats ervan. */
export type FriendViewMode = 'overlay' | 'only';

export type FriendView = {
  mode: FriendViewMode;
  friends: { id: string; name: string; sessions: AppFriendSession[] }[];
};

/** Een les van een of meer vrienden, zoals het raster ze draagt. */
export type FriendLesson = {
  session: AppFriendSession;
  friends: { id: string; name: string }[];
  /** Staat ze al in je eigen planning, dan als welke regel. */
  added: { id: string; weekly: boolean } | null;
};

type Slot = Pick<AppFriendSession, 'uid' | 'date' | 'startMin' | 'course' | 'location'>;

/**
 * Zitten jullie in dezelfde les? Hetzelfde vak, uur en lokaal. De `uid` alleen
 * volstaat niet: of KU Leuven die in twee roosters gelijk houdt, is niet beloofd.
 */
export function sameLesson(a: Slot, b: Slot): boolean {
  if (a.date !== b.date) return false;
  return a.uid === b.uid || (a.startMin === b.startMin && a.course === b.course && a.location === b.location);
}

/** "Lien Van den Berg" wordt "LB". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0].charAt(0);
  return (words.length > 1 ? first + words[words.length - 1].charAt(0) : first).toUpperCase();
}

export function badgeFor(names: string[]): string {
  return names.length > 1 ? `${initials(names[0])} +${names.length - 1}` : initials(names[0] ?? '');
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** Als gewone les, voor wat enkel leest (Home). Afvinken kan enkel op je eigen rooster. */
export function asSession(session: AppFriendSession): AppPlanningSession {
  return {
    ...session,
    done: false,
    hidden: null,
    hiddenRule: null,
    mandatory: null,
    mandatoryRule: null,
    courseUrl: null,
  };
}
