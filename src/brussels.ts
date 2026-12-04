/**
 * Een uur op een Brusselse dag als tijdstip, voor een lokale melding: de bib
 * (`libraryReminders.ts`) en je favoriete gerecht in de Alma (`almaFavorites.ts`).
 * Ook op een telefoon in een andere tijdzone en over een zomertijdsprong heen.
 * Datumsleutels (`YYYY-MM-DD`) staan in `monthGrid.ts`.
 */

const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Brussels',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** Hoeveel minuten Brussel voorloopt op UTC op dat moment. */
function brusselsOffset(instant: Date): number {
  const parts = Object.fromEntries(PARTS.formatToParts(instant).map((part) => [part.type, part.value]));
  const wall = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return Math.round((wall - instant.getTime()) / 60_000);
}

/** `minutes` na middernacht op `day` in Brussel. Twee keer bijstellen vangt een zomertijdsprong op. */
export function brusselsInstant(day: string, minutes: number): Date {
  const [year, month, date] = day.split('-').map(Number);
  const wall = Date.UTC(year, month - 1, date, Math.floor(minutes / 60), minutes % 60);
  let instant = new Date(wall - brusselsOffset(new Date(wall)) * 60_000);
  instant = new Date(wall - brusselsOffset(instant) * 60_000);
  return instant;
}

/** Een datumsleutel plus of min een aantal dagen, op UTC-middag zodat geen dag verschuift. */
export function addDays(key: string, days: number): string {
  const noon = new Date(`${key}T12:00:00Z`);
  noon.setUTCDate(noon.getUTCDate() + days);
  return noon.toISOString().slice(0, 10);
}
