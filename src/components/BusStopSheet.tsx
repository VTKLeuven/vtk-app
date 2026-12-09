import { Check } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppBusStop } from '../api/contract';
import { fetchBusStops } from '../api/endpoints';
import type { BusStop } from '../bus';
import { t } from '../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { Sheet } from './planning/PlanningSheets';
import { SearchField } from './SearchField';

/**
 * Een halte van De Lijn kiezen, voor de bus bij Naar huis: zoeken op naam (via
 * vtk.be), met bovenaan wat je al koos. `allowNone` zet er "Geen bus" bij, voor de
 * kant thuis wanneer je opgehaald wordt of stapt.
 */
export function BusStopSheet({
  visible,
  title,
  current,
  suggestions = [],
  allowNone = false,
  onPick,
  onClose,
}: {
  visible: boolean;
  title: string;
  current: BusStop | null;
  suggestions?: BusStop[];
  allowNone?: boolean;
  onPick: (stop: BusStop | null) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ q: string; stops: AppBusStop[]; failed: boolean } | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (!visible || q.length < 2) return;
    let live = true;
    // Even wachten tot je stopt met typen: elke letter een aanvraag is te veel.
    const timer = setTimeout(() => {
      fetchBusStops(q).then(
        (body) => live && setResults({ q, stops: body.stops, failed: false }),
        () => live && setResults({ q, stops: [], failed: true }),
      );
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, visible]);

  const pick = (stop: BusStop | null) => {
    setQuery('');
    setResults(null);
    onPick(stop);
  };
  const shown = query.trim().length >= 2 && results?.q === query.trim() ? results : null;
  const seen = new Set<string>();
  const chips = [current, ...suggestions].filter((stop): stop is BusStop => {
    if (!stop || seen.has(stop.name)) return false;
    seen.add(stop.name);
    return true;
  });

  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      {chips.length > 0 || allowNone ? (
        <View style={styles.chips}>
          {chips.map((stop) => {
            const active = current?.name === stop.name;
            return (
              <Pressable
                key={stop.name}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => pick(stop)}
                style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}
              >
                {active ? <Check color={COLORS.onSelected} size={14} /> : null}
                <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>{stop.name}</Text>
              </Pressable>
            );
          })}
          {allowNone ? (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected: current === null }}
              onPress={() => pick(null)}
              style={({ pressed }) => [styles.chip, current === null && styles.chipActive, pressed && styles.pressed]}
            >
              {current === null ? <Check color={COLORS.onSelected} size={14} /> : null}
              <Text style={[styles.chipLabel, current === null && styles.chipLabelActive]}>{t('Geen bus', 'No bus')}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <SearchField
        value={query}
        onChange={setQuery}
        placeholder={t('Zoek een halte van De Lijn', 'Search a De Lijn stop')}
        label={t('Zoek een halte', 'Search a stop')}
        style={styles.search}
      />
      {shown?.failed ? (
        <Text style={styles.status}>{t('De haltes konden niet geladen worden. Probeer later opnieuw.', 'Could not load the stops. Try again later.')}</Text>
      ) : shown && shown.stops.length === 0 ? (
        <Text style={styles.status}>{t('Geen halte gevonden.', 'No stop found.')}</Text>
      ) : null}
      {shown && shown.stops.length > 0 ? (
        <View style={styles.results}>
          {shown.stops.map((stop, index) => (
            <Pressable
              key={stop.id}
              accessibilityRole="button"
              onPress={() => pick({ name: stop.name, keys: stop.keys })}
              style={({ pressed }) => [styles.result, index > 0 && styles.resultLine, pressed && styles.resultPressed]}
            >
              <Text style={styles.resultText}>{stop.name}</Text>
              {current?.name === stop.name ? <Check color={COLORS.strong} size={16} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </Sheet>
  );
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
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 13,
  },
  resultLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  resultPressed: { backgroundColor: COLORS.paper2 },
  resultText: { fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
});
