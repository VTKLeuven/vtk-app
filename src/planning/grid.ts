import type {
  AppPlanning,
  AppPlanningItem,
  AppPlanningOccurrence,
  AppPlanningPersonal,
  AppPlanningSession,
  AppPlanningVtkEvent,
} from '../api/contract';
import { IS_EN, t } from '../i18n';
import type { BlokView } from './blok';
import { asSession, badgeFor, sameLesson, type FriendLesson, type FriendView } from './friends';
import type { PhoneEvent } from '../phoneAgenda';

/**
 * Wat de planning van de app uit een `AppPlanning` berekent: welke dagen het
 * raster draagt, wat er op elke dag staat, en hoe blokken die overlappen naast
 * elkaar komen. Puur, zonder React, zodat het rekenwerk los te lezen is.
 *
 * Alle data zijn wandkloktijd in Leuven, zoals de server ze stuurt ("YYYY-MM-DD"
 * en minuten sinds middernacht). Er wordt hier dus nooit met tijdzones gerekend:
 * een dag is een string, en de volgende dag is die string plus één.
 */

export type Tone = 'lecture' | 'practice' | 'other';

export function toneOf(type: string): Tone {
  if (type === 'college') return 'lecture';
  if (type === 'practicum' || type === 'oefenzitting') return 'practice';
  return 'other';
}

export const TYPE_LABELS: Record<string, string> = {
  college: t('Hoorcollege', 'Lecture'),
  practicum: t('Practicum', 'Practical'),
  oefenzitting: t('Oefenzitting', 'Exercise session'),
  excursie: t('Excursie', 'Excursion'),
  opdracht: t('Opdracht', 'Assignment'),
  other: t('Sessie', 'Session'),
};

/** Waar een blok of een regel in de dagstrook vandaan komt; het detailblad leest dit. */
export type Ref =
  | { kind: 'session'; session: AppPlanningSession }
  | { kind: 'item'; item: AppPlanningItem }
  | { kind: 'vtk'; event: AppPlanningVtkEvent; occurrence: AppPlanningOccurrence }
  | { kind: 'personal'; item: AppPlanningPersonal }
  | { kind: 'friend'; lesson: FriendLesson }
  /** Een examen of taak van de blokkalender: tikken opent die dag in Blok. */
  | { kind: 'blok'; date: string }
  /** Een afspraak uit een agenda van je toestel (`phoneAgenda.ts`): enkel om te lezen. */
  | { kind: 'phone'; event: PhoneEvent };

/** Een blok in het tijdsraster. */
export type Block = {
  key: string;
  startMin: number;
  endMin: number;
  /** Het uur zoals het boven het blok staat; bij een voortzetting na middernacht leeg. */
  time: string;
  title: string;
  place: string | null;
  /** `friend`: een les van een vriend over je eigen rooster heen. */
  tone: Tone | 'vtk' | 'personal' | 'friend' | 'phone';
  /** De vrienden die in deze les zitten: "LV", of "LV +1". */
  badge?: string;
  /** Dezelfde namen voluit, voor de schermlezer. */
  friends?: string[];
  mandatory: boolean;
  done: boolean;
  hidden: boolean;
  ref: Ref;
  /** Een examen van de blokkalender: de index in `COURSE_COLORS` van het vak, in plaats van de toon. */
  colour?: number;
  /** Een afspraak van je toestel: de kleur van haar agenda, als bolletje. */
  dot?: string | null;
};

/** Een regel in de strook bovenaan een dag: een deadline, of iets dat de hele dag duurt. */
export type Chip = {
  key: string;
  label: string;
  vtk: boolean;
  done: boolean;
  ref: Ref;
  /** Een examen of taak van de blokkalender: de index in `COURSE_COLORS` van het vak. */
  colour?: number;
  exam?: boolean;
  /** Een afspraak van je toestel: de kleur van haar agenda, als bolletje. */
  dot?: string | null;
};

export type Placed = Block & { lane: number; lanes: number };

// ── Data als strings ────────────────────────────────────────────────────────

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

/** De dag `n` dagen na `date`. In UTC gerekend: dan bestaat er geen zomeruur. */
export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = parts(from);
  const [y2, m2, d2] = parts(to);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

