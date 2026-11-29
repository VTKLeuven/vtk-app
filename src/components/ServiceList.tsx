import { Image } from 'expo-image';
import { CalendarClock, ChevronDown, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AppLocale, AppServiceStatus } from '../api/contract';
import { fetchCudiTimeslots, fetchTheokot } from '../api/endpoints';
import { useResource } from '../api/useResource';
import { formatDayShort, formatTime } from '../format';
import { dayKeyOf, todayKey } from '../monthGrid';
import { useTabRouter } from '../navigation';
import { addDays } from '../planning/grid';
import { useApp } from '../state/app';
import { IS_DARK } from '../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../theme/tokens';
import { Broodje } from './icons/Broodje';
import { CardList, RowIcon } from './ui';
import { t } from '../i18n';

/**
 * De logo's van de drie diensten, zoals de openingsurenband op de site ze toont
 * (`apps/web/public/openingsuren/`), maar ingekleurd voor wit: daar staan ze wit op
 * navy. Het wit werd navy, het rood van Theokot bleef rood. Dat van 't ElixIr komt
 * uit de grote versie van de fakbar (`apps/fakbar/public/elixir-logo.png`), omdat
 * het kleine op deze maat korrelig werd.
 */
const LOGOS: Record<AppServiceStatus['key'], { source: number; ratio: number }> = {
  theokot: { source: require('../../assets/openingsuren/theokot.png'), ratio: 125 / 76 },
  cursusdienst: { source: require('../../assets/openingsuren/cursusdienst.png'), ratio: 128 / 92 },
  elixir: { source: require('../../assets/openingsuren/elixir.png'), ratio: 208 / 120 },
};

const LOGO_HEIGHT = 28;
/** De logo's staan in een vak van gelijke breedte, zodat de toestanden onder elkaar beginnen. */
const LOGO_BOX = 64;

/**
 * Theokot, cursusdienst en 't ElixIr: open of niet, en tot hoe laat.
 *
 * Een gegroepeerde lijst onder de merkkaart van Home (Glas, eind november 2026;
 * daarvoor drie witte tegels): per plek het logo en de toestand ernaast. De naam
 * staat al in het logo en staat er in het Nederlands dus niet nog eens bij. **In
 * het Engels wel**: een international weet niet dat "cudi" de course shop is, en
 * de naam van de server zegt het ("Course Shop").
 *
 * Open staat in het groen ("Open tot 18:00"), dicht in het grijs. Tik een rij aan
 * en de week klapt eronder open, in dezelfde cel. Bij het Theokot staat daar ook
 * je broodje (wanneer je het kan halen) of anders een knop naar Broodjes, bij de
 * cursusdienst je tijdslot of anders een knop om er een te kiezen (november 2026).
 *
 * **Het rekenwerk gebeurt op de server** (`lib/app-api/serviceStatus.ts`), op de
 * klok van Brussel; hier wordt enkel de regel getoond die de server stuurt.
 */
