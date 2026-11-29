import * as WebBrowser from 'expo-web-browser';
import { Image } from 'expo-image';
import { ArrowUpRight, ChevronDown, ChevronUp, LockKeyhole, Search } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, SvgXml } from 'react-native-svg';

import { ApiError } from '../api/client';
import type { AppAdminBoDue, AppAdminLink, AppAdminSection, AppAdminTile } from '../api/contract';
import { fetchAdminDashboard, openDoor } from '../api/endpoints';
import { messageFor, useResource } from '../api/useResource';
import { Columns } from '../components/Columns';
import { GlassScroll } from '../components/head';
import { IconButton } from '../components/IconButton';
import { SearchField } from '../components/SearchField';
import {
  CardList,
  ErrorState,
  ListRow,
  Loading,
  ROW_ICON_INSET,
  RowIcon,
  Section,
  StaleNotice,
} from '../components/ui';
import { useTabRouter } from '../navigation';
import { useApp } from '../state/app';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * Beheer: de admin van vtk.be, voor wie er rechten voor heeft.
 *
 * Tot november 2026 zat de admin bewust niet in de app (regel 3). Wat er nu in
 * staat, is wat je met een telefoon in je hand doet als praesidiumlid: de deur
 * openen, zien wat je post nog naar het BO moet brengen, je snelkoppelingen, en
 * snel een onderdeel openen om iets na te kijken. Dat deel is native.
 *
 * **Een onderdeel zelf opent als de pagina van de site** (`/web`), zonder haar kop
 * en zijbalk. Dat is een keuze en geen achterstand: de admin is tientallen
 * schermen met tabellen, formulieren en bevestigingen, en elke regel erin hoort
 * op één plek te leven. De lijst hier is wel exact de zijbalk van /admin voor
 * jou: dezelfde groepen, dezelfde volgorde, gefilterd op je rechten door de
 * server (`visibleAdminNav`).
 *
 * **Het volgt /admin op een telefoon** (`app/[locale]/admin/page.tsx`), in de taal
 * van Glas (eind november 2026): de deur met het slotje, de BO-resultaten als
 * gegroepeerde lijst met een navy rand (op de site een gele rand links), en de
 * snelkoppelingen in hun banen, elk met een vierkantje: navy voor je post, een
 * navy kader voor "Voor iedereen", grijs voor wat van jou is. Op de site is je
 * post geel en "Voor iedereen" navy; geel is in Glas geen kleur voor een baan, en
 * twee keer navy was niet uit elkaar te houden. De tegels staan op een telefoon
 * onder elkaar, zoals het raster van de site (`minmax(180px, 1fr)`) daar één
 * kolom breed is; op een tablet staan ze in twee kolommen, breed in drie.
 *
 * **De onderdelen staan onder de titel**, zoals op /admin op een telefoon:
 * "Overzicht" met een pijltje, en een zoekknop ernaast. Open is het de zijbalk van
 * /admin als gegroepeerde lijst, per groep in te klappen; zoeken filtert alle
 * onderdelen op naam. Tot november 2026 stond dezelfde lijst onder de tegels.
 */
