import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyNote, AppStudyNoteKind, AppStudyOverview } from '../../api/contract';
import { figureSprite, flowerSprite, type FigureKey } from '../../blokken/sprites';
import { asMember } from '../../exams';
import { t } from '../../i18n';
import { COLORS, FONTS, PIXEL, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import type { IslandFigure } from './BlokEiland';
import { WhoRow } from './WhoRow';
import { DrawingImage } from './blokArt';

/**
 * Op bezoek (december 2026): wat een groepsgenoot op je eiland achterlaat. Een bloem voor
 * je gebouw, een tekening op een muurtje of een briefje aan de deur. Eén per dag van
 * dezelfde persoon; wat het mag en hoelang het blijft, beslist de server
 * (`lib/app-api/studyNotes.ts` op de site).
 */

const DAY = { theme: 'gewoon', night: false };

export const NOTE_TILES: Record<AppStudyNoteKind, string> = {
  bloem: PIXEL.tiles.rose,
  tekening: PIXEL.tiles.lilac,
  briefje: PIXEL.tiles.yellow,
};

export const NOTE_NAMES: Record<AppStudyNoteKind, string> = {
  bloem: t('Bloem', 'Flower'),
  tekening: t('Tekening', 'Drawing'),
  briefje: t('Briefje', 'Note'),
};

/**
 * De zestien bloemen (`STUDY_NOTE_FLOWERS`), in de volgorde van `BLOEMEN` in
 * `scripts/blokken/bezoek.py`. De eerste is de bloem van vroeger.
 */
export const FLOWER_NAMES: string[] = [
  t('Roze bloem', 'Pink flower'),
  t('Rode tulp', 'Red tulip'),
  t('Gele tulp', 'Yellow tulip'),
  t('Zonnebloem', 'Sunflower'),
  t('Madeliefje', 'Daisy'),
  t('Klaproos', 'Poppy'),
  t('Lavendel', 'Lavender'),
  t('Korenbloem', 'Cornflower'),
  t('Roos', 'Rose'),
  t('Narcis', 'Daffodil'),
  t('Viooltje', 'Pansy'),
  t('Lelie', 'Lily'),
  t('Hortensia', 'Hydrangea'),
  t('Pluisbol', 'Dandelion clock'),
  t('Cactus', 'Cactus'),
  t('Orchidee', 'Orchid'),
];

const flowerName = (index: number | null | undefined) => FLOWER_NAMES[index ?? 0] ?? FLOWER_NAMES[0];

/** Een van de zestien bloemen op een pastel tegel. */
export function FlowerTile({ flower, size = 48 }: { flower: number; size?: number }) {
  const sprite = flowerSprite(flower, DAY);
  const fit = (size * 0.7) / Math.max(sprite.w, sprite.h);
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: NOTE_TILES.bloem }]}>
      <Image source={{ uri: sprite.uri }} contentFit="fill" style={{ width: sprite.w * fit, height: sprite.h * fit }} />
    </View>
  );
}

/** Een figuur op een pastel tegel, zoals de spelletjes, zodat ze ook in het donker leest. */
export function FigureTile({ figure, size = 48, tile }: { figure: FigureKey; size?: number; tile: string }) {
  const sprite = figureSprite(figure, DAY);
  const fit = (size * 0.66) / Math.max(sprite.w, sprite.h);
  return (
    <View style={[styles.tile, { width: size, height: size, backgroundColor: tile }]}>
      <Image source={{ uri: sprite.uri }} contentFit="fill" style={{ width: sprite.w * fit, height: sprite.h * fit }} />
    </View>
  );
}

/**
 * Wat er ligt, op het eiland: bij het gebouw waar het voor achtergelaten werd, en staat dat er
 * niet meer op, bij het nieuwste. Een paar bij hetzelfde gebouw staan naast elkaar op de stoep.
 */
export function noteFigures(notes: AppStudyNote[], plotKeys: string[]): IslandFigure[] {
  const newest = plotKeys[plotKeys.length - 1];
  if (!newest) return [];
  const used = new Map<string, number>();
  return notes.map((note) => {
    const plot = note.buildId && plotKeys.includes(note.buildId) ? note.buildId : newest;
    const slot = used.get(plot) ?? 0;
    used.set(plot, slot + 1);
    return { key: `notitie-${note.id}`, plot, figure: note.kind, spot: 'front' as const, slot, flower: note.flower ?? null };
  });
}

/**
 * Een groep waar jij en deze persoon allebei in zitten; daarlangs ga je op bezoek. Een
 * gewone groep eerst, en anders de praesidiumgroep (sinds december 2026).
 */
