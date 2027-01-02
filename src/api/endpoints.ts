import { LANG } from '../i18n';
import { apiFetch, appApi } from './client';
import type {
  AppAlmaRating,
  AppAlmaRatingInput,
  AppStudyFestivityResponse,
  AppLibraries,
  AppBusAddresses,
  AppBusDepartures,
  AppBusRideDetail,
  AppBusStops,
  AppPoint,
  AppWalkRouteResult,
  AppBusRides,
  AppTrainConnections,
  AppAdminDashboard,
  AppLogisticsAdmin,
  AppAlma,
  AppAlbumDetail,
  AppBurgieclanCourse,
  AppBurgieclanCourseDetail,
  AppBurgieclanCourses,
  AppBurgieclanFile,
  AppCalendar,
  AppCalendarEventDetail,
  AppCategory,
  AppCudiCancelResult,
  AppCudiCatalog,
  AppCudiOrderInput,
  AppCudiOrderResult,
  AppCudiOverview,
  AppCudiTimeslotResult,
  AppCudiTimeslots,
  AppFakCheckin,
  AppPaymentMethod,
  AppGroups,
  AppLocale,
  AppMedia,
  AppMyOrder,
  AppNotificationSettings,
  AppNotificationTopic,
  AppPage,
  AppPassHolder,
  AppPiano,
  AppDuel,
  AppFriendCode,
  AppGameAttempt,
  AppAlmadleBoard,
  AppEveryoneBoard,
  AppEveryoneSetting,
  AppGameBoard,
  AppGameKey,
  AppGameScoreResult,
  AppQuiz,
  AppQuizAnswerResult,
  AppSpel,
  AppFriends,
  AppFriendSearch,
  AppFriendTimetable,
  AppPlanning,
  AppPlanningOperation,
  AppPoc,
  AppPollAnswerInput,
  AppPolls,
  AppPraesidium,
  AppProfile,
  AppRooms,
  AppScanEvent,
  AppScannerInviteResult,
  AppSearch,
  AppShifts,
  AppFriendInvite,
  AppFriendLink,
  AppStudyAction,
  AppStudyAllLeuven,
  AppStudyCity,
  AppStudyCityPeriod,
  AppStudyCollection,
  AppStudyGroupBoard,
  AppStudyGroupCity,
  AppStudyGroupExams,
  AppStudyExamRecall,
  AppStudyExamRecallInput,
  AppStudyExamRecallResult,
  AppStudyExamsSoon,
  AppStudyExamWishResult,
  AppStudyGroupCityPeriod,
  AppStudyMemberStats,
  AppStudySittingChange,
  AppStudyForgottenBreak,
  AppStudyBuildChanged,
  AppStudyRuinCleared,
  AppStudyRuinCart,
  AppStudyGroupRuins,
  AppStudyKeepsakes,
  AppStudyPhoto,
  AppStudyPhotoRequest,
  AppStudyWall,
  AppStudyWallPixel,
  AppStudyLandmarkKey,
  AppStudyMode,
  AppStudyMemberIsland,
  AppStudyNoteKind,
  AppStudyBreakRequest,
  AppStudyNudgeKind,
  AppStudyNudgeResult,
  AppStudyShop,
  AppStudyShopInput,
  AppStudyStats,
  AppStudyVisitorFind,
  AppStudyWrapped,
  AppStudyVisitorKey,
  AppStudyTask,
  AppStudyOverview,
  AppStudyStopResult,
  AppTheokot,
  AppTheokotOrderInput,
  AppTheokotReleaseInput,
  AppTheokotUpdateInput,
  AppTicketEvent,
  AppTicketEventDetail,
  AppToday,
  AppTransportWeek,
  AppVoucherRedeemInput,
  AppVoucherRedeemResult,
  AppVouchers,
} from './contract';
import { studyBuildingMinutes } from './contract';

/**
 * De endpoints van de app-API. Eén regel per aanroep, zodat de schermen niets van
 * paden hoeven te weten en de versie op één plek staat (`appApi`).
 */

/**
 * De kalender. Zonder `van` vertrekt de lijst vanaf nu; de maandweergave geeft
 * het zichtbare rooster mee, want die toont ook het verleden.
 */
export function fetchCalendar(
  locale: AppLocale,
  options: {
    categorie?: string;
    audience?: 'all';
    van?: string;
    tot?: string;
    /** Enkel wat je zelf met een ster aanduidde. */
    interesse?: boolean;
  } = {},
): Promise<AppCalendar> {
  return apiFetch<AppCalendar>(
    appApi('/kalender', {
      locale,
      categorie: options.categorie,
      audience: options.audience,
      van: options.van,
      tot: options.tot,
      interesse: options.interesse ? '1' : undefined,
    }),
  );
}

export function fetchCalendarEvent(locale: AppLocale, id: string): Promise<AppCalendarEventDetail> {
  return apiFetch<AppCalendarEventDetail>(appApi(`/kalender/${encodeURIComponent(id)}`, { locale }));
}

export function fetchTheokot(locale: AppLocale): Promise<AppTheokot> {
  return apiFetch<AppTheokot>(appApi('/theokot', { locale }));
}

export function placeTheokotOrder(
  input: AppTheokotOrderInput,
): Promise<{ orderId: string; totalCents: number }> {
  return apiFetch(appApi('/theokot/order'), { method: 'POST', body: input });
}

export function cancelTheokotOrder(orderId: string): Promise<{ ok: true }> {
  return apiFetch(appApi('/theokot/order'), { method: 'DELETE', body: { orderId } });
}

/** Een reservatie aanpassen zolang het bestelvenster open is. */
export function updateTheokotOrder(
  input: AppTheokotUpdateInput,
): Promise<{ orderId: string; totalCents: number }> {
  return apiFetch(appApi('/theokot/order'), { method: 'PATCH', body: input });
}

/** Na de deadline: broodjes vrijgeven voor overname. Zonder `lines` alles. */
export function releaseTheokotOrder(input: AppTheokotReleaseInput): Promise<{ ok: true }> {
  return apiFetch(appApi('/theokot/vrijgeven'), { method: 'POST', body: input });
}

/** Eén vrijgegeven broodje overnemen. */
export function takeOverTheokotSandwich(
  sessionItemId: string,
): Promise<{ orderId: string; totalCents: number }> {
  return apiFetch(appApi('/theokot/overnemen'), { method: 'POST', body: { sessionItemId } });
}

// ── Tickets ─────────────────────────────────────────────────────────────────

export function fetchTicketEvents(locale: AppLocale): Promise<AppTicketEvent[]> {
  return apiFetch<AppTicketEvent[]>(appApi('/tickets', { locale }));
}

export function fetchTicketEvent(locale: AppLocale, slug: string): Promise<AppTicketEventDetail> {
  return apiFetch<AppTicketEventDetail>(
    appApi(`/tickets/${encodeURIComponent(slug)}`, { locale }),
  );
}

