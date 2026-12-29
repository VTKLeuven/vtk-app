import { useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppStudyKeepsake } from '../api/contract';
import { fetchStudyKeepsakes, removeStudyNote } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { HeadScroll } from '../components/HeadScroll';
import { SlideSheet } from '../components/SlideSheet';
import { YellowHead } from '../components/YellowHead';
import { TapName } from '../components/studies/TapName';
import { DrawingImage } from '../components/studies/blokArt';
import { Button, Empty, ErrorState, Loading, StaleNotice } from '../components/ui';
import { IS_EN, t } from '../i18n';
import { useScreenSize } from '../layout';
import { COLORS, FONTS, PIXEL, SPACING, TYPE } from '../theme/tokens';

type Kind = 'alles' | 'tekening' | 'briefje';
const KINDS: { value: Kind; label: string }[] = [
  { value: 'alles', label: t('Alles', 'All') },
  { value: 'tekening', label: t('Tekeningen', 'Drawings') },
  { value: 'briefje', label: t('Briefjes', 'Notes') },
];

const LOCALE = IS_EN ? 'en-GB' : 'nl-BE';
const MONTH = new Intl.DateTimeFormat(LOCALE, { timeZone: 'Europe/Brussels', month: 'long', year: 'numeric' });
const DAY = new Intl.DateTimeFormat(LOCALE, { timeZone: 'Europe/Brussels', day: 'numeric', month: 'long' });
/** Zoveel staan er in het begin; de rest komt met een knop. */
const PAGE = 60;

const drawingsText = (count: number) => (count === 1 ? t('1 tekening', '1 drawing') : t(`${count} tekeningen`, `${count} drawings`));
const notesText = (count: number) => (count === 1 ? t('1 briefje', '1 note') : t(`${count} briefjes`, `${count} notes`));

/** "14 tekeningen, 9 briefjes", en enkel wat er is. */
export function keepsakeText(notes: AppStudyKeepsake[]): string {
  const drawings = notes.filter((note) => note.kind === 'tekening').length;
  const words = notes.filter((note) => note.kind === 'briefje').length;
  return [drawings > 0 ? drawingsText(drawings) : null, words > 0 ? notesText(words) : null].filter(Boolean).join(', ');
}

/**
 * Je plakboek (29 december 2026, 1A uit https://claude.ai/artifact/AVSwND5KzToAVpHu7XeJPN): elke
 * tekening en elk briefje dat iemand ooit op je eiland achterliet, per maand. Op het eiland zelf
 * verdwijnen ze na een paar dagen; hier blijven ze.
 */
