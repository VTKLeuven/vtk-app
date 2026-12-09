import { Check, LocateFixed, MapPin } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fetchBusAddresses } from '../api/endpoints';
import type { BusPlace } from '../bus';
import { t } from '../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { Sheet } from './planning/PlanningSheets';
import { SearchField } from './SearchField';

/**
 * Een adres kiezen voor de bus bij Naar huis: je kot, of thuis. Zoeken gaat via
 * vtk.be bij Geopunt (adressen in Vlaanderen en Brussel). Bovenaan staat wat je al
 * koos; `allowNone` zet er "Geen bus" bij, voor thuis wanneer je opgehaald wordt.
 */
export function BusPlaceSheet({
  visible,
  title,
  current,
  suggestions = [],
  allowNone = false,
  noneLabel,
  footer,
  here,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  current: BusPlace | null;
  suggestions?: BusPlace[];
  allowNone?: boolean;
  /** Wat "geen adres" hier betekent; standaard "Geen bus". */
  noneLabel?: string;
  /** Onder de resultaten, bijvoorbeeld "Kies liever een station". */
  footer?: React.ReactNode;
  /** "Waar ik dan ben": vertrekken vanaf je locatie op dat moment. */
  here?: { active: boolean; onPick: () => void };
  onPick: (place: BusPlace | null) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const shown = useAddressResults(query, visible);

  const pick = (place: BusPlace | null) => {
    setQuery('');
    onPick(place);
  };
  const seen = new Set<string>();
  const chips = [current, ...suggestions].filter((place): place is BusPlace => {
    if (!place || seen.has(place.name)) return false;
    seen.add(place.name);
    return true;
  });

  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      {chips.length > 0 || allowNone || here ? (
        <View style={styles.chips}>
          {here ? (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: here.active }}
              onPress={() => {
                setQuery('');
                here.onPick();
              }}
              style={({ pressed }) => [styles.chip, here.active && styles.chipActive, pressed && styles.pressed]}
            >
              {here.active ? <Check color={COLORS.onSelected} size={14} /> : <LocateFixed color={COLORS.body} size={14} />}
              <Text style={[styles.chipLabel, here.active && styles.chipLabelActive]}>{t('Waar ik dan ben', 'Wherever I am then')}</Text>
            </Pressable>
          ) : null}
          {chips.map((place) => {
            const active = !here?.active && current?.name === place.name;
            return (
              <Pressable
                key={place.name}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => pick(place)}
                style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
              >
                {active ? <Check color={COLORS.onSelected} size={14} /> : null}
                <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{place.name.split(',')[0]}</Text>
              </Pressable>
            );
          })}
          {allowNone ? (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: current === null && !here?.active }}
              onPress={() => pick(null)}
              style={({ pressed }) => [styles.chip, current === null && !here?.active && styles.chipActive, pressed && styles.pressed]}
            >
              {current === null && !here?.active ? <Check color={COLORS.onSelected} size={14} /> : null}
              <Text style={[styles.chipLabel, current === null && !here?.active && styles.chipLabelActive]}>{noneLabel ?? t('Geen bus', 'No bus')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={t('Straat en huisnummer', 'Street and number')}
        label={t('Zoek een adres', 'Search an address')}
        autoFocus={chips.length === 0}
        style={styles.search}
      />
      {shown?.failed ? (
        <Text style={styles.status}>{t('De adressen konden niet geladen worden. Probeer later opnieuw.', 'Could not load the addresses. Try again later.')}</Text>
      ) : shown && shown.places.length === 0 ? (
        <Text style={styles.status}>
          {t('Geen adres gevonden. Typ de straat, het huisnummer en de gemeente.', 'No address found. Type the street, number and town.')}
        </Text>
      ) : null}
      {shown && shown.places.length > 0 ? (
        <View style={styles.results}>
          {shown.places.map((place, index) => (
            <Pressable
              key={place.name}
              accessibilityRole="button"
              onPress={() => pick(place)}
              style={({ pressed }) => [styles.result, index > 0 && styles.resultLine, pressed && styles.resultPressed]}
            >
              <MapPin color={COLORS.muted} size={16} />
              <Text style={styles.resultText}>{place.name}</Text>
              {current?.name === place.name ? <Check color={COLORS.strong} size={16} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
      {footer}
      <Text style={styles.note}>
        {t(
          'Elke halte tot twintig minuten stappen telt mee; de app kiest de bus die het best uitkomt. Je adres blijft op je toestel; vtk.be krijgt enkel de plek om de haltes te zoeken.',
          'Every stop up to a twenty-minute walk counts; the app picks the bus that suits you best. Your address stays on your device; vtk.be only gets the location to find the stops.',
        )}
      </Text>
    </Sheet>
  );
}

/**
 * Adressen bij een zoekterm, via vtk.be bij Geopunt. Vanaf drie letters, en pas
 * wanneer je even stopt met typen. `null` zolang er voor deze term niets is.
 */
export function useAddressResults(query: string, visible: boolean): { q: string; places: BusPlace[]; failed: boolean } | null {
  const [results, setResults] = useState<{ q: string; places: BusPlace[]; failed: boolean } | null>(null);
  useEffect(() => {
    const q = query.trim();
    if (!visible || q.length < 3) return;
    let live = true;
    // Even wachten tot je stopt met typen: elke letter een aanvraag is te veel.
    const timer = setTimeout(() => {
      fetchBusAddresses(q).then(
        (body) => live && setResults({ q, places: body.addresses, failed: false }),
        () => live && setResults({ q, places: [], failed: true }),
      );
    }, 350);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, visible]);
  return query.trim().length >= 3 && results?.q === query.trim() ? results : null;
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: SPACING.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
  },
  chipActive: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  chipLabel: { fontFamily: FONTS.medium, fontSize: 14, color: COLORS.body },
  chipLabelActive: { fontFamily: FONTS.semibold, color: COLORS.onSelected },
  search: { margin: 0, marginBottom: SPACING.md },
  status: { ...TYPE.small, color: COLORS.muted, marginBottom: SPACING.md },
  results: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden', marginBottom: SPACING.md },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 13,
  },
  resultLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  resultPressed: { backgroundColor: COLORS.paper2 },
  resultText: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
  note: { ...TYPE.small, color: COLORS.muted },
});
