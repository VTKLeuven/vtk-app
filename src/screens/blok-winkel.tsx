import { Image } from 'expo-image';
import { ChevronRight, Pencil, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  STUDY_AVATAR_DRAWN,
  STUDY_AVATARS,
  STUDY_AVATAR_VARIANT_PRICE,
  STUDY_COIN_MINUTES,
  STUDY_DRAWING_PRICE,
  STUDY_EARNED_AVATARS,
  STUDY_THEMES,
  studyAvatarBase,
  studyAvatarVariants,
  type AppStudyShop,
} from '../api/contract';
import { fetchStudyShop, updateStudyShop } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { PENCIL, isBlank } from '../avatar/drawing';
import { AVATARS, EARNED_HOW } from '../blokken/avatars';
import { THEME_NAMES, buildingName, minutesOf } from '../blokken/buildings';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { YellowHead } from '../components/YellowHead';
import { AvatarImage, BuildingImage, Coins, DrawingImage, Segments } from '../components/studies/blokArt';
import { Island } from '../components/studies/BlokEiland';
import { FigurePortrait } from '../components/studies/Figuur';
import { shopErrorText } from '../components/studies/BlokDoelen';
import { Button, Card, ErrorState, Loading } from '../components/ui';
import { formatSpan } from '../format';
import { t } from '../i18n';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { COLORS, FONTS, HEAD, PIXEL, SPACING, TYPE } from '../theme/tokens';
import { useTileGrid } from '../layout';

type Tab = 'burgie' | 'dieren' | 'varia' | 'verdiend' | 'themas';

/**
 * Alle avatars in de winkel: wat je koopt, en wat je verdient (december 2026). Een verdiende
 * koop je niet; een verborgen staat er pas als je hem hebt.
 */
type ShopAvatar = { key: string; shelf: string; price: number; earned: boolean };
const BOUGHT: ShopAvatar[] = STUDY_AVATARS.map((entry) => ({ ...entry, earned: false }));
function shelfOf(shop: AppStudyShop): ShopAvatar[] {
  const earned = STUDY_EARNED_AVATARS.filter(
    (entry) => !('hidden' in entry) || shop.owned.includes(`avatar:${entry.key}`),
  ).map((entry) => ({ key: entry.key, shelf: 'verdiend', price: 0, earned: true }));
  return [...BOUGHT, ...earned];
}

/** Wat er in de winkel op een thema-kaart staat: een stukje eiland in dat thema. */
const PREVIEW = ['park', 'kasteel', 'bos', 'alma3'].map((building) => ({ key: building, building, progress: 1 }));

/**
 * De winkel van Samen blokken: avatars voor in je groep, en thema's voor je eiland.
 * Betalen doe je enkel met bakstenen, en die verdien je enkel door te studeren.
 */
/**
 * Op de tegel van het tekenblad: de tekening die je draagt, anders je eerste waar iets op
 * staat, anders een potlood.
 */
function shownDrawing(shop: AppStudyShop): string {
  const drawings = (shop.drawings ?? []).map((drawing) => (drawing && !isBlank(drawing) ? drawing : null));
  if (shop.avatar === STUDY_AVATAR_DRAWN && drawings[shop.drawingSlot ?? 0]) return drawings[shop.drawingSlot ?? 0]!;
  return drawings.find((drawing) => drawing) ?? PENCIL;
}

