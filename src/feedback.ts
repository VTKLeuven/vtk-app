import type { AppLocale } from './api/contract';

/** Het feedbackformulier van de app op Dopl (`?embed=1` laat zijn eigen kop weg). */
const FEEDBACK_FORM = 'https://dopl.vtk.be/f/app-app-feedback';

/** Het formulier in je taal, met je naam en e-mail al ingevuld als je ingelogd bent. */
export function feedbackUrl(locale: AppLocale, viewer: { name: string; email: string } | null): string {
  const params = new URLSearchParams({ embed: '1', lang: locale });
  if (viewer?.email) params.set('email', viewer.email);
  if (viewer?.name) params.set('name', viewer.name);
  return `${FEEDBACK_FORM}?${params.toString()}`;
}
