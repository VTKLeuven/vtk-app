import { CameraView, useCameraPermissions } from 'expo-camera';
import { useKeepAwake } from 'expo-keep-awake';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  AlertCircle,
  Camera,
  ChevronDown,
  ChevronRight,
  Flashlight,
  History,
  IdCard,
  Keyboard,
  MapPin,
  RefreshCw,
  ScanLine,
  Signal,
  SignalZero,
  UserRoundCog,
  Users,
  X,
  XCircle,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassButton } from '../../components/glass/GlassButton';
import { BAR_ROW } from '../../components/head';
import { ConflictBanner, OfflineBanner, QueueBanner } from '../../components/scanner/Banners';
import { ScannerFeedback } from '../../components/scanner/ScannerFeedback';
import { ScanCounters } from '../../components/scanner/SessionPanel';
import {
  CardReaderSheet,
  GateSheet,
  HistorySheet,
  ManualSheet,
  NameListSheet,
  ScannersSheet,
} from '../../components/scanner/Sheets';
import { useScanner } from '../../scanner/useScanner';
import { IS_DARK } from '../../theme/mode';
import { COLORS, FONTS, HIT_TARGET, RADIUS, SCANNER, SPACING, TYPE } from '../../theme/tokens';
import { t } from '../../i18n';

type Sheet = 'none' | 'gate' | 'manual' | 'card' | 'names' | 'history' | 'scanners';

/**
 * Tickets scannen aan de deur van één evenement.
 *
 * Dit was vtk-scanner-app en is nu een scherm van de app: dezelfde werking
 * (`src/scanner/useScanner.ts`), met het offline manifest, de wachtrij, de
 * namenlijst, de kaartlezer, terugdraaien en het scannerspaneel. Zie
 * `docs/architecture.md` voor de weg van een scan.
 *
 * **Het ligt over de tabbalk.** Het staat aan de wortel als `fullScreenModal`
 * (`app/_layout.tsx`) en niet in een tab: de tabbalk zou hier enkel een rij
 * knoppen zijn waar je per ongeluk op tikt terwijl er een rij voor je staat, en
 * een veeg naar beneden mag de scanner niet sluiten. Dicht gaat met het kruis.
 *
 * Tot november 2026 was dit het enige donkere scherm van de app. In Glas (eind
 * november 2026) draagt het een vaste kop zoals de navigatiebalk van de rest, op
 * papier, en is wat je aantikt navy (in het donker wit) in plaats van geel. Enkel
 * het camerabeeld met zijn gele richtkader en de feedback na een scan zijn nog
 * een gekleurd vlak.
 */