export default function BeheerScreen() {
  const router = useTabRouter();
  const { locale } = useApp();
  const resource = useResource('beheer', () => fetchAdminDashboard(locale), locale);
  const [door, setDoor] = useState<{ busy: boolean; message: string | null; ok: boolean }>({
    busy: false,
    message: null,
    ok: false,
  });
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState<string | null>(null);
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set());

  const title = t('Beheer', 'Admin');
  const sections = resource.data?.sections ?? [];
  // Onder de grote titel, die bij het scrollen wegschuift (de kleine titel in de
  // balk neemt het over): de keuzelijst en het zoeken, zodat er zoveel mogelijk
  // van het dashboard in beeld past.
  const nav =
    sections.length > 0 ? (
      <View style={styles.nav}>
        {query === null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Overzicht, de onderdelen van de admin', 'Overview, the sections of the admin')}
            accessibilityState={{ expanded: menu }}
            onPress={() => setMenu(!menu)}
            style={({ pressed }) => [styles.navSelect, pressed && styles.pressed]}
          >
            <Text style={styles.navSelectLabel} maxFontSizeMultiplier={1.6}>
              {t('Overzicht', 'Overview')}
            </Text>
            {menu ? <ChevronUp size={18} color={COLORS.strong} /> : <ChevronDown size={18} color={COLORS.strong} />}
          </Pressable>
        ) : (
          <SearchField
            autoFocus
            value={query}
            onChange={setQuery}
            placeholder={t('Zoek een onderdeel', 'Search a section')}
            label={t('Zoek een onderdeel van de admin', 'Search a section of the admin')}
            style={styles.navSearch}
          />
        )}
        {query === null ? (
          <IconButton
            icon={Search}
            accessibilityLabel={t('Zoeken in de admin', 'Search the admin')}
            onPress={() => {
              setQuery('');
              setMenu(false);
            }}
          />
        ) : (
          // Een woord en geen kruisje: het zoekveld heeft zelf al een kruisje om
          // te wissen, en twee naast elkaar zeggen niet welk wat doet.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Zoeken sluiten', 'Close search')}
            onPress={() => {
              setQuery(null);
              setMenu(false);
            }}
            hitSlop={8}
            style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
          >
            <Text style={styles.cancelLabel} maxFontSizeMultiplier={1.6}>
              {t('Annuleren', 'Cancel')}
            </Text>
          </Pressable>
        )}
      </View>
    ) : null;

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (!resource.data) {
    return (
      <GlassScroll title={title} contentContainerStyle={styles.content}>
        {resource.loading ? (
          <Loading />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const data = resource.data;

  const openLink = (link: { url: string; label: string; external: boolean }) => {
    if (link.external || !isSite(link.url, data.adminUrl)) void WebBrowser.openBrowserAsync(link.url);
    else router.push({ pathname: '/web', params: { url: link.url, title: link.label } });
  };

  const pressDoor = async () => {
    setDoor({ busy: true, message: null, ok: false });
    try {
      await openDoor();
      setDoor({ busy: false, message: t('De deur is open.', 'The door is open.'), ok: true });
    } catch (error) {
      setDoor({ busy: false, message: doorError(error), ok: false });
    }
  };

  const tileSections = groupTiles(data.tiles);

  return (
    <GlassScroll
      title={title}
      headChildren={nav}
      width="dashboard"
      refreshing={resource.refreshing}
      onRefresh={() => void resource.refresh()}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
    >
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      {query !== null ? (
        <SearchResults sections={data.sections} query={query} onOpen={openLink} />
      ) : menu ? (
        <NavMenu
          sections={data.sections}
          open={openGroups}
          onToggle={(key) =>
            setOpenGroups((current) => {
              const next = new Set(current);
              if (next.has(key)) next.delete(key);
              else next.add(key);
              return next;
            })
          }
          onOpen={(link) => {
            setMenu(false);
            openLink(link);
          }}
        />
      ) : null}

      {/* De deur en de BO-resultaten: onder elkaar op een telefoon, naast elkaar op een tablet. */}
      {data.canOpenDoor || data.boDue.length > 0 ? (
        <Columns max={2}>
          {data.canOpenDoor ? (
            <Section title={t('Deur', 'Door')}>
              <CardList>
                <View style={styles.door}>
                  <RowIcon icon={LockKeyhole} />
                  <Text style={[styles.doorText, door.message && !door.ok && styles.error, door.ok && styles.ok]}>
                    {door.message ?? t('Open de voordeur op afstand.', 'Open the front door remotely.')}
                  </Text>
                  <PillButton
                    label={door.busy ? t('Openen...', 'Opening...') : t('Deur openen', 'Open door')}
                    disabled={door.busy}
                    onPress={() => void pressDoor()}
                  />
                </View>
              </CardList>
            </Section>
          ) : null}
          {data.boDue.length > 0 ? <BoDue items={data.boDue} onOpen={openLink} adminUrl={data.adminUrl} /> : null}
        </Columns>
      ) : null}

      <Section
        title={t('Snelkoppelingen', 'Shortcuts')}
        right={
          data.tilesUrl ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Snelkoppelingen aanpassen', 'Edit shortcuts')}
              onPress={() => openLink({ url: data.tilesUrl!, label: t('Snelkoppelingen', 'Shortcuts'), external: false })}
              hitSlop={8}
              style={({ pressed }) => [pressed && styles.pressed]}
            >
              <Text style={styles.edit} maxFontSizeMultiplier={1.6}>
                {t('Aanpassen', 'Edit')}
              </Text>
            </Pressable>
          ) : undefined
        }
      >
        {tileSections.length === 0 ? (
          <Text style={styles.hint}>
            {t('Nog geen tegels. Voeg er een toe of vraag een beheerder om standaardtegels.', 'No tiles yet. Add one or ask an admin for default tiles.')}
          </Text>
        ) : null}
        {tileSections.map((section) => (
          <View key={section.label} style={styles.lane}>
            <View style={styles.laneHead}>
              <View
                style={[
                  styles.laneDot,
                  section.kind === 'global' && styles.laneDotGlobal,
                  section.kind === 'group' && styles.laneDotGroup,
                ]}
              />
              <Text style={styles.laneTitle} numberOfLines={1}>
                {section.label}
              </Text>
              {section.hint ? (
                <Text style={styles.laneSub} numberOfLines={1}>
                  {section.hint}
                </Text>
              ) : null}
              <Text style={styles.laneCount}>{section.tiles.length}</Text>
            </View>
            {/* Eén kolom op een telefoon, twee op een tablet, drie breed. */}
            <Columns gap={SPACING.md}>
              {section.tiles.map((tile) => (
                <Tile key={tile.id} tile={tile} onPress={() => openLink(tile)} />
              ))}
            </Columns>
          </View>
        ))}
      </Section>

      <CardList inset={0}>
        <ListRow
          title={t('Het dashboard zoals op de site', 'The dashboard as on the website')}
          onPress={() => router.push({ pathname: '/web', params: { url: data.adminUrl, title: t('Beheer', 'Admin') } })}
        />
      </CardList>
    </GlassScroll>
  );
}

/** Zover springt een onderdeel van een groep in, zodat je ziet waar de groep ophoudt. */
const CHILD_INDENT = 28;
/** Het vierkantje met het pictogram, even groot als `RowIcon`. */
const ICON = 30;

/** Waar de tekst van een rij begint, en dus de haarlijn erboven. */
function textInset(hasIcon: boolean, child: boolean): number {
  const lead = (child ? CHILD_INDENT : 0) + (hasIcon ? ICON : 0);
  return SPACING.lg + (lead > 0 ? lead + SPACING.md : 0);
}

/**
 * De zijbalk van /admin als gegroepeerde lijst: per groep een rij die openklapt,
 * met haar onderdelen ingesprongen eronder; een los onderdeel (`label: null`)
 * meteen als rij.
 */
function NavMenu({
  sections,
  open,
  onToggle,
  onOpen,
}: {
  sections: AppAdminSection[];
  open: Set<string>;
  onToggle: (key: string) => void;
  onOpen: (link: AppAdminLink) => void;
}) {
  const rows: { key: string; inset: number; node: React.ReactNode }[] = [];
  for (const section of sections) {
    if (!section.label) {
      for (const link of section.links) {
        rows.push({
          key: `${section.key}/${link.key}`,
          inset: textInset(Boolean(link.icon), false),
          node: <NavLinkRow link={link} onOpen={onOpen} />,
        });
      }
      continue;
    }
    const expanded = open.has(section.key);
    rows.push({
      key: section.key,
      inset: textInset(Boolean(section.icon), false),
      node: (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={() => onToggle(section.key)}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <NavIcon svg={section.icon} />
          <Text style={[styles.rowTitle, expanded && styles.rowTitleOpen]}>{section.label}</Text>
          {expanded ? <ChevronUp size={18} color={COLORS.strong} /> : <ChevronDown size={18} color={COLORS.muted} />}
        </Pressable>
      ),
    });
    if (expanded) {
      for (const link of section.links) {
        rows.push({
          key: `${section.key}/${link.key}`,
          inset: textInset(Boolean(link.icon), true),
          node: <NavLinkRow link={link} child onOpen={onOpen} />,
        });
      }
    }
  }

  return (
    <Section title={t('Alles', 'All')}>
      <View style={styles.cell}>
        {rows.map((row, index) => (
          <View key={row.key}>
            {index > 0 ? <View style={[styles.separator, { left: row.inset }]} /> : null}
            {row.node}
          </View>
        ))}
      </View>
    </Section>
  );
}

function NavLinkRow({
  link,
  child = false,
  onOpen,
}: {
  link: AppAdminLink;
  child?: boolean;
  onOpen: (link: AppAdminLink) => void;
}) {
  const icon = <NavIcon svg={link.icon} />;
  return (
    <ListRow
      title={link.label}
      titleLines={1}
      leading={child ? <View style={styles.childLead}>{icon}</View> : icon}
      accessory={link.external ? 'external' : 'chevron'}
      onPress={() => onOpen(link)}
    />
  );
}

/**
 * Het pictogram uit de zijbalk van /admin, als SVG-tekst van de server
 * (`lib/admin-nav-icons.tsx` op de site): dezelfde tekens als op de site, en geen
 * tweede lijst die hier zou moeten meelopen. Een oudere server stuurt er geen.
 * Navy op een navy waas, zoals `RowIcon`.
 */
function NavIcon({ svg }: { svg?: string | null }) {
  if (!svg) return null;
  return (
    <View style={styles.navIcon} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <SvgXml xml={svg} width={17} height={17} color={COLORS.strong} />
    </View>
  );
}

/** Zoeken over alle onderdelen, op naam en op de naam van de groep. */
function SearchResults({
  sections,
  query,
  onOpen,
}: {
  sections: AppAdminSection[];
  query: string;
  onOpen: (link: AppAdminLink) => void;
}) {
  const needle = query.trim().toLowerCase();
  const hits = sections.flatMap((section) =>
    section.links
      .filter(
        (link) =>
          needle === '' ||
          link.label.toLowerCase().includes(needle) ||
          (section.label ?? '').toLowerCase().includes(needle),
      )
      .map((link) => ({ link, group: section.label, key: `${section.key}/${link.key}` })),
  );
  if (hits.length === 0) {
    return (
      <Text style={styles.hint}>{t(`Geen onderdeel gevonden voor “${query.trim()}”.`, `No section found for “${query.trim()}”.`)}</Text>
    );
  }
  return (
    <CardList inset={0} separatorInset={hits.some((hit) => hit.link.icon) ? ROW_ICON_INSET : SPACING.lg}>
      {hits.map(({ link, group, key }) => {
        const spoken = [link.label, group].filter(Boolean).join(', ');
        return (
          <ListRow
            key={key}
            title={link.label}
            titleLines={1}
            subtitle={group}
            leading={<NavIcon svg={link.icon} />}
            accessory={link.external ? 'external' : 'chevron'}
            accessibilityLabel={
              link.external ? t(`${spoken}, opent een browser`, `${spoken}, opens a browser`) : undefined
            }
            onPress={() => onOpen(link)}
          />
        );
      })}
    </CardList>
  );
}

/** Een tegel zoals `.vtk-shortcut-tile`: de gekleurde chip, de naam, en de host gedempt eronder. */
function Tile({ tile, onPress }: { tile: AppAdminTile; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={tile.external ? t(`${tile.label}, opent een browser`, `${tile.label}, opens a browser`) : tile.label}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
    >
      <View style={[styles.chip, { backgroundColor: tile.chip.background }]}>
        {tile.imageUrl ? (
          <Image cachePolicy="memory-disk" source={{ uri: tile.imageUrl }} style={styles.chipImage} contentFit="contain" />
        ) : (
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
            <Path
              d={tile.iconPath}
              stroke={tile.chip.foreground}
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        )}
      </View>
      <Text style={styles.tileLabel} numberOfLines={2}>
        {tile.label}
      </Text>
      <Text style={styles.tileHost} numberOfLines={1}>
        {tile.host ?? hostOf(tile.url)}
      </Text>
      {tile.external ? <ArrowUpRight size={16} color={COLORS.muted} style={styles.tileExternal} /> : null}
    </Pressable>
  );
}

/**
 * `.vtk-bo-due`: per post de activiteiten waarvan het resultaat nog naar het BO
 * moet. Een gegroepeerde lijst met de navy rand van een uitgelichte kaart: dit is
 * wat er op je wacht.
 */
function BoDue({
  items,
  onOpen,
  adminUrl,
}: {
  items: AppAdminBoDue[];
  onOpen: (link: { url: string; label: string; external: boolean }) => void;
  adminUrl: string;
}) {
  const posts = new Map<string, AppAdminBoDue[]>();
  for (const item of items) posts.set(item.post, [...(posts.get(item.post) ?? []), item]);
  const single = posts.size === 1;
  return (
    <Section title={t('Nog te brengen resultaten', 'Results still to hand in')}>
      {[...posts.entries()].map(([post, list]) => (
        <View key={post} style={styles.boPost}>
          {!single ? <Text style={styles.boPostName}>{post}</Text> : null}
          <CardList inset={0} style={styles.boList}>
            {list.map((due, index) => {
              const external = !isSite(due.url, adminUrl);
              return (
                <ListRow
                  key={`${due.activity}-${index}`}
                  title={due.activity}
                  subtitle={due.detail}
                  accessory={external ? 'external' : 'chevron'}
                  accessibilityLabel={
                    external
                      ? t(`${due.activity}, rekenblad openen in Drive`, `${due.activity}, open spreadsheet in Drive`)
                      : due.activity
                  }
                  onPress={() => onOpen({ url: due.url, label: due.activity, external })}
                />
              );
            })}
          </CardList>
        </View>
      ))}
    </Section>
  );
}

/** `.vtk-tile-btn` gevuld: een kleine navy pil, voor de deur. */
function PillButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.pill, (pressed || disabled) && styles.pressed]}
    >
      <Text style={styles.pillLabel} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
    </Pressable>
  );
}

