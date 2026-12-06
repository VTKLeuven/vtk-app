import { useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ChevronRight, Crosshair, Navigation, RotateCw, Settings } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { fetchRooms } from '../api/endpoints';
import type { AppBuilding, AppCampusMap, AppRoom } from '../api/contract';
import { messageFor, useResource } from '../api/useResource';
import { metres, type LatLng } from '../campus/geo';
import { placeFor, ROOMS_RESOURCE } from '../campus/match';
import {
  openAppSettings,
  openLocationSettings,
  usePosition,
  type PositionState,
} from '../campus/position';
import { nearestNode, prepare, shortestPathToAny } from '../campus/route';
import { CampusMap } from '../components/CampusMap';
import { PageHead } from '../components/PageHead';
import { SearchField } from '../components/SearchField';
import { Empty, ErrorState, Loading, StaleNotice } from '../components/ui';
import { COLORS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { CARD_SHADOW } from '../components/HomeSection';
import { t } from '../i18n';
import { TabBarSpacer } from '../components/TabBar';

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
 * de meeste mensen uitstappen. Wie zijn positie deelt en op de campus staat,
 * vertrekt van daar en niet van hier.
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
  // `waar`: de plaats van een les, zoals het lessenrooster ze schrijft. De
  // planning stuurt die mee bij "Toon de weg"; zie `src/campus/match.ts`.
  const { waar } = useLocalSearchParams<{ waar?: string }>();
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  // Zodra je zelf zoekt of een gebouw aantikt, laat het scherm `waar` los.
  const [touched, setTouched] = useState(false);
  // Duidelijke uitleg in de app voor de eerste OS-toestemmingsvraag.
  const [showDisclosure, setShowDisclosure] = useState(false);
  const resource = useResource(ROOMS_RESOURCE, () => fetchRooms());
  const data = resource.data;

  /**
   * Waar je naartoe moet, als je vanuit de planning kwam. Het lokaal komt in het
   * zoekveld, zodat het in de lijst staat met zijn verdieping; zijn gebouw wordt
   * gekozen, zodat de route er meteen is. Vindt de app het lokaal niet, dan staat
   * de tekst van het rooster in het zoekveld en zegt de lijst waarom.
   */
  const fromPlanning = !touched && waar ? waar : null;
  const arrival = useMemo(
    () => (fromPlanning && data ? placeFor(fromPlanning, data.buildings) : null),
    [fromPlanning, data],
  );
  const shownQuery = fromPlanning
    ? arrival
      ? (arrival.room?.label ?? arrival.building.shortCode ?? arrival.building.name)
      : fromPlanning
    : query;
  const shownPicked = fromPlanning ? (arrival?.building.id ?? null) : picked;

  const rooms = useMemo(
    () => (data ? data.buildings.flatMap((building) => building.rooms) : []),
    [data],
  );

  const results = useMemo(() => {
    const term = normalise(shownQuery);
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
  }, [rooms, shownQuery]);

  /**
   * Waar de kaart naartoe wijst.
   *
   * Een zoekopdracht die op één gebouw uitkomt is net zo goed een keuze als
   * erop tikken; wachten op een extra tik laat iemand raden dat er nog iets te
   * zien is. Tikken wint wel van zoeken, want dat is de meest recente keuze.
   */
  const focus = useMemo(() => {
    if (shownPicked) return shownPicked;
    const ids = new Set(results.map((room) => room.buildingId));
    return ids.size === 1 ? [...ids][0] : null;
  }, [shownPicked, results]);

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

  const handleFromHere = async () => {
    const check = await position.preflight();
    if (check === 'services_off') {
      setShowDisclosure(false);
      return;
    }
    if (check === 'granted') {
      setShowDisclosure(false);
      await position.locate();
      return;
    }
    setShowDisclosure(true);
  };

  /**
   * Wie vanuit de planning de weg vraagt, wil ze van waar hij staat. Gaf hij die
   * toestemming al eens, dan vertrekt de route meteen daar; zo niet, dan blijft het
   * bij de halte en de knop "Vanaf hier", en wordt er bij het openen niets gevraagd.
   */
  const locateIfAllowed = position.locateIfAllowed;
  const autoLocated = useRef(false);
  useEffect(() => {
    if (!waar || !campusCentre || autoLocated.current) return;
    autoLocated.current = true;
    void locateIfAllowed();
  }, [waar, campusCentre, locateIfAllowed]);

  /**
   * De route naar het gekozen gebouw.
   *
   * Vertrek is je eigen positie wanneer je die deelt en op de campus staat, en
   * anders de bushalte: bruikbaar zonder één toestemmingsvraag, en het is waar de
   * meeste mensen de campus binnenkomen.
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

  if (resource.loading) {
    return (
      <View style={styles.root}>
        <PageHead title={t('Lokalen', 'Rooms')} subtitle={t('Zoek een lokaal op de campus', 'Find a room on campus')} />
        <Loading />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.root}>
        <PageHead title={t('Lokalen', 'Rooms')} subtitle={t('Zoek een lokaal op de campus', 'Find a room on campus')} />
        <ErrorState message={messageFor(resource.error)} onRetry={() => void resource.refresh()} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <FlatList
        ListFooterComponent={<TabBarSpacer />}
        data={results}
        keyExtractor={(room) => room.id}
        style={styles.root}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        // De kop, het zoekveld en de kaart staan in de lijst en schuiven mee weg.
        ListHeaderComponent={
          <View style={styles.headWrap}>
            <View style={styles.overscroll} />
            <PageHead title={t('Lokalen', 'Rooms')} subtitle={t('Zoek een lokaal op de campus', 'Find a room on campus')} />
            {resource.stale ? <StaleNotice onRetry={() => void resource.refresh()} /> : null}

            <View style={styles.search}>
              <SearchField
                value={shownQuery}
                onChange={(next) => {
                  setTouched(true);
                  setQuery(next);
                  // Opnieuw beginnen te typen laat de keuze los; anders blijft de
                  // kaart een gebouw tonen dat niet meer in de lijst staat.
                  setPicked(null);
                }}
                placeholder="200K 00.06, aula, Franklin"
                label={t('Zoek een lokaal of gebouw', 'Search a room or building')}
              />

              <CampusMap
                buildings={data.buildings}
                campus={data.campus}
                selectedId={focus}
                routePoints={route?.points ?? []}
                here={position.state.kind === 'ok' ? position.state.at : null}
                onSelect={(id) => {
                  setTouched(true);
                  setQuery(shownQuery);
                  setPicked(shownPicked === id ? null : id);
                }}
              />

              <View style={styles.legendRow}>
                <Text style={styles.legend}>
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
                      icon={<Crosshair color={COLORS.strong} size={14} />}
                      label={position.state.kind === 'busy' ? t('Zoeken', 'Searching') : t('Vanaf hier', 'From here')}
                      disabled={position.state.kind === 'busy'}
                      onPress={() => void handleFromHere()}
                    />
                  ) : (
                    <SmallButton
                      icon={<Crosshair color={COLORS.strong} size={14} />}
                      label={t('Vanaf de halte', 'From the bus stop')}
                      onPress={position.forget}
                    />
                  )}
                  {route ? (
                    <SmallButton
                      icon={<Navigation color={COLORS.strong} size={14} />}
                      label={t('In kaart-app', 'In maps app')}
                      onPress={() => openInMaps(route.building)}
                    />
                  ) : null}
                </View>

                {showDisclosure ? (
                  <View style={styles.noticeCard}>
                    <Text style={styles.noticeTitle}>
                      {t('Locatie voor de wandelroute', 'Location for the walking route')}
                    </Text>
                    <Text style={styles.note}>
                      {t(
                        'VTK gebruikt je locatie op de voorgrond enkel terwijl dit scherm openstaat om een wandelroute op campus Arenberg vanaf jouw positie te tekenen. Je locatie blijft op je toestel en wordt nooit bewaard of naar een server gestuurd.',
                        'VTK uses your foreground location only while this screen is open to draw a walking route on Arenberg campus from where you are standing. Your location stays on your device and is never stored or sent to a server.',
                      )}
                    </Text>
                    <View style={styles.actions}>
                      <SmallButton
                        icon={<Crosshair color={COLORS.strong} size={14} />}
                        label={t('Doorgaan', 'Continue')}
                        flat
                        onPress={() => {
                          setShowDisclosure(false);
                          void position.locate();
                        }}
                      />
                      <SmallButton
                        label={t('Niet nu', 'Not now')}
                        flat
                        onPress={() => setShowDisclosure(false)}
                      />
                    </View>
                  </View>
                ) : null}

                {positionNote(position.state) ? (
                  <View style={styles.noticeCard}>
                    <Text style={styles.note}>{positionNote(position.state)}</Text>
                    {position.state.kind === 'services_off' ? (
                      <View style={styles.actions}>
                        <SmallButton
                          icon={<Settings color={COLORS.strong} size={14} />}
                          label={t('Locatie-instellingen', 'Location settings')}
                          flat
                          onPress={() => void openLocationSettings()}
                        />
                        <SmallButton
                          icon={<RotateCw color={COLORS.strong} size={14} />}
                          label={t('Opnieuw proberen', 'Try again')}
                          flat
                          onPress={() => void handleFromHere()}
                        />
                      </View>
                    ) : null}
                    {position.state.kind === 'denied' ? (
                      <View style={styles.actions}>
                        <SmallButton
                          icon={<Settings color={COLORS.strong} size={14} />}
                          label={t('App-instellingen', 'App settings')}
                          flat
                          onPress={() => void openAppSettings()}
                        />
                        <SmallButton
                          icon={<RotateCw color={COLORS.strong} size={14} />}
                          label={t('Opnieuw proberen', 'Try again')}
                          flat
                          onPress={() => void handleFromHere()}
                        />
                      </View>
                    ) : null}
                    {position.state.kind === 'unavailable' ? (
                      <View style={styles.actions}>
                        <SmallButton
                          icon={<RotateCw color={COLORS.strong} size={14} />}
                          label={t('Opnieuw proberen', 'Try again')}
                          flat
                          onPress={() => void position.locate()}
                        />
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </View>
          </View>
        }
        ListEmptyComponent={
          /* KULag screent enkel op toegankelijkheid, dus niet elk lokaal staat
             erin. Doen alsof een bureau niet bestaat is erger dan zeggen waar
             het wel te vinden is. */
          <Empty
            title={t('Niets gevonden', 'Nothing found')}
            hint={t("Deze lijst komt uit de KU Leuven Access Guide en bevat de aula's, leslokalen en inkomhallen. Een bureau of labo staat er niet altijd in.", 'This list comes from the KU Leuven Access Guide and contains the lecture halls, classrooms and entrance halls. An office or lab is not always included.')}
            action={{
              label: t('Zoeken bij KU Leuven', 'Search at KU Leuven'),
              onPress: () => void WebBrowser.openBrowserAsync(data.sourceUrl),
            }}
          />
        }
        renderItem={({ item }) => <RoomRow room={item} />}
      />
    </View>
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
    case 'services_off':
      return t(
        'Locatie staat uit op je toestel. De route vertrekt intussen bij de bushalte; zet locatie aan in de instellingen als je vanaf hier wil vertrekken.',
        'Location services are turned off on your device. The route starts from the bus stop instead; turn on Location in settings if you want to route from here.',
      );
    case 'denied':
      return t(
        'Zonder locatietoestemming vertrekt de route bij de bushalte. Je kan dat aanzetten in de instellingen van je toestel.',
        'Without location permission the route starts at the bus stop. You can turn that on in your device settings.',
      );
    case 'unavailable':
      return t(
        'Je positie kon nu niet bepaald worden, bijvoorbeeld binnen in een gebouw. De route vertrekt bij de bushalte.',
        'Your position could not be determined right now, for example inside a building. The route starts at the bus stop.',
      );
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
  flat = false,
}: {
  icon?: React.ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  flat?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.small,
        flat && styles.smallFlat,
        pressed && styles.rowPressed,
        disabled && styles.dim,
      ]}
    >
      {icon}
      <Text style={styles.smallText}>{label}</Text>
    </Pressable>
  );
}

