import { Check } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  allowedCount,
  askPermission,
  getAllowed,
  listApps,
  rememberAppLabels,
  missingPermissions,
  pickAllowedOnIos,
  setAllowed,
  type FocusApp,
  type FocusPermission,
} from '../../focus';
import { t } from '../../i18n';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';
import { Sheet } from '../planning/PlanningSheets';
import { Button } from '../ui';

/**
 * Het slot op de andere apps: waarom, welke toestemming het vraagt, en wat er
 * open blijft. Je krijgt dit blad de eerste keer dat je begint, en daarna via de
 * regel met het slotje.
 *
 * Google en Apple willen dat je vóór de toestemming leest waarvoor ze dient;
 * haal die uitleg dus niet weg. Op Android kies je de apps hier, op een iPhone in
 * het venster van Apple: daar mag een app niet weten welke apps je hebt.
 *
 * **Na de uitleg komt altijd de vraag zelf** (App Review, richtlijn 5.1.1(iv),
 * december 2026: versie 1.7.1 werd daarom geweigerd). Zolang een toestemming
 * ontbreekt en nog niet gevraagd is, staat er dus één knop, "Doorgaan", en geen
 * "Toestaan" en geen "Zonder slot beginnen": wie de uitleg kon wegklikken, stelde
 * de vraag van Apple uit. Pas na het antwoord, ook een weigering, kan je zonder
 * slot beginnen of de instellingen openen.
 */
export function FocusSheet({ onChoose, onClose }: { onChoose: (withLock: boolean) => void; onClose: () => void }) {
  return (
    <Sheet visible title={FOCUS_TITLE} onClose={onClose}>
      <FocusContent starting={false} onChoose={onChoose} />
    </Sheet>
  );
}

export const FOCUS_TITLE = t('Je andere apps op slot', 'Lock your other apps');

/** De inhoud apart, voor een blad dat al open staat (Instellingen van Blokken). */
export function FocusContent({
  starting,
  onChoose,
}: {
  /** Geopend door "Beginnen": de knoppen starten dan meteen. */
  starting: boolean;
  onChoose: (withLock: boolean) => void;
}) {
  const [missing, setMissing] = useState<FocusPermission[]>(missingPermissions);
  const [count, setCount] = useState(allowedCount);
  const [picking, setPicking] = useState(false);
  /** Wat in dit blad al gevraagd werd: ontbreekt het nog, dan werd het geweigerd. */
  const [asked, setAsked] = useState<ReadonlySet<FocusPermission>>(() => new Set());
  const next = missing[0] ?? null;
  const refused = next !== null && asked.has(next);

  // Op Android kom je terug uit de instellingen; dan kijken we opnieuw.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setMissing(missingPermissions());
    });
    return () => subscription.remove();
  }, []);

  const ask = async (which: FocusPermission) => {
    setAsked((current) => new Set(current).add(which));
    await askPermission(which);
    setMissing(missingPermissions());
  };

  // Na een weigering kan het op iOS enkel nog in Instellingen; Android opent de juiste pagina.
  const openSettings = () => (next && Platform.OS === 'android' ? void askPermission(next) : void Linking.openSettings());

  const pick = async () => {
    if (Platform.OS === 'ios') setCount(await pickAllowedOnIos());
    else setPicking((open) => !open);
  };

  return (
    <>
      <Text style={styles.body}>
        {t(
          'Zolang de teller loopt, gaan al je apps op slot behalve wat je toelaat. Bellen en de instellingen blijven altijd werken. Pauzeren of stoppen haalt het slot eraf.',
          'While the timer runs, all your apps are locked except the ones you allow. Calls and settings always keep working. Pausing or stopping removes the lock.',
        )}
      </Text>

      {next && !refused ? (
        <>
          <Text style={styles.body}>{permissionText(next)}</Text>
          <Button label={t('Doorgaan', 'Continue')} onPress={() => void ask(next)} />
        </>
      ) : null}

      {next && refused ? (
        <>
          <Text style={styles.body}>{refusedText(next)}</Text>
          <Button variant="ghost" label={t('Naar Instellingen', 'Open Settings')} onPress={openSettings} />
          <Button
            label={starting ? t('Zonder slot beginnen', 'Start without lock') : t('Zonder slot blokken', 'Study without lock')}
            onPress={() => onChoose(false)}
          />
        </>
      ) : null}

      {!next ? (
        <>
          <Button
            variant="ghost"
            label={
              count === 0
                ? t('Toegelaten apps kiezen', 'Choose allowed apps')
                : t(`Toegelaten apps (${count})`, `Allowed apps (${count})`)
            }
            onPress={() => void pick()}
          />
          {picking ? <AppPicker onChange={setCount} /> : null}
          <Button
            label={starting ? t('Beginnen met slot', 'Start with lock') : t('Met slot blokken', 'Study with lock')}
            onPress={() => onChoose(true)}
          />
          <Button
            variant="ghost"
            label={starting ? t('Zonder slot beginnen', 'Start without lock') : t('Zonder slot blokken', 'Study without lock')}
            onPress={() => onChoose(false)}
          />
        </>
      ) : null}
      <Text style={styles.hint}>
        {t(
          'Welke apps je hebt of gebruikt, blijft op je telefoon. VTK weet enkel of je met slot studeerde.',
          'Which apps you have or use stays on your phone. VTK only knows whether you studied with the lock.',
        )}
      </Text>
    </>
  );
}