export function fetchMyTickets(locale: AppLocale): Promise<AppMyOrder[]> {
  return apiFetch<AppMyOrder[]>(appApi('/mijn/tickets', { locale }));
}

export function fetchProfile(locale: AppLocale): Promise<AppProfile> {
  return apiFetch<AppProfile>(appApi('/mijn/profiel', { locale }));
}

/**
 * Afrekenen gaat naar de bestaande route van de webshop en niet naar `/app/v1`.
 *
 * Twee redenen. Een wrapper zou hier niets doen dan doorgeven; en die route zet
 * het order-toegangscookie dat daarna nodig is om de status van de bestelling te
 * mogen lezen. `fetch` in React Native deelt die cookie-opslag met de browser die
 * de betaling opent, dus dat werkt vanzelf mee.
 */
export function startTicketCheckout(input: {
  eventId: string;
  buyerName: string;
  buyerEmail: string;
  locale: AppLocale;
  termsAccepted: true;
  /** Voor de ticketstatistieken; de site zet het ook zelf voor elke aanvraag uit de app. */
  source?: 'app';
  items: {
    ticketTypeId: string;
    /** Aan de ledenprijs, of als erelid aan de ereledenprijs (`AppTicketPrice.kind`). */
    memberPrice?: boolean;
    honoraryPrice?: boolean;
    attendeeName: string;
    attendeeEmail?: string;
    answers: Record<string, string | boolean | string[]>;
  }[];
}): Promise<{ orderId: string; orderNumber: string; checkoutUrl: string }> {
  return apiFetch('/api/tickets/checkout', { method: 'POST', body: { source: 'app', ...input } });
}

/**
 * De betaling van een bestelling starten met de gekozen betaalwijze; dezelfde
 * route als de knoppen op de bestelpagina van de site. Het toegangscookie dat de
 * checkout zette, reist mee in de cookie-opslag (zie `client.ts`). Het antwoord
 * is de pagina van Mollie of de Bancontact-pagina op vtk.be.
 */
export function startOrderPayment(
  orderId: string,
  provider: AppPaymentMethod,
  locale: AppLocale,
): Promise<{ provider: AppPaymentMethod; checkoutUrl: string }> {
  return apiFetch(`/api/tickets/orders/${encodeURIComponent(orderId)}/pay`, {
    method: 'POST',
    body: { provider, locale },
  });
}

/** De stand van een bestelling, om na het betalen te weten of ze doorging. */
export function fetchOrderStatus(orderId: string): Promise<{ id: string; status: string }> {
  return apiFetch(`/api/tickets/orders/${encodeURIComponent(orderId)}/status`);
}

// ── Inhoud, zoeken, media en mensen ─────────────────────────────────────────

export function fetchCategory(locale: AppLocale, slug: string): Promise<AppCategory> {
  return apiFetch<AppCategory>(appApi(`/categorie/${encodeURIComponent(slug)}`, { locale }));
}

export function fetchPage(locale: AppLocale, slug: string): Promise<AppPage> {
  return apiFetch<AppPage>(appApi(`/paginas/${encodeURIComponent(slug)}`, { locale }));
}

export function search(locale: AppLocale, query: string): Promise<AppSearch> {
  return apiFetch<AppSearch>(appApi('/zoeken', { locale, q: query }));
}

export function fetchMedia(locale: AppLocale): Promise<AppMedia> {
  return apiFetch<AppMedia>(appApi('/media', { locale }));
}

export function fetchAlbum(locale: AppLocale, slug: string): Promise<AppAlbumDetail> {
  return apiFetch<AppAlbumDetail>(appApi(`/media/${encodeURIComponent(slug)}`, { locale }));
}

export function fetchPraesidium(locale: AppLocale, year?: number): Promise<AppPraesidium> {
  return apiFetch<AppPraesidium>(
    appApi('/praesidium', { locale, jaar: year === undefined ? undefined : String(year) }),
  );
}

// ── Shiften ─────────────────────────────────────────────────────────────────

export function fetchShifts(locale: AppLocale): Promise<AppShifts> {
  return apiFetch<AppShifts>(appApi('/shiften', { locale }));
}

/**
 * In- en uitschrijven gaan naar de bestaande route van de site.
 *
 * Die doet meer dan een rij wegschrijven: ze bewaakt overlappende shiften en de
 * 24-uursgrens, en ze duwt een cursusdienst-shift door naar cudi. Dat hier
 * overdoen zou betekenen dat een uitschrijving in de app op cudi kan blijven
 * staan.
 */
/**
 * `replaceable`: enkel voor een praesidiumlid (`AppShift.replaceableOption`).
 * Een student mag dan deze plaats innemen wanneer de shift vol staat.
 */
export function registerForShift(
  shiftId: string,
  options: { replaceable?: boolean } = {},
): Promise<unknown> {
  const extra = options.replaceable ? '&replaceable=1' : '';
  return apiFetch(`/api/shift/register?id=${encodeURIComponent(shiftId)}${extra}`, {
    method: 'POST',
  });
}

/** Achteraf aanzetten of uitzetten of een student je plaats mag innemen. */
export function setShiftReplaceable(shiftId: string, replaceable: boolean): Promise<unknown> {
  return apiFetch(`/api/shift/register?id=${encodeURIComponent(shiftId)}`, {
    method: 'PATCH',
    body: { replaceable },
  });
}

export function unregisterFromShift(shiftId: string): Promise<unknown> {
  return apiFetch(`/api/shift/register?id=${encodeURIComponent(shiftId)}`, { method: 'DELETE' });
}

// ── Peilingen ───────────────────────────────────────────────────────────────

export function fetchPolls(locale: AppLocale): Promise<AppPolls> {
  return apiFetch<AppPolls>(appApi('/peilingen', { locale }));
}

export function answerPoll(input: AppPollAnswerInput): Promise<{ ok: true }> {
  return apiFetch(appApi('/peilingen'), { method: 'POST', body: input });
}

// ── Groepen ─────────────────────────────────────────────────────────────────

export function fetchWerkgroepen(locale: AppLocale, year?: number): Promise<AppGroups> {
  return apiFetch<AppGroups>(
    appApi('/werkgroepen', { locale, jaar: year === undefined ? undefined : String(year) }),
  );
}

export function fetchPocs(locale: AppLocale): Promise<AppPoc[]> {
  return apiFetch<AppPoc[]>(appApi('/pocs', { locale }));
}

// ── Piano ───────────────────────────────────────────────────────────────────

export function fetchPiano(locale: AppLocale): Promise<AppPiano> {
  return apiFetch<AppPiano>(appApi('/piano', { locale }));
}

export function reservePianoSlot(startsAt: string): Promise<{ startsAt: string; endsAt: string }> {
  return apiFetch(appApi('/piano/reservatie'), { method: 'POST', body: { startsAt } });
}

