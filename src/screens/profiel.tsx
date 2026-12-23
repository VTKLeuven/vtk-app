import { Image } from 'expo-image';

import * as WebBrowser from 'expo-web-browser';
import { useFocusEffect } from 'expo-router';
import { Coins, Sandwich, Settings2, TicketCheck, Trash2, UserRoundPen, Wrench } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { baseUrl } from '../api/client';
import { fetchProfile } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { forgetAccount, signOut } from '../auth/session';
import { AppVersion } from '../components/AppVersion';
import { PageHead } from '../components/PageHead';
import { SettingGroup, SettingRow } from '../components/SettingRow';
import { Button, Card, CardList, SectionHeading } from '../components/ui';
import { formatDay, formatTimeRange } from '../format';
import { refreshPushRegistration } from '../push';
import { deleteDecksOf } from '../flashcards';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { COLORS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { HeadScroll } from '../components/HeadScroll';
import { t } from '../i18n';

/**
 * Profiel: wie je bent, en je shiften.
 *
 * Het staat onder Meer en niet meer als eigen tab. Je opent je profiel een paar
 * keer per jaar en niet een paar keer per dag; die plaats in de onderbalk is
 * beter besteed aan iets wat je wél dagelijks doet.
 *
 * Wat je aan de app zelf kiest (thema, taal, meldingen, de server) staat sinds
 * december 2026 onder Instellingen (`voorkeuren.tsx`); hier staat enkel je account.
 *
 * Wat hier níét in staat is even bewust als wat er wel in staat. Je gegevens
 * wijzigen, je privacygegevens opvragen en je verbonden apps beheren blijven op
 * de site. Dat zijn formulieren met eigen validatie en juridische gevolgen, en
 * die twee keer bouwen is twee keer kunnen mislopen; het is een beslissing en
 * geen achterstand.
 */
export default function ProfielScreen() {
  const router = useTabRouter();
  const { viewer, gate, refresh, locale } = useApp();
  const [signingOut, setSigningOut] = useState(false);

  const profile = useResource('profiel', () => fetchProfile(locale), locale);

  // Het besturingssysteem kan een pushtoken vervangen zonder dat de app het
  // merkt, dus melden we een bestaand token bij elke start opnieuw aan. Dit
  // vraagt nooit om toestemming; dat gebeurt enkel via de knop hieronder.
  useEffect(() => {
    void refreshPushRegistration();
  }, []);

  // Na het formulier om je account te verwijderen: kijk opnieuw wie er ingelogd
  // is. Is het account weg, dan is de sessie dat ook, en toont dit scherm de login.
  const openedDeletion = useRef(false);
  const checkDeletion = useRef(false);
  const lookAgain = useCallback(async () => {
    checkDeletion.current = true;
    await refresh();
    // Nog ingelogd: je verwijderde niets. Zonder dit gold de volgende keer uitloggen als verwijderen, en gingen je
    // flashcards mee weg. Even later, want is je account wel weg, dan ziet het effect hieronder dat eerst.
    setTimeout(() => {
      checkDeletion.current = false;
    }, 1000);
  }, [refresh]);
  useFocusEffect(
    useCallback(() => {
      if (!openedDeletion.current) return;
      openedDeletion.current = false;
      void lookAgain();
    }, [lookAgain]),
  );
  // In de browser opent dat formulier in een ander tabblad, en dan krijgt dit scherm geen focus terug.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && openedDeletion.current) void lookAgain();
    });
    return () => subscription.remove();
  }, [lookAgain]);
  // Weg is weg: ook wat er van jou enkel op dit toestel stond.
  const gone = viewer === null;
  const account = useRef<string | null>(null);
  useEffect(() => {
    if (viewer) account.current = viewer.id;
  }, [viewer]);
  useEffect(() => {
    if (gone && checkDeletion.current) {
      void forgetAccount();
      // Je flashcards blijven bij gewoon uitloggen staan; hier niet.
      if (account.current) deleteDecksOf(account.current);
    }
    checkDeletion.current = false;
  }, [gone]);

  if (!viewer) {
    return (
      <>
        <HeadScroll head={<PageHead title={t('Profiel', 'Profile')} subtitle={t('Log in met je VTK-account', 'Log in with your VTK account')} />} contentContainerStyle={styles.content} style={styles.root}>
          <Card>
            <Text style={styles.title}>{t('Nog niet ingelogd', 'Not logged in yet')}</Text>
            <Text style={styles.body}>
              {t('Je kan de app zonder account gebruiken om alles te lezen. Bestellen, tickets en je gegevens vragen wel een login. Dat gaat met hetzelfde account als op vtk.be, KU Leuven-login inbegrepen.', 'You can use the app without an account to read everything. Ordering, tickets and your details do need a login. That uses the same account as on vtk.be, KU Leuven login included.')}
            </Text>
            <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
          </Card>
          <SettingGroup>
            <SettingRow
              icon={Settings2}
              label={t('Instellingen', 'Settings')}
              hint={t('Thema, taal, Home en meldingen', 'Theme, language, Home and notifications')}
              onPress={() => router.push('/voorkeuren')}
            />
          </SettingGroup>
          <AppVersion locale={locale} />
        </HeadScroll>
      </>
    );
  }

  const data = profile.data;

  return (
    <>
      <HeadScroll head={<PageHead title={t('Profiel', 'Profile')} subtitle={viewer.email} />}
        contentContainerStyle={styles.content}
        style={styles.root}
        refreshControl={
          <RefreshControl refreshing={profile.refreshing} onRefresh={() => void profile.refresh()} />
        }
      >
        <Card>
          <View style={styles.person}>
            {viewer.avatarUrl ? (
              <Image cachePolicy="memory-disk" source={{ uri: viewer.avatarUrl }} style={styles.avatar} contentFit="cover" />
            ) : (
              <View style={[styles.avatar, styles.avatarEmpty]}>
                <Text style={styles.initials}>{initialsOf(viewer.name)}</Text>
              </View>
            )}
            <View style={styles.personText}>
              <Text style={styles.title}>{viewer.name}</Text>
              <Text style={styles.hint}>{data?.rNumber ?? viewer.email}</Text>
            </View>
          </View>
          {data && data.studyProgrammes.length > 0 ? (
            <Text style={styles.hint}>{data.studyProgrammes.join(', ')}</Text>
          ) : null}
        </Card>

        {gate ? (
          <Card featured>
            <Text style={styles.title}>
              {gate === 'onboarding'
                ? t('Je profiel is nog niet af', 'Your profile is not complete yet')
                : t('Je studie is nog niet bevestigd', 'Your studies are not confirmed yet')}
            </Text>
            <Text style={styles.body}>
              {t('Zolang dit openstaat, blijven bestellen en tickets gesloten.', 'As long as this is open, ordering and tickets stay closed.')}
            </Text>
            <Button
              label={t('Nu afwerken', 'Complete now')}
              onPress={() => router.push({ pathname: '/poort', params: { gate } })}
            />
          </Card>
        ) : null}

        <SettingGroup>
          <SettingRow icon={TicketCheck} label={t('Mijn tickets', 'My tickets')} onPress={() => router.push('/tickets?tab=mijne')} />
          <SettingRow icon={Sandwich} label={t('Mijn broodjes', 'My sandwiches')} onPress={() => router.push('/broodjes')} />
          <SettingRow icon={Coins} label={t('Mijn bonnetjes', 'My vouchers')} onPress={() => router.push('/bonnetjes')} />
          <SettingRow
            icon={Wrench}
            label={t('Shiften', 'Shifts')}
            value={data && data.totalShifts > 0 ? t(`${data.totalShifts} gedaan`, `${data.totalShifts} done`) : undefined}
            onPress={() => router.push('/shiften')}
          />
        </SettingGroup>

        {data && (data.upcomingShifts.length > 0 || data.unpaidShiftsThisYear > 0) ? (
          <View style={styles.group}>
            <SectionHeading>{t('Jouw shiften', 'Your shifts')}</SectionHeading>
            <CardList>
              {data.upcomingShifts.map((shift) => (
                <View key={shift.id} style={styles.shift}>
                  <Text style={styles.shiftName}>{shift.name}</Text>
                  <Text style={styles.hint}>
                    {formatDay(shift.start, locale)}, {formatTimeRange(shift.start, shift.end, locale)}
                  </Text>
                  <Text style={styles.hint}>{shift.location}</Text>
                </View>
              ))}
              {data.unpaidShiftsThisYear > 0 ? (
                <View key="unpaid" style={styles.lineRow}>
                  <Text style={[styles.body, styles.flex]}>{t('Nog uit te betalen dit jaar', 'Still to be paid out this year')}</Text>
                  <Text style={styles.title}>{data.unpaidShiftsThisYear}</Text>
                </View>
              ) : null}
            </CardList>
          </View>
        ) : null}

        {viewer.groups.length > 0 ? (
          <View style={styles.group}>
            <SectionHeading>{t('Jouw posten en werkgroepen', 'Your positions and working groups')}</SectionHeading>
            <CardList>
              {viewer.groups.map((group) => (
                <View key={group.id} style={styles.lineRow}>
                  <Text style={[styles.groupName, styles.flex]}>{group.name}</Text>
                  <Text style={styles.hint}>
                    {group.type === 'PRAESIDIUM'
                      ? t('Post', 'Board position')
                      : group.type === 'JAARWERKING'
                        ? t('Jaarwerking', 'Year team')
                        : t('Werkgroep', 'Working group')}
                  </Text>
                </View>
              ))}
            </CardList>
          </View>
        ) : null}

        {/* Apple eist dat je je account vanuit de app kan verwijderen (richtlijn
            5.1.1(v)). Het formulier staat op de site, met zijn eigen bevestiging,
            en opent hier in de app (`web.tsx`) en niet in Safari: de WebView deelt
            de sessie van de app, dus je staat meteen op het formulier. In Safari
            moest je eerst opnieuw inloggen, en daarop keurde Apple 1.7.2 af. */}
        <SettingGroup title="Account">
          <SettingRow
            icon={Settings2}
            label={t('Instellingen', 'Settings')}
            hint={t('Thema, taal, Home en meldingen', 'Theme, language, Home and notifications')}
            onPress={() => router.push('/voorkeuren')}
          />
          <SettingRow
            icon={UserRoundPen}
            label={t('Je gegevens op vtk.be', 'Your details on vtk.be')}
            hint={t('Gegevens wijzigen, verbonden apps en privacy', 'Change your details, connected apps and privacy')}
            onPress={() => void WebBrowser.openBrowserAsync(`${baseUrl()}/account`)}
          />
          <SettingRow
            icon={Trash2}
            danger
            label={t('Account verwijderen', 'Delete account')}
            hint={t('Wist je account, je profiel en wat de app over je bewaart', 'Erases your account, your profile and what the app keeps about you')}
            onPress={() => {
              openedDeletion.current = true;
              router.push({
                pathname: '/web',
                params: { url: `${baseUrl()}/account#privacy`, title: t('Account verwijderen', 'Delete account') },
              });
            }}
          />
        </SettingGroup>

        <Button
          label={t('Uitloggen', 'Log out')}
          variant="ghost"
          busy={signingOut}
          onPress={() => {
            setSigningOut(true);
            checkDeletion.current = false;
            openedDeletion.current = false;
            void signOut()
              .then(() => refresh())
              .catch((error: unknown) =>
                Alert.alert(
                  t('Uitloggen lukte niet', 'Could not log out'),
                  t(`${messageFor(error instanceof Error ? error : null)} Je bent nog ingelogd, en er is niets gewist.`, `${messageFor(error instanceof Error ? error : null)} You are still logged in, and nothing was erased.`),
                ),
              )
              .finally(() => setSigningOut(false));
          }}
        />
        <AppVersion locale={locale} />
      </HeadScroll>
    </>
  );
}

function initialsOf(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.xl, paddingBottom: SPACING.xxl },
  person: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  personText: { flex: 1, gap: SPACING.xs },
  avatar: { width: 56, height: 56, borderRadius: RADIUS.pill, backgroundColor: COLORS.paper2 },
  avatarEmpty: { alignItems: 'center', justifyContent: 'center' },
  initials: { ...TYPE.cardTitle, color: COLORS.strong },
  title: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },

  group: { gap: SPACING.sm },
  flex: { flex: 1 },
  shift: { paddingVertical: SPACING.md, gap: 2 },
  shiftName: { ...TYPE.body, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  lineRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 52, paddingVertical: SPACING.sm },
  groupName: { ...TYPE.body, color: COLORS.ink },
});
