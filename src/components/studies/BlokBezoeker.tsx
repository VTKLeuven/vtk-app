import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import type { AppStudyVisitorFind, AppStudyVisitorKey } from '../../api/contract';
import { visitorSprite, type Look } from '../../blokken/sprites';
import { VISITORS } from '../../blokken/visitors';
import { t } from '../../i18n';
import { COLORS, SPACING, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { Button } from '../ui';
import { Coins, DAY_LOOK } from './blokArt';

/** Een easter egg van het eiland, zo groot als past in een vierkant. `hidden` is enkel de omtrek. */
export function VisitorImage({ visitor, size, look = DAY_LOOK, hidden = false }: { visitor: AppStudyVisitorKey; size: number; look?: Look; hidden?: boolean }) {
  const sprite = visitorSprite(visitor, look);
  const scale = size / Math.max(sprite.w, sprite.h);
  return (
    <View style={[styles.frame, { width: size, height: size }]}>
      <Image
        source={{ uri: sprite.uri }}
        tintColor={hidden ? COLORS.line2 : undefined}
        contentFit="fill"
        style={{ width: sprite.w * scale, height: sprite.h * scale }}
      />
    </View>
  );
}

/** Wie je net aantikte, met een feit en wat het opleverde. */
export function VisitorSheet({ find, onClose }: { find: AppStudyVisitorFind; onClose: () => void }) {
  const info = VISITORS[find.key];
  return (
    <Sheet visible title={info.name} onClose={onClose}>
      <View style={styles.body}>
        <VisitorImage visitor={find.key} size={120} />
        <Text style={styles.fact}>{info.fact}</Text>
        {find.coins > 0 ? (
          <Coins amount={find.coins} prefix="+" />
        ) : (
          <Text style={styles.hint}>{t('Deze vond je vandaag al.', 'You already found this one today.')}</Text>
        )}
        {find.first ? <Text style={styles.hint}>{t('Nieuw in je verzameling.', 'New in your collection.')}</Text> : null}
      </View>
      <Button label={t('Sluiten', 'Close')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'flex-end' },
  body: { alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md },
  fact: { ...TYPE.body, color: COLORS.ink, textAlign: 'center' },
  hint: { ...TYPE.small, color: COLORS.muted },
});