export function cancelPianoSlot(id: string): Promise<{ ok: true }> {
  return apiFetch(appApi('/piano/reservatie'), { method: 'DELETE', body: { id } });
}

// ── Vandaag ─────────────────────────────────────────────────────────────────

/**
 * Het beginscherm. Bewust een eigen endpoint en niet `/home`: die laatste is de
 * voorpagina van de site in gegevensvorm en blijft bestaan voor toestellen die
 * nog op de vorige versie van de app zitten.
 */
export function fetchToday(locale: AppLocale): Promise<AppToday> {
  return apiFetch<AppToday>(appApi('/vandaag', { locale, peilingen: '1' }));
}

// ── Interesse en gevolgde categorieën ───────────────────────────────────────

export function setEventInterest(id: string, interested: boolean): Promise<{ interested: boolean }> {
  return apiFetch(appApi(`/kalender/${encodeURIComponent(id)}/interesse`), {
    method: interested ? 'POST' : 'DELETE',
  });
}

export function fetchNotificationSettings(locale: AppLocale): Promise<AppNotificationSettings> {
  return apiFetch<AppNotificationSettings>(appApi('/mijn/meldingen', { locale }));
}

type NotificationPatch = { topics: AppNotificationSettings['topics']; followedCategories: string[] };

export function setNotificationTopic(
  topic: AppNotificationTopic,
  enabled: boolean,
): Promise<NotificationPatch> {
  return apiFetch(appApi('/mijn/meldingen'), { method: 'PATCH', body: { topic, enabled } });
}

export function setCategoryFollow(category: string, follow: boolean): Promise<NotificationPatch> {
  return apiFetch(appApi('/mijn/meldingen'), { method: 'PATCH', body: { category, follow } });
}

// ── Bonnetjes ───────────────────────────────────────────────────────────────

/** `locale` geeft de titels van de shiftladder (`shiftYear`) in die taal. */
export function fetchVouchers(locale?: AppLocale): Promise<AppVouchers> {
  return apiFetch<AppVouchers>(appApi('/mijn/bonnetjes', { locale }));
}

/** Wie hoort bij deze pas, en hoeveel staat er open. Nog niets afgeboekt. */
export function lookupPass(pass: string): Promise<AppPassHolder> {
  return apiFetch<AppPassHolder>(appApi('/bonnetjes/pas'), { method: 'POST', body: { pass } });
}

export function redeemVouchers(input: AppVoucherRedeemInput): Promise<AppVoucherRedeemResult> {
  return apiFetch(appApi('/bonnetjes/inwisselen'), { method: 'POST', body: input });
}

// ── Scannen ─────────────────────────────────────────────────────────────────

export function fetchScanEvents(locale: AppLocale): Promise<AppScanEvent[]> {
  return apiFetch<AppScanEvent[]>(appApi('/scan/events', { locale }));
}

export function redeemScannerInvite(code: string): Promise<AppScannerInviteResult> {
  return apiFetch(appApi('/scan/uitnodiging'), { method: 'POST', body: { code } });
}

// ── Fakbar ──────────────────────────────────────────────────────────────────

export function fakCheckin(code: string): Promise<AppFakCheckin> {
  return apiFetch<AppFakCheckin>(appApi('/fakbar/checkin'), { method: 'POST', body: { code } });
}

// ── Samen blokken ───────────────────────────────────────────────────────────

/**
 * Een route die het overzicht van samen blokken teruggeeft, met de taal erbij: de server
 * noemt de groep met al je vrienden en de posten van het praesidium in jouw taal.
 */
const studyApi = (path: string, params?: Record<string, string | undefined>) => appApi(path, { ...params, locale: LANG });

export function fetchStudyOverview(): Promise<AppStudyOverview> {
  return apiFetch<AppStudyOverview>(studyApi('/studeren'));
}

/** De apps die open blijven met het slot erop, voor je groepsgenoten (`allowedAppsReport` in `src/focus.ts`). */
type AllowedApps = { allowedApps?: string[]; allowedAppCount?: number };

export function startStudySession(input: {
  subject?: string;
  subjectHidden?: boolean;
  /** De andere apps staan op slot (`src/focus.ts`). */
  locked?: boolean;
  mode?: AppStudyMode;
  building?: string;
  /** De index in `STUDY_POMODOROS`. */
  pomodoro?: number;
  /** Bij een pomodoro: de pauze zelf nemen, en tot dan telt de tijd door (intake #43). */
  manualBreaks?: boolean;
  tasks?: AppStudyTask[];
} & AllowedApps): Promise<AppStudyOverview> {
  // De duur die de app bij het gebouw toont, zodat de timer daarmee loopt: een app van voor
  // 18 december 2026 stuurt ze niet, en krijgt dan de duur van toen (intake #38).
  const minutes = input.building && input.mode !== 'stopwatch' ? (studyBuildingMinutes(input.building) ?? undefined) : undefined;
  return apiFetch(studyApi('/studeren/sessie'), { method: 'POST', body: { ...input, minutes } });
}

/**
 * Pauzeren, hervatten of enkel laten weten dat het scherm nog openstaat.
 *
 * De app stuurt dit ook wanneer er niets veranderde. Dat levensteken is niet
 * beleefdheid maar meting: blijft het weg, dan telt de server de sessie tot het
 * laatste moment waarop hij wist dat ze liep.
 */
export function updateStudySession(input: {
  action: AppStudyAction;
  subject?: string;
  subjectHidden?: boolean;
  /** Enkel van het toestel dat het slot zette (`lockReport` in `src/focus.ts`). */
  locked?: boolean;
  lockLostAt?: string;
  /** Wanneer het gebeurde en aan welk gebouw, als het zonder netwerk was (`src/blokken/offline.ts`). */
  at?: string;
  build?: string;
} & AllowedApps): Promise<AppStudyOverview> {
  return apiFetch(studyApi('/studeren/sessie'), { method: 'PATCH', body: input });
}

/** Een vergeten pauze in wat nu loopt (intake #74); de tijd ertussen telt dan niet meer. */
export function addForgottenBreak(from: string, to: string): Promise<AppStudyOverview> {
  const body: AppStudyForgottenBreak = { action: 'forgotBreak', from, to };
  return apiFetch(studyApi('/studeren/sessie'), { method: 'PATCH', body });
}

/** `at` en `build`: wanneer je stopte en aan welk gebouw, als het zonder netwerk was (`src/blokken/offline.ts`). */
export function stopStudySession(late: { at?: string; build?: string } = {}): Promise<AppStudyStopResult> {
  return apiFetch(studyApi('/studeren/sessie', late), { method: 'DELETE' });
}