export function sharedGroupId(overview: AppStudyOverview | null | undefined, userId: string): string | null {
  const shared = (overview?.groups ?? []).filter((entry) => entry.members.some((member) => member.userId === userId));
  return (shared.find((entry) => entry.kind !== 'praesidium') ?? shared[0])?.id ?? null;
}

function what(note: AppStudyNote, building: string | null): string {
  const where = building ? t(` bij ${building}`, ` at ${building}`) : '';
  if (note.kind === 'bloem') {
    const name = flowerName(note.flower);
    return note.flower ? t(`Een ${name.toLowerCase()}${where}.`, `A ${name.toLowerCase()}${where}.`) : t(`Een bloem${where}.`, `A flower${where}.`);
  }
  if (note.kind === 'tekening') return t(`Een tekening op een muurtje${where}.`, `A drawing on a little wall${where}.`);
  return t(`Een briefje${where}.`, `A note${where}.`);
}

/**
 * Eén ding dat iemand achterliet: wie, wat en waar, het briefje zelf als je het mag lezen,
 * en de knoppen die erbij horen. Een tik op de rij toont de volledige naam (`WhoRow`).
 */
export function NoteRow({
  note,
  building,
  fresh = false,
  onVisit,
  onRemove,
}: {
  note: AppStudyNote;
  /** Je zag het nog niet: een geel woordje ernaast. */
  fresh?: boolean;
  building: string | null;
  onVisit?: () => void;
  onRemove?: () => void;
}) {
  const drawing = note.kind === 'tekening' ? note.drawing : null;
  return (
    <View style={styles.note}>
      <WhoRow people={[{ ...note.from, member: asMember(note.from) }]} style={styles.row} inset={INDENT}>
        {note.kind === 'bloem' && note.flower ? (
          <FlowerTile flower={note.flower} />
        ) : (
          <FigureTile figure={note.kind} tile={NOTE_TILES[note.kind]} />
        )}
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, styles.shrink]}>{t(`${note.from.name} was op bezoek`, `${note.from.name} came by`)}</Text>
            {fresh ? <Text style={styles.fresh}>{t('Nieuw', 'New')}</Text> : null}
          </View>
          <Text style={styles.line}>{what(note, building)}</Text>
        </View>
      </WhoRow>
      {note.text || drawing || onVisit || onRemove ? (
        <View style={styles.below}>
          {note.text ? <Text style={styles.quote}>{`"${note.text}"`}</Text> : null}
          {drawing ? (
            <DrawingImage drawing={drawing} size={120} label={t(`Tekening van ${note.from.name}`, `Drawing by ${note.from.name}`)} />
          ) : null}
          {onVisit || onRemove ? (
            <View style={styles.actions}>
              {onVisit ? <Small label={t('Terug op bezoek', 'Visit back')} primary onPress={onVisit} /> : null}
              {onRemove ? <Small label={t('Weghalen', 'Remove')} onPress={onRemove} /> : null}
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Small({ label, primary = false, onPress }: { label: string; primary?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.small, primary ? styles.smallPrimary : styles.smallGhost, pressed && styles.pressed]}
    >
      <Text style={[styles.smallText, primary && styles.smallTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

/** De tegel en de lucht ernaast: hier begint de tekst van een rij. */
const INDENT = 48 + SPACING.md;

const styles = StyleSheet.create({
  tile: { borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  note: { paddingVertical: SPACING.sm, gap: 4 },
  row: { gap: SPACING.md },
  body: { flex: 1, minWidth: 0, gap: 4 },
  below: { gap: 4, paddingLeft: INDENT },
  title: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shrink: { flexShrink: 1 },
  fresh: {
    fontFamily: FONTS.bold,
    fontSize: 12,
    lineHeight: 16,
    color: COLORS.onYellow,
    backgroundColor: COLORS.yellow,
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 1,
  },
  line: { ...TYPE.body, color: COLORS.body },
  quote: {
    ...TYPE.body,
    color: COLORS.ink,
    backgroundColor: COLORS.paper,
    borderRadius: 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginTop: 2,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginTop: SPACING.xs },
  small: { minHeight: 36, paddingHorizontal: 14, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  smallPrimary: { backgroundColor: COLORS.selected },
  smallGhost: { borderWidth: 1, borderColor: COLORS.controlBorder },
  smallText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  smallTextPrimary: { color: COLORS.onSelected },
  pressed: { opacity: 0.6 },
});