function RoomRow({ room }: { room: AppRoom }) {
  const where = [room.buildingName, floorLabel(room.floor)].filter(Boolean).join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${room.label}, ${room.name}, ${where}`}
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
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  search: { padding: SPACING.lg, paddingBottom: SPACING.sm, gap: SPACING.md },
  legendRow: { gap: SPACING.sm },
  legend: { ...TYPE.small, color: COLORS.muted },
  noticeCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.md,
    gap: SPACING.sm,
    ...CARD_SHADOW,
  },
  noticeTitle: { ...TYPE.small, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  note: { ...TYPE.small, color: COLORS.body },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  small: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  smallFlat: {
    backgroundColor: COLORS.paper2,
    shadowOpacity: 0,
    elevation: 0,
  },
  smallText: { ...TYPE.small, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  dim: { opacity: 0.5 },
  list: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.xxl, gap: SPACING.sm },
  headWrap: { marginHorizontal: -SPACING.lg },
  overscroll: { position: 'absolute', top: -1000, left: 0, right: 0, height: 1000, backgroundColor: COLORS.head },


  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: SPACING.md,
    ...CARD_SHADOW,
  },
  rowPressed: { backgroundColor: COLORS.paper2 },
  rowText: { flex: 1, gap: 2 },
  rowCode: { ...TYPE.body, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  rowName: { ...TYPE.small, color: COLORS.body },
  rowMeta: { ...TYPE.small, color: COLORS.muted },
});
