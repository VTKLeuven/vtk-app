import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef } from 'react';

import type {
  AppStudyBirds,
  AppStudyGroup,
  AppStudyGroupBuild,
  AppStudyGroupCity,
  AppStudyGroupRuins,
  AppStudyOverview,
  AppStudyWall,
} from '../../api/contract';
import { fetchStudyGroupBoard, fetchStudyGroupCity, fetchStudyGroupRuins, fetchStudyWall } from '../../api/endpoints';
import { useKeptData, useResource } from '../../api/useResource';
import { minutesOf } from '../../blokken/buildings';
import { useDarkness } from '../../blokken/daylight';
import { useFestivity } from '../../blokken/feest';
import { themeToday } from '../../blokken/kerst';
import type { Plot } from '../../blokken/layout';
import { useIslandWall, wallOrArt, type IslandWall, type WallDrawing } from '../../blokken/muur';
import { CITY_MAX_PLOTS, lookAt, type Look } from '../../blokken/sprites';
import { useStrollers, type Stroller } from '../../blokken/stroll';
import { t } from '../../i18n';
import { Island, type IslandFigure, type IslandPerson } from './BlokEiland';
import type { Scope } from './BlokGroep';
import { birdsOf } from './BlokVogels';
import { rangeText } from './BlokPeriode';

const EMPTY_BUILDS: AppStudyGroupBuild[] = [];
const EMPTY_FIGURES: IslandFigure[] = [];
const EMPTY_PEOPLE: (IslandPerson | null)[] = [];
const NOBODY: Stroller[] = [];
const NO_RUINS: AppStudyGroupRuins['ruins'] = [];
/** Zoveel groepsgenoten wandelen er tegelijk over het eiland, naast jou. */
const OUT = 4;

/** Welke periode er open staat: die van de ranglijst, of die je op het eiland zelf koos. */
export type IslandView = { scope: Scope; back: number };

export type GroupIsland = {
  /** `null` tot de eerste keer opgehaald. */
  city: AppStudyGroupCity | null;
  /** Nog de vorige periode, tot de nieuwe er is. */
  stale: boolean;
  plots: Plot[];
  /** Het hoeveelste eiland, en hoeveel er zijn (boven 400 gebouwen). */
  index: number;
  count: number;
  look: Look;
  dusk: number;
  size: number;
  figures: IslandFigure[];
  /** De muur, of een tekening zolang er niemand tekende (`wallOrArt`). */
  wall: WallDrawing | null;
  wallImage: IslandWall | null;
  /** Of het de lopende periode is, op het nieuwste eiland: enkel daar loopt er iemand rond. */
  live: boolean;
  /** "14 gebouwen", en eronder "dinsdag 29 december, 2 in aanbouw". */
  title: string;
  line: string;
  ruins: AppStudyGroupRuins['ruins'];
  birds: AppStudyBirds | null;
  error: Error | null;
  refresh: () => Promise<void>;
  /** Stil opnieuw ophalen. */
  reload: () => Promise<void>;
};

/**
 * Wat een groep in een periode bouwde (december 2026): voor de tegel op het scherm van de groep
 * (`GroepTegels.tsx`) en voor haar eiland zelf (`studiegroep-eiland/[id].tsx`).
 */
