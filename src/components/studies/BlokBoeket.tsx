import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppStudyKeepsake } from '../../api/contract';
import { POT, bouquetOf, potOf, type PlacedFlower } from '../../blokken/boeket';
import { IS_EN, t } from '../../i18n';
import { COLORS, FONTS, PIXEL, TYPE } from '../../theme/tokens';
import { FLOWER_NAMES } from './BlokBezoek';


const HEADS: number[] = [
  require('../../../assets/blokken/bloem-0.png'),
  require('../../../assets/blokken/bloem-1.png'),
  require('../../../assets/blokken/bloem-2.png'),
  require('../../../assets/blokken/bloem-3.png'),
  require('../../../assets/blokken/bloem-4.png'),
  require('../../../assets/blokken/bloem-5.png'),
  require('../../../assets/blokken/bloem-6.png'),
  require('../../../assets/blokken/bloem-7.png'),
  require('../../../assets/blokken/bloem-8.png'),
  require('../../../assets/blokken/bloem-9.png'),
  require('../../../assets/blokken/bloem-10.png'),
  require('../../../assets/blokken/bloem-11.png'),
  require('../../../assets/blokken/bloem-12.png'),
  require('../../../assets/blokken/bloem-13.png'),
  require('../../../assets/blokken/bloem-14.png'),
  require('../../../assets/blokken/bloem-15.png'),
];
const PAPER: { back: number; front: number }[] = [
  { back: require('../../../assets/blokken/boeket-achter-0.png'), front: require('../../../assets/blokken/boeket-voor-0.png') },
  { back: require('../../../assets/blokken/boeket-achter-1.png'), front: require('../../../assets/blokken/boeket-voor-1.png') },
  { back: require('../../../assets/blokken/boeket-achter-2.png'), front: require('../../../assets/blokken/boeket-voor-2.png') },
];
const POTS: number[] = [
  require('../../../assets/blokken/pot-0.png'),
  require('../../../assets/blokken/pot-1.png'),
  require('../../../assets/blokken/pot-2.png'),
  require('../../../assets/blokken/pot-3.png'),
];
const STEMS: number[] = [
  require('../../../assets/blokken/pot-stelen-1.png'),
  require('../../../assets/blokken/pot-stelen-2.png'),
  require('../../../assets/blokken/pot-stelen-3.png'),
  require('../../../assets/blokken/pot-stelen-4.png'),
  require('../../../assets/blokken/pot-stelen-5.png'),
  require('../../../assets/blokken/pot-stelen-6.png'),
  require('../../../assets/blokken/pot-stelen-7.png'),
  require('../../../assets/blokken/pot-stelen-8.png'),
];


export const DAY = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'Europe/Brussels', day: 'numeric', month: 'long' });

export const flowersText = (count: number) => (count === 1 ? t('1 bloem', '1 flower') : t(`${count} bloemen`, `${count} flowers`));

const nameOf = (note: AppStudyKeepsake) => FLOWER_NAMES[note.flower ?? 0] ?? FLOWER_NAMES[0];
/** "Marie, 14 januari": van wie een bloem komt. */
const giver = (note: AppStudyKeepsake) => `${note.from.name}, ${DAY.format(new Date(note.createdAt))}`;

/** Zo breed kan het naamkaartje worden; het blijft binnen het boeket. */
const TAG = 190;

/** Alle bloemen van een blok in papier; een tik op een bloem zegt van wie ze komt. */
export function BouquetView({
  flowers,
  width,
  picked,
  onPick,
}: {
  flowers: AppStudyKeepsake[];
  width: number;
  picked: string | null;
  onPick: (id: string | null) => void;
}) {
  const bouquet = bouquetOf(flowers);
  const scale = width / bouquet.w;
  const chosen = bouquet.flowers.find((flower) => flower.item.id === picked);
  return (
    <View style={{ width, height: bouquet.h * scale }}>
      <Image source={PAPER[bouquet.size].back} contentFit="fill" style={StyleSheet.absoluteFill} />
      {bouquet.flowers.map((flower) => (
        <Pressable
          key={flower.item.id}
          accessibilityRole="button"
          accessibilityLabel={t(`${nameOf(flower.item)} van ${giver(flower.item)}`, `${nameOf(flower.item)} from ${giver(flower.item)}`)}
          onPress={() => onPick(flower.item.id === picked ? null : flower.item.id)}
          style={[styles.at, box(flower, scale), flower.item.id === picked && styles.picked]}
        >
          <Image source={HEADS[flower.kind]} contentFit="fill" style={styles.fill} />
        </Pressable>
      ))}
      {/* Het papier ligt voor de bloemen, maar vangt geen tik op. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image source={PAPER[bouquet.size].front} contentFit="fill" style={styles.fill} />
      </View>
      {chosen ? (
        <View
          pointerEvents="none"
          style={[
            styles.tag,
            {
              left: Math.min(width - TAG, Math.max(0, (chosen.x + chosen.w / 2) * scale - TAG / 2)),
              top: (chosen.y + chosen.h) * scale + 6,
            },
          ]}
        >
          <Text style={styles.tagText} numberOfLines={1}>
            {giver(chosen.item)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Een potje met de nieuwste bloemen van één persoon. */
export function PotView({ flowers, seed, width }: { flowers: AppStudyKeepsake[]; seed: string; width: number }) {
  const { pot, flowers: placed } = potOf(flowers, seed);
  const scale = width / POT.w;
  if (placed.length === 0) return null;
  return (
    <View style={{ width, height: POT.h * scale }}>
      <Image source={STEMS[placed.length - 1]} contentFit="fill" style={StyleSheet.absoluteFill} />
      {placed.map((flower) => (
        <Image key={flower.item.id} source={HEADS[flower.kind]} contentFit="fill" style={[styles.at, box(flower, scale)]} />
      ))}
      <Image source={POTS[pot]} contentFit="fill" style={StyleSheet.absoluteFill} />
    </View>
  );
}

const box = (flower: PlacedFlower<unknown>, scale: number) => ({
  left: flower.x * scale,
  top: flower.y * scale,
  width: flower.w * scale,
  height: flower.h * scale,
});

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  fill: { flex: 1 },
  picked: { transform: [{ scale: 1.25 }], zIndex: 2 },
  tag: { position: 'absolute', width: TAG, alignItems: 'center', zIndex: 3 },
  tagText: {
    ...TYPE.small,
    fontFamily: FONTS.semibold,
    color: COLORS.onDark,
    backgroundColor: PIXEL.navy,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    overflow: 'hidden',
  },
});
