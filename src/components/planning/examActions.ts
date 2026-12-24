import { Alert } from 'react-native';

import type { AppPlanningExam } from '../../api/contract';
import { t } from '../../i18n';
import type { BlokView } from '../../planning/blok';
import { forgetExamNote } from '../../planning/examNotes';
import { setExamParts } from '../../planning/examParts';
import { shortDay } from '../../planning/grid';
import type { PlanningHandle } from '../../planning/usePlanning';

/** Een examen weghalen, na een vraag; op de dag, in het blad van het vak en in het examenblad. */
export function confirmDeleteExam(exam: AppPlanningExam, view: BlokView, handle: PlanningHandle, onDone?: () => void): void {
  const course = view.examCourse(exam.subject);
  const name = course?.label ?? exam.subjectLabel;
  const last = !view.exams.some((other) => other.id !== exam.id && other.subject === exam.subject);
  const loose =
    last && course && course.parts.length > 0
      ? t(' De vakken die erin zaten, staan daarna weer apart.', ' The courses in it will be separate again.')
      : '';
  Alert.alert(
    t('Examen verwijderen?', 'Remove exam?'),
    t(
      `${name} op ${shortDay(exam.date)} gaat uit je blokkalender. Je taken voor dit vak blijven staan.${loose}`,
      `${name} on ${shortDay(exam.date)} will be removed from your exam calendar. Your tasks for this course stay.${loose}`,
    ),
    [
      { text: t('Behouden', 'Keep'), style: 'cancel' },
      {
        text: t('Verwijderen', 'Remove'),
        style: 'destructive',
        onPress: () =>
          void handle.run({ op: 'deleteExam', id: exam.id }).then((ok) => {
            if (!ok) return;
            forgetExamNote(exam, view.exams);
            if (last) setExamParts({ key: exam.subject, label: exam.subjectLabel }, []);
            onDone?.();
          }),
      },
    ],
  );
}
