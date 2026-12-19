import { Tabs } from 'expo-router';
import { BookOpen, CalendarDays, House, LayoutGrid, Ticket, type LucideIcon } from 'lucide-react-native';
import { type ColorValue } from 'react-native';

import { TabBar } from '../../src/components/TabBar';
import { CONTENT_MAX, useWide } from '../../src/layout';
import { COLORS } from '../../src/theme/tokens';
import { t } from '../../src/i18n';

/**
 * De tabbalk: het enige wat deze app echt anders maakt dan de site.
 *
 * Elke tab hieronder is een map met een eigen stack erin, niet één scherm. Dat
 * staat uitgelegd in `src/navigation.ts`; kort: terugvegen popt een stack, dus
 * moet er onder elk scherm dat je opent het tabscherm liggen waar je vandaan
 * kwam. Dit bestand is het enige onder `app/` dat met de hand geschreven is; de
 * rest komt uit `npm run routes`.
 *
 * Vijf tabs, en elk daarvan is een van de redenen waarom er een app is:
 *
 * - **Home** is vandaag: wat is er open, en wat wacht er op mij.
 * - **Kalender** is wat er te doen is, met een ster om iets in je eigen lijst te
 *   zetten en in de agenda van je telefoon.
 * - **Studies** is alles rond je vakken, in drie tabbladen in de kop: samen
 *   blokken (wie van je vrienden er nu zit, en je eigen teller), de
 *   cursusdienst (reserveren en afhalen) en Burgieclan (de documenten van je
 *   vakken). Het is niet iets onder Meer, omdat je het tijdens het semester en
 *   de blok meerdere keren per dag opent; dat is precies het criterium waarmee de
 *   andere gekozen zijn. Tot november 2026 heette de tab Studeren en had ze enkel
 *   het eerste; `/studeren` verwijst nog door.
 * - **Tickets** is kopen én tonen, in twee segmenten. Ze staan samen omdat het in
 *   het hoofd van wie ze opent één zaak is; ze uit elkaar trekken zou betekenen
 *   dat je moet weten in welke van twee tabs je moet zijn voor je iets ziet.
 * - **Meer** draagt de hele CMS-boom plus foto's, shiften, piano, de mensen en je
 *   profiel. Alles wat je opzoekt in plaats van doet.
 *
 * Wat er bewust **niet** in staat: een aparte Profiel-tab. Die was een vijfde
 * plaats waard toen de app vooral de site was; nu is het één rij bovenaan Meer.
 * De scanknop en je bonnetjes staan bovenaan Home, want die wil je vanaf het
 * eerste scherm kunnen bereiken zonder eerst ergens in te duiken. Broodjes staat
 * als snelkoppeling op Home.
 *
 * De balk is een zwevende capsule van glas (optie A, eind november 2026), met
 * de actieve tab op een gele pil; in het navy thema is die pil navy met een geel
 * icoon (`COLORS.tabActive`). Je kan ook met je vinger over de balk schuiven.
 * De balk zelf staat in `src/components/TabBar.tsx`, en daar staat ook waarom
 * elk scherm onderaan plaats moet laten (`useTabBarSpace`, `TabBarSpacer`).
 */
export default function TabsLayout() {
  // Breed staat de balk links als zijbalk, en elk scherm in een kolom in het
  // midden (`src/layout.ts`).
  const wide = useWide();
  return (
    <Tabs
      /**
       * Teruggaan brengt je naar de tab waar je vandaan kwam, niet naar Home.
       * De standaard (`firstRoute`) stuurt je altijd naar de eerste tab, en dat
       * voelt als weggeslingerd worden.
       */
      backBehavior="history"
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarPosition: wide ? 'left' : 'bottom',
        sceneStyle: wide
          ? { backgroundColor: COLORS.paper, width: '100%', maxWidth: CONTENT_MAX, marginHorizontal: 'auto' }
          : { backgroundColor: COLORS.paper },
      }}
    >
      <Tabs.Screen
        name="(home)"
        options={{ title: 'Home', tabBarIcon: tabIcon(House) }}
      />
      <Tabs.Screen
        name="kalender"
        options={{
          title: t('Kalender', 'Calendar'),
          tabBarIcon: tabIcon(CalendarDays),
        }}
      />
      <Tabs.Screen
        name="studies"
        options={{
          title: 'Studies',
          tabBarIcon: tabIcon(BookOpen),
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          title: 'Tickets',
          tabBarIcon: tabIcon(Ticket),
        }}
      />
      <Tabs.Screen
        name="meer"
        options={{
          title: t('Meer', 'More'),
          tabBarIcon: tabIcon(LayoutGrid),
        }}
      />
    </Tabs>
  );
}

/** Het icoon van een tab; de pil erachter tekent `TabBar`. */
function tabIcon(Icon: LucideIcon) {
  return function TabIcon({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) {
    return <Icon color={typeof color === 'string' ? color : COLORS.muted} size={size} strokeWidth={focused ? 2.2 : 2} />;
  };
}
