import { useNavigationContainerRef, useRouter } from 'expo-router';
import { Platform } from 'react-native';
import { createContext, createElement, useCallback, useContext, useMemo, type ReactNode } from 'react';

/**
 * Navigeren binnen de tab waar je staat.
 *
 * **Waarom dit bestaat.** Terugvegen vanaf de linkerrand popt een stack, en een
 * stack kan enkel poppen als er een scherm onder ligt. Ligt daar niets, dan
 * gebeurt er niets; het maakt niet uit welke opties je op de navigator zet. Dus
 * moet elk scherm dat je opent bovenop het tabscherm komen waar je vandaan kwam,
 * en heeft elke tab zijn eigen stack met zijn eigen kopie van de schermen die je
 * er kan bereiken: `/evenement/3` onder Home, `/kalender/evenement/3` onder
 * Kalender. Eén scherm in `src/screens/`, twee adressen.
 *
 * Daarmee vallen de twee eisen samen die eerder tegen elkaar in werkten: de
 * tabbalk blijft staan (alles zit binnen `(tabs)`), en teruggaan brengt je altijd
 * terug waar je vandaan kwam, met de knop én met de veeg, omdat het letterlijk
 * hetzelfde scherm is dat eronder ligt.
 *
 * Dit bestand is de enige plek waar dat vastligt. `scripts/genereer-routes.mjs`
 * schrijft `app/(tabs)/**` uit `TAB_ROUTES`, zodat de kaart en de bestanden niet
 * uit elkaar kunnen groeien.
 */

/**
 * Welke schermen in welke tab bereikbaar zijn.
 *
 * Een tab draagt wat je er ook echt kan openen, en **alles** wat je er kan openen.
 * Dat tweede is waar het één keer op mislukte: de snelkoppeling naar de piano
 * stond op Home terwijl enkel Meer dat scherm droeg, dus opende ze op Meer en
 * zette teruggaan je daar af. `npm run routes:check` loopt nu elke tab af en
 * eist die volledigheid.
 *
 * Het omgekeerde blijft ook waar: een tab draagt niet wat je er niet kan openen.
 * Kalender heeft geen foto's, want er staat nergens in de kalender een knop
 * ernaartoe.
 *
 * `[x]` is een parameter, zoals in de bestandsnamen van expo-router.
 */
