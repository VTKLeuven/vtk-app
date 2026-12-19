import { t } from './i18n';

/**
 * De webversie van `deviceCalendar.ts` (app.vtk.be): een browser kan niet in je
 * agenda schrijven, dus "In agenda" geeft een `.ics`-bestand. Een laptop opent
 * dat in Agenda, Outlook of Google Calendar, met dezelfde herinnering als in de
 * app.
 */

export type AddResult =
  | { ok: true; calendarTitle: string }
  | { ok: false; reason: 'denied' | 'no-calendar' | 'failed' };

/** `20261219T130000Z` */
function stamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/** Een hele dag: `20261219`, in Brussel. */
function day(iso: string, plus = 0): string {
  const date = new Date(new Date(iso).getTime() + plus * 86_400_000);
  return date.toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' }).replace(/-/g, '');
}

function escape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
}

export async function addEventToDeviceCalendar(event: {
  title: string;
  start: string;
  end: string;
  allDay: boolean;
  location: string | null;
  notes?: string | null;
  alarmMinutes?: number;
}): Promise<AddResult> {
  try {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//VTK Leuven//app.vtk.be//NL',
      'BEGIN:VEVENT',
      `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@app.vtk.be`,
      `DTSTAMP:${stamp(new Date().toISOString())}`,
      ...(event.allDay
        ? [`DTSTART;VALUE=DATE:${day(event.start)}`, `DTEND;VALUE=DATE:${day(event.end, day(event.end) === day(event.start) ? 1 : 0)}`]
        : [`DTSTART:${stamp(event.start)}`, `DTEND:${stamp(event.end)}`]),
      `SUMMARY:${escape(event.title)}`,
      ...(event.location ? [`LOCATION:${escape(event.location)}`] : []),
      ...(event.notes ? [`DESCRIPTION:${escape(event.notes)}`] : []),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escape(event.title)}`,
      `TRIGGER:-PT${event.alarmMinutes ?? 60}M`,
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ];
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${event.title.replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'vtk'}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    return { ok: true, calendarTitle: t('het agendabestand dat net gedownload werd', 'the calendar file that was just downloaded') };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

export function addResultMessage(result: Extract<AddResult, { ok: false }>): string {
  void result;
  return t('Het agendabestand kon niet gemaakt worden.', 'The calendar file could not be created.');
}
