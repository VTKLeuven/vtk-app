import {
  Bell,
  CalendarRange,
  CalendarSync,
  CircleUserRound,
  Languages,
  LayoutList,
  Library,
  LogIn,
  MessageSquare,
  MousePointerClick,
  Palette,
  Server,
  Target,
  Timer,
  LayoutGrid,
  TrainFront,
} from 'lucide-react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { baseUrl, defaultBaseUrl } from '../api/client';
import { fetchStudyOverview } from '../api/endpoints';
import { useResource } from '../api/useResource';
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
import { BlokDoelen } from '../components/studies/BlokDoelen';
import { feedbackUrl } from '../feedback';
import { CAN_LOCK } from '../focus';
import { formatSpan } from '../format';
import { useForYouShown, useQuickLinks } from '../homeLayout';
import { t } from '../i18n';
import { useFavoriteLibrary } from '../library';
import { AFTER_PUSH_MS, useTabRouter } from '../navigation';
import { pushIsOn } from '../push';
import { useApp } from '../state/app';
import { COLORS, SPACING } from '../theme/tokens';
import { useTrainPrefs } from '../trains';

const SHEETS = ['theme', 'language', 'forYou', 'quick', 'shortcut', 'goals'] as const;
type Open = (typeof SHEETS)[number] | null;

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
  /** De bladen van de planning staan bij de planning zelf. */
  const toPlanning = (blad: 'instellingen' | 'agenda') =>
    router.push({ pathname: '/kalender', params: { tab: 'planning', week: '1', les: '', deadline: '', blad, n: `blad-${Date.now()}` } });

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

  // Je doelen horen bij je account; zonder antwoord staat die rij er niet.
  const study = useResource('studeren', fetchStudyOverview, viewer?.id ?? 'anon', viewer !== null);
  const goal = study.data?.dailyGoalMinutes;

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

        {viewer ? (
          <SettingGroup title={t('Samen blokken', 'Study together')}>
            {goal !== undefined ? (
              <SettingRow
                icon={Target}
                label={t('Je doelen', 'Your goals')}
                value={goal > 0 ? t(`${formatSpan(goal * 60)} per dag`, `${formatSpan(goal * 60)} a day`) : undefined}
                onPress={() => setOpen('goals')}
              />
            ) : null}
            <SettingRow
              icon={Timer}
              label={t('Tijdens het blokken', 'While you study')}
              hint={
                CAN_LOCK
                  ? t('Je andere apps op slot, je totaal op de klok', 'Lock your other apps, your total on the clock')
                  : t('Je totaal van vandaag op de klok', "Today's total on the clock")
              }
              onPress={() => router.push({ pathname: '/studies', params: { tab: 'blokken', open: 'instellingen' } })}
            />
          </SettingGroup>
        ) : null}

        {viewer && bootstrap?.abilities?.planning === true ? (
          <SettingGroup title={t('Planning', 'Planning')}>
            <SettingRow
              icon={CalendarRange}
              label={t('Je lessenrooster en de week', 'Your timetable and the week')}
              hint={t('Koppelen, dagen naast elkaar, verborgen lessen', 'Link it, days side by side, hidden classes')}
              onPress={() => toPlanning('instellingen')}
            />
            <SettingRow
              icon={CalendarSync}
              label={t('Je planning en je agenda', 'Your planning and your calendar')}
              hint={t('Je lessen in Google Agenda of Outlook', 'Your classes in Google Calendar or Outlook')}
              onPress={() => toPlanning('agenda')}
            />
          </SettingGroup>
        ) : null}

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
      {study.data ? (
        <BlokDoelen visible={open === 'goals'} overview={study.data} onChange={(next) => study.replace(next, true)} onClose={close} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.xl, paddingBottom: SPACING.xxl },
});
