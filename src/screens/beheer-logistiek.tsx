import { useFocusEffect } from 'expo-router';
import {
  Building2,
  CalendarDays,
  CalendarRange,
  ChartColumn,
  CheckCheck,
  ChevronRight,
  ClipboardCheck,
  Ellipsis,
  GlassWater,
  IdCard,
  Inbox,
  LayoutTemplate,
  Package,
  Route,
  ScanLine,
  Settings,
  ShoppingBasket,
  Truck,
  Type,
  Wine,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useRef } from 'react';
import { Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import type { AppLogisticsAdmin, AppLogisticsEntry, AppLogisticsShortcut, AppLogisticsTask } from '../api/contract';
import { fetchLogisticsAdmin } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { AdminMenuBar, AdminMenuPanel, useAdminMenu } from '../components/AdminMenu';
import { HeadScroll } from '../components/HeadScroll';
import { CARD_SHADOW } from '../components/HomeSection';
import { PageHead } from '../components/PageHead';
import { ErrorState, Loading, StaleNotice } from '../components/ui';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Beheer Logistiek: het beheer van de uitleendienst, voor wie
 * `logistiek.manage` heeft.
 *
 * Dezelfde opzet als Beheer (de admin van vtk.be). Native is wat je met een
 * telefoon in de hand wil weten en doen: vier grote knoppen voor het werk in de
 * loods, wat er te beslissen is (met het aantal), wat er vandaag buitengaat,
 * terugkomt en rijdt, en de zijbalk van logistiek.vtk.be/beheer als keuzelijst.
 *
 * **Een onderdeel zelf opent als de pagina van de site** (`/web`), zonder haar
 * kop en zijbalk. De regels (voorraad, beslissen per lijn, ritten) staan zo op
 * één plek, en alles wat op de site kan, kan hier ook.
 *
 * De cijfers komen van dezelfde telling als het overzicht op de site. Kom je
 * terug van een pagina, dan worden ze opnieuw opgehaald: wat je net goedkeurde,
 * staat er dan niet meer.
 */
export default function LogisticsAdminScreen() {
  const router = useTabRouter();
  const { locale } = useApp();
  const resource = useResource('beheer-logistiek', () => fetchLogisticsAdmin(locale), locale);
  const menu = useAdminMenu();

  // Bij het openen haalt de hook zelf op; enkel bij terugkomen nog eens.
  const { reload } = resource;
  const seen = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (seen.current) void reload();
      seen.current = true;
    }, [reload]),
  );

  const open = (url: string, title: string) => router.push({ pathname: '/web', params: { url, title } });

  const sections = resource.data?.sections ?? [];
  const head = (
    <PageHead title={t('Logistiek', 'Logistics')} inline>
      {sections.length > 0 ? <AdminMenuBar menu={menu} label={t('Alle onderdelen', 'All sections')} /> : null}
    </PageHead>
  );

  if (resource.loading && !resource.data) {
    return (
      <>
        {head}
        <Loading />
      </>
    );
  }
  if (!resource.data) {
    return (
      <>
        {head}
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      </>
    );
  }

  const data = resource.data;

  return (
    <HeadScroll
      head={head}
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={resource.refreshing} onRefresh={() => void resource.refresh()} />}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      <AdminMenuPanel
        menu={menu}
        sections={data.sections}
        onOpen={(link) => open(link.url, link.label)}
        renderIcon={(key, active) => {
          const Icon = SECTION_ICONS[key] ?? Ellipsis;
          return <Icon size={18} color={active ? COLORS.ink : COLORS.body} />;
        }}
      />

      <Shortcuts shortcuts={data.shortcuts} onOpen={open} />
      <Tasks tasks={data.tasks} onOpen={open} />
      <Today data={data} onOpen={open} />

      <Pressable
        accessibilityRole="link"
        onPress={() => open(data.adminUrl, t('Overzicht', 'Overview'))}
        style={({ pressed }) => [styles.footer, pressed && styles.pressed]}
      >
        <Text style={styles.body}>{t('Het overzicht zoals op de site', 'The overview as on the website')}</Text>
        <ChevronRight size={18} color={COLORS.muted} />
      </Pressable>
    </HeadScroll>
  );
}

