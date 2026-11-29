import * as WebBrowser from 'expo-web-browser';
import { ArrowUpRight, Crosshair, Navigation } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { fetchRooms } from '../api/endpoints';
import type { AppBuilding, AppCampusMap, AppRoom } from '../api/contract';
import { messageFor, useResource } from '../api/useResource';
import { metres, type LatLng } from '../campus/geo';
import { usePosition, type PositionState } from '../campus/position';
import { nearestNode, prepare, shortestPathToAny } from '../campus/route';
import { CampusMap } from '../components/CampusMap';
import { GlassList, GlassScroll } from '../components/head';
import { SearchField } from '../components/SearchField';
import { CardList, Empty, ErrorState, GroupedItem, Loading, StaleNotice } from '../components/ui';
import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * De lokalenzoeker.
 *
 * **Waarom hier één keer alles opgehaald wordt en niet per aanslag gezocht.**
 * De hele verzameling is klein en verandert bijna nooit; ze staat na de eerste
 * keer in de leescache van `useResource` en werkt dus ook zonder netwerk, in een
 * kelder of in een aula met slechte ontvangst. Dat is precies waar iemand een
 * lokaal zoekt. Filteren gebeurt daarom lokaal, met dezelfde normalisatie als op
 * de server, zodat "200K 00.06", "200k0006" en "aula k" hetzelfde vinden.
 *
 * De kaart eronder is `CampusMap`; de route wordt hier berekend en niet daar,
 * zodat de kaart puur tekent en dit scherm de toestand houdt.
 *
 * In Glas (eind november 2026): de grote titel met het zoekveld eronder, de kaart
 * tussen de kop en de lijst, en de lokalen als gegroepeerde lijst. Op een brede
 * tablet staan de kaart en de lijst naast elkaar.
 */

/** Kleine letters, punten en spaties weg. Zelfde regel als in de API. */
function normalise(value: string): string {
  return value.toLowerCase().replace(/[\s._-]/g, '');
}

/**
 * De deuren van een gebouw, of het zwaartepunt wanneer OSM er geen kent.
 *
 * Welke deur de juiste is, beslist de route en niet de afstand tot het midden:
 * bij een lang gebouw ligt elke deur ver van het zwaartepunt, en de dichtstbije
 * kan aan de verkeerde kant liggen. `shortestPathToAny` kiest de beste in één
 * zoektocht. De koppeling deur-gebouw komt van de server en is exclusief.
 */
function doorsFor(building: AppBuilding, campus: AppCampusMap): LatLng[] {
  const doors = campus.entrances
    .filter((entrance) => entrance.buildingId === building.id)
    .map((entrance) => [entrance.lat, entrance.lng] as LatLng);
  if (doors.length > 0) return doors;
  return building.lat !== null && building.lng !== null ? [[building.lat, building.lng]] : [];
}

/**
 * De halte waar de campus begint.
 *
 * OSM geeft er vijf terug, waaronder beide richtingen van dezelfde halte, en de
 * eerste uit die lijst is geen keuze maar toeval. Genomen wordt de halte die het
 * dichtst bij het midden van het padennet ligt: dat is stabiel, en het is waar
 * de meeste mensen uitstappen. Zodra `expo-location` erin zit (fase 3) vervangt
 * de eigen positie dit hele stuk.
 */
function arrivalStop(campus: AppCampusMap): { lat: number; lng: number; name: string | null } | null {
  if (campus.busStops.length === 0) return null;

  const nodes = campus.walk.nodes;
  const centre: LatLng = [
    nodes.reduce((sum, node) => sum + node[0], 0) / nodes.length,
    nodes.reduce((sum, node) => sum + node[1], 0) / nodes.length,
  ];

  return campus.busStops.reduce((best, stop) =>
    metres([stop.lat, stop.lng], centre) < metres([best.lat, best.lng], centre) ? stop : best,
  );
}

/**
 * De kaart-app van het toestel, voor de weg naar de campus.
 *
 * Onze eigen route is voor op de campus; het padennet stopt aan de rand van de
 * bbox. Wie van thuis komt, is beter af met de app die de bus en het verkeer
 * kent, en die hij al kent.
 */