export function useGroupIsland({
  id,
  group,
  overview,
  view,
  pick = null,
}: {
  id: string;
  group: AppStudyGroup | null;
  overview: AppStudyOverview | null;
  view: IslandView;
  /** Welk eiland, als er meer dan een is; `null` is het nieuwste. */
  pick?: number | null;
}): GroupIsland {
  // Wat de groep in die periode bouwde: wat af is, de ruïnes, en de werven van nu.
  const cityResource = useResource(
    'studiegroep-eiland',
    () => fetchStudyGroupCity(id, view.scope === 'period' ? 'periode' : view.scope, view.back),
    `${id}:${view.scope}:${view.back}`,
    Boolean(group),
  );
  const { reload: reloadCity } = cityResource;
  // Het vorige eiland blijft staan tot het volgende er is, zodat het niet leeg flitst.
  const kept = useKeptData(cityResource.data, id);
  // Een server zonder deze route (van voor 14 december 2026): dan de werven van nu, zoals vroeger.
  const fallback = useMemo(
    () => (cityResource.error && !kept.data && group && view.back === 0 ? liveCity(group) : null),
    [cityResource.error, kept.data, group, view.back],
  );
  const city = kept.data ?? fallback;
  const cityStale = kept.stale;
  // De muur van de groep, en bij wie er puin ligt (29 december 2026). Al je vrienden samen hebben geen
  // muur: die groep is voor iedereen een andere.
  const wallResource = useResource('studiegroep-muur', () => fetchStudyWall(id), id, Boolean(group) && group?.kind !== 'allFriends');
  const ruinsResource = useResource('studiegroep-puin', () => fetchStudyGroupRuins(id), id, Boolean(group));
  const { reload: reloadWall } = wallResource;
  const { reload: reloadRuins } = ruinsResource;
  const wall = wallResource.data;
  const hasWall = wall !== null;

  // De lopende periode ververst mee met het overzicht: een werf groeit, of raakt af.
  const overviewAt = overview?.now;
  const lastOverviewAt = useRef(overviewAt);
  useEffect(() => {
    if (lastOverviewAt.current === overviewAt) return;
    lastOverviewAt.current = overviewAt;
    if (view.back === 0) void reloadCity();
    if (hasWall) void reloadWall();
    void reloadRuins();
  }, [overviewAt, view.back, reloadCity, hasWall, reloadWall, reloadRuins]);

  // Een vorige dag heeft zijn eigen vogels (22 december 2026); tot dan stonden er altijd die van
  // vandaag. Een vorige week of maand heeft er geen, en een oudere server stuurt ze niet mee.
  const pastDay = view.scope === 'dag' && view.back > 0;
  const dayBoard = useResource(
    'studiegroep-stand',
    () => fetchStudyGroupBoard(id, 'dag', view.back),
    `${id}:dag:${view.back}`,
    pastDay && Boolean(group),
  );
  const birds = (view.back === 0 ? group?.birds : dayBoard.data?.birds) ?? null;

  const dusk = useDarkness();
  const theme = themeToday(overview?.theme);
  // De stad groeit mee tot haar grootste plan (400 gebouwen); daarboven komt er een eiland bij
  // (21 december 2026). Tot dan stonden er hoogstens 120, en de rest stond er gewoon niet op.
  const islands = useMemo(() => splitIslands(city?.builds ?? EMPTY_BUILDS), [city]);
  const index = Math.min(pick ?? islands.length - 1, islands.length - 1);
  const builds = islands[index];
  // Op het nieuwste eiland staan de vogels van die dag, en enkel nu ook de muur, wie wandelt en het feest.
  const newest = index === islands.length - 1;
  const live = view.back === 0 && newest;
  const plots = useMemo<Plot[]>(() => builds.map(groupPlot), [builds]);
  const look = useMemo<Look>(() => lookAt(theme, dusk), [theme, dusk]);
  // Tekende er nog niemand, dan een tekening in de plaats van een kale muur.
  const shownWall = useMemo(() => (wall ? wallOrArt(wall, id) : null), [wall, id]);
  const wallImage = useIslandWall(shownWall, look);
  const figures = useMemo<IslandFigure[]>(
    () => (group && birds && newest && !cityStale ? islandBirds(group, birds, builds) : EMPTY_FIGURES),
    [group, birds, newest, cityStale, builds],
  );
  const { title, line } = useMemo(() => {
    const span =
      view.scope === 'period'
        ? overview?.period?.kind === 'blok'
          ? t('Deze blok', 'These exams')
          : t('Dit semester', 'This semester')
        : city?.from
          ? rangeText({ period: view.scope, from: city.from, to: city.to })
          : city
            ? t('Vandaag', 'Today')
            : '...';
    return cityText(span, city?.builds ?? EMPTY_BUILDS, city?.total ?? 0, islands.length);
  }, [view, overview?.period?.kind, city, islands.length]);

  const { refresh: refreshCity } = cityResource;
  const { refresh: refreshRuins } = ruinsResource;
  const refresh = useCallback(async () => {
    await Promise.all([refreshCity(), refreshRuins()]);
  }, [refreshCity, refreshRuins]);

  const reload = useCallback(async () => {
    await Promise.all([reloadCity(), reloadRuins()]);
  }, [reloadCity, reloadRuins]);

  return {
    city,
    stale: cityStale,
    plots,
    index,
    count: islands.length,
    look,
    dusk,
    size: view.scope === 'dag' ? 4 : 6,
    figures,
    wall: shownWall,
    wallImage: live ? wallImage : null,
    live,
    title,
    line,
    ruins: ruinsResource.data?.ruins ?? NO_RUINS,
    birds,
    error: cityResource.error,
    refresh,
    reload,
  };
}

/** Het eiland met alles wat er rondloopt: het verkeer, jij en je groepsgenoten, en het feest van die dag. */
export function LiveGroupIsland({
  island,
  group,
  overview,
  width,
  alive,
  onPlot,
  onWall,
}: {
  island: GroupIsland;
  group: AppStudyGroup;
  overview: AppStudyOverview;
  width: number;
  alive: boolean;
  onPlot?: (key: string) => void;
  onWall: () => void;
}) {
  const festivity = useFestivity();
  const focused = useIsFocused();
  const myLook = overview.look ?? null;
  // Jij, en telkens een paar anderen uit je groep, ook wie niet bezig is (26 december 2026; tot dan
  // enkel wie op dat moment leerde). Wie buiten is, wisselt vanzelf (`src/blokken/stroll.ts`).
  const strollers = useMemo(() => strollersOf(group), [group]);
  const out = useStrollers(strollers, OUT, { active: island.live && focused });
  const people = useMemo<(IslandPerson | null)[]>(
    () => (island.live ? [myLook ? { key: 'jij', look: myLook } : null, ...out] : EMPTY_PEOPLE),
    [island.live, myLook, out],
  );
  const { wallImage } = island;
  const mural = useMemo(() => (wallImage ? { image: wallImage, onPress: onWall } : null), [wallImage, onWall]);
  return (
    <Island
      plots={island.plots}
      look={island.look}
      size={island.size}
      width={width}
      alive={alive}
      festivity={island.live ? festivity : null}
      figures={island.figures}
      people={people}
      mural={mural}
      onPlot={onPlot}
      label={islandLabel(group, island)}
    />
  );
}

