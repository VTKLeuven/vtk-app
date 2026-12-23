import { BookOpenCheck, Library, ListChecks, Newspaper, PencilLine, Sandwich, TrainFront } from 'lucide-react-native';

import { FOR_YOU_KEYS, setForYouShown, useForYouShown, type ForYouKey } from '../homeLayout';
import { t } from '../i18n';
import { ArrangeSheet, type ArrangeItem } from './ArrangeSheet';

/** Hoe de blokken van "Voor jou" heten in het blad om ze te schikken. */
const FOR_YOU_ITEMS: Record<ForYouKey, ArrangeItem<ForYouKey>> = {
  examens: { key: 'examens', label: t('Examens in je groepen', 'Exams in your groups'), icon: PencilLine },
  blok: { key: 'blok', label: t('Vandaag blokken', 'Study today'), icon: BookOpenCheck },
  trein: { key: 'trein', label: t('Trein en bus', 'Train and bus'), icon: TrainFront },
  broodjes: { key: 'broodjes', label: t('Broodjes', 'Sandwiches'), icon: Sandwich },
  taken: { key: 'taken', label: t('Tickets, shiften en andere taken', 'Tickets, shifts and other tasks'), icon: ListChecks },
  bakske: { key: 'bakske', label: t('Het nieuwste Bakske', 'The latest Bakske'), icon: Newspaper },
  bib: { key: 'bib', label: t('Je bibliotheek', 'Your library'), icon: Library },
};

/** Het blad om "Voor jou" te schikken: vanaf Home en vanaf Instellingen. */
export function ForYouSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { shown, hidden } = useForYouShown();
  return (
    <ArrangeSheet
      visible={visible}
      title={t('Voor jou', 'For you')}
      hint={t(
        'Kies wat er staat en in welke volgorde. Wat er op een dag niet is (geen verkoop, geen treinen), valt gewoon weg.',
        'Choose what shows and in what order. What is not there on a given day (no sale, no trains) simply drops out.',
      )}
      items={shown.map((key) => FOR_YOU_ITEMS[key])}
      hidden={hidden.map((key) => FOR_YOU_ITEMS[key])}
      minimum={0}
      onChange={setForYouShown}
      onReset={() => setForYouShown([...FOR_YOU_KEYS])}
      onClose={onClose}
    />
  );
}
