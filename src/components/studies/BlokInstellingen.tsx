import { ChevronRight } from 'lucide-react-native';
import { useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { STUDY_POMODOROS } from '../../api/contract';
import { CAN_LOCK, allowedCount, focusChoice, missingPermissions, setFocusChoice } from '../../focus';
import { t } from '../../i18n';
import { getPref, setPref } from '../../storage';
import { COLORS, FONTS, SPACING, TYPE } from '../../theme/tokens';
import { CardList } from '../ui';
import { Choices } from './blokArt';

export const POMODORO_PREF = 'blok.pomodoro';

/**
 * Het slot en de lengte van een pomodoro hebben één bron (16 december 2026): de ronde knop,
 * Bouwen en Jij lezen ze hier en horen het als een van hen ze verandert. Met een eigen kopie
 * per plek begon een sessie met een slot dat je net elders had uitgezet.
 */
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const notify = () => listeners.forEach((listener) => listener());

/** De lengte van een pomodoro die je laatst koos: een index in `STUDY_POMODOROS`. */
export function savedPomodoro(): number {
  return getPref(POMODORO_PREF) === '1' ? 1 : 0;
}

export function savePomodoro(index: number): void {
  setPref(POMODORO_PREF, String(index));
  notify();
}

/** Met of zonder slot, voor iedereen die het toont. */
export function chooseLock(locked: boolean): void {
  setFocusChoice(locked ? 'on' : 'off');
  notify();
}

export function useLockChoice() {
  return useSyncExternalStore(subscribe, focusChoice);
}

export function usePomodoro(): number {
  return useSyncExternalStore(subscribe, savedPomodoro);
}

/** De lengtes van een pomodoro als keuzes, voor het blad van de manier en voor Jij. */
export function PomodoroChoices() {
  const value = usePomodoro();
  return (
    <Choices
      value={value}
      options={STUDY_POMODOROS.map((entry, index) => ({ value: index, label: t(`${entry.focus} min / ${entry.rest} min`, `${entry.focus} min / ${entry.rest} min`) }))}
      onChange={savePomodoro}
    />
  );
}

/**
 * De instellingen van samen blokken als lijst (16 december 2026): het slot op je andere apps,
 * welke apps mogen, en op vraag de lengte van een pomodoro. Dezelfde rijen staan in het blad
 * achter de ronde knop en in de kamer Jij. Het blad met de uitleg over het slot opent de
 * plek die de lijst toont (`onOpenFocus`), want een blad boven een blad loopt op iOS vast.
 */
export function SettingsList({
  onOpenFocus,
  pomodoro = false,
}: {
  onOpenFocus: () => void;
  /** Ook de lengte van een pomodoro tonen. */
  pomodoro?: boolean;
}) {
  const choice = useLockChoice();
  const withLock = CAN_LOCK && choice !== 'off';
  return (
    <View style={styles.root}>
      <CardList>
        {CAN_LOCK ? (
          <>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>{t('Andere apps op slot', 'Lock other apps')}</Text>
                <Text style={styles.rowSub}>{t('Nodig voor bakstenen', 'Needed for bricks')}</Text>
              </View>
              <Switch
                value={withLock}
                // Ontbreekt er een toestemming, dan eerst de uitleg waarvoor ze dient.
                onValueChange={(next) => (next && missingPermissions().length > 0 ? onOpenFocus() : chooseLock(next))}
                trackColor={{ true: COLORS.yellow, false: COLORS.line2 }}
                thumbColor={COLORS.plate}
                accessibilityLabel={t('Andere apps op slot', 'Lock other apps')}
              />
            </View>
            <Pressable accessibilityRole="button" onPress={onOpenFocus} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Text style={[styles.rowTitle, styles.flex]}>{t('Toegelaten apps', 'Allowed apps')}</Text>
              {allowedCount() > 0 ? <Text style={styles.rowValue}>{allowedCount()}</Text> : null}
              <ChevronRight color={COLORS.muted} size={18} />
            </Pressable>
          </>
        ) : (
          <View style={styles.row}>
            <Text style={styles.explain}>
              {t('Bakstenen verdien je in een versie van de app met het slot.', 'You earn bricks in a version of the app with the lock.')}
            </Text>
          </View>
        )}
        {pomodoro ? (
          <View style={styles.block}>
            <Text style={styles.rowTitle}>{t('Lengte van een pomodoro', 'Length of a pomodoro')}</Text>
            <PomodoroChoices />
          </View>
        ) : null}
      </CardList>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: SPACING.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, minHeight: 58 },
  block: { gap: SPACING.sm, paddingVertical: SPACING.md },
  flex: { flex: 1 },
  rowTitle: { fontFamily: FONTS.semibold, fontSize: 16, color: COLORS.ink },
  rowSub: { ...TYPE.small, color: COLORS.muted },
  rowValue: { ...TYPE.body, color: COLORS.body },
  explain: { ...TYPE.body, flex: 1, color: COLORS.body, paddingVertical: SPACING.sm },
  pressed: { opacity: 0.6 },
});