export const islandLabel = (group: AppStudyGroup, island: GroupIsland) =>
  t(`Het eiland van ${group.name}. ${island.line}: ${island.title}`, `The island of ${group.name}. ${island.line}: ${island.title}`);

/** "5 gebouwen" als titel, met eronder de periode en wat er nog in aanbouw is. */
function cityText(span: string, builds: AppStudyGroupBuild[], total: number, islands: number): { title: string; line: string } {
  if (total === 0) return { title: t('Nog niets gebouwd', 'Nothing built yet'), line: span };
  const live = builds.filter((build) => build.live).length;
  const done = total - live;
  const sites = t(`${live} in aanbouw`, `${live} under construction`);
  const line = [
    span,
    ...(done > 0 && live > 0 ? [sites] : []),
    ...(islands > 1 ? [t(`${islands} eilanden`, `${islands} islands`)] : []),
    ...(total > builds.length ? [t(`de nieuwste ${builds.length} staan erop`, `the newest ${builds.length} are shown`)] : []),
  ].join(', ');
  return { title: done === 0 ? sites : done === 1 ? t('1 gebouw', '1 building') : t(`${done} gebouwen`, `${done} buildings`), line };
}

/** Enkel wie nu bouwt, als werf halfweg: wat het eiland toonde voor de server de periode kende. */
function liveCity(group: AppStudyGroup): AppStudyGroupCity {
  const builds = group.members.flatMap((member) =>
    member.building
      ? [{ id: `nu-${member.userId}`, userId: member.userId, building: member.building, seconds: minutesOf(member.building) * 36, completed: false, live: true }]
      : [],
  );
  return { period: 'dag', back: 0, from: '', to: '', hasOlder: false, total: builds.length, builds };
}

/**
 * De gebouwen per eiland, oudste eerst: tot de grootste stad (`CITY_MAX_PLOTS`) één eiland, en
 * daarboven een eiland per zoveel. Zo blijft een vol eiland zoals het was, en groeit het nieuwste.
 */
function splitIslands(builds: AppStudyGroupBuild[]): AppStudyGroupBuild[][] {
  if (builds.length <= CITY_MAX_PLOTS) return [builds];
  const islands: AppStudyGroupBuild[][] = [];
  for (let start = 0; start < builds.length; start += CITY_MAX_PLOTS) islands.push(builds.slice(start, start + CITY_MAX_PLOTS));
  return islands;
}

/** Een gebouw van de groep op zijn perceel: af, een werf van nu, of een ruïne. */
function groupPlot(build: AppStudyGroupBuild): Plot {
  if (build.completed) return { key: build.id, building: build.building, progress: 1 };
  const progress = Math.min(0.99, build.seconds / (minutesOf(build.building) * 60));
  return { key: build.id, building: build.building, progress, ruin: !build.live };
}

export function buildState(build: AppStudyGroupBuild): string {
  if (build.completed) return t('af', 'finished');
  return build.live ? t('in aanbouw', 'under construction') : t('ingestort', 'collapsed');
}

/** Wie een figuur heeft en mee over het eiland kan wandelen, zonder jou; ook wie nu niet bezig is. */
function strollersOf(group: AppStudyGroup | null | undefined): Stroller[] {
  if (!group) return NOBODY;
  return group.members.flatMap((member) => (!member.isYou && member.look ? [{ key: member.userId, look: member.look }] : []));
}

/**
 * De vogels op het dak van wie ze draagt, op zijn nieuwste gebouw van de periode; wie er meer
 * heeft, krijgt ze naast elkaar.
 */
function islandBirds(group: AppStudyGroup, birds: AppStudyBirds, builds: AppStudyGroupBuild[]): IslandFigure[] {
  // Oudste eerst, dus het laatste per lid is het nieuwste.
  const newest = new Map(builds.map((build) => [build.userId, build.id]));
  return group.members.flatMap((member) => {
    const plot = newest.get(member.userId);
    if (!plot) return [];
    // Wie de haan en de specht is, draagt ze allebei, naast elkaar op zijn dak.
    return birdsOf(birds, member.userId).map((bird, slot) => ({ key: `${bird}-${member.userId}`, plot, figure: bird, spot: 'roof' as const, slot }));
  });
}
