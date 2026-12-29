import { ChevronRight, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { STUDY_RUIN_CART_PRICE, type AppStudyGroupRuins, type AppStudyMemberState, type AppStudyRuin, type AppStudyVisitor } from '../../api/contract';
import { takeRuinCart } from '../../api/endpoints';
import { buildingName, minutesOf } from '../../blokken/buildings';
import { IS_EN, t } from '../../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { Button } from '../ui';
import { shopErrorText } from './BlokDoelen';
import { BuildingImage, MemberAvatar, ProgressBar } from './blokArt';

/**
 * Samen puin ruimen (29 december 2026): een ruïne is een paar karren puin, en elke groepsgenoot
 * of vriend neemt er één. Hoeveel het er zijn, wie er nog kan helpen en vanaf wanneer je het zelf
 * mag, beslist de server (`lib/app-api/studyRuins.ts` op de site).
 */
export const DAY_LOOK = { theme: 'gewoon', night: false };

const FROM = new Intl.DateTimeFormat(IS_EN ? 'en-GB' : 'nl-BE', { timeZone: 'Europe/Brussels', weekday: 'long', day: 'numeric', month: 'long' });

export const cartsLeft = (ruin: AppStudyRuin) => Math.max(0, ruin.carts - ruin.helpers.length);

export const leftText = (left: number) =>
  left === 1 ? t('Nog 1 kar puin', '1 cart of rubble left') : t(`Nog ${left} karren puin`, `${left} carts of rubble left`);

/** Hoe hoog een ruïne nog staat: elke kar maakt ze kleiner. */
export function ruinProgress(building: string, seconds: number | undefined, ruin?: AppStudyRuin): number {
  const built = seconds === undefined ? 0.6 : Math.min(0.99, seconds / (minutesOf(building) * 60));
  return ruin && ruin.carts > 0 ? built * (cartsLeft(ruin) / ruin.carts) : built;
}

/** Wie iets achterliet of hielp, met zijn avatar. Een eigen figuur of tekening kent de server hier niet: dan zijn foto. */
export function VisitorAvatar({ visitor, size = 28 }: { visitor: AppStudyVisitor; size?: number }) {
  return <MemberAvatar member={visitor as unknown as AppStudyMemberState} size={size} ring={false} />;
}

/** Hoeveel karren er al weg zijn, en wie ze nam. */
export function RuinCarts({ ruin }: { ruin: AppStudyRuin }) {
  if (ruin.carts === 0) return null;
  return (
    <>
      <Text style={styles.left}>{leftText(cartsLeft(ruin))}</Text>
      <ProgressBar share={ruin.helpers.length / ruin.carts} />
      {ruin.helpers.length > 0 ? (
        <View style={styles.helpers}>
          {ruin.helpers.map((helper) => (
            <VisitorAvatar key={helper.userId} visitor={helper} />
          ))}
        </View>
      ) : null}
    </>
  );
}

/** Op je eigen eiland: wie er helpt, en vanaf wanneer je het zelf kan ruimen. */
export function OwnRuin({ ruin, busy, onClear }: { ruin: AppStudyRuin; busy: boolean; onClear: (price: number) => void }) {
  const [now] = useState(Date.now);
  const self = ruin.self;
  return (
    <View style={styles.wrap}>
      <RuinCarts ruin={ruin} />
      {!self ? null : Date.parse(self.from) > now ? (
        <Text style={styles.hint}>
          {t(
            `Vanaf ${FROM.format(new Date(self.from))} kan je het zelf, voor ${self.price} bakstenen.`,
            `From ${FROM.format(new Date(self.from))} you can do it yourself, for ${self.price} bricks.`,
          )}
        </Text>
      ) : (
        <Button
          label={t(`Puin ruimen voor ${self.price} bakstenen`, `Clear the rubble for ${self.price} bricks`)}
          onPress={() => onClear(self.price)}
          busy={busy}
        />
      )}
    </View>
  );
}

/** Op bezoek: een ruïne met een knop om een kar te nemen. */
export function VisitRuin({
  groupId,
  userId,
  build,
  you,
  onTaken,
  onClose,
}: {
  groupId: string;
  userId: string;
  build: { id: string; building: string; seconds?: number; ruin: AppStudyRuin };
  /** Je eigen id: wie al een kar nam, leest dat. */
  you: string | undefined;
  onTaken: (cleared: boolean) => void;
  onClose?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const { ruin } = build;
  const helped = ruin.helpers.some((helper) => helper.userId === you);
  const take = () => {
    setBusy(true);
    takeRuinCart(groupId, userId, build.id)
      .then((result) => onTaken(result.cleared))
      .catch((error: unknown) => {
        Alert.alert(t('Dat lukte niet', 'That did not work'), shopErrorText(error));
        // Een ander was misschien net voor: toon hoe het er nu bij ligt.
        onTaken(false);
      })
      .finally(() => setBusy(false));
  };
  return (
    <View style={styles.card}>
      <BuildingImage building={build.building} progress={ruinProgress(build.building, build.seconds, ruin)} ruin look={DAY_LOOK} width={84} />
      <View style={styles.flex}>
        <Text style={styles.name}>{t(`${buildingName(build.building)}, ingestort`, `${buildingName(build.building)}, collapsed`)}</Text>
        <RuinCarts ruin={ruin} />
        {ruin.canHelp ? (
          <>
            <Button label={t('Neem een kar', 'Take a cart')} onPress={take} busy={busy} />
            <Text style={styles.hint}>
              {t(`Kost je ${STUDY_RUIN_CART_PRICE} baksteen.`, `Costs you ${STUDY_RUIN_CART_PRICE} brick.`)}
            </Text>
          </>
        ) : helped ? (
          <Text style={styles.hint}>{t('Jij nam er al een.', 'You already took one.')}</Text>
        ) : null}
      </View>
      {onClose ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t('Sluiten', 'Close')} onPress={onClose} hitSlop={10} style={styles.close}>
          <X color={COLORS.muted} size={20} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Bij wie in de groep er puin ligt dat je kan helpen ruimen: een tik gaat op bezoek. */
export function RuinRow({ entry, onPress }: { entry: AppStudyGroupRuins['ruins'][number]; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <BuildingImage building={entry.building} progress={ruinProgress(entry.building, entry.seconds)} ruin look={DAY_LOOK} width={48} />
      <View style={styles.rowText}>
        <Text style={styles.name} numberOfLines={1}>
          {t(`Puin bij ${entry.name}`, `Rubble at ${entry.name}'s`)}
        </Text>
        <Text style={styles.hint}>{leftText(entry.left)}</Text>
      </View>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, gap: SPACING.sm },
  wrap: { gap: SPACING.sm, marginTop: SPACING.sm },
  card: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  close: { alignSelf: 'flex-start' },
  name: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  left: { ...TYPE.small, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
  helpers: { flexDirection: 'row', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 64, paddingVertical: SPACING.sm },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  pressed: { opacity: 0.6 },
});