export function ServiceList({ services, locale }: { services: AppServiceStatus[]; locale: AppLocale }) {
  const [open, setOpen] = useState<string | null>(null);

  if (services.length === 0) return null;

  return (
    <CardList inset={0} separatorInset={SPACING.lg + LOGO_BOX + SPACING.md}>
      {services.map((service) => {
        const hasSchedule = service.entries.length > 0;
        const isOpen = open === service.key;
        const logo = LOGOS[service.key];
        const status = statusLine(service, locale);
        return (
          <View key={service.key}>
            <Pressable
              accessibilityRole={hasSchedule ? 'button' : 'text'}
              accessibilityState={hasSchedule ? { expanded: isOpen } : undefined}
              accessibilityLabel={`${service.name}, ${status}`}
              disabled={!hasSchedule}
              onPress={() => setOpen(isOpen ? null : service.key)}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <View style={styles.logoBox}>
                {logo ? (
                  <Image
                    source={logo.source}
                    style={{ height: LOGO_HEIGHT, width: Math.min(LOGO_BOX, LOGO_HEIGHT * logo.ratio) }}
                    // In het donker eentonig: het navy van de logo's verdwijnt op zwart.
                    tintColor={IS_DARK ? COLORS.ink : undefined}
                    contentFit="contain"
                    accessible={false}
                  />
                ) : null}
              </View>
              <View style={styles.text}>
                <Text style={[styles.status, service.openNow && styles.statusOpen]} numberOfLines={1}>
                  {status}
                </Text>
                {!logo || locale === 'en' ? (
                  <Text style={styles.name} numberOfLines={1}>
                    {service.name}
                  </Text>
                ) : null}
              </View>
              {hasSchedule ? (
                <ChevronDown color={COLORS.muted} size={18} strokeWidth={2} style={isOpen ? styles.chevronOpen : undefined} />
              ) : null}
            </Pressable>

            {isOpen ? (
              <View style={styles.schedule}>
                {service.entries.map((entry) => (
                  <View key={entry.day} style={styles.scheduleRow}>
                    <Text style={styles.scheduleDay} numberOfLines={1}>
                      {entry.day}
                    </Text>
                    <Text style={styles.scheduleHours} numberOfLines={1}>
                      {entry.hours}
                    </Text>
                  </View>
                ))}
                {service.note ? <Text style={styles.note}>{service.note}</Text> : null}
                {service.live ? (
                  <Text style={styles.note}>
                    {t('Live gemeten; dat kan van het rooster afwijken.', 'Measured live; this can differ from the schedule.')}
                  </Text>
                ) : null}
                {service.key === 'theokot' ? <TheokotNext locale={locale} /> : null}
                {service.key === 'cursusdienst' ? <CudiSlot locale={locale} /> : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </CardList>
  );
}

/** "vandaag", "morgen" of "di 2 dec", voor een afhaalmoment of een tijdslot. */
function dayWord(iso: string, locale: AppLocale): string {
  const key = dayKeyOf(iso);
  const today = todayKey();
  if (key === today) return t('vandaag', 'today');
  if (key === addDays(today, 1)) return t('morgen', 'tomorrow');
  return formatDayShort(iso, locale).replace(/\./g, '');
}

/**
 * Je eerstvolgende broodje, met wanneer je het kan halen; zonder bestelling een
 * knop naar Broodjes. Dezelfde gegevens en cache als het scherm Broodjes.
 */
function TheokotNext({ locale }: { locale: AppLocale }) {
  const router = useTabRouter();
  const { viewer } = useApp();
  const resource = useResource('theokot', () => fetchTheokot(locale), locale, viewer !== null);
  const now = Date.now();
  const next =
    resource.data?.sessions
      .filter((session) => session.order && new Date(session.pickupEnd).getTime() > now)
      .sort((a, b) => a.pickupStart.localeCompare(b.pickupStart))[0] ?? null;

  if (next?.order) {
    const count = next.order.lines.reduce((sum, line) => sum + line.quantity, 0);
    const what = count === 1 ? t('Je broodje', 'Your sandwich') : t(`Je ${count} broodjes`, `Your ${count} sandwiches`);
    return (
      <ExtraLink
        icon={Broodje}
        title={t(
          `${what}: ${dayWord(next.pickupStart, locale)} van ${formatTime(next.pickupStart, locale)} tot ${formatTime(next.pickupEnd, locale)}`,
          `${what}: ${dayWord(next.pickupStart, locale)} from ${formatTime(next.pickupStart, locale)} to ${formatTime(next.pickupEnd, locale)}`,
        )}
        detail={t('Af te halen aan het Theokot met je studentenkaart', 'Pick up at the Theokot with your student card')}
        onPress={() => router.push('/broodjes')}
      />
    );
  }
  return (
    <ExtraLink
      icon={Broodje}
      title={t('Broodjes bestellen', 'Order sandwiches')}
      detail={viewer ? t('Bestel en haal af met je studentenkaart', 'Order and pick up with your student card') : t('Log in om te bestellen', 'Log in to order')}
      onPress={() => router.push('/broodjes')}
    />
  );
}

/**
 * Je tijdslot bij de cursusdienst, of een knop om er een te kiezen. Werkt de
 * cursusdienst zonder tijdsloten, dan staat hier niets.
 */
function CudiSlot({ locale }: { locale: AppLocale }) {
  const router = useTabRouter();
  const { viewer } = useApp();
  const resource = useResource(
    'cudi-tijdsloten',
    () => fetchCudiTimeslots(locale),
    `${locale}:${viewer?.id ?? 'anon'}`,
    viewer !== null,
  );
  const data = resource.data;
  if (viewer && (!data || !data.available || !data.enabled)) return null;

  const mine = data?.mine.find((slot) => new Date(slot.end).getTime() > Date.now()) ?? null;
  return (
    <ExtraLink
      icon={CalendarClock}
      title={
        mine
          ? t(
              `Je tijdslot: ${dayWord(mine.start, locale)} van ${formatTime(mine.start, locale)} tot ${formatTime(mine.end, locale)}`,
              `Your time slot: ${dayWord(mine.start, locale)} from ${formatTime(mine.start, locale)} to ${formatTime(mine.end, locale)}`,
            )
          : t('Nog geen tijdslot gereserveerd', 'No time slot booked yet')
      }
      detail={mine ? t('Tik om een ander uur te kiezen', 'Tap to pick another time') : t('Kies een tijdslot om je cursussen af te halen', 'Pick a time slot to collect your course books')}
      action={mine ? undefined : t('Reserveer', 'Book')}
      onPress={() => router.push(viewer ? '/cudi-tijdsloten' : '/inloggen')}
    />
  );
}

/** Een regel onder de uren die naar een scherm leidt. */
function ExtraLink({
  icon,
  title,
  detail,
  action,
  onPress,
}: {
  icon: React.ComponentProps<typeof RowIcon>['icon'];
  title: string;
  detail: string;
  /** Een navy knop rechts in plaats van het pijltje. */
  action?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      style={({ pressed }) => [styles.extra, pressed && styles.pressed]}
    >
      <RowIcon icon={icon} />
      <View style={styles.extraText}>
        <Text style={styles.extraTitle}>{title}</Text>
        <Text style={styles.extraDetail}>{detail}</Text>
      </View>
      {action ? (
        <View style={styles.extraButton}>
          <Text style={styles.extraButtonLabel}>{action}</Text>
        </View>
      ) : (
        <ChevronRight size={18} color={COLORS.muted} />
      )}
    </Pressable>
  );
}

/**
 * "Open tot 14:00", "Opent 18:00", "Opent do 12:00": de regel van de server, als
 * zin. In het Engels stuurt de server "until 18:00" en "tue 12:35".
 */
function statusLine(service: AppServiceStatus, locale: AppLocale): string {
  const detail = service.detail.trim();
  if (service.unavailable) return detail;
  if (locale === 'en') {
    if (service.openNow) return detail.startsWith('until') ? `Open ${detail}` : 'Open now';
    if (detail === 'closed') return 'Closed';
    if (detail.startsWith('opens')) return `O${detail.slice(1)}`;
    return `Opens ${detail}`;
  }
  if (service.openNow) {
    return detail.startsWith('tot') ? `Open ${detail}` : 'Nu open';
  }
  if (detail === 'gesloten') return 'Gesloten';
  if (detail.startsWith('opent')) return `O${detail.slice(1)}`;
  return `Opent ${detail}`;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
    paddingVertical: SPACING.sm + 2,
    paddingHorizontal: SPACING.lg,
  },
  rowPressed: { backgroundColor: COLORS.wash },
  logoBox: { width: LOGO_BOX, alignItems: 'flex-start', justifyContent: 'center' },
  text: { flex: 1, gap: 1 },
  status: { ...TYPE.bodyText, color: COLORS.muted },
  statusOpen: { fontFamily: FONTS.semibold, color: COLORS.okInk },
  name: { ...TYPE.footnote, color: COLORS.muted },
  chevronOpen: { transform: [{ rotate: '180deg' }] },
  schedule: {
    gap: 6,
    paddingLeft: SPACING.lg + LOGO_BOX + SPACING.md,
    paddingRight: SPACING.lg,
    paddingBottom: SPACING.lg,
  },
  scheduleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACING.md },
  scheduleDay: { ...TYPE.subhead, color: COLORS.body },
  scheduleHours: { ...TYPE.subhead, color: COLORS.ink, fontVariant: ['tabular-nums'] },
  note: { ...TYPE.footnote, color: COLORS.muted, marginTop: 4 },
  extra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    marginTop: SPACING.sm,
    paddingTop: SPACING.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: COLORS.line2,
  },
  pressed: { opacity: 0.7 },
  extraText: { flex: 1, gap: 2 },
  extraTitle: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: COLORS.ink },
  extraDetail: { ...TYPE.footnote, color: COLORS.muted },
  // Een knop in de kleur van wat primair is (Glas: niet langer geel op navy).
  extraButton: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.selected,
  },
  extraButtonLabel: { ...TYPE.footnote, fontFamily: FONTS.semibold, color: COLORS.onSelected },
});
