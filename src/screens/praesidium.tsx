import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { AppPerson } from '../api/contract';
import { fetchPraesidium } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { GlassScroll } from '../components/head';
import { ChipRow } from '../components/SegmentedControl';
import { Card, Empty, ErrorState, Loading } from '../components/ui';
import { useApp } from '../state/app';
import { useLayout } from '../theme/layout';
import { COLORS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/** Hoeveel jaren los in de rij staan; de rest zit erachter. */
const YEARS_IN_BAR = 5;

/** De keuze achter de laatste vijf jaren, die de oudere jaren toont. */
const OLDER = 'ouder';

/**
 * Het praesidium, per werkingsjaar.
 *
 * De jarenrij toont de laatste vijf jaren; oudere jaren zitten achter "Oudere
 * jaren". Dat is dezelfde afweging als op de site: de historiek gaat twintig jaar
 * terug, en die allemaal tonen maakt van een rij keuzes een tweede navigatie.
 *
 * In Glas (eind november 2026) staan de jaren als chips onder de titel; gekozen
 * is navy, niet langer geel. Per post een witte kaart met de mensen erin; op een
 * tablet staan die mensen in twee of drie kolommen.
 */
export default function PraesidiumScreen() {
  const { locale } = useApp();
  const layout = useLayout();
  const [year, setYear] = useState<number | null>(null);
  const [showAll, setShowAll] = useState(false);

  const resource = useResource(
    'praesidium',
    () => fetchPraesidium(locale, year ?? undefined),
    `${locale}:${year ?? ''}`,
  );

  const title = 'Praesidium';
  const kicker = t('De ploeg', 'The team');

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (!resource.data) {
    return (
      <GlassScroll title={title} kicker={kicker} contentContainerStyle={styles.content}>
        {resource.loading ? (
          <Loading label={t('Praesidium ophalen', 'Loading praesidium')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const data = resource.data;
  const visibleYears = showAll ? data.years : data.years.slice(0, YEARS_IN_BAR);
  const options = [
    ...visibleYears.map((option) => ({
      value: String(option),
      label: `${option}-${String(option + 1).slice(2)}`,
      accessibilityLabel: t(`Werkingsjaar ${option}-${option + 1}`, `Academic year ${option}-${option + 1}`),
    })),
    ...(!showAll && data.years.length > YEARS_IN_BAR ? [{ value: OLDER, label: t('Oudere jaren', 'Older years') }] : []),
  ];

  return (
    <GlassScroll
      title={title}
      kicker={kicker}
      subtitle={t(`Werkingsjaar ${data.year}-${data.year + 1}`, `Academic year ${data.year}-${data.year + 1}`)}
      headChildren={
        <ChipRow
          accessibilityLabel={t('Werkingsjaar', 'Academic year')}
          value={String(data.year)}
          onChange={(next) => {
            if (next === OLDER) setShowAll(true);
            else setYear(Number(next));
          }}
          options={options}
        />
      }
      contentContainerStyle={styles.content}
    >
      {data.groups.length === 0 ? (
        <Empty
          flush
          title={t('Geen gegevens', 'No data')}
          hint={t(`Voor ${data.year}-${data.year + 1} staat er nog niemand ingevuld.`, `Nobody has been filled in for ${data.year}-${data.year + 1} yet.`)}
        />
      ) : null}

      {data.groups.map((group) => (
        <Card key={group.slug}>
          <Text style={styles.groupName}>{group.name}</Text>
          {group.description ? <Text style={styles.hint}>{group.description}</Text> : null}
          <People people={group.people} columns={layout.columns} />
        </Card>
      ))}
    </GlassScroll>
  );
}

/**
 * De mensen van een post, in rijen van `columns` naast elkaar (één op een
 * telefoon, twee of drie op een tablet). Een onvolle laatste rij wordt
 * opgevuld, zodat elke kolom even breed blijft.
 */
function People({ people, columns }: { people: AppPerson[]; columns: number }) {
  const rows: AppPerson[][] = [];
  for (let start = 0; start < people.length; start += columns) rows.push(people.slice(start, start + columns));
  return (
    <View style={styles.people}>
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.peopleRow}>
          {row.map((person, index) => (
            <View key={`${person.name}-${index}`} style={styles.person}>
              {person.avatarUrl ? (
                <Image cachePolicy="memory-disk" source={{ uri: person.avatarUrl }} style={styles.avatar} contentFit="cover" />
              ) : (
                <View style={styles.avatar} />
              )}
              <View style={styles.personText}>
                <Text style={styles.personName}>{person.name}</Text>
                {person.role ? <Text style={styles.hint}>{person.role}</Text> : null}
              </View>
            </View>
          ))}
          {Array.from({ length: columns - row.length }, (_, index) => (
            <View key={`leeg-${index}`} style={styles.person} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.md },
  groupName: { ...TYPE.title3, color: COLORS.ink },
  people: { gap: SPACING.md, marginTop: SPACING.sm },
  peopleRow: { flexDirection: 'row', gap: SPACING.lg },
  person: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  personText: { flex: 1 },
  personName: { ...TYPE.bodyText, color: COLORS.ink },
  // Zonder foto een leeg rondje op een navy waas.
  avatar: { width: 44, height: 44, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  hint: { ...TYPE.footnote, color: COLORS.muted },
});