/** 0 = maandag ... 6 = zondag. */
export function weekdayOf(date: string): number {
  const [y, m, d] = parts(date);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export function mondayOf(date: string): string {
  return addDays(date, -weekdayOf(date));
}

/** ISO-weeknummer, zoals de week op de site en op Burgieclan heet. */
export function isoWeek(date: string): number {
  const thursday = addDays(date, 3 - weekdayOf(date));
  const [y] = parts(thursday);
  return Math.floor(daysBetween(`${y}-01-01`, thursday) / 7) + 1;
}

const WEEKDAYS = IS_EN ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];
const MONTHS = IS_EN
  ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  : ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const MONTHS_LONG = IS_EN
  ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  : ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

export function weekdayShort(date: string): string {
  return WEEKDAYS[weekdayOf(date)];
}

export function dayNumber(date: string): number {
  return parts(date)[2];
}

/** "nov". */
export const monthShort = (date: string): string => MONTHS[parts(date)[1] - 1];

/** "di 24 nov". */
export function shortDay(date: string): string {
  const [, m, d] = parts(date);
  return `${weekdayShort(date)} ${d} ${MONTHS[m - 1]}`;
}

/** "november 2026", of "nov - dec 2026" wanneer de zichtbare dagen over een maand lopen. */
export function monthSpan(first: string, last: string): string {
  const [y1, m1] = parts(first);
  const [y2, m2] = parts(last);
  if (m1 === m2 && y1 === y2) return `${MONTHS_LONG[m1 - 1]} ${y1}`;
  if (y1 === y2) return `${MONTHS[m1 - 1]} - ${MONTHS[m2 - 1]} ${y1}`;
  return `${MONTHS[m1 - 1]} ${y1} - ${MONTHS[m2 - 1]} ${y2}`;
}

const minutesOf = (time: string | null): number | null => {
  if (!time) return null;
  const [h, m] = time.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};

// ── Het raster ──────────────────────────────────────────────────────────────

/**
 * De dagen van het raster: vier weken terug (wat moet ik nog inhalen) tot een
 * week na het laatste dat erin staat, en minstens vier maanden vooruit. Niet
 * eindeloos: het is een horizontale lijst, en elke dag is een kolom.
 */
export function dayRange(planning: AppPlanning): string[] {
  const today = planning.today || new Date().toISOString().slice(0, 10);
  const first = mondayOf(addDays(today, -28));
  let last = addDays(today, 120);
  const dates = [
    ...planning.sessions.map((s) => s.date),
    ...planning.items.map((i) => i.date),
    ...planning.vtkEvents.flatMap((v) => v.occurrences.map((o) => o.endDate)),
  ];
  for (const date of dates) if (date > last) last = date;
  const cap = addDays(today, 365);
  if (last > cap) last = cap;
  last = addDays(last, 7);
  const count = daysBetween(first, last) + 1;
  return Array.from({ length: count }, (_, i) => addDays(first, i));
}

/** Hoe lang een examen duurt als er niets ingevuld is: drie uur. */
export const EXAM_MINUTES = 180;

const hhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export type DayContent = { blocks: Block[]; chips: Chip[] };

/**
 * Wat er op elke dag staat. Verborgen lessen enkel met `showHidden`.
 *
 * Met `view` staan de roosters van vrienden erbij, over het jouwe heen of in de
 * plaats ervan. Een les waar jullie allebei in zitten, staat er één keer, met hun
 * initialen erop: zo zie je meteen wie er mee in de zaal zit.
 */
