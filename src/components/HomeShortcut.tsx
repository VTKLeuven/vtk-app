import {
  BookMarked,
  BookOpen,
  CalendarDays,
  CalendarRange,
  Check,
  GraduationCap,
  HandHeart,
  MapPin,
  Music,
  ScanLine,
  Ticket,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTabRouter, type TabTarget } from '../navigation';
import { useApp } from '../state/app';
import { getPref, setPref } from '../storage';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { GlassButton } from './glass/GlassButton';
import { Broodje } from './icons/Broodje';
import { Sheet } from './planning/PlanningSheets';
import { t } from '../i18n';

const KEY = 'home-snelknop';

type Choice = {
  key: string;
  label: string;
  icon: LucideIcon;
  /** Het adres; een functie voor wat elke keer een nieuw volgnummer vraagt. */
  to: () => TabTarget;
  /** Enkel tonen voor wie dit mag. */
  needs?: 'scanTickets';
};

/**
 * Wat de ronde knop rechtsboven op Home kan openen. Tot eind november 2026
 * opende hij altijd "Code scannen", en enkel voor wie iets te scannen had; dat
 * werd niet gebruikt. Nu kiest iedereen zelf.
 *
 * De broodjes hebben een eigen icoon (`Broodje`): het brood van lucide had een
 * spits dak en leek naast het huisje van Home op een tweede huis.
 */
const CHOICES: Choice[] = [
  { key: 'broodjes', label: t('Broodjes', 'Sandwiches'), icon: Broodje, to: () => '/broodjes' },
  {
    key: 'planning',
    label: 'Planning',
    icon: CalendarDays,
    to: () => ({ pathname: '/kalender', params: { tab: 'planning', week: '1', les: '', n: String(Date.now()) } }),
  },
  { key: 'evenementen', label: t('Evenementen', 'Events'), icon: CalendarRange, to: () => ({ pathname: '/kalender', params: { tab: 'agenda' } }) },
  { key: 'blokken', label: t('Samen blokken', 'Study together'), icon: BookOpen, to: () => ({ pathname: '/studies', params: { tab: 'blokken' } }) },
  { key: 'cudi', label: t('Cursusdienst', 'Course shop'), icon: BookMarked, to: () => ({ pathname: '/studies', params: { tab: 'cudi' } }) },
  { key: 'burgieclan', label: 'Burgieclan', icon: GraduationCap, to: () => ({ pathname: '/studies', params: { tab: 'burgieclan' } }) },
  { key: 'tickets', label: t('Mijn tickets', 'My tickets'), icon: Ticket, to: () => ({ pathname: '/tickets', params: { tab: 'mijne' } }) },
  { key: 'shiften', label: t('Shiften', 'Shifts'), icon: HandHeart, to: () => '/shiften' },
  { key: 'alma', label: 'Alma', icon: UtensilsCrossed, to: () => '/alma' },
  { key: 'lokalen', label: t('Lokalen', 'Rooms'), icon: MapPin, to: () => '/lokalen' },
  { key: 'piano', label: 'Piano', icon: Music, to: () => '/piano' },
  { key: 'deur', label: t('Tickets scannen', 'Scan tickets'), icon: ScanLine, to: () => '/deur', needs: 'scanTickets' },
];

const DEFAULT = 'broodjes';

/**
 * De ronde glazen knop links van je bonnetjes, rechtsboven op Home: één tik opent
 * wat je koos, lang drukken laat je kiezen. Je keuze blijft op dit toestel.
 */
export function HomeShortcut() {
  const router = useTabRouter();
  const { bootstrap } = useApp();
  const [chosen, setChosen] = useState(() => getPref(KEY) ?? DEFAULT);
  const [picking, setPicking] = useState(false);

  const allowed = CHOICES.filter((choice) => !choice.needs || bootstrap?.abilities?.[choice.needs]);
  const current = allowed.find((choice) => choice.key === chosen) ?? allowed[0];
  const Icon = current.icon;

  const pick = (key: string) => {
    setPref(KEY, key);
    setChosen(key);
    setPicking(false);
  };

  return (
    <>
      <GlassButton
        icon={Icon}
        accessibilityLabel={current.label}
        accessibilityHint={t('Lang drukken om te kiezen wat deze knop opent', 'Long press to choose what this button opens')}
        onPress={() => router.push(current.to())}
        onLongPress={() => setPicking(true)}
        delayLongPress={350}
      />

      <Sheet visible={picking} title={t('Wat opent deze knop?', 'What does this button open?')} onClose={() => setPicking(false)}>
        <Text style={styles.hint}>{t('Kies wat je het vaakst opent. Je kan dit altijd wijzigen door lang op de knop te drukken.', 'Choose what you open most often. You can always change this by long-pressing the button.')}</Text>
        <View style={styles.list}>
          {allowed.map((choice, index) => {
            const ChoiceIcon = choice.icon;
            const active = choice.key === current.key;
            return (
              <Pressable
                key={choice.key}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => pick(choice.key)}
                style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.rowPressed]}
              >
                <View style={[styles.icon, active && styles.iconActive]}>
                  <ChoiceIcon color={active ? COLORS.onSelected : COLORS.strong} size={18} />
                </View>
                <Text style={[styles.label, active && styles.labelActive]}>{choice.label}</Text>
                {active ? <Check color={COLORS.strong} size={18} strokeWidth={2.6} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  hint: { ...TYPE.footnote, color: COLORS.muted },
  list: { marginTop: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, minHeight: 52, paddingVertical: SPACING.sm },
  rowPressed: { opacity: 0.6 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line2 },
  // De gekozen knop in de kleur van wat gekozen is, de rest op een navy waas.
  icon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },
  iconActive: { backgroundColor: COLORS.selected },
  label: { ...TYPE.bodyText, flex: 1, color: COLORS.ink },
  labelActive: { fontFamily: FONTS.semibold },
});