function permissionText(which: FocusPermission): string {
  if (which === 'screenTime') {
    return t(
      'Daarvoor vraagt je toestel zo meteen toegang tot Schermtijd. Welke apps open blijven, kies je daarna zelf.',
      'For this, your device will ask for access to Screen Time. You choose which apps stay open afterwards.',
    );
  }
  if (which === 'usage') {
    return t(
      'VTK moet zien welke app vooraan staat (gebruikstoegang). Dat wordt niet bewaard of doorgestuurd.',
      'VTK needs to see which app is in front (usage access). This is not stored or sent anywhere.',
    );
  }
  return t(
    'VTK moet over andere apps kunnen tonen, om er het slot op te leggen.',
    'VTK needs to display over other apps, to put the lock on them.',
  );
}

/** Na een weigering: wat er niet kan, en waar je het later aanzet. */
function refusedText(which: FocusPermission): string {
  if (which === 'screenTime') {
    return t(
      'Zonder toegang tot Schermtijd kan VTK je apps niet op slot zetten. Je kan die toegang later geven in de instellingen van je toestel, of gewoon zonder slot blokken.',
      'Without access to Screen Time, VTK cannot lock your apps. You can give that access later in your device settings, or just study without the lock.',
    );
  }
  return t(
    'Zonder die toestemming kan VTK je apps niet op slot zetten. Je kan ze later aanzetten in de instellingen, of gewoon zonder slot blokken.',
    'Without that permission, VTK cannot lock your apps. You can turn it on later in settings, or just study without the lock.',
  );
}

/** Enkel Android: de apps op dit toestel, met een vinkje bij wat open blijft. */
function AppPicker({ onChange }: { onChange: (count: number) => void }) {
  const [apps, setApps] = useState<FocusApp[] | null>(null);
  const [allowed, setLocal] = useState(() => new Set(getAllowed()));
  const [query, setQuery] = useState('');

  useEffect(() => {
    let gone = false;
    void listApps()
      .catch(() => [])
      .then((found) => {
        if (!gone) setApps(found);
      });
    return () => {
      gone = true;
    };
  }, []);

  const toggle = (id: string) => {
    const next = new Set(allowed);
    if (!next.delete(id)) next.add(id);
    setLocal(next);
    setAllowed([...next]);
    rememberAppLabels((apps ?? []).filter((app) => next.has(app.id)));
    onChange(next.size);
  };

  if (!apps) return <Text style={styles.hint}>{t('Apps ophalen', 'Loading apps')}</Text>;
  const needle = query.trim().toLowerCase();

  return (
    <View style={styles.picker}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('Zoek een app', 'Search for an app')}
        placeholderTextColor={COLORS.muted}
        style={styles.search}
      />
      {apps
        .filter((app) => app.label.toLowerCase().includes(needle))
        .map((app) => {
          const on = allowed.has(app.id);
          return (
            <Pressable
              key={app.id}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={app.label}
              onPress={() => toggle(app.id)}
              style={styles.app}
            >
              <Text style={styles.appName} numberOfLines={1}>
                {app.label}
              </Text>
              <View style={[styles.box, on && styles.boxOn]}>
                {on ? <Check color={COLORS.onSelectedAccent} size={15} strokeWidth={3} /> : null}
              </View>
            </Pressable>
          );
        })}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { ...TYPE.body, color: COLORS.ink },
  hint: { ...TYPE.small, color: COLORS.muted },
  permission: { gap: SPACING.sm, padding: SPACING.md, borderRadius: RADIUS.md, backgroundColor: COLORS.surface },
  picker: { gap: SPACING.xs },
  search: {
    ...TYPE.body,
    color: COLORS.ink,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.controlBorder,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  app: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 46,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.line,
  },
  appName: { flex: 1, fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.ink },
  box: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: COLORS.controlBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
});