export const TAB_ROUTES = {
  '(home)': [
    'lokalen',
    'evenement/[id]',
    'ticket/[slug]',
    'ticket-bestellen/[slug]',
    'mijn-tickets',
    'bonnetjes',
    'scannen',
    'deur',
    'meldingen',
    'shiften',
    'media',
    'albums',
    'album/[slug]',
    'piano',
    'broodjes',
    'bestellen',
    'peilingen',
    'alma',
    // Alle bibliotheken met hun bezetting, vanaf de bibkaart onder "Voor jou".
    'bib',
    // De instellingen van de treinkaart onder "Voor jou" (december 2026).
    'naar-huis',
    // Meer treinen, en de bussen naar en van het station, onder de treinkaart (december 2026).
    'meer-treinen',
    // Elke rit plannen, vanaf de treinkaart ("Andere rit plannen").
    'treinen',
    // De haltes in de buurt op een kaart, vanaf Bussen in Treinen (december 2026).
    'bushaltes',
    // De openingsuren van de cursusdienst op Home openen de tijdsloten.
    'cudi-tijdsloten',
    // Spelen: het weetje, de quiz van de dag en de spelletjes (december 2026).
    'spelen',
    'quiz',
    'almadle',
    'spel/[key]',
    'vrienden',
    // Jezelf overhoren, vanuit "Vandaag blokken" (december 2026).
    'flashcards',
    'flashcards/[id]',
    'flashcards/oefenen',
  ],
  kalender: ['punten', 'proefexamen', 'flashcards', 'flashcards/[id]', 'flashcards/oefenen', 'evenement/[id]', 'ticket/[slug]',
    'ticket-bestellen/[slug]', 'mijn-tickets', 'meldingen',
    // Een vak in de planner (Per vak) opent zijn pagina op Burgieclan, en daar een document.
    'vak/[id]', 'pdf',
    // Je vriendencode tonen en die van een ander scannen, vanuit de planning.
    'vrienden',
    // De weg naar het lokaal van een les, vanuit het venster van die les.
    'lokalen',
    // Wat je op een dag studeerde, vanuit die dag in de blokkalender (december 2026).
    'blok-statistieken'],
  studies: [
    'studiegroep/[id]',
    'studiegroep/nieuw',
    // De code, het doel, de leden en eruit stappen, achter de ronde knop van de groep.
    'studiegroep-instellingen/[id]',
    // De cijfers van een groepsgenoot, met een tik op een naam in de ranglijst.
    'studiegenoot/[id]',
    // Op bezoek op het eiland van een groepsgenoot, en iets achterlaten (december 2026).
    'bezoek/[id]',
    // Een vraag om pauze en wie eraan komt; de melding opent dit (december 2026).
    'pauze/[id]',
    // Samen blokken: je eiland, je gebouwen en prestaties, en de winkel.
    'leuven',
    'blok-statistieken',
    'verzameling',
    'blok-winkel',
    // Je figuur maken, vanuit de winkel, Mijn Leuven of de groepsfoto (december 2026).
    'figuur',
    // Je eigen avatar tekenen, vanuit de winkel (december 2026).
    'tekenen',
    'lokalen',
    'vak/[id]',
    'cudi-bestellingen',
    'cudi-tijdsloten',
    'web',
    // Een document van Burgieclan, in de app zelf.
    'pdf',
    // Je flashcards, vanuit een vak of een lopende sessie (december 2026).
    'flashcards',
    'flashcards/[id]',
    'flashcards/oefenen',
    // Op een VTK-dag staat het evenement op het eiland, en een tik opent het (met zijn tickets).
    'evenement/[id]',
    'ticket/[slug]',
    'ticket-bestellen/[slug]',
    'mijn-tickets',
  ],
  tickets: ['ticket/[slug]',
    'ticket-bestellen/[slug]', 'mijn-tickets', 'scannen', 'deur'],
  meer: [
    'zoeken',
    // Zoeken vindt ook je vakken van Burgieclan, en daar opent een document.
    'vak/[id]',
    'pdf',
    // En de schermen van de cursusdienst en van Samen blokken: terug gaat dan weer naar je zoekresultaten.
    'cudi-tijdsloten',
    'cudi-bestellingen',
    'leuven',
    'blok-statistieken',
    'figuur',
    'verzameling',
    'blok-winkel',
    'tekenen',
    'bezoek/[id]',
    'studiegroep/[id]',
    'studiegroep/nieuw',
    'pauze/[id]',
    'studiegroep-instellingen/[id]',
    'studiegenoot/[id]',
    // Instellingen: alles wat je aan de app zelf kiest (december 2026). `/instellingen` is de servermodal.
    'voorkeuren',
    'punten',
    'proefexamen',
    'flashcards',
    'flashcards/[id]',
    'flashcards/oefenen',
    // Je bibliotheek kiezen, vanuit Instellingen.
    'bib',
    'alma',
    'lokalen',
    'media',
    'albums',
    'album/[slug]',
    'praesidium',
    'werkgroepen',
    'pocs',
    'peilingen',
    'piano',
    'shiften',
    'profiel',
    'bonnetjes',
    'meldingen',
    'scannen',
    'deur',
    'categorie/[slug]',
    'pagina/[slug]',
    'evenement/[id]',
    'ticket/[slug]',
    'ticket-bestellen/[slug]',
    'mijn-tickets',
    'broodjes',
    'beheer',
    'beheer-logistiek',
    'vervoer',
    'web',
    // Het liederboek.
    'liederboek',
    'lied/[id]',
    // Het grondplan van de jobfair (uit vtk-floorplan-app).
    'wegwijzer',
    // Treinen: elke rit plannen; onderaan de instellingen van de treinkaart op Home.
    'treinen',
    'bushaltes',
    // De treinkaart op Home: hier zet je ze terug aan als je ze verborg.
    'naar-huis',
    // Meer treinen, en de bussen naar en van het station, onder de treinkaart (december 2026).
    'meer-treinen',
    // Spelen, voor een link uit het CMS of een pushbericht dat hier opent.
    'spelen',
    'quiz',
    'almadle',
    'spel/[key]',
    'vrienden',
  ],
} as const;

/** Het scherm uit `src/screens/` dat onderaan elke stack ligt. */
export const TAB_INDEX_SCREENS = {
  '(home)': 'tab-index',
  kalender: 'tab-kalender',
  studies: 'tab-studies',
  tickets: 'tab-tickets',
  meer: 'meer',
} as const;

export type TabName = keyof typeof TAB_ROUTES;

