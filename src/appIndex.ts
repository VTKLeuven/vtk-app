import type { AppBootstrap, AppBurgieclanCourses, AppPlanning, AppViewer } from './api/contract';
import { cachedResource } from './api/useResource';
import { feedbackUrl } from './feedback';
import { LANG, t } from './i18n';
import { liederboek, normalize } from './liederboek';

/**
 * Wat er in de app zelf te vinden is, voor Zoeken (december 2026).
 *
 * De server zoekt in de pagina's, evenementen en albums van vtk.be en kent de app
 * niet: wie "donker", "examen" of "bib" tikte, vond niets terwijl er een scherm voor
 * bestaat. Deze lijst vult dat aan, op het toestel en zonder netwerk.
 *
 * Komt er een scherm of een instelling bij, dan hoort ze hier ook. De trefwoorden
 * (`words`) staan altijd in de twee talen: een international tikt soms het Nederlandse
 * woord dat op een bord staat, en omgekeerd.
 */
export type AppPlace = {
  key: string;
  label: string;
  /** Waar het in de app staat, zodat je het de volgende keer zelf vindt. */
  where: string;
  pathname: string;
  params?: Record<string, string>;
};

type Needs = 'viewer' | 'scan' | 'admin' | 'transport' | 'logistics';
type Entry = AppPlace & { words: string; needs?: Needs };

const KALENDER = t('Kalender', 'Calendar');
const MEER = t('Meer', 'More');
const INSTELLINGEN = t('Meer › Instellingen', 'More › Settings');
const BLOKKEN = t('Studies › Blokken', 'Studies › Study together');