export function contentByDay(
  planning: AppPlanning,
  showHidden: boolean,
  view: FriendView | null = null,
  blok: BlokView | null = null,
  phone: PhoneEvent[] = [],
): Map<string, DayContent> {
  if (view?.mode === 'only') return friendsByDay(view);
  const days = new Map<string, DayContent>();
  const day = (date: string) => {
    let content = days.get(date);
    if (!content) {
      content = { blocks: [], chips: [] };
      days.set(date, content);
    }
    return content;
  };

  // De examens en taken van de blokkalender bovenaan hun dag, in de kleur van hun vak
  // (december 2026, zoals de week van Burgieclan): ze hebben een dag, geen uur.
  for (const exam of planning.block?.exams ?? []) {
    const course = blok?.course(exam.subject);
    // Met een uur staat het examen in de uren, zo lang als het duurt: drie uur tenzij anders
    // ingevuld (16 december 2026). Zonder uur blijft het bovenaan de dag.
    const [h, m] = (exam.time ?? '').split(':').map(Number);
    if (exam.time && Number.isFinite(h) && Number.isFinite(m)) {
      const startMin = h * 60 + m;
      const endMin = Math.min(24 * 60, startMin + (exam.duration ?? EXAM_MINUTES));
      const name = course?.label ?? exam.subjectLabel;
      day(exam.date).blocks.push({
        key: `be:${exam.id}`,
        startMin,
        endMin,
        time: `${exam.time}–${hhmm(endMin)}`,
        title: `${t('Examen', 'Exam')} ${name}`,
        place: null,
        tone: 'other',
        mandatory: false,
        done: false,
        hidden: false,
        ref: { kind: 'blok', date: exam.date },
        colour: course?.colour ?? 0,
      });
      continue;
    }
    day(exam.date).chips.push({
      key: `be:${exam.id}`,
      label: `${t('Examen', 'Exam')} ${course?.label ?? exam.subjectLabel}${exam.time ? ` ${exam.time}` : ''}`,
      vtk: false,
      done: false,
      ref: { kind: 'blok', date: exam.date },
      colour: course?.colour ?? 0,
      exam: true,
    });
  }
  for (const task of planning.block?.tasks ?? []) {
    const course = blok?.course(task.subject) ?? null;
    const name = course?.label ?? task.subjectLabel ?? '';
    const title = name && task.title === name ? '' : task.title;
    day(task.date).chips.push({
      key: `bt:${task.id}`,
      label: name && title ? `${name}: ${title}` : name || title,
      vtk: false,
      done: task.done,
      ref: { kind: 'blok', date: task.date },
      colour: course?.colour,
    });
  }

  for (const session of planning.sessions) {
    const hidden = session.hidden !== null;
    if (hidden && !showHidden) continue;
    day(session.date).blocks.push({
      key: `s:${session.uid}`,
      startMin: session.startMin,
      endMin: session.endMin,
      time: session.start,
      title: session.course,
      place: session.location,
      tone: toneOf(session.type),
      mandatory: session.mandatory !== null,
      done: session.done,
      hidden,
      ref: { kind: 'session', session },
    });
  }

  // Lessen van vrienden die je in je eigen planning zette: gewone lessen, met wie erbij.
  for (const added of planning.friendLessons ?? []) {
    for (const session of added.sessions) {
      const here = day(session.date).blocks;
      const own = here.find((block) => block.ref.kind === 'session' && sameLesson(block.ref.session, session));
      if (own) continue;
      const lesson: FriendLesson = {
        session,
        friends: [{ id: added.friendId, name: added.friendName }],
        added: { id: added.id, weekly: added.weekly },
      };
      // Twee keer toegevoegd (los en wekelijks, of van twee vrienden): één blok.
      if (here.some((block) => block.ref.kind === 'friend' && sameLesson(block.ref.lesson.session, session))) continue;
      here.push(friendBlock(lesson, toneOf(session.type)));
    }
  }

  if (view) {
    for (const friend of view.friends) {
      for (const session of friend.sessions) {
        const here = day(session.date).blocks;
        const index = here.findIndex(
          (block) =>
            (block.ref.kind === 'session' && sameLesson(block.ref.session, session)) ||
            (block.ref.kind === 'friend' && sameLesson(block.ref.lesson.session, session)),
        );
        if (index === -1) {
          here.push(friendBlock({ session, friends: [{ id: friend.id, name: friend.name }], added: null }, 'friend'));
        } else {
          here[index] = withFriend(here[index], friend);
        }
      }
    }
  }

  for (const item of planning.items) {
    const start = minutesOf(item.time);
    const ref: Ref = { kind: 'item', item };
    if (item.kind === 'mandatory' && start !== null) {
      const end = minutesOf(item.end);
      day(item.date).blocks.push({
        key: `i:${item.id}`,
        startMin: start,
        endMin: Math.min(1440, end !== null && end > start ? end : start + 60),
        time: item.time ?? '',
        title: item.title,
        place: item.subjectLabel,
        tone: 'other',
        mandatory: true,
        done: item.done,
        hidden: false,
        ref,
      });
    } else {
      const prefix = item.kind === 'deadline' ? 'Deadline' : t('Verplicht', 'Mandatory');
      day(item.date).chips.push({
        key: `i:${item.id}`,
        label: `${item.time ? `${item.time} ` : ''}${prefix}: ${item.title}`,
        vtk: false,
        done: item.done,
        ref,
      });
    }
  }

  // Je eigen privé items: een blok, of bovenaan de dag wanneer het de hele dag duurt.
  for (const item of planning.personal ?? []) {
    const ref: Ref = { kind: 'personal', item };
    if (item.allDay) {
      day(item.date).chips.push({ key: `p:${item.id}`, label: item.title, vtk: false, done: false, ref });
      continue;
    }
    day(item.date).blocks.push({
      key: `p:${item.id}`,
      startMin: item.startMin,
      endMin: Math.max(item.endMin, item.startMin + 15),
      time: item.start ?? '',
      title: item.title,
      place: item.location,
      tone: 'personal',
      mandatory: false,
      done: false,
      hidden: false,
      ref,
    });
  }

  for (const event of planning.vtkEvents) {
    for (const occurrence of event.occurrences) {
      const ref: Ref = { kind: 'vtk', event, occurrence };
      const title = occurrence.label ? `${event.title}: ${occurrence.label}` : event.title;
      const span = Math.max(0, daysBetween(occurrence.date, occurrence.endDate));
      if (occurrence.allDay) {
        for (let i = 0; i <= span; i++) {
          day(addDays(occurrence.date, i)).chips.push({
            key: `v:${occurrence.key}:${i}`,
            label: title,
            vtk: true,
            done: false,
            ref,
          });
        }
        continue;
      }
      const block = {
        title,
        place: occurrence.location,
        tone: 'vtk' as const,
        mandatory: false,
        done: false,
        hidden: false,
        ref,
      };
      day(occurrence.date).blocks.push({
        ...block,
        key: `v:${occurrence.key}`,
        startMin: occurrence.startMin,
        endMin: occurrence.endMin,
        time: occurrence.start ?? '',
      });
      // Een avond die na middernacht doorloopt, staat ook op de volgende dag:
      // wie om half twee nog op een cantus staat, ziet dat in die kolom.
      const endMin = minutesOf(occurrence.end) ?? 0;
      for (let i = 1; i <= span; i++) {
        const last = i === span;
        if (last && endMin === 0) break;
        day(addDays(occurrence.date, i)).blocks.push({
          ...block,
          key: `v:${occurrence.key}:${i}`,
          startMin: 0,
          endMin: last ? Math.max(endMin, 15) : 1440,
          time: '',
        });
      }
    }
  }

  addPhoneEvents(phone, day);
  return days;
}