/**
 * De volgorde waarin een adres een tab krijgt toegewezen wanneer het er in de
 * huidige tab geen is. Home eerst: dat is waar iemand terechtkomt die van buiten
 * de app binnenkomt.
 */
const TAB_ORDER: TabName[] = ['(home)', 'kalender', 'studies', 'tickets', 'meer'];

/** Home is een routegroep en staat dus niet in het adres. */
const PREFIX: Record<TabName, string> = {
  '(home)': '',
  kalender: '/kalender',
  studies: '/studies',
  tickets: '/tickets',
  meer: '/meer',
};

/** Een adres dat op zichzelf al een tab is: `/tickets?tab=mijne`, `/kalender`. */
/** `/studies`, `/tickets`: het tabscherm zelf, geen scherm erin. */
function isTabRootPath(pathname: string): boolean {
  const segments = pathname.split('/').filter(Boolean);
  return segments.length === 1 && isTabRoot(segments[0]);
}

function isTabRoot(first: string): first is TabName {
  return first in PREFIX && first !== '(home)';
}

/** Past `evenement/[id]` op `evenement/12`? */
function matches(pattern: string, segments: string[]): boolean {
  const parts = pattern.split('/');
  if (parts.length !== segments.length) return false;
  return parts.every((part, i) => part.startsWith('[') || part === segments[i]);
}

/** In welke tab hoort dit adres? `null` als het geen tabscherm is. */
function tabFor(segments: string[], current: TabName): TabName | null {
  const patterns = TAB_ROUTES[current] as readonly string[];
  if (patterns.some((p) => matches(p, segments))) return current;
  return (
    TAB_ORDER.find((tab) => (TAB_ROUTES[tab] as readonly string[]).some((p) => matches(p, segments))) ??
    null
  );
}

/**
 * Zet een adres om naar het adres binnen de juiste tab.
 *
 * Wat er **niet** verandert: de modals aan de wortel (`/inloggen`,
 * `/instellingen`, `/poort`, en de scanner op `/scan/<id>`) en een adres dat al
 * een tab noemt. Die eerste horen bewust buiten de tabs: ze schuiven over de app
 * heen in plaats van erin.
 */
export function resolveTabHref(path: string, current: TabName): string {
  if (!path.startsWith('/')) return path;

  const [pathname, query] = path.split('?');
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return path;
  if (isTabRoot(segments[0])) return path;

  const tab = tabFor(segments, current);
  if (!tab) return path;
  return `${PREFIX[tab]}/${segments.join('/')}${query ? `?${query}` : ''}`;
}

const TabContext = createContext<TabName | null>(null);

/**
 * Maakt de huidige tab statisch bekend voor alle schermen binnen haar stack.
 *
 * Elke tablayout wikkelt zijn `<Stack>` hierin (zie `scripts/genereer-routes.mjs`).
 * Zo leest `useCurrentTab` een waarde die voor een gemount scherm nooit verandert
 * in plaats van de globale routerstatus via `useSegments()`, waardoor een tabwissel
 * geen andere gemounte tabs meer opnieuw rendert.
 */
export function TabScope({ tab, children }: { tab: TabName; children: ReactNode }) {
  return createElement(TabContext.Provider, { value: tab }, children);
}

type NavState = { key?: string; index?: number; routes: { name: string; state?: unknown }[] };

/** De sleutel van de stapel van een tab, als er meer op ligt dan haar tabscherm. */
function stackOf(state: unknown, tab: string): string | null {
  const { routes } = (state ?? { routes: [] }) as NavState;
  for (const route of routes) {
    const nested = route.state as NavState | undefined;
    if (!nested) continue;
    if (route.name === tab) return nested.routes.length > 1 ? (nested.key ?? null) : null;
    const deeper = stackOf(nested, tab);
    if (deeper) return deeper;
  }
  return null;
}

/**
 * Een adres openen dat van buiten de schermen komt: een tik op een melding. Een tabscherm opent
 * het scherm dat er al ligt; een gewone push legde er een tweede bovenop, met twee keer Blokken.
 */
