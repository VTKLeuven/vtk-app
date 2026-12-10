/**
 * Hoe een WebView afremt na een veeg: zoals een gewone lijst op iOS
 * (`UIScrollView.DecelerationRate.normal`). Zonder deze waarde krijgt hij op iOS
 * 0 mee en stopt scrollen meteen, alsof het vastklikt.
 *
 * Een getal en niet `'normal'`: enkel de iOS-kant van react-native-webview zet
 * dat woord om in 0.998. Op Android gaat het als tekst naar een eigenschap die
 * een getal verwacht, en dan valt de app om zodra de WebView verschijnt
 * ("java.lang.String cannot be cast to java.lang.Double"). Android doet er
 * verder niets mee.
 */
export const WEBVIEW_DECELERATION = 0.998;

/**
 * Enkel noodzakelijke cookies in elke WebView van de app.
 *
 * vtk.be vraagt bij een eerste bezoek of het (zonder cookies) bezoeken mag tellen
 * met Umami en fouten mag melden aan Sentry. In de app hoort die vraag niet: de
 * app volgt niemand, en App Review vroeg in december 2026 net naar cookies omdat
 * die banner over de login en het betalen hing. Daarom zet de app de keuze van de
 * site zelf op "essential", nog voor de pagina laadt: geen banner, en Umami en
 * Sentry starten niet (zie `lib/cookie-consent.ts` op de site). Altijd, ook als
 * er al een keuze stond: de cookies van de app zijn de hare, niet die van Safari.
 *
 * Enkel op vtk.be, zijn subdomeinen en de server waar de app mee praat; op de
 * login van KU Leuven of de betaalpagina van Mollie zet het niets.
 */
export function essentialCookiesOnly(serverUrl: string): string {
  let server = '';
  try {
    server = new URL(serverUrl).hostname.toLowerCase();
  } catch {
    // Geen geldige server: dan enkel vtk.be.
  }
  return `(function(){try{var h=location.hostname.toLowerCase();if(h==='vtk.be'||/\\.vtk\\.be$/.test(h)||h===${JSON.stringify(server)}){document.cookie='vtk_cookie_consent=essential; Path=/; Max-Age=15552000; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');}}catch(e){}})();true;`;
}
