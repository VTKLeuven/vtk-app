import { BedDouble, Check, ChevronLeft, ChevronRight, Minus, Plus, Repeat } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import {
  CAMPUS_ARENBERG,
  CAMPUS_GASTHUISBERG,
  DEFAULT_BUS,
  homePlaceFor,
  moveHomePlace,
  setHomePlace,
  setFromHere,
  setLeuvenPlace,
  TRANSFER_MAX,
  TRANSFER_MIN,
  updateBusPrefs,
  useBusPrefs,
  type BusPlace,
} from '../bus';
import { BusPlaceSheet } from '../components/BusPlaceSheet';
import { HeadScroll } from '../components/HeadScroll';
import { HomePlaceSheet } from '../components/HomePlaceSheet';
import { CARD_SHADOW } from '../components/HomeSection';
import { PageHead } from '../components/PageHead';
import { Sheet } from '../components/planning/PlanningSheets';
import { Wheel } from '../components/Wheel';
import { alertHereDenied, askHere } from '../here';
import { t } from '../i18n';
import { addDays, shortDay } from '../planning/grid';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import {
  activeOnce,
  addPlace,
  anchorFor,
  BACK_DAYS,
  chooseOnce,
  currentWeekend,
  DAY_NAMES,
  DEFAULT_COMMUTE,
  DEFAULT_PREFS,
  isPendel,
  makeAlternate,
  OUT_DAYS,
  removePlace,
  secondLabel,
  stationForWeek,
  SWITCH_HOURS,
  toggleWindowDay,
  unmakeAlternate,
  updateCommute,
  updatePlace,
  updateTrainPrefs,
  useTrainPrefs,
  windowDays,
  windowLabel,
  type Station,
  type TripWindow,
} from '../trains';

/** `second` is je tweede thuis, `place:<id>` een bewaarde plek, `new` een plek toevoegen. */
type Editing = 'home' | 'second' | 'new' | `place:${string}` | 'leuven' | 'fine' | 'switch' | null;

/**
 * Trein en bus (tot 12 december 2026 Naar huis): de instellingen van de treinkaart op
 * Home (december 2026, vereenvoudigd volgens https://claude.ai/artifact/Df6wG3rinCi5QzLx9iiGLm).
 *
 * Bovenaan Op kot of Pendel (https://claude.ai/artifact/WRUVYzonqwye8j4moQ8iG5). Op kot
 * zijn er de vensters voor vrijdag en het weekend. Wie pendelt, kiest zijn lesdagen, het
 * omslaguur en of de kaart bij zijn eerste les omdraait; je plek in Leuven heet dan waar
 * je les hebt.
 *
 * Plekken in plaats van stations en adressen: Thuis (een adres, het station
 * volgt), eventueel een tweede thuis om de week, en je plek in Leuven. De bus is
 * geen schakelaar meer: wie een adres heeft, krijgt ze. Wanneer de kaart
 * verschijnt, is per richting één rij dagen; de uren, de overstap en het stappen
 * zitten samen onder Uren en overstap. Hoever je naar een halte stapt, is geen
 * instelling: de app weegt dat zelf af (`WALK_WEIGHT` in `src/bus.ts`). Alles staat op
 * het toestel.
 *
 * Te openen vanaf de kaart (de drie puntjes) en onder Meer › Treinen, want wie de
 * kaart verborg, moet ze ergens terug kunnen aanzetten.
 */
