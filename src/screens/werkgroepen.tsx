import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { AppPerson } from '../api/contract';
import { fetchWerkgroepen } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { GlassScroll } from '../components/head';
import { Prose } from '../components/Prose';
import { ChipRow } from '../components/SegmentedControl';
import { Card, Empty, ErrorState, Loading } from '../components/ui';
import { useApp } from '../state/app';
import { useLayout } from '../theme/layout';
import { COLORS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * De werkgroepen, per werkingsjaar.
 *
 * De beschrijving is Markdown uit het CMS, net als op de site, en gaat dus door
 * `Prose` en niet als platte tekst op het scherm.
 *
 * Een werkgroep zonder leden dit jaar blijft in de lijst staan met een lege
 * ploeg; hij bestaat wel degelijk, en hem verzwijgen laat lijken alsof hij
 * opgeheven is.
 *
 * In Glas (eind november 2026) staan de jaren als chips onder de titel, gekozen
 * in navy. Op een tablet staan de leden van een werkgroep in twee of drie
 * kolommen.
 */
export default function WerkgroepenScreen() {
  const { locale } = useApp();
  const layout = useLayout();
  const [year, setYear] = useState<number | null>(null);
  const resource = useResource(
    'werkgroepen',
    () => fetchWerkgroepen(locale, year ?? undefined),
    `${locale}:${year ?? ''}`,
  );

  const title = t('Werkgroepen', 'Working groups');

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (!resource.data) {
    return (
      <GlassScroll title={title} contentContainerStyle={styles.content}>
        {resource.loading ? (
          <Loading label={t('Werkgroepen ophalen', 'Loading working groups')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const data = resource.data;

  return (
    <GlassScroll
      title={title}
      subtitle={data.year ? t(`Werkingsjaar ${data.year}-${data.year + 1}`, `Academic year ${data.year}-${data.year + 1}`) : undefined}
      headChildren={
        data.years.length > 1 ? (
          <ChipRow
            accessibilityLabel={t('Werkingsjaar', 'Academic year')}
            value={String(data.year ?? '')}
            onChange={(next) => setYear(Number(next))}
            options={data.years.map((option) => ({
              value: String(option),
              label: `${option}-${String(option + 1).slice(2)}`,
              accessibilityLabel: t(`Werkingsjaar ${option}-${option + 1}`, `Academic year ${option}-${option + 1}`),
            }))}
          />
        ) : null
      }
      contentContainerStyle={styles.content}
    >
      {data.groups.length === 0 ? (
        <Empty flush title={t('Geen werkgroepen', 'No working groups')} hint={t('Er staat voor dit jaar niets ingevuld.', 'Nothing has been filled in for this year.')} />
      ) : null}

      {data.groups.map((group) => (
        <Card key={group.slug}>
          {group.imageUrl ? (
            <Image cachePolicy="memory-disk" source={{ uri: group.imageUrl }} style={styles.photo} contentFit="cover" />
          ) : null}
          <Text style={styles.groupName}>{group.name}</Text>
          {group.description ? <Prose>{group.description}</Prose> : null}
          {group.people.length === 0 ? (
            <Text style={styles.hint}>{t('Dit jaar nog niemand ingevuld.', 'Nobody filled in yet this year.')}</Text>
          ) : (
            <People people={group.people} columns={layout.columns} />
          )}
        </Card>
      ))}
    </GlassScroll>
  );
}

/**
 * De leden van een werkgroep, in rijen van `columns` naast elkaar (één op een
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
  photo: { width: '100%', height: 140, borderRadius: RADIUS.sm, backgroundColor: COLORS.paper2 },
  groupName: { ...TYPE.title3, color: COLORS.ink },
  hint: { ...TYPE.footnote, color: COLORS.muted },
  people: { gap: SPACING.md, marginTop: SPACING.sm },
  peopleRow: { flexDirection: 'row', gap: SPACING.lg },
  person: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  personText: { flex: 1 },
  personName: { ...TYPE.bodyText, color: COLORS.ink },
  // Zonder foto een leeg rondje op een navy waas.
  avatar: { width: 44, height: 44, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
});