const same = (a: string, b: string) => {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  return x.length > 0 && y.length > 0 && (x.includes(y) || y.includes(x));
};

/**
 * De afspraken uit je eigen agenda's, na al de rest. Wat er al staat, komt er niet
 * nog eens bij: wie op de export van zijn planning geabonneerd is, of een
 * VTK-evenement met "In agenda" in zijn agenda zette, zou anders alles dubbel zien.
 */
function addPhoneEvents(events: PhoneEvent[], day: (date: string) => DayContent) {
  for (const event of events) {
    const ref: Ref = { kind: 'phone', event };
    const title = event.title || t('Afspraak', 'Event');
    const span = Math.max(0, daysBetween(event.date, event.endDate));
    if (event.allDay) {
      for (let i = 0; i <= span; i++) {
        const chips = day(addDays(event.date, i)).chips;
        if (chips.some((chip) => chip.ref.kind !== 'phone' && same(chip.label, title))) continue;
        chips.push({ key: `t:${event.key}:${i}`, label: title, vtk: false, done: false, ref, dot: event.color });
      }
      continue;
    }
    const known = day(event.date).blocks.some(
      (block) =>
        block.ref.kind !== 'phone' &&
        block.startMin === event.startMin &&
        (span > 0 || block.endMin === event.endMin) &&
        same(block.title, title),
    );
    if (known) continue;
    for (let i = 0; i <= span; i++) {
      const first = i === 0;
      const last = i === span;
      day(addDays(event.date, i)).blocks.push({
        key: `t:${event.key}:${i}`,
        startMin: first ? event.startMin : 0,
        endMin: Math.max(last ? event.endMin : 1440, (first ? event.startMin : 0) + 15),
        time: first ? event.start : '',
        title,
        place: event.location,
        tone: 'phone',
        mandatory: false,
        done: false,
        hidden: false,
        ref,
        dot: event.color,
      });
    }
  }
}