export function setStudyGoal(input: {
  dailyGoalMinutes?: number;
  weeklyGoalMinutes?: number | null;
}): Promise<AppStudyOverview> {
  return apiFetch(studyApi('/studeren/doel'), { method: 'PATCH', body: input });
}

/** De vakken onder "Waaraan werk je?", de hele lijst in één keer. */
export function setStudySubjects(subjects: string[]): Promise<AppStudyOverview> {
  return apiFetch(studyApi('/studeren/vakken'), { method: 'PUT', body: { subjects } });
}

export function createStudyGroup(
  name: string,
): Promise<{ groupId: string; overview: AppStudyOverview }> {
  return apiFetch(studyApi('/studeren/groepen'), { method: 'POST', body: { name } });
}

export function joinStudyGroup(
  code: string,
): Promise<{ groupId: string; overview: AppStudyOverview }> {
  return apiFetch(studyApi('/studeren/groepen/deelnemen'), { method: 'POST', body: { code } });
}

export function updateStudyGroup(
  groupId: string,
  changes: { name?: string; weeklyGoalMinutes?: number | null },
): Promise<AppStudyOverview> {
  return apiFetch(studyApi(`/studeren/groepen/${encodeURIComponent(groupId)}`), {
    method: 'PATCH',
    body: changes,
  });
}

/** Zelf vertrekken, of als eigenaar iemand anders eruit zetten. */
export function leaveStudyGroup(groupId: string, memberId?: string): Promise<AppStudyOverview> {
  return apiFetch(studyApi(`/studeren/groepen/${encodeURIComponent(groupId)}`, { lid: memberId }), { method: 'DELETE' });
}

/** Terug in de groep met al je vrienden, na eruit gestapt te zijn. */
export function rejoinFriendsGroup(): Promise<AppStudyOverview> {
  return apiFetch(studyApi('/studeren/groepen/vrienden'), { method: 'POST' });
}

/** Terug in de praesidiumgroep van Blokken, na eruit gestapt te zijn. */
export function rejoinPraesidiumGroup(): Promise<AppStudyOverview> {
  return apiFetch(studyApi('/studeren/groepen/praesidium'), { method: 'POST' });
}

// ── Lokalen ─────────────────────────────────────────────────────────────────

/**
 * De lokalenzoeker.
 *
 * Zonder `query` komen alle gebouwen mee met hun contour; dat is wat de kaart
 * nodig heeft en het is klein genoeg om in één keer te cachen. Met `query` komen
 * de treffers erbij in `results`. Het zoeken zelf gebeurt op de server: die
 * beslist wat "200k0006" betekent, niet de app.
 */
export function fetchRooms(query?: string): Promise<AppRooms> {
  return apiFetch<AppRooms>(appApi('/lokalen', { q: query?.trim() || undefined }));
}

// ── Planning (Burgieclan) ───────────────────────────────────────────────────

/**
 * De planning van Burgieclan: lessenrooster, deadlines en de VTK-evenementen
 * erin. De site geeft alles door aan Burgieclan, dus dit zijn dezelfde gegevens
 * als op burgieclan.be. Een sync van het lessenrooster mag even duren, vandaar
 * de ruimere timeout.
 */
export function fetchPlanning(locale: AppLocale): Promise<AppPlanning> {
  return apiFetch<AppPlanning>(appApi('/planning', { locale }), { timeout: 35_000 });
}

export function planningOperation(locale: AppLocale, operation: AppPlanningOperation): Promise<AppPlanning> {
  return apiFetch<AppPlanning>(appApi('/planning/operations', { locale }), {
    method: 'POST',
    body: operation,
    timeout: 20_000,
  });
}

export function subscribePlanning(locale: AppLocale, icsUrl: string): Promise<AppPlanning> {
  return apiFetch<AppPlanning>(appApi('/planning/subscription', { locale }), {
    method: 'POST',
    body: { icsUrl },
    timeout: 35_000,
  });
}

export function unsubscribePlanning(locale: AppLocale): Promise<AppPlanning> {
  return apiFetch<AppPlanning>(appApi('/planning', { locale }), { method: 'DELETE', timeout: 20_000 });
}

export function syncPlanning(locale: AppLocale): Promise<AppPlanning> {
  return apiFetch<AppPlanning>(appApi('/planning/sync', { locale }), { method: 'POST', timeout: 35_000 });
}

export function rotatePlanningFeed(locale: AppLocale): Promise<AppPlanning> {
  return apiFetch<AppPlanning>(appApi('/planning/feed-token', { locale }), { method: 'POST' });
}

// ── Samen blokken: het eiland, de winkel en berichten in de groep ───────────

export function fetchStudyCity(period: AppStudyCityPeriod, back: number): Promise<AppStudyCity> {
  return apiFetch(appApi(`/studeren/stad?periode=${period}&terug=${back}`));
}

/** Je eigen cijfers over een dag, week, maand of academiejaar. */
export function fetchStudyStats(period: AppStudyCityPeriod, back: number): Promise<AppStudyStats> {
  return apiFetch(appApi(`/studeren/statistieken?periode=${period}&terug=${back}`));
}

/** De ranglijst van een groep over een dag, week of maand; `back` 1 is de vorige. */
export function fetchStudyGroupBoard(groupId: string, period: AppStudyGroupBoard['period'], back: number): Promise<AppStudyGroupBoard> {
  return apiFetch(appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/stand?periode=${period}&terug=${back}`));
}

/**
 * Wat de groep bouwde in een dag, week, maand of de lopende periode; `back` 1 is de vorige. Met
 * `alle=1` elk gebouw (21 december 2026): de stad groeit mee, en daarboven komt er een eiland bij.
 */
export function fetchStudyGroupCity(groupId: string, period: AppStudyGroupCityPeriod, back: number): Promise<AppStudyGroupCity> {
  return apiFetch(appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/eiland?periode=${period}&terug=${back}&alle=1`));
}

/** Wat iedereen vandaag bouwde, op een eiland (2 januari 2027); `NOT_FOUND` als het op de site uit staat. */
export function fetchStudyAllLeuven(): Promise<AppStudyAllLeuven> {
  return apiFetch(appApi('/studeren/heel-leuven'));
}

