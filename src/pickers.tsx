/*
 * `load()` laadt de kiezer met `require` en zet hem in de cache, dus het is bij
 * elke render dezelfde component. De React Compiler-regel `static-components`
 * kan dat niet zien en meent dat elke render een nieuwe component creëert; voor
 * een lazy geladen module klopt dat niet, dus staat die regel hier uit.
 */
/* eslint-disable react-hooks/static-components */
import { requireOptionalNativeModule } from 'expo';
import { useState, type ComponentType } from 'react';
import { NativeModules, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Sheet } from './components/planning/PlanningSheets';
import { t } from './i18n';
import { COLORS, FONTS, RADIUS, SPACING } from './theme/tokens';

/**
 * De eigen datum- en tijdkiezer van het toestel (@react-native-community/datetimepicker).
 *
 * Die module zit in Expo Go en in een build van na december 2026. In een oudere
 * build bestaat ze niet, en op Android gooit het pakket al bij het laden (zijn
 * specs gebruiken `getEnforcing`), dus we laden het enkel als de native module
 * er is, en dan laat: pas op het moment dat de kiezer opent. Treinen valt daar
 * terug op de wielen, en de rest van de app raakt deze module nooit aan.
 *
 * - **Android**: `RNCTimePicker` en `RNCDatePicker` zijn TurboModules, dus
 *   `requireOptionalNativeModule` zegt of ze er zijn.
 * - **iOS**: het is een gewone view manager (`RNDateTimePickerManager`), geen
 *   TurboModule, dus die vindt hij niet; we peilen de legacy-interop-config
 *   waar React Native zelf `getViewManagerConfig` via doet. Is die er niet, dan
 *   zijn de wielen het veilige antwoord.
 */

type PickerModule = typeof import('@react-native-community/datetimepicker');

/** De props die we gebruiken; de props van het pakket zelf zijn een unie van drie platformen. */
type PickerProps = {
  mode?: 'date' | 'time';
  value: Date;
  display?: 'spinner' | 'inline' | 'default';
  is24Hour?: boolean;
  onValueChange?: (event: unknown, date: Date) => void;
  onDismiss?: () => void;
};

let cached: { value: ComponentType<PickerProps> | null } | null = null;

/** Is de kiezer in deze build: Android TurboModules, iOS een legacy view manager. */
function nativePickerPresent(): boolean {
  if (Platform.OS === 'android') {
    return !!requireOptionalNativeModule('RNCTimePicker') && !!requireOptionalNativeModule('RNCDatePicker');
  }
  if (Platform.OS === 'ios') {
    try {
      const getConstants = (globalThis as { RN$LegacyInterop_UIManager_getConstantsForViewManager?: (name: string) => unknown })
        .RN$LegacyInterop_UIManager_getConstantsForViewManager;
      if (typeof getConstants === 'function') {
        if (getConstants('RNDateTimePickerManager') != null || getConstants('RNDateTimePicker') != null) return true;
        return false;
      }
    } catch {
      // geen interop-global; zie hieronder.
    }
    try {
      return NativeModules.RNDateTimePickerManager != null;
    } catch {
      return false;
    }
  }
  return false;
}

function load(): ComponentType<PickerProps> | null {
  if (cached) return cached.value;
  let value: ComponentType<PickerProps> | null = null;
  if (nativePickerPresent()) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require('@react-native-community/datetimepicker') as PickerModule;
      value = mod.default as unknown as ComponentType<PickerProps>;
    } catch {
      value = null;
    }
  }
  cached = { value };
  return value;
}

/** Heeft deze build zijn eigen datum- en tijdkiezer? */
export function hasNativePicker(): boolean {
  return load() !== null;
}

/** Het moment als de `Date` die de kiezer toont; de kiezer leest de klok van het toestel. */
export function momentToDate(moment: { date: string; minutes: number }): Date {
  const [year, month, day] = moment.date.split('-').map(Number);
  return new Date(year, month - 1, day, Math.floor(moment.minutes / 60), moment.minutes % 60);
}

/** En terug: het klokgetal dat de kiezer toonde, als een moment in Brussel. */
export function dateToMoment(value: Date): { date: string; minutes: number } {
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`,
    minutes: value.getHours() * 60 + value.getMinutes(),
  };
}

type PickerSheetProps = {
  open: boolean;
  value: Date;
  title: string;
  onClose: () => void;
  onPick: (date: Date) => void;
};

/** De tijdkiezer van het toestel: op Android een dialoog, op iOS wielen in een blad. */
export function TimePicker(props: PickerSheetProps) {
  return <NativePicker {...props} mode="time" />;
}

/** De datumkiezer van het toestel: op Android een kalenderdialoog, op iOS een kalender in een blad. */
export function DatePicker(props: PickerSheetProps) {
  return <NativePicker {...props} mode="date" />;
}

function NativePicker({ open, mode, value, title, onClose, onPick }: PickerSheetProps & { mode: 'time' | 'date' }) {
  const Picker = load();
  if (!Picker) return null;
  if (Platform.OS === 'android') {
    // De Android-component tekent niets: mounting opent de dialoog, unmounten sluit hem.
    if (!open) return null;
    return (
      <Picker
        mode={mode}
        value={value}
        is24Hour
        onValueChange={(_event, date) => onPick(date)}
        onDismiss={onClose}
      />
    );
  }
  return <IosSheet open={open} mode={mode} value={value} title={title} onClose={onClose} onPick={onPick} />;
}

/** iOS heeft geen dialoog die zichzelf opent, dus tonen we de kiezer in een blad en kiezen we met "Gereed". */
function IosSheet({ open, mode, value, title, onClose, onPick }: PickerSheetProps & { mode: 'time' | 'date' }) {
  const [draft, setDraft] = useState(value);
  const [wasOpen, setWasOpen] = useState(open);
  const Picker = load();
  // Bij het openen begint de kiezer weer bij het gekozen moment; bladeren zelf
  // werkt in `draft` en gaat pas bij "Gereed" naar buiten.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(value);
  }
  if (!Picker) return null;
  return (
    <Sheet visible={open} title={title} onClose={onClose}>
      <View style={styles.body}>
        <Picker
          mode={mode}
          display={mode === 'time' ? 'spinner' : 'inline'}
          value={draft}
          onValueChange={(_event, date) => setDraft(date)}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onPick(draft);
            onClose();
          }}
          style={({ pressed }) => [styles.done, pressed && styles.pressed]}
        >
          <Text style={styles.doneText}>{t('Gereed', 'Done')}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: SPACING.lg, paddingTop: SPACING.sm },
  done: { alignItems: 'center', paddingVertical: 14, borderRadius: RADIUS.pill, backgroundColor: COLORS.selected },
  doneText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.onSelected },
  pressed: { opacity: 0.6 },
});