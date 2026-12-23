import { ChevronDown, ChevronUp, ExternalLink, Search, X } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import type { AppAdminLink, AppAdminSection } from '../api/contract';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';
import { CARD_SHADOW } from './HomeSection';
import { HeadButton } from './PageHead';

/**
 * De lijst van onderdelen van een beheer, voor Meer › Beheer (de admin van
 * vtk.be) en Meer › Beheer Logistiek: bovenaan een keuzeveld en een zoekknop,
 * eronder de lijst per groep, in te klappen, of de zoekresultaten.
 */
export type AdminMenuState = ReturnType<typeof useAdminMenu>;

export function useAdminMenu() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());
  return {
    open,
    query,
    openGroups,
    toggle: () => setOpen((current) => !current),
    close: () => setOpen(false),
    setQuery,
    toggleSearch: () => {
      setQuery((current) => (current === null ? '' : null));
      setOpen(false);
    },
    toggleGroup: (key: string) =>
      setOpenGroups((current) => {
        const next = new Set(current);
        if (next.has(key)) next.delete(key);
        else next.add(key);
        return next;
      }),
  };
}

/** Het keuzeveld met de zoekknop, in de kop van het scherm. */
export function AdminMenuBar({ menu, label }: { menu: AdminMenuState; label: string }) {
  const { open, query } = menu;
  return (
    <View style={styles.nav}>
      {query === null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(`${label}, de onderdelen van het beheer`, `${label}, the sections of the admin`)}
          accessibilityState={{ expanded: open }}
          onPress={menu.toggle}
          style={({ pressed }) => [styles.navSelect, pressed && styles.pressed]}
        >
          <Text style={styles.navSelectLabel}>{label}</Text>
          {open ? <ChevronUp size={18} color={COLORS.ink} /> : <ChevronDown size={18} color={COLORS.ink} />}
        </Pressable>
      ) : (
        <View style={styles.navSelect}>
          <Search size={16} color={COLORS.muted} />
          <TextInput
            autoFocus
            value={query}
            onChangeText={menu.setQuery}
            placeholder={t('Zoek een onderdeel', 'Search a section')}
            placeholderTextColor={COLORS.muted}
            accessibilityLabel={t('Zoek een onderdeel van het beheer', 'Search a section of the admin')}
            style={styles.navInput}
            returnKeyType="search"
          />
        </View>
      )}
      <HeadButton
        accessibilityLabel={query === null ? t('Zoeken in het beheer', 'Search the admin') : t('Zoeken sluiten', 'Close search')}
        onPress={menu.toggleSearch}
      >
        {query === null ? <Search size={19} color={COLORS.ink} /> : <X size={19} color={COLORS.ink} />}
      </HeadButton>
    </View>
  );
}

