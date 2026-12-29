import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { RefreshControl, StyleSheet } from 'react-native';

import { buildingName } from '../blokken/buildings';
import { themeToday } from '../blokken/kerst';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { NoteRow, sharedGroupId } from '../components/studies/BlokBezoek';
import { PERIODS } from '../components/studies/BlokPeriode';
import { MyBirdsCard } from '../components/studies/BlokVogels';
import { Builds, MyIslandSection, removeNote, useMyIsland, type MyIslandView } from '../components/studies/MijnEiland';
import { CardList, SectionHeading } from '../components/ui';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { COLORS, SPACING } from '../theme/tokens';

/**
 * Je eiland (29 december 2026), achter het eiland op Mijn Leuven: welke rare vogel je bent, wie er op bezoek
 * kwam, en wat je bouwde. Het opent op de periode die daar open stond.
 */
export default function MijnEilandScreen() {
  const params = useLocalSearchParams<{ periode?: string; terug?: string }>();
  const router = useTabRouter();
  const [view, setView] = useState<MyIslandView>(() => ({
    period: PERIODS.find((entry) => entry.value === params.periode)?.value ?? 'week',
    back: Math.max(0, Number.parseInt(params.terug ?? '0', 10) || 0),
  }));
  const mine = useMyIsland(view);
  const { city, overview, resource, reloadAll } = mine;

  const opened = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (opened.current) reloadAll();
      opened.current = true;
    }, [reloadAll]),
  );

  return (
    <HeadScroll
      head={<YellowHead title={t('Je eiland', 'Your island')} back />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={resource.refreshing}
          tintColor={COLORS.strong}
          onRefresh={() => {
            void resource.refresh();
            void mine.you.reload();
          }}
        />
      }
    >
      <MyIslandSection mine={mine} view={view} onView={setView} />
      {city && view.back === 0 && overview ? <MyBirdsCard overview={overview} /> : null}
      {city?.notes && city.notes.length > 0 ? (
        <>
          <SectionHeading>{t('Op bezoek geweest', 'Visitors')}</SectionHeading>
          <CardList>
            {city.notes.map((note) => {
              const groupId = sharedGroupId(overview, note.from.userId);
              const built = city.builds.find((build) => build.id === note.buildId);
              return (
                <NoteRow
                  key={note.id}
                  note={note}
                  building={built ? buildingName(built.building) : null}
                  onVisit={groupId ? () => router.push(`/bezoek/${note.from.userId}?groep=${encodeURIComponent(groupId)}`) : undefined}
                  onRemove={note.removable ? () => removeNote(note, () => void resource.reload()) : undefined}
                />
              );
            })}
          </CardList>
        </>
      ) : null}
      {city && city.builds.length > 0 ? (
        <>
          <SectionHeading>{t('Wat je bouwde', 'What you built')}</SectionHeading>
          <Builds key={`${view.period}:${view.back}`} city={city} theme={themeToday(overview?.theme)} />
        </>
      ) : null}
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
});
