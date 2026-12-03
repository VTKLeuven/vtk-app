/**
 * Welke adressen op de site een eigen scherm in de app hebben.
 *
 * Dit bestaat om één reden: het CMS kent de app niet. In de navigatie van de
 * website staat "Piano reserveren" als menu-item met `/piano` als bestemming, en
 * "Praesidium" met `/praesidium`. Zonder deze tabel zou de app die in een browser
 * openen terwijl er twee tikken verderop een echt scherm staat, en zou hetzelfde
 * ding twee keer in de app zitten.
 *
 * De tabel is de vertaling, niet de waarheid: de structuur blijft van het CMS
 * komen. Publiceert iemand een nieuwe pagina, dan verschijnt ze vanzelf; komt er
 * ooit een native scherm bij, dan komt er hier één regel bij.
 */

/** Pad op de site -> route in de app. */
const NATIVE_ROUTES: Record<string, string> = {
  '/kalender': '/kalender',
  '/theokot': '/broodjes',
  '/shop': '/broodjes',
  '/shift': '/shiften',
  '/piano': '/piano',
  '/praesidium': '/praesidium',
  '/werkgroepen': '/werkgroepen',
  '/pocs': '/pocs',
  '/tickets': '/tickets',
  '/media': '/media',
  // `/fotos` is op de site een omleiding naar `/media`; in de app staan de foto's
  // sinds november 2026 op een eigen scherm, en daar hoort dit adres.
  '/fotos': '/albums',
  // De webscanner. Wie de app heeft, hoort niet in een browser te belanden voor
  // iets waar hier een scherm voor bestaat.
  '/scan': '/deur',
  // De admin. Het CMS of een aankondiging die naar /admin wijst, komt op Beheer
  // uit; wie er geen rechten voor heeft, krijgt daar de melding van de server.
  '/admin': '/beheer',
  // Spelen heeft geen pagina op de site; een link in een aankondiging opent het hier.
  '/spelen': '/spelen',
};

/**
 * Adressen op cudi.vtk.be met een eigen scherm: de winkel is Studies ›
 * Cursusdienst. Tweedehands, printen en subsidies blijven bewust op cudi.
 */
const CUDI_ROUTES: Record<string, string> = {
  '': '/studies?tab=cudi',
  '/vtk': '/studies?tab=cudi',
  '/vtk/shop': '/studies?tab=cudi',
};

/**
 * De app-route voor een pad op de site, of `null` wanneer er geen eigen scherm
 * is. Een volledige URL naar een andere site geeft `null`: die hoort in een
 * browser, hoe het pad er ook uitziet. Behalve de winkel van cudi, die in de app
 * zelf zit.
 */
export function nativeRouteFor(href: string): string | null {
  const cudi = /^https?:\/\/cudi\.vtk\.be(\/[^?#]*)?/i.exec(href);
  if (cudi) return CUDI_ROUTES[(cudi[1] ?? '').replace(/\/+$/, '')] ?? null;
  if (/^https?:\/\//i.test(href)) return null;
  const path = href.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return NATIVE_ROUTES[path] ?? null;
}

/**
 * Of een pad een contentpagina onder een categorie is (`/info/faq` onder `info`),
 * en zo ja welke slug. Die krijgen het native pagina-scherm.
 *
 * Een pad dat niet aan die vorm voldoet (`/piano`, `/kalender`) is een menu-item
 * naar iets anders; dat loopt langs `nativeRouteFor` of anders langs de browser.
 */
export function pageSlugFor(href: string, tabSlug: string): string | null {
  const prefix = `/${tabSlug}/`;
  if (!href.startsWith(prefix)) return null;
  const slug = href.slice(prefix.length).split('?')[0];
  return slug && !slug.includes('/') ? slug : null;
}
