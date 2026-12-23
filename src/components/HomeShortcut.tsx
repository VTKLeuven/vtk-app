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
  Pencil,
  Sandwich,
  ScanLine,
  Ticket,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useTabRouter, type TabTarget } from '../navigation';
import { useApp } from '../state/app';
import { markHomeShortcutSeen, setHomeShortcut, useHomeShortcut, useHomeShortcutSeen } from '../homeLayout';
import { COLORS, FONTS, HEAD, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { Sheet } from './planning/PlanningSheets';
import { t } from '../i18n';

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
 * Wat de ronde knop in de gele kop van Home kan openen. Tot eind november 2026
 * opende hij altijd "Code scannen", en enkel voor wie iets te scannen had; dat
 * werd niet gebruikt. Nu kiest iedereen zelf.
 */
const CHOICES: Choice[] = [
  { key: 'broodjes', label: t('Broodjes', 'Sandwiches'), icon: Sandwich, to: () => '/broodjes' },
  {
    key: 'planning',
    label: 'Planning',
    icon: CalendarDays,
    to: () => ({ pathname: '/kalender', params: { tab: 'planning', week: '1', les: '', deadline: '', n: String(Date.now()) } }),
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
 * De ronde navy knop links van je bonnetjes in de kop van Home: één tik opent
 * wat je koos, lang drukken laat je kiezen. Je keuze blijft op dit toestel.
 *
 * Dat lang drukken zag niemand (eind november 2026). Daarom staat er een
 * potloodje op de knop tot je één keer gekozen hebt.
 */
export function HomeShortcut() {
  const router = useTabRouter();
  const { current } = useShortcutChoice();
  const seen = useHomeShortcutSeen();
  const [picking, setPicking] = useState(false);
  const Icon = current.icon;

  const openPicker = () => {
    setPicking(true);
    if (!seen) markHomeShortcutSeen();
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={current.label}
        accessibilityHint={t('Lang drukken om te kiezen wat deze knop opent', 'Long press to choose what this button opens')}
        onPress={() => router.push(current.to())}
        onLongPress={openPicker}
        delayLongPress={350}
        hitSlop={6}
        style={({ pressed }) => [styles.round, pressed && styles.pressed]}
      >
        <Icon color={HEAD.onButton} size={19} />
        {seen ? null : (
          <View style={styles.badge} pointerEvents="none">
            <Pencil color={COLORS.strong} size={9} strokeWidth={3} />
          </View>
        )}
      </Pressable>

      <ShortcutSheet visible={picking} onClose={() => setPicking(false)} />
    </>
  );
}

/** Wat je mag kiezen, en wat er nu gekozen is. */
function useShortcutChoice() {
  const { bootstrap } = useApp();
  const chosen = useHomeShortcut() ?? DEFAULT;
  const allowed = CHOICES.filter((choice) => !choice.needs || bootstrap?.abilities?.[choice.needs]);
  return { allowed, current: allowed.find((choice) => choice.key === chosen) ?? allowed[0] };
}

/** De naam van wat de knop nu opent, voor Instellingen. */
export function useShortcutLabel(): string {
  return useShortcutChoice().current.label;
}

/** Het blad om te kiezen: vanaf de knop zelf (lang drukken) en vanaf Instellingen. */
export function ShortcutSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { allowed, current } = useShortcutChoice();
  const pick = (key: string) => {
    setHomeShortcut(key);
    onClose();
  };
  return (
    <Sheet visible={visible} title={t('Wat opent de ronde knop?', 'What does the round button open?')} onClose={onClose}>
      <Text style={styles.hint}>
        {t(
          'De ronde knop bovenaan Home. Kies wat je het vaakst opent; lang op de knop drukken brengt je ook hier.',
          'The round button at the top of Home. Choose what you open most often; long-pressing the button brings you here too.',
        )}
      </Text>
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
                <ChoiceIcon color={active ? COLORS.yellow : COLORS.strong} size={18} />
              </View>
              <Text style={[styles.label, active && styles.labelActive]}>{choice.label}</Text>
              {active ? <Check color={COLORS.strong} size={18} strokeWidth={2.6} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  round: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: HEAD.button,
  },
  // Op de rand van de knop, met een rand in de kleur van de kop zodat het los staat.
  badge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: HEAD.bg,
  },
  pressed: { opacity: 0.7 },
  hint: { ...TYPE.small, color: COLORS.muted },
  list: { marginTop: SPACING.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, paddingVertical: 10 },
  rowPressed: { opacity: 0.6 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.line2 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paper2,
  },
  iconActive: { backgroundColor: COLORS.band },
  label: { flex: 1, fontFamily: FONTS.medium, fontSize: 15, color: COLORS.ink },
  labelActive: { fontFamily: FONTS.bold },
});
