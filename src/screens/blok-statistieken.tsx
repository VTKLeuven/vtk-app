import { comparison, mainBars } from '../blokken/stats';
import { MainChart } from '../components/studies/BlokGrafiek';
import { StatsScreen } from '../components/studies/StatsPeriode';
import { StatsTiles } from '../components/studies/StatsTegels';
import { t } from '../i18n';

/**
 * Statistieken: je studeertijd van een dag, week, maand of jaar, met de rest achter zes tegels (`statistiek/[deel]`).
 * Eén pagina, achter de tegel op Mijn Leuven en achter je eigen poppetje in een groep. Een groepsgenoot ziet een deel
 * hiervan (`studiegenoot/[id]`), zoals in YeolPumTa.
 *
 * Zet hier geen kaart meer bij: tot 29 december 2026 stond alles onder elkaar, vier schermen lang, en vond de gebruiker
 * dat onoverzichtelijk. Een nieuw cijfer hoort achter een tegel.
 */
export default function BlokStatistiekenScreen() {
  return (
    <StatsScreen title={t('Statistieken', 'Statistics')} showTotal empty={({ stats, overview }) => <StatsTiles stats={stats} overview={overview} />}>
      {({ stats, overview }) => (
        <>
          <MainChart
            bars={mainBars(stats, overview)}
            goalSeconds={(stats.period === 'week' || stats.period === 'maand') && overview ? overview.dailyGoalMinutes * 60 : undefined}
            line={comparison(stats)}
          />
          <StatsTiles stats={stats} overview={overview} />
        </>
      )}
    </StatsScreen>
  );
}