export default function NaarHuisScreen() {
  const prefs = useTrainPrefs();
  const bus = useBusPrefs();
  const [editing, setEditing] = useState<Editing>(null);
  const weekend = currentWeekend(prefs);
  const thisWeekend = stationForWeek(prefs, weekend);
  const alternate = prefs.mode === 'alternate' && prefs.second !== null;
  const once = activeOnce(prefs);
  const homePlace = homePlaceFor(bus, prefs.home);
  const pendel = isPendel(prefs);
  const commute = prefs.commute;
  const clock = (hour: number) => `${hour}:00`;
  const switchText = commute.byLessons
    ? t(
        `Naar Leuven tot je eerste les, zonder les tot ${clock(commute.switchHour)}; daarna naar huis tot ${clock(commute.untilHour)}`,
        `To Leuven until your first class, without class until ${clock(commute.switchHour)}; then home until ${clock(commute.untilHour)}`,
      )
    : t(
        `Naar Leuven tot ${clock(commute.switchHour)}, daarna naar huis tot ${clock(commute.untilHour)}`,
        `To Leuven until ${clock(commute.switchHour)}, then home until ${clock(commute.untilHour)}`,
      );
  const leuvenQuestion = pendel ? t('Waar heb je meestal les?', 'Where do you usually have class?') : t('Van waar vertrek je in Leuven?', 'Where do you leave from in Leuven?');
  const secondPlace = homePlaceFor(bus, prefs.second);
  const close = () => setEditing(null);
  /** Een nieuwe plek: naam en om de week, tot er een adres of station gekozen is. */
  const [draft, setDraft] = useState({ name: '', alternate: false });
  const editingPlace = editing?.startsWith('place:') ? (prefs.places.find((p) => `place:${p.id}` === editing) ?? null) : null;

  const placeText = (place: BusPlace | null, station: Station | null) =>
    [place?.name, station ? t(`station ${station.name}`, `${station.name} station`) : null].filter(Boolean).join(' · ') ||
    t('Kies een adres of een station', 'Pick an address or a station');

  /** Een thuis kiezen: het station, en het adres verhuist mee of komt erbij. */
  const setHome = (which: 'home' | 'second', station: Station, place: BusPlace | null | undefined) => {
    const before = which === 'home' ? prefs.home : prefs.second;
    moveHomePlace(before, station);
    if (place !== undefined) setHomePlace(station, place);
    if (place) updateBusPrefs({ on: true });
    if (which === 'home') updateTrainPrefs({ home: station });
    // Een tweede thuis is week om week; het eerste station gaat standaard dit weekend.
    else updateTrainPrefs({ second: station, mode: 'alternate', anchor: prefs.anchor ?? weekend });
    close();
  };

  /** Een adres of station voor een bewaarde plek of een nieuwe. */
  const setPlace = (station: Station, place: BusPlace | null | undefined) => {
    if (editingPlace) moveHomePlace(editingPlace.station, station);
    if (place !== undefined) setHomePlace(station, place);
    if (place) updateBusPrefs({ on: true });
    if (editingPlace) updatePlace(editingPlace.id, { station });
    else addPlace(draft.name, station, draft.alternate && prefs.home !== null, weekend);
    close();
  };

  return (
    <HeadScroll
      head={<PageHead title={t('Trein en bus', 'Train and bus')} />}
      contentContainerStyle={styles.content}
      style={styles.root}
    >
      <Text style={styles.sectionTitle}>{t('HOE GA JE NAAR LEUVEN?', 'HOW DO YOU GET TO LEUVEN?')}</Text>
      <View style={styles.kinds} accessibilityRole="radiogroup">
        {(
          [
            {
              key: 'kot',
              label: t('Op kot', 'In Leuven'),
              hint: t('Vrijdag naar huis, in het weekend terug', 'Home on Friday, back at the weekend'),
              Icon: BedDouble,
            },
            {
              key: 'pendel',
              label: t('Pendel', 'Commute'),
              hint: t('Elke lesdag heen en terug', 'There and back every class day'),
              Icon: Repeat,
            },
          ] as const
        ).map(({ key, label, hint, Icon }) => {
          const active = key === 'pendel' ? pendel : !pendel;
          return (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${label}: ${hint}`}
              onPress={() => updateCommute({ kind: key, flipUntil: null })}
              style={({ pressed }) => [styles.kind, active && styles.kindActive, pressed && styles.pressed]}
            >
              <Icon color={active ? COLORS.onSelectedAccent : COLORS.strong} size={22} />
              <Text style={[styles.kindLabel, active && styles.kindLabelActive]}>{label}</Text>
              <Text style={[styles.kindHint, active && styles.kindHintActive]}>{hint}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.sectionTitle}>{t('JE PLEKKEN', 'YOUR PLACES')}</Text>
      <View style={styles.list}>
        <Row
          first
          label={t('Thuis', 'Home')}
          hint={placeText(homePlace, prefs.home)}
          empty={!prefs.home}
          onPress={() => setEditing('home')}
        />
        {alternate ? (
          <Row
            label={secondLabel(prefs)}
            hint={`${placeText(secondPlace, prefs.second)} · ${t('om de week met Thuis', 'alternate weeks with Home')}`}
            onPress={() => setEditing('second')}
          />
        ) : null}
        {prefs.places.map((place) => (
          <Row
            key={place.id}
            label={place.name}
            hint={placeText(homePlaceFor(bus, place.station), place.station)}
            onPress={() => setEditing(`place:${place.id}`)}
          />
        ))}
        <Row
          label={pendel ? t('Waar je les hebt', 'Where you have class') : t('In Leuven', 'In Leuven')}
          hint={
            pendel
              ? bus.leave
                ? bus.skip.leuven
                  ? t(`${bus.leave.name} · te voet`, `${bus.leave.name} · on foot`)
                  : t(`${bus.leave.name} · met de bus`, `${bus.leave.name} · by bus`)
                : t('Je stapt van en naar het station', 'You walk from and to the station')
              : bus.fromHere
              ? bus.leave
                ? t(`Waar je dan bent; terug naar ${bus.leave.name.split(',')[0]}`, `Wherever you are; back to ${bus.leave.name.split(',')[0]}`)
                : t('Waar je dan bent', 'Wherever you are then')
              : bus.leave
                ? bus.skip.leuven
                  ? t(`${bus.leave.name} · te voet`, `${bus.leave.name} · on foot`)
                  : t(`${bus.leave.name} · met de bus`, `${bus.leave.name} · by bus`)
                : t('Je stapt naar het station', 'You walk to the station')
          }
          onPress={() => setEditing('leuven')}
        />
        {alternate && prefs.home && prefs.second ? (
          <View style={styles.row}>
            <View style={styles.text}>
              <Text style={styles.label}>
                {pendel
                  ? t(`Week van ${shortDay(weekend)}`, `Week of ${shortDay(weekend)}`)
                  : t(`Weekend van ${shortDay(addDays(weekend, 4))}`, `Weekend of ${shortDay(addDays(weekend, 4))}`)}
              </Text>
              <Text style={styles.hint}>{t('Daarna wisselt het elke week vanzelf.', 'After that it switches every week.')}</Text>
            </View>
            <View style={styles.chips}>
              {(['home', 'second'] as const).map((which) => {
                const station = which === 'home' ? prefs.home : prefs.second;
                const active = thisWeekend?.id === station?.id;
                return (
                  <Pressable
                    key={which}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    onPress={() => updateTrainPrefs({ anchor: anchorFor(weekend, which) })}
                    style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
                  >
                    <Text style={[styles.chipLabel, active && styles.chipLabelActive]} numberOfLines={1}>
                      {which === 'home' ? t('Thuis', 'Home') : secondLabel(prefs)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
        {once ? (
          <View style={styles.row}>
            <View style={styles.text}>
              <Text style={styles.label}>
                {pendel ? t(`Vandaag: ${once.station.name}`, `Today: ${once.station.name}`) : t(`Dit weekend: ${once.station.name}`, `This weekend: ${once.station.name}`)}
              </Text>
              <Text style={styles.hint}>
                {pendel
                  ? t('Gekozen op de kaart, enkel voor vandaag.', 'Chosen on the card, only for today.')
                  : t('Gekozen op de kaart, enkel voor dit weekend.', 'Chosen on the card, only for this weekend.')}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => chooseOnce(null)}
              hitSlop={6}
              style={({ pressed }) => [styles.smallButton, pressed && styles.pressed]}
            >
              <Text style={styles.smallButtonText}>{t('Wissen', 'Clear')}</Text>
            </Pressable>
          </View>
        ) : null}
        {prefs.home ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setDraft({ name: '', alternate: false });
              setEditing('new');
            }}
            style={({ pressed }) => [styles.row, styles.addRow, pressed && styles.rowPressed]}
          >
            <Plus color={COLORS.strong} size={18} />
            <Text style={styles.addText}>{t('Plek toevoegen', 'Add a place')}</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.sectionTitle}>{t('JE STATION IN LEUVEN', 'YOUR STATION IN LEUVEN')}</Text>
      <View style={styles.list}>
        {(['leuven', 'heverlee'] as const).map((value, index) => {
          const active = prefs.leuven === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => updateTrainPrefs({ leuven: value })}
              style={({ pressed }) => [styles.row, index === 0 && styles.first, pressed && styles.rowPressed]}
            >
              <View style={styles.text}>
                <Text style={styles.label}>{value === 'leuven' ? 'Leuven' : 'Heverlee'}</Text>
              </View>
              {active ? <Check color={COLORS.strong} size={18} /> : null}
            </Pressable>
          );
        })}
      </View>

      {bus.leave || bus.fromHere || Object.values(bus.home).some(Boolean) ? (
        <>
          <Text style={styles.sectionTitle}>{t('DE BUS', 'THE BUS')}</Text>
          <View style={styles.list}>
            <SwitchRow
              first
              label={t('Bus in Leuven', 'Bus in Leuven')}
              hint={
                pendel
                  ? bus.skip.leuven
                    ? t('Uit: je stapt tussen het station en je campus', 'Off: you walk between the station and your campus')
                    : t('Tussen het station en je campus', 'Between the station and your campus')
                  : bus.skip.leuven
                    ? t('Uit: je stapt tussen je kot en het station', 'Off: you walk between your room and the station')
                    : t('Tussen je kot en het station', 'Between your room and the station')
              }
              value={!bus.skip.leuven}
              onChange={(on) => updateBusPrefs({ skip: { ...bus.skip, leuven: !on } })}
            />
            <SwitchRow
              label={t('Bus thuis', 'Bus at home')}
              hint={
                bus.skip.home
                  ? t('Uit: je stapt, of je wordt aan het station opgehaald', 'Off: you walk, or someone picks you up at the station')
                  : t('Tussen het station en thuis', 'Between the station and home')
              }
              value={!bus.skip.home}
              onChange={(on) => updateBusPrefs({ skip: { ...bus.skip, home: !on } })}
            />
          </View>
          <Text style={styles.note}>
            {t(
              'Eén keer zonder bus: tik op het busje op de kaart. Het gaat vanzelf weer aan na die rit.',
              'To skip the bus just once, tap the bus on the card. It turns back on after that trip.',
            )}
          </Text>
        </>
      ) : null}

      <Text style={styles.sectionTitle}>{t('WANNEER OP HOME', 'WHEN ON HOME')}</Text>
      {pendel ? (
        <>
          <View style={styles.list}>
            <View style={[styles.row, styles.first, styles.column]}>
              <View style={styles.text}>
                <Text style={styles.label}>{t('Lesdagen', 'Class days')}</Text>
                <Text style={styles.hint}>{t('Op die dagen staan je treinen er altijd', 'On those days your trains are always there')}</Text>
              </View>
              <View style={styles.weekRow}>
                {DAY_NAMES.map((name, day) => {
                  const active = commute.days.includes(day);
                  return (
                    <Pressable
                      key={name}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: active }}
                      accessibilityLabel={`${t('Lesdag', 'Class day')}: ${name}`}
                      onPress={() =>
                        updateCommute({
                          days: active ? commute.days.filter((d) => d !== day) : [...commute.days, day].sort((x, y) => x - y),
                        })
                      }
                      style={({ pressed }) => [styles.weekDay, active && styles.chipActive, pressed && styles.pressed]}
                    >
                      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{name}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <Row label={t('Omdraaien', 'Switching')} hint={switchText} onPress={() => setEditing('switch')} />
            <SwitchRow
              label={t('Volgens je lessen', 'Follow your classes')}
              hint={t(
                "Omdraaien zodra je eerste les begint, en 's ochtends zien welke trein je les haalt. Uit je planning.",
                'Switch as soon as your first class starts, and see in the morning which train makes it. From your planning.',
              )}
              value={commute.byLessons}
              onChange={(byLessons) => updateCommute({ byLessons })}
            />
            <Row
              label={t('Overstap', 'Changing')}
              hint={t(`${bus.transfer} min tussen bus en trein`, `${bus.transfer} min between bus and train`)}
              onPress={() => setEditing('switch')}
            />
          </View>
          <Text style={styles.note}>
            {t(
              'Elke lesdag staan je treinen op de startpagina: eerst naar Leuven, daarna naar huis. Op andere dagen staat daar één regel om een rit te zoeken.',
              'Every class day your trains show on the home screen: to Leuven first, then home. On other days there is one line to search a journey.',
            )}
          </Text>
        </>
      ) : (
        <>
          <View style={styles.list}>
            <DayRow
              first
              label={t('Naar huis', 'Going home')}
              value={prefs.out}
              days={OUT_DAYS}
              onChange={(out) => updateTrainPrefs({ out })}
            />
            <DayRow label={t('Terug', 'Back')} value={prefs.back} days={BACK_DAYS} onChange={(back) => updateTrainPrefs({ back })} />
            <Row
              label={t('Uren en overstap', 'Hours and changing')}
              hint={t(
                `${hoursOf(prefs.out)} · ${bus.transfer} min overstap`,
                `${hoursOf(prefs.out)} · ${bus.transfer} min to change`,
              )}
              onPress={() => setEditing('fine')}
            />
          </View>
          <Text style={styles.note}>
            {t(
              'Op die dagen en uren staan je treinen op de startpagina. Op andere momenten staat daar één regel om een rit te zoeken.',
              'On those days and hours your trains show on the home screen. At other times there is one line to search a journey.',
            )}
          </Text>
        </>
      )}

      <View style={[styles.list, styles.spaced]}>
        <View style={[styles.row, styles.first]}>
          <View style={styles.text}>
            <Text style={styles.label}>{t('Toon op de startpagina', 'Show on the home screen')}</Text>
            <Text style={styles.hint}>{t('Je volgende treinen, bovenaan bij Voor jou', 'Your next trains, at the top of For you')}</Text>
          </View>
          <Switch
            value={prefs.show}
            onValueChange={(show) => updateTrainPrefs({ show })}
            trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
            thumbColor={COLORS.plate}
            accessibilityLabel={t('Toon je treinen op de startpagina', 'Show your trains on the home screen')}
          />
        </View>
      </View>

      <HomePlaceSheet
        visible={editing === 'home'}
        title={t('Thuis', 'Home')}
        place={homePlace}
        station={prefs.home}
        onAddress={(place, station) => setHome('home', station, place)}
        onStation={(station) => setHome('home', station, undefined)}
        onClearAddress={() => {
          if (prefs.home) setHomePlace(prefs.home, null);
          close();
        }}
        onClose={close}
      />
      <HomePlaceSheet
        visible={editing === 'second'}
        title={alternate ? secondLabel(prefs) : t('Tweede thuis', 'Second home')}
        place={secondPlace}
        station={alternate ? prefs.second : null}
        name={prefs.secondName}
        onName={(secondName) => updateTrainPrefs({ secondName })}
        alternate={{
          value: true,
          onChange: () => {
            const id = unmakeAlternate();
            setEditing(id ? `place:${id}` : null);
          },
        }}
        onAddress={(place, station) => setHome('second', station, place)}
        onStation={(station) => setHome('second', station, undefined)}
        onClearAddress={() => {
          if (prefs.second) setHomePlace(prefs.second, null);
          close();
        }}
        onRemove={
          alternate
            ? () => {
                updateTrainPrefs({ mode: 'one', second: null, secondName: null });
                close();
              }
            : undefined
        }
        onClose={close}
      />
      <HomePlaceSheet
        visible={editing === 'new' || editingPlace !== null}
        title={editingPlace ? editingPlace.name : t('Plek toevoegen', 'Add a place')}
        place={editingPlace ? homePlaceFor(bus, editingPlace.station) : null}
        station={editingPlace?.station ?? null}
        name={editingPlace ? editingPlace.name : draft.name}
        onName={(name) => (editingPlace ? updatePlace(editingPlace.id, { name }) : setDraft({ ...draft, name }))}
        alternate={
          prefs.home
            ? {
                value: editingPlace ? false : draft.alternate,
                onChange: (value) => {
                  if (!editingPlace) setDraft({ ...draft, alternate: value });
                  else if (value) {
                    makeAlternate(editingPlace.id, weekend);
                    setEditing('second');
                  }
                },
              }
            : undefined
        }
        onAddress={(place, station) => setPlace(station, place)}
        onStation={(station) => setPlace(station, undefined)}
        onClearAddress={
          editingPlace
            ? () => {
                setHomePlace(editingPlace.station, null);
                close();
              }
            : undefined
        }
        onRemove={
          editingPlace
            ? () => {
                removePlace(editingPlace.id);
                close();
              }
            : undefined
        }
        onClose={close}
      />
      <BusPlaceSheet
        visible={editing === 'leuven'}
        title={leuvenQuestion}
        current={bus.leave}
        suggestions={pendel ? [CAMPUS_ARENBERG, CAMPUS_GASTHUISBERG] : [CAMPUS_ARENBERG]}
        allowNone
        noneLabel={pendel ? t('Ik stap van het station', 'I walk from the station') : t('Ik stap naar het station', 'I walk to the station')}
        here={pendel ? undefined : {
          active: bus.fromHere,
          onPick: () => {
            void askHere().then((ok) => {
              if (!ok) return alertHereDenied();
              setFromHere(true);
              close();
            });
          },
        }}
        onPick={(place) => {
          setLeuvenPlace(place);
          close();
        }}
        onClose={close}
      />
      <Sheet visible={editing === 'switch'} title={t('Omdraaien', 'Switching')} onClose={close}>
        <View style={styles.sheetList}>
          <Text style={styles.hint}>
            {commute.byLessons
              ? t(
                  'Tot dit uur toont de kaart de rit naar Leuven, daarna de rit naar huis. Met Volgens je lessen geldt het enkel op een dag zonder les in je planning.',
                  'Until this hour the card shows the trip to Leuven, then the trip home. With Follow your classes it only counts on a day without class in your planning.',
                )
              : t(
                  'Tot dit uur toont de kaart de rit naar Leuven, daarna de rit naar huis.',
                  'Until this hour the card shows the trip to Leuven, then the trip home.',
                )}
          </Text>
          <View style={styles.wheel}>
            <Wheel
              label={t('Omslaguur', 'Switch hour')}
              values={SWITCH_HOURS}
              value={SWITCH_HOURS.includes(commute.switchHour) ? commute.switchHour : DEFAULT_COMMUTE.switchHour}
              format={(hour) => `${hour}:00`}
              onChange={(switchHour) =>
                updateCommute({ switchHour, untilHour: Math.max(commute.untilHour, switchHour + 1), flipUntil: null })
              }
              width={120}
            />
          </View>
          <View style={styles.list}>
            <HourStepper
              first
              label={t('Naar huis tot', 'Home until')}
              hint={t('Daarna verdwijnt de kaart tot de volgende lesdag', 'After that the card is gone until the next class day')}
              value={commute.untilHour}
              min={commute.switchHour + 1}
              max={24}
              onChange={(untilHour) => updateCommute({ untilHour })}
            />
            <MinuteStepper
              label={t('Overstappen', 'Changing')}
              hint={t(
                'Minstens zoveel tijd tussen bus en trein. Een krappere bus zie je wel onder Hele reis.',
                'At least this much time between bus and train. Tighter buses show under Full journey.',
              )}
              value={bus.transfer}
              min={TRANSFER_MIN}
              max={TRANSFER_MAX}
              onChange={(transfer) => updateBusPrefs({ transfer })}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              updateCommute({
                switchHour: DEFAULT_COMMUTE.switchHour,
                untilHour: DEFAULT_COMMUTE.untilHour,
                fromHour: DEFAULT_COMMUTE.fromHour,
                flipUntil: null,
              });
              updateBusPrefs({ transfer: DEFAULT_BUS.transfer });
            }}
            style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
          >
            <Text style={styles.resetText}>{t('Standaard herstellen', 'Restore defaults')}</Text>
          </Pressable>
        </View>
      </Sheet>
      <Sheet visible={editing === 'fine'} title={t('Uren en overstap', 'Hours and changing')} onClose={close}>
        <View style={styles.sheetList}>
          <WindowEditor
            title={t('Naar huis', 'Going home')}
            value={prefs.out}
            onChange={(out) => updateTrainPrefs({ out })}
          />
          <WindowEditor
            title={t('Terug naar Leuven', 'Back to Leuven')}
            value={prefs.back}
            onChange={(back) => updateTrainPrefs({ back })}
          />
          <View style={styles.list}>
            <MinuteStepper
              first
              label={t('Overstappen', 'Changing')}
              hint={t(
                'Minstens zoveel tijd tussen bus en trein. Een krappere bus zie je wel onder Hele reis.',
                'At least this much time between bus and train. Tighter buses show under Full journey.',
              )}
              value={bus.transfer}
              min={TRANSFER_MIN}
              max={TRANSFER_MAX}
              onChange={(transfer) => updateBusPrefs({ transfer })}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              updateTrainPrefs({ out: DEFAULT_PREFS.out, back: DEFAULT_PREFS.back });
              updateBusPrefs({ transfer: DEFAULT_BUS.transfer });
            }}
            style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
          >
            <Text style={styles.resetText}>{t('Standaard herstellen', 'Restore defaults')}</Text>
          </Pressable>
        </View>
      </Sheet>
    </HeadScroll>
  );
}

/** "6:00 tot 22:00": de uren van een venster, voor de regel Uren en overstap. */
function hoursOf(w: TripWindow): string {
  return t(`${w.fromHour}:00 tot ${w.toHour}:00`, `${w.fromHour}:00 to ${w.toHour}:00`);
}

function Row({
  label,
  hint,
  empty = false,
  first = false,
  onPress,
}: {
  label: string;
  hint: string;
  /** Nog niets gekozen: dan is de regel een vraag. */
  empty?: boolean;
  first?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${hint}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, first && styles.first, pressed && styles.rowPressed]}
    >
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.hint, empty && styles.hintEmpty]}>{hint}</Text>
      </View>
      <ChevronRight color={COLORS.muted} size={18} />
    </Pressable>
  );
}

/** Een regel met een schakelaar. */
function SwitchRow({
  label,
  hint,
  value,
  onChange,
  first = false,
}: {
  label: string;
  hint: string;
  value: boolean;
  onChange: (value: boolean) => void;
  first?: boolean;
}) {
  return (
    <View style={[styles.row, first && styles.first]}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
        thumbColor={COLORS.plate}
        accessibilityLabel={label}
      />
    </View>
  );
}

/** Een rij dagen om aan te tikken; ze blijven aaneensluitend (zie `toggleWindowDay`). */
function DayRow({
  label,
  value,
  days,
  first = false,
  onChange,
}: {
  label: string;
  value: TripWindow;
  days: number[];
  first?: boolean;
  onChange: (next: TripWindow) => void;
}) {
  const chosen = windowDays(value);
  return (
    <View style={[styles.row, first && styles.first]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Text style={[styles.label, styles.text]}>{label}</Text>
      <View style={styles.chips}>
        {days.map((day) => {
          const active = chosen.includes(day);
          return (
            <Pressable
              key={day}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${label}: ${DAY_NAMES[day]}`}
              onPress={() => onChange(toggleWindowDay(value, day, days))}
              style={({ pressed }) => [styles.day, active && styles.chipActive, pressed && styles.pressed]}
            >
              <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{DAY_NAMES[day]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Een aantal minuten met min en plus. */
function MinuteStepper({
  label,
  hint,
  value,
  min,
  max,
  first = false,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  first?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <View style={[styles.row, first && styles.first]}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <View style={styles.stepper}>
        <StepButton icon="minus" label={t(`${label}: een minuut minder`, `${label}: one minute less`)} onPress={() => onChange(Math.max(min, value - 1))} />
        <Text style={[styles.value, styles.minutes]} accessibilityLiveRegion="polite">
          {`${value} min`}
        </Text>
        <StepButton icon="plus" label={t(`${label}: een minuut meer`, `${label}: one minute more`)} onPress={() => onChange(Math.min(max, value + 1))} />
      </View>
    </View>
  );
}

/** Een uur met min en plus; 24 is middernacht. */
function HourStepper({
  label,
  hint,
  value,
  min,
  max,
  first = false,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  first?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <View style={[styles.row, first && styles.first]}>
      <View style={styles.text}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      <View style={styles.stepper}>
        <StepButton icon="minus" label={t(`${label}: een uur vroeger`, `${label}: an hour earlier`)} onPress={() => onChange(Math.max(min, value - 1))} />
        <Text style={[styles.value, styles.clock]} accessibilityLiveRegion="polite">
          {`${value % 24}:00`}
        </Text>
        <StepButton icon="plus" label={t(`${label}: een uur later`, `${label}: an hour later`)} onPress={() => onChange(Math.min(max, value + 1))} />
      </View>
    </View>
  );
}

/** Een venster: aan of uit, en van wanneer tot wanneer, per dag en per uur. */
function WindowEditor({ title, value, onChange }: { title: string; value: TripWindow; onChange: (next: TripWindow) => void }) {
  const set = (change: Partial<TripWindow>) => onChange({ ...value, ...change });
  return (
    <View style={styles.list}>
      <View style={[styles.row, styles.first]}>
        <View style={styles.text}>
          <Text style={styles.label}>{title}</Text>
          <Text style={styles.hint}>{value.on ? windowLabel(value) : t('Uit', 'Off')}</Text>
        </View>
        <Switch
          value={value.on}
          onValueChange={(on) => set({ on })}
          trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
          thumbColor={COLORS.plate}
          accessibilityLabel={title}
        />
      </View>
      {value.on ? (
        <>
          <Moment
            label={t('Van', 'From')}
            day={value.fromDay}
            hour={value.fromHour}
            onChange={(fromDay, fromHour) => set({ fromDay, fromHour })}
          />
          <Moment label={t('Tot', 'Until')} day={value.toDay} hour={value.toHour} onChange={(toDay, toHour) => set({ toDay, toHour })} />
        </>
      ) : null}
    </View>
  );
}

function Moment({
  label,
  day,
  hour,
  onChange,
}: {
  label: string;
  day: number;
  hour: number;
  onChange: (day: number, hour: number) => void;
}) {
  // Het uur loopt over middernacht naar de volgende of vorige dag.
  const shiftHour = (delta: number) => {
    const total = (day * 24 + hour + delta + 7 * 24) % (7 * 24);
    onChange(Math.floor(total / 24), total % 24);
  };
  return (
    <View style={styles.row}>
      <Text style={[styles.label, styles.momentLabel]}>{label}</Text>
      <View style={styles.stepper}>
        <StepButton icon="left" label={t(`${label}: een dag vroeger`, `${label}: a day earlier`)} onPress={() => onChange((day + 6) % 7, hour)} />
        <Text style={styles.value} accessibilityLiveRegion="polite">
          {DAY_NAMES[day]}
        </Text>
        <StepButton icon="right" label={t(`${label}: een dag later`, `${label}: a day later`)} onPress={() => onChange((day + 1) % 7, hour)} />
      </View>
      <View style={styles.stepper}>
        <StepButton icon="minus" label={t(`${label}: een uur vroeger`, `${label}: an hour earlier`)} onPress={() => shiftHour(-1)} />
        <Text style={[styles.value, styles.clock]} accessibilityLiveRegion="polite">
          {`${hour}:00`}
        </Text>
        <StepButton icon="plus" label={t(`${label}: een uur later`, `${label}: an hour later`)} onPress={() => shiftHour(1)} />
      </View>
    </View>
  );
}

function StepButton({ icon, label, onPress }: { icon: 'left' | 'right' | 'minus' | 'plus'; label: string; onPress: () => void }) {
  const Icon = icon === 'left' ? ChevronLeft : icon === 'right' ? ChevronRight : icon === 'minus' ? Minus : Plus;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [styles.step, pressed && styles.pressed]}
    >
      <Icon color={COLORS.strong} size={16} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  content: { padding: SPACING.lg, gap: SPACING.sm, paddingBottom: SPACING.xxl },
  sectionTitle: {
    fontFamily: FONTS.semibold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: COLORS.muted,
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.xs,
  },
  note: { ...TYPE.small, color: COLORS.muted, paddingHorizontal: SPACING.xs },
  pressed: { opacity: 0.6 },
  spaced: { marginTop: SPACING.lg },

  list: { backgroundColor: COLORS.surface, borderRadius: 20, overflow: 'hidden', ...CARD_SHADOW },
  sheetList: { gap: SPACING.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line,
  },
  first: { borderTopWidth: 0 },
  rowPressed: { backgroundColor: COLORS.paper2 },
  text: { flex: 1, gap: 2 },
  label: { ...TYPE.body, fontFamily: TYPE.cardTitle.fontFamily, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  hintEmpty: { color: COLORS.strong, fontFamily: FONTS.semibold },
  addRow: { gap: SPACING.sm },
  addText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.strong },

  chips: { flexDirection: 'row', gap: 6 },
  chip: {
    maxWidth: 110,
    paddingHorizontal: 12,
    height: 36,
    justifyContent: 'center',
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.wash,
  },
  day: { width: 48, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  chipActive: { backgroundColor: COLORS.selected },
  column: { flexDirection: 'column', alignItems: 'stretch', gap: SPACING.sm },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  wheel: { alignItems: 'center' },
  kinds: { flexDirection: 'row', gap: SPACING.sm },
  kind: {
    flex: 1,
    gap: SPACING.sm,
    padding: SPACING.md + 2,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    ...CARD_SHADOW,
  },
  kindActive: { backgroundColor: COLORS.selected },
  kindLabel: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  kindLabelActive: { color: COLORS.onSelected },
  kindHint: { ...TYPE.small, color: COLORS.muted },
  kindHintActive: { color: COLORS.onSelected, opacity: 0.8 },
  chipLabel: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body },
  chipLabelActive: { fontFamily: FONTS.semibold, color: COLORS.onSelected },

  smallButton: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash },
  smallButtonText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },

  momentLabel: { flex: 1 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  step: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
  value: { fontFamily: FONTS.bold, fontSize: 15, color: COLORS.ink, minWidth: 30, textAlign: 'center' },
  clock: { minWidth: 46, fontVariant: ['tabular-nums'] },
  minutes: { minWidth: 52, fontVariant: ['tabular-nums'] },

  reset: { alignSelf: 'flex-start', paddingVertical: SPACING.sm, paddingHorizontal: SPACING.xs },
  resetText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
});
