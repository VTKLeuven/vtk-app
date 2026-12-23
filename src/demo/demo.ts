import { t } from '../i18n';
import { countedSince } from '../blokken/clock';
import { clearCache, clearPref, getPref, setPref } from '../storage';
import {
  APP_GAMES,
  APP_NOTIFICATION_TOPICS,
  STUDY_BUILDINGS,
  STUDY_LANDMARKS,
  STUDY_POMODOROS,
  type AppAbilities,
  type AppBootstrap,
  type AppBurgieclanCourse,
  type AppBurgieclanCourseDetail,
  type AppBurgieclanCourses,
  type AppCalendar,
  type AppCalendarEvent,
  type AppCalendarEventDetail,
  type AppCudiCatalog,
  type AppCudiOrder,
  type AppCudiOrderInput,
  type AppCudiOrderResult,
  type AppCudiOverview,
  type AppCudiTimeslots,
  type AppFriends,
  type AppFriendTimetable,
  type AppGameAttempt,
  type AppGameBoard,
  type AppGamePeriod,
  type AppGameKey,
  type AppLocale,
  type AppMyOrder,
  type AppNotificationSettings,
  type AppNotificationTopic,
  type AppPiano,
  type AppPlanning,
  type AppPlanningExamInput,
  type AppPlanningOperation,
  type AppPlanningTaskInput,
  type AppPollAnswerInput,
  type AppPolls,
  type AppProfile,
  type AppQuiz,
  type AppQuizAnswerResult,
  type AppServiceStatus,
  type AppShift,
  type AppShifts,
  type AppSpel,
  type AppStudyCity,
  type AppStudyCityPeriod,
  type AppStudyCollection,
  type AppStudyGroupBoard,
  type AppStudyMemberIsland,
  type AppStudyMemberStats,
  type AppStudyOverview,
  type AppStudySession,
  type AppStudyShop,
  type AppStudyStats,
  type AppStudyStopResult,
  type AppStudyTask,
  type AppTheokot,
  type AppTheokotOrderInput,
  type AppToday,
  type AppViewer,
  type AppVouchers,
  type AppStudyBreakRequest,
  type AppStudyGroupCity,
  type AppStudyGroupCityPeriod,
  type AppStudyGroupExams,
} from '../api/contract';

/**
 * Geisoleerde demomodus, naar het patroon van `demo.ts` in schuss-elo.
 *
 *   e-mail     demo@vtk.be
 *   wachtwoord demo
 *
 * Wie hiermee inlogt (zoals een Google Play- of App Store-reviewer) belandt in
 * een aparte zandbak met realistische VTK-gegevens zonder KU Leuven-SSO, 2FA of
 * echte schrijfverzoeken naar vtk.be. Uitloggen zet de zandbak netjes terug.
 */

export const DEMO_EMAIL = 'demo@vtk.be';
const DEMO_PASSWORD = 'demo';
const DEMO_PREF_KEY = 'demo-session';

let activeCache: boolean | null = null;

export function isDemoLogin(email: string, password: string): boolean {
  return email.trim().toLowerCase() === DEMO_EMAIL && password === DEMO_PASSWORD;
}

export function isDemoSession(): boolean {
  if (activeCache !== null) return activeCache;
  try {
    activeCache = getPref(DEMO_PREF_KEY) === '1';
  } catch {
    activeCache = false;
  }
  return activeCache;
}

export function startDemoSession(): void {
  resetDemoState();
  activeCache = true;
  try {
    setPref(DEMO_PREF_KEY, '1');
  } catch {
    // SQLite fout mag de demosessie in het geheugen niet tegenhouden.
  }
  clearCache();
}

export function endDemoSession(): void {
  resetDemoState();
  activeCache = false;
  try {
    clearPref(DEMO_PREF_KEY);
  } catch {
    // Voorkeur blijft desnoods leeg bij herstart.
  }
  clearCache();
}

// -----------------------------------------------------------------------------
// Hulpjes voor datums en uren (altijd relatief aan vandaag)
// -----------------------------------------------------------------------------