/** Een pictogram per onderdeel en per groep van de zijbalk; een nieuw onderdeel krijgt de drie puntjes. */
const SECTION_ICONS: Record<string, LucideIcon> = {
  logikot: ClipboardCheck,
  events: CalendarRange,
  material: Package,
  requests: Inbox,
  inventory: Package,
  trips: Truck,
  drinks: GlassWater,
  drinksStock: Wine,
  drinksRequests: Inbox,
  calendar: CalendarDays,
  transportplanning: Route,
  other: Ellipsis,
  templates: LayoutTemplate,
  drivers: IdCard,
  stats: ChartColumn,
  collectengo: ShoppingBasket,
  provincie: Building2,
  texts: Type,
  settings: Settings,
};

const SHORTCUT_ICONS: Record<AppLogisticsShortcut['key'], LucideIcon> = {
  scan: ScanLine,
  logikot: ClipboardCheck,
  planning: Truck,
  calendar: CalendarDays,
};

/** Vier grote knoppen, twee per rij: wat je in de loods met je duim moet raken. */
function Shortcuts({
  shortcuts,
  onOpen,
}: {
  shortcuts: AppLogisticsShortcut[];
  onOpen: (url: string, title: string) => void;
}) {
  const rows: AppLogisticsShortcut[][] = [];
  for (let i = 0; i < shortcuts.length; i += 2) rows.push(shortcuts.slice(i, i + 2));
  return (
    <View style={styles.shortcuts}>
      {rows.map((row) => (
        <View key={row[0].key} style={styles.shortcutRow}>
          {row.map((shortcut) => {
            const Icon = SHORTCUT_ICONS[shortcut.key] ?? Ellipsis;
            return (
              <Pressable
                key={shortcut.key}
                accessibilityRole="button"
                accessibilityLabel={shortcut.label}
                onPress={() => onOpen(shortcut.url, shortcut.label)}
                style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}
              >
                <View style={styles.shortcutIcon}>
                  <Icon size={20} color={COLORS.onYellow} />
                </View>
                <Text style={styles.shortcutLabel} numberOfLines={2}>
                  {shortcut.label}
                </Text>
              </Pressable>
            );
          })}
          {row.length === 1 ? <View style={styles.flex} /> : null}
        </View>
      ))}
    </View>
  );
}