function openInMaps(building: AppBuilding): void {
  if (building.lat === null || building.lng === null) return;
  const label = encodeURIComponent(building.name);
  const url =
    Platform.OS === 'ios'
      ? `maps://?daddr=${building.lat},${building.lng}&dirflg=w`
      : `geo:${building.lat},${building.lng}?q=${building.lat},${building.lng}(${label})`;
  void Linking.openURL(url);
}

function floorLabel(floor: number | null): string | null {
  if (floor === null) return null;
  return floor === 0 ? t('gelijkvloers', 'ground floor') : t(`verdieping ${floor}`, `floor ${floor}`);
}

export default function LokalenScreen() {
  const layout = useLayout();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const resource = useResource('lokalen', () => fetchRooms());
  const data = resource.data;

  const rooms = useMemo(
    () => (data ? data.buildings.flatMap((building) => building.rooms) : []),
    [data],
  );

  const results = useMemo(() => {
    const term = normalise(query);
    if (!term) return rooms;
    const scored: { room: AppRoom; score: number }[] = [];
    for (const room of rooms) {
      const label = normalise(room.label);
      const hay = [label, normalise(room.code ?? ''), normalise(room.name), normalise(room.buildingName)];
      if (!hay.some((entry) => entry.includes(term))) continue;
      scored.push({ room, score: label === term ? 0 : label.startsWith(term) ? 1 : 2 });
    }
    return scored
      .sort((a, b) => a.score - b.score || a.room.label.localeCompare(b.room.label, 'nl'))
      .map((entry) => entry.room);
  }, [rooms, query]);

  /**
   * Waar de kaart naartoe wijst.
   *
   * Een zoekopdracht die op één gebouw uitkomt is net zo goed een keuze als
   * erop tikken; wachten op een extra tik laat iemand raden dat er nog iets te
   * zien is. Tikken wint wel van zoeken, want dat is de meest recente keuze.
   */
  const focus = useMemo(() => {
    if (picked) return picked;
    const ids = new Set(results.map((room) => room.buildingId));
    return ids.size === 1 ? [...ids][0] : null;
  }, [picked, results]);

  const graph = useMemo(() => (data ? prepare(data.campus.walk) : null), [data]);

  const campusCentre = useMemo<LatLng | null>(() => {
    if (!data) return null;
    const nodes = data.campus.walk.nodes;
    if (nodes.length === 0) return null;
    return [
      nodes.reduce((sum, node) => sum + node[0], 0) / nodes.length,
      nodes.reduce((sum, node) => sum + node[1], 0) / nodes.length,
    ];
  }, [data]);

  const position = usePosition(campusCentre);

  /**
   * De route naar het gekozen gebouw.
   *
   * Vertrek is voorlopig de bushalte: bruikbaar zonder één toestemmingsvraag, en
   * het is waar de meeste mensen de campus binnenkomen. Zodra `expo-location`
   * erin zit (fase 3) wordt dat de eigen positie.
   */
  const route = useMemo(() => {
    if (!data || !graph) return null;
    const building = data.buildings.find((entry) => entry.id === focus);
    if (!building || building.lat === null || building.lng === null) return null;

    const doors = doorsFor(building, data.campus);
    if (doors.length === 0) return null;

    // Sta je zelf op de campus, dan vertrekt de route daar; anders bij de halte.
    const here = position.state.kind === 'ok' ? position.state.at : null;
    const stop = arrivalStop(data.campus);
    const start: LatLng | null = here ?? (stop ? [stop.lat, stop.lng] : null);
    if (!start) return null;

    const path = shortestPathToAny(
      graph,
      nearestNode(graph, start),
      doors.map((door) => nearestNode(graph, door)),
    );
    return path
      ? { ...path, from: here ? t('waar je staat', 'where you are') : (stop?.name ?? t('de halte', 'the bus stop')), building }
      : null;
  }, [data, graph, focus, position.state]);

  const title = t('Lokalen', 'Rooms');
  const subtitle = t('Zoek een lokaal op de campus', 'Find a room on campus');

  // Laden en fouten in het scherm zelf, zodat de terugknop er al staat.
  if (resource.loading || !data) {
    return (
      <GlassScroll title={title} subtitle={subtitle}>
        {resource.loading ? (
          <Loading />
        ) : (
          <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
        )}
      </GlassScroll>
    );
  }

  const search = (
    <SearchField
      value={query}
      onChange={(next) => {
        setQuery(next);
        // Opnieuw beginnen te typen laat de keuze los; anders blijft de
        // kaart een gebouw tonen dat niet meer in de lijst staat.
        setPicked(null);
      }}
      placeholder="200K 00.06, aula, Franklin"
      label={t('Zoek een lokaal of gebouw', 'Search a room or building')}
      style={styles.searchField}
    />
  );

  const note = positionNote(position.state);

  // De kaart met wat erbij hoort: waar de route heen gaat, vanaf waar, en de
  // knoppen om dat te veranderen.
  const map = (
    <View style={styles.mapBlock}>
      {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

      <CampusMap
        buildings={data.buildings}
        campus={data.campus}
        selectedId={focus}
        routePoints={route?.points ?? []}
        here={position.state.kind === 'ok' ? position.state.at : null}
        onSelect={(id) => setPicked((current) => (current === id ? null : id))}
        height={layout.wide ? 420 : layout.regular ? 340 : 260}
      />

      <View style={styles.legendRow}>
        <Text style={route ? styles.routeText : styles.legend}>
          {route
            ? `${route.building.name}${route.building.shortCode ? ` (${route.building.shortCode})` : ''} · ${t(
                `${Math.round(route.metres)} m te voet vanaf ${route.from}`,
                `${Math.round(route.metres)} m on foot from ${route.from}`,
              )}`
            : t('Tik een gebouw aan of zoek een lokaal; de route wordt hier berekend.', 'Tap a building or search a room; the route is calculated here.')}
        </Text>

        <View style={styles.actions}>
          {position.state.kind !== 'ok' ? (
            <SmallButton
              icon={<Crosshair color={COLORS.strong} size={16} />}
              label={position.state.kind === 'busy' ? t('Zoeken', 'Search') : t('Vanaf hier', 'From here')}
              disabled={position.state.kind === 'busy'}
              onPress={() => void position.locate()}
            />
          ) : (
            <SmallButton
              icon={<Crosshair color={COLORS.strong} size={16} />}
              label={t('Vanaf de halte', 'From the bus stop')}
              onPress={position.forget}
            />
          )}
          {route ? (
            <SmallButton
              icon={<Navigation color={COLORS.strong} size={16} />}
              label={t('In kaart-app', 'In maps app')}
              onPress={() => openInMaps(route.building)}
            />
          ) : null}
        </View>

        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
    </View>
  );

  /* KULag screent enkel op toegankelijkheid, dus niet elk lokaal staat
     erin. Doen alsof een bureau niet bestaat is erger dan zeggen waar
     het wel te vinden is. */
  const empty = (
    <Empty
      flush
      title={t('Niets gevonden', 'Nothing found')}
      hint={t("Deze lijst komt uit de KU Leuven Access Guide en bevat de aula's, leslokalen en inkomhallen. Een bureau of labo staat er niet altijd in.", 'This list comes from the KU Leuven Access Guide and contains the lecture halls, classrooms and entrance halls. An office or lab is not always included.')}
      action={{
        label: t('Zoeken bij KU Leuven', 'Search at KU Leuven'),
        onPress: () => void WebBrowser.openBrowserAsync(data.sourceUrl),
      }}
    />
  );

  // Op een brede tablet de kaart en de lijst naast elkaar. Daar volstaat een
  // gewone lijst: het zijn er een honderdvijftig, en een tablet tekent die vlot.
  if (layout.wide) {
    return (
      <GlassScroll
        title={title}
        subtitle={subtitle}
        headChildren={search}
        width="dashboard"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <View style={styles.split}>
          <View style={styles.pane}>{map}</View>
          <View style={styles.pane}>
            {results.length > 0 ? (
              <CardList inset={0}>
                {results.map((room) => (
                  <RoomRow key={room.id} room={room} />
                ))}
              </CardList>
            ) : (
              empty
            )}
          </View>
        </View>
      </GlassScroll>
    );
  }

  return (
    <GlassList
      title={title}
      subtitle={subtitle}
      headChildren={search}
      // De kaart staat tussen de kop en de lijst en schuift mee weg.
      header={<View style={[styles.header, { width: layout.contentWidth }]}>{map}</View>}
      data={results}
      keyExtractor={(room) => room.id}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={<View style={[styles.emptyWrap, { width: layout.contentWidth }]}>{empty}</View>}
      renderItem={({ item, index }) => (
        <GroupedItem index={index} count={results.length}>
          <RoomRow room={item} />
        </GroupedItem>
      )}
    />
  );
}

/**
 * Wat er misging bij het zoeken van de eigen positie.
 *
 * Geen van deze drie is een fout die opnieuw proberen oplost, dus staat er wat er
 * aan de hand is en niet "er ging iets mis". Bij `ok` en `idle` valt er niets te
 * melden: de kaart laat het dan zelf zien.
 */
function positionNote(state: PositionState): string | null {
  switch (state.kind) {
    case 'denied':
      return t('Zonder locatie vertrekt de route bij de bushalte. Je kan dat aanzetten in de instellingen van je toestel.', 'Without location the route starts at the bus stop. You can turn that on in your device settings.');
    case 'unavailable':
      return t('Je positie is niet te bepalen, bijvoorbeeld binnen in een gebouw. De route vertrekt bij de bushalte.', 'Your position cannot be determined, for example inside a building. The route starts at the bus stop.');
    case 'away':
      return t(
        `Je staat ${Math.round(state.metres / 100) / 10} km van de campus. Deze kaart houdt op aan de rand van Celestijnenlaan 200; gebruik "In kaart-app" om er te geraken.`,
        `You are ${Math.round(state.metres / 100) / 10} km from campus. This map stops at the edge of Celestijnenlaan 200; use "In maps app" to get there.`,
      );
    default:
      return null;
  }
}

function SmallButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: React.ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.small, pressed && styles.pressed, disabled && styles.dim]}
    >
      {icon}
      <Text style={styles.smallText} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Een lokaal als rij van de gegroepeerde lijst: de code, de naam en waar het is.
 * Een tik opent de fiche in de KU Leuven Access Guide, op hun site; daarom het
 * pijltje naar buiten en geen chevron, en zegt de schermlezer het ook.
 */