export default function PlakboekScreen() {
  const { width } = useScreenSize();
  const [kind, setKind] = useState<Kind>('alles');
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<AppStudyKeepsake | null>(null);
  const [sheet, setSheet] = useState(false);
  const resource = useResource('studeren-bewaard', fetchStudyKeepsakes);
  const all = resource.data?.notes ?? null;
  const wide = Math.min(width, 720) - SPACING.lg * 2;
  const columns = wide >= 560 ? 3 : 2;
  const column = Math.floor((wide - GAP * (columns - 1)) / columns);

  const notes = useMemo(
    () => (all ?? []).filter((note) => (kind === 'alles' ? note.kind !== 'bloem' : note.kind === kind)),
    [all, kind],
  );
  const months = useMemo(() => {
    const groups = new Map<string, AppStudyKeepsake[]>();
    for (const note of notes.slice(0, shown)) {
      const label = MONTH.format(new Date(note.createdAt));
      groups.set(label, [...(groups.get(label) ?? []), note]);
    }
    return [...groups];
  }, [notes, shown]);

  const show = (note: AppStudyKeepsake) => {
    setOpen(note);
    setSheet(true);
  };

  return (
    <HeadScroll
      head={
        <YellowHead
          title={t('Plakboek', 'Scrapbook')}
          back
          tabs={{
            value: kind,
            options: KINDS,
            onChange: (next) => {
              setKind(next);
              setShown(PAGE);
            },
          }}
        />
      }
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={resource.refreshing} tintColor={COLORS.strong} onRefresh={() => void resource.refresh()} />}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}
      {!all ? (
        resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Je plakboek ophalen', 'Loading your scrapbook')} />
        )
      ) : notes.length === 0 ? (
        <Empty
          title={
            kind === 'tekening' ? t('Nog geen tekeningen', 'No drawings yet') : kind === 'briefje' ? t('Nog geen briefjes', 'No notes yet') : t('Nog niets', 'Nothing yet')
          }
        />
      ) : (
        months.map(([label, items]) => (
          <View key={label} style={styles.month}>
            <View style={styles.monthHead}>
              <Text style={styles.monthName}>{label.charAt(0).toUpperCase() + label.slice(1)}</Text>
              <Text style={styles.hint}>{keepsakeText(items)}</Text>
            </View>
            <View style={styles.columns}>
              {split(items, columns).map((list, index) => (
                <View key={index} style={[styles.column, { width: column }]}>
                  {list.map((note) => (
                    <Pressable key={note.id} accessibilityRole="button" onPress={() => show(note)} style={({ pressed }) => pressed && styles.pressed}>
                      <Leaf note={note} size={column} />
                      <View style={styles.caption}>
                        <Text style={styles.name} numberOfLines={1}>
                          {note.from.name}
                        </Text>
                        <Text style={styles.hint}>{DAY.format(new Date(note.createdAt))}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
          </View>
        ))
      )}
      {notes.length > shown ? <Button variant="ghost" label={t('Toon meer', 'Show more')} onPress={() => setShown((count) => count + PAGE)} /> : null}

      <SlideSheet visible={sheet} onClose={() => setSheet(false)} style={styles.sheet}>
        {open ? (
          <View style={styles.sheetBody}>
            <Leaf note={open} size={Math.min(width - SPACING.xl * 2, 360)} large />
            <Text style={styles.sheetName}>
              <TapName name={open.from.name} fullName={open.from.fullName} />
              {`, ${DAY.format(new Date(open.createdAt))}`}
            </Text>
            <Button
              variant="ghost"
              label={t('Weghalen', 'Remove')}
              onPress={() =>
                remove(open, () => {
                  setSheet(false);
                  void resource.reload();
                })
              }
            />
          </View>
        ) : null}
      </SlideSheet>
    </HeadScroll>
  );
}

/** Een tekening, of een briefje op geel papier. */
function Leaf({ note, size, large = false }: { note: AppStudyKeepsake; size: number; large?: boolean }) {
  if (note.kind === 'tekening' && note.drawing) {
    return (
      <View style={[styles.drawing, { width: size, height: size }]}>
        {/* De tekening ronder af dan ze zelf is, zoals een foto in een boek en niet zoals een avatar. */}
        <DrawingImage drawing={note.drawing} size={size} radius={12} label={t(`Tekening van ${note.from.name}`, `Drawing by ${note.from.name}`)} />
      </View>
    );
  }
  return (
    <View style={[styles.note, { width: size }, large && styles.noteLarge]}>
      <Text style={[styles.noteText, large && styles.noteTextLarge]}>{note.text}</Text>
    </View>
  );
}

/** Over de kolommen verdeeld, telkens in de kortste; een tekening is vierkant, een briefje zo lang als zijn tekst. */
function split(items: AppStudyKeepsake[], columns: number): AppStudyKeepsake[][] {
  const lists = Array.from({ length: columns }, () => ({ height: 0, items: [] as AppStudyKeepsake[] }));
  for (const note of items) {
    const shortest = lists.reduce((best, list) => (list.height < best.height ? list : best));
    shortest.items.push(note);
    shortest.height += note.kind === 'tekening' ? 1.3 : 0.55 + Math.ceil((note.text ?? '').length / 16) * 0.14;
  }
  return lists.map((list) => list.items);
}

function remove(note: AppStudyKeepsake, done: () => void) {
  Alert.alert(
    t('Weghalen', 'Remove'),
    t(`Het is dan voorgoed weg. ${note.from.name} ziet dat niet.`, `It will be gone for good. ${note.from.name} won't see that.`),
    [
      { text: t('Laten staan', 'Keep'), style: 'cancel' },
      {
        text: t('Weghalen', 'Remove'),
        style: 'destructive',
        onPress: () => {
          removeStudyNote(note.id)
            .then(done)
            .catch((error: unknown) => Alert.alert(t('Dat lukte niet', 'That did not work'), messageFor(error instanceof Error ? error : null)));
        },
      },
    ],
  );
}

const GAP = 14;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.xl },
  month: { gap: SPACING.md },
  monthHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: SPACING.md },
  monthName: { fontFamily: FONTS.semibold, fontSize: 20, color: COLORS.strong },
  columns: { flexDirection: 'row', gap: GAP, alignItems: 'flex-start' },
  column: { gap: 18 },
  drawing: { borderRadius: 12, overflow: 'hidden' },
  note: { borderRadius: 10, padding: 14, minHeight: 84, justifyContent: 'center', backgroundColor: PIXEL.tiles.yellow },
  noteLarge: { padding: SPACING.xl, minHeight: 160 },
  noteText: { fontFamily: FONTS.medium, fontSize: 17, lineHeight: 23, color: PIXEL.navy },
  noteTextLarge: { fontSize: 22, lineHeight: 30 },
  caption: { marginTop: 7 },
  name: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  pressed: { opacity: 0.7 },
  sheet: { backgroundColor: COLORS.raised, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  sheetBody: { alignItems: 'center', gap: SPACING.lg, padding: SPACING.xl, paddingBottom: SPACING.xl * 2 },
  sheetName: { fontFamily: FONTS.semibold, fontSize: 17, color: COLORS.ink },
});
