/** De drie tabbladen van Studies; `?tab=blokken|cudi|burgieclan` in het adres kiest er een. */
export type StudiesTab = 'blokken' | 'cudi' | 'burgieclan';

export const STUDIES_TABS: readonly StudiesTab[] = ['blokken', 'cudi', 'burgieclan'];

/**
 * De kop die de drie tabbladen delen (Glas, eind november 2026): dezelfde grote
 * titel en dezelfde breedte, zodat de titel en het segment eronder niet
 * verspringen wanneer je van tabblad wisselt. Op een tablet is dat de breedte
 * van een overzicht, met twee kolommen eronder.
 */
export const STUDIES_HEAD = { title: 'Studies', size: 'large', back: false, width: 'dashboard' } as const;