const ENTRIES: Entry[] = [
  // Kalender
  { key: 'planning', label: t('Planning en lessenrooster', 'Planning and timetable'), where: KALENDER, pathname: '/kalender', params: { tab: 'planning' }, words: 'planning deadline deadlines opdracht verslag toevoegen koppelen add link assignment lessen rooster lessenrooster uurrooster vakken week lessons classes timetable schedule courses' },
  { key: 'blokplanner', label: t('Blokkalender en examens', 'Exam calendar'), where: t('Kalender › Planning › Blok', 'Calendar › Planning › Exams'), pathname: '/kalender', params: { tab: 'planning', blok: '1' }, words: 'blok blokkalender blokplanning examen examens examenrooster taken leerstof verdelen herhalen herhaling todo revise revision exam exams study period tasks planner' },
  { key: 'punten', label: t('Punten berekenen', 'Grade calculator'), where: t('Kalender › Planning › Blok', 'Calendar › Planning › Exams'), pathname: '/punten', words: 'punten punt gemiddelde studiepunten resultaat resultaten slagen grade grades average gpa ects credits score' },
  { key: 'proefexamen', label: t('Proefexamen op tijd', 'Timed practice exam'), where: t('Meer › Doen', 'More › Do'), pathname: '/proefexamen', words: 'proefexamen oud examen oude examens oefenexamen oefenen onder tijd klok timer vragen practice practise mock past exam timed questions' },
  { key: 'flashcards', label: 'Flashcards', where: t('Meer › Doen', 'More › Do'), pathname: '/flashcards', words: 'flashcards flashcard kaartjes kaarten stapel overhoren oefenen herhalen memoriseren quizlet anki definities cards deck practise practice revise memorise definitions' },
  { key: 'evenementen', label: t('Evenementen', 'Events'), where: KALENDER, pathname: '/kalender', params: { tab: 'agenda' }, words: 'evenement evenementen activiteiten agenda feest cantus party events activities' },
  { key: 'agendaexport', label: t('Je planning in Google Agenda of Outlook', 'Your planning in Google Calendar or Outlook'), where: t('Kalender › Planning', 'Calendar › Planning'), pathname: '/kalender', params: { tab: 'planning', week: '1', les: '', deadline: '', blad: 'agenda', n: 'blad-zoeken' }, words: 'google agenda outlook apple calendar ical ics webcal exporteren synchroniseren abonneren koppelen gsm export sync subscribe phone', needs: 'viewer' },
  { key: 'planninginstellen', label: t('Lessenrooster en week instellen', 'Timetable and week settings'), where: INSTELLINGEN, pathname: '/kalender', params: { tab: 'planning', week: '1', les: '', deadline: '', blad: 'instellingen', n: 'blad-zoeken' }, words: 'rooster lessenrooster uurrooster koppelen link dagen naast elkaar verborgen lessen timetable days side by side hidden classes', needs: 'viewer' },
  { key: 'vrienden', label: t('Vrienden en hun lessen', 'Friends and their lessons'), where: KALENDER, pathname: '/vrienden', words: 'vrienden vriend verzoek toevoegen rooster delen qr request add friends friend share timetable', needs: 'viewer' },
  { key: 'lokalen', label: t('Lokalen', 'Rooms'), where: t('Meer › Doen', 'More › Do'), pathname: '/lokalen', words: 'lokaal lokalen aula auditorium zaal gebouw kaart campus arenberg route rooms room building map' },
  // Studies
  { key: 'blokken', label: t('Samen blokken', 'Study together'), where: 'Studies', pathname: '/studies', params: { tab: 'blokken' }, words: 'studietimer study timer blokken studeren timer stopwatch pomodoro focus groep studeergroep study studying together group' },
  { key: 'leuven', label: t('Mijn Leuven', 'My Leuven'), where: BLOKKEN, pathname: '/leuven', words: 'leuven stad eiland pixel doelen bakstenen city island goals bricks', needs: 'viewer' },
  { key: 'statistieken', label: t('Studietijd en statistieken', 'Study time and statistics'), where: BLOKKEN, pathname: '/blok-statistieken', words: 'statistieken studietijd uren ritme tijdlijn statistics stats hours time', needs: 'viewer' },
  { key: 'figuur', label: t('Je figuur', 'Your character'), where: BLOKKEN, pathname: '/figuur', words: 'figuur avatar kleren kapsel character clothes hair', needs: 'viewer' },
  { key: 'cudi', label: t('Cursusdienst', 'Course shop'), where: 'Studies', pathname: '/studies', params: { tab: 'cudi' }, words: 'cudi cursusdienst cursus cursussen boek boeken kopen reserveren printen tweedehands openingsuren uren open course shop buy print second hand books textbooks opening hours' },
  { key: 'tijdsloten', label: t('Tijdslot bij de cursusdienst', 'Course shop time slot'), where: t('Studies › Cursusdienst', 'Studies › Course shop'), pathname: '/cudi-tijdsloten', words: 'cudi tijdslot afhalen ophalen cursusdienst pickup pick up time slot', needs: 'viewer' },
  { key: 'cudi-bestellingen', label: t('Bestellingen bij de cursusdienst', 'Course shop orders'), where: t('Studies › Cursusdienst', 'Studies › Course shop'), pathname: '/cudi-bestellingen', words: 'cudi bestelling bestellingen reservatie reservaties cursussen betalen annuleren vroeger order orders reservations pay cancel past', needs: 'viewer' },
  { key: 'burgieclan', label: 'Burgieclan', where: 'Studies', pathname: '/studies', params: { tab: 'burgieclan' }, words: 'burgieclan samenvatting samenvattingen oude examens examenvragen documenten vakken summaries past exams documents courses' },
  // Tickets
  { key: 'tickets', label: t('Mijn tickets', 'My tickets'), where: 'Tickets', pathname: '/tickets', params: { tab: 'mijne' }, words: 'ticket tickets qr inkom entrance my', needs: 'viewer' },
  { key: 'kopen', label: t('Tickets kopen', 'Buy tickets'), where: 'Tickets', pathname: '/tickets', params: { tab: 'kopen' }, words: 'ticket tickets kopen verkoop buy sale' },
  // Eten en onderweg
  { key: 'alma', label: 'Alma', where: 'Home', pathname: '/alma', words: 'alma eten menu vegetarisch veggie vegan vegetarian middag lunch resto restaurant soep warme maaltijd openingsuren uren open food canteen opening hours' },
  { key: 'broodjes', label: t('Broodje bestellen', 'Order a sandwich'), where: 'Theokot', pathname: '/broodjes', words: 'broodje broodjes theokot bestellen smos eten openingsuren uren open sandwich sandwiches order food opening hours' },
  { key: 'bib', label: t('Bibliotheken', 'Libraries'), where: t('Meer › Doen', 'More › Do'), pathname: '/bib', words: 'favoriete favourite bib bibliotheek bibliotheken kurt cba plaats reserveren leerplek studieplek studeerplek openingsuren uren open library libraries seat study spot opening hours' },
  { key: 'treinen', label: t('Trein en bus', 'Train and bus'), where: MEER, pathname: '/treinen', words: 'trein treinen bus bussen nmbs station spoor vertrek de lijn train trains platform' },
  { key: 'haltes', label: t('Bushaltes in de buurt', 'Bus stops nearby'), where: t('Meer › Trein en bus', 'More › Train and bus'), pathname: '/bushaltes', words: 'bus halte bushalte haltes de lijn stop stops nearby' },
  // Meer
  { key: 'bonnetjes', label: t('Bonnetjes', 'Vouchers'), where: MEER, pathname: '/bonnetjes', words: 'bon bonnen bonnetjes drankbonnen drank elixir fakbar voucher vouchers drinks', needs: 'viewer' },
  { key: 'shiften', label: t('Shiften', 'Shifts'), where: MEER, pathname: '/shiften', words: 'shift shiften inschrijven uitschrijven sign up helpen vrijwilliger tappen shifts volunteer help' },
  { key: 'fotos', label: t("Foto's", 'Photos'), where: MEER, pathname: '/albums', words: 'foto fotos album albums photo photos pictures' },
  { key: 'media', label: t('Media en het Bakske', 'Media and the Bakske'), where: MEER, pathname: '/media', words: 'media bakske ir reëel irreëel magazine video podcast' },
  { key: 'piano', label: t('Piano reserveren', 'Book the piano'), where: MEER, pathname: '/piano', words: 'piano muziek reserveren music book' },
  { key: 'liederboek', label: t('Liederboek', 'Songbook'), where: MEER, pathname: '/liederboek', words: 'liederboek codex cantus lied liederen zingen song songs songbook sing' },
  { key: 'praesidium', label: 'Praesidium', where: MEER, pathname: '/praesidium', words: 'praesidium bestuur mensen contact board people' },
  { key: 'werkgroepen', label: t('Werkgroepen', 'Working groups'), where: MEER, pathname: '/werkgroepen', words: 'werkgroep werkgroepen working groups' },
  { key: 'pocs', label: "POC's", where: MEER, pathname: '/pocs', words: 'poc pocs onderwijs vertegenwoordiger programma education representative' },
  { key: 'peilingen', label: t('Peilingen', 'Polls'), where: MEER, pathname: '/peilingen', words: 'peiling peilingen stemmen poll polls vote', needs: 'viewer' },
  { key: 'spelen', label: t('Spelen', 'Games'), where: 'Home', pathname: '/spelen', words: 'spel spelen spelletjes games game play' },
  { key: 'quiz', label: t('Quiz van de dag', 'Quiz of the day'), where: t('Home › Spelen', 'Home › Games'), pathname: '/quiz', words: 'quiz vragen questions daily' },
  { key: 'almadle', label: 'Almadle', where: t('Home › Spelen', 'Home › Games'), pathname: '/almadle', words: 'almadle wordle alma gerecht raden dish guess' },
  { key: 'deur', label: t('Tickets scannen', 'Scan tickets'), where: MEER, pathname: '/deur', words: 'scan scannen scanner deur tickets door', needs: 'scan' },
  { key: 'beheer', label: t('Beheer', 'Admin'), where: MEER, pathname: '/beheer', words: 'beheer admin bestuur', needs: 'admin' },
  { key: 'beheerlogistiek', label: t('Beheer Logistiek', 'Logistics admin'), where: MEER, pathname: '/beheer-logistiek', words: 'logistiek beheer aanvragen loods ritten logistics admin requests warehouse', needs: 'logistics' },
  { key: 'vervoer', label: 'Transport', where: MEER, pathname: '/vervoer', words: 'transport logistiek rit ritten auto camionette angela logistics van rides', needs: 'transport' },
  // Instellingen
  { key: 'instellingen', label: t('Instellingen', 'Settings'), where: MEER, pathname: '/voorkeuren', words: 'instellingen voorkeuren settings preferences' },
  { key: 'thema', label: t('Thema', 'Theme'), where: INSTELLINGEN, pathname: '/voorkeuren', params: { open: 'theme' }, words: 'thema donker donkere modus licht geel navy kleur nacht dark mode light yellow theme colour night' },
  { key: 'taal', label: t('Taal', 'Language'), where: INSTELLINGEN, pathname: '/voorkeuren', params: { open: 'language' }, words: 'taal engels nederlands language english dutch' },
  { key: 'voorjou', label: t('Wat er op Home staat', "What's on Home"), where: INSTELLINGEN, pathname: '/voorkeuren', params: { open: 'forYou' }, words: 'home voor jou blokken volgorde verbergen aanpassen for you order hide customise' },
  { key: 'snelnaar', label: t('Tegels onder Snel naar', 'Tiles under Quick links'), where: INSTELLINGEN, pathname: '/voorkeuren', params: { open: 'quick' }, words: 'snel naar tegels snelkoppeling quick links tiles shortcuts' },
  { key: 'knop', label: t('Ronde knop op Home', 'Round button on Home'), where: INSTELLINGEN, pathname: '/voorkeuren', params: { open: 'shortcut' }, words: 'ronde knop snelkoppeling round button shortcut', needs: 'viewer' },
  { key: 'doelen', label: t('Je studiedoelen en vrije dagen', 'Your study goals and days off'), where: INSTELLINGEN, pathname: '/voorkeuren', params: { open: 'goals' }, words: 'doel doelen dagdoel weekdoel reeks vrije dag blokken goal goals daily weekly streak day off', needs: 'viewer' },
  { key: 'bloktimer', label: t('Je apps op slot en de klok van Blokken', 'App lock and clock for studying'), where: BLOKKEN, pathname: '/studies', params: { tab: 'blokken', open: 'instellingen' }, words: 'pomodoro zelf pauze slot apps blokkeren toegelaten klok totaal timer instellingen break lock block allowed apps clock total settings', needs: 'viewer' },
  { key: 'meldingen', label: t('Meldingen', 'Notifications'), where: INSTELLINGEN, pathname: '/meldingen', words: 'melding meldingen notificatie notificaties push herinnering geluid notification notifications reminder alerts eerste les morgen deadline first class tomorrow' },
  { key: 'naarhuis', label: t('Trein en bus: je station en je adres', 'Train and bus: your station and address'), where: INSTELLINGEN, pathname: '/naar-huis', words: 'pendel pendelen op kot commute commuting naar huis going home station thuis huis adres kot trein bus home address station' },
  { key: 'spelletjesuit', label: t('Spelletjes een tijd uitzetten', 'Turn off games for a while'), where: INSTELLINGEN, pathname: '/voorkeuren', words: 'spelletjes spelen uitzetten stoppen afleiding blokkeren games off block distraction' },
  { key: 'feedback', label: t('Feedback over de app', 'Feedback on the app'), where: INSTELLINGEN, pathname: '/web', words: 'feedback fout bug probleem idee suggestie melden problem idea suggestion report' },
  { key: 'profiel', label: t('Je account', 'Your account'), where: MEER, pathname: '/profiel', words: 'account profiel gegevens uitloggen verwijderen profile log out logout delete details', needs: 'viewer' },
  { key: 'inloggen', label: t('Inloggen', 'Log in'), where: MEER, pathname: '/inloggen', words: 'inloggen aanmelden login log in sign' },
];

