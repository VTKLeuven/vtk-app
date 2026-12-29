import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import type { AppStudyWall } from '../../api/contract';
import { PLASTER, useWallUri } from '../../blokken/muur';
import { formatSpan } from '../../format';
import { t } from '../../i18n';

/** Hoeveel studeren er nog nodig is voor de volgende pixel. */
export const nextPixelText = (wall: AppStudyWall) =>
  t(`Studeer nog ${formatSpan(Math.max(60, wall.nextIn))} voor een nieuwe.`, `Study another ${formatSpan(Math.max(60, wall.nextIn))} for a new one.`);

/** De muur van voren, op de gegeven breedte. */
export function WallImage({ wall, width, children }: { wall: AppStudyWall; width: number; children?: React.ReactNode }) {
  const uri = useWallUri(wall);
  return (
    <View style={[styles.wall, { width, height: (width * wall.height) / wall.width }]}>
      {uri ? <Image source={{ uri }} contentFit="fill" style={StyleSheet.absoluteFill} /> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wall: { borderRadius: 10, overflow: 'hidden', backgroundColor: PLASTER },
});
