import { Image, type ImageStyle } from 'expo-image';
import type { StyleProp } from 'react-native';

import type { AppGameKey } from '../../../api/contract';
import { WORLDS } from '../../../theme/tokens';

export type CoverKey = AppGameKey | 'quiz' | 'almadle';

/**
 * De omslag van een spel: hetzelfde voorwerp als in het spel zelf, als beeld van 900 op 780.
 * `scripts/spel/proef/omslagen.cjs` neemt het uit het spel; een lijst van vijftig live tekeningen
 * zou het scrollen haperig maken.
 */
const COVERS: Record<CoverKey, number> = {
  rekenen: require('../../../../assets/spel/rekenen.webp'),
  eenheden: require('../../../../assets/spel/eenheden.webp'),
  poorten: require('../../../../assets/spel/poorten.webp'),
  binair: require('../../../../assets/spel/binair.webp'),
  elementen: require('../../../../assets/spel/elementen.webp'),
  grafiek: require('../../../../assets/spel/grafiek.webp'),
  tandwielen: require('../../../../assets/spel/tandwielen.webp'),
  hefboom: require('../../../../assets/spel/hefboom.webp'),
  kraan: require('../../../../assets/spel/kraan.webp'),
  sorteerband: require('../../../../assets/spel/sorteerband.webp'),
  schatten: require('../../../../assets/spel/schatten.webp'),
  relais: require('../../../../assets/spel/relais.webp'),
  leidingen: require('../../../../assets/spel/leidingen.webp'),
  zekeringen: require('../../../../assets/spel/zekeringen.webp'),
  magazijn: require('../../../../assets/spel/magazijn.webp'),
  netwerk: require('../../../../assets/spel/netwerk.webp'),
  afgeleiden: require('../../../../assets/spel/afgeleiden.webp'),
  matrix: require('../../../../assets/spel/matrix.webp'),
  complex: require('../../../../assets/spel/complex.webp'),
  reeksen: require('../../../../assets/spel/reeksen.webp'),
  reacties: require('../../../../assets/spel/reacties.webp'),
  katrol: require('../../../../assets/spel/katrol.webp'),
  draaien: require('../../../../assets/spel/draaien.webp'),
  geheugen: require('../../../../assets/spel/geheugen.webp'),
  blijde: require('../../../../assets/spel/blijde.webp'),
  binairo: require('../../../../assets/spel/binairo.webp'),
  laser: require('../../../../assets/spel/laser.webp'),
  robot: require('../../../../assets/spel/robot.webp'),
  si: require('../../../../assets/spel/si.webp'),
  stopwatch: require('../../../../assets/spel/stopwatch.webp'),
  robotica: require('../../../../assets/spel/robotica.webp'),
  douane: require('../../../../assets/spel/douane.webp'),
  puzzelstuk: require('../../../../assets/spel/puzzelstuk.webp'),
  vlaggenverf: require('../../../../assets/spel/vlaggenverf.webp'),
  rij: require('../../../../assets/spel/rij.webp'),
  zever: require('../../../../assets/spel/zever.webp'),
  pintje: require('../../../../assets/spel/pintje.webp'),
  pixelvlag: require('../../../../assets/spel/pixelvlag.webp'),
  duim: require('../../../../assets/spel/duim.webp'),
  ver: require('../../../../assets/spel/ver.webp'),
  lift: require('../../../../assets/spel/lift.webp'),
  lief: require('../../../../assets/spel/lief.webp'),
  boor: require('../../../../assets/spel/boor.webp'),
  stadland: require('../../../../assets/spel/stadland.webp'),
  top10: require('../../../../assets/spel/top10.webp'),
  kliekjes: require('../../../../assets/spel/kliekjes.webp'),
  kroegen: require('../../../../assets/spel/kroegen.webp'),
  delen: require('../../../../assets/spel/delen.webp'),
  wipper: require('../../../../assets/spel/wipper.webp'),
  vinger: require('../../../../assets/spel/vinger.webp'),
  quiz: require('../../../../assets/spel/quiz.webp'),
  almadle: require('../../../../assets/spel/almadle.webp'),
};

/** Breedte gedeeld door hoogte van een omslag. */
export const COVER_RATIO = 900 / 780;

export function Cover({ game, style }: { game: CoverKey; style?: StyleProp<ImageStyle> }) {
  return <Image source={COVERS[game]} style={[{ backgroundColor: WORLDS[game].bg }, style]} contentFit="cover" accessible={false} />;
}