export function useOpenPath(): (path: string) => void {
  const router = useRouter();
  const container = useNavigationContainerRef();
  return useCallback(
    (path: string) => {
      const options = { withAnchor: true } as const;
      const [pathname, query = ''] = path.split('?');
      const home = pathname === '/';
      if (!home && !isTabRootPath(pathname)) {
        // Met het tabscherm eronder, zodat terug niet uit de tab valt.
        router.push(path as never, options);
        return;
      }
      const stack = stackOf(container.getRootState(), home ? '(home)' : pathname.slice(1));
      if (stack) container.dispatch({ type: 'POP_TO_TOP', target: stack });
      // Een volgnummer, zodat dezelfde melding een tweede keer ook van tabblad wisselt (`useTabParam`).
      const again = /(^|&)tab=/.test(query) && !/(^|&)n=/.test(query) ? `&n=${Date.now()}` : '';
      router.navigate(`${path}${again}` as never, options);
    },
    [router, container],
  );
}

/** De tab waarin het scherm staat dat dit aanroept. */
export function useCurrentTab(): TabName {
  return useContext(TabContext) ?? '(home)';
}

/**
 * De router, maar dan een die binnen je tab blijft.
 *
 * Gebruik deze overal in plaats van `useRouter`. De adressen in de schermen
 * blijven gewoon `/piano` en `` `/evenement/${id}` ``; welke tab daarvoor staat,
 * hoort een knop niet te weten. Een nieuw scherm hoeft enkel in `TAB_ROUTES` te
 * staan.
 */
export function useTabRouter() {
  const router = useRouter();
  const container = useNavigationContainerRef();
  const tab = useCurrentTab();

  return useMemo(() => {
    /**
     * Een adres is een string of een `{ pathname, params }`-paar. Dat tweede is
     * nodig zodra er een querystring bij hoort: geef je die als één string mee,
     * dan komt het vraagteken in het pad terecht en vindt de router niets.
     */
    const resolve = (target: TabTarget): TabTarget => {
      if (typeof target === 'string') return resolveTabHref(target, tab);
      const pathname = resolveTabHref(target.pathname, tab);
      // Een tabblad van een tab openen (`/studies` met `tab: 'cudi'`): met een
      // volgnummer erbij, zodat dezelfde opdracht een tweede keer ook werkt nadat
      // je daar zelf van tabblad wisselde. Zonder zag `useTabParam` twee keer
      // "cudi" en deed het niets; zie daar.
      const params =
        target.params && 'tab' in target.params && !('n' in target.params) && isTabRootPath(pathname)
          ? { ...target.params, n: String(Date.now()) }
          : target.params;
      return { ...target, pathname, params };
    };

    /**
     * `withAnchor`: komt het scherm in een stack die nog niet bestaat, dan ligt
     * het tabscherm eronder (`unstable_settings.anchor` in elke tablayout).
     * Zonder dat bouwt expo-router 58 een stack met enkel het doelscherm, en dan
     * verliet "terug" de tab in plaats van naar het tabscherm te gaan.
     */
    const options = { withAnchor: true } as const;
    return {
      ...router,
      push: (target: TabTarget) => {
        // Op het web (app.vtk.be) kan een pagina van vtk.be niet in de app: een
        // onderdeel van de admin, een stap op cudi of het feedbackformulier opent
        // in een nieuw tabblad, en meteen, want een popup na een wachttijd houdt de
        // browser tegen.
        if (Platform.OS === 'web' && typeof target !== 'string' && target.pathname === '/web') {
          const url = target.params?.url;
          if (typeof url === 'string') window.open(url, '_blank', 'noopener');
          return;
        }
        const resolved = resolve(target);
        const pathname = (typeof resolved === 'string' ? resolved : resolved.pathname).split('?')[0];
        // Een tabscherm: naar het scherm dat er al ligt. Stond er nog iets op die stapel, dan legde
        // een push er een tweede bovenop (december 2026), zonder terugknop en met twee keer Blokken.
        if (isTabRootPath(pathname) && pathname === PREFIX[tab]) {
          router.dismissTo(resolved as never, options);
          return;
        }
        if (isTabRootPath(pathname)) {
          const stack = stackOf(container.getRootState(), pathname.slice(1));
          if (stack) container.dispatch({ type: 'POP_TO_TOP', target: stack });
        }
        router.push(resolved as never, options);
      },
      replace: (target: TabTarget) => router.replace(resolve(target) as never, options),
      navigate: (target: TabTarget) => router.navigate(resolve(target) as never, options),
    };
  }, [router, container, tab]);
}

/** Zolang duurt het inschuiven van het scherm; een blad dat vroeger opent, laat iOS vallen. */
export const AFTER_PUSH_MS = 450;

/** Waar een knop naartoe wijst: een pad, of een pad met parameters. */
export type TabTarget = string | { pathname: string; params?: Record<string, unknown> };