/** Hoeveel er hoogstens boven de resultaten van vtk.be staan. */
const MAX_PLACES = 5;
const MAX_SONGS = 3;
const MAX_COURSES = 3;

/** Onder een leeg zoekveld: wat niet in het register van Meer staat, en je dus het langst zoekt. */
const SUGGESTED = ['blokplanner', 'lokalen', 'burgieclan', 'bib', 'alma', 'thema'];

function visible(entry: Entry, viewer: AppViewer | null, abilities: AppBootstrap['abilities'] | undefined): boolean {
  if (entry.key === 'inloggen') return !viewer;
  if (entry.needs === 'viewer') return viewer !== null;
  if (entry.needs === 'scan') return abilities?.scanTickets === true;
  if (entry.needs === 'admin') return abilities?.admin === true;
  if (entry.needs === 'logistics') return abilities?.logisticsAdmin === true;
  if (entry.needs === 'transport') return abilities?.transport === true;
  return true;
}

/** Woorden die niets zeggen over wat je zoekt: "mijn bonnetjes" is "bonnetjes". */
const FILLER = new Set(['de', 'het', 'een', 'mijn', 'je', 'jouw', 'the', 'a', 'my', 'your']);

const wordsOf = (text: string) => normalize(text).split(/[^a-z0-9]+/).filter(Boolean);