export default function ScanScreen() {
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const scanner = useScanner(eventId);

  // Wie via een link of een melding meteen hier binnenkwam, heeft niets om naar
  // terug te gaan; die komt dan op Home uit in plaats van nergens.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOn, setCameraOn] = useState(true);
  const [torchOn, setTorchOn] = useState(false);
  const [sheet, setSheet] = useState<Sheet>('none');

  // Een telefoon die na dertig seconden in slaap valt is aan een deur onbruikbaar.
  useKeepAwake();

  const kicker = t('Tickets scannen', 'Scan tickets');
  // Het kruis staat er ook terwijl de scanner laadt of faalt: een veeg sluit dit
  // scherm niet, en op een iPhone is er geen terugknop.
  const closeButton = (
    <GlassButton icon={X} accessibilityLabel={t('Scanner sluiten', 'Close scanner')} onPress={close} />
  );

  if (scanner.loading) {
    return (
      <SafeAreaView style={styles.screen} edges={['bottom']}>
        <ScannerHead kicker={kicker} right={closeButton} />
        <View style={styles.center}>
          <ActivityIndicator color={SCANNER.accent} />
          <Text style={styles.muted}>{t('Scanner laden', 'Loading scanner')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!scanner.bootstrap || scanner.bootstrapError) {
    return (
      <SafeAreaView style={styles.screen} edges={['bottom']}>
        <ScannerHead kicker={kicker} right={closeButton} />
        <View style={styles.center}>
          <XCircle size={32} color={SCANNER.countRejected} />
          <Text style={styles.errorTitle}>{t('Scanner niet beschikbaar', 'Scanner not available')}</Text>
          <Text style={styles.muted}>{scanner.bootstrapError}</Text>
          <Pressable
            style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
            onPress={() => void scanner.loadBootstrap()}
            accessibilityRole="button"
          >
            <RefreshCw size={16} color={SCANNER.accentInk} />
            <Text style={styles.retryText}>{t('Opnieuw proberen', 'Try again')}</Text>
          </Pressable>
          <Pressable onPress={close} hitSlop={12} accessibilityRole="button">
            <Text style={styles.muted}>{t('Sluiten', 'Close')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const { bootstrap } = scanner;
  const gateName = bootstrap.gates.find((gate) => gate.id === scanner.gateId)?.name;
  const cameraReady = permission?.granted && cameraOn;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <ScannerHead
        kicker={kicker}
        title={bootstrap.event.title}
        right={
          <>
            <View
              accessible
              style={[styles.pill, scanner.online ? styles.pillOnline : styles.pillOffline]}
              accessibilityLabel={scanner.online ? 'Online' : 'Offline'}
            >
              {scanner.online ? (
                <Signal size={13} color={SCANNER.onlineInk} />
              ) : (
                <SignalZero size={13} color={SCANNER.offlineInk} />
              )}
              <Text style={[styles.pillText, { color: scanner.online ? SCANNER.onlineInk : SCANNER.offlineInk }]}>
                {scanner.online ? 'Online' : 'Offline'}
              </Text>
            </View>
            {bootstrap.canManageScanners ? (
              <GlassButton
                icon={UserRoundCog}
                accessibilityLabel={t('Scanners beheren', 'Manage scanners')}
                onPress={() => setSheet('scanners')}
                disabled={!scanner.online}
              />
            ) : null}
            {closeButton}
          </>
        }
      />

      <Pressable
        style={({ pressed }) => [styles.gateRow, pressed && styles.rowPressed]}
        onPress={() => setSheet('gate')}
        disabled={bootstrap.gates.length === 0}
        accessibilityRole="button"
        accessibilityLabel={t('Ingang kiezen', 'Choose entrance')}
      >
        <MapPin size={15} color={SCANNER.textMuted} />
        <Text style={styles.gateText}>{gateName ?? t('Geen actieve ingang', 'No active entrance')}</Text>
        {bootstrap.gates.length > 0 ? <ChevronDown size={15} color={SCANNER.textMuted} /> : null}
      </Pressable>

      {!scanner.online ? <OfflineBanner manifest={scanner.manifest} /> : null}
      {scanner.queueSize > 0 ? (
        <QueueBanner
          size={scanner.queueSize}
          syncing={scanner.syncing}
          online={scanner.online}
          onSync={() => void scanner.flushQueue()}
        />
      ) : null}
      {scanner.conflicts.length > 0 ? (
        <ConflictBanner conflicts={scanner.conflicts} onDismiss={scanner.clearConflicts} />
      ) : null}

      {/* Het camerabeeld: de uitzondering op Glas. Donker, met het gele richtkader,
          en na een scan het vlak in de kleur van het oordeel. */}
      <View style={styles.videoWrap}>
        {cameraReady ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torchOn}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            // De debounce zit in `useScanner`: expo-camera vuurt dit tientallen
            // keren per seconde zolang de QR in beeld is.
            onBarcodeScanned={({ data }) => void scanner.processCredential(data)}
          />
        ) : (
          <View style={styles.cameraEmpty}>
            <Camera size={32} color={SCANNER.onStatusMuted} />
            <Text style={styles.cameraEmptyTitle}>
              {permission?.granted ? t('Camera is uitgeschakeld', 'Camera is turned off') : t('Cameratoegang is nodig', 'Camera access is needed')}
            </Text>
            {/* Op het donkere vlak een witte knop met navy, zoals een primaire knop op een donkere band. */}
            <Pressable
              style={({ pressed }) => [styles.retry, styles.retryOnDark, pressed && styles.pressed]}
              onPress={() => {
                if (permission?.granted) setCameraOn(true);
                else void requestPermission();
              }}
              accessibilityRole="button"
            >
              <Camera size={16} color={COLORS.onPlate} />
              <Text style={[styles.retryText, styles.retryTextOnDark]}>
                {permission?.granted ? t('Camera starten', 'Start camera') : t('Toegang geven', 'Grant access')}
              </Text>
            </Pressable>
            {permission && !permission.canAskAgain && !permission.granted ? (
              <View style={styles.cameraDenied}>
                <AlertCircle size={15} color={SCANNER.onStatusMuted} />
                <Text style={styles.cameraDeniedText}>
                  {t(
                    'Cameratoegang werd geweigerd; zet ze aan in de instellingen van je toestel.',
                    'Camera access was denied; turn it on in the settings of your device.',
                  )}
                </Text>
              </View>
            ) : null}
          </View>
        )}

        {cameraReady && !scanner.feedback ? (
          <View style={styles.reticle} pointerEvents="none">
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
            <ScanLine size={26} color="rgba(255,210,63,.35)" />
          </View>
        ) : null}

        {scanner.feedback ? <ScannerFeedback item={scanner.feedback} /> : null}
      </View>

      <View style={styles.tools}>
        <Tool
          icon={<Flashlight size={19} color={torchOn ? SCANNER.accentInk : SCANNER.text} />}
          label={t('Zaklamp', 'Flashlight')}
          active={torchOn}
          disabled={!cameraReady}
          onPress={() => setTorchOn((current) => !current)}
        />
        <Tool
          icon={<Keyboard size={19} color={SCANNER.text} />}
          label={t('Handmatig', 'Manual')}
          onPress={() => setSheet('manual')}
        />
        <Tool
          icon={<Users size={19} color={SCANNER.text} />}
          label={t('Op naam', 'By name')}
          disabled={!scanner.manifest}
          onPress={() => setSheet('names')}
        />
        {bootstrap.event.cardCheckIn ? (
          <Tool
            icon={<IdCard size={19} color={SCANNER.text} />}
            label={t('Kaartlezer', 'Card reader')}
            onPress={() => setSheet('card')}
          />
        ) : null}
      </View>

      {/* De tellers blijven staan, het logboek niet: ingeklemd tussen camera en
          knoppenrij bleef er één rij van over, te weinig om iets aan te hebben en
          te weinig om in te scrollen. Als paneel heeft het de hele hoogte. */}
      <View style={styles.session}>
        <ScanCounters counts={scanner.sessionCounts} stats={scanner.serverStats} />
        <Pressable
          style={({ pressed }) => [styles.historyButton, pressed && styles.rowPressed]}
          onPress={() => setSheet('history')}
          accessibilityRole="button"
          accessibilityLabel={t(
            `Recente scans openen, ${scanner.history.length} op dit toestel`,
            `Open recent scans, ${scanner.history.length} on this device`,
          )}
        >
          <History size={17} color={SCANNER.textMuted} />
          <Text style={styles.historyButtonLabel}>{t('Recente scans', 'Recent scans')}</Text>
          <Text style={styles.historyButtonCount}>{scanner.history.length}</Text>
          <ChevronRight size={16} color={SCANNER.textMuted} />
        </Pressable>
      </View>

      <GateSheet
        visible={sheet === 'gate'}
        gates={bootstrap.gates}
        gateId={scanner.gateId}
        onPick={scanner.setGateId}
        onClose={() => setSheet('none')}
      />
      <ManualSheet
        visible={sheet === 'manual'}
        onSubmit={(code) => void scanner.processCredential(code)}
        onClose={() => setSheet('none')}
      />
      <CardReaderSheet
        visible={sheet === 'card'}
        onRead={scanner.processReaderInput}
        onClose={() => setSheet('none')}
      />
      <NameListSheet
        visible={sheet === 'names'}
        manifest={scanner.manifest}
        scannedCodes={scanner.scannedCodes}
        onCheckIn={(code) => void scanner.processCredential(code)}
        onClose={() => setSheet('none')}
      />
      <ScannersSheet
        visible={sheet === 'scanners'}
        eventId={eventId}
        openScanning={bootstrap.event.openScanning ?? true}
        onClose={() => setSheet('none')}
      />
      <HistorySheet
        visible={sheet === 'history'}
        history={scanner.history}
        reversingScanId={scanner.reversingScanId}
        onReverse={(target) => void scanner.reverseScan(target)}
        onClose={() => setSheet('none')}
      />
    </SafeAreaView>
  );
}

/**
 * De kop van de scanner, in de vorm van de vaste navigatiebalk van Glas: op
 * papier met een haarlijn eronder, en een kruis in plaats van een terugknop, want
 * dit is een modal. `NavBar` zelf heeft geen bovenschrift en centreert zijn
 * titel; hier staat de naam van het evenement links, onder "Tickets scannen", en
 * wordt een lange naam afgekapt voor de pil en de knoppen.
 *
 * Zonder titel (terwijl er geladen wordt) staat het bovenschrift als titel.
 */
function ScannerHead({ kicker, title, right }: { kicker: string; title?: string; right: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  // Op papier staat de statusbalk donker, in het donkere thema licht, zoals onder
  // `NavBar`. Een modal mag die niet erven van het scherm eronder, dat misschien
  // een foto droeg.
  useFocusEffect(
    useCallback(() => {
      StatusBar.setStyle(IS_DARK ? 'light' : 'dark', true);
    }, []),
  );
  return (
    <View style={[styles.head, { paddingTop: insets.top }]}>
      <View style={styles.headRow}>
        <View style={styles.headText}>
          {title ? (
            <Text style={styles.headKicker} numberOfLines={1} maxFontSizeMultiplier={1.4}>
              {kicker}
            </Text>
          ) : null}
          <Text accessibilityRole="header" style={styles.headTitle} numberOfLines={1} maxFontSizeMultiplier={1.4}>
            {title || kicker}
          </Text>
        </View>
        <View style={styles.headActions}>{right}</View>
      </View>
    </View>
  );
}

function Tool({
  icon,
  label,
  active,
  disabled,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.tool,
        active && styles.toolActive,
        pressed && styles.pressed,
        disabled && styles.toolDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(active), disabled: Boolean(disabled) }}
    >
      {icon}
      <Text style={[styles.toolLabel, active && styles.toolLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: SCANNER.shell },
  muted: { ...TYPE.footnote, color: SCANNER.textMuted, textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, padding: SPACING.xxl },
  errorTitle: { ...TYPE.title3, color: SCANNER.text, textAlign: 'center' },
  pressed: { opacity: 0.7 },
  rowPressed: { backgroundColor: COLORS.wash },

  // De kop: dezelfde maten als de vaste `NavBar`.
  head: {
    backgroundColor: SCANNER.shell,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.line2,
    zIndex: 10,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: BAR_ROW,
    paddingHorizontal: SPACING.md,
    gap: SPACING.sm,
  },
  headText: { flex: 1, minWidth: 0, paddingLeft: SPACING.xs },
  headKicker: {
    ...TYPE.caption2,
    fontFamily: FONTS.semibold,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: SCANNER.textMuted,
  },
  headTitle: { ...TYPE.headline, color: SCANNER.text },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },

  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: HIT_TARGET,
    backgroundColor: SCANNER.accent,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.lg,
  },
  retryText: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: SCANNER.accentInk },
  // Wit en navy in beide thema's: het vlak eronder is altijd donker.
  retryOnDark: { backgroundColor: COLORS.plate },
  retryTextOnDark: { color: COLORS.onPlate },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: RADIUS.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  pillOnline: { backgroundColor: SCANNER.onlineBg },
  pillOffline: { backgroundColor: SCANNER.offlineBg },
  pillText: { ...TYPE.caption, fontFamily: FONTS.semibold },
  gateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: SPACING.lg,
    backgroundColor: SCANNER.header,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: SCANNER.line,
  },
  gateText: { ...TYPE.footnote, flex: 1, fontFamily: FONTS.medium, color: SCANNER.textMuted },
  videoWrap: { flex: 1, minHeight: 240, backgroundColor: SCANNER.videoWell, overflow: 'hidden' },
  cameraEmpty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, padding: SPACING.xl },
  cameraEmptyTitle: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: SCANNER.onStatus, textAlign: 'center' },
  cameraDenied: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: SPACING.lg },
  cameraDeniedText: { ...TYPE.caption, flex: 1, color: SCANNER.onStatusMuted },
  reticle: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: { position: 'absolute', width: 42, height: 42, borderColor: SCANNER.reticle },
  cornerTL: { top: '22%', left: '14%', borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 6 },
  cornerTR: { top: '22%', right: '14%', borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 6 },
  cornerBL: { bottom: '22%', left: '14%', borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 6 },
  cornerBR: { bottom: '22%', right: '14%', borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 6 },
  tools: {
    flexDirection: 'row',
    gap: SPACING.sm,
    padding: SPACING.sm,
    backgroundColor: SCANNER.header,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: SCANNER.line,
  },
  // Met een eigen achtergrond, ook uit: anders tekent Android de hoeken vierkant zodra hij aan gaat.
  tool: {
    flex: 1,
    minHeight: HIT_TARGET + 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    backgroundColor: SCANNER.field,
    borderRadius: RADIUS.sm,
  },
  toolActive: { backgroundColor: SCANNER.accent },
  toolDisabled: { opacity: 0.4 },
  toolLabel: { ...TYPE.caption2, color: SCANNER.text },
  toolLabelActive: { color: SCANNER.accentInk, fontFamily: FONTS.semibold },
  session: { backgroundColor: SCANNER.header },
  historyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: HIT_TARGET,
    paddingHorizontal: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: SCANNER.line,
  },
  historyButtonLabel: { ...TYPE.subhead, flex: 1, fontFamily: FONTS.medium, color: SCANNER.text },
  historyButtonCount: { ...TYPE.subhead, fontFamily: FONTS.semibold, color: SCANNER.textMuted, fontVariant: ['tabular-nums'] },
});
