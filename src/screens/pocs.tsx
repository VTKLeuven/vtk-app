import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { Mail } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppPocPerson } from '../api/contract';
import { fetchPocs } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { GlassScroll } from '../components/head';
import { Card, Empty, ErrorState, Loading } from '../components/ui';
import { useApp } from '../state/app';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Alle POC's.
 *
 * Het mailadres is dat van de POC als geheel en niet van één vertegenwoordiger;
 * zo staat het op de site, en dat is met reden: een student mailt de commissie,
 * niet de persoon die toevallig bovenaan staat.
 *
 * In Glas (eind november 2026) een witte kaart per POC; op een tablet staan de
 * vertegenwoordigers in twee of drie kolommen.
 */
export default function PocsScreen() {
  const { locale } = useApp();
  const layout = useLayout();
  const resource = useResource('pocs', () => fetchPocs(locale), locale);

  const title = "POC's";
  const subtitle = t('De permanente onderwijscommissies en wie er voor jou in zit', 'The permanent education committees and who represents you in them');

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (!resource.data) {
    return (
      <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
        {resource.loading ? (
          <Loading label={t("POC's ophalen", 'Loading POCs')} />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  return (
    <GlassScroll title={title} subtitle={subtitle} contentContainerStyle={styles.content}>
      {resource.data.length === 0 ? (
        <Empty flush title={t("Geen POC's", 'No POCs')} hint={t('Er staat nog niets ingevuld.', 'Nothing has been filled in yet.')} />
      ) : null}

      {resource.data.map((poc) => (
        <Card key={poc.id}>
          <Text style={styles.name}>{poc.name}</Text>
          {poc.email ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={t(`Mail ${poc.name}`, `Email ${poc.name}`)}
              onPress={() => void Linking.openURL(`mailto:${poc.email}`)}
              hitSlop={6}
              style={({ pressed }) => [styles.mail, pressed && styles.pressed]}
            >
              <Mail color={COLORS.strong} size={15} />
              <Text style={styles.mailText}>{poc.email}</Text>
            </Pressable>
          ) : null}
          <People people={poc.people} columns={layout.columns} />
        </Card>
      ))}
    </GlassScroll>
  );
}

/**
 * De vertegenwoordigers van een POC, in rijen van `columns` naast elkaar (één op
 * een telefoon, twee of drie op een tablet). Een onvolle laatste rij wordt
 * opgevuld, zodat elke kolom even breed blijft.
 */
function People({ people, columns }: { people: AppPocPerson[]; columns: number }) {
  const rows: AppPocPerson[][] = [];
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
  pressed: { opacity: 0.7 },
  name: { ...TYPE.title3, color: COLORS.ink },
  mail: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, alignSelf: 'flex-start' },
  mailText: { ...TYPE.subhead, fontFamily: FONTS.medium, color: COLORS.strong, textDecorationLine: 'underline' },
  people: { gap: SPACING.md, marginTop: SPACING.sm },
  peopleRow: { flexDirection: 'row', gap: SPACING.lg },
  person: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  personText: { flex: 1 },
  personName: { ...TYPE.bodyText, color: COLORS.ink },
  hint: { ...TYPE.footnote, color: COLORS.muted },
  // Zonder foto een leeg rondje op een navy waas.
  avatar: { width: 44, height: 44, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
});
