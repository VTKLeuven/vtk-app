import { ArrowUpRight, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, isValidElement } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useLayout } from '../theme/layout';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { t } from '../i18n';

/**
 * De bouwstenen die op elk scherm terugkomen, in de taal van Glas (eind november
 * 2026): witte kaarten en gegroepeerde lijsten op papier, zonder schaduw; een
 * navy pil als primaire knop; en geel enkel voor de ene prominente knop van een
 * scherm (`variant="prominent"`).
 *
 * Geen gradiënten en geen kaart in een kaart.
 */

// ── Kaart ───────────────────────────────────────────────────────────────────

export function Card({
  children,
  style,
  /** Markeert een uitgelichte kaart met een navy rand (tot Glas was die geel). */
  featured = false,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  featured?: boolean;
}) {
  return (
    <View style={[styles.card, featured && styles.cardFeatured, style]}>{children}</View>
  );
}

/**
 * Een aanraakbare kaart. Bewust een lichte indruk bij het indrukken en geen
 * beweging: de site houdt hover ook ingetogen.
 */
export function CardButton({
  children,
  onPress,
  style,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed, style]}
    >
      {children}
    </Pressable>
  );
}

/**
 * Een gegroepeerde lijst (inset grouped): één witte cel op papier, met een
 * haarlijn tussen de rijen en niet erna. De haarlijn begint waar de tekst
 * begint, niet aan de rand, zoals in Instellingen op iOS.
 *
 * - `inset` is de lucht links en rechts van elke rij, of `0` voor een rij die
 *   zelf zijn marge zet (een `ListRow`, die dan tot tegen de rand oplicht).
 * - `separatorInset` is waar de haarlijn begint; standaard 16, de tekst van een
 *   rij zonder icoon. Rijen met een `RowIcon` geven `ROW_ICON_INSET`.
 */
export function CardList({
  children,
  inset = SPACING.lg,
  separatorInset = SPACING.lg,
  style,
}: {
  children: React.ReactNode;
  inset?: number;
  separatorInset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const rows = Children.toArray(children).filter(Boolean);
  if (rows.length === 0) return null;
  return (
    <View style={[styles.cardList, style]}>
      {rows.map((row, index) => (
        <View key={isValidElement(row) && row.key != null ? row.key : index} style={{ paddingHorizontal: inset }}>
          {index > 0 ? <View style={[styles.separator, { left: separatorInset }]} /> : null}
          {row}
        </View>
      ))}
    </View>
  );
}

/** Waar de haarlijn begint in een lijst met een `RowIcon` voor elke rij. */
export const ROW_ICON_INSET = SPACING.lg + 30 + SPACING.md;

/**
 * Een icoon voor een rij: navy op een navy waas in een afgerond vierkantje, zoals
 * de icoontjes in Instellingen, maar zonder kleur per rij. Tot Glas stonden zulke
 * icoontjes op een geel vlak.
 */
export function RowIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <View style={styles.rowIcon}>
      <Icon color={COLORS.strong} size={17} strokeWidth={2.2} />
    </View>
  );
}

/**
 * Een rij in een gegroepeerde lijst (`CardList inset={0}`): links een icoon of
 * een foto, een titel met eventueel een regel eronder, rechts een waarde en een
 * chevron. Met `onPress` licht de hele rij op bij het indrukken.
 *
 * - `accessory="chevron"` (standaard met `onPress`): opent iets in de app.
 * - `accessory="external"`: verlaat de app; een pijl, en de screenreader zegt het.
 * - Een eigen element (een `Toggle`, een `SegmentedControl`) staat rechts.
 */