/** De examens van een groep, voor de examenkalender (december 2026). */
export function fetchStudyGroupExams(groupId: string, locale: AppLocale): Promise<AppStudyGroupExams> {
  return apiFetch(appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/examens?locale=${locale}`));
}

/** Examens van je groepsgenoten vandaag en morgen, en wie jou succes wenste (Home). */
export function fetchStudyExamsSoon(locale: AppLocale): Promise<AppStudyExamsSoon> {
  return apiFetch(appApi(`/studeren/examens?locale=${locale}`));
}

/** Je Blok Wrapped; 404 zolang ze er niet is. Of ze er is, staat in het overzicht en bij `fetchStudyExamsSoon`. */
export function fetchStudyWrapped(): Promise<AppStudyWrapped> {
  return apiFetch(appApi('/studeren/wrapped'));
}

/** Of je groepen je examens zien. */
export function setShareExams(share: boolean, locale: AppLocale): Promise<AppStudyExamsSoon> {
  return apiFetch(appApi(`/studeren/examens?locale=${locale}`), { method: 'PUT', body: { share } });
}

/** Een groepsgenoot succes wensen; zonder `message` het standaardbericht. */
export function wishExamLuck(examId: string, message: string | null, locale: AppLocale): Promise<AppStudyExamWishResult> {
  return apiFetch(appApi(`/studeren/examens/succes?locale=${locale}`), {
    method: 'POST',
    body: message ? { examId, message } : { examId },
  });
}

/** "Wat vroegen ze?": een eigen examen, en wat er al bij het vak staat (`courseId` bij een zelf ingetypt vak). */
export function fetchExamRecall(examId: string, courseId: number | null, locale: AppLocale): Promise<AppStudyExamRecall> {
  const course = courseId === null ? '' : `&vak=${courseId}`;
  return apiFetch(appApi(`/studeren/examens/vragen/${encodeURIComponent(examId)}?locale=${locale}${course}`));
}

/** De vragen die je nog weet. De site wacht even op Burgieclan, dus dit mag langer duren. */
export function sendExamRecall(examId: string, input: AppStudyExamRecallInput, locale: AppLocale): Promise<AppStudyExamRecallResult> {
  return apiFetch(appApi(`/studeren/examens/vragen/${encodeURIComponent(examId)}?locale=${locale}`), {
    method: 'POST',
    body: input,
    timeout: 25_000,
  });
}

/** "Ik weet niets meer": de vraag komt niet terug, ook niet als melding of op Burgieclan. */
export function skipExamRecall(examId: string): Promise<{ ok: true }> {
  return apiFetch(appApi(`/studeren/examens/vragen/${encodeURIComponent(examId)}`), { method: 'DELETE' });
}

/** De cijfers van een groepsgenoot, zoals in YeolPumTa. */
export function fetchStudyMemberStats(
  groupId: string,
  userId: string,
  period: AppStudyMemberStats['period'],
  back: number,
): Promise<AppStudyMemberStats> {
  return apiFetch(
    appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/leden/${encodeURIComponent(userId)}?periode=${period}&terug=${back}`),
  );
}

/** Een vorige keer zitten een ander begin en einde geven; tijd erbij levert geen bakstenen op. */
export function editStudySitting(id: string, startedAt: string, endedAt: string): Promise<AppStudySittingChange> {
  return apiFetch(appApi(`/studeren/sessies/${encodeURIComponent(id)}`), { method: 'PATCH', body: { startedAt, endedAt } });
}

/** Na een stopwatch zelf het gebouw kiezen, uit wat niet langer duurt dan je zat. */
export function chooseStopwatchBuilding(id: string, building: string): Promise<AppStudySittingChange> {
  return apiFetch(appApi(`/studeren/sessies/${encodeURIComponent(id)}`), { method: 'PATCH', body: { building } });
}

/** Na een timer of pomodoro van je overuren een tweede gebouw maken; `null` geeft de tijd terug. */
export function chooseOvertimeBuilding(id: string, building: string | null): Promise<AppStudySittingChange> {
  return apiFetch(appApi(`/studeren/sessies/${encodeURIComponent(id)}`), { method: 'PATCH', body: { overtime: building } });
}

/** Een vorige keer achteraf een vak geven; een lege tekst haalt het weg. */
export function setStudySittingSubject(id: string, subject: string): Promise<AppStudySittingChange> {
  return apiFetch(appApi(`/studeren/sessies/${encodeURIComponent(id)}`), { method: 'PATCH', body: { subject } });
}

/** Een vorige keer zitten weggooien. */
export function deleteStudySitting(id: string): Promise<AppStudySittingChange> {
  return apiFetch(appApi(`/studeren/sessies/${encodeURIComponent(id)}`), { method: 'DELETE' });
}

export function fetchStudyCollection(): Promise<AppStudyCollection> {
  return apiFetch(appApi('/studeren/verzameling'));
}

export function fetchStudyShop(): Promise<AppStudyShop> {
  return apiFetch(appApi('/studeren/winkel'));
}

/**
 * Iets kopen (`avatar:<sleutel>`, of een lijst stukken van je figuur), een avatar dragen
 * (`null` = je foto, `figuur` = je figuur), een thema kiezen of je figuur bewaren.
 */
export function updateStudyShop(input: AppStudyShopInput): Promise<AppStudyShop> {
  return apiFetch(appApi('/studeren/winkel'), { method: 'POST', body: input });
}

/** Het grote bouwwerk waar je vanaf nu naartoe studeert. */
export function chooseStudyLandmark(landmark: AppStudyLandmarkKey | null): Promise<AppStudyOverview> {
  return apiFetch(studyApi('/studeren/bouwwerk'), { method: 'POST', body: { landmark } });
}

/** Iemand aantikken die vandaag over je eiland wandelt. */
export function findStudyVisitor(key: AppStudyVisitorKey): Promise<AppStudyVisitorFind> {
  return apiFetch(appApi('/studeren/bezoeker'), { method: 'POST', body: { key } });
}

/** Een vrije dag (`yyyy-mm-dd`) kopen, zodat je reeks blijft staan. */
export function buyStudyFreeDay(date: string): Promise<AppStudyOverview> {
  return apiFetch(studyApi('/studeren/vrije-dag'), { method: 'POST', body: { date } });
}

/** Zelf een ruïne van je eiland ruimen, voor `price` bakstenen (`AppStudyRuin.self`); klopt die prijs niet meer, dan gebeurt er niets. */
export function clearStudyRuin(id: string, price: number): Promise<AppStudyRuinCleared> {
  return apiFetch(appApi(`/studeren/ruines/${encodeURIComponent(id)}?prijs=${price}`), { method: 'DELETE' });
}

/** Een kar puin nemen bij een groepsgenoot of vriend, voor `STUDY_RUIN_CART_PRICE` (29 december 2026). */
export function takeRuinCart(groupId: string, userId: string, buildId: string): Promise<AppStudyRuinCart> {
  return apiFetch(
    appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/leden/${encodeURIComponent(userId)}/ruines/${encodeURIComponent(buildId)}`),
    { method: 'POST' },
  );
}

/** Bij wie in de groep je nu een kar puin kan nemen. */
export function fetchStudyGroupRuins(groupId: string): Promise<AppStudyGroupRuins> {
  return apiFetch(appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/puin`));
}

/** De muur van een groep: samen één tekening, een pixel per tien minuten studeren. */
export function fetchStudyWall(groupId: string): Promise<AppStudyWall> {
  return apiFetch(appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/muur`));
}

export function paintStudyWall(groupId: string, pixels: AppStudyWallPixel[]): Promise<AppStudyWall> {
  return apiFetch(appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/muur`), { method: 'POST', body: { pixels } });
}