/**
 * De schermen en instellingen die bij een zoekterm horen. Elk getikt woord moet het begin
 * van een trefwoord zijn; wat in de naam zelf staat, komt voor wat enkel een trefwoord is.
 * Past er zo niets ("alma 3", "deadline doorgeven"), dan komt wat bij de meeste woorden past.
 */
export function findPlaces(query: string, viewer: AppViewer | null, abilities?: AppBootstrap['abilities']): AppPlace[] {
  const typed = wordsOf(query);
  if (typed.length === 0) return [];
  const useful = typed.filter((term) => !FILLER.has(term));
  const terms = useful.length > 0 ? useful : typed;
  const starts = (words: string[]) => terms.every((term) => words.some((word) => word.startsWith(term)));

  const shown = ENTRIES.filter((entry) => visible(entry, viewer, abilities));
  const all = shown
    .map((entry) => {
      const label = wordsOf(entry.label);
      const score = label[0]?.startsWith(terms[0]) && starts(label) ? 0 : starts(label) ? 1 : starts([...label, ...wordsOf(entry.words)]) ? 2 : 3;
      return { entry, score };
    })
    .filter((hit) => hit.score < 3)
    .sort((a, b) => a.score - b.score)
    .slice(0, MAX_PLACES);
  const hits = all.length > 0 ? all : partly(shown, terms);
  return hits.map(({ entry }) =>
      entry.key === 'feedback'
        ? { ...entry, params: { url: feedbackUrl(LANG, viewer), title: 'Feedback App' } }
        : // Elke tik is een nieuwe opdracht voor Kalender, ook twee keer dezelfde.
          entry.params?.n
          ? { ...entry, params: { ...entry.params, n: `${entry.params.n}-${Date.now()}` } }
          : entry,
    );
}