export function ListRow({
  title,
  subtitle,
  value,
  leading,
  accessory,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  tone = 'default',
  titleLines,
}: {
  title: string;
  subtitle?: string | null;
  /** Rechts, gedempt: een waarde zoals "Nederlands" of een aantal. */
  value?: string | null;
  leading?: React.ReactNode;
  accessory?: 'chevron' | 'external' | 'none' | React.ReactElement;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** `danger` voor iets dat je niet ongedaan maakt, zoals uitloggen. */
  tone?: 'default' | 'danger';
  titleLines?: number;
}) {
  const kind = accessory ?? (onPress ? 'chevron' : 'none');
  const external = kind === 'external';
  const body = (
    <>
      {leading ?? null}
      <View style={styles.rowText}>
        <Text numberOfLines={titleLines} style={[styles.rowTitle, tone === 'danger' && styles.rowDanger]}>
          {title}
        </Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      {value ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {kind === 'chevron' ? (
        <ChevronRight color={COLORS.muted} size={18} strokeWidth={2} />
      ) : kind === 'external' ? (
        <ArrowUpRight color={COLORS.muted} size={18} strokeWidth={2} />
      ) : kind === 'none' ? null : (
        kind
      )}
    </>
  );
  if (!onPress) {
    return (
      <View style={styles.row} accessible={!isValidElement(accessory)} accessibilityLabel={accessibilityLabel}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityLabel={
        accessibilityLabel ?? (external ? t(`${title}, opent een browser`, `${title}, opens a browser`) : undefined)
      }
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      {body}
    </Pressable>
  );
}

/**
 * Een deel van een scherm: een kop in kapitalen, de inhoud (meestal een
 * `CardList`), en eventueel een uitleg eronder in klein grijs, zoals een sectie
 * in Instellingen.
 */
export function Section({
  title,
  right,
  footer,
  children,
  style,
}: {
  title?: string | null;
  right?: React.ReactNode;
  footer?: string | null;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.section, style]}>
      {title ? <SectionHeading right={right}>{title}</SectionHeading> : null}
      {children}
      {footer ? <Text style={styles.sectionFooter}>{footer}</Text> : null}
    </View>
  );
}

/**
 * Een rij van een gegroepeerde lijst in een FlatList of SectionList, waar geen
 * `CardList` omheen kan: de eerste en de laatste rij ronden de witte cel af, de
 * haarlijn begint bij de tekst. Even breed als de inhoud van `GlassScroll`
 * (`layout.contentWidth`, gecentreerd op een tablet).
 */
export function GroupedItem({
  index,
  count,
  separatorInset = SPACING.lg,
  children,
}: {
  index: number;
  count: number;
  separatorInset?: number;
  children: React.ReactNode;
}) {
  const layout = useLayout();
  return (
    <View
      style={[
        styles.groupedItem,
        { width: layout.contentWidth },
        index === 0 && styles.groupedFirst,
        index === count - 1 && styles.groupedLast,
      ]}
    >
      {index > 0 ? <View style={[styles.separator, { left: separatorInset }]} /> : null}
      {children}
    </View>
  );
}

// ── Knoppen ─────────────────────────────────────────────────────────────────

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  busy = false,
  /** Op een donkere band keert de primaire knop om, net als op de site. */
  onDark = false,
}: {
  label: string;
  onPress: () => void;
  /**
   * - `primary`: navy met wit (in het donker wit met zwart).
   * - `prominent`: geel, **hoogstens één per scherm**: de hoofdactie (Betalen,
   *   Bestellen, Beginnen, Toon aan de deur). `accent` is de oude naam.
   * - `ghost`: wit met een rand, voor een tweede keuze.
   */
  variant?: 'primary' | 'prominent' | 'ghost' | 'accent';
  disabled?: boolean;
  busy?: boolean;
  onDark?: boolean;
}) {
  const inactive = disabled || busy;
  const accent = variant === 'accent' || variant === 'prominent';
  const primary = variant === 'primary' || accent;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        accent
          ? styles.buttonAccent
          : primary
            ? onDark
              ? styles.buttonPrimaryOnDark
              : styles.buttonPrimary
            : styles.buttonGhost,
        onDark && !primary && styles.buttonGhostOnDark,
        pressed && styles.buttonPressed,
        inactive && styles.buttonDisabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator
          color={accent ? COLORS.onBrand : primary && onDark ? COLORS.onYellow : primary ? COLORS.onSelected : COLORS.ink}
          size="small"
        />
      ) : (
        <Text
          style={[
            styles.buttonLabel,
            accent
              ? styles.buttonLabelAccent
              : primary
                ? onDark
                  ? styles.buttonLabelOnDarkPrimary
                  : styles.buttonLabelPrimary
                : styles.buttonLabelGhost,
            onDark && !primary && styles.buttonLabelOnDarkGhost,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

/**
 * Een schakelaar in de kleuren van Glas: aan is navy met een papieren knop (in
 * het donker wit met een zwarte), uit is grijs met een witte knop. Tot eind
 * november 2026 was het spoor geel.
 */
export function Toggle({
  value,
  onValueChange,
  accessibilityLabel,
  disabled = false,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}) {
  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      trackColor={{ true: COLORS.selected, false: COLORS.line2 }}
      thumbColor={value ? COLORS.onSelected : COLORS.plate}
      ios_backgroundColor={COLORS.line2}
    />
  );
}

// ── Toestanden ──────────────────────────────────────────────────────────────

/**
 * Een leeg scherm zegt wát er leeg is en wat je eraan kan doen. "Geen resultaten"
 * zonder meer is een doodlopende straat.
 */
export function Empty({
  title,
  hint,
  action,
  flush = false,
}: {
  title: string;
  hint?: string;
  action?: { label: string; onPress: () => void };
  /** Zonder eigen marge links en rechts, voor in een scherm dat die al heeft. */
  flush?: boolean;
}) {
  return (
    <View style={[styles.state, flush && styles.stateFlush]}>
      <Text style={styles.stateTitle}>{title}</Text>
      {hint ? <Text style={styles.stateHint}>{hint}</Text> : null}
      {action ? <Button label={action.label} onPress={action.onPress} variant="ghost" /> : null}
    </View>
  );
}

/**
 * Iets ging mis. Onderscheidt bewust "geen verbinding" van "de server zei nee":
 * bij het eerste helpt opnieuw proberen, bij het tweede zelden.
 */
export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.state}>
      <Text style={styles.stateTitle}>{t('Dat lukte niet', 'That did not work')}</Text>
      <Text style={styles.stateHint}>{message}</Text>
      {onRetry ? <Button label={t('Opnieuw proberen', 'Try again')} onPress={onRetry} variant="ghost" /> : null}
    </View>
  );
}

