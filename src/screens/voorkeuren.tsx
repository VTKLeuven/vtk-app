import {
  Bell,
  CircleUserRound,
  Languages,
  LayoutList,
  Library,
  LogIn,
  MessageSquare,
  MousePointerClick,
  Palette,
  Server,
  LayoutGrid,
  TrainFront,
} from 'lucide-react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { baseUrl, defaultBaseUrl } from '../api/client';
import { LANGUAGE_NAMES, LanguageSheet, THEME_LABEL, ThemeSheet } from '../components/AppearanceSheets';
import { AppVersion } from '../components/AppVersion';
import { ForYouSheet } from '../components/ForYouSheet';
import { HeadScroll } from '../components/HeadScroll';
import { ShortcutSheet, useShortcutLabel } from '../components/HomeShortcut';
import { useLibraries } from '../components/LibraryCard';
import { PageHead } from '../components/PageHead';
import { QuickLinksSheet } from '../components/QuickLinks';
import { SettingGroup, SettingRow } from '../components/SettingRow';
import { GameStop } from '../components/spel/GameStop';
import { feedbackUrl } from '../feedback';
import { useForYouShown, useQuickLinks } from '../homeLayout';
import { t } from '../i18n';
import { useFavoriteLibrary } from '../library';
import { useTabRouter } from '../navigation';
import { pushIsOn } from '../push';
import { useApp } from '../state/app';
import { COLORS, SPACING } from '../theme/tokens';
import { useTrainPrefs } from '../trains';

const SHEETS = ['theme', 'language', 'forYou', 'quick', 'shortcut'] as const;
type Open = (typeof SHEETS)[number] | null;

/** Zolang duurt het inschuiven van het scherm; een blad dat vroeger opent, laat iOS vallen. */
const AFTER_PUSH_MS = 450;

/**
 * Instellingen: alles wat je aan de app zelf kan kiezen, op één plaats (december
 * 2026). Tot dan stond het verspreid: het thema als pil onder Meer, de taal onderaan
 * je profiel, wat er op Home staat achter "Aanpassen" en lang drukken, de meldingen
 * als een regel in het register, en je station achter de treinkaart. Die wegen
 * blijven bestaan waar ze bij hun onderdeel horen; dit is de plek waar je zoekt.
 *
 * Elke rij toont rechts wat er nu staat. Het adres is `/voorkeuren`, want
 * `/instellingen` is de serverinstelling (een modal aan de wortel). Alles over je
 * account (uitloggen, verwijderen) blijft onder je profiel.
 *
 * Met `?open=theme` gaat het blad van die instelling meteen open: zo brengt Zoeken je
 * er rechtstreeks (`src/appIndex.ts`).
 */