export default function BlokWinkelScreen() {
  const { tile, tileStyle } = useTileGrid(118, { gap: 10, side: SPACING.lg, least: 4 });
  const router = useTabRouter();
  const [tab, setTab] = useState<Tab>('burgie');
  const [picked, setPicked] = useState<string | null>(null);
  const [pickedVariant, setPickedVariant] = useState<string | null>(null);
  const [fresh, setFresh] = useState<AppStudyShop | null>(null);
  const [busy, setBusy] = useState(false);
  const { viewer } = useApp();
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

  const all = shelfOf(shop);
  // Wat je draagt, kan een andere tekening van een avatar zijn (`panda.bamboe`); de tegel is die van de avatar zelf.
  const wornBase = shop.avatar ? studyAvatarBase(shop.avatar) : null;
  const avatar = picked ?? wornBase ?? STUDY_AVATARS[0].key;
  const item = all.find((entry) => entry.key === avatar) ?? all[0];
  const variants = studyAvatarVariants(item.key);
  const shown =
    pickedVariant && variants.includes(pickedVariant) ? pickedVariant : wornBase === item.key && shop.avatar ? shop.avatar : item.key;
  const owned = shop.owned.includes(`avatar:${item.key}`);
  const drawnOwned = shop.owned.includes(`avatar:${STUDY_AVATAR_DRAWN}`);
  const wearing = shop.avatar === shown;
  // Een andere stijl koop je apart, en pas wanneer je de gewone hebt.
  const style = shown !== item.key;
  const shownOwned = shop.owned.includes(`avatar:${shown}`);
  const shownPrice = style ? STUDY_AVATAR_VARIANT_PRICE : item.price;
  const needsBase = style && !owned;

  return (
    <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.saldo}>
        <Coins amount={shop.coins} size={36} />
        <Text style={[styles.hint, styles.flex]}>
          {t(
            `1 baksteen per ${STUDY_COIN_MINUTES} minuten met je apps op slot.`,
            `1 brick per ${STUDY_COIN_MINUTES} minutes with your apps locked.`,
          )}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/figuur')}
        style={({ pressed }) => [styles.figure, pressed && styles.pressed]}
      >
        {shop.look ? (
          <FigurePortrait look={shop.look} size={56} />
        ) : (
          <View style={styles.figureEmpty}>
            <UserRound color={COLORS.strong} size={26} />
          </View>
        )}
        <View style={styles.flex}>
          <Text style={styles.name}>{t('Je figuur', 'Your figure')}</Text>
          <Text style={styles.hint}>
            {shop.look
              ? t('Kapsel, kleren en wat bij je richting hoort.', 'Hair, clothes and what fits your programme.')
              : t('Maak jezelf als blokjesfiguur, voor je groep en de groepsfoto.', 'Make yourself as a block figure, for your group and the group photo.')}
          </Text>
        </View>
        <ChevronRight color={COLORS.muted} size={20} />
      </Pressable>
      {/* Wie een avatar, figuur of tekening draagt, zet hier zijn foto van vtk.be terug. Dat kon
          eerst enkel door de avatar die je draagt opnieuw aan te tikken, en dat vond niemand. */}
      {shop.avatar !== null ? (
        <Card style={styles.photo}>
          {viewer?.avatarUrl ? (
            <Image cachePolicy="memory-disk" source={{ uri: viewer.avatarUrl }} style={styles.photoImage} contentFit="cover" />
          ) : (
            <View style={styles.figureEmpty}>
              <UserRound color={COLORS.strong} size={26} />
            </View>
          )}
          <View style={[styles.flex, styles.photoText]}>
            <Text style={styles.name}>{t('Je foto', 'Your photo')}</Text>
            <Text style={styles.hint}>
              {t('In je groep staat nu je avatar. Je kan altijd terug naar je foto van vtk.be.', 'Your group now shows your avatar. You can always go back to your vtk.be photo.')}
            </Text>
            <Button label={t('Mijn foto terugzetten', 'Use my photo again')} variant="ghost" busy={busy} onPress={() => void run([{ avatar: null }])} />
          </View>
        </Card>
      ) : null}
      <Segments
        value={tab}
        options={[
          { value: 'burgie', label: 'Burgie' },
          { value: 'dieren', label: t('Dieren', 'Animals') },
          { value: 'varia', label: t('Varia', 'Other') },
          { value: 'verdiend', label: t('Verdiend', 'Earned') },
          { value: 'themas', label: t('Eiland', 'Island') },
        ]}
        onChange={setTab}
      />

      {tab === 'themas' ? (
        <>
        {(shop.buildings ?? []).length > 0 ? (
          <>
            <Text style={styles.section}>{t('Gebouwen', 'Buildings')}</Text>
            <Text style={styles.hint}>
              {t(
                'Deze gebouwen ontgrendel je eerst; daarna bouw je ze zo vaak je wil.',
                'Unlock these buildings first; after that, build them as often as you like.',
              )}
            </Text>
            {byPrice(shop.buildings ?? []).map((building) => {
              const has = shop.owned.includes(`building:${building.key}`);
              return (
                <Card key={building.key} style={styles.theme}>
                  <BuildingImage building={building.key} width={96} />
                  <View style={[styles.flex, styles.themeText]}>
                    <Text style={styles.name}>{buildingName(building.key)}</Text>
                    <Text style={styles.hint}>{formatSpan(minutesOf(building.key) * 60)}</Text>
                    <Button
                      label={
                        has
                          ? t('Ontgrendeld', 'Unlocked')
                          : shop.coins < building.price
                            ? t(`Nog ${building.price - shop.coins} bakstenen te gaan`, `${building.price - shop.coins} bricks to go`)
                            : t(`Ontgrendelen voor ${building.price} bakstenen`, `Unlock for ${building.price} bricks`)
                      }
                      variant={has ? 'ghost' : 'primary'}
                      disabled={busy || has || shop.coins < building.price}
                      onPress={() => void run([{ buy: `building:${building.key}` }])}
                    />
                  </View>
                </Card>
              );
            })}
            <Text style={styles.section}>{t("Thema's", 'Themes')}</Text>
          </>
        ) : null}
        {byPrice(STUDY_THEMES).map((theme) => {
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
        })}
        </>
      ) : (
        <>
          <Card>
            <View style={styles.preview}>
              <AvatarImage avatar={shown} size={72} />
              <View style={styles.flex}>
                <Text style={styles.name}>{AVATARS[shown]?.name ?? shown}</Text>
                <Text style={styles.hint}>
                  {variants.length > 1
                    ? t(
                        `Er zijn nog ${variants.length - 1} andere stijlen, elk voor ${STUDY_AVATAR_VARIANT_PRICE} bakstenen.`,
                        `There are ${variants.length - 1} other styles, ${STUDY_AVATAR_VARIANT_PRICE} bricks each.`,
                      )
                    : t('Komt in je groep in de plaats van je profielfoto.', 'Replaces your profile photo in your group.')}
                </Text>
              </View>
            </View>
            {variants.length > 1 ? (
              <View style={styles.variants} accessibilityRole="radiogroup">
                {variants.map((variant) => (
                  <Pressable
                    key={variant}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: variant === shown }}
                    accessibilityLabel={`${AVATARS[variant]?.name ?? variant}, ${
                      shop.owned.includes(`avatar:${variant}`)
                        ? t('van jou', 'yours')
                        : t(`${variant === item.key ? item.price : STUDY_AVATAR_VARIANT_PRICE} bakstenen`, `${variant === item.key ? item.price : STUDY_AVATAR_VARIANT_PRICE} bricks`)
                    }`}
                    onPress={() => setPickedVariant(variant)}
                    style={[styles.variant, variant === shown && styles.tileOn]}
                  >
                    <AvatarImage avatar={variant} size={52} />
                    {shop.avatar === variant ? (
                      <Text style={styles.price}>{t('Aan', 'In use')}</Text>
                    ) : shop.owned.includes(`avatar:${variant}`) ? (
                      <Text style={styles.price}>{t('Van jou', 'Yours')}</Text>
                    ) : (
                      <Coins amount={variant === item.key ? item.price : STUDY_AVATAR_VARIANT_PRICE} size={20} />
                    )}
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Button
              label={
                item.earned && !owned
                  ? (EARNED_HOW[item.key] ?? t('Nog niet verdiend', 'Not earned yet'))
                  : needsBase && !wearing
                    ? t('Koop eerst de gewone', 'Buy the regular one first')
                    : buyLabel(shop.coins, shownPrice, shownOwned, wearing, t('Aandoen', 'Use'), t('Mijn foto terugzetten', 'Use my photo again'))
              }
              disabled={!wearing && (item.earned && !owned ? true : needsBase || (!shownOwned && shop.coins < shownPrice))}
              busy={busy}
              onPress={() =>
                void run(
                  wearing
                    ? [{ avatar: null }]
                    : shownOwned
                      ? [{ avatar: shown }]
                      : [{ buy: `avatar:${shown}` }, { avatar: shown }],
                )
              }
            />
          </Card>
          <View style={styles.grid}>
            {byPrice(all.filter((entry) => entry.shelf === tab)).map((entry) => {
              const has = shop.owned.includes(`avatar:${entry.key}`);
              return (
                <Pressable
                  key={entry.key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: entry.key === item.key }}
                  accessibilityLabel={`${AVATARS[entry.key]?.name ?? entry.key}, ${
                    has ? t('van jou', 'yours') : entry.earned ? t('nog niet verdiend', 'not earned yet') : t(`${entry.price} bakstenen`, `${entry.price} bricks`)
                  }`}
                  onPress={() => setPicked(entry.key)}
                  style={[styles.tile, tileStyle, entry.key === item.key && styles.tileOn]}
                >
                  <View style={entry.earned && !has && styles.notYet}>
                    <AvatarImage avatar={wornBase === entry.key && shop.avatar ? shop.avatar : entry.key} size={Math.min(60, tile - 18)} />
                  </View>
                  {has ? (
                    <Text style={styles.price}>{wornBase === entry.key ? t('Aan', 'In use') : t('Van jou', 'Yours')}</Text>
                  ) : entry.earned ? (
                    <Text style={styles.price}>{t('Verdienen', 'Earn it')}</Text>
                  ) : (
                    <Coins amount={entry.price} size={22} />
                  )}
                </Pressable>
              );
            })}
            {tab === 'burgie' ? (
              // Je eigen tekening, als duurste van de rij; tekenen opent meteen het blad.
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${t('Teken je avatar', 'Draw your avatar')}, ${
                  drawnOwned ? t('van jou', 'yours') : t(`${STUDY_DRAWING_PRICE} bakstenen`, `${STUDY_DRAWING_PRICE} bricks`)
                }`}
                onPress={() => router.push('/tekenen')}
                style={[styles.tile, tileStyle]}
              >
                <View>
                  <DrawingImage drawing={shownDrawing(shop)} size={Math.min(60, tile - 18)} label={t('Zelf tekenen', 'Draw it yourself')} />
                  <View style={styles.drawBadge}>
                    <Pencil color={HEAD.onButton} size={12} strokeWidth={2.5} />
                  </View>
                </View>
                {drawnOwned ? (
                  <Text style={styles.price}>{shop.avatar === STUDY_AVATAR_DRAWN ? t('Aan', 'In use') : t('Van jou', 'Yours')}</Text>
                ) : (
                  <Coins amount={STUDY_DRAWING_PRICE} size={22} />
                )}
              </Pressable>
            ) : null}
          </View>
        </>
      )}
    </HeadScroll>
  );
}

/** Van goedkoop naar duur; wat evenveel kost, blijft in de volgorde van het contract. */
function byPrice<T extends { price: number }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.price - b.price);
}

function buyLabel(coins: number, price: number, owned: boolean, active: boolean, use: string, inUse: string): string {
  if (active) return inUse;
  if (owned) return use;
  if (coins < price) return t(`Nog ${price - coins} bakstenen te gaan`, `${price - coins} bricks to go`);
  return t(`Kopen voor ${price} bakstenen`, `Buy for ${price} bricks`);
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  flex: { flex: 1 },
  saldo: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  figure: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: 20,
    backgroundColor: COLORS.raised,
    ...CARD_SHADOW,
  },
  figureEmpty: { width: 56, height: 56, borderRadius: 16, backgroundColor: PIXEL.tiles.sky, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85 },
  drawBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: HEAD.button,
    borderWidth: 2,
    borderColor: COLORS.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hint: { ...TYPE.small, color: COLORS.muted },
  photo: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.md },
  photoImage: { width: 56, height: 56, borderRadius: 16 },
  photoText: { gap: SPACING.xs },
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
  variants: { flexDirection: 'row', gap: 10, marginBottom: SPACING.md },
  variant: {
    flex: 1,
    height: 92,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: 'transparent',
    backgroundColor: COLORS.wash,
  },
  price: { fontFamily: FONTS.semibold, fontSize: 13, color: COLORS.body },
  theme: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  notYet: { opacity: 0.3 },
  section: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.strong },
  themeText: { gap: SPACING.sm },
});
