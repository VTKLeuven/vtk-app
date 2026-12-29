import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { AppStudyWall } from '../../api/contract';
import { PLASTER, useWallUri } from '../../blokken/muur';
import { formatSpan } from '../../format';
import { IS_EN, t } from '../../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Button, CardButton } from '../ui';

const DATE = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'Europe/Brussels', day: 'numeric', month: 'long' });

/** "3 min geleden", "2 uur geleden", en vanaf een dag de datum. */
function ago(at: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(at)) / 60_000);
  if (minutes < 1) return t('net', 'just now');
  if (minutes < 60) return t(`${minutes} min geleden`, `${minutes} min ago`);
  if (minutes < 24 * 60) return t(`${Math.floor(minutes / 60)} uur geleden`, `${Math.floor(minutes / 60)} h ago`);
  return DATE.format(new Date(at));
}

export const pixelsText = (left: number) =>
  left === 1 ? t('Je mag nog 1 pixel zetten', 'You can still place 1 pixel') : t(`Je mag nog ${left} pixels zetten`, `You can still place ${left} pixels`);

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

/** De muur op het scherm van de groep: wat er staat, hoeveel jij er nog mag zetten, en wie er het laatst was. */
export function WallCard({ wall, onOpen }: { wall: AppStudyWall; onOpen: () => void }) {
  const [width, setWidth] = useState(0);
  const [now] = useState(Date.now);
  return (
    <CardButton onPress={onOpen} accessibilityLabel={t(`Jullie muur. ${pixelsText(wall.left)}`, `Your wall. ${pixelsText(wall.left)}`)}>
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? <WallImage wall={wall} width={width} /> : <View style={{ aspectRatio: wall.width / wall.height }} />}
      </View>
      <View style={styles.row}>
        <View style={styles.text}>
          <Text style={styles.title}>{wall.left > 0 ? pixelsText(wall.left) : nextPixelText(wall)}</Text>
          {wall.last ? (
            <Text style={styles.hint}>
              {/* De kaart opent de muur, dus staat de volledige naam er meteen. */}
              {t(
                `${wall.last.fullName ?? wall.last.name} tekende als laatste, ${ago(wall.last.at, now)}`,
                `${wall.last.fullName ?? wall.last.name} drew last, ${ago(wall.last.at, now)}`,
              )}
            </Text>
          ) : null}
        </View>
        {wall.left > 0 ? <Button label={t('Teken', 'Draw')} onPress={onOpen} /> : null}
      </View>
    </CardButton>
  );
}

const styles = StyleSheet.create({
  wall: { borderRadius: 10, overflow: 'hidden', backgroundColor: PLASTER },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginTop: SPACING.md },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
});
