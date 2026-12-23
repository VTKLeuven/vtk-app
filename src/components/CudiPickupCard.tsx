import { CalendarClock } from 'lucide-react-native';

import { fetchCudiTimeslots } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { formatDayShort, formatTime } from '../format';
import { t } from '../i18n';
import { dayKeyOf, todayKey } from '../monthGrid';
import { useTabRouter } from '../navigation';
import { addDays } from '../planning/grid';
import { useApp } from '../state/app';
import { useKeepFresh } from '../useKeepFresh';
import { LinkCard } from './TaskCard';

/** Vanaf dan staat je tijdslot onder "Voor jou". */
const SOON_MS = 24 * 60 * 60 * 1000;

/**
 * Je afhaaluur bij de cursusdienst, onder "Voor jou" op Home vanaf een dag ervoor tot het voorbij is
 * (december 2026). Tot dan zag je het enkel als je de tegel van de cursusdienst openklapte, en wie
 * niet komt opdagen, staat bij cudi als niet opgedaagd. Dezelfde cache als het scherm Tijdslot.
 */
export function CudiPickupCard() {
  const router = useTabRouter();
  const { locale, viewer } = useApp();
  const resource = useResource(
    'cudi-tijdsloten',
    () => fetchCudiTimeslots(locale),
    `${locale}:${viewer?.id ?? 'anon'}`,
    viewer !== null,
  );
  useKeepFresh(resource.reload);

  const now = Date.now();
  const data = resource.data;
  const next = data?.enabled
    ? [...data.mine]
        .sort((a, b) => Date.parse(a.start) - Date.parse(b.start))
        .find((slot) => Date.parse(slot.end) > now && Date.parse(slot.start) - now <= SOON_MS)
    : undefined;
  if (!next) return null;

  const today = todayKey();
  const key = dayKeyOf(next.start);
  const day = key === today ? t('Vandaag', 'Today') : key === addDays(today, 1) ? t('Morgen', 'Tomorrow') : formatDayShort(next.start, locale);
  return (
    <LinkCard
      title={t('Je cursussen afhalen', 'Collect your course books')}
      detail={t(
        `${day} van ${formatTime(next.start, locale)} tot ${formatTime(next.end, locale)}, bij de cursusdienst.`,
        `${day} from ${formatTime(next.start, locale)} to ${formatTime(next.end, locale)}, at the course shop.`,
      )}
      icon={CalendarClock}
      external={false}
      onPress={() => router.push('/cudi-tijdsloten')}
    />
  );
}