/** Wat er onder de kop verschijnt: de zoekresultaten, de open lijst, of niets. */
export function AdminMenuPanel({
  menu,
  sections,
  onOpen,
  renderIcon,
}: {
  menu: AdminMenuState;
  sections: AppAdminSection[];
  onOpen: (link: AppAdminLink) => void;
  /**
   * Een eigen pictogram per onderdeel of groep (op sleutel). Zonder dit tekent de
   * lijst het SVG dat de server meestuurt.
   */
  renderIcon?: (key: string, active: boolean) => React.ReactNode;
}) {
  const icon = (key: string, svg: string | null | undefined, active = false) =>
    renderIcon ? <View style={styles.navIcon}>{renderIcon(key, active)}</View> : <NavIcon svg={svg} active={active} />;

  const link = (item: AppAdminLink, group?: string | null) => (
    <Pressable
      key={item.key}
      accessibilityRole={item.external ? 'link' : 'button'}
      accessibilityLabel={item.external ? t(`${item.label}, opent een browser`, `${item.label}, opens a browser`) : item.label}
      onPress={() => {
        menu.close();
        onOpen(item);
      }}
      style={({ pressed }) => [styles.menuLink, pressed && styles.menuLinkPressed]}
    >
      {icon(item.key, item.icon)}
      <View style={styles.flex}>
        <Text style={styles.menuLinkLabel} numberOfLines={1}>
          {item.label}
        </Text>
        {group ? <Text style={styles.hint}>{group}</Text> : null}
      </View>
      {item.external ? <ExternalLink size={14} color={COLORS.muted} /> : null}
    </Pressable>
  );

  if (menu.query !== null) {
    const needle = menu.query.trim().toLowerCase();
    const hits = sections.flatMap((section) =>
      section.links
        .filter(
          (item) =>
            needle === '' ||
            item.label.toLowerCase().includes(needle) ||
            (section.label ?? '').toLowerCase().includes(needle),
        )
        .map((item) => ({ item, group: section.label })),
    );
    return (
      <View style={styles.menu}>
        {hits.length === 0 ? (
          <Text style={styles.hint}>
            {t(`Geen onderdeel gevonden voor “${menu.query.trim()}”.`, `No section found for “${menu.query.trim()}”.`)}
          </Text>
        ) : (
          hits.map(({ item, group }) => link(item, group))
        )}
      </View>
    );
  }

  if (!menu.open) return null;

  return (
    <View style={styles.menu}>
      <Text style={styles.menuKicker}>{t('ALLES', 'ALL')}</Text>
      {sections.map((section) => {
        if (!section.label) return section.links.map((item) => link(item));
        const expanded = menu.openGroups.has(section.key);
        return (
          <View key={section.key}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded }}
              onPress={() => menu.toggleGroup(section.key)}
              style={({ pressed }) => [styles.menuGroup, pressed && styles.pressed]}
            >
              {icon(section.key, section.icon, expanded)}
              <Text style={[styles.menuGroupLabel, styles.flex, expanded && styles.menuGroupOpen]}>{section.label}</Text>
              {expanded ? <ChevronUp size={18} color={COLORS.ink} /> : <ChevronDown size={18} color={COLORS.muted} />}
            </Pressable>
            {expanded ? <View style={styles.menuChildren}>{section.links.map((item) => link(item))}</View> : null}
          </View>
        );
      })}
    </View>
  );
}

/**
 * Het pictogram uit de zijbalk van /admin, als SVG-tekst van de server
 * (`lib/admin-nav-icons.tsx` op de site): dezelfde tekens als op de site, en geen
 * tweede lijst die hier zou moeten meelopen. Een oudere server stuurt er geen.
 */
function NavIcon({ svg, active = false }: { svg?: string | null; active?: boolean }) {
  if (!svg) return null;
  return (
    <View style={styles.navIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SvgXml xml={svg} width={18} height={18} color={active ? COLORS.ink : COLORS.body} />
    </View>
  );
}


const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.6 },
  hint: { ...TYPE.small, color: COLORS.muted },
  nav: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.lg },
  navSelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    height: 48,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  navSelectLabel: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  navInput: { flex: 1, minWidth: 0, ...TYPE.body, color: COLORS.ink, paddingVertical: 0 },
  menu: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    ...CARD_SHADOW,
  },
  menuKicker: {
    fontFamily: FONTS.semibold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: COLORS.muted,
    paddingHorizontal: SPACING.sm,
    paddingBottom: SPACING.xs,
  },
  navIcon: { width: 20, alignItems: 'center' },
  menuGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: SPACING.sm,
  },
  menuGroupLabel: { fontFamily: FONTS.medium, fontSize: 16, color: COLORS.body },
  menuGroupOpen: { fontFamily: FONTS.semibold, color: COLORS.ink },
  menuChildren: {
    marginLeft: SPACING.md,
    paddingLeft: SPACING.sm,
    borderLeftWidth: 2,
    borderLeftColor: COLORS.yellow,
    marginBottom: SPACING.xs,
  },
  menuLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm + 2,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
  },
  menuLinkPressed: { backgroundColor: COLORS.paper2 },
  menuLinkLabel: { flexShrink: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
});
