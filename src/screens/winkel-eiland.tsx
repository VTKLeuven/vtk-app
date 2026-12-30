import { StyleSheet, Text, View } from 'react-native';

import { STUDY_THEMES } from '../api/contract';
import { messageFor } from '../api/useResource';
import { THEME_NAMES, buildingName, minutesOf } from '../blokken/buildings';
import { HeadScroll } from '../components/HeadScroll';
import { YellowHead } from '../components/YellowHead';
import { Island } from '../components/studies/BlokEiland';
import { BuildingImage, Coins } from '../components/studies/blokArt';
import { buyLabel, byPrice, useShop } from '../components/studies/winkel';
import { Button, Card, ErrorState, Loading } from '../components/ui';
import { formatSpan } from '../format';
import { t } from '../i18n';
import { COLORS, FONTS, SPACING, TYPE } from '../theme/tokens';

/** Wat er op een thema-kaart staat: een stukje eiland in dat thema. */
const PREVIEW = ['park', 'kasteel', 'bos', 'alma3'].map((building) => ({ key: building, building, progress: 1 }));

/**
 * De winkel voor je eiland (31 december 2026), achter zijn rij in de winkel: gebouwen om te
 * ontgrendelen, en thema's. Dit was een tab tussen de avatars.
 */
export default function WinkelEilandScreen() {
  const { shop, resource, busy, run } = useShop();
  const head = <YellowHead title={t('Je eiland', 'Your island')} back />;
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

  return (
    <HeadScroll head={head} style={styles.root} contentContainerStyle={styles.content}>
      <Coins amount={shop.coins} size={36} />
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
    </HeadScroll>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg },
  flex: { flex: 1 },
  hint: { ...TYPE.small, color: COLORS.muted },
  name: { fontFamily: FONTS.bold, fontSize: 19, letterSpacing: -0.4, color: COLORS.ink },
  theme: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  section: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.strong },
  themeText: { gap: SPACING.sm },
});
