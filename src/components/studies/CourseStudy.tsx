import { GalleryHorizontalEnd, PencilLine, Timer } from 'lucide-react-native';

import type { AppBurgieclanCourse } from '../../api/contract';
import { fetchPlanning, fetchStudyStats } from '../../api/endpoints';
import { useResource } from '../../api/useResource';
import { setNextStudy } from '../../blokken/next';
import { shortTime } from '../../exams';
import { decksFor, dueCards, useDecks } from '../../flashcards';
import { formatSpan } from '../../format';
import { t } from '../../i18n';
import { useTabRouter } from '../../navigation';
import { buildBlok, dayDistance } from '../../planning/blok';
import { shortDay } from '../../planning/grid';
import { nowInLeuven } from '../../planning/now';
import { useApp } from '../../state/app';
import { SettingRow } from '../SettingRow';
import { CardList } from '../ui';
import { useKeepFresh } from '../../useKeepFresh';

/** Zoals de site een vak in Samen blokken bewaart: op zijn naam, hoogstens zestig tekens. */
const nameOf = (name: string) => name.trim().toLowerCase().slice(0, 60);

/**
 * Bovenaan een vak van Burgieclan: beginnen blokken aan dit vak, en je examen als je dat
 * invulde. Wie een document zoekt, is bijna altijd aan dat vak bezig; voordien moest je
 * terug naar Blokken en het vak daar nog eens kiezen. Een tik op het examen opent het vak
 * in je blokkalender. Lukt het ophalen niet, dan staat er gewoon minder.
 */
export function CourseStudy({ course }: { course: AppBurgieclanCourse }) {
  const router = useTabRouter();
  const { locale, viewer, bootstrap } = useApp();
  const planned = viewer !== null && bootstrap?.abilities?.planning === true;
  const planningResource = useResource('planning', () => fetchPlanning(locale), locale, planned);
  const statsResource = useResource('studeren-statistieken', () => fetchStudyStats('jaar', 0), 'jaar:0', viewer !== null);
  // Terug van de blokkalender of van een sessie: je examen, je taken of je tijd kunnen anders zijn.
  useKeepFresh(planningResource.reload, statsResource.reload);
  const planning = planningResource.data;
  const stats = statsResource.data;
  const { decks } = useDecks();
  if (!viewer) return null;

  const { date: today } = nowInLeuven();
  const view = planning?.block ? buildBlok({ ...planning, today }) : null;
  // Op naam enkel wat je zelf intikte: twee vakken in de catalogus kunnen hetzelfde heten.
  const mine =
    view?.course(`course:${course.id}`) ??
    view?.courses.find((item) => item.key.startsWith('name:') && nameOf(item.label) === nameOf(course.name)) ??
    null;
  const exam = mine?.exam && mine.exam.date >= today ? mine.exam : null;
  const open = mine ? mine.tasks - mine.done : 0;

  // De naam uit je planning, want die koos je ook in Samen blokken.
  const label = mine?.label ?? course.name;
  const cards = decksFor(decks, label).reduce((sum, deck) => sum + dueCards(deck, today).length, 0);

  const names = new Set([nameOf(course.name), ...(mine ? [nameOf(mine.label)] : [])]);
  const seconds = (stats?.subjects ?? []).reduce((sum, entry) => (entry.name && names.has(nameOf(entry.name)) ? sum + entry.seconds : sum), 0);

  return (
    <CardList inset={0}>
      <SettingRow
        key="blokken"
        icon={Timer}
        label={t('Blokken aan dit vak', 'Study this course')}
        hint={seconds >= 60 ? t(`${formatSpan(seconds)} gestudeerd dit academiejaar`, `${formatSpan(seconds)} studied this academic year`) : undefined}
        onPress={() => {
          setNextStudy({ subject: mine?.label ?? course.name, task: null });
          router.push({ pathname: '/studies', params: { tab: 'blokken' } });
        }}
      />
      {mine && (exam || open > 0) ? (
        <SettingRow
          key="examen"
          icon={PencilLine}
          label={
            exam
              ? t(`Examen ${shortDay(exam.date)}${exam.time ? ` om ${shortTime(exam.time)}` : ''}`, `Exam ${shortDay(exam.date)}${exam.time ? ` at ${shortTime(exam.time)}` : ''}`)
              : t('In je blokkalender', 'In your exam calendar')
          }
          hint={[
            exam ? dayDistance(exam.date, today) : null,
            open > 0 ? (open === 1 ? t('1 taak open', '1 task to do') : t(`${open} taken open`, `${open} tasks to do`)) : null,
          ]
            .filter(Boolean)
            .join(', ')}
          onPress={() => router.push({ pathname: '/kalender', params: { tab: 'planning', blok: '1', vak: mine.key, n: String(Date.now()) } })}
        />
      ) : null}
      <SettingRow
        key="flashcards"
        icon={GalleryHorizontalEnd}
        label="Flashcards"
        hint={cards > 0 ? t(`${cards} voor vandaag`, `${cards} for today`) : undefined}
        onPress={() => router.push({ pathname: '/flashcards', params: { vak: label } })}
      />
    </CardList>
  );
}
