import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { fetchStudyKeepsakes } from '../api/endpoints';
import type { AppStudyKeepsake } from '../api/contract';
import { messageFor, useResource } from '../api/useResource';
import { bouquetsOf, giversOf } from '../blokken/boeket';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { FLOWER_NAMES, FlowerTile } from '../components/studies/BlokBezoek';
import { BouquetView, DAY, PotView, flowersText } from '../components/studies/BlokBoeket';
import { PeriodStepper } from '../components/studies/BlokPeriode';
import { TapName } from '../components/studies/TapName';
import { Card, Empty, ErrorState, Loading, StaleNotice } from '../components/ui';
import { t } from '../i18n';
import { useScreenSize } from '../layout';
import { COLORS, FONTS, PIXEL, SPACING, TYPE } from '../theme/tokens';

type View_ = 'boeket' | 'potjes';
const VIEWS: { value: View_; label: string }[] = [
  { value: 'boeket', label: t('Boeket', 'Bouquet') },
  { value: 'potjes', label: t('Per persoon', 'Per person') },
];

/**
 * Alle bloemen die je kreeg (29 december 2026, de tegenhanger van het plakboek; 2B en 2C uit
 * https://claude.ai/artifact/AVSwND5KzToAVpHu7XeJPN): per blok een boeket in papier, waar een tik
 * op een bloem zegt van wie ze komt, of per persoon een potje op een schap.
 */
export default function BoeketScreen() {
  const { width } = useScreenSize();
  const [view, setView] = useState<View_>('boeket');
  const resource = useResource('studeren-bewaard', fetchStudyKeepsakes);
  const notes = resource.data?.notes ?? null;
  const some = notes?.some((note) => note.kind === 'bloem') ?? false;
  return (
    <HeadScroll
      head={<YellowHead title={t('Je boeket', 'Your bouquet')} back tabs={{ value: view, options: VIEWS, onChange: setView }} />}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      {!notes ? (
        resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Je bloemen ophalen', 'Loading your flowers')} />
        )
      ) : !some ? (
        <Empty title={t('Nog geen bloemen', 'No flowers yet')} />
      ) : view === 'boeket' ? (
        <Bouquets notes={notes} width={Math.min(width - SPACING.lg * 2, 460)} />
      ) : (
        <Shelves notes={notes} width={Math.min(width, 640) - SPACING.lg * 2} />
      )}
    </HeadScroll>
  );
}

function Bouquets({ notes, width }: { notes: AppStudyKeepsake[]; width: number }) {
  const groups = bouquetsOf(notes);
  const [back, setBack] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const group = groups[Math.min(back, groups.length - 1)];
  return (
    <>
      {groups.length > 1 ? (
        <PeriodStepper
          title={group.label}
          line={flowersText(group.flowers.length)}
          hasOlder={back < groups.length - 1}
          back={back}
          onBack={(next) => {
            setBack(next);
            setPicked(null);
          }}
        />
      ) : (
        <Text style={styles.period}>{group.label}</Text>
      )}
      <Pressable accessible={false} onPress={() => setPicked(null)} style={styles.bouquet}>
        <BouquetView flowers={group.flowers} width={width - SPACING.md * 2} picked={picked} onPick={setPicked} />
      </Pressable>
    </>
  );
}

const PER_SHELF = 3;

function Shelves({ notes, width }: { notes: AppStudyKeepsake[]; width: number }) {
  const givers = giversOf(notes);
  const [open, setOpen] = useState<string | null>(null);
  const pot = (width - SPACING.md * 2) / PER_SHELF;
  const shelves = Array.from({ length: Math.ceil(givers.length / PER_SHELF) }, (_, row) => givers.slice(row * PER_SHELF, (row + 1) * PER_SHELF));
  return (
    <View style={styles.shelves}>
      {shelves.map((row) => {
        const chosen = row.find((giver) => giver.key === open);
        return (
          <View key={row[0].key}>
            <View style={styles.pots}>
              {row.map((giver) => (
                <Pressable
                  key={giver.key}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: giver.key === open }}
                  accessibilityLabel={`${giver.label}, ${flowersText(giver.flowers.length)}`}
                  onPress={() => setOpen(giver.key === open ? null : giver.key)}
                  style={{ width: pot }}
                >
                  <PotView flowers={giver.flowers} seed={giver.key} width={Math.min(pot, 132)} />
                </Pressable>
              ))}
            </View>
            <View style={styles.plank} />
            <View style={styles.pots}>
              {row.map((giver) => (
                <View key={giver.key} style={[styles.label, { width: pot }]}>
                  <Text style={styles.name} numberOfLines={1}>
                    {giver.label}
                  </Text>
                  <Text style={styles.count}>{flowersText(giver.flowers.length)}</Text>
                </View>
              ))}
            </View>
            {chosen ? <Given flowers={chosen.flowers} /> : null}
          </View>
        );
      })}
    </View>
  );
}

/** Elke bloem van één persoon, met de dag waarop je ze kreeg. */
function Given({ flowers }: { flowers: AppStudyKeepsake[] }) {
  const from = flowers[0].from;
  return (
    <Card style={styles.given}>
      <Text style={styles.title}>
        <TapName name={from.name} fullName={from.fullName} />
      </Text>
      {flowers.slice(0, 40).map((note) => (
        <View key={note.id} style={styles.row}>
          <FlowerTile flower={note.flower ?? 0} size={36} />
          <Text style={styles.flower}>{FLOWER_NAMES[note.flower ?? 0] ?? FLOWER_NAMES[0]}</Text>
          <Text style={styles.hint}>{DAY.format(new Date(note.createdAt))}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.md },
  period: { fontFamily: FONTS.semibold, fontSize: 18, color: COLORS.strong, textAlign: 'center' },
  bouquet: { alignItems: 'center', borderRadius: 26, padding: SPACING.md, paddingTop: SPACING.lg, backgroundColor: PIXEL.tiles.rose },
  shelves: { gap: SPACING.lg, borderRadius: 26, paddingVertical: SPACING.lg, backgroundColor: PIXEL.tiles.sand },
  pots: { flexDirection: 'row', paddingHorizontal: SPACING.md },
  // De plank: het blad in het licht, en de rand eronder in de schaduw.
  plank: { height: 14, backgroundColor: '#9A6B47', borderBottomWidth: 6, borderBottomColor: PIXEL.wood },
  label: { alignItems: 'center', paddingTop: SPACING.sm, paddingHorizontal: 4 },
  // Op het hout en het zand: donker, ook in het donkere thema.
  name: { fontFamily: FONTS.semibold, fontSize: 15, color: PIXEL.navy },
  count: { ...TYPE.small, color: PIXEL.slate2 },
  given: { marginHorizontal: SPACING.md, marginTop: SPACING.md, gap: SPACING.sm },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  flower: { ...TYPE.body, flex: 1, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
});