function brusselsDateKey(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** De periode van een ranglijst in de demo: deze week, maandag tot en met zondag. */
function demoGamePeriod(): AppGamePeriod {
  const back = (new Date(`${brusselsDateKey()}T12:00:00Z`).getUTCDay() + 6) % 7;
  return { from: brusselsDateKey(-back), until: brusselsDateKey(6 - back) };
}

function isoAt(offsetDays: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function pick<T>(locale: AppLocale, nl: T, en: T): T {
  return locale === 'en' ? en : nl;
}

// -----------------------------------------------------------------------------
// Veranderlijke demotoestand in het geheugen (reset bij elke demo-login/uitlog)
// -----------------------------------------------------------------------------

type DemoMutableState = {
  starredEventIds: Set<string>;
  theokotOrderedLines: { sessionItemId: string; quantity: number }[] | null;
  registeredShiftIds: Set<string>;
  pollAnswers: Record<string, { value: number | null; text: string | null }>;
  pollAnswered: boolean;
  pianoMineStartsAt: string | null;
  notificationTopics: Record<string, boolean>;
  followedCategories: Set<string>;
  studySession: AppStudySession | null;
  studySessionTickAt: number | null;
  studyTodaySeconds: number;
  studySubjects: string[];
  studyCoins: number;
  studyAvatar: string | null;
  studyTheme: string;
  studyShareExams: boolean;
  studyBreakComing: boolean;
  /** Examens van groepsgenoten die je al succes wenste. */
  studyWished: string[];
  studyOwned: string[];
  studyDailyGoalMinutes: number;
  studyWeeklyGoalMinutes: number | null;
  planningDoneUids: Set<string>;
  planningPersonal: NonNullable<AppPlanning['personal']>;
  /** `null`: nog niets gewijzigd, dan wat er van bij het begin staat. */
  planningItems: AppPlanning['items'] | null;
  planningBlock: NonNullable<AppPlanning['block']>;
  burgieclanFavorites: Set<number>;
  cudiOrders: AppCudiOrder[];
  cudiTimeslotId: string | null;
  quizStarted: boolean;
  quizAnswers: (AppQuizAnswerResult | null)[];
  gameBests: Partial<Record<AppGameKey, number>>;
  gameAttempts: Partial<Record<AppGameKey, number>>;
};

function createInitialState(): DemoMutableState {
  const topics: Record<string, boolean> = {};
  for (const entry of APP_NOTIFICATION_TOPICS) {
    topics[entry.topic] = entry.defaultOn;
  }
  return {
    starredEventIds: new Set(['demo-evt-cantus']),
    theokotOrderedLines: null,
    registeredShiftIds: new Set(['demo-shift-1']),
    pollAnswers: {},
    pollAnswered: false,
    pianoMineStartsAt: isoAt(1, 14, 0),
    notificationTopics: topics,
    followedCategories: new Set(['ontspanning', 'cultuur']),
    studySession: null,
    studySessionTickAt: null,
    studyTodaySeconds: 5_400,
    studySubjects: [t('Lineaire Algebra', 'Linear Algebra'), t('Thermodynamica', 'Thermodynamics'), t('Elektrische Netwerken', 'Electrical Networks')],
    studyCoins: 185,
    studyAvatar: 'tandwiel',
    studyTheme: 'gewoon',
    studyShareExams: true,
    studyBreakComing: false,
    studyWished: [],
    studyOwned: ['avatar:tandwiel', 'theme:gewoon'],
    studyDailyGoalMinutes: 120,
    studyWeeklyGoalMinutes: 720,
    planningDoneUids: new Set(['demo-les-1']),
    planningPersonal: [
      {
        id: 'demo-pers-1',
        title: 'Groepsoverleg project',
        location: 'Campusbibliotheek Arenberg',
        note: 'Laboverslag doornemen voor vrijdag',
        date: brusselsDateKey(1),
        allDay: false,
        start: '16:00',
        end: '17:30',
        startMin: 960,
        endMin: 1050,
      },
    ],
    planningItems: null,
    planningBlock: {
      exams: [
        { id: 'demo-exam-1', subject: 'course:101', subjectLabel: t('Lineaire Algebra', 'Linear Algebra'), date: brusselsDateKey(14), time: '09:00' },
        { id: 'demo-exam-2', subject: `name:${t('Thermodynamica', 'Thermodynamics')}`, subjectLabel: t('Thermodynamica', 'Thermodynamics'), date: brusselsDateKey(20), time: '14:00' },
        { id: 'demo-exam-3', subject: 'course:104', subjectLabel: t('Algoritmen & Datastructuren', 'Algorithms & Data Structures'), date: brusselsDateKey(27), time: '09:00' },
      ],
      tasks: [
        { id: 'demo-task-0', date: brusselsDateKey(-1), subject: 'course:101', subjectLabel: t('Lineaire Algebra', 'Linear Algebra'), title: t('H3 samenvatten', 'Summarise ch. 3'), done: false },
        { id: 'demo-task-1', date: brusselsDateKey(0), subject: 'course:101', subjectLabel: t('Lineaire Algebra', 'Linear Algebra'), title: t('H4 oefeningen', 'Ch. 4 exercises'), done: false },
        { id: 'demo-task-2', date: brusselsDateKey(0), subject: `name:${t('Thermodynamica', 'Thermodynamics')}`, subjectLabel: t('Thermodynamica', 'Thermodynamics'), title: t('H1 - H2', 'Ch. 1 - 2'), done: true },
        { id: 'demo-task-3', date: brusselsDateKey(1), subject: `name:${t('Thermodynamica', 'Thermodynamics')}`, subjectLabel: t('Thermodynamica', 'Thermodynamics'), title: t('H3', 'Ch. 3'), done: false },
      ],
      freeDays: [brusselsDateKey(4)],
    },
    burgieclanFavorites: new Set([101, 102]),
    cudiOrders: [
      {
        id: 'demo-cudi-order-1',
        number: 20260412,
        createdAt: isoAt(-3, 11, 15),
        status: 'READY',
        open: true,
        total: 18.5,
        paidOnline: true,
        membershipFee: null,
        lines: [
          {
            id: 'demo-cudi-line-1',
            title: 'Thermodynamica: Cursusnota\'s (H01B0a)',
            quantity: 1,
            price: 18.5,
            status: 'ASSIGNED',
            pickupDeadline: isoAt(5, 17, 0),
            cancelable: true,
          },
        ],
      },
    ],
    cudiTimeslotId: 'demo-slot-1',
    quizStarted: false,
    quizAnswers: [null, null, null],
    gameBests: { rekenen: 42, eenheden: 35, binair: 28 },
    gameAttempts: {},
  };
}

let state: DemoMutableState = createInitialState();

function resetDemoState(): void {
  state = createInitialState();
}

// -----------------------------------------------------------------------------
// Bouwstenen van de zandbak
// -----------------------------------------------------------------------------

function demoViewer(locale: AppLocale): AppViewer {
  return {
    id: 'demo-user-vtk',
    name: 'Demo Student',
    email: DEMO_EMAIL,
    avatarUrl: null,
    locale,
    groups: [
      {
        id: 'demo-group-it',
        code: 'WG-IT',
        slug: 'it',
        name: pick(locale, 'Werkgroep IT', 'IT Working Group'),
        type: 'WERKGROEP',
        role: pick(locale, 'Lid', 'Member'),
      },
    ],
    needsOnboarding: false,
    needsStudyConfirmation: false,
  };
}

function demoAbilities(): AppAbilities {
  return {
    scanTickets: false,
    acceptVouchers: false,
    theokotPickup: false,
    planning: true,
    admin: false,
    transport: false,
    cudi: true,
    burgieclan: true,
  };
}

function demoServices(locale: AppLocale): AppServiceStatus[] {
  return [
    {
      key: 'theokot',
      name: 'Theokot',
      openNow: true,
      detail: pick(locale, 'Tot 14:00', 'Until 14:00'),
      live: false,
      unavailable: false,
      entries: [
        { day: pick(locale, 'Maandag', 'Monday'), hours: '11:30 - 14:00' },
        { day: pick(locale, 'Dinsdag', 'Tuesday'), hours: '11:30 - 14:00' },
        { day: pick(locale, 'Woensdag', 'Wednesday'), hours: '11:30 - 14:00' },
        { day: pick(locale, 'Donderdag', 'Thursday'), hours: '11:30 - 14:00' },
        { day: pick(locale, 'Vrijdag', 'Friday'), hours: '11:30 - 14:00' },
      ],
      note: pick(locale, 'Afhalen op vertoon van je studentenkaart.', 'Pick up with your student card.'),
      today: [{ start: 690, end: 840 }],
    },
    {
      key: 'cursusdienst',
      name: pick(locale, 'Cursusdienst', 'Book service'),
      openNow: true,
      detail: pick(locale, 'Tot 16:00', 'Until 16:00'),
      live: false,
      unavailable: false,
      entries: [
        { day: pick(locale, 'Maandag', 'Monday'), hours: '12:00 - 16:00' },
        { day: pick(locale, 'Woensdag', 'Wednesday'), hours: '12:00 - 16:00' },
        { day: pick(locale, 'Vrijdag', 'Friday'), hours: '12:00 - 15:00' },
      ],
      note: '',
      today: [{ start: 720, end: 960 }],
    },
    {
      key: 'elixir',
      name: "'t ElixIr",
      openNow: false,
      detail: pick(locale, 'Vanavond 21:00', 'Tonight 21:00'),
      live: false,
      unavailable: false,
      entries: [
        { day: pick(locale, 'Maandag', 'Monday'), hours: '21:00 - 03:00' },
        { day: pick(locale, 'Dinsdag', 'Tuesday'), hours: '21:00 - 03:00' },
        { day: pick(locale, 'Woensdag', 'Wednesday'), hours: '21:00 - 03:00' },
        { day: pick(locale, 'Donderdag', 'Thursday'), hours: '21:00 - 03:00' },
      ],
      note: '',
      today: [{ start: 1260, end: null }],
    },
  ];
}

function demoEvents(locale: AppLocale): AppCalendarEvent[] {
  const socialCategory = { slug: 'ontspanning', name: pick(locale, 'Ontspanning', 'Social'), colour: '#FFD23F', audience: null };
  const eduCategory = { slug: 'onderwijs', name: pick(locale, 'Onderwijs', 'Education'), colour: '#0E1A36', audience: null };
  return [
    {
      id: 'demo-evt-cantus',
      title: pick(locale, 'VTK Ingenieurscantus', 'VTK Engineering Cantus'),
      start: isoAt(1, 20, 0),
      end: isoAt(1, 23, 30),
      allDay: false,
      location: 'Alma 3, Heverlee',
      imageUrl: null,
      groupName: 'VTK Ontspanning',
      groupSlug: 'ontspanning',
      categories: [socialCategory],
      interested: state.starredEventIds.has('demo-evt-cantus'),
      interestedCount: 48,
      // Hetzelfde evenement als het ticket in `buildMyTickets`.
      ticketSlug: 'vtk-ingenieurscantus',
    },
    {
      id: 'demo-evt-lezing',
      title: pick(locale, 'Gastlezing: Duurzame Energie', 'Guest Lecture: Sustainable Energy'),
      start: isoAt(2, 18, 30),
      end: isoAt(2, 20, 30),
      allDay: false,
      location: '200K 00.06',
      imageUrl: null,
      groupName: 'VTK Bedrijfsrelaties',
      groupSlug: 'bedrijfsrelaties',
      categories: [eduCategory],
      interested: state.starredEventIds.has('demo-evt-lezing'),
      interestedCount: 31,
      ticketSlug: null,
    },
  ];
}

/** De pagina van een demo-evenement. Tot eind december 2026 vroeg de app die aan vtk.be, dat ze niet kent. */
function demoEventDetail(locale: AppLocale, id: string): AppCalendarEventDetail | undefined {
  const event = demoEvents(locale).find((item) => item.id === id);
  if (!event) return undefined;
  const description =
    id === 'demo-evt-cantus'
      ? pick(
          locale,
          'Een avond zingen uit de codex, met de hele faculteit aan lange tafels. Breng je codex mee; de liedjes staan ook in de app, onder Meer › Liederboek.',
          'An evening of singing from the codex, with the whole faculty at long tables. Bring your codex; the songs are also in the app, under More › Songbook.',
        )
      : pick(
          locale,
          'Een ingenieur uit de praktijk vertelt over windparken op zee: van het ontwerp van de fundering tot de aansluiting op het net. Achteraf is er een receptie.',
          'A practising engineer talks about offshore wind farms: from designing the foundation to connecting them to the grid. A reception follows.',
        );
  return { ...event, description, url: null, urlLabel: null, formSlug: null, isAlumniEvent: false, attendees: [] };
}

function buildTheokot(locale: AppLocale): AppTheokot {
  const items = [
    {
      id: 'demo-sw-smos',
      name: pick(locale, 'Smos kaas & hesp', 'Cheese & ham salad'),
      priceCents: 360,
      remaining: 18,
      isWeeklySpecial: false,
      imageUrl: null,
      ingredients: pick(locale, 'Kaas, hesp, sla, tomaat, ei, mayonaise', 'Cheese, ham, lettuce, tomato, egg, mayonnaise'),
    },
    {
      id: 'demo-sw-kip',
      name: pick(locale, 'Kip curry', 'Chicken curry'),
      priceCents: 380,
      remaining: 14,
      isWeeklySpecial: false,
      imageUrl: null,
      ingredients: pick(locale, 'Kip curry salade, sla, ananas', 'Chicken curry salad, lettuce, pineapple'),
    },
    {
      id: 'demo-sw-special',
      name: pick(locale, 'Broodje van de week: Pesto Mozzarella', 'Weekly special: Pesto Mozzarella'),
      priceCents: 420,
      remaining: 9,
      isWeeklySpecial: true,
      imageUrl: null,
      ingredients: pick(locale, 'Mozzarella, groene pesto, zongedroogde tomaat, rucola', 'Mozzarella, basil pesto, sun-dried tomato, arugula'),
    },
  ];

  const order = state.theokotOrderedLines
    ? {
        orderId: 'demo-theokot-order-1',
        status: 'CONFIRMED',
        totalCents: state.theokotOrderedLines.reduce((sum, line) => {
          const found = items.find((i) => i.id === line.sessionItemId);
          return sum + (found ? found.priceCents * line.quantity : 0);
        }, 0),
        canCancel: true,
        canEdit: true,
        canRelease: false,
        lines: state.theokotOrderedLines
          .map((line) => {
            const found = items.find((i) => i.id === line.sessionItemId);
            if (!found) return null;
            return {
              sessionItemId: found.id,
              name: found.name,
              quantity: line.quantity,
              unitPriceCents: found.priceCents,
            };
          })
          .filter((x): x is NonNullable<typeof x> => x !== null),
      }
    : null;

  return {
    sessions: [
      {
        id: 'demo-theokot-today',
        date: brusselsDateKey(0),
        pickupStart: isoAt(0, 12, 0),
        pickupEnd: isoAt(0, 13, 30),
        orderOpenAt: isoAt(0, 7, 0),
        orderCloseAt: isoAt(0, 23, 55),
        window: 'OPEN',
        canOrder: true,
        canTakeOver: false,
        weeklySpecialName: pick(locale, 'Pesto Mozzarella', 'Pesto Mozzarella'),
        items,
        order,
      },
    ],
    message: pick(
      locale,
      'Demomodus: bestellingen hier worden enkel lokaal bewaard en niet naar het Theokot gestuurd.',
      'Demo mode: orders placed here are stored locally in the sandbox and are not sent to Theokot.',
    ),
    maxItemsPerOrder: 3,
    maxWeeklySpecialPerOrder: 1,
    ban: null,
  };
}

function buildMyTickets(locale: AppLocale): AppMyOrder[] {
  return [
    {
      id: 'demo-order-1',
      orderNumber: 'VTK-DEMO-2026',
      status: 'PAID',
      totalCents: 1200,
      event: {
        slug: 'vtk-ingenieurscantus',
        title: pick(locale, 'VTK Ingenieurscantus', 'VTK Engineering Cantus'),
        startsAt: isoAt(1, 20, 0),
        location: 'Alma 3, Heverlee',
        imageUrl: null,
      },
      tickets: [
        {
          id: 'demo-ticket-1',
          publicId: 'DEMO-0001',
          status: 'ACTIVE',
          attendeeName: 'Demo Student',
          typeName: pick(locale, 'VTK-lid', 'VTK Member'),
          credential: 'VTK:TKT:DEMO-0001-SANDBOX',
          checkedInAt: null,
          pdfUrl: 'https://vtk.be/tickets',
          walletAppleUrl: null,
          walletGoogleUrl: null,
        },
      ],
    },
  ];
}

function buildShifts(locale: AppLocale): AppShifts {
  const all: AppShift[] = [
    {
      id: 'demo-shift-1',
      name: pick(locale, 'Theokot afhaalbalie', 'Theokot pickup counter'),
      description: pick(locale, 'Broodjes uitdelen tijdens de middagpauze.', 'Hand out sandwiches during the lunch break.'),
      instructions: null,
      location: 'Theokot, Celestijnenlaan 200',
      start: isoAt(2, 12, 0),
      end: isoAt(2, 13, 30),
      post: 'Theokot',
      reward: 1.5,
      maxParticipants: 4,
      takenSpots: 2,
      openToInternationals: true,
      registered: state.registeredShiftIds.has('demo-shift-1'),
      canUnregister: true,
      canRegister: !state.registeredShiftIds.has('demo-shift-1'),
      roster: [
        { name: 'Lotte Peeters', isSelf: false },
        ...(state.registeredShiftIds.has('demo-shift-1') ? [{ name: 'Demo Student', isSelf: true }] : []),
      ],
    },
    {
      id: 'demo-shift-2',
      name: pick(locale, 'Tappersshift \'t ElixIr', "'t ElixIr bar shift"),
      description: pick(locale, 'Een avond achter de toog staan in de fakbar.', 'Help behind the bar at the student pub.'),
      instructions: null,
      location: "'t ElixIr, Celestijnenlaan 200",
      start: isoAt(3, 21, 0),
      end: isoAt(4, 1, 0),
      post: 'Fakbar',
      reward: 3,
      maxParticipants: 4,
      takenSpots: 2,
      openToInternationals: true,
      registered: state.registeredShiftIds.has('demo-shift-2'),
      canUnregister: true,
      canRegister: !state.registeredShiftIds.has('demo-shift-2'),
      roster: [
        { name: 'Wout Janssens', isSelf: false },
        ...(state.registeredShiftIds.has('demo-shift-2') ? [{ name: 'Demo Student', isSelf: true }] : []),
      ],
    },
    {
      id: 'demo-shift-3',
      name: pick(locale, 'Cursusdienst verkoop', 'Book service counter'),
      description: pick(locale, 'Studenten helpen bij het afhalen van cursussen.', 'Help students pick up course books.'),
      instructions: null,
      location: 'Cudi, Celestijnenlaan 200',
      start: isoAt(4, 12, 30),
      end: isoAt(4, 14, 30),
      post: 'Cursusdienst',
      reward: 2,
      maxParticipants: 3,
      takenSpots: 1,
      openToInternationals: false,
      registered: state.registeredShiftIds.has('demo-shift-3'),
      canUnregister: true,
      canRegister: !state.registeredShiftIds.has('demo-shift-3'),
      roster: [
        { name: 'Fien Maes', isSelf: false },
        ...(state.registeredShiftIds.has('demo-shift-3') ? [{ name: 'Demo Student', isSelf: true }] : []),
      ],
    },
  ];
  return {
    mine: all.filter((s) => s.registered),
    available: all.filter((s) => !s.registered),
  };
}

function buildProfile(locale: AppLocale): AppProfile {
  const shifts = buildShifts(locale);
  return {
    name: 'Demo Student',
    email: DEMO_EMAIL,
    rNumber: 'r0987654',
    avatarUrl: null,
    studyProgrammes: [
      pick(locale, 'Bachelor Ingenieurswetenschappen', 'BSc Engineering Science'),
    ],
    groups: demoViewer(locale).groups,
    upcomingShifts: shifts.mine.map((s) => ({
      id: s.id,
      name: s.name,
      location: s.location,
      start: s.start,
      end: s.end,
      post: s.post,
      reward: s.reward,
    })),
    unpaidShiftsThisYear: 2,
    totalShifts: 4,
  };
}

function buildVouchers(locale: AppLocale): AppVouchers {
  return {
    balance: 4.5,
    earnedThisYear: 6,
    earned: 8,
    used: 3.5,
    shiftYear: {
      label: '2026-2027',
      count: 4,
      vouchers: 6,
      praesidium: false,
      tier: { min: 3, name: pick(locale, 'Trouwe helper', 'Regular helper') },
      next: { min: 6, name: pick(locale, 'Vaste waarde', 'Core volunteer') },
      tiers: [
        { min: 1, name: pick(locale, 'Starter', 'Starter') },
        { min: 3, name: pick(locale, 'Trouwe helper', 'Regular helper') },
        { min: 6, name: pick(locale, 'Vaste waarde', 'Core volunteer') },
      ],
      presaleAt: 3,
      inPraesidiumNow: false,
    },
    history: [
      {
        id: 'demo-v-1',
        kind: 'earned',
        amount: 2,
        label: pick(locale, 'Shift Cursusdienst', 'Book service shift'),
        at: isoAt(-6, 15, 0),
      },
      {
        id: 'demo-v-2',
        kind: 'spent',
        amount: 1.5,
        label: 'Theokot',
        at: isoAt(-3, 12, 30),
      },
      {
        id: 'demo-v-3',
        kind: 'earned',
        amount: 3,
        label: pick(locale, 'Tappersshift \'t ElixIr', "'t ElixIr bar shift"),
        at: isoAt(-10, 23, 0),
      },
    ],
    pass: 'VTK:PASS:DEMO-2026-SANDBOX',
    passExpiresAt: isoAt(0, 23, 59),
  };
}

function buildPolls(locale: AppLocale): AppPolls {
  return {
    missingProgramme: false,
    polls: [
      {
        id: 'demo-poll-1',
        title: pick(locale, 'Tussentijdse bevraging Semester 1', 'Mid-semester feedback survey'),
        askedBy: 'POC Ingenieurswetenschappen',
        openUntil: pick(locale, 'Tot vrijdag 23:59', 'Until Friday 23:59'),
        lead: pick(
          locale,
          'Hoe verloopt de werkdruk van de oefenzittingen dit semester?',
          'How is the workload of the exercise sessions this semester?',
        ),
        thanks: pick(locale, 'Bedankt voor je feedback!', 'Thanks for your feedback!'),
        anonymous: pick(locale, 'Je antwoorden worden anoniem verwerkt.', 'Your answers are processed anonymously.'),
        closesAt: isoAt(4, 23, 59),
        answered: state.pollAnswered,
        questions: [
          {
            id: 'q-score',
            kind: 'SCORE',
            text: pick(locale, 'Hoe haalbaar is de huidige werkdruk?', 'How manageable is the current workload?'),
            low: pick(locale, 'Te zwaar', 'Too heavy'),
            high: pick(locale, 'Goed haalbaar', 'Very manageable'),
          },
          {
            id: 'q-yn',
            kind: 'YES_NO',
            text: pick(locale, 'Zijn de opnames op tijd beschikbaar?', 'Are lecture recordings available on time?'),
            low: null,
            high: null,
          },
          {
            id: 'q-open',
            kind: 'OPEN',
            text: pick(locale, 'Nog opmerkingen voor de docenten?', 'Any remarks for the lecturers?'),
            low: null,
            high: null,
          },
        ],
        answers: state.pollAnswers,
      },
    ],
  };
}

function buildPiano(locale: AppLocale): AppPiano {
  const days = [0, 1, 2].map((offset) => ({
    date: brusselsDateKey(offset),
    slots: [12, 13, 14, 15, 16].map((hour) => {
      const startsAt = isoAt(offset, hour, 0);
      const endsAt = isoAt(offset, hour + 1, 0);
      const isMine = state.pianoMineStartsAt === startsAt;
      const isTaken = !isMine && offset === 0 && hour === 13;
      return {
        startsAt,
        endsAt,
        state: isMine ? ('MINE' as const) : isTaken ? ('TAKEN' as const) : ('FREE' as const),
        takenByName: isTaken ? 'Lotte Peeters' : isMine ? 'Demo Student' : null,
        bookable: !isMine && !isTaken,
        reservationId: isMine ? `demo-piano-${startsAt}` : null,
      };
    }),
  }));
  return {
    days,
    info: pick(
      locale,
      'De VTK-piano staat in het studentenlokaal. Reserveer maximaal 2 uur per week.',
      'The VTK piano is in the student room. Reserve up to 2 hours per week.',
    ),
    maxPerWeek: 2,
    usedThisWeek: state.pianoMineStartsAt ? 1 : 0,
    slotMinutes: 60,
  };
}

function buildNotifications(locale: AppLocale): AppNotificationSettings {
  return {
    topics: APP_NOTIFICATION_TOPICS.map(({ topic }) => ({
      topic,
      enabled: state.notificationTopics[topic] ?? true,
    })),
    followedCategories: [...state.followedCategories],
    categories: [
      { slug: 'ontspanning', name: pick(locale, 'Ontspanning', 'Social'), colour: '#FFD23F', audience: null },
      { slug: 'cultuur', name: pick(locale, 'Cultuur', 'Culture'), colour: '#0E1A36', audience: null },
      { slug: 'sport', name: pick(locale, 'Sport', 'Sports'), colour: '#16663F', audience: null },
      { slug: 'onderwijs', name: pick(locale, 'Onderwijs', 'Education'), colour: '#5C667F', audience: null },
    ],
  };
}

function buildPlanning(locale: AppLocale): AppPlanning {
  const d0 = brusselsDateKey(0);
  const d1 = brusselsDateKey(1);
  const d2 = brusselsDateKey(2);
  const sessions = [
    {
      uid: 'demo-les-1',
      date: d0,
      start: '09:00',
      end: '11:00',
      startMin: 540,
      endMin: 660,
      course: pick(locale, 'Lineaire Algebra', 'Linear Algebra'),
      code: 'H01A0a',
      subject: 'course:101',
      type: 'college',
      location: '200K 00.06',
      people: 'Prof. Peeters',
      done: state.planningDoneUids.has('demo-les-1'),
      hidden: null,
      hiddenRule: null,
      mandatory: null,
      mandatoryRule: null,
      courseUrl: null,
    },
    {
      uid: 'demo-les-2',
      date: d0,
      start: '14:00',
      end: '16:00',
      startMin: 840,
      endMin: 960,
      course: pick(locale, 'Thermodynamica', 'Thermodynamics'),
      code: 'H01B0a',
      subject: 'course:102',
      type: 'oefenzitting',
      location: '200A 00.225',
      people: 'Prof. Janssens',
      done: state.planningDoneUids.has('demo-les-2'),
      hidden: null,
      hiddenRule: null,
      mandatory: 'event' as const,
      mandatoryRule: null,
      courseUrl: null,
    },
    {
      uid: 'demo-les-3',
      date: d1,
      start: '10:30',
      end: '12:30',
      startMin: 630,
      endMin: 750,
      course: pick(locale, 'Elektrische Netwerken', 'Electrical Networks'),
      code: 'H01C0a',
      subject: 'course:103',
      type: 'practicum',
      location: '200C 01.02',
      people: 'Prof. De Smet',
      done: state.planningDoneUids.has('demo-les-3'),
      hidden: null,
      hiddenRule: null,
      mandatory: 'rule' as const,
      mandatoryRule: null,
      courseUrl: null,
    },
    {
      uid: 'demo-les-4',
      date: d2,
      start: '13:30',
      end: '15:30',
      startMin: 810,
      endMin: 930,
      course: pick(locale, 'Algoritmen & Datastructuren', 'Algorithms & Data Structures'),
      code: 'H01D0a',
      subject: 'course:104',
      type: 'college',
      location: '200K 00.06',
      people: 'Prof. Wouters',
      done: state.planningDoneUids.has('demo-les-4'),
      hidden: null,
      hiddenRule: null,
      mandatory: null,
      mandatoryRule: null,
      courseUrl: null,
    },
  ];

  const nowDate = new Date();
  return {
    available: true,
    subscribed: true,
    today: d0,
    now: nowDate.getHours() * 60 + nowDate.getMinutes(),
    lastSync: new Date().toISOString(),
    syncError: null,
    icsUrl: 'https://vtk.be/demo/rooster.ics',
    feedUrl: null,
    webcalUrl: null,
    burgieclanUrl: 'https://burgieclan.be',
    subjects: [
      { key: 'course:101', label: pick(locale, 'Lineaire Algebra', 'Linear Algebra') },
      { key: 'course:102', label: pick(locale, 'Thermodynamica', 'Thermodynamics') },
      { key: 'course:103', label: pick(locale, 'Elektrische Netwerken', 'Electrical Networks') },
      { key: 'course:104', label: pick(locale, 'Algoritmen & Datastructuren', 'Algorithms & Data Structures') },
    ],
    sessions,
    items: state.planningItems ?? [
      {
        id: 'demo-item-1',
        subject: 'course:102',
        subjectLabel: pick(locale, 'Thermodynamica', 'Thermodynamics'),
        kind: 'deadline',
        title: pick(locale, 'Laboverslag indienen', 'Submit lab report'),
        date: brusselsDateKey(3),
        time: '23:59',
        end: null,
        note: 'Toledo',
        done: false,
      },
    ],
    vtkEvents: [
      {
        id: 'demo-evt-cantus',
        title: pick(locale, 'VTK Ingenieurscantus', 'VTK Engineering Cantus'),
        location: 'Alma 3, Heverlee',
        url: 'https://vtk.be',
        occurrences: [
          {
            key: 'demo-occ-1',
            date: d1,
            endDate: d1,
            start: '20:00',
            end: '23:30',
            startMin: 1200,
            endMin: 1410,
            allDay: false,
            label: null,
            location: 'Alma 3, Heverlee',
          },
        ],
      },
    ],
    block: state.planningBlock,
    personal: state.planningPersonal,
    friendLessons: [],
  };
}

let demoBlockId = 0;

/** De blokkalender na één wijziging, zoals Burgieclan ze teruggeeft. */
function demoBlockAfter(block: NonNullable<AppPlanning['block']>, op: AppPlanningOperation): NonNullable<AppPlanning['block']> {
  const labelOf = (key: string) =>
    [...block.exams, ...block.tasks].find((entry) => entry.subject === key)?.subjectLabel ??
    buildPlanning('nl').subjects.find((entry) => entry.key === key)?.label ??
    key.replace(/^(name|course):/, '');
  const exam = (id: string, input: AppPlanningExamInput) => ({ id, ...input, subjectLabel: labelOf(input.subject) });
  const task = (id: string, input: AppPlanningTaskInput, done: boolean) => {
    const subjectLabel = input.subject ? labelOf(input.subject) : null;
    return { id, date: input.date, subject: input.subject, subjectLabel, title: input.title || subjectLabel || '', done };
  };
  switch (op.op) {
    case 'addExam':
      return { ...block, exams: [...block.exams, exam(`demo-exam-n${++demoBlockId}`, op.exam)] };
    case 'updateExam':
      return { ...block, exams: block.exams.map((e) => (e.id === op.id ? exam(e.id, op.exam) : e)) };
    case 'deleteExam':
      return { ...block, exams: block.exams.filter((e) => e.id !== op.id) };
    case 'addTask':
      return { ...block, tasks: [...block.tasks, task(`demo-task-n${++demoBlockId}`, op.task, false)] };
    case 'updateTask':
      return { ...block, tasks: block.tasks.map((e) => (e.id === op.id ? task(e.id, op.task, e.done) : e)) };
    case 'deleteTask':
      return { ...block, tasks: block.tasks.filter((e) => e.id !== op.id) };
    case 'taskDone':
      return { ...block, tasks: block.tasks.map((e) => (e.id === op.id ? { ...e, done: op.value } : e)) };
    case 'catchUp': {
      const today = brusselsDateKey(0);
      return { ...block, tasks: block.tasks.map((e) => (!e.done && e.date < today ? { ...e, date: op.date } : e)) };
    }
    case 'freeDay':
      return { ...block, freeDays: op.value ? [...block.freeDays, op.date] : block.freeDays.filter((day) => day !== op.date) };
    default:
      return block;
  }
}

let lastDemoNowMs = 0;

function nextDemoNowMs(): number {
  const now = Date.now();
  lastDemoNowMs = now > lastDemoNowMs ? now : lastDemoNowMs + 1;
  return lastDemoNowMs;
}

function advanceDemoStudySession(nowMs: number): void {
  const sess = state.studySession;
  if (!sess || sess.paused || state.studySessionTickAt === null) {
    state.studySessionTickAt = sess && !sess.paused ? nowMs : null;
    return;
  }
  const delta = Math.max(0, Math.floor((nowMs - state.studySessionTickAt) / 1000));
  if (delta <= 0) return;
  state.studySessionTickAt = nowMs;
  // Zoals de site: de pauze van een pomodoro telt niet, en haar ronde loopt mee.
  const counted = countedSince(sess, delta);
  const pomodoro = sess.build?.pomodoro ?? null;
  state.studySession = {
    ...sess,
    seconds: sess.seconds + counted,
    build: sess.build
      ? {
          ...sess.build,
          seconds: sess.build.seconds + counted,
          pomodoro: pomodoro && { ...pomodoro, position: pomodoro.position + delta },
        }
      : null,
  };
}

function buildStudyOverview(): AppStudyOverview {
  const nowMs = nextDemoNowMs();
  advanceDemoStudySession(nowMs);
  const days = [-6, -5, -4, -3, -2, -1, 0].map((offset) => {
    const seconds = offset === 0 ? state.studyTodaySeconds : offset % 2 === 0 ? 7_200 : 5_400;
    return {
      date: brusselsDateKey(offset),
      seconds,
      goalMet: seconds >= state.studyDailyGoalMinutes * 60,
    };
  });
  const weekSeconds = days.reduce((sum, day) => sum + day.seconds, 0);

  return {
    now: new Date(nowMs).toISOString(),
    session: state.studySession,
    todaySeconds: state.studyTodaySeconds,
    weekSeconds,
    streak: 4,
    dailyGoalMinutes: state.studyDailyGoalMinutes,
    week: days,
    subjects: state.studySubjects,
    groups: [
      {
        id: 'demo-study-grp-1',
        name: 'Arenberg Blokkers',
        kind: 'friends',
        code: 'VTK-DEMO',
        memberCount: 3,
        liveCount: state.studySession ? 2 : 1,
        isOwner: true,
        weeklyGoalMinutes: 600,
        weekSeconds: weekSeconds + 42_000,
        members: [
          {
            userId: 'demo-user-vtk',
            name: 'Demo Student',
            avatarUrl: null,
            avatar: state.studyAvatar,
            building: state.studySession?.build?.building ?? 'cba',
            studying: Boolean(state.studySession && !state.studySession.paused),
            paused: Boolean(state.studySession?.paused),
            subject: state.studySession?.subject ?? null,
            liveSeconds: state.studySession?.seconds ?? null,
            locked: state.studySession?.locked ?? false,
            startedAt: state.studySession?.startedAt ?? null,
            weekSeconds,
            todaySeconds: state.studyTodaySeconds,
            periodSeconds: weekSeconds,
            isYou: true,
          },
          {
            userId: 'demo-friend-lotte',
            name: 'Lotte Peeters',
            avatarUrl: null,
            avatar: 'chip',
            building: 'alma3',
            studying: true,
            paused: false,
            subject: t('Thermodynamica', 'Thermodynamics'),
            liveSeconds: 2_340,
            locked: false,
            startedAt: isoAt(0, 10, 0),
            weekSeconds: 24_600,
            todaySeconds: 6_100,
            periodSeconds: 24_600,
            isYou: false,
          },
          {
            userId: 'demo-friend-wout',
            name: 'Wout Janssens',
            avatarUrl: null,
            avatar: 'lamp',
            building: 'kot',
            studying: false,
            paused: false,
            subject: null,
            liveSeconds: null,
            locked: false,
            startedAt: null,
            weekSeconds: 17_400,
            todaySeconds: 3_600,
            periodSeconds: 17_400,
            isYou: false,
          },
        ],
      },
    ],
    period: { kind: 'semester', from: brusselsDateKey(-30) },
    praesidiumGroup: null,
    lockRequiredFrom: null,
    coins: state.studyCoins,
    avatar: state.studyAvatar,
    theme: state.studyTheme,
    weeklyGoalMinutes: state.studyWeeklyGoalMinutes,
    freeDays: [],
    landmark: 'bib',
    landmarks: STUDY_LANDMARKS.map((lm) => ({
      key: lm.key,
      seconds: lm.key === 'bib' ? 36_000 : 0,
      completed: false,
    })),
  };
}

/** Wat de groep bouwde: ieders gebouwen, met de werf van wie nu bezig is. */
function buildStudyGroupCity(period: AppStudyGroupCityPeriod, back: number): AppStudyGroupCity {
  const built = (id: string, userId: string, building: string, minutes: number, completed = true, live = false) => ({
    id: `demo-group-${id}`,
    userId,
    building,
    seconds: minutes * 60,
    completed,
    live,
  });
  const running = state.studySession?.build;
  const builds = back > 0 ? [] : [
    built('1', 'demo-user-vtk', 'cba', 60),
    built('2', 'demo-friend-lotte', 'alma3', 75),
    built('3', 'demo-friend-wout', 'kot', 40),
    built('4', 'demo-friend-lotte', 'park', 210),
    built('5', 'demo-friend-wout', 'fonske', 30),
    built('6', 'demo-friend-lotte', 'alma3', 39, false, true),
    ...(running ? [{ ...built('7', 'demo-user-vtk', running.building, 0, false, true), seconds: running.seconds }] : []),
  ];
  return { period, back, from: brusselsDateKey(-6 - 7 * back), to: brusselsDateKey(-7 * back), hasOlder: false, total: builds.length, builds };
}

/** De examens van de groep: die uit je eigen blokkalender als je ze deelt, en die van je vrienden. */
function buildStudyGroupExams(): AppStudyGroupExams {
  const friend = (userId: string, subject: string, days: number, time: string) => {
    const id = `${userId}-${days}`;
    return { id, userId, subject, date: brusselsDateKey(days), time, wished: state.studyWished.includes(id) };
  };
  const mine = state.studyShareExams
    ? state.planningBlock.exams.map((exam) => ({
        id: exam.id,
        userId: 'demo-user-vtk',
        subject: exam.subjectLabel ?? '',
        date: exam.date,
        time: exam.time,
        wished: false,
        wishes: 0,
      }))
    : [];
  const exams = [
    ...mine,
    friend('demo-friend-lotte', t('Thermodynamica', 'Thermodynamics'), 20, '14:00'),
    friend('demo-friend-lotte', t('Elektrische Netwerken', 'Electrical Networks'), 26, '09:00'),
    friend('demo-friend-wout', t('Lineaire Algebra', 'Linear Algebra'), 14, '09:00'),
    friend('demo-friend-wout', t('Algoritmen & Datastructuren', 'Algorithms & Data Structures'), 23, '09:00'),
  ].sort((a, b) => a.date.localeCompare(b.date));
  return { today: brusselsDateKey(0), exams, shareExams: state.studyShareExams };
}

function buildStudyCity(period: AppStudyCityPeriod, back: number): AppStudyCity {
  return {
    period,
    back,
    from: brusselsDateKey(-6),
    to: brusselsDateKey(0),
    seconds: state.studyTodaySeconds + 18_000,
    builds: [
      {
        id: 'demo-build-1',
        building: 'cba',
        startedAt: isoAt(-1, 14, 0),
        seconds: 2_700,
        completed: true,
        subject: t('Lineaire Algebra', 'Linear Algebra'),
        coins: 25,
      },
      {
        id: 'demo-build-2',
        building: 'alma3',
        startedAt: isoAt(0, 9, 30),
        seconds: 2_400,
        completed: true,
        subject: t('Thermodynamica', 'Thermodynamics'),
        coins: 20,
      },
    ],
    subjects: [
      { name: t('Lineaire Algebra', 'Linear Algebra'), seconds: 10_800 },
      { name: t('Thermodynamica', 'Thermodynamics'), seconds: 7_200 },
      { name: t('Elektrische Netwerken', 'Electrical Networks'), seconds: state.studyTodaySeconds },
    ],
    hasOlder: false,
    landmarks: STUDY_LANDMARKS.map((lm) => ({
      key: lm.key,
      seconds: lm.key === 'bib' ? 36_000 : 0,
      completed: false,
    })),
    visitors: [
      { key: 'lemaitre', found: false },
      { key: 'frietkot', found: false },
    ],
  };
}

function buildStudyStats(period: AppStudyCityPeriod, back: number): AppStudyStats {
  const overview = buildStudyOverview();
  const hours = Array.from({ length: 24 }, (_, h) => (h >= 9 && h <= 17 ? 1_800 : 0));
  return {
    period,
    back,
    from: brusselsDateKey(-6),
    to: brusselsDateKey(0),
    hasOlder: false,
    seconds: overview.weekSeconds,
    previousSeconds: 28_800,
    lockedSeconds: 10_800,
    sessions: 7,
    longestSeconds: 5_400,
    days: overview.week,
    hours,
    subjects: [
      { name: t('Lineaire Algebra', 'Linear Algebra'), seconds: 14_400 },
      { name: t('Thermodynamica', 'Thermodynamics'), seconds: 12_600 },
      { name: t('Elektrische Netwerken', 'Electrical Networks'), seconds: 9_000 },
    ],
    allTime: {
      seconds: 124_200,
      days: 19,
      streak: 4,
      longestStreak: 7,
      sessions: 31,
      longestSeconds: 7_200,
      bestDay: { date: brusselsDateKey(-2), seconds: 7_200 },
      bestWeek: { from: brusselsDateKey(-6), seconds: overview.weekSeconds },
    },
    pausedSeconds: 900,
    rhythm: { averageStart: 570, averageEnd: 1050, earliestStart: 510, latestEnd: 1200 },
    modes: [
      { mode: 'timer', seconds: 21_600 },
      { mode: 'pomodoro', seconds: 14_400 },
    ],
    lengths: [1, 3, 2, 1, 0],
    builds: { completed: 6, unfinished: 1, coins: 185 },
    sittings: [
      {
        id: 'demo-sit-1',
        startedAt: isoAt(-1, 14, 0),
        endedAt: isoAt(-1, 14, 45),
        seconds: 2_700,
        subject: t('Lineaire Algebra', 'Linear Algebra'),
        mode: 'timer',
        building: 'cba',
        completed: true,
        coins: 25,
        lockedSeconds: 2_700,
      },
    ],
  };
}

/** De groepsgenoten van de demo; jezelf staat er ook in. */
function demoStudyMembers() {
  return buildStudyOverview().groups[0].members;
}

/**
 * Hoeveel van de week er in een periode zit. Zonder deze antwoorden kreeg het
 * groepsscherm een overzicht in plaats van een ranglijst, en viel het om in de demo
 * die de reviewers van Apple en Google gebruiken.
 */
function demoStudyRange(period: 'dag' | 'week' | 'maand', back: number) {
  const span = period === 'dag' ? 1 : period === 'week' ? 7 : 30;
  return { from: brusselsDateKey(-span * (back + 1) + 1), to: brusselsDateKey(-span * back), hasOlder: back < 2 };
}

function demoMemberSeconds(member: { todaySeconds: number; weekSeconds: number }, period: 'dag' | 'week' | 'maand', back: number): number {
  const now = period === 'dag' ? member.todaySeconds : period === 'week' ? member.weekSeconds : member.weekSeconds * 3;
  return Math.round(now * (back === 0 ? 1 : 0.8 / back));
}

function buildStudyGroupBoard(period: AppStudyGroupBoard['period'], back: number): AppStudyGroupBoard {
  const members = demoStudyMembers().map((member) => ({ userId: member.userId, seconds: demoMemberSeconds(member, period, back) }));
  return {
    period,
    back,
    ...demoStudyRange(period, back),
    seconds: members.reduce((sum, member) => sum + member.seconds, 0),
    members,
    posts: [],
  };
}

function buildStudyMemberStats(userId: string, period: AppStudyMemberStats['period'], back: number): AppStudyMemberStats {
  const members = demoStudyMembers();
  const member = members.find((item) => item.userId === userId) ?? members[0];
  const range = demoStudyRange(period, back);
  const seconds = demoMemberSeconds(member, period, back);
  const span = period === 'dag' ? 1 : period === 'week' ? 7 : 30;
  return {
    userId: member.userId,
    period,
    back,
    ...range,
    seconds,
    sessions: period === 'dag' ? 2 : 9,
    longestSeconds: Math.min(seconds, 5_400),
    lockedSeconds: Math.round(seconds / 2),
    firstStart: isoAt(-span * back, 9, 15),
    lastEnd: member.studying && back === 0 ? null : isoAt(-span * back, 17, 40),
    studying: member.studying && back === 0,
    days: Array.from({ length: span }, (_, index) => ({
      date: brusselsDateKey(-span * back - span + 1 + index),
      seconds: Math.round(seconds / span),
    })),
    hours: Array.from({ length: 24 }, (_, hour) => (hour >= 9 && hour < 17 ? Math.round(seconds / 8) : 0)),
    subjects: [
      { name: t('Thermodynamica', 'Thermodynamics'), seconds: Math.round(seconds * 0.6) },
      { name: t('Lineaire Algebra', 'Linear Algebra'), seconds: Math.round(seconds * 0.4) },
    ],
    sittings: [
      { startedAt: isoAt(-span * back, 9, 15), endedAt: isoAt(-span * back, 10, 0), seconds: 2_700, subject: t('Thermodynamica', 'Thermodynamics'), locked: true },
    ],
    allowedApps: null,
  };
}

function buildStudyMemberIsland(userId: string): AppStudyMemberIsland {
  const members = demoStudyMembers();
  const member = members.find((item) => item.userId === userId) ?? members[0];
  return {
    userId: member.userId,
    name: member.name,
    theme: 'gewoon',
    builds: ['cba', 'alma3', 'kot'].map((building, index) => ({ id: `demo-island-${index}`, building, completed: true })),
    landmarks: [],
    landmark: null,
    notes: [],
    leftToday: false,
  };
}

function buildStudyCollection(): AppStudyCollection {
  return {
    buildings: STUDY_BUILDINGS.slice(0, 6).map((b, index) => ({
      key: b.key,
      count: index < 3 ? 2 : 0,
      firstAt: index < 3 ? isoAt(-5 + index, 12, 0) : null,
    })),
    landmarks: STUDY_LANDMARKS.map((lm) => ({
      key: lm.key,
      seconds: lm.key === 'bib' ? 36_000 : 0,
      completed: false,
    })),
    visitors: [{ key: 'lemaitre', count: 1, firstAt: isoAt(-2, 14, 0) }],
    achievements: [
      { key: 'first', progress: 1, target: 1, achievedAt: isoAt(-10, 12, 0) },
      { key: 'cba10', progress: 2, target: 10, achievedAt: null },
      { key: 'week25', progress: 36_000, target: 90_000, achievedAt: null },
      { key: 'early5', progress: 2, target: 5, achievedAt: null },
      { key: 'streak14', progress: 4, target: 14, achievedAt: null },
      { key: 'all', progress: 3, target: STUDY_BUILDINGS.length, achievedAt: null },
    ],
  };
}

function buildStudyShop(): AppStudyShop {
  return {
    coins: state.studyCoins,
    owned: [...state.studyOwned],
    avatar: state.studyAvatar,
    theme: state.studyTheme,
  };
}

function buildBurgieclanCourses(locale: AppLocale): AppBurgieclanCourses {
  const courses: AppBurgieclanCourse[] = [
    {
      id: 101,
      code: 'H01A0a',
      name: pick(locale, 'Lineaire Algebra', 'Linear Algebra'),
      credits: 6,
      semesters: ['Semester 1'],
      professors: ['Prof. Peeters'],
      documentCount: 14,
      favorite: state.burgieclanFavorites.has(101),
      url: 'https://burgieclan.be',
    },
    {
      id: 102,
      code: 'H01B0a',
      name: pick(locale, 'Thermodynamica', 'Thermodynamics'),
      credits: 5,
      semesters: ['Semester 1'],
      professors: ['Prof. Janssens'],
      documentCount: 9,
      favorite: state.burgieclanFavorites.has(102),
      url: 'https://burgieclan.be',
    },
    {
      id: 103,
      code: 'H01C0a',
      name: pick(locale, 'Elektrische Netwerken', 'Electrical Networks'),
      credits: 5,
      semesters: ['Semester 2'],
      professors: ['Prof. De Smet'],
      documentCount: 11,
      favorite: state.burgieclanFavorites.has(103),
      url: 'https://burgieclan.be',
    },
  ];
  return {
    available: true,
    courses,
    burgieclanUrl: 'https://burgieclan.be',
  };
}

function buildBurgieclanCourseDetail(locale: AppLocale, id: number): AppBurgieclanCourseDetail {
  const list = buildBurgieclanCourses(locale).courses;
  const course = list.find((c) => c.id === id) ?? list[0];
  return {
    course,
    documents: [
      {
        id: id * 10 + 1,
        name: pick(locale, 'Samenvatting theorie', 'Theory summary'),
        category: pick(locale, 'Samenvatting', 'Summary'),
        year: '2025 - 2026',
        author: 'Lotte Peeters',
        fileSize: 420_000,
        hasFile: false,
        underReview: false,
        createdAt: isoAt(-20, 12, 0),
      },
      {
        id: id * 10 + 2,
        name: pick(locale, 'Opgeloste examenvragen', 'Solved past exam questions'),
        category: pick(locale, 'Examens', 'Exams'),
        year: '2025 - 2026',
        author: 'Wout Janssens',
        fileSize: 615_000,
        hasFile: false,
        underReview: false,
        createdAt: isoAt(-40, 12, 0),
      },
    ],
    evaluations: {
      recentYears: ['2025 - 2026'],
      sections: [
        {
          id: 1,
          name: pick(locale, 'Algemene indruk', 'Overall impression'),
          description: null,
          rated: true,
          lowLabel: pick(locale, 'Moeilijk', 'Hard'),
          highLabel: pick(locale, 'Duidelijk', 'Clear'),
          recent: { average: 4.3, count: 18 },
          allTime: { average: 4.2, count: 64 },
          comments: [
            {
              id: 1,
              content: pick(
                locale,
                'Goed gestructureerde lessen en duidelijke oefenzittingen.',
                'Well-structured lectures and clear exercise sessions.',
              ),
              year: '2025 - 2026',
              author: null,
              createdAt: isoAt(-30, 12, 0),
              score: 5,
            },
          ],
        },
      ],
    },
  };
}

function buildCudiOverview(locale: AppLocale): AppCudiOverview {
  return {
    available: true,
    gate: null,
    ordering: {
      open: true,
      message: null,
      paymentMode: 'ONSITE_ONLY',
      onlineCheckout: false,
    },
    orders: state.cudiOrders,
    hours: demoServices(locale)[1],
    shopUrl: 'https://cudi.vtk.be',
  };
}

function buildCudiCatalog(locale: AppLocale, query?: string): AppCudiCatalog {
  const articles = [
    {
      id: 'demo-art-1',
      title: pick(locale, 'Lineaire Algebra: Handboek', 'Linear Algebra: Textbook'),
      author: 'Prof. Peeters',
      publisher: 'Acco',
      type: pick(locale, 'Boek', 'Book'),
      price: 22,
      listPrice: 27,
      memberPrice: true,
      mandatory: true,
      stock: { label: pick(locale, 'Op voorraad', 'In stock'), tone: 'green' as const },
      availableNow: true,
      orderable: true,
      note: null,
      coverUrl: null,
      maxQuantity: 1,
      mine: [],
    },
    {
      id: 'demo-art-2',
      title: pick(locale, 'Thermodynamica: Cursusnota\'s', 'Thermodynamics: Course notes'),
      author: 'Prof. Janssens',
      publisher: 'VTK Cursusdienst',
      type: pick(locale, 'Cursus', 'Course notes'),
      price: 18.5,
      listPrice: 21,
      memberPrice: true,
      mandatory: true,
      stock: { label: pick(locale, 'Op voorraad', 'In stock'), tone: 'green' as const },
      availableNow: true,
      orderable: true,
      note: null,
      coverUrl: null,
      maxQuantity: 1,
      mine: [
        {
          kind: 'ASSIGNED' as const,
          quantity: 1,
          pickupDeadline: isoAt(5, 17, 0),
        },
      ],
    },
  ];

  const q = query?.trim().toLowerCase() || '';
  const filtered = q ? articles.filter((a) => a.title.toLowerCase().includes(q)) : articles;

  return {
    available: true,
    gate: null,
    ordering: {
      open: true,
      message: null,
      paymentMode: 'ONSITE_ONLY',
      onlineCheckout: false,
    },
    query: query ?? null,
    searchedAll: Boolean(q),
    hasProfileSubjects: true,
    subjectsUrl: 'https://cudi.vtk.be',
    subjects: [
      {
        id: 'demo-subj-1',
        code: 'H01A0a',
        name: pick(locale, 'Lineaire Algebra & Thermodynamica', 'Linear Algebra & Thermodynamics'),
        articles: filtered,
      },
    ],
    general: [],
  };
}

function buildCudiTimeslots(): AppCudiTimeslots {
  const s1Start = isoAt(1, 12, 30);
  const s1End = isoAt(1, 13, 0);
  const s2Start = isoAt(1, 13, 0);
  const s2End = isoAt(1, 13, 30);
  return {
    available: true,
    gate: null,
    enabled: true,
    oneTimeslotPerDay: true,
    cutoffHours: 0,
    mine: state.cudiTimeslotId
      ? [
          {
            registrationId: `reg-${state.cudiTimeslotId}`,
            timeslotId: state.cudiTimeslotId,
            start: state.cudiTimeslotId === 'demo-slot-1' ? s1Start : s2Start,
            end: state.cudiTimeslotId === 'demo-slot-1' ? s1End : s2End,
            cancelable: true,
          },
        ]
      : [],
    days: [
      {
        date: brusselsDateKey(1),
        slots: [
          {
            id: 'demo-slot-1',
            start: s1Start,
            end: s1End,
            taken: 12,
            capacity: 25,
            full: false,
            mine: state.cudiTimeslotId === 'demo-slot-1',
            blockedByOtherSlot: state.cudiTimeslotId === 'demo-slot-2',
          },
          {
            id: 'demo-slot-2',
            start: s2Start,
            end: s2End,
            taken: 8,
            capacity: 25,
            full: false,
            mine: state.cudiTimeslotId === 'demo-slot-2',
            blockedByOtherSlot: state.cudiTimeslotId === 'demo-slot-1',
          },
        ],
      },
    ],
  };
}

function buildFriends(): AppFriends {
  return {
    friends: [
      { id: 'demo-friend-1', name: 'Lotte Peeters' },
      { id: 'demo-friend-2', name: 'Wout Janssens' },
    ],
  };
}

function buildFriendTimetable(id: string): AppFriendTimetable {
  return {
    id,
    subscribed: true,
    sessions: [
      {
        uid: `friend-${id}-1`,
        date: brusselsDateKey(0),
        start: '11:00',
        end: '13:00',
        startMin: 660,
        endMin: 780,
        course: t('Thermodynamica', 'Thermodynamics'),
        code: 'H01B0a',
        subject: 'course:102',
        type: 'college',
        location: '200K 00.06',
        people: 'Prof. Janssens',
      },
    ],
  };
}

function buildQuiz(locale: AppLocale): AppQuiz {
  const questions = [
    {
      index: 0,
      topic: pick(locale, 'Fysica', 'Physics'),
      question: pick(locale, 'Wat is de SI-eenheid van elektrische weerstand?', 'What is the SI unit of electrical resistance?'),
      options: ['Volt', 'Ohm', 'Watt', 'Tesla'],
      answer: 1,
    },
    {
      index: 1,
      topic: pick(locale, 'Wiskunde', 'Mathematics'),
      question: pick(locale, 'Wat is de afgeleide van sin(x)?', 'What is the derivative of sin(x)?'),
      options: ['cos(x)', '-cos(x)', 'tan(x)', '-sin(x)'],
      answer: 0,
    },
    {
      index: 2,
      topic: pick(locale, 'Campus', 'Campus'),
      question: pick(locale, 'In welke deelgemeente ligt campus Arenberg?', 'In which district of Leuven is Arenberg campus located?'),
      options: ['Kessel-Lo', 'Heverlee', 'Wilsele', 'Wijgmaal'],
      answer: 1,
    },
  ];
  const answered = state.quizAnswers.filter((a) => a !== null).length;
  const correct = state.quizAnswers.filter((a) => a?.correct).length;
  const finished = answered === questions.length;
  return {
    date: brusselsDateKey(0),
    questionCount: questions.length,
    secondsPerQuestion: 20,
    mine: state.quizStarted ? { answered, correct, finished, seconds: finished ? 24 : null } : null,
    board: [
      { friendId: 'demo-friend-1', name: 'Lotte Peeters', me: false, score: 3, seconds: 29 },
      ...(finished ? [{ friendId: null, name: 'Demo Student', me: true, score: correct, seconds: 24 }] : []),
    ],
    questions: state.quizStarted
      ? questions.map(({ index, topic, question, options }) => ({ index, topic, question, options }))
      : null,
    answers: state.quizAnswers.map((a) =>
      a ? { choice: a.choice, correct: a.correct, answer: a.answer, explanation: a.explanation } : null,
    ),
  };
}

function buildSpel(locale: AppLocale): AppSpel {
  const quiz = buildQuiz(locale);
  const lineupGames: AppGameKey[] = ['rekenen', 'eenheden', 'binair', 'poorten'];
  return {
    date: brusselsDateKey(0),
    fact: {
      date: brusselsDateKey(0),
      topic: pick(locale, 'Bouwkunde', 'Engineering'),
      text: pick(
        locale,
        'Het Arenbergkasteel in Heverlee is al meer dan een eeuw de thuisbasis van de Leuvense ingenieursstudenten.',
        'Arenberg Castle in Heverlee has been home to Leuven engineering students for over a century.',
      ),
    },
    quiz: {
      date: quiz.date,
      questionCount: quiz.questionCount,
      mine: quiz.mine,
      board: quiz.board,
    },
    games: APP_GAMES.map((g) => ({
      game: g.key,
      best: state.gameBests[g.key] ?? null,
      weekBest: state.gameBests[g.key] ?? null,
      leader: { friendId: 'demo-friend-1', name: 'Lotte Peeters', me: false, score: 38 },
    })),
    lineup: { games: lineupGames, changesOn: null },
    duels: [],
    friendCount: 2,
  };
}

// -----------------------------------------------------------------------------
// Router voor demo-aanvragen vanuit `apiFetch`
// -----------------------------------------------------------------------------

type DemoRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
};

function parseRoute(rawPath: string): { pathname: string; params: URLSearchParams } {
  const qIndex = rawPath.indexOf('?');
  if (qIndex === -1) return { pathname: rawPath, params: new URLSearchParams() };
  return {
    pathname: rawPath.slice(0, qIndex),
    params: new URLSearchParams(rawPath.slice(qIndex + 1)),
  };
}

function localeFrom(params: URLSearchParams): AppLocale {
  return params.get('locale') === 'en' ? 'en' : 'nl';
}

/**
 * Verwerkt aanvragen in demomodus. Geeft `undefined` terug voor publieke
 * alleen-lezen routes (zoals `/lokalen`, `/alma`, `/bib`, `/media`, `/paginas`),
 * zodat die gewoon de publieke gegevens van `vtk.be` tonen. Alle persoonlijke
 * en schrijfroutes blijven strikt in de lokale zandbak.
 */
export async function handleDemoRequest(
  rawPath: string,
  options: DemoRequestOptions,
  liveGet: <T>(path: string, timeoutMs?: number) => Promise<T>,
): Promise<unknown> {
  const method = options.method ?? 'GET';
  const { pathname, params } = parseRoute(rawPath);
  const locale = localeFrom(params);

  // Uitloggen, push en gebruikstatistiek gaan in demomodus nooit naar productie.
  if (
    pathname === '/api/auth/better/sign-out' ||
    pathname === '/api/app/v1/gebruik' ||
    pathname === '/api/app/v1/push/register' ||
    pathname === '/api/app/v1/push/unregister'
  ) {
    return { ok: true };
  }

  // Bootstrap: haal publieke navigatietabs op van vtk.be (met terugval), en koppel het demo-account.
  if (pathname === '/api/app/v1/bootstrap' && method === 'GET') {
    let live: AppBootstrap | null = null;
    try {
      live = await liveGet<AppBootstrap>(rawPath, 5_000);
    } catch {
      live = null;
    }
    const result: AppBootstrap = {
      apiVersion: live?.apiVersion ?? 1,
      locale,
      viewer: demoViewer(locale),
      tabs: live?.tabs ?? [],
      announcement: live?.announcement ?? null,
      minimumAppVersion: live?.minimumAppVersion ?? '1.0.0',
      webBaseUrl: live?.webBaseUrl ?? 'https://vtk.be',
      abilities: demoAbilities(),
    };
    return result;
  }

  // Home (vandaag): combineer publieke evenementen/diensten met demo-taken en bonnetjes.
  if (pathname === '/api/app/v1/vandaag' && method === 'GET') {
    let live: AppToday | null = null;
    try {
      live = await liveGet<AppToday>(rawPath, 5_000);
    } catch {
      live = null;
    }
    const events = live && live.upcomingEvents.length > 0 ? live.upcomingEvents : demoEvents(locale);
    const services = live && live.services.length > 0 ? live.services : demoServices(locale);
    const tasks: AppToday['tasks'] = [
      {
        kind: 'ticket',
        title: pick(locale, 'VTK Ingenieurscantus', 'VTK Engineering Cantus'),
        detail: pick(locale, '1 ticket klaar voor aan de deur', '1 ticket ready for the door'),
        path: '/tickets?tab=mijne',
        actionLabel: pick(locale, 'Toon ticket', 'Show ticket'),
        highlight: true,
        at: isoAt(1, 20, 0),
      },
      {
        kind: state.theokotOrderedLines ? 'theokot-pickup' : 'theokot-order',
        title: state.theokotOrderedLines
          ? pick(locale, 'Broodje afhalen bij Theokot', 'Pick up sandwich at Theokot')
          : pick(locale, 'Broodjes open bij Theokot', 'Sandwiches open at Theokot'),
        detail: state.theokotOrderedLines
          ? pick(locale, 'Tussen 12:00 en 13:30', 'Between 12:00 and 13:30')
          : pick(locale, 'Bestel voor de middag', 'Order before noon'),
        path: '/broodjes',
        actionLabel: state.theokotOrderedLines ? pick(locale, 'Bekijk', 'View') : pick(locale, 'Bestel', 'Order'),
        highlight: false,
        at: isoAt(0, 12, 0),
      },
    ];
    const result: AppToday = {
      now: new Date().toISOString(),
      greetingName: 'Demo',
      services,
      barStatus: live?.barStatus ?? null,
      tasks,
      vouchers: 4.5,
      upcomingEvents: events,
      announcement: live?.announcement ?? null,
      canScanTickets: false,
      canAcceptVouchers: false,
    };
    return result;
  }

  // Kalender: interesse-filter en sterretje lokaal in demomodus; gewone kalender blijft publiek.
  if (pathname === '/api/app/v1/kalender' && method === 'GET' && params.get('interesse') === '1') {
    const result: AppCalendar = {
      events: demoEvents(locale).filter((e) => state.starredEventIds.has(e.id)),
      categories: [
        { slug: 'ontspanning', name: pick(locale, 'Ontspanning', 'Social'), colour: '#FFD23F', audience: null },
        { slug: 'onderwijs', name: pick(locale, 'Onderwijs', 'Education'), colour: '#0E1A36', audience: null },
      ],
      filteredByAudience: false,
      followedCategories: [...state.followedCategories],
    };
    return result;
  }
  const interestMatch = /^\/api\/app\/v1\/kalender\/([^/]+)\/interesse$/.exec(pathname);
  if (interestMatch) {
    const id = decodeURIComponent(interestMatch[1]);
    if (method === 'POST') state.starredEventIds.add(id);
    if (method === 'DELETE') state.starredEventIds.delete(id);
    return { interested: state.starredEventIds.has(id) };
  }

  const eventMatch = /^\/api\/app\/v1\/kalender\/(demo-[^/]+)$/.exec(pathname);
  if (eventMatch && method === 'GET') return demoEventDetail(locale, decodeURIComponent(eventMatch[1]));

  // Profiel, tickets, bonnetjes, meldingen
  if (pathname === '/api/app/v1/mijn/profiel' && method === 'GET') return buildProfile(locale);
  if (pathname === '/api/app/v1/mijn/tickets' && method === 'GET') return buildMyTickets(locale);
  if (pathname === '/api/app/v1/mijn/bonnetjes' && method === 'GET') return buildVouchers(locale);
  if (pathname === '/api/app/v1/mijn/meldingen') {
    if (method === 'PATCH' && options.body && typeof options.body === 'object') {
      const patch = options.body as {
        topic?: AppNotificationTopic;
        enabled?: boolean;
        category?: string;
        follow?: boolean;
      };
      if (patch.topic && typeof patch.enabled === 'boolean') {
        state.notificationTopics[patch.topic] = patch.enabled;
      }
      if (patch.category && typeof patch.follow === 'boolean') {
        if (patch.follow) state.followedCategories.add(patch.category);
        else state.followedCategories.delete(patch.category);
      }
      const next = buildNotifications(locale);
      return { topics: next.topics, followedCategories: next.followedCategories };
    }
    return buildNotifications(locale);
  }

  // Theokot (broodjes)
  if (pathname === '/api/app/v1/theokot' && method === 'GET') return buildTheokot(locale);
  if (pathname === '/api/app/v1/theokot/order') {
    if (method === 'POST' || method === 'PATCH') {
      const body = (options.body ?? {}) as Partial<AppTheokotOrderInput>;
      state.theokotOrderedLines = (body.lines ?? []).filter((l) => l.quantity > 0);
      const updated = buildTheokot(locale);
      return {
        orderId: 'demo-theokot-order-1',
        totalCents: updated.sessions[0]?.order?.totalCents ?? 0,
      };
    }
    if (method === 'DELETE') {
      state.theokotOrderedLines = null;
      return { ok: true };
    }
  }
  if (pathname === '/api/app/v1/theokot/vrijgeven' && method === 'POST') {
    state.theokotOrderedLines = null;
    return { ok: true };
  }

  // Shiften
  if (pathname === '/api/app/v1/shiften' && method === 'GET') return buildShifts(locale);
  if (pathname === '/api/shift/register') {
    const id = params.get('id');
    if (id) {
      if (method === 'POST') state.registeredShiftIds.add(id);
      if (method === 'DELETE') state.registeredShiftIds.delete(id);
    }
    return { ok: true };
  }

  // Peilingen
  if (pathname === '/api/app/v1/peilingen') {
    if (method === 'POST' && options.body && typeof options.body === 'object') {
      const input = options.body as AppPollAnswerInput;
      const mapped: Record<string, { value: number | null; text: string | null }> = {};
      for (const [qid, raw] of Object.entries(input.answers ?? {})) {
        const numeric = Number(raw);
        mapped[qid] = qid === 'q-open' ? { value: null, text: raw } : { value: Number.isNaN(numeric) ? null : numeric, text: null };
      }
      state.pollAnswers = mapped;
      state.pollAnswered = true;
      return { ok: true };
    }
    return buildPolls(locale);
  }

  // Piano
  if (pathname === '/api/app/v1/piano' && method === 'GET') return buildPiano(locale);
  if (pathname === '/api/app/v1/piano/reservatie') {
    if (method === 'POST') {
      const body = (options.body ?? {}) as { startsAt?: string };
      const startsAt = body.startsAt ?? isoAt(1, 14, 0);
      state.pianoMineStartsAt = startsAt;
      const end = new Date(new Date(startsAt).getTime() + 3_600_000).toISOString();
      return { startsAt, endsAt: end };
    }
    if (method === 'DELETE') {
      state.pianoMineStartsAt = null;
      return { ok: true };
    }
  }

  // Planning
  if (pathname === '/api/app/v1/planning') {
    return buildPlanning(locale);
  }
  if (pathname === '/api/app/v1/planning/operations' && method === 'POST') {
    const op = options.body as AppPlanningOperation | undefined;
    if (op && typeof op === 'object' && 'op' in op) {
      if (op.op === 'done') {
        if (op.value) state.planningDoneUids.add(op.uid);
        else state.planningDoneUids.delete(op.uid);
      } else if (op.op === 'addPersonal') {
        const item = op.item;
        const parseMin = (hhmm: string | null, fallback: number) => {
          if (!hhmm) return fallback;
          const [h, m] = hhmm.split(':').map(Number);
          return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : fallback;
        };
        state.planningPersonal = [
          ...state.planningPersonal,
          {
            id: `demo-pers-${Date.now()}`,
            title: item.title,
            location: item.location,
            note: item.note,
            date: item.date,
            allDay: item.allDay,
            start: item.start,
            end: item.end,
            startMin: item.allDay ? 0 : parseMin(item.start, 540),
            endMin: item.allDay ? 1440 : parseMin(item.end, 600),
          },
        ];
      } else if (op.op === 'addItem') {
        const before = buildPlanning(locale);
        const subjectLabel = before.subjects.find((entry) => entry.key === op.item.subject)?.label ?? op.item.subject;
        state.planningItems = [...before.items, { id: `demo-item-${Date.now()}`, ...op.item, subjectLabel, done: false }];
      } else if (op.op === 'itemDone') {
        state.planningItems = buildPlanning(locale).items.map((item) => (item.id === op.id ? { ...item, done: op.value } : item));
      } else if (op.op === 'deleteItem') {
        state.planningItems = buildPlanning(locale).items.filter((item) => item.id !== op.id);
      } else if (op.op === 'deletePersonal') {
        state.planningPersonal = state.planningPersonal.filter((p) => p.id !== op.id);
      } else {
        state.planningBlock = demoBlockAfter(state.planningBlock, op);
      }
    }
    return buildPlanning(locale);
  }
  if (
    pathname === '/api/app/v1/planning/sync' ||
    pathname === '/api/app/v1/planning/subscription' ||
    pathname === '/api/app/v1/planning/feed-token'
  ) {
    return buildPlanning(locale);
  }

  // Samen blokken (/studeren/*)
  if (pathname === '/api/app/v1/studeren' && method === 'GET') return buildStudyOverview();
  if (pathname === '/api/app/v1/studeren/sessie') {
    if (method === 'POST') {
      const body = (options.body ?? {}) as {
        subject?: string;
        subjectHidden?: boolean;
        locked?: boolean;
        mode?: 'timer' | 'stopwatch' | 'pomodoro';
        building?: string;
        pomodoro?: number;
        manualBreaks?: boolean;
        tasks?: AppStudyTask[];
      };
      const buildingKey = body.building ?? 'cba';
      const target = STUDY_BUILDINGS.find((b) => b.key === buildingKey)?.minutes ?? 45;
      const nowMs = nextDemoNowMs();
      const nowIso = new Date(nowMs).toISOString();
      const pomo = STUDY_POMODOROS[body.pomodoro ?? 0] ?? STUDY_POMODOROS[0];
      state.studySessionTickAt = nowMs;
      state.studySession = {
        id: `demo-sess-${nowMs}`,
        subject: body.subject?.trim() || null,
        subjectHidden: Boolean(body.subjectHidden),
        startedAt: nowIso,
        seconds: 0,
        paused: false,
        pausedAt: null,
        maxSeconds: 14_400,
        locked: Boolean(body.locked),
        closesAt: new Date(nowMs + 14_400_000).toISOString(),
        build: {
          id: `demo-build-${nowMs}`,
          mode: body.mode ?? 'timer',
          building: buildingKey,
          startedAt: nowIso,
          seconds: 0,
          targetSeconds: body.mode === 'stopwatch' ? null : target * 60,
          tasks: Array.isArray(body.tasks) ? body.tasks : [],
          pomodoro:
            body.mode === 'pomodoro'
              ? { focusSeconds: pomo.focus * 60, restSeconds: pomo.rest * 60, position: 0, ...(body.manualBreaks ? { manual: true } : {}) }
              : null,
        },
      };
      return buildStudyOverview();
    }
    if (method === 'PATCH') {
      const body = (options.body ?? {}) as {
        action?: string;
        subject?: string;
        subjectHidden?: boolean;
        locked?: boolean;
      };
      if (state.studySession) {
        const nowMs = nextDemoNowMs();
        advanceDemoStudySession(nowMs);
        const current = state.studySession;
        const pausing = body.action === 'pause';
        const resuming = body.action === 'resume';
        const nextPaused = pausing ? true : resuming ? false : current.paused;
        state.studySessionTickAt = nextPaused ? null : nowMs;
        const pomodoro = current.build?.pomodoro;
        state.studySession = {
          ...current,
          // Wie zelf pauze neemt, begint na elke pauze een nieuw werkblok.
          build: current.build && pomodoro?.manual && resuming ? { ...current.build, pomodoro: { ...pomodoro, position: 0 } } : current.build,
          subject: body.subject !== undefined ? body.subject : current.subject,
          subjectHidden: body.subjectHidden !== undefined ? Boolean(body.subjectHidden) : current.subjectHidden,
          locked: typeof body.locked === 'boolean' ? body.locked : current.locked,
          paused: nextPaused,
          pausedAt: pausing ? new Date(nowMs).toISOString() : resuming ? null : current.pausedAt,
          closesAt: nextPaused ? current.closesAt : new Date(nowMs + 14_400_000).toISOString(),
        };
      }
      return buildStudyOverview();
    }
    if (method === 'DELETE') {
      const nowMs = nextDemoNowMs();
      advanceDemoStudySession(nowMs);
      const finished = state.studySession ? Math.max(60, state.studySession.seconds) : 0;
      const subject = state.studySession?.subject ?? null;
      const built = state.studySession?.build ?? null;
      const completed = Boolean(built && (built.targetSeconds === null || finished >= built.targetSeconds));
      const time = state.studySession?.locked ? Math.floor(finished / 60) : 0;
      state.studyTodaySeconds += finished;
      state.studySession = null;
      state.studySessionTickAt = null;
      const result: AppStudyStopResult = {
        finishedSeconds: finished,
        subject,
        overview: buildStudyOverview(),
        // Zoals op de site: onder de vijf minuten blijft er niets staan.
        build:
          built && finished >= 300
            ? { id: built.id, building: built.building, startedAt: built.startedAt, seconds: finished, completed, subject, coins: time + (completed ? 10 : 0) }
            : null,
        tasks: built?.tasks ?? [],
        reward: { time, finished: completed ? 10 : 0, streak: 0, total: time + (completed ? 10 : 0), capped: false },
      };
      return result;
    }
  }
  if (pathname === '/api/app/v1/studeren/taken' && method === 'PUT') {
    const body = (options.body ?? {}) as { buildId?: string; tasks?: AppStudyTask[] };
    if (state.studySession?.build && state.studySession.build.id === body.buildId && Array.isArray(body.tasks)) {
      state.studySession = {
        ...state.studySession,
        build: { ...state.studySession.build, tasks: body.tasks },
      };
    }
    return buildStudyOverview();
  }
  if (pathname === '/api/app/v1/studeren/stad') {
    const period = (params.get('periode') as AppStudyCityPeriod | null) ?? 'week';
    const back = Number(params.get('terug') ?? 0) || 0;
    return buildStudyCity(period, back);
  }
  if (pathname === '/api/app/v1/studeren/statistieken') {
    const period = (params.get('periode') as AppStudyCityPeriod | null) ?? 'week';
    const back = Number(params.get('terug') ?? 0) || 0;
    return buildStudyStats(period, back);
  }
  if (pathname === '/api/app/v1/studeren/verzameling') return buildStudyCollection();
  if (pathname === '/api/app/v1/studeren/winkel') {
    if (method === 'POST' && options.body && typeof options.body === 'object') {
      const body = options.body as { buy?: string; avatar?: string | null; theme?: string };
      if (body.buy && !state.studyOwned.includes(body.buy)) {
        state.studyOwned.push(body.buy);
      }
      if ('avatar' in body) state.studyAvatar = body.avatar ?? null;
      if (body.theme) state.studyTheme = body.theme;
    }
    return buildStudyShop();
  }
  if (pathname === '/api/app/v1/studeren/doel' && method === 'PATCH') {
    const body = (options.body ?? {}) as { dailyGoalMinutes?: number; weeklyGoalMinutes?: number | null };
    if (typeof body.dailyGoalMinutes === 'number') state.studyDailyGoalMinutes = body.dailyGoalMinutes;
    if ('weeklyGoalMinutes' in body) state.studyWeeklyGoalMinutes = body.weeklyGoalMinutes ?? null;
    return buildStudyOverview();
  }
  if (pathname === '/api/app/v1/studeren/vakken' && method === 'PUT') {
    const body = (options.body ?? {}) as { subjects?: string[] };
    if (Array.isArray(body.subjects)) state.studySubjects = body.subjects;
    return buildStudyOverview();
  }
  if (pathname === '/api/app/v1/studeren/feest') return { festivity: null };
  const boardMatch = /^\/api\/app\/v1\/studeren\/groepen\/[^/]+\/stand$/.exec(pathname);
  if (boardMatch) {
    return buildStudyGroupBoard((params.get('periode') as AppStudyGroupBoard['period'] | null) ?? 'week', Number(params.get('terug') ?? 0) || 0);
  }
  const memberMatch = /^\/api\/app\/v1\/studeren\/groepen\/[^/]+\/leden\/([^/]+)(\/eiland|\/bezoek)?$/.exec(pathname);
  if (memberMatch) {
    const userId = decodeURIComponent(memberMatch[1]);
    if (memberMatch[2] === '/bezoek') return { id: `demo-note-${Date.now()}` };
    if (memberMatch[2] === '/eiland') return buildStudyMemberIsland(userId);
    if (method === 'GET') {
      return buildStudyMemberStats(userId, (params.get('periode') as AppStudyMemberStats['period'] | null) ?? 'week', Number(params.get('terug') ?? 0) || 0);
    }
  }
  if (/^\/api\/app\/v1\/studeren\/groepen\/[^/]+\/eiland$/.test(pathname)) {
    return buildStudyGroupCity((params.get('periode') as AppStudyGroupCityPeriod | null) ?? 'week', Number(params.get('terug') ?? 0) || 0);
  }
  if (/^\/api\/app\/v1\/studeren\/groepen\/[^/]+\/examens$/.test(pathname)) return buildStudyGroupExams();
  if (pathname === '/api/app/v1/studeren/examens') {
    const body = (options.body ?? {}) as { share?: boolean };
    if (method === 'PUT' && typeof body.share === 'boolean') state.studyShareExams = body.share;
    return { today: brusselsDateKey(0), others: [], mine: [], shareExams: state.studyShareExams };
  }
  if (pathname === '/api/app/v1/studeren/examens/succes') {
    const { examId } = (options.body ?? {}) as { examId?: string };
    if (examId) state.studyWished.push(examId);
    return { sent: true };
  }
  if (pathname.startsWith('/api/app/v1/studeren/')) {
    const breakMatch = /^\/api\/app\/v1\/studeren\/pauzes\/([^/]+)(\/kom)?$/.exec(pathname);
    if (breakMatch) {
      if (breakMatch[2]) state.studyBreakComing = method === 'POST';
      return {
        id: breakMatch[1],
        groupId: 'demo-study-grp-1',
        groupName: 'Arenberg Blokkers',
        fromId: 'demo-friend-lotte',
        fromName: 'Lotte Peeters',
        at: new Date(Date.now() - 2 * 60_000).toISOString(),
        openUntil: new Date(Date.now() + 28 * 60_000).toISOString(),
        coming: [
          { userId: 'demo-friend-wout', name: 'Wout Janssens', at: new Date(Date.now() - 60_000).toISOString() },
          ...(state.studyBreakComing ? [{ userId: 'demo-user-vtk', name: 'Demo Student', at: new Date().toISOString() }] : []),
        ],
      } satisfies AppStudyBreakRequest;
    }
    if (pathname.endsWith('/bericht')) return { sent: 0 };
    // Een keer aanpassen of weggooien: het antwoord zegt enkel wat het met je bakstenen deed.
    if (pathname.startsWith('/api/app/v1/studeren/sessies/')) return { seconds: 0, coinsLost: 0, coins: state.studyCoins };
    if (pathname.endsWith('/bezoeker')) {
      const body = (options.body ?? {}) as { key?: AppStudyCity['visitors'] extends (infer U)[] | undefined ? U : never };
      return { key: body.key ?? 'lemaitre', coins: 5, first: true, balance: state.studyCoins };
    }
    return buildStudyOverview();
  }

  // Burgieclan
  if (pathname === '/api/app/v1/burgieclan/vakken' && method === 'GET') return buildBurgieclanCourses(locale);
  if (pathname === '/api/app/v1/burgieclan/vakken/zoeken' && method === 'GET') {
    const q = (params.get('q') ?? '').trim().toLowerCase();
    const all = buildBurgieclanCourses(locale).courses;
    return {
      courses: q ? all.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)) : all,
    };
  }
  const bcFavMatch = /^\/api\/app\/v1\/burgieclan\/vakken\/(\d+)\/favoriet$/.exec(pathname);
  if (bcFavMatch) {
    const id = Number(bcFavMatch[1]);
    if (method === 'PUT') state.burgieclanFavorites.add(id);
    if (method === 'DELETE') state.burgieclanFavorites.delete(id);
    return { course: buildBurgieclanCourseDetail(locale, id).course };
  }
  const bcDetailMatch = /^\/api\/app\/v1\/burgieclan\/vakken\/(\d+)$/.exec(pathname);
  if (bcDetailMatch && method === 'GET') {
    return buildBurgieclanCourseDetail(locale, Number(bcDetailMatch[1]));
  }

  // Cursusdienst (cudi)
  if (pathname === '/api/app/v1/cudi' && method === 'GET') return buildCudiOverview(locale);
  if (pathname === '/api/app/v1/cudi/catalogus' && method === 'GET') {
    return buildCudiCatalog(locale, params.get('q') ?? undefined);
  }
  if (pathname === '/api/app/v1/cudi/tijdsloten') {
    if (method === 'POST') {
      const body = (options.body ?? {}) as { timeslotId?: string };
      state.cudiTimeslotId = body.timeslotId ?? 'demo-slot-1';
      return { ok: true, ...buildCudiTimeslots() };
    }
    return buildCudiTimeslots();
  }
  if (pathname === '/api/app/v1/cudi/tijdsloten/vrijgeven' && method === 'POST') {
    state.cudiTimeslotId = null;
    return { ok: true, ...buildCudiTimeslots() };
  }
  if (pathname === '/api/app/v1/cudi/bestellen' && method === 'POST') {
    const body = (options.body ?? {}) as Partial<AppCudiOrderInput>;
    const catalog = buildCudiCatalog(locale);
    const allArts = catalog.subjects.flatMap((s) => s.articles);
    const chosen = (body.items ?? []).map((item) => {
      const art = allArts.find((a) => a.id === item.articleId);
      return {
        articleId: item.articleId,
        title: art?.title ?? 'Cursus',
        quantity: item.quantity,
        price: art?.price ?? 15,
        status: 'ASSIGNED' as const,
      };
    });
    const orderId = `demo-cudi-order-${Date.now()}`;
    state.cudiOrders = [
      {
        id: orderId,
        number: 20260499,
        createdAt: new Date().toISOString(),
        status: 'READY',
        open: true,
        total: chosen.reduce((sum, l) => sum + l.price * l.quantity, 0),
        paidOnline: false,
        membershipFee: null,
        lines: chosen.map((l, idx) => ({
          id: `${orderId}-line-${idx}`,
          title: l.title,
          quantity: l.quantity,
          price: l.price,
          status: 'ASSIGNED',
          pickupDeadline: isoAt(5, 17, 0),
          cancelable: true,
        })),
      },
      ...state.cudiOrders,
    ];
    const result: AppCudiOrderResult = {
      ok: true,
      orderId,
      nextStep: 'DONE',
      checkoutUrl: null,
      items: chosen,
    };
    return result;
  }
  if (pathname === '/api/app/v1/cudi/annuleren' && method === 'POST') {
    const body = (options.body ?? {}) as { orderItemId?: string };
    state.cudiOrders = state.cudiOrders
      .map((order) => ({
        ...order,
        lines: order.lines.filter((line) => line.id !== body.orderItemId),
      }))
      .filter((order) => order.lines.length > 0);
    return { ok: true };
  }

  // Vrienden
  if (pathname === '/api/app/v1/vrienden' && method === 'GET') return buildFriends();
  if (pathname === '/api/app/v1/vrienden/code') {
    return { code: 'VTK-FRIEND-DEMO', expiresAt: isoAt(1, 12, 0) };
  }
  if (pathname === '/api/app/v1/vrienden/link') {
    return { link: { url: 'https://vtk.be/vrienden/demo', expiresAt: isoAt(7, 12, 0) } };
  }
  const friendScheduleMatch = /^\/api\/app\/v1\/vrienden\/([^/]+)\/rooster$/.exec(pathname);
  if (friendScheduleMatch) return buildFriendTimetable(decodeURIComponent(friendScheduleMatch[1]));

  // Spelen & quiz
  if (pathname === '/api/app/v1/spel' && method === 'GET') return buildSpel(locale);
  if (pathname === '/api/app/v1/spel/quiz') {
    if (method === 'POST') state.quizStarted = true;
    return buildQuiz(locale);
  }
  if (pathname === '/api/app/v1/spel/quiz/antwoord' && method === 'POST') {
    const body = (options.body ?? {}) as { index?: number; choice?: number };
    const idx = Math.max(0, Math.min(2, body.index ?? 0));
    const choice = body.choice ?? -1;
    const answers = [1, 0, 1];
    const correct = choice === answers[idx];
    const answerEntry: AppQuizAnswerResult = {
      index: idx,
      choice,
      correct,
      answer: answers[idx],
      explanation: null,
      quiz: buildQuiz(locale),
    };
    state.quizAnswers[idx] = answerEntry;
    answerEntry.quiz = buildQuiz(locale);
    return answerEntry;
  }
  if (pathname === '/api/app/v1/spel/scores' && method === 'POST') {
    const body = (options.body ?? {}) as { game?: AppGameKey; score?: number };
    const game = body.game ?? 'rekenen';
    const score = body.score ?? 0;
    const prev = state.gameBests[game] ?? null;
    const record = prev === null || score > prev;
    if (record) state.gameBests[game] = score;
    return {
      game,
      best: state.gameBests[game] ?? score,
      weekBest: state.gameBests[game] ?? score,
      board: [
        { friendId: null, name: 'Demo Student', me: true, score: state.gameBests[game] ?? score },
        { friendId: 'demo-friend-1', name: 'Lotte Peeters', me: false, score: 38 },
      ],
      period: demoGamePeriod(),
      record,
      weekRecord: record,
    };
  }
  const attemptMatch = /^\/api\/app\/v1\/spel\/scores\/([^/]+)\/start$/.exec(pathname);
  if (attemptMatch && method === 'POST') {
    const game = decodeURIComponent(attemptMatch[1]) as AppGameKey;
    const attempt = (state.gameAttempts[game] ?? 0) + 1;
    state.gameAttempts[game] = attempt;
    const result: AppGameAttempt = { game, attempt, seed: 1_000 + attempt, period: demoGamePeriod() };
    return result;
  }
  const scoreBoardMatch = /^\/api\/app\/v1\/spel\/scores\/([^/]+)$/.exec(pathname);
  if (scoreBoardMatch && method === 'GET') {
    const game = decodeURIComponent(scoreBoardMatch[1]) as AppGameKey;
    const best = state.gameBests[game] ?? null;
    const board: AppGameBoard = {
      game,
      best,
      weekBest: best,
      period: demoGamePeriod(),
      board: [
        ...(best !== null ? [{ friendId: null, name: 'Demo Student', me: true, score: best }] : []),
        { friendId: 'demo-friend-1', name: 'Lotte Peeters', me: false, score: 38 },
      ],
    };
    return board;
  }

  // Laat publieke alleen-lezen GET-routes gewoon naar vtk.be gaan (lokalen, alma, bib, kalender, media, paginas, enz.)
  if (method === 'GET') return undefined;

  // Schrijfverzoeken die niet expliciet gemodelleerd zijn raken nooit productie.
  return { ok: true };
}