function groupTiles(tiles: AppAdminTile[]) {
  const sections = new Map<string, { kind?: AppAdminTile['sectionKind']; hint?: string; tiles: AppAdminTile[] }>();
  for (const tile of tiles) {
    const section = sections.get(tile.section) ?? { kind: tile.sectionKind, hint: tile.sectionHint, tiles: [] };
    section.tiles.push(tile);
    sections.set(tile.section, section);
  }
  return [...sections.entries()].map(([label, section]) => ({ label, ...section }));
}

function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function isSite(url: string, adminUrl: string): boolean {
  try {
    return new URL(url).origin === new URL(adminUrl).origin;
  } catch {
    return false;
  }
}

function doorError(error: unknown): string {
  if (!(error instanceof ApiError)) return t('Geen verbinding. Probeer het opnieuw.', 'No connection. Try again.');
  switch (error.code) {
    case 'not_configured':
      return t('De deurscanner is nog niet ingesteld (Beheer, IT).', 'The door scanner is not set up yet (Admin, IT).');
    case 'unreachable':
      return t('De deurscanner is niet bereikbaar. Staat de Pi aan?', 'The door scanner is unreachable. Is the Pi on?');
    case 'pi_error':
      return t('De deurscanner gaf een fout terug.', 'The door scanner returned an error.');
    case 'FORBIDDEN':
      return t('Je mag de deur niet op afstand openen.', 'You are not allowed to open the door remotely.');
    default:
      return error.message;
  }
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm, gap: SPACING.xl },
  pressed: { opacity: 0.7 },
  hint: { ...TYPE.footnote, color: COLORS.muted, paddingHorizontal: SPACING.lg },
  error: { color: COLORS.dangerInk },
  ok: { color: COLORS.okInk, fontFamily: FONTS.semibold },

  // "Overzicht" ziet eruit als het zoekveld: een pil in een navy waas.
  nav: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  navSelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  navSelectLabel: { ...TYPE.bodyText, fontFamily: FONTS.semibold, color: COLORS.strong },
  navSearch: { flex: 1, margin: 0 },
  cancel: { minHeight: 44, justifyContent: 'center', paddingHorizontal: SPACING.xs },
  cancelLabel: { ...TYPE.bodyText, color: COLORS.strong },

  // De zijbalk: één witte cel, met haarlijnen die bij de tekst beginnen.
  cell: { backgroundColor: COLORS.surface, borderRadius: RADIUS.cell, overflow: 'hidden' },
  separator: {
    position: 'absolute',
    top: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.line2,
    zIndex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 48,
    paddingVertical: 11,
    paddingHorizontal: SPACING.lg,
  },
  rowPressed: { backgroundColor: COLORS.wash },
  rowTitle: { ...TYPE.bodyText, flex: 1, color: COLORS.ink },
  rowTitleOpen: { fontFamily: FONTS.semibold },
  childLead: { flexDirection: 'row', paddingLeft: CHILD_INDENT },
  navIcon: {
    width: ICON,
    height: ICON,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },

  door: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: SPACING.md },
  doorText: { ...TYPE.subhead, flex: 1, color: COLORS.body },

  pill: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.selected,
  },
  pillLabel: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.onSelected },

  boPost: { gap: SPACING.xs },
  boPostName: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.body, paddingHorizontal: SPACING.lg },
  // De navy rand van een uitgelichte kaart (`Card featured`).
  boList: { borderWidth: 1.5, borderColor: COLORS.strong },

  edit: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.strong },
  lane: { gap: SPACING.sm, marginTop: SPACING.sm },
  laneHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 24,
    paddingHorizontal: SPACING.lg,
  },
  // Grijs voor wat van jou is, een navy kader voor iedereen, navy voor je post.
  laneDot: { width: 8, height: 8, borderRadius: 2, backgroundColor: COLORS.muted },
  laneDotGlobal: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: COLORS.strong },
  laneDotGroup: { backgroundColor: COLORS.selected },
  laneTitle: { ...TYPE.subhead, flexShrink: 1, fontFamily: FONTS.semibold, color: COLORS.ink },
  laneSub: { ...TYPE.footnote, flexShrink: 1, color: COLORS.muted },
  laneCount: { ...TYPE.footnote, marginLeft: 'auto', color: COLORS.muted, fontVariant: ['tabular-nums'] },

  // Wit op papier, zonder schaduw (Glas).
  tile: {
    gap: SPACING.sm,
    padding: SPACING.lg,
    borderRadius: RADIUS.card,
    backgroundColor: COLORS.surface,
  },
  tilePressed: { opacity: 0.85 },
  chip: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  chipImage: { width: 28, height: 28 },
  tileLabel: { ...TYPE.headline, color: COLORS.ink },
  tileHost: { ...TYPE.footnote, color: COLORS.muted },
  tileExternal: { position: 'absolute', top: SPACING.lg, right: SPACING.lg },
});
