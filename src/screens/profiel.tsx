import { Image } from 'expo-image';

import * as WebBrowser from 'expo-web-browser';
import { Bell, Coins, TicketCheck, Wrench } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { baseUrl } from '../api/client';
import { fetchProfile } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { signOut } from '../auth/session';
import { GlassScroll } from '../components/head';
import { Broodje } from '../components/icons/Broodje';
import { SegmentedControl } from '../components/SegmentedControl';
import { Button, Card, CardList, ListRow, ROW_ICON_INSET, RowIcon, Section } from '../components/ui';
import { formatDay, formatTimeRange } from '../format';
import { refreshPushRegistration } from '../push';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Profiel: wie je bent, en je shiften.
 *
 * Het staat onder Meer en niet meer als eigen tab. Je opent je profiel een paar
 * keer per jaar en niet een paar keer per dag; die plaats in de onderbalk is
 * beter besteed aan iets wat je wél dagelijks doet.
 *
 * In Glas (eind november 2026) zoals Instellingen op iOS: jij in een cel
 * bovenaan, daaronder gegroepeerde lijsten (je snelkoppelingen, je shiften, je
 * posten, wat op de site staat, de instellingen) en uitloggen in het rood.
 *
 * Wat hier níét in staat is even bewust als wat er wel in staat. Je gegevens
 * wijzigen, je privacygegevens opvragen en je verbonden apps beheren blijven op
 * de site. Dat zijn formulieren met eigen validatie en juridische gevolgen, en
 * die twee keer bouwen is twee keer kunnen mislopen; het is een beslissing en
 * geen achterstand.
 */