/** De groepsfoto, getekend en bijgehouden door vtk.be. Duurt het te lang, dan is het toestel zelf al bezig. */
export function fetchStudyPhoto(input: AppStudyPhotoRequest): Promise<AppStudyPhoto> {
  return apiFetch(appApi('/studeren/groepsfoto'), { method: 'POST', body: input, timeout: 20_000 });
}

/** Alles wat je ooit op je eiland kreeg: je plakboek en je boeket. */
export function fetchStudyKeepsakes(): Promise<AppStudyKeepsakes> {
  return apiFetch(appApi('/studeren/bezoek'));
}

/** Twee gebouwen op je eiland van plaats wisselen (26 december 2026). */
export function swapStudyBuilds(id: string, swapWith: string): Promise<AppStudyBuildChanged> {
  return apiFetch(appApi(`/studeren/gebouwen/${encodeURIComponent(id)}`), { method: 'PATCH', body: { swapWith } });
}

/** Een gebouw dat af is van je eiland halen; je tijd en je bakstenen blijven. */
export function demolishStudyBuild(id: string): Promise<AppStudyBuildChanged> {
  return apiFetch(appApi(`/studeren/gebouwen/${encodeURIComponent(id)}`), { method: 'DELETE' });
}

export function setStudyTasks(buildId: string, tasks: AppStudyTask[]): Promise<AppStudyOverview> {
  return apiFetch(studyApi('/studeren/taken'), { method: 'PUT', body: { buildId, tasks } });
}

export function sendStudyNudge(
  groupId: string,
  input: { kind: 'pause' } | { kind: Exclude<AppStudyNudgeKind, 'pause'>; userId: string },
): Promise<AppStudyNudgeResult> {
  return apiFetch(appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/bericht`), { method: 'POST', body: input });
}

/** Een vraag om pauze en wie eraan komt (december 2026). */
export function fetchStudyBreak(id: string): Promise<AppStudyBreakRequest> {
  return apiFetch(appApi(`/studeren/pauzes/${encodeURIComponent(id)}`));
}

/** "Ik kom eraan!" (`true`), of toch niet. Wie pauze vroeg, krijgt een melding. */
export function replyToStudyBreak(id: string, coming: boolean): Promise<AppStudyBreakRequest> {
  return apiFetch(appApi(`/studeren/pauzes/${encodeURIComponent(id)}/kom`), { method: coming ? 'POST' : 'DELETE' });
}

/** Het eiland van een groepsgenoot, zoals je het op bezoek ziet. */
export function fetchStudyMemberIsland(groupId: string, userId: string): Promise<AppStudyMemberIsland> {
  return apiFetch(appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/leden/${encodeURIComponent(userId)}/eiland`));
}