/** Enkel de taken met iets te doen; een rij nullen zegt niets. */
function Tasks({ tasks, onOpen }: { tasks: AppLogisticsTask[]; onOpen: (url: string, title: string) => void }) {
  const open = tasks.filter((task) => task.count > 0);
  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={styles.blockTitle}>
        {t('Te doen', 'To do')}
      </Text>
      {open.length === 0 ? (
        <View style={styles.done}>
          <CheckCheck size={20} color={COLORS.okInk} />
          <Text style={styles.body}>{t('Alles is afgehandeld.', 'Everything has been handled.')}</Text>
        </View>
      ) : (
        <View style={styles.card}>
          {open.map((task, index) => (
            <Pressable
              key={task.key}
              accessibilityRole="link"
              accessibilityLabel={`${task.count} ${task.label}. ${task.hint}`}
              onPress={() => onOpen(task.url, task.label)}
              style={({ pressed }) => [styles.row, index > 0 && styles.rowLine, pressed && styles.rowPressed]}
            >
              <View style={[styles.count, task.urgent && styles.countUrgent]}>
                <Text style={[styles.countText, task.urgent && styles.countTextUrgent]}>{task.count}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>{task.label}</Text>
                <Text style={styles.hint}>{task.hint}</Text>
              </View>
              <ChevronRight size={18} color={COLORS.muted} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

/** Wat er vandaag buitengaat, terugkomt en rijdt. */
function Today({ data, onOpen }: { data: AppLogisticsAdmin; onOpen: (url: string, title: string) => void }) {
  return (
    <View style={styles.block}>
      <Text accessibilityRole="header" style={styles.blockTitle}>
        {t('Vandaag', 'Today')} <Text style={styles.blockDate}>· {data.todayLabel}</Text>
      </Text>
      {data.today.length === 0 ? (
        <Text style={styles.hint}>{t('Niets gepland vandaag.', 'Nothing planned today.')}</Text>
      ) : (
        <View style={styles.card}>
          {data.today.map((entry, index) => (
            <Pressable
              key={entry.key}
              accessibilityRole="link"
              accessibilityLabel={`${kindLabel(entry.kind)}: ${entry.title}, ${entry.who}. ${entry.detail}`}
              onPress={() => onOpen(entry.url, entry.title)}
              style={({ pressed }) => [styles.entry, index > 0 && styles.rowLine, pressed && styles.rowPressed]}
            >
              <View style={[styles.kind, entry.kind === 'pickup' && styles.kindPickup, entry.kind === 'ride' && styles.kindRide]}>
                <Text style={[styles.kindText, entry.kind === 'pickup' && styles.kindTextPickup, entry.kind === 'ride' && styles.kindTextRide]}>
                  {kindLabel(entry.kind)}
                </Text>
              </View>
              <Text style={styles.rowTitle}>{entry.title}</Text>
              <Text style={styles.hint}>{entry.who}</Text>
              {entry.detail ? (
                <Text style={styles.detail} numberOfLines={2}>
                  {entry.detail}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function kindLabel(kind: AppLogisticsEntry['kind']): string {
  if (kind === 'pickup') return t('Afhaling', 'Pickup');
  if (kind === 'return') return t('Terugbrengen', 'Return');
  return t('Rit', 'Ride');
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.xl, paddingBottom: SPACING.xxl },
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  body: { ...TYPE.body, color: COLORS.body },
  hint: { ...TYPE.small, color: COLORS.muted },

  shortcuts: { gap: SPACING.md },
  shortcutRow: { flexDirection: 'row', gap: SPACING.md },
  shortcut: {
    flex: 1,
    gap: SPACING.md,
    minHeight: 104,
    padding: SPACING.lg,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    justifyContent: 'space-between',
    ...CARD_SHADOW,
  },
  shortcutIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutLabel: { fontFamily: FONTS.semibold, fontSize: 15, lineHeight: 19, color: COLORS.ink },

  block: { gap: SPACING.md },
  blockTitle: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  blockDate: { fontFamily: FONTS.regular, color: COLORS.muted },
  card: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },

  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  rowLine: { borderTopWidth: 1, borderTopColor: COLORS.line },
  rowPressed: { backgroundColor: COLORS.paper2 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 14.5, lineHeight: 20, color: COLORS.ink },
  count: {
    minWidth: 40,
    height: 40,
    paddingHorizontal: SPACING.sm,
    borderRadius: 12,
    backgroundColor: COLORS.paper2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countUrgent: { backgroundColor: COLORS.yellow },
  countText: { fontFamily: FONTS.bold, fontSize: 17, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  countTextUrgent: { color: COLORS.onYellow },

  entry: { gap: 3, paddingHorizontal: SPACING.lg, paddingVertical: SPACING.md },
  kind: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 2,
    marginBottom: 2,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.paper2,
  },
  kindPickup: { backgroundColor: COLORS.yellow },
  kindRide: { backgroundColor: COLORS.selected },
  kindText: { fontFamily: FONTS.semibold, fontSize: 11.5, color: COLORS.ink },
  kindTextPickup: { color: COLORS.onYellow },
  kindTextRide: { color: COLORS.onSelected },
  detail: { ...TYPE.small, fontSize: 12.5, color: COLORS.body },

  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
});
