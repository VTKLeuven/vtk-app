import { Image } from 'expo-image';
import {
  BookMarked,
  Camera,
  Gamepad2,
  HandHeart,
  Library,
  MapPin,
  Music,
  Newspaper,
  Sandwich,
  TrainFront,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { QUICK_DEFAULT, QUICK_KEYS, setQuickLinks, useQuickLinks, type QuickKey } from '../homeLayout';
import { PixelSprite } from '../pixel/PixelSprite';
import { unitSprite } from '../pixel/trains';
import { COLORS, FONTS, PIXEL, SPACING, TYPE, type PixelTile } from '../theme/tokens';
import { ArrangeSheet } from './ArrangeSheet';
import { CARD_SHADOW, HomeSection } from './HomeSection';
import { THEOKOT_CARD_PHOTO, THEOKOT_CARD_POSITION } from './TaskCard';
import { t } from '../i18n';

type Tile = {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Een foto bovenaan; zonder staat het icoon op een pastel tegel. */
  photo?: number;
  photoPosition?: 'top' | { top: string; left: string };
  tile?: PixelTile;
};

/**
 * Wat onder "Snel naar" kan staan: de dingen zonder eigen tab die vaak gebruikt
 * worden, als de kaarten van "Wat we doen" op de homepage. Welke en in welke
 * volgorde kies je zelf (december 2026, `src/homeLayout.ts`); standaard zijn het
 * er zes, met het Theokot en de trein erbij.
 *
 * De cursusdienst opent het tabblad Cudi onder Studies: sinds november 2026 staat
 * cudi in de app zelf en hoort er geen browser meer aan te pas te komen.
 */
const TILES: Record<QuickKey, Tile> = {
  shiften: { label: t('Shiften', 'Shifts'), to: '/shiften', icon: HandHeart, photo: require('../../assets/snel/shiften.jpg') },
  fotos: { label: t("Foto's", 'Photos'), to: '/albums', icon: Camera, photo: require('../../assets/snel/sport.jpg') },
  // De foto van Media is de kaft van het nieuwste Bakske (zie `QuickLinks`); dit is de terugval.
  media: { label: 'Media', to: '/media', icon: Newspaper, photo: require('../../assets/snel/sport.jpg') },
  cursusdienst: {
    label: t('Cursusdienst', 'Course shop'),
    to: '/studies?tab=cudi',
    icon: BookMarked,
    photo: require('../../assets/snel/cursusdienst.jpg'),
  },
  theokot: {
    label: 'Theokot',
    to: '/broodjes',
    icon: Sandwich,
    photo: THEOKOT_CARD_PHOTO,
    photoPosition: THEOKOT_CARD_POSITION,
  },
  treinen: { label: t('Trein en bus', 'Train and bus'), to: '/treinen', icon: TrainFront, tile: 'sky' },
  alma: { label: 'Alma', to: '/alma', icon: UtensilsCrossed, tile: 'peach' },
  lokalen: { label: t('Lokalen', 'Rooms'), to: '/lokalen', icon: MapPin, tile: 'mint' },
  bib: { label: t('Bibliotheken', 'Libraries'), to: '/bib', icon: Library, tile: 'lilac' },
  piano: { label: 'Piano', to: '/piano', icon: Music, tile: 'yellow' },
  spelen: { label: t('Spelen', 'Games'), to: '/spelen', icon: Gamepad2, tile: 'mint' },
};

/** Wat je onder "Snel naar" koos, als naam, icoon en adres: voor de zijbalk op een breed scherm. */
export function useQuickItems(): { key: QuickKey; label: string; icon: LucideIcon; to: string }[] {
  return useQuickLinks().map((key) => ({ key, label: TILES[key].label, icon: TILES[key].icon, to: TILES[key].to }));
}

const item = (key: QuickKey) => ({ key, label: TILES[key].label, icon: TILES[key].icon });

/** Een korte Desiro, zoals in de samenstelling van een trein. */
const DESIRO_LEFT = unitSprite({ type: 'AM08', length: 0, first: false, cab: 'left', panto: true });
const DESIRO_RIGHT = unitSprite({ type: 'AM08', length: 0, first: true, cab: 'right', panto: false });

export function QuickLinks({
  onOpen,
  mediaCover,
}: {
  onOpen: (route: string) => void;
  /** De kaft van het nieuwste Bakske, als foto bij Media. */
  mediaCover?: string | null;
}) {
  const keys = useQuickLinks();
  const [arranging, setArranging] = useState(false);
  const { fontScale } = useWindowDimensions();

  return (
    <HomeSection
      title={t('Snel naar', 'Quick links')}
      link={{
        label: t('Aanpassen', 'Edit'),
        accessibilityLabel: t('Snel naar aanpassen', 'Edit quick links'),
        onPress: () => setArranging(true),
      }}
    >
      <View style={styles.grid}>
        {keys.map((key) => {
          const tile = TILES[key];
          const photo = key === 'media' && mediaCover ? { uri: mediaCover } : tile.photo;
          const Icon = tile.icon;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={tile.label}
              onPress={() => onOpen(tile.to)}
              style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
            >
              {photo ? (
                <Image
                  cachePolicy="memory-disk"
                  source={photo}
                  style={styles.photo}
                  contentFit="cover"
                  contentPosition={tile.photoPosition ?? 'top'}
                />
              ) : key === 'treinen' ? (
                <View style={[styles.photo, styles.pastel, { backgroundColor: PIXEL.tiles[tile.tile ?? 'sky'] }]}>
                  <View style={styles.train}>
                    <PixelSprite sprite={DESIRO_LEFT} size={62} />
                    <PixelSprite sprite={DESIRO_RIGHT} size={62} />
                  </View>
                  <View style={styles.rail} />
                </View>
              ) : (
                <View style={[styles.photo, styles.pastel, { backgroundColor: PIXEL.tiles[tile.tile ?? 'yellow'] }]}>
                  <Icon color={PIXEL.ink} size={34} />
                </View>
              )}
              <View style={[styles.body, { height: 10 + Math.ceil(LABEL_LINE * fontScale) + 8 + SPACING.md }]}>
                <View style={styles.title}>
                  <Text style={styles.label} numberOfLines={1}>
                    {tile.label}
                  </Text>
                </View>
                <Text style={styles.ontdek}>{t('Ontdek', 'Discover')}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <QuickLinksSheet visible={arranging} onClose={() => setArranging(false)} />
    </HomeSection>
  );
}

/** Het blad om de tegels te kiezen: vanaf Home en vanaf Instellingen. */
export function QuickLinksSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const keys = useQuickLinks();
  return (
    <ArrangeSheet
      visible={visible}
      title={t('Snel naar', 'Quick links')}
      hint={t('Kies welke tegels er staan en in welke volgorde.', 'Choose which tiles show and in what order.')}
      items={keys.map(item)}
      hidden={QUICK_KEYS.filter((key) => !keys.includes(key)).map(item)}
      onChange={setQuickLinks}
      onReset={() => setQuickLinks(QUICK_DEFAULT)}
      onClose={onClose}
    />
  );
}

/** De regelhoogte van de naam op een tegel, voor de vaste hoogte van de regel eronder. */
const LABEL_LINE = 18;

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
  tile: {
    width: '47.8%',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    overflow: 'hidden',
    ...CARD_SHADOW,
  },
  pressed: { opacity: 0.85 },
  photo: { width: '100%', aspectRatio: 16 / 9, backgroundColor: COLORS.paper2 },
  pastel: { alignItems: 'center', justifyContent: 'center' },
  train: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 10 },
  rail: { alignSelf: 'stretch', height: 2, backgroundColor: PIXEL.slate, opacity: 0.5 },
  body: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    alignContent: 'flex-start',
    justifyContent: 'space-between',
    columnGap: SPACING.sm,
    // Past "Ontdek" niet naast een lange naam, dan schuift het naar een tweede regel die
    // buiten de vaste hoogte valt: de naam blijft heel en elke tegel even hoog.
    rowGap: 40,
    overflow: 'hidden',
    paddingHorizontal: SPACING.md,
    paddingTop: 10,
    paddingBottom: SPACING.md,
  },
  title: {
    flexShrink: 1,
    paddingBottom: 5,
    borderBottomWidth: 3,
    borderBottomColor: COLORS.yellow,
  },
  label: { fontFamily: FONTS.semibold, fontSize: 14, lineHeight: LABEL_LINE, color: COLORS.ink },
  ontdek: { ...TYPE.small, fontSize: 12, color: COLORS.muted },
});
