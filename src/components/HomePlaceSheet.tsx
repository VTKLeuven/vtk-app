import { Check, MapPin, TrainFront } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { stationNear, type BusPlace } from '../bus';
import { t } from '../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import type { Station } from '../trains';
import { useAddressResults } from './BusPlaceSheet';
import { Sheet } from './planning/PlanningSheets';
import { SearchField } from './SearchField';
import { useStationResults } from './TrainCard';

type Mode = 'address' | 'station';

/**
 * Een thuis kiezen (december 2026, voorstel uit
 * https://claude.ai/artifact/Df6wG3rinCi5QzLx9iiGLm): een adres, en het station
 * volgt daaruit (het dichtste). Wie geen adres wil geven of buiten Vlaanderen en
 * Brussel woont (Geopunt kent enkel die), kiest onder Station enkel een station.
 *
 * Eén blad met twee zoekvelden en niet twee bladen na elkaar: een tweede `Modal`
 * openen terwijl de eerste nog dichtgaat, loopt op iOS mis.
 */
export function HomePlaceSheet({
  visible,
  title,
  place,
  station,
  name,
  onName,
  alternate,
  onAddress,
  onStation,
  onClearAddress,
  onRemove,
  onClose,
}: {
  visible: boolean;
  title: string;
  /** Het adres dat er nu staat. */
  place: BusPlace | null;
  /** Het station dat er nu staat. */
  station: Station | null;
  /** Een naam voor de plek ("Papa", "Kot van Lies"); zonder `onName` geen naamveld. */
  name?: string | null;
  onName?: (name: string) => void;
  /** Of deze plek om de week je thuis is, afwisselend met Thuis; zonder dit geen schakelaar. */
  alternate?: { value: boolean; onChange: (value: boolean) => void };
  /** Een adres gekozen, met het station het dichtst erbij. */
  onAddress: (place: BusPlace, station: Station) => void;
  /** Enkel een ander station; het adres blijft. */
  onStation: (station: Station) => void;
  /** Geen adres meer, enkel het station: geen bus aan die kant. */
  onClearAddress?: () => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<Mode>('address');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const addresses = useAddressResults(query, visible && mode === 'address');
  const stations = useStationResults(query, visible && mode === 'station');

  const switchTo = (next: Mode) => {
    setMode(next);
    setQuery('');
    setError(false);
  };

  const pickAddress = (picked: BusPlace) => {
    if (busy) return;
    setBusy(true);
    setError(false);
    stationNear(picked).then(
      (near) => {
        setBusy(false);
        if (!near) {
          setError(true);
          return;
        }
        setQuery('');
        onAddress(picked, near);
      },
      () => {
        setBusy(false);
        setError(true);
      },
    );
  };

  const pickStation = (picked: Station) => {
    setQuery('');
    onStation(picked);
  };

  const now = [place?.name, station ? t(`station ${station.name}`, `${station.name} station`) : null].filter(Boolean).join(' · ');

  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      {onName ? (
        <View style={styles.nameRow}>
          <Text style={styles.nameLabel}>{t('Naam', 'Name')}</Text>
          <TextInput
            value={name ?? ''}
            onChangeText={onName}
            placeholder={t('bv. Papa, Oma of Kot van Lies', 'e.g. Dad, Grandma or Lies’s place')}
            placeholderTextColor={COLORS.muted}
            accessibilityLabel={t('Naam van deze plek', 'Name of this place')}
            style={styles.nameInput}
            maxLength={24}
          />
        </View>
      ) : null}
      {alternate ? (
        <View style={styles.alternate}>
          <View style={styles.alternateText}>
            <Text style={styles.alternateLabel}>{t('Om de week mijn thuis', 'My home every other week')}</Text>
            <Text style={styles.note}>
              {t(
                'Afwisselend met Thuis: de kaart op Home gaat dan elk weekend naar de andere.',
                'Alternating with Home: the card on Home then goes to the other one each weekend.',
              )}
            </Text>
          </View>
          <Switch
            value={alternate.value}
            onValueChange={alternate.onChange}
            trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
            thumbColor={COLORS.plate}
            accessibilityLabel={t('Om de week mijn thuis', 'My home every other week')}
          />
        </View>
      ) : null}
      {now ? <Text style={styles.now}>{now}</Text> : null}

      <View style={styles.segment} accessibilityRole="radiogroup">
        {(['address', 'station'] as const).map((value) => {
          const active = mode === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => switchTo(value)}
              style={[styles.segmentItem, active && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                {value === 'address' ? t('Adres', 'Address') : t('Enkel een station', 'Just a station')}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {mode === 'address' ? (
        <>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={t('Straat, huisnummer en gemeente', 'Street, number and town')}
            label={t('Zoek een adres', 'Search an address')}
            autoFocus={!place && !station}
            style={styles.search}
          />
          {busy ? <Text style={styles.status}>{t('Het dichtste station zoeken', 'Finding the nearest station')}</Text> : null}
          {error ? (
            <Text style={styles.status}>
              {t('Geen station gevonden. Probeer opnieuw, of kies enkel een station.', 'No station found. Try again, or pick just a station.')}
            </Text>
          ) : null}
          {addresses?.failed ? (
            <Text style={styles.status}>{t('De adressen konden niet geladen worden. Probeer later opnieuw.', 'Could not load the addresses. Try again later.')}</Text>
          ) : addresses && addresses.places.length === 0 ? (
            <Text style={styles.status}>
              {t(
                'Geen adres gevonden. Buiten Vlaanderen en Brussel kies je enkel een station.',
                'No address found. Outside Flanders and Brussels, pick just a station.',
              )}
            </Text>
          ) : null}
          {addresses && addresses.places.length > 0 ? (
            <View style={styles.results}>
              {addresses.places.map((item, index) => (
                <Pressable
                  key={item.name}
                  accessibilityRole="button"
                  onPress={() => pickAddress(item)}
                  style={({ pressed }) => [styles.result, index > 0 && styles.resultLine, pressed && styles.resultPressed]}
                >
                  <MapPin color={COLORS.muted} size={16} />
                  <Text style={styles.resultText}>{item.name}</Text>
                  {place?.name === item.name ? <Check color={COLORS.strong} size={16} /> : null}
                </Pressable>
              ))}
            </View>
          ) : null}
          {place && onClearAddress ? (
            <Pressable
              accessibilityRole="button"
              onPress={onClearAddress}
              style={({ pressed }) => [styles.link, pressed && styles.pressed]}
            >
              <Text style={styles.linkText}>{t('Geen adres, enkel het station', 'No address, just the station')}</Text>
            </Pressable>
          ) : null}
          <Text style={styles.note}>
            {t(
              'Je station wordt het dichtste bij dit adres, en de bus komt er vanzelf bij. Je adres blijft op je toestel; vtk.be krijgt enkel de plek om de haltes te zoeken.',
              'Your station becomes the nearest one to this address, and the bus is added by itself. Your address stays on your device; vtk.be only gets the location to find the stops.',
            )}
          </Text>
        </>
      ) : (
        <>
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder={t('Zoek een station', 'Search a station')}
            label={t('Zoek een station', 'Search a station')}
            autoFocus
            style={styles.search}
          />
          {stations.failed ? (
            <Text style={styles.status}>
              {t('De stations konden niet geladen worden. Probeer later opnieuw.', 'Could not load the stations. Try again later.')}
            </Text>
          ) : null}
          {stations.results.length > 0 ? (
            <View style={styles.results}>
              {stations.results.map((item, index) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => pickStation(item)}
                  style={({ pressed }) => [styles.result, index > 0 && styles.resultLine, pressed && styles.resultPressed]}
                >
                  <TrainFront color={COLORS.muted} size={16} />
                  <Text style={styles.resultText}>{item.name}</Text>
                  {station?.id === item.id ? <Check color={COLORS.strong} size={16} /> : null}
                </Pressable>
              ))}
            </View>
          ) : null}
          <Text style={styles.note}>
            {place
              ? t('Je adres blijft; de bus rijdt dan naar dit station.', 'Your address stays; the bus then goes to this station.')
              : t('Zonder adres toont de kaart enkel de treinen.', 'Without an address the card only shows the trains.')}
          </Text>
        </>
      )}

      {onRemove ? (
        <Pressable accessibilityRole="button" onPress={onRemove} style={({ pressed }) => [styles.remove, pressed && styles.pressed]}>
          <Text style={styles.removeText}>{t('Verwijderen', 'Remove')}</Text>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    marginBottom: SPACING.md,
  },
  nameLabel: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.muted },
  alternate: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginBottom: SPACING.md },
  alternateText: { flex: 1, gap: 2 },
  alternateLabel: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  nameInput: { flex: 1, fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink, paddingVertical: 0 },
  now: { ...TYPE.small, color: COLORS.body, marginBottom: SPACING.md },
  segment: { flexDirection: 'row', padding: 3, borderRadius: RADIUS.pill, backgroundColor: COLORS.wash, marginBottom: SPACING.md },
  segmentItem: { flex: 1, height: 38, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: COLORS.selected },
  segmentText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.body },
  segmentTextActive: { color: COLORS.onSelected },
  search: { margin: 0, marginBottom: SPACING.md },
  status: { ...TYPE.small, color: COLORS.muted, marginBottom: SPACING.md },
  results: { backgroundColor: COLORS.surface, borderRadius: 16, overflow: 'hidden', marginBottom: SPACING.md },
  result: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingHorizontal: SPACING.lg, paddingVertical: 13 },
  resultLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line },
  resultPressed: { backgroundColor: COLORS.paper2 },
  resultText: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
  link: { alignSelf: 'flex-start', paddingVertical: SPACING.sm, marginBottom: SPACING.sm },
  linkText: { fontFamily: FONTS.semibold, fontSize: 14, color: COLORS.strong },
  note: { ...TYPE.small, color: COLORS.muted },
  remove: { alignSelf: 'flex-start', paddingVertical: SPACING.md, marginTop: SPACING.md },
  removeText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.dangerInk },
});