export default function ProfielScreen() {
  const router = useTabRouter();
  const { viewer, gate, refresh, locale, setLocale } = useApp();
  const [signingOut, setSigningOut] = useState(false);

  const profile = useResource('profiel', () => fetchProfile(locale), locale);

  // Het besturingssysteem kan een pushtoken vervangen zonder dat de app het
  // merkt, dus melden we een bestaand token bij elke start opnieuw aan. Dit
  // vraagt nooit om toestemming; dat gebeurt enkel via de knop hieronder.
  useEffect(() => {
    void refreshPushRegistration();
  }, []);

  const title = t('Profiel', 'Profile');

  if (!viewer) {
    return (
      <GlassScroll
        title={title}
        subtitle={t('Log in met je VTK-account', 'Log in with your VTK account')}
        contentContainerStyle={styles.content}
      >
        <Card>
          <Text style={styles.title}>{t('Nog niet ingelogd', 'Not logged in yet')}</Text>
          <Text style={styles.body}>
            {t('Je kan de app zonder account gebruiken om alles te lezen. Bestellen, tickets en je gegevens vragen wel een login. Dat gaat met hetzelfde account als op vtk.be, KU Leuven-login inbegrepen.', 'You can use the app without an account to read everything. Ordering, tickets and your details do need a login. That uses the same account as on vtk.be, KU Leuven login included.')}
          </Text>
          <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
        </Card>
        <Settings
          locale={locale}
          setLocale={setLocale}
          onOpenServer={() => router.push('/instellingen')}
        />
      </GlassScroll>
    );
  }

  const data = profile.data;

  const logOut = () => {
    if (signingOut) return;
    setSigningOut(true);
    void signOut()
      .then(() => refresh())
      .finally(() => setSigningOut(false));
  };

  return (
    <GlassScroll
      title={title}
      subtitle={viewer.email}
      refreshing={profile.refreshing}
      onRefresh={() => void profile.refresh()}
      contentContainerStyle={styles.content}
    >
      <Card>
        <View style={styles.person}>
          {viewer.avatarUrl ? (
            <Image cachePolicy="memory-disk" source={{ uri: viewer.avatarUrl }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={[styles.avatar, styles.avatarEmpty]}>
              <Text style={styles.initials} maxFontSizeMultiplier={1.4}>
                {initialsOf(viewer.name)}
              </Text>
            </View>
          )}
          <View style={styles.personText}>
            <Text style={styles.name}>{viewer.name}</Text>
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

      <CardList inset={0} separatorInset={ROW_ICON_INSET}>
        <ListRow
          leading={<RowIcon icon={TicketCheck} />}
          title={t('Mijn tickets', 'My tickets')}
          onPress={() => router.push('/tickets?tab=mijne')}
        />
        <ListRow
          leading={<RowIcon icon={Broodje} />}
          title={t('Mijn broodjes', 'My sandwiches')}
          onPress={() => router.push('/broodjes')}
        />
        <ListRow
          leading={<RowIcon icon={Coins} />}
          title={t('Mijn bonnetjes', 'My vouchers')}
          onPress={() => router.push('/bonnetjes')}
        />
        <ListRow
          leading={<RowIcon icon={Wrench} />}
          title={t('Shiften', 'Shifts')}
          onPress={() => router.push('/shiften')}
        />
        <ListRow
          leading={<RowIcon icon={Bell} />}
          title={t('Meldingen', 'Notifications')}
          onPress={() => router.push('/meldingen')}
        />
      </CardList>

      {data && data.upcomingShifts.length > 0 ? (
        <Section title={t('Jouw shiften', 'Your shifts')}>
          <CardList inset={0}>
            {data.upcomingShifts.map((shift) => (
              <ListRow
                key={shift.id}
                title={shift.name}
                subtitle={[`${formatDay(shift.start, locale)}, ${formatTimeRange(shift.start, shift.end, locale)}`, shift.location]
                  .filter(Boolean)
                  .join('\n')}
              />
            ))}
          </CardList>
        </Section>
      ) : null}

      {data && data.totalShifts > 0 ? (
        <CardList inset={0}>
          <ListRow title={t('Shiften gedaan', 'Shifts done')} value={String(data.totalShifts)} />
          {data.unpaidShiftsThisYear > 0 ? (
            <ListRow
              title={t('Nog uit te betalen dit jaar', 'Still to be paid out this year')}
              value={String(data.unpaidShiftsThisYear)}
            />
          ) : null}
        </CardList>
      ) : null}

      {viewer.groups.length > 0 ? (
        <Section title={t('Jouw posten en werkgroepen', 'Your positions and working groups')}>
          <CardList inset={0}>
            {viewer.groups.map((group) => (
              <ListRow
                key={group.id}
                title={group.name}
                value={
                  group.type === 'PRAESIDIUM'
                    ? t('Post', 'Board position')
                    : group.type === 'JAARWERKING'
                      ? t('Jaarwerking', 'Year team')
                      : t('Werkgroep', 'Working group')
                }
              />
            ))}
          </CardList>
        </Section>
      ) : null}

      <Section
        title={t('Op de site', 'On the website')}
        footer={t('Je gegevens wijzigen, je verbonden apps en je privacygegevens staan op de site. Die formulieren hebben hun eigen regels, en die willen we niet op twee plaatsen hebben.', 'Changing your details, your connected apps and your privacy data are on the website. Those forms have their own rules, and we do not want them in two places.')}
      >
        <CardList inset={0}>
          <ListRow
            title={t('Mijn account op vtk.be', 'My account on vtk.be')}
            accessory="external"
            onPress={() => void WebBrowser.openBrowserAsync(`${baseUrl()}/account`)}
          />
          {/* Apple eist dat je je account vanuit de app kan verwijderen (richtlijn
              5.1.1(v)). Dat formulier staat op de site, met zijn eigen bevestiging;
              een rechtstreekse link ernaartoe is wat Apple toelaat. */}
          <ListRow
            title={t('Account verwijderen', 'Delete account')}
            accessory="external"
            tone="danger"
            onPress={() => void WebBrowser.openBrowserAsync(`${baseUrl()}/account#privacy`)}
          />
        </CardList>
      </Section>

      <Settings
        locale={locale}
        setLocale={setLocale}
        onOpenServer={() => router.push('/instellingen')}
      />

      <CardList inset={0}>
        <ListRow
          title={t('Uitloggen', 'Log out')}
          tone="danger"
          accessibilityLabel={signingOut ? t('Bezig met uitloggen', 'Logging out') : undefined}
          accessory={signingOut ? <ActivityIndicator size="small" color={COLORS.muted} /> : 'none'}
          onPress={logOut}
        />
      </CardList>
    </GlassScroll>
  );
}

/**
 * De taal en de server. Elke taal staat in zichzelf ("Nederlands", "English"),
 * zodat wie de andere taal niet leest, de zijne toch vindt. Wisselen herstart de
 * app (`applyLanguage`).
 */
function Settings({
  locale,
  setLocale,
  onOpenServer,
}: {
  locale: 'nl' | 'en';
  setLocale: (locale: 'nl' | 'en') => void;
  onOpenServer: () => void;
}) {
  return (
    <Section title={t('Instellingen', 'Settings')}>
      <CardList inset={0}>
        <ListRow
          title={t('Taal', 'Language')}
          accessory={
            <SegmentedControl<'nl' | 'en'>
              size="small"
              accessibilityLabel={t('Taal', 'Language')}
              value={locale}
              onChange={(next) => {
                if (next !== locale) setLocale(next);
              }}
              segments={[
                { value: 'nl', label: 'Nederlands' },
                { value: 'en', label: 'English' },
              ]}
              style={styles.language}
            />
          }
        />
        <ListRow
          title="Server"
          subtitle={t('Standaard praat de app met vtk.be. Wijzig dit enkel om te testen tegen een andere omgeving.', 'By default the app talks to vtk.be. Only change this to test against another environment.')}
          accessibilityLabel={t('Server instellen', 'Set server')}
          onPress={onOpenServer}
        />
      </CardList>
    </Section>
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
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  person: { flexDirection: 'row', alignItems: 'center', gap: SPACING.lg },
  personText: { flex: 1, gap: 2 },
  avatar: { width: 56, height: 56, borderRadius: RADIUS.pill, backgroundColor: COLORS.paper2 },
  avatarEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.wash },
  initials: { ...TYPE.headline, fontFamily: FONTS.semibold, color: COLORS.strong },
  name: { ...TYPE.title3, color: COLORS.ink },
  title: { ...TYPE.headline, color: COLORS.ink },
  body: { ...TYPE.bodyText, color: COLORS.body },
  hint: { ...TYPE.subhead, color: COLORS.muted },
  language: { width: 200 },
});
