import { ApiError } from './api/client';
import {
  looksLikeExamQuestion,
  STUDY_EXAM_QUESTION_MAX,
  STUDY_EXAM_RECALL_QUESTIONS,
  type AppStudyExamRecallAsk,
  type AppStudyExamRecallErrorCode,
  type AppStudyExamsSoon,
  type AppLocale,
} from './api/contract';
import { skipExamRecall } from './api/endpoints';
import { cachedResource, messageFor, publishResource } from './api/useResource';
import { t } from './i18n';
import { clearPref, getPref, setPref } from './storage';

/**
 * "Wat vroegen ze?" (december 2026): een uur na je examen vraagt de app welke vragen je nog
 * weet. Hier staat wat het toestel bijhoudt: wat je al typte (`Draft`) en of je de regel op
 * Home wegtikte. Wie wanneer mag insturen en wat het oplevert, beslist de site
 * (`lib/app-api/studyExamRecall.ts`).
 */

export type Draft = {
  /** Een veld per vraag; het laatste is leeg, daar typ je de volgende. */
  questions: string[];
  /** Enkel bij een vak dat je zelf intypte: welk vak het op Burgieclan is. */
  course: { id: number; name: string } | null;
};

const draftKey = (examId: string) => `examenvragen.${examId}`;
/** Met de dag erbij: een examen dat verhuist, is een nieuw examen. En dat het niet lukte, lees je nog wel. */
const dismissKey = (exam: AppStudyExamRecallAsk) => `examenvragen.weg.${exam.id}.${exam.date}${exam.refused ? '.geweigerd' : ''}`;

/** De velden zoals ze op het scherm staan: geen lege ertussen, en een lege op het einde. */
export function withEmptyLast(questions: string[]): string[] {
  const filled = questions.filter((text) => text.trim() !== '');
  return filled.length < STUDY_EXAM_RECALL_QUESTIONS ? [...filled, ''] : filled;
}

export function readDraft(examId: string): Draft {
  try {
    const raw = JSON.parse(getPref(draftKey(examId)) ?? 'null') as Partial<Draft> | null;
    const questions = Array.isArray(raw?.questions) ? raw.questions.filter((text): text is string => typeof text === 'string') : [];
    return { questions: withEmptyLast(questions), course: raw?.course ?? null };
  } catch {
    return { questions: [''], course: null };
  }
}

export function saveDraft(examId: string, draft: Draft): void {
  if (draft.course === null && draft.questions.every((text) => text.trim() === '')) clearPref(draftKey(examId));
  else setPref(draftKey(examId), JSON.stringify(draft));
}

export function clearDraft(examId: string): void {
  clearPref(draftKey(examId));
}

export function isDismissed(exam: AppStudyExamRecallAsk): boolean {
  return getPref(dismissKey(exam)) !== null;
}

/**
 * "Ik weet niets meer", of het kruisje op Home. Op dit toestel meteen; de site weet het zodra het
 * lukt, en dan vragen de melding en Burgieclan het ook niet meer.
 */
export function dismissRecall(exam: AppStudyExamRecallAsk): void {
  setPref(dismissKey(exam), '1');
  skipExamRecall(exam.id).catch(() => undefined);
}

/** Haalt de regel van een examen van Home, zonder op de volgende ophaling te wachten. */
export function dropFromHome(examId: string, locale: AppLocale): void {
  const soon = cachedResource<AppStudyExamsSoon>('studeren-examens', locale);
  if (soon?.recall) publishResource(`studeren-examens:${locale}`, { ...soon, recall: soon.recall.filter((entry) => entry.id !== examId) });
}

/** Hoeveel tekens een vraag te lang is; 0 als ze past. */
export const tooLong = (text: string) => Math.max(0, text.trim().length - STUDY_EXAM_QUESTION_MAX);

/** Wat er echt in staat, en welke velden een ander niets zeggen ("geen idee"). */
export function checkQuestions(questions: string[]): { filled: string[]; empty: number[] } {
  return {
    filled: questions.map((text) => text.trim()).filter((text) => text !== ''),
    empty: questions.flatMap((text, index) => (text.trim() !== '' && !looksLikeExamQuestion(text) ? [index] : [])),
  };
}

/** Na het wachten: het lukte niet, en er komt niets meer. */
export const REFUSED = t('Je vragen konden er op Burgieclan niet meer bij. Jammer, toch bedankt.', 'Your questions could no longer be added on Burgieclan. A pity, but thank you.');

const PROBLEMS: Record<AppStudyExamRecallErrorCode, string> = {
  NOT_FOUND: t('Dit examen staat niet meer in je planning.', 'This exam is no longer in your planning.'),
  EARLY: t('Je examen is nog bezig. Kom daarna terug.', 'Your exam is still going. Come back afterwards.'),
  CLOSED: t('Dit examen is te lang geleden.', 'This exam was too long ago.'),
  NO_COURSE: t('Dit vak staat niet op Burgieclan. Kies een ander.', 'This course is not on Burgieclan. Choose another one.'),
  NO_QUESTION: t('Er zit iets bij dat geen vraag lijkt.', 'Something in there does not look like a question.'),
  TOO_LONG: t('Een van je vragen is te lang. Splits ze in twee.', 'One of your questions is too long. Split it in two.'),
  LOCKED: t('De examenvragen van deze periode zijn op Burgieclan afgesloten.', 'The exam questions of this period are closed on Burgieclan.'),
};

/** Wat er misging, met de geruststelling dat er niets weg is. */
export function recallProblem(error: unknown): string {
  const code = error instanceof ApiError ? (error.code as AppStudyExamRecallErrorCode | undefined) : undefined;
  if (code && PROBLEMS[code]) return PROBLEMS[code];
  const reason =
    error instanceof ApiError && error.status >= 500
      ? t('Dat lukt nu even niet.', 'That does not work right now.')
      : messageFor(error instanceof Error ? error : null);
  return `${reason} ${t('Wat je typte, blijft hier staan.', 'What you typed stays here.')}`;
}
