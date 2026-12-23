import { useKeepAwake } from 'expo-keep-awake';
import { Pause, Play, X } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../../i18n';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, RADIUS, SPACING, TYPE } from '../../theme/tokens';

/**
 * De klok over het hele scherm, voor een telefoon die naast je cursus ligt (december
 * 2026). Uren, minuten en seconden onder elkaar, zodat ze in portret zo groot worden als
 * het kan; je leest ze van een meter ver. Donker in elk thema: een wit vlak naast je blad
 * leidt af, en 's avonds nog meer. Het scherm blijft aan zolang dit openstaat, dus het
 * gaat nooit vanzelf open.
 */
export function BlokKlok({
  time,
  line,
  note,
  progress,
  paused,
  resting,
  busy,
  onPause,
  onClose,
}: {
  /** "44:57", "1:04:12", of "+12:34" als je langer doorwerkt dan je ronde. */
  time: string;
  line: string;
  /** Wat je moet weten zonder de klok te sluiten: er ging iets mis, of je apps staan niet op slot. */
  note: string | null;
  /** Hoever je gebouw is, van 0 tot 1. */
  progress: number;
  paused: boolean;
  /** De pauze van een pomodoro: dan valt er niets te pauzeren. */
  resting: boolean;
  busy: boolean;
  onPause: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Body {...{ time, line, note, progress, paused, resting, busy, onPause, onClose }} />
    </Modal>
  );
}

function Body({ time, line, note, progress, paused, resting, busy, onPause, onClose }: React.ComponentProps<typeof BlokKlok>) {
  useKeepAwake();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // Over tijd: de plus staat klein erboven, want naast de cijfers paste hij niet.
  const over = time.startsWith('+');
  const parts = time.replace('+', '').split(':').map((part) => part.padStart(2, '0'));
  // Twee cijfers zijn ongeveer 1,25 keer zo breed als de letter hoog is.
  const size = Math.floor(Math.min((width - SPACING.xl * 2) / 1.3, (height - insets.top - insets.bottom - 260) / (parts.length + (over ? 0.5 : 0))));
  const dim = paused || resting;

  return (
    <View style={[styles.root, { paddingTop: insets.top + SPACING.md, paddingBottom: insets.bottom + SPACING.xl }]}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Grote klok sluiten', 'Close large clock')}
          onPress={onClose}
          hitSlop={8}
          style={({ pressed }) => [styles.round, pressed && styles.pressed]}
        >
          <X color={COLORS.onDark} size={22} />
        </Pressable>
      </View>

      <View style={styles.middle} accessible accessibilityRole="timer" accessibilityLabel={`${time}. ${line}`}>
        {over ? (
          <Text allowFontScaling={false} style={[styles.digits, { fontSize: size * 0.5, lineHeight: size * 0.5 }]}>
            +
          </Text>
        ) : null}
        {parts.map((part, index) => (
          <Text
            key={index}
            allowFontScaling={false}
            style={[
              styles.digits,
              { fontSize: size, lineHeight: size, letterSpacing: -size * 0.04 },
              // De seconden gedempt: wat telt, is hoeveel minuten nog.
              (dim || index === parts.length - 1) && styles.quiet,
            ]}
          >
            {part}
          </Text>
        ))}
      </View>

      <View style={styles.bottom}>
        <Text style={styles.line} numberOfLines={2}>
          {line}
        </Text>
        {note ? (
          <Text style={styles.note} accessibilityLiveRegion="polite">
            {note}
          </Text>
        ) : null}
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` }]} />
        </View>
        {resting ? null : (
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onPause}
            style={({ pressed }) => [styles.pause, (pressed || busy) && styles.pressed]}
          >
            {paused ? <Play color={COLORS.onDark} size={17} /> : <Pause color={COLORS.onDark} size={17} />}
            <Text style={styles.pauseText}>{paused ? t('Hervatten', 'Resume') : t('Pauze', 'Pause')}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: SPACING.xl, backgroundColor: IS_DARK ? COLORS.paper : COLORS.band },
  top: { flexDirection: 'row', justifyContent: 'flex-end' },
  round: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.onDarkControlBorder,
  },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  digits: { fontFamily: FONTS.bold, color: COLORS.yellow, fontVariant: ['tabular-nums'], textAlign: 'center' },
  quiet: { color: COLORS.onDarkMuted },
  bottom: { alignItems: 'center', gap: SPACING.lg },
  line: { ...TYPE.body, color: COLORS.onDark, textAlign: 'center' },
  note: { ...TYPE.small, color: COLORS.yellow, textAlign: 'center' },
  track: { alignSelf: 'stretch', height: 6, borderRadius: RADIUS.pill, backgroundColor: COLORS.onDarkControlBorder, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: RADIUS.pill, backgroundColor: COLORS.yellow },
  pause: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 48,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    borderColor: COLORS.onDarkControlBorder,
  },
  pauseText: { fontFamily: FONTS.semibold, fontSize: 15, color: COLORS.onDark },
  pressed: { opacity: 0.6 },
});
