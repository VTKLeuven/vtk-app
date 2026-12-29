import { fetchStudyPhoto } from '../api/endpoints';
import { setPhotoDesk, type KeptPhoto } from '../avatar/render';
import { readCache, writeCache } from '../storage';

/**
 * Waar de app haar groepsfoto's haalt en bewaart (29 december 2026), voor `useGroupPhoto`: vtk.be tekent ze
 * en houdt ze bij, en de laatste van elke groep staat in de leescache, zodat ze er bij het openen meteen
 * is. Naar vtk.be gaan enkel de figuren en wie wie een hand geeft, nooit van wie ze zijn.
 */
const keyOf = (slot: string) => `groepsfoto:${slot}`;

setPhotoDesk({
  ask: async (members) => {
    const at = new Map(members.map((member, index) => [member.id, index]));
    const answer = await fetchStudyPhoto({
      members: members.map(({ look, holdsHandWith }) => {
        const hand = holdsHandWith ? at.get(holdsHandWith) : undefined;
        return hand === undefined ? { look } : { look, hand };
      }),
    });
    // De demo en een heel oude server antwoorden iets anders: dan tekent het toestel zelf.
    if (typeof answer.uri !== 'string' || answer.people?.length !== members.length) throw new Error('Geen foto');
    const { uri, w, h, wide, hands, scale } = answer;
    const people = answer.people.map(({ member, ...box }) => ({ id: members[member].id, ...box }));
    return { scale, photo: { uri, w, h, wide, hands, people } };
  },
  read: (slot) => readCache<KeptPhoto>(keyOf(slot))?.value ?? null,
  write: (slot, kept) => writeCache(keyOf(slot), kept),
});
