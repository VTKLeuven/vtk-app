import { CameraView, useCameraPermissions } from 'expo-camera';
import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
  ZoomIn,
} from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HeadButton, PageHead } from '../../components/PageHead';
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
import { CARD_SHADOW } from '../../components/HomeSection';
import { COLORS, FONTS, HEAD, HIT_TARGET, RADIUS, SCANNER, SPACING } from '../../theme/tokens';
import { t } from '../../i18n';
import { useHoldUpdates } from '../../updates';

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
 * Tot november 2026 was dit het enige donkere scherm van de app. Nu draagt het de
 * navy `PageHead` en het lichte ontwerp van de rest (`SCANNER` uit de tokens); enkel
 * het camerabeeld en de feedback na een scan zijn nog een gekleurd vlak.
 */
/**
 * Ongeveer twee keer inzoomen (9 december 2026). De QR op een pas in Apple Wallet is
 * klein, en die tekent Apple: groter maken kan niet. Van dichtbij stelt de camera niet
 * scherp, van verder is de QR te klein om te lezen; ingezoomd houd je de telefoon op
 * een gewone afstand en vult de QR toch het beeld.
 *
 * `zoom` van expo-camera is geen factor. Op iOS loopt het exponentieel van de gewone
 * lens tot de grootste zoom van het toestel (zo'n zestig keer), op Android lineair tot
 * de grootste zoom (meestal acht tot tien keer). Deze twee waarden geven op de meeste
 * toestellen 1,6 tot 2,2 keer.
 */
const ZOOM_IN = Platform.OS === 'ios' ? 0.17 : 0.2;

