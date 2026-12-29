import type { AppStudyMemberState } from '../api/contract';

/**
 * Korte namen in een groep, voor de ranglijst, de rare vogels en de examens: de voornaam, en wie dezelfde voornaam heeft als iemand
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

/** Een lid met zijn korte naam erbij; bij jezelf is dat gewoon je voornaam, want daar staat "Jij". */
export type NamedMember = AppStudyMemberState & { short: string };

export function withShortNames(members: AppStudyMemberState[]): NamedMember[] {
  const short = shortNames(members.filter((member) => !member.isYou));
  return members.map((member) => ({ ...member, short: short.get(member.userId) ?? (member.name.trim().split(/\s+/)[0] || member.name) }));
}
