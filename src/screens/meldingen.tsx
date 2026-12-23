
import { Bell } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppNotificationSettings, AppNotificationTopic } from '../api/contract';
import {
  fetchNotificationSettings,
  setCategoryFollow,
  setNotificationTopic,
} from '../api/endpoints';
import { useResource } from '../api/useResource';
import { PageHead } from '../components/PageHead';
import { ScreenState } from '../components/ScreenState';
import { BlokReminders } from '../components/BlokReminders';
import { inExamPeriod } from '../components/ExamLine';
import { SettingGroup, SettingSwitch } from '../components/SettingRow';
import { Button, Card, SectionHeading } from '../components/ui';
import { alertPushResult, disablePush, enablePush, pushIsOn } from '../push';
import { useApp } from '../state/app';
import { useTabRouter } from '../navigation';
import { COLORS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { CARD_SHADOW } from '../components/HomeSection';
import { AlmaReminders } from '../components/AlmaReminders';
import { LessonReminders } from '../components/LessonReminders';
import { LibraryReminders } from '../components/LibraryReminders';
import { HeadScroll } from '../components/HeadScroll';
import { t } from '../i18n';
import { todayKey } from '../monthGrid';

/**
 * Waarvoor je telefoon afgaat.
 *
 * Twee lagen, en het verschil is belangrijk genoeg om het uit te leggen op het
 * scherm zelf:
 *
 * 1. **De toestemming van je telefoon.** Staat die uit, dan komt er niets binnen,
 *    ongeacht wat er hieronder aangevinkt staat. Home vraagt ze één keer vanzelf
 *    zodra je ingelogd bent (`askPushOnce`); hier zet je ze later alsnog aan.
 * 2. **Welke van de berichten je wil.** Dat staat op de server, want de server
 *    beslist wat hij stuurt.
 *
 * De categorieën eronder zijn iets anders dan een schakelaar: dat is een
 * abonnement op nieuwe evenementen. Het is het enige bericht dat geen "je moet nu
 * iets doen" is, en het mag precies omdat je er zelf om vraagt, per categorie.
 */

/** De zinnen bij elk soort bericht. Ze staan hier omdat ze UI zijn, geen contract. */
const TOPICS: Record<AppNotificationTopic, { label: string; hint: string }> = {
  'theokot.open': {
    label: t('Broodjes gaan open', 'Sandwich orders open'),
    hint: t('Wanneer een nieuwe bestelronde opengaat. De deadline ligt uren voor het eten.', 'When a new ordering round opens. The deadline is hours before the meal.'),
  },
  'theokot.pickup': {
    label: t('Je broodje ligt klaar', 'Your sandwich is ready'),
    hint: t('Een kwartier nadat de afhaal begint.', 'A quarter of an hour after pickup starts.'),
  },
  'shift.reminder': {
    label: t('Je shift begint', 'Your shift starts'),
    hint: t('De dag ervoor en vlak voor de start. Komt ook per mail.', 'The day before and right before the start. Also sent by email.'),
  },
  'calendar.follow': {
    label: t('Nieuw in wat je volgt', 'New in what you follow'),
    hint: t('Wanneer er een evenement bijkomt in een categorie hieronder.', 'When an event is added to a category below.'),
  },
  'calendar.interest': {
    label: t('Herinnering aan wat je aanduidde', 'Reminder of what you marked'),
    hint: t('Een dag voor een evenement waar je een ster bij zette.', 'A day before an event you starred.'),
  },
  'calendar.ticketSales': {
    label: t('De ticketverkoop start', 'Ticket sales start'),
    hint: t('Wanneer de verkoop opengaat voor een evenement waar je een ster bij zette.', 'When sales open for an event you starred.'),
  },
  'study.pause': {
    label: t('Iemand vraagt pauze', 'Someone suggests a break'),
    hint: t(
      'Van een groepsgenoot die aan het blokken is. Tik erop om te zeggen dat je eraan komt; wie het vroeg, krijgt dat altijd te horen.',
      'From someone in your group who is studying. Tap it to say you are coming; whoever asked always hears about it.',
    ),
  },
  'study.cheer': {
    label: t('Iemand moedigt je aan', 'Someone cheers you on'),
    hint: t('Terwijl je aan het blokken bent, één keer per dag per persoon.', 'While you are studying, once a day per person.'),
  },
  'study.nudge': {
    label: t('Zou jij niet moeten studeren?', "Shouldn't you be studying?"),
    hint: t('Van een groepsgenoot, hoogstens drie keer per dag en niet na 21 uur.', 'From someone in your group, at most three times a day and not after 9 pm.'),
  },
  'study.visit': {
    label: t('Iemand was op bezoek', 'Someone came by'),
    hint: t(
      'Als een groepsgenoot een bloem, tekening of briefje op je eiland achterliet. Ook uit de praesidiumgroep, en hoogstens één keer per dag per persoon.',
      'When someone in your group left a flower, drawing or note on your island. Also from the praesidium group, and at most once a day per person.',
    ),
  },
  'study.luck': {
    label: t('Succes gewenst', 'Good luck wishes'),
    hint: t(
      'Als een groepsgenoot je succes wenst voor een examen, met of zonder eigen berichtje. Ook uit de praesidiumgroep, en één keer per examen per persoon.',
      'When someone in your group wishes you luck for an exam, with or without a message of their own. Also from the praesidium group, and once per exam per person.',
    ),
  },
  'study.praesidium': {
    label: t('Ook uit de praesidiumgroep', 'Also from the praesidium group'),
    hint: t(
      'Pauze, aanmoedigen en porren ook uit die groep. Zet je dit uit, dan krijg je die enkel nog uit je eigen groepen. Een bezoek op je eiland krijg je altijd, zolang "Iemand was op bezoek" aan staat.',
      'Breaks, cheers and nudges from that group too. Turn this off to only get them from your own groups. A visit to your island always comes through, as long as "Someone came by" is on.',
    ),
  },
  'spel.duel': {
    label: t('Uitdagingen van vrienden', 'Challenges from friends'),
    hint: t('Als een vriend je uitdaagt in een spelletje, of jouw uitdaging speelde.', 'When a friend challenges you to a game, or played yours.'),
  },
  'friend.request': {
    label: t('Vriendschapsverzoeken', 'Friend requests'),
    hint: t(
      'Als iemand je op naam vond en je vriend wil worden, of jouw verzoek aanvaardde.',
      'When someone found you by name and wants to be your friend, or accepted your request.',
    ),
  },
};

/** Van een groepsgenoot in Samen blokken: die staan in een eigen lijst. */
const isStudy = (topic: AppNotificationTopic) => topic.startsWith('study.');

export default function MeldingenScreen() {
  const router = useTabRouter();
  const { locale, viewer, bootstrap } = useApp();
  // `deel=lessen`: de bel boven je planning.
  const { deel } = useLocalSearchParams<{ deel?: string }>();
  const resource = useResource(
    'meldingen',
    () =>
      viewer ? fetchNotificationSettings(locale) : Promise.reject(new Error(t('Niet ingelogd', 'Not logged in'))),
    `${locale}:${viewer?.id ?? 'anon'}`,
  );

  const [topics, setTopics] = useState<Record<string, boolean>>({});
  const [follows, setFollows] = useState<string[] | null>(null);
  const [pushOn, setPushOn] = useState(pushIsOn);
  const [busy, setBusy] = useState(false);

  if (!viewer) {
    return (
      <>
        <HeadScroll head={<PageHead title={t('Meldingen', 'Notifications')} />} contentContainerStyle={styles.content} style={styles.root}>
          <Card>
            <Text style={styles.title}>{t('Log eerst in', 'Log in first')}</Text>
            <Text style={styles.body}>{t('Meldingen hangen aan je account en aan je toestel.', 'Notifications are linked to your account and your device.')}</Text>
            <Button label={t('Inloggen', 'Log in')} onPress={() => router.push('/inloggen')} />
          </Card>
          {/* Deze staan op het toestel en vragen geen account. */}
          <OnDevice />
        </HeadScroll>
      </>
    );
  }

  if (resource.loading) return <ScreenState title={t('Meldingen', 'Notifications')} resource={resource} label={t('Instellingen ophalen', 'Loading settings')} />;
  if (!resource.data) {
    return <ScreenState title={t('Meldingen', 'Notifications')} resource={resource} />;
  }

  const settings = resource.data;
  const followed = follows ?? settings.followedCategories;
  const enabledFor = (topic: AppNotificationTopic) =>
    topics[topic] ?? settings.topics.find((entry) => entry.topic === topic)?.enabled ?? true;

  /**
   * De schakelaar meteen omzetten en pas daarna wegschrijven. Wachten op het
   * rondje zou een schakelaar opleveren die een halve seconde terugspringt, en
   * dat leest als "het werkte niet".
   */
  const toggleTopic = (topic: AppNotificationTopic, next: boolean) => {
    setTopics((current) => ({ ...current, [topic]: next }));
    void setNotificationTopic(topic, next).catch(() => {
      setTopics((current) => ({ ...current, [topic]: !next }));
      Alert.alert(t('Niet opgeslagen', 'Not saved'), t('Die instelling kon niet bewaard worden. Probeer opnieuw.', 'That setting could not be saved. Try again.'));
    });
  };

  const toggleFollow = (slug: string, next: boolean) => {
    setFollows(next ? [...followed, slug] : followed.filter((item) => item !== slug));
    void setCategoryFollow(slug, next).catch(() => {
      setFollows(followed);
      Alert.alert(t('Niet opgeslagen', 'Not saved'), t('Die categorie kon niet bewaard worden. Probeer opnieuw.', 'That category could not be saved. Try again.'));
    });
  };

  const togglePush = async () => {
    setBusy(true);
    try {
      if (pushOn) {
        await disablePush();
        setPushOn(false);
        return;
      }
      const result = await enablePush();
      setPushOn(result === 'on');
      if (result !== 'on') alertPushResult(result);
    } finally {
      setBusy(false);
    }
  };

  const deviceFirst = !pushOn || deel === 'lessen' || inExamPeriod(todayKey());
  // In een browser gelden de keuzes voor je telefoon, dus daar staat niets gedimd.
  const asleep = !pushOn && Platform.OS !== 'web';
  const onDevice = <OnDevice planning={bootstrap?.abilities?.planning === true} lessons={deel === 'lessen'} />;

  const topicList = (entries: AppNotificationSettings['topics']) =>
    entries.map((entry) => {
      const copy = TOPICS[entry.topic];
      if (!copy) return null;
      return (
        <SettingSwitch
          key={entry.topic}
          label={copy.label}
          hint={copy.hint}
          value={enabledFor(entry.topic)}
          onChange={(next) => toggleTopic(entry.topic, next)}
        />
      );
    });

  return (
    <>
      <HeadScroll head={<PageHead title={t('Meldingen', 'Notifications')} subtitle={t('Waarvoor je telefoon afgaat', 'What your phone notifies you about')} />} contentContainerStyle={styles.content} style={styles.root}>
        {Platform.OS === 'web' ? (
          // In de browser (app.vtk.be) komen er geen pushberichten; wat je hier kiest,
          // geldt voor de app op je telefoon.
          <Card>
            <View style={styles.headRow}>
              <Bell color={COLORS.strong} size={20} />
              <Text style={styles.title}>{t('Op je telefoon', 'On your phone')}</Text>
            </View>
            <Text style={styles.body}>
              {t(
                'Meldingen komen binnen in de app op je telefoon, niet in de browser. Wat je hieronder kiest, geldt daar.',
                'Notifications arrive in the app on your phone, not in the browser. What you choose below applies there.',
              )}
            </Text>
          </Card>
        ) : (
          <Card featured={!pushOn}>
            <View style={styles.headRow}>
              <Bell color={COLORS.strong} size={20} />
              <Text style={styles.title}>{t('Pushberichten', 'Push notifications')}</Text>
            </View>
            <Text style={styles.body}>
              {pushOn
                ? t('Dit toestel staat aangemeld. Hieronder kies je welke berichten je wil.', 'This device is registered. Choose below which notifications you want.')
                : t('Zonder dit komt er niets binnen van VTK of van je blokgroepen, hoe je het hieronder ook instelt.', 'Without this nothing comes in from VTK or your study groups, no matter how you set it up below.')}
            </Text>
            <Button
              label={pushOn ? t('Uitzetten op dit toestel', 'Turn off on this device') : t('Aanzetten', 'Turn on')}
              variant={pushOn ? 'ghost' : 'primary'}
              busy={busy}
              onPress={() => void togglePush()}
            />
          </Card>
        )}

        {/* Eerst wat van vtk.be komt (en de pushberichten hierboven nodig heeft), dan wat je
            telefoon zelf plant. In de blok, vanaf de bel boven je planning en zolang push uit staat,
            omgekeerd: dan is dat wat je zoekt, of het enige dat werkt. */}
        {deviceFirst ? onDevice : null}
        <View style={[styles.server, asleep && styles.asleep]}>
        <SettingGroup title={t('Van VTK', 'From VTK')}>
          {topicList(settings.topics.filter((entry) => !isStudy(entry.topic)))}
        </SettingGroup>

        {settings.topics.some((entry) => isStudy(entry.topic)) ? (
          <SettingGroup title={t('Uit je blokgroepen', 'From your study groups')}>
            {topicList(settings.topics.filter((entry) => isStudy(entry.topic)))}
          </SettingGroup>
        ) : null}


        </View>
        {deviceFirst ? null : onDevice}

        <SectionHeading>{t('Categorieën volgen', 'Follow categories')}</SectionHeading>
        <Text style={styles.hint}>
          {t('Een bericht wanneer er een evenement bijkomt in een categorie die je volgt. Tik om aan of uit te zetten.', 'A notification when an event is added to a category you follow. Tap to turn it on or off.')}
        </Text>
        <View style={styles.chips}>
          {settings.categories.map((category) => {
            const active = followed.includes(category.slug);
            return (
              <Pressable
                key={category.slug}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={
                  active ? t(`${category.name} niet meer volgen`, `Stop following ${category.name}`) : t(`${category.name} volgen`, `Follow ${category.name}`)
                }
                onPress={() => toggleFollow(category.slug, !active)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>
                  {category.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {settings.categories.length === 0 ? (
          <Text style={styles.hint}>{t('Er staan nog geen categorieën klaar.', 'There are no categories yet.')}</Text>
        ) : null}

      </HeadScroll>
    </>
  );
}

/** De meldingen die je telefoon zelf plant: ze werken ook zonder pushberichten. De blokkalender vraagt een login. */
function OnDevice({ planning = false, lessons = false }: { planning?: boolean; lessons?: boolean }) {
  // Een browser (app.vtk.be) kan ze niet plannen.
  if (Platform.OS === 'web') return null;
  const examsFirst = !lessons && inExamPeriod(todayKey());
  return (
    <>
      {planning && examsFirst ? <BlokReminders /> : null}
      {planning ? <LessonReminders /> : null}
      {planning && !examsFirst ? <BlokReminders /> : null}
      <View style={styles.group}>
        <SectionHeading>{t('Bibliotheek', 'Library')}</SectionHeading>
        <LibraryReminders />
      </View>
      <View style={styles.group}>
        <SectionHeading>Alma</SectionHeading>
        <AlmaReminders />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.lg, paddingBottom: SPACING.xxl },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  group: { gap: SPACING.sm },
  server: { gap: SPACING.lg },
  // Push staat uit: je keuzes blijven staan en je kan ze wijzigen, maar er komt niets.
  asleep: { opacity: 0.45 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  chip: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  chipActive: { backgroundColor: COLORS.yellow, borderColor: COLORS.yellow },
  chipLabel: { ...TYPE.small, color: COLORS.body },
  chipLabelActive: { color: COLORS.onYellow, fontFamily: TYPE.cardTitle.fontFamily },

  title: { ...TYPE.cardTitle, color: COLORS.ink },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },
});