/**
 * Een spinner in het midden van wat er vrij is, zonder tekst: een app die
 * "Shiften ophalen" schrijft, leest als een website. Het label blijft wel voor
 * VoiceOver en TalkBack, die anders enkel "bezig" zeggen.
 */
export function Loading({ label = t('Bezig met laden', 'Loading') }: { label?: string }) {
  return (
    <View style={styles.loading} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <ActivityIndicator size="large" color={COLORS.strong} />
    </View>
  );
}

/**
 * De strook boven een scherm dat uit de cache komt. Verzwijgen dat je oude
 * inhoud toont is erger dan een leeg scherm: iemand plant er zijn avond mee.
 */
export function StaleNotice({ onRetry, style }: { onRetry: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable accessibilityRole="button" onPress={onRetry} style={[styles.stale, style]}>
      <Text style={styles.staleText}>
        {t('Niet vernieuwd. Je ziet wat er de vorige keer opgehaald is. Tik om opnieuw te proberen.', 'Not refreshed. You are seeing what was loaded last time. Tap to try again.')}
      </Text>
    </Pressable>
  );
}

/**
 * De kop van een deel van een scherm: een klein woord in kapitalen, gedempt, met
 * eventueel een link rechts ("Kalender"), zoals de kop boven een gegroepeerde
 * lijst op iOS. Tot november 2026 was dit een titel met de gele lijn eronder.
 *
 * Hij springt 16 in, op de lijn van de tekst in de cel eronder; `flush` zet hem
 * tegen de rand, voor boven iets zonder eigen marge (een rij foto's).
 */
export function SectionHeading({
  children,
  right,
  flush = false,
}: {
  children: string;
  /** Een link of actie rechts op dezelfde hoogte, zoals "Kalender". */
  right?: React.ReactNode;
  flush?: boolean;
}) {
  return (
    <View style={[styles.headingRow, !flush && styles.headingInset]}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={1.6} style={styles.headingText}>
        {children.toUpperCase()}
      </Text>
      {right ?? null}
    </View>
  );
}

/**
 * De kop van een week in een agenda, zoals op /shift: een haarlijn erboven, de
 * naam ("Deze week") en het bereik ernaast.
 */
export function WeekHead({ name, range }: { name: string; range: string }) {
  return (
    <View style={styles.week}>
      <Text style={styles.weekName}>{name}</Text>
      <Text style={styles.weekRange}>{range}</Text>
    </View>
  );
}

/** Een link in een `LinkList`. */
export type RegisterLink = {
  label: string;
  hint?: string;
  /** Opent een andere site; krijgt een pijl en zegt dat tegen de screenreader. */
  external?: boolean;
  onPress: () => void;
};

/**
 * Een gegroepeerde lijst van links: een kop in kapitalen erboven, en de links als
 * rijen in één witte cel, met een chevron of (naar een andere site) een pijl.
 * Voor wat je opzoekt of wat elders staat. Meer gebruikt het voor zijn
 * snelkoppelingen, Studies voor wat op cudi of Burgieclan zelf blijft.
 *
 * Tot Glas (eind november 2026) was dit het register in de marge van de site: een
 * gele lijn links met gedempte links ernaast.
 */