function RoomRow({ room }: { room: AppRoom }) {
  const where = [room.buildingName, floorLabel(room.floor)].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t(
        `${room.label}, ${room.name}, ${where}, opent een browser`,
        `${room.label}, ${room.name}, ${where}, opens a browser`,
      )}
      onPress={() => void WebBrowser.openBrowserAsync(room.kulagUrl)}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <View style={styles.rowText}>
        <Text style={styles.rowCode}>{room.label}</Text>
        <Text style={styles.rowName} numberOfLines={1}>
          {room.name}
        </Text>
        <Text style={styles.rowMeta} numberOfLines={1}>
          {where}
        </Text>
      </View>
      <ArrowUpRight color={COLORS.muted} size={18} strokeWidth={2} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: SPACING.sm },
  searchField: { margin: 0 },
  // Even breed als de rijen eronder (`GroupedItem`), ook op een tablet.
  header: { alignSelf: 'center', paddingBottom: SPACING.lg },
  emptyWrap: { alignSelf: 'center' },
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.xl },
  pane: { flex: 1, minWidth: 0 },

  mapBlock: { gap: SPACING.md },
  legendRow: { gap: SPACING.sm },
  // Met een route is dit het antwoord, zonder enkel een aanwijzing.
  routeText: { ...TYPE.subhead, color: COLORS.ink },
  legend: { ...TYPE.footnote, color: COLORS.muted },
  note: { ...TYPE.footnote, color: COLORS.body },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  // Een tweede keuze: een navy waas, geen witte pil met schaduw.
  small: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  smallText: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.strong },
  pressed: { opacity: 0.7 },
  dim: { opacity: 0.45 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 48,
    paddingVertical: 11,
    paddingHorizontal: SPACING.lg,
  },
  rowPressed: { backgroundColor: COLORS.wash },
  rowText: { flex: 1, gap: 1 },
  rowCode: { ...TYPE.headline, color: COLORS.ink },
  rowName: { ...TYPE.subhead, color: COLORS.body },
  rowMeta: { ...TYPE.footnote, color: COLORS.muted },
});