/** Hoogstens drie die bij een deel van de woorden passen; het eerste woord weegt het zwaarst. */
function partly(entries: Entry[], terms: string[]): { entry: Entry }[] {
  const useful = terms.filter((term) => term.length >= 3);
  if (terms.length < 2 || useful.length === 0) return [];
  return entries
    .map((entry) => {
      const words = [...wordsOf(entry.label), ...wordsOf(entry.words)];
      const score = useful.reduce((sum, term, index) => sum + (words.some((word) => word.startsWith(term)) ? 1 + 1 / (index + 2) : 0), 0);
      return { entry, score };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

/**
 * Je vakken van Burgieclan, op naam of code. Uit de leescache van Studies › Burgieclan ("Jouw vakken")
 * en van je planning; er wordt niets opgehaald.
 */
export function findCourses(query: string, viewer: AppViewer | null): AppPlace[] {
  const terms = wordsOf(query).filter((term) => !FILLER.has(term));
  if (!viewer || terms.length === 0) return [];
  const courses = (cachedResource<AppBurgieclanCourses>('burgieclan-vakken', `${LANG}:${viewer.id}`)?.courses ?? []).map(({ id, name, code }) => ({ id: String(id), name, code }));
  for (const { key, label } of cachedResource<AppPlanning>('planning', LANG)?.subjects ?? []) {
    const id = /^course:(\d+)$/.exec(key)?.[1];
    if (id && !courses.some((course) => course.id === id)) courses.push({ id, name: label, code: '' });
  }
  return courses
    .filter((course) => {
      const words = [...wordsOf(course.name), ...wordsOf(course.code)];
      return terms.every((term) => words.some((word) => word.startsWith(term)));
    })
    .slice(0, MAX_COURSES)
    .map((course) => ({
      key: `vak-${course.id}`,
      label: course.name,
      where: 'Studies › Burgieclan',
      pathname: `/vak/${course.id}`,
      params: { naam: course.name },
    }));
}

/** Liedjes uit het liederboek op titel, vanaf drie letters (het boek wordt dan pas ingelezen). */
export function findSongs(query: string): AppPlace[] {
  const term = normalize(query.trim());
  if (term.length < 3) return [];
  return liederboek()
    .songs.map((song) => ({ song, at: ` ${normalize(song.t)}`.indexOf(` ${term}`) }))
    .filter((hit) => hit.at >= 0)
    .sort((a, b) => a.at - b.at)
    .slice(0, MAX_SONGS)
    .map(({ song }) => ({ key: `lied-${song.id}`, label: song.t, where: t('Liederboek', 'Songbook'), pathname: `/lied/${song.id}` }));
}

export function suggestedPlaces(viewer: AppViewer | null): AppPlace[] {
  return SUGGESTED.map((key) => ENTRIES.find((entry) => entry.key === key))
    .filter((entry): entry is Entry => entry !== undefined && visible(entry, viewer, undefined));
}
