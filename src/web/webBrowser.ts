/**
 * `expo-web-browser` in de webversie (app.vtk.be). Metro zet dit in de plaats van
 * het pakket wanneer er voor het web gebundeld wordt (`metro.config.js`).
 *
 * Het pakket zelf opent op het web een klein popupvenster van 500 bij 650, en dat
 * is op een laptop vreemd voor een gewone link. Hier wordt het een nieuw tabblad.
 */
export async function openBrowserAsync(url: string): Promise<{ type: 'opened' }> {
  window.open(url, '_blank', 'noopener');
  return { type: 'opened' };
}

export function dismissBrowser(): void {}

export function maybeCompleteAuthSession(): { type: 'failed'; message: string } {
  return { type: 'failed', message: 'Niet in de webversie' };
}
