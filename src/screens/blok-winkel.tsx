import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { STUDY_AVATARS, STUDY_COIN_MINUTES, STUDY_THEMES, type AppStudyShop } from '../api/contract';
import { fetchStudyShop, updateStudyShop } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { AVATARS } from '../blokken/avatars';
import { THEME_NAMES } from '../blokken/buildings';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { YellowHead } from '../components/YellowHead';
import { AvatarImage, Coins, Segments } from '../components/studies/blokArt';
import { Island } from '../components/studies/BlokEiland';
import { shopErrorText } from '../components/studies/BlokDoelen';
import { Button, Card, ErrorState, Loading } from '../components/ui';
import { t } from '../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';

type Tab = 'burgie' | 'dieren' | 'themas';

/** Wat er in de winkel op een thema-kaart staat: een stukje eiland in dat thema. */
const PREVIEW = ['park', 'kasteel', 'bos', 'alma3'].map((building) => ({ key: building, building, progress: 1 }));

/**
 * De winkel van Samen blokken: avatars voor in je groep, en thema's voor je eiland.
 * Betalen doe je enkel met muntjes, en die verdien je enkel door te studeren.
 */
export default function BlokWinkelScreen() {
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('burgie');
  const [picked, setPicked] = useState<string | null>(null);
  const [fresh, setFresh] = useState<AppStudyShop | null>(null);
  const [busy, setBusy] = useState(false);
  const resource = useResource('studeren-winkel', fetchStudyShop);
  const shop = fresh ?? resource.data;

  const head = <YellowHead title={t('Winkel', 'Shop')} back />;
  if (!shop) {
    return (
      <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content}>
        {resource.error ? (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        ) : (
          <Loading label={t('Winkel ophalen', 'Loading shop')} />
        )}
      </HeadScroll>
    );
  }

  /** Kopen en meteen aandoen. */
  const run = async (steps: Parameters<typeof updateStudyShop>[0][]) => {
    setBusy(true);
    try {
      for (const step of steps) setFresh(await updateStudyShop(step));
    } catch (error) {
      Alert.alert(t('Dat lukte niet', 'That did not work'), shopErrorText(error));
    } finally {
      setBusy(false);
    }
  };

  const avatar = picked ?? shop.avatar ?? STUDY_AVATARS[0].key;
  const item = STUDY_AVATARS.find((entry) => entry.key === avatar) ?? STUDY_AVATARS[0];
  const owned = shop.owned.includes(`avatar:${item.key}`);
  const wearing = shop.avatar === item.key;
  const tile = Math.floor((Math.min(width, 560) - SPACING.lg * 2 - 10 * 3) / 4);

  return (
    <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.saldo}>
        <Coins amount={shop.coins} />
        <Text style={[styles.hint, styles.flex]}>
          {t(
            `1 muntje per ${STUDY_COIN_MINUTES} minuten met je apps op slot. Niet te koop met geld, en geen bonnetjes van VTK.`,
            `1 coin per ${STUDY_COIN_MINUTES} minutes with your apps locked. Not for sale, and not VTK vouchers.`,
          )}
        </Text>
      </View>
      <Segments
        value={tab}
        options={[
          { value: 'burgie', label: 'Burgie' },
          { value: 'dieren', label: t('Dieren en co', 'Animals & co') },
          { value: 'themas', label: t("Thema's", 'Themes') },
        ]}
        onChange={setTab}
      />

      {tab === 'themas' ? (
        STUDY_THEMES.map((theme) => {
          const has = shop.owned.includes(`theme:${theme.key}`);
          const active = shop.theme === theme.key;
          return (
            <Card key={theme.key} style={styles.theme}>
              <Island
                plots={PREVIEW}
                look={{ theme: theme.key, night: false }}
                width={132}
                label={t(`Voorbeeld van ${THEME_NAMES[theme.key]}`, `Preview of ${THEME_NAMES[theme.key]}`)}
              />
              <View style={[styles.flex, styles.themeText]}>
                <Text style={styles.name}>{THEME_NAMES[theme.key]}</Text>
                <Button
                  label={buyLabel(shop.coins, theme.price, has, active, t('Kiezen', 'Choose'), t('Gekozen', 'Chosen'))}
                  variant={has ? 'ghost' : 'primary'}
                  disabled={busy || active || (!has && shop.coins < theme.price)}
                  onPress={() => void run(has ? [{ theme: theme.key }] : [{ buy: `theme:${theme.key}` }, { theme: theme.key }])}
                />
              </View>
            </Card>
          );
        })
      ) : (
        <>
          <Card>
            <View style={styles.preview}>
              <AvatarImage avatar={item.key} size={72} />
              <View style={styles.flex}>
                <Text style={styles.name}>{AVATARS[item.key]?.name ?? item.key}</Text>
                <Text style={styles.hint}>
                  {t('Komt in je groep in de plaats van je profielfoto.', 'Replaces your profile photo in your group.')}
                </Text>
              </View>
            </View>
            <Button
              label={buyLabel(shop.coins, item.price, owned, wearing, t('Aandoen', 'Use'), t('Mijn foto terugzetten', 'Use my photo again'))}
              disabled={!owned && shop.coins < item.price}
              busy={busy}
              onPress={() =>
                void run(
                  wearing
                    ? [{ avatar: null }]
                    : owned
                      ? [{ avatar: item.key }]
                      : [{ buy: `avatar:${item.key}` }, { avatar: item.key }],
                )
              }
            />
          </Card>
          <View style={styles.grid}>
            {STUDY_AVATARS.filter((entry) => entry.shelf === tab).map((entry) => {
              const has = shop.owned.includes(`avatar:${entry.key}`);
              return (
                <Pressable
                  key={entry.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: entry.key === item.key }}
                  accessibilityLabel={`${AVATARS[entry.key]?.name ?? entry.key}, ${
                    has ? t('van jou', 'yours') : t(`${entry.price} muntjes`, `${entry.price} coins`)
                  }`}
                  onPress={() => setPicked(entry.key)}
                  style={[styles.tile, { width: tile }, entry.key === item.key && styles.tileOn]}
                >
                  <AvatarImage avatar={entry.key} size={Math.min(60, tile - 18)} />
                  {has ? (
                    <Text style={styles.price}>{shop.avatar === entry.key ? t('Aan', 'In use') : t('Van jou', 'Yours')}</Text>
                  ) : (
                    <Coins amount={entry.price} />
                  )}
                </Pressable>
              );
            })}
          </View>
        </>
      )}
    </HeadScroll>
  );
}

function buyLabel(coins: number, price: number, owned: boolean, active: boolean, use: string, inUse: string): string {
  if (active) return inUse;
  if (owned) return use;
  if (coins < price) return t(`Nog ${price - coins} muntjes te gaan`, `${price - coins} coins to go`);
  return t(`Kopen voor ${price} muntjes`, `Buy for ${price} coins`);
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  flex: { flex: 1 },
  saldo: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  hint: { ...TYPE.small, color: COLORS.muted },
  preview: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginBottom: SPACING.md },
  name: { fontFamily: FONTS.bold, fontSize: 19, letterSpacing: -0.4, color: COLORS.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: COLORS.surface,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  tileOn: { borderColor: COLORS.selected },
  price: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.body },
  theme: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  themeText: { gap: SPACING.sm },
});