export function LinkList({
  title,
  links,
  footer,
  style,
}: {
  title?: string | null;
  links: RegisterLink[];
  footer?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  if (links.length === 0) return null;
  return (
    <Section title={title} footer={footer} style={style}>
      <CardList inset={0}>
        {links.map((link) => (
          <ListRow
            key={link.label}
            title={link.label}
            subtitle={link.hint}
            accessory={link.external ? 'external' : 'chevron'}
            onPress={link.onPress}
          />
        ))}
      </CardList>
    </Section>
  );
}

/** @deprecated De oude naam van `LinkList`. */
export const MarginRegister = LinkList;

/**
 * Een fout die blijft staan tot ze opgelost is, op de plek waar ze over gaat:
 * de rode rail van de site. Voor een actie die mislukte terwijl je onderaan een
 * lijst stond, hoort een `Alert`: die zie je, waar je ook gescrold bent.
 */
export function InlineError({ children }: { children: string }) {
  return (
    <View style={styles.inlineError} accessibilityRole="alert">
      <Text style={styles.inlineErrorText}>{children}</Text>
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

const styles = StyleSheet.create({
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    minHeight: 24,
  },
  headingInset: { paddingHorizontal: SPACING.lg },
  headingText: {
    flexShrink: 1,
    fontFamily: FONTS.medium,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.4,
    color: COLORS.muted,
  },
  week: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line2,
  },
  weekName: { ...TYPE.headline, color: COLORS.ink },
  weekRange: { ...TYPE.footnote, color: COLORS.muted },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.card,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  cardFeatured: { borderWidth: 1.5, borderColor: COLORS.strong },
  cardList: { backgroundColor: COLORS.surface, borderRadius: RADIUS.cell, overflow: 'hidden' },
  separator: {
    position: 'absolute',
    top: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.line2,
    zIndex: 1,
  },
  cardPressed: { opacity: 0.85 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 48,
    paddingVertical: 11,
    paddingHorizontal: SPACING.lg,
  },
  rowPressed: { backgroundColor: COLORS.wash },
  rowText: { flex: 1, gap: 1 },
  rowTitle: { ...TYPE.bodyText, color: COLORS.ink },
  rowDanger: { color: COLORS.dangerInk },
  rowSubtitle: { ...TYPE.subhead, color: COLORS.muted },
  rowValue: { ...TYPE.bodyText, color: COLORS.muted, flexShrink: 1, maxWidth: '45%', textAlign: 'right' },
  rowIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.wash,
  },

  groupedItem: { alignSelf: 'center', backgroundColor: COLORS.surface, overflow: 'hidden' },
  groupedFirst: { borderTopLeftRadius: RADIUS.cell, borderTopRightRadius: RADIUS.cell },
  groupedLast: { borderBottomLeftRadius: RADIUS.cell, borderBottomRightRadius: RADIUS.cell },

  section: { gap: SPACING.sm },
  sectionFooter: { ...TYPE.footnote, color: COLORS.muted, paddingHorizontal: SPACING.lg },

  button: {
    minHeight: 48,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  // Navy met wit; in het donker wit met zwart (Glas: niet langer geel).
  buttonPrimary: { backgroundColor: COLORS.selected, borderColor: COLORS.selected },
  buttonPrimaryOnDark: { backgroundColor: COLORS.plate, borderColor: COLORS.plate },
  // De ene prominente knop van een scherm: de enige gele knop in de app.
  buttonAccent: { backgroundColor: COLORS.brand, borderColor: COLORS.brand },
  buttonLabelAccent: { color: COLORS.onBrand, fontFamily: FONTS.bold },
  buttonGhost: { backgroundColor: COLORS.surface, borderColor: COLORS.controlBorder },
  buttonGhostOnDark: { borderColor: 'rgba(255,255,255,0.28)' },
  buttonPressed: { opacity: 0.85 },
  buttonDisabled: { opacity: 0.45 },
  buttonLabel: { ...TYPE.headline },
  buttonLabelPrimary: { color: COLORS.onSelected },
  // Op de witte plaat van een donkere band: navy, in licht en donker.
  buttonLabelOnDarkPrimary: { color: COLORS.onYellow },
  buttonLabelGhost: { color: COLORS.ink },
  buttonLabelOnDarkGhost: { color: COLORS.onDark },

  state: { padding: SPACING.xl, gap: SPACING.md, alignItems: 'flex-start' },
  stateFlush: { paddingHorizontal: 0 },
  loading: {
    flex: 1,
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  stateTitle: { ...TYPE.headline, color: COLORS.ink },
  stateHint: { ...TYPE.subhead, color: COLORS.muted },

  stale: {
    backgroundColor: COLORS.lowBg,
    borderRadius: RADIUS.cell,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
  },
  staleText: { ...TYPE.footnote, color: COLORS.body },

  sectionTitle: { ...TYPE.title2, color: COLORS.ink },

  inlineError: {
    backgroundColor: COLORS.dangerBg,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.dangerLine,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
  },
  inlineErrorText: { ...TYPE.footnote, color: COLORS.dangerInk },
});