export default function VoorkeurenScreen() {
  const router = useTabRouter();
  const { viewer, locale, setLocale, bootstrap } = useApp();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);

  const params = useLocalSearchParams<{ open?: string }>();
  useEffect(() => {
    const wanted = SHEETS.find((sheet) => sheet === params.open);
    if (!wanted) return;
    const timer = setTimeout(() => setOpen(wanted), AFTER_PUSH_MS);
    return () => clearTimeout(timer);
  }, [params.open]);

  // Meldingen zet je op een ander scherm aan of uit; bij het terugkomen opnieuw lezen.
  const [pushOn, setPushOn] = useState(pushIsOn);
  useFocusEffect(useCallback(() => setPushOn(pushIsOn()), []));

  const shortcut = useShortcutLabel();
  const { shown } = useForYouShown();
  const quick = useQuickLinks();
  const trains = useTrainPrefs();
  const favorite = useFavoriteLibrary();
  const libraries = useLibraries().data?.libraries;
  const library = libraries?.find((item) => item.id === favorite)?.shortName ?? favorite.toUpperCase();

  // De serverinstelling is om te testen: enkel voor wie in het beheer mag, of voor
  // wie al een andere server instelde (zodat die terug kan naar vtk.be).
  const showServer = bootstrap?.abilities?.admin === true || baseUrl() !== defaultBaseUrl();

  return (
    <>
      <HeadScroll head={<PageHead title={t('Instellingen', 'Settings')} />} contentContainerStyle={styles.content} style={styles.root}>
        <SettingGroup title={t('Weergave', 'Appearance')}>
          <SettingRow icon={Palette} label={t('Thema', 'Theme')} value={THEME_LABEL} onPress={() => setOpen('theme')} />
          <SettingRow icon={Languages} label={t('Taal', 'Language')} value={LANGUAGE_NAMES[locale]} onPress={() => setOpen('language')} />
        </SettingGroup>

        <SettingGroup title="Home">
          <SettingRow
            icon={LayoutList}
            label={t('Voor jou', 'For you')}
            value={shown.length === 1 ? t('1 onderdeel', '1 item') : t(`${shown.length} onderdelen`, `${shown.length} items`)}
            onPress={() => setOpen('forYou')}
          />
          <SettingRow
            icon={LayoutGrid}
            label={t('Snel naar', 'Quick links')}
            value={quick.length === 1 ? t('1 tegel', '1 tile') : t(`${quick.length} tegels`, `${quick.length} tiles`)}
            onPress={() => setOpen('quick')}
          />
          {/* De knop zelf staat er enkel voor wie ingelogd is. */}
          {viewer ? (
            <SettingRow icon={MousePointerClick} label={t('Ronde knop', 'Round button')} value={shortcut} onPress={() => setOpen('shortcut')} />
          ) : null}
        </SettingGroup>

        <SettingGroup title={t('Meldingen', 'Notifications')}>
          <SettingRow
            icon={Bell}
            label={t('Waarvoor je telefoon afgaat', 'What your phone alerts you to')}
            value={viewer && Platform.OS !== 'web' ? (pushOn ? t('Aan', 'On') : t('Uit', 'Off')) : undefined}
            onPress={() => router.push('/meldingen')}
          />
        </SettingGroup>

        <SettingGroup title={t('Jouw plekken', 'Your places')}>
          <SettingRow
            icon={TrainFront}
            label={t('Trein en bus', 'Train and bus')}
            value={trains.home?.name ?? t('Nog niet gekozen', 'Not chosen yet')}
            onPress={() => router.push('/naar-huis')}
          />
          <SettingRow icon={Library} label={t('Je bibliotheek', 'Your library')} value={library} onPress={() => router.push('/bib')} />
        </SettingGroup>

        <GameStop />

        <SettingGroup title={t('Account en app', 'Account and app')}>
          {viewer ? (
            <SettingRow
              icon={CircleUserRound}
              label={t('Je account', 'Your account')}
              hint={t('Gegevens, uitloggen of verwijderen', 'Details, log out or delete')}
              onPress={() => router.push('/profiel')}
            />
          ) : (
            <SettingRow icon={LogIn} label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
          )}
          <SettingRow
            icon={MessageSquare}
            label={t('Feedback over de app', 'Feedback on the app')}
            onPress={() => router.push({ pathname: '/web', params: { url: feedbackUrl(locale, viewer), title: 'Feedback App' } })}
          />
          {showServer ? (
            <SettingRow
              icon={Server}
              label="Server"
              hint={t('Enkel om te testen tegen een andere omgeving', 'Only for testing against another environment')}
              onPress={() => router.push('/instellingen')}
            />
          ) : null}
        </SettingGroup>

        <AppVersion locale={locale} />
      </HeadScroll>

      <ThemeSheet visible={open === 'theme'} onClose={close} />
      <LanguageSheet visible={open === 'language'} locale={locale} onPick={setLocale} onClose={close} />
      <ForYouSheet visible={open === 'forYou'} onClose={close} />
      <QuickLinksSheet visible={open === 'quick'} onClose={close} />
      <ShortcutSheet visible={open === 'shortcut'} onClose={close} />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.xl, paddingBottom: SPACING.xxl },
});