export default function ScanScreen() {
  // Aan de deur geen herstart, ook niet na even in de achtergrond.
  useHoldUpdates();
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const scanner = useScanner(eventId);

  // Wie via een link of een melding meteen hier binnenkwam, heeft niets om naar
  // terug te gaan; die komt dan op Home uit in plaats van nergens.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOn, setCameraOn] = useState(true);
  const [torchOn, setTorchOn] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [sheet, setSheet] = useState<Sheet>('none');

  // Een telefoon die na dertig seconden in slaap valt is aan een deur onbruikbaar.
  useKeepAwake();

  if (scanner.loading) {
    return (
      <SafeAreaView style={[styles.screen, styles.center]}>
        <ActivityIndicator color={SCANNER.accent} />
        <Text style={styles.muted}>{t('Scanner laden', 'Loading scanner')}</Text>
      </SafeAreaView>
    );
  }

  if (!scanner.bootstrap || scanner.bootstrapError) {
    return (
      <SafeAreaView style={[styles.screen, styles.center]}>
        <XCircle size={32} color={SCANNER.countRejected} />
        <Text style={styles.errorTitle}>{t('Scanner niet beschikbaar', 'Scanner not available')}</Text>
        <Text style={styles.muted}>{scanner.bootstrapError}</Text>
        <Pressable
          style={styles.retry}
          onPress={() => void scanner.loadBootstrap()}
          accessibilityRole="button"
        >
          <RefreshCw size={16} color={SCANNER.accentInk} />
          <Text style={styles.retryText}>{t('Opnieuw proberen', 'Try again')}</Text>
        </Pressable>
        <Pressable onPress={close} hitSlop={12} accessibilityRole="button">
          <Text style={styles.muted}>{t('Sluiten', 'Close')}</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const { bootstrap } = scanner;
  const gateName = bootstrap.gates.find((gate) => gate.id === scanner.gateId)?.name;
  const cameraReady = permission?.granted && cameraOn;

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <PageHead
        kicker={t('Tickets scannen', 'Scan tickets')}
        title={bootstrap.event.title}
        back={false}
        inline
        right={
          <View style={styles.headActions}>
            <View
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
              <HeadButton
                accessibilityLabel={t('Scanners beheren', 'Manage scanners')}
                onPress={() => setSheet('scanners')}
                disabled={!scanner.online}
              >
                <UserRoundCog size={20} color={COLORS.ink} />
              </HeadButton>
            ) : null}
            <HeadButton accessibilityLabel={t('Scanner sluiten', 'Close scanner')} onPress={close}>
              <X size={21} color={COLORS.ink} />
            </HeadButton>
          </View>
        }
      >
        <Pressable
          style={({ pressed }) => [styles.gateRow, pressed && styles.dimmed]}
          onPress={() => setSheet('gate')}
          disabled={bootstrap.gates.length === 0}
          accessibilityRole="button"
          accessibilityLabel={t('Ingang kiezen', 'Choose entrance')}
        >
          <MapPin size={15} color={HEAD.ink} />
          <Text style={styles.gateText}>{gateName ?? t('Geen actieve ingang', 'No active entrance')}</Text>
          {bootstrap.gates.length > 0 ? <ChevronDown size={15} color={HEAD.ink} /> : null}
        </Pressable>
      </PageHead>

      {/* Onder de kop alles op papier, zoals de rest van de app: de camera in een
          afgeronde lijst, de knoppen als witte tegels, de tellers in één kaart. */}
      <View style={styles.body}>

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

      <View style={styles.videoWrap}>
        {cameraReady ? (
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torchOn}
            zoom={zoomed ? ZOOM_IN : 0}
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
            <Pressable
              style={[styles.retry, styles.retryOnDark]}
              onPress={() => {
                if (permission?.granted) setCameraOn(true);
                else void requestPermission();
              }}
              accessibilityRole="button"
            >
              <Camera size={16} color={COLORS.ink} />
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
                    'Camera access was denied; turn it on in your device settings.',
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
          icon={<ZoomIn size={19} color={zoomed ? SCANNER.accentInk : SCANNER.text} />}
          label={t('Zoom', 'Zoom')}
          active={zoomed}
          disabled={!cameraReady}
          onPress={() => setZoomed((current) => !current)}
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
          style={styles.historyButton}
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
      style={[styles.tool, active && styles.toolActive, disabled && styles.toolDisabled]}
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
  muted: { fontFamily: FONTS.regular, fontSize: 13, color: SCANNER.textMuted },
  center: { alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, padding: SPACING.xxl },
  errorTitle: { fontFamily: FONTS.bold, fontSize: 18, color: SCANNER.text },
  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: SCANNER.accent,
    borderRadius: RADIUS.pill,
    paddingVertical: 10,
    paddingHorizontal: SPACING.lg,
  },
  retryText: { fontFamily: FONTS.semibold, fontSize: 14, color: SCANNER.accentInk },
  retryOnDark: { backgroundColor: SCANNER.reticle },
  retryTextOnDark: { color: COLORS.ink },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  dimmed: { opacity: 0.4 },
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
  pillText: { fontFamily: FONTS.semibold, fontSize: 12 },
  // De ingang als pil op de kop, zoals de tabbladen elders: een waas met de naam.
  gateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    backgroundColor: HEAD.wash,
  },
  gateText: { flexShrink: 1, fontFamily: FONTS.semibold, fontSize: 13, color: HEAD.ink },
  body: { flex: 1, gap: SPACING.md, paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm },
  videoWrap: { flex: 1, minHeight: 240, backgroundColor: SCANNER.videoWell, borderRadius: 24, overflow: 'hidden' },
  cameraEmpty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: SPACING.sm, padding: SPACING.xl },
  cameraEmptyTitle: { fontFamily: FONTS.semibold, fontSize: 15, color: SCANNER.onStatus },
  cameraDenied: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: SPACING.lg },
  cameraDeniedText: { flex: 1, fontFamily: FONTS.regular, fontSize: 12, color: SCANNER.onStatusMuted },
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
  tools: { flexDirection: 'row', gap: SPACING.sm },
  // Witte tegels met de zachte schaduw, zoals de openingsuren op Home.
  tool: {
    flex: 1,
    minHeight: HIT_TARGET + 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: SCANNER.header,
    borderRadius: 18,
    ...CARD_SHADOW,
  },
  toolActive: { backgroundColor: SCANNER.accent },
  toolDisabled: { opacity: 0.4 },
  toolLabel: { fontFamily: FONTS.medium, fontSize: 11, color: SCANNER.text },
  toolLabelActive: { color: SCANNER.accentInk, fontFamily: FONTS.semibold },
  session: { backgroundColor: SCANNER.header, borderRadius: 20, ...CARD_SHADOW },
  historyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: HIT_TARGET,
    paddingHorizontal: SPACING.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: SCANNER.line,
  },
  historyButtonLabel: { flex: 1, fontFamily: FONTS.medium, fontSize: 14, color: SCANNER.text },
  historyButtonCount: { fontFamily: FONTS.semibold, fontSize: 14, color: SCANNER.textMuted },
});