/** Een bloem, een tekening of een briefje achterlaten; één per dag per persoon. */
export function leaveStudyNote(
  groupId: string,
  userId: string,
  input: { kind: AppStudyNoteKind; text?: string; drawing?: string; flower?: number },
): Promise<{ id: string }> {
  return apiFetch(appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/leden/${encodeURIComponent(userId)}/bezoek`), {
    method: 'POST',
    body: input,
  });
}

/** Iets weghalen dat een ander op je eiland achterliet. */
export function removeStudyNote(id: string): Promise<{ ok: true }> {
  return apiFetch(appApi(`/studeren/bezoek/${encodeURIComponent(id)}`), { method: 'DELETE' });
}

// ── Vrienden (elkaars lessenrooster) ────────────────────────────────────────

export function fetchFriends(): Promise<AppFriends> {
  return apiFetch<AppFriends>(appApi('/vrienden'));
}

export function fetchFriendCode(): Promise<AppFriendCode> {
  return apiFetch<AppFriendCode>(appApi('/vrienden/code'));
}

export function addFriend(code: string): Promise<AppFriends> {
  return apiFetch<AppFriends>(appApi('/vrienden'), { method: 'POST', body: { code } });
}

/** Je link voor in een groepschat, of `null` zolang je er geen maakte. */
export async function fetchFriendLink(): Promise<AppFriendLink | null> {
  return (await apiFetch<{ link: AppFriendLink | null }>(appApi('/vrienden/link'))).link;
}

/** Maakt een nieuwe link; de vorige werkt dan niet meer. */
export async function createFriendLink(): Promise<AppFriendLink> {
  return (await apiFetch<{ link: AppFriendLink }>(appApi('/vrienden/link'), { method: 'POST' })).link;
}

/** Van wie een link is. Bevestigen is `addFriend` met dezelfde code. */
export function fetchFriendInvite(code: string): Promise<AppFriendInvite> {
  return apiFetch(appApi(`/vrienden/uitnodiging/${encodeURIComponent(code)}`));
}

/** Leden op naam, om een verzoek te sturen. Minder dan drie letters geeft niets. */
export function searchFriends(query: string): Promise<AppFriendSearch> {
  return apiFetch<AppFriendSearch>(appApi('/vrienden/zoek', { q: query.trim() }));
}

/** Een verzoek sturen; vroeg die ander jou al, dan staat hij meteen in `added`. */
export function sendFriendRequest(ref: string): Promise<AppFriends> {
  return apiFetch<AppFriends>(appApi('/vrienden/verzoeken'), { method: 'POST', body: { ref } });
}

/** Een groepsgenoot vragen, vanuit de ranglijst. Vroeg die jou al, dan staat hij meteen in `added`. */
export function askStudyMemberAsFriend(groupId: string, userId: string): Promise<AppFriends> {
  return apiFetch<AppFriends>(appApi(`/studeren/groepen/${encodeURIComponent(groupId)}/leden/${encodeURIComponent(userId)}/vriend`), {
    method: 'POST',
  });
}

/** Een verzoek aan jou aanvaarden of weigeren. */
export function answerFriendRequest(id: string, accept: boolean): Promise<AppFriends> {
  return apiFetch<AppFriends>(appApi(`/vrienden/verzoeken/${encodeURIComponent(id)}`), { method: 'POST', body: { accept } });
}

/** Je eigen verzoek intrekken. */
export function withdrawFriendRequest(id: string): Promise<AppFriends> {
  return apiFetch<AppFriends>(appApi(`/vrienden/verzoeken/${encodeURIComponent(id)}`), { method: 'DELETE' });
}

export function removeFriend(id: string): Promise<AppFriends> {
  return apiFetch<AppFriends>(appApi(`/vrienden/${encodeURIComponent(id)}`), { method: 'DELETE' });
}

/** Burgieclan haalt het rooster soms eerst opnieuw op, vandaar de ruimere timeout. */
export function fetchFriendTimetable(id: string): Promise<AppFriendTimetable> {
  return apiFetch<AppFriendTimetable>(appApi(`/vrienden/${encodeURIComponent(id)}/rooster`), { timeout: 35_000 });
}

// ── Beheer (de admin, voor wie er toegang toe heeft) ────────────────────────

export function fetchAdminDashboard(locale: AppLocale): Promise<AppAdminDashboard> {
  return apiFetch<AppAdminDashboard>(appApi('/beheer', { locale }));
}

/** Het beheer van de uitleendienst, voor wie `logistiek.manage` heeft. */
export function fetchLogisticsAdmin(locale: AppLocale): Promise<AppLogisticsAdmin> {
  return apiFetch<AppLogisticsAdmin>(appApi('/beheer/logistiek', { locale }));
}

/** De voordeur op afstand openen; de Pi kan even nodig hebben. */
export function openDoor(): Promise<{ ok: true }> {
  return apiFetch(appApi('/beheer/deur'), { method: 'POST', body: {}, timeout: 20_000 });
}

// ── Transport (Logistiek) ───────────────────────────────────────────────────

/** De ritten van één week; `week` is een dag in die week (YYYY-MM-DD). */
export function fetchTransportWeek(locale: AppLocale, week?: string): Promise<AppTransportWeek> {
  return apiFetch<AppTransportWeek>(appApi('/vervoer', { locale, week }));
}

// ── Burgieclan: vakken en documenten ────────────────────────────────────────

export function fetchBurgieclanCourses(locale: AppLocale): Promise<AppBurgieclanCourses> {
  return apiFetch<AppBurgieclanCourses>(appApi('/burgieclan/vakken', { locale }), { timeout: 20_000 });
}

export function searchBurgieclanCourses(
  locale: AppLocale,
  q: string,
  signal?: AbortSignal,
): Promise<{ courses: AppBurgieclanCourse[] }> {
  return apiFetch(appApi('/burgieclan/vakken/zoeken', { locale, q }), { signal, timeout: 20_000 });
}

export function fetchBurgieclanCourse(locale: AppLocale, id: string): Promise<AppBurgieclanCourseDetail> {
  return apiFetch<AppBurgieclanCourseDetail>(appApi(`/burgieclan/vakken/${encodeURIComponent(id)}`, { locale }), {
    timeout: 20_000,
  });
}

export function setBurgieclanFavorite(
  locale: AppLocale,
  id: number,
  favorite: boolean,
): Promise<{ course: AppBurgieclanCourse }> {
  return apiFetch(appApi(`/burgieclan/vakken/${id}/favoriet`, { locale }), {
    method: favorite ? 'PUT' : 'DELETE',
    body: favorite ? {} : undefined,
  });
}

export function fetchBurgieclanFile(id: number): Promise<AppBurgieclanFile> {
  return apiFetch<AppBurgieclanFile>(appApi(`/burgieclan/documenten/${id}/bestand`));
}

// ── Cursusdienst (cudi.vtk.be) ──────────────────────────────────────────────

export function fetchCudiOverview(locale: AppLocale): Promise<AppCudiOverview> {
  return apiFetch<AppCudiOverview>(appApi('/cudi', { locale }), { timeout: 20_000 });
}

/** Met `q` (minstens twee tekens) zoeken op titel, auteur, vaknaam of vakcode. */
export function fetchCudiCatalog(locale: AppLocale, q?: string, signal?: AbortSignal): Promise<AppCudiCatalog> {
  return apiFetch<AppCudiCatalog>(appApi('/cudi/catalogus', { locale, q }), { timeout: 20_000, signal });
}

export function fetchCudiTimeslots(locale: AppLocale): Promise<AppCudiTimeslots> {
  return apiFetch<AppCudiTimeslots>(appApi('/cudi/tijdsloten', { locale }), { timeout: 20_000 });
}

export function reserveCudiTimeslot(locale: AppLocale, timeslotId: string): Promise<AppCudiTimeslotResult> {
  return apiFetch<AppCudiTimeslotResult>(appApi('/cudi/tijdsloten', { locale }), {
    method: 'POST',
    body: { timeslotId },
    timeout: 20_000,
  });
}

export function releaseCudiTimeslot(locale: AppLocale, registrationId: string): Promise<AppCudiTimeslotResult> {
  return apiFetch<AppCudiTimeslotResult>(appApi('/cudi/tijdsloten/vrijgeven', { locale }), {
    method: 'POST',
    body: { registrationId },
    timeout: 20_000,
  });
}

/** Bij drukte wacht cudi tot een halve minuut op een vrije plaats; vandaar de ruime timeout. */
export function placeCudiOrder(locale: AppLocale, input: AppCudiOrderInput): Promise<AppCudiOrderResult> {
  return apiFetch<AppCudiOrderResult>(appApi('/cudi/bestellen', { locale }), {
    method: 'POST',
    body: input,
    timeout: 45_000,
  });
}

export function cancelCudiLine(locale: AppLocale, orderItemId: string): Promise<AppCudiCancelResult> {
  return apiFetch<AppCudiCancelResult>(appApi('/cudi/annuleren', { locale }), {
    method: 'POST',
    body: { orderItemId },
  });
}

export function cudiCheckout(locale: AppLocale, orderId: string): Promise<{ checkoutUrl: string }> {
  return apiFetch(appApi('/cudi/betalen', { locale }), { method: 'POST', body: { orderId }, timeout: 20_000 });
}

// ── Alma ────────────────────────────────────────────────────────────────────

/**
 * De Alma's op campus Arenberg: open of niet, de uren van de week en het menu van
 * een dag (standaard vandaag). De site leest alma.be en houdt het een half uur
 * bij; de app praat enkel met vtk.be. Werkt zonder login.
 */
/**
 * Standaard de vier Alma's op Arenberg (Home, zolang je er geen andere koos); met `all` ook Alma 1, Alma 2 en
 * Gasthuisberg, voor het Alma-scherm.
 */
export function fetchAlma(locale: AppLocale, datum?: string, all = false): Promise<AppAlma> {
  return apiFetch<AppAlma>(appApi('/alma', { locale, datum, alle: all ? '1' : undefined }), { timeout: 15_000 });
}

/** Een Alma-gerecht scoren, 1 tot 5; 0 wist je score. Geeft de nieuwe stand terug. */
export function rateAlmaDish(input: AppAlmaRatingInput): Promise<AppAlmaRating> {
  return apiFetch<AppAlmaRating>(appApi('/alma/score'), { method: 'POST', body: input });
}

/** Wat er vandaag op het eiland van samen blokken staat: de jobfair, de 24 urenloop of het galabal. Zonder login. */
export function fetchFestivity(locale: AppLocale): Promise<AppStudyFestivityResponse> {
  return apiFetch<AppStudyFestivityResponse>(appApi('/studeren/feest', { locale }), { timeout: 15_000 });
}

/** De bibliotheken van KU Leuven: bezetting, open of niet, en de link naar KURT. */
export function fetchLibraries(locale: AppLocale): Promise<AppLibraries> {
  return apiFetch<AppLibraries>(appApi('/bib', { locale }), { timeout: 15_000 });
}

// ── Bus (De Lijn) ───────────────────────────────────────────────────────────

/** Adressen zoeken (Geopunt, via vtk.be), voor de bus bij Naar huis. Zonder login. */
export function fetchBusAddresses(q: string): Promise<AppBusAddresses> {
  return apiFetch<AppBusAddresses>(appApi('/bus/adressen', { q }), { timeout: 15_000 });
}

/**
 * De bussen van `van` naar `naar`: een adres (`adres:50.87489,4.69998`, met elke
 * halte binnen `stappen` minuten) of een station (`station:50.88228,4.71587`).
 * Zonder login; zie `lib/delijn` op de site.
 */
export function fetchBusRides(van: string, naar: string, stappen: number, datum?: string): Promise<AppBusRides> {
  // Koud leest de site tientallen dienstregelingen; daarna zitten ze in haar cache.
  return apiFetch<AppBusRides>(appApi('/bus/ritten', { van, naar, stappen: String(stappen), datum }), { timeout: 30_000 });
}

/** Eén rit met al haar haltes en de weg van de bus, voor de kaart (`ref` uit een rit). */
export function fetchBusRideDetail(ref: string): Promise<AppBusRideDetail> {
  return apiFetch<AppBusRideDetail>(appApi('/bus/rit', { ref }), { timeout: 30_000 });
}

/** Te voet langs de straat van een plek naar een andere (OSRM, via vtk.be). */
export function fetchWalkRoute(from: AppPoint, to: AppPoint): Promise<AppWalkRouteResult> {
  return apiFetch<AppWalkRouteResult>(appApi('/bus/wandeling', { van: `${from.lat},${from.lon}`, naar: `${to.lat},${to.lon}` }), { timeout: 20_000 });
}

/** De haltes rond een plek, met hun lijnen en de wandeltijd. */
export function fetchBusStops(at: AppPoint): Promise<AppBusStops> {
  return apiFetch<AppBusStops>(appApi('/bus/haltes', { lat: String(at.lat), lon: String(at.lon) }), { timeout: 30_000 });
}

/** Wat er aan een halte vertrekt (`3_307055`), met realtime. */
export function fetchBusDepartures(key: string): Promise<AppBusDepartures> {
  return apiFetch<AppBusDepartures>(appApi('/bus/halte', { key }), { timeout: 15_000 });
}

/**
 * De treinen van een station naar een ander, via de cache van de site
 * (`lib/irail.ts`). `connection` is het antwoord van iRail; `src/trains.ts` leest het.
 */
export function fetchTrainConnections(params: {
  van: string;
  naar: string;
  datum?: string;
  tijd?: string;
  op?: string;
  aantal?: string;
  taal?: string;
}): Promise<AppTrainConnections> {
  return apiFetch<AppTrainConnections>(appApi('/treinen', params), { timeout: 10_000 });
}

// ── Spelen ──────────────────────────────────────────────────────────────────

/** Het weetje van vandaag, en met een login de quiz, je scores en je uitdagingen. */
export function fetchSpel(locale: AppLocale): Promise<AppSpel> {
  return apiFetch<AppSpel>(appApi('/spel', { locale }));
}

export function fetchQuiz(locale: AppLocale): Promise<AppQuiz> {
  return apiFetch<AppQuiz>(appApi('/spel/quiz', { locale }));
}

/** Beginnen: vanaf nu loopt de klok. */
export function startQuiz(locale: AppLocale): Promise<AppQuiz> {
  return apiFetch<AppQuiz>(appApi('/spel/quiz', { locale }), { method: 'POST' });
}

export function answerQuiz(
  locale: AppLocale,
  input: { date: string; index: number; choice: number },
): Promise<AppQuizAnswerResult> {
  return apiFetch<AppQuizAnswerResult>(appApi('/spel/quiz/antwoord', { locale }), { method: 'POST', body: input });
}

export function submitGameScore(game: AppGameKey, score: number): Promise<AppGameScoreResult> {
  return apiFetch<AppGameScoreResult>(appApi('/spel/scores'), { method: 'POST', body: { game, score } });
}

/**
 * De volgende poging van een spel: voor iedereen dezelfde puzzel op dezelfde plaats
 * in de reeks. De teller gaat op bij het starten, niet bij de score.
 */
export function startGameAttempt(game: AppGameKey): Promise<AppGameAttempt> {
  return apiFetch<AppGameAttempt>(appApi(`/spel/scores/${encodeURIComponent(game)}/start`), { method: 'POST' });
}

/** Almadle: de ranglijst van die dag bij jou en je vrienden. */
export function fetchAlmadleBoard(date: string): Promise<AppAlmadleBoard> {
  return apiFetch<AppAlmadleBoard>(appApi('/spel/almadle', { date }));
}

/** Almadle: het spel van die dag geopend. De klok loopt op de server vanaf de eerste keer. */
export function startAlmadleClock(date: string): Promise<AppAlmadleBoard> {
  return apiFetch<AppAlmadleBoard>(appApi('/spel/almadle/start'), { method: 'POST', body: { date } });
}

/** Almadle: het einde van je spel van die dag. Enkel het eerste telt. */
export function finishAlmadleGame(input: { date: string; guesses: number; won: boolean }): Promise<AppAlmadleBoard> {
  return apiFetch<AppAlmadleBoard>(appApi('/spel/almadle'), { method: 'POST', body: input });
}

export function fetchGameBoard(game: AppGameKey): Promise<AppGameBoard> {
  return apiFetch<AppGameBoard>(appApi(`/spel/scores/${encodeURIComponent(game)}`));
}

/** Het algemene klassement van een spel, de quiz of Almadle: de beste dertig van alle leden. */
export function fetchEveryoneBoard(board: AppEveryoneBoard['board']): Promise<AppEveryoneBoard> {
  return apiFetch(appApi(`/spel/iedereen?bord=${encodeURIComponent(board)}`));
}

/** Of je in de algemene klassementen staat; bij je vrienden blijf je altijd staan. */
export function setEveryoneHidden(hidden: boolean): Promise<AppEveryoneSetting> {
  return apiFetch(appApi('/spel/iedereen'), { method: 'PUT', body: { hidden } });
}

export function createDuel(input: { game: AppGameKey; friendId: string; seed: number; score: number }): Promise<AppDuel> {
  return apiFetch<AppDuel>(appApi('/spel/duels'), { method: 'POST', body: input });
}

export function playDuel(id: string, score: number): Promise<AppDuel> {
  return apiFetch<AppDuel>(appApi(`/spel/duels/${encodeURIComponent(id)}`), { method: 'POST', body: { score } });
}
