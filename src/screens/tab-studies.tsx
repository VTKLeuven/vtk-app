import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { BlokkenView } from '../components/studies/BlokkenView';
import { BurgieclanView } from '../components/studies/BurgieclanView';
import { CudiView } from '../components/studies/CudiView';
import { TabPager } from '../components/TabPager';
import { STUDIES_TABS, type StudiesTab, type StudiesTabs } from '../components/studies/tabs';
import { useApp } from '../state/app';
import { useTabParam } from '../useTabParam';
import { useTrackView } from '../usage';
import { t } from '../i18n';

/**
 * Studies: alles rond je vakken, in drie tabbladen in de kop.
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
 * Een tabblad verdwijnt niet wanneer de koppeling ontbreekt; het zegt het. Een
 * pil die er de ene keer wel en de andere keer niet staat, leert niemand vinden.
 */
export default function StudiesScreen() {
  const params = useLocalSearchParams<{ tab?: string; n?: string; open?: string }>();
  const { bootstrap, viewer } = useApp();
  const [tab, setTab] = useState<StudiesTab>(() =>
    (STUDIES_TABS as readonly string[]).includes(params.tab ?? '') ? (params.tab as StudiesTab) : 'blokken',
  );
  useTabParam<StudiesTab>(params.tab, STUDIES_TABS, setTab, params.n);
  useTrackView(`studies:${tab}`);

  const abilities = bootstrap?.abilities;
  const tabs: StudiesTabs = {
    value: tab,
    onChange: setTab,
    // Burgieclan heeft geen ronde knop, en Blokken enkel met een groep.
    keepRight: viewer !== null,
    options: [
      { value: 'blokken', label: t('Blokken', 'Studying') },
      { value: 'cudi', label: t('Cursusdienst', 'Course shop') },
      { value: 'burgieclan', label: 'Burgieclan' },
    ],
  };

  // De tabbladen liggen naast elkaar; opzij vegen wisselt ook. Zie `TabPager`.
  return (
    <TabPager
      value={tab}
      options={STUDIES_TABS}
      onChange={setTab}
      renderPage={(page) => {
        // Elk tabblad toont de pil van het open tabblad: zo staat de kop stil tijdens een
        // veeg, en verspringt de pil pas wanneer de nieuwe pagina op haar plaats staat.
        return page === 'cudi' ? (
          <CudiView tabs={tabs} linked={abilities?.cudi !== false} />
        ) : page === 'burgieclan' ? (
          <BurgieclanView tabs={tabs} linked={abilities?.burgieclan !== false} />
        ) : (
          <BlokkenView tabs={tabs} openSettings={params.open === 'instellingen' ? params.n : undefined} />
        );
      }}
    />
  );
}
