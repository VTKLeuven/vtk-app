import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { SegmentedControl } from '../components/SegmentedControl';
import { BlokkenView } from '../components/studies/BlokkenView';
import { BurgieclanView } from '../components/studies/BurgieclanView';
import { CudiView } from '../components/studies/CudiView';
import { STUDIES_TABS, type StudiesTab } from '../components/studies/tabs';
import { useApp } from '../state/app';
import { useLayout } from '../theme/layout';
import { useTabParam } from '../useTabParam';
import { useTrackView } from '../usage';
import { t } from '../i18n';

/**
 * "Cursusdienst" in het vet op 15 pt is 97 pt breed. Een segment is een derde van
 * de kop min de marges, en dat is pas vanaf een scherm van zo'n 384 pt genoeg.
 */
const REGULAR_FROM = 384;

/**
 * Studies: alles rond je vakken, in drie tabbladen onder de grote titel.
 *
 * - **Blokken** is samen blokken, zoals de tab vroeger heette (Studeren).
 * - **Cudi** is de cursusdienst, cudi.vtk.be: je cursussen reserveren, zien wat er
 *   klaarligt en tot wanneer, en de uren van deze week.
 * - **Burgieclan** zijn de documenten van je vakken: samenvattingen, examens,
 *   oplossingen.
 *
 * Cudi en Burgieclan zijn aparte sites met een eigen login. De app logt daar
 * niet in: vtk.be spreekt namens jou met allebei (ondertekend, zie
 * `lib/cudi/client.ts` en `lib/burgieclan/client.ts` op de site), zodat je hier
 * met je VTK-account alles ziet zonder tweede aanmelding. Daarom zien ze eruit
 * als de rest van de app en niet als een website in een kader: het zijn gewone
 * schermen op gewone gegevens. Wat bewust op hun eigen site blijft (uploaden en
 * stemmen op Burgieclan, je vakken aanduiden en tweedehands op cudi), opent daar.
 *
 * In Glas (eind november 2026) zijn de tabbladen een segmented control onder de
 * titel. Elk tabblad is een eigen scherm met zijn eigen knoppen in de balk en
 * zijn eigen verversing; het segment wordt hier gemaakt, zodat het in alle drie
 * hetzelfde is. Op een smalle telefoon (een iPhone SE of mini, veel Androids van
 * 360 pt) is het het kleine segment, anders stond er "Cursusdie...".
 *
 * Een tabblad verdwijnt niet wanneer de koppeling ontbreekt; het zegt het. Een
 * segment dat er de ene keer wel en de andere keer niet staat, leert niemand vinden.
 */
export default function StudiesScreen() {
  const params = useLocalSearchParams<{ tab?: string; n?: string }>();
  const { bootstrap } = useApp();
  const layout = useLayout();
  const [tab, setTab] = useState<StudiesTab>(() =>
    (STUDIES_TABS as readonly string[]).includes(params.tab ?? '') ? (params.tab as StudiesTab) : 'blokken',
  );
  useTabParam<StudiesTab>(params.tab, STUDIES_TABS, setTab, params.n);
  useTrackView(`studies:${tab}`);

  const abilities = bootstrap?.abilities;
  const segments = (
    <SegmentedControl<StudiesTab>
      accessibilityLabel={t('Tabbladen van Studies', 'Studies tabs')}
      size={layout.width >= REGULAR_FROM * Math.min(layout.fontScale, 1.4) ? 'regular' : 'small'}
      value={tab}
      onChange={setTab}
      segments={[
        { value: 'blokken', label: t('Blokken', 'Studying') },
        { value: 'cudi', label: t('Cursusdienst', 'Course shop') },
        { value: 'burgieclan', label: 'Burgieclan' },
      ]}
    />
  );

  if (tab === 'cudi') return <CudiView segments={segments} linked={abilities?.cudi !== false} />;
  if (tab === 'burgieclan') return <BurgieclanView segments={segments} linked={abilities?.burgieclan !== false} />;
  return <BlokkenView segments={segments} />;
}
