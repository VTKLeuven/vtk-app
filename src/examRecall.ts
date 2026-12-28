import { ApiError } from './api/client';
import {
  looksLikeExamQuestion,
  STUDY_EXAM_RECALL_QUESTIONS,
  type AppStudyExamRecallAsk,
  type AppStudyExamRecallErrorCode,
} from './api/contract';
import { messageFor } from './api/useResource';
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
const dismissKey = (examId: string) => `examenvragen.weg.${examId}`;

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

export function isDismissed(examId: string): boolean {
  return getPref(dismissKey(examId)) !== null;
}

export function dismissRecall(exam: AppStudyExamRecallAsk): void {
  setPref(dismissKey(exam.id), '1');
}

/** Wat er echt in staat, en welke velden nog te kort zijn om iemand anders iets te zeggen. */
export function checkQuestions(questions: string[]): { filled: string[]; short: number[] } {
  return {
    filled: questions.map((text) => text.trim()).filter((text) => text !== ''),
    short: questions.flatMap((text, index) => (text.trim() !== '' && !looksLikeExamQuestion(text) ? [index] : [])),
  };
}

const PROBLEMS: Record<AppStudyExamRecallErrorCode, string> = {
  NOT_FOUND: t('Dit examen staat niet meer in je planning.', 'This exam is no longer in your planning.'),
  EARLY: t('Je examen is nog bezig. Kom daarna terug.', 'Your exam is still going. Come back afterwards.'),
  CLOSED: t('Dit examen is te lang geleden.', 'This exam was too long ago.'),
  NO_COURSE: t('Dit vak staat niet op Burgieclan. Kies een ander.', 'This course is not on Burgieclan. Choose another one.'),
  NO_QUESTION: t('Er zit iets bij dat geen vraag lijkt. Schrijf ze wat voller uit.', 'Something in there does not look like a question. Write it out a bit more.'),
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