function friendBlock(lesson: FriendLesson, tone: Block['tone']): Block {
  const { session } = lesson;
  const names = lesson.friends.map((friend) => friend.name);
  return {
    key: `f:${lesson.friends[0].id}:${session.uid}`,
    startMin: session.startMin,
    endMin: session.endMin,
    time: session.start,
    title: session.course,
    place: session.location,
    tone,
    badge: badgeFor(names),
    friends: names,
    mandatory: false,
    done: false,
    hidden: false,
    ref: { kind: 'friend', lesson },
  };
}

/** Nog een vriend in een les die er al staat. */
function withFriend(block: Block, friend: { id: string; name: string }): Block {
  const names = block.friends ?? [];
  if (block.ref.kind === 'friend') {
    if (block.ref.lesson.friends.some((known) => known.id === friend.id)) return block;
    const friends = [...block.ref.lesson.friends, { id: friend.id, name: friend.name }];
    return {
      ...block,
      friends: friends.map((f) => f.name),
      badge: badgeFor(friends.map((f) => f.name)),
      ref: { kind: 'friend', lesson: { ...block.ref.lesson, friends } },
    };
  }
  const next = [...names, friend.name];
  return { ...block, friends: next, badge: badgeFor(next) };
}

/** Enkel de roosters van je vrienden, in de gewone kleuren van een les. */
function friendsByDay(view: FriendView): Map<string, DayContent> {
  const days = new Map<string, DayContent>();
  for (const friend of view.friends) {
    for (const session of friend.sessions) {
      const content = days.get(session.date) ?? { blocks: [], chips: [] };
      days.set(session.date, content);
      const index = content.blocks.findIndex(
        (block) => block.ref.kind === 'friend' && sameLesson(block.ref.lesson.session, session),
      );
      if (index === -1) {
        content.blocks.push(
          friendBlock({ session, friends: [{ id: friend.id, name: friend.name }], added: null }, toneOf(session.type)),
        );
      } else {
        content.blocks[index] = withFriend(content.blocks[index], friend);
      }
    }
  }
  return days;
}

/** Alle lessen waar je naartoe gaat: je eigen rooster, en wat je van vrienden toevoegde. */
export function lessonsOf(planning: AppPlanning): AppPlanningSession[] {
  const own = planning.sessions.filter((session) => session.hidden === null);
  const out = [...own];
  for (const added of planning.friendLessons ?? []) {
    for (const session of added.sessions) {
      if (!out.some((known) => sameLesson(known, session))) out.push(asSession(session));
    }
  }
  return out;
}

/** Naast elkaar wat tegelijk valt, zoals de weekweergave op Burgieclan. */
export function place(blocks: Block[]): Placed[] {
  const sorted = [...blocks].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;
  const flush = () => {
    for (const p of cluster) p.lanes = laneEnds.length;
    out.push(...cluster);
    cluster = [];
    laneEnds = [];
  };
  for (const block of sorted) {
    if (cluster.length > 0 && block.startMin >= clusterEnd) {
      flush();
      clusterEnd = -1;
    }
    let lane = laneEnds.findIndex((end) => end <= block.startMin);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(block.endMin);
    } else {
      laneEnds[lane] = block.endMin;
    }
    cluster.push({ ...block, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, block.endMin);
  }
  flush();
  return out;
}
