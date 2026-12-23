import * as WebBrowser from 'expo-web-browser';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { RotateCw } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Platform, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview';

import { baseUrl } from '../api/client';
import { HeadButton, PageHead } from '../components/PageHead';
import { handleShouldStartLoad } from '../components/WebFlow';
import { Empty, ErrorState } from '../components/ui';
import { useTabBarSpace } from '../components/TabBar';
import { IS_DARK } from '../theme/mode';
import { COLORS } from '../theme/tokens';
import { t } from '../i18n';
import { essentialCookiesOnly, WEBVIEW_DECELERATION } from '../webView';
import { useHoldUpdates } from '../updates';
import { logisticsBridge, parseBridgeMessage, shareDownload } from '../webBridge';

/**
 * Een pagina van vtk.be of cudi in de app, onder een gewone kop met terugknop.
 *
 * **Waarvoor, en waarvoor niet.** Regel 2 zegt: alles native, behalve identiteit
 * en geld. Dit scherm is de uitzondering die daar sinds november 2026 bij kwam,
 * en ze is smal:
 *
 * - **De admin** (Meer › Beheer), voor wie er rechten heeft. Het dashboard en de
 *   lijst van onderdelen zijn native; een onderdeel zelf (tabellen, formulieren,
 *   bevestigingen, tientallen schermen met hun eigen regels) opent hier. Die
 *   nabouwen zou ze op twee plaatsen laten leven.
 * - **Twee stappen op cudi** die bij je account horen: de voorwaarden aanvaarden
 *   en je vakken aanduiden. Eén keer, en daarna doet de app de rest native.
 * - **Het feedbackformulier van de app** op dopl.vtk.be (Meer › Feedback App),
 *   in je taal en met je naam en e-mail al ingevuld.
 * - **Het beheer van Logistiek** (Meer › Beheer Logistiek), zoals de admin: het
 *   overzicht is native, een onderdeel opent hier. Daarvoor kan dit scherm ook
 *   terug binnen de site, downloaden, afdrukken doorgeven en de camera gebruiken
 *   (flesserke scannen); zie `webBridge.ts`.
 *
 * Een pagina van de site of van cudi krijgt `data-vtk-app` op `<html>` nog voor
 * ze laadt; de site laat dan haar kop, voet en adminzijbalk weg
 * (`html[data-vtk-app]` in vtk-site-chrome.css en vtk-admin.css), cudi zijn kop
 * en voet (`[data-vtk-chrome]` in zijn globals.css). De app tekent
 * die zelf, en twee koppen boven elkaar is precies de "website in een kader"
 * die we niet willen.
 *
 * Enkel vtk.be en zijn subdomeinen openen hier; een link naar elders (een
 * rekenblad in Drive) gaat naar de browser. Zo kan een adres in een pushbericht
 * of een link geen willekeurige site in de huisstijl van de app zetten, met je
 * sessiecookie erbij.
 */
export default function WebScreen() {
  // Een half ingevuld formulier van de admin: geen update inladen.
  useHoldUpdates();
  // De WebView scrolt zelf en kan niet onder de zwevende tabbalk door.
  const tabSpace = useTabBarSpace();
  const { url, title } = useLocalSearchParams<{ url?: string; title?: string }>();
  // Herladen monteert de WebView opnieuw en begint bij de pagina die je opende.
  const [nonce, setNonce] = useState(0);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  // Enkel voor Logistiek: waar de pagina intussen staat.
  const [canGoBack, setCanGoBack] = useState(false);
  const [pageTitle, setPageTitle] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  // De terugknop van Android gaat eerst door de pagina's van de site.
  useFocusEffect(
    useCallback(() => {
      if (!canGoBack) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        web.current?.goBack();
        return true;
      });
      return () => subscription.remove();
    }, [canGoBack]),
  );

  const target = typeof url === 'string' ? url : '';
  if (!isAllowed(target)) {
    return (
      <>
        <PageHead title={title ?? 'vtk.be'} />
        <Empty title={t('Deze pagina opent niet in de app', 'This page does not open in the app')} hint={t("Enkel pagina's van vtk.be openen hier.", 'Only vtk.be pages open here.')} />
      </>
    );
  }

  const site = sameOrigin(target, baseUrl());
  // De site en cudi volgen allebei de vlag (cudi verbergt dan `[data-vtk-chrome]`).
  const flag = site || isAllowed(target);
  const logistics = isLogistics(target);

  const shouldStart = (requestUrl: string): boolean => {
    if (!/^https?:/i.test(requestUrl)) return handleShouldStartLoad(requestUrl);
    // Op de site blijft alles van de site hier; een link naar buiten gaat naar de browser.
    // Op cudi moet de login langs vtk.be en KU Leuven kunnen lopen, dus daar niet.
    if (site && !sameOrigin(requestUrl, baseUrl())) {
      void WebBrowser.openBrowserAsync(requestUrl);
      return false;
    }
    // Op Logistiek gaan Google Maps, de winkel van de provincie en zo naar de browser.
    if (logistics && !isAllowed(requestUrl) && !isLogin(requestUrl)) {
      void WebBrowser.openBrowserAsync(requestUrl);
      return false;
    }
    return handleShouldStartLoad(requestUrl);
  };

  const onMessage = (event: WebViewMessageEvent) => {
    // Enkel berichten van Logistiek zelf; een andere pagina kan niets laten opslaan.
    if (!logistics || !isLogistics(event.nativeEvent.url)) return;
    const message = parseBridgeMessage(event.nativeEvent.data);
    if (!message) return;
    if (message.type === 'nav') {
      setCanGoBack(event.nativeEvent.canGoBack);
      // "Aanvragen · Beheer uitleendienst": het eerste deel is de pagina.
      setPageTitle(message.title?.split(' · ')[0] || null);
    } else if (message.type === 'print') {
      const page = message.url;
      Alert.alert(
        t('Afdrukken', 'Print'),
        t(
          'Afdrukken gaat niet vanuit de app. Open dit blad in je browser en kies daar Afdrukken; mogelijk moet je er even inloggen.',
          'Printing does not work from the app. Open this sheet in your browser and choose Print there; you may have to log in.',
        ),
        [
          { text: t('Annuleren', 'Cancel'), style: 'cancel' },
          {
            text: t('Openen in browser', 'Open in browser'),
            onPress: () => {
              if (isLogistics(page)) void WebBrowser.openBrowserAsync(page);
            },
          },
        ],
      );
    } else if (message.type === 'download-start') {
      setDownloading(true);
    } else if (message.type === 'download') {
      setDownloading(false);
      shareDownload(message).catch(downloadFailed);
    } else {
      setDownloading(false);
      downloadFailed();
    }
  };

  return (
    <View style={[styles.root, { paddingBottom: tabSpace }]}>
      {/* Zolang de site zelf terug kan, gaat de veeg vanaf de rand daarheen. */}
      {logistics ? <Stack.Screen options={{ gestureEnabled: !canGoBack }} /> : null}
      <PageHead
        title={pageTitle ?? title ?? 'vtk.be'}
        onBack={canGoBack ? () => web.current?.goBack() : router.back}
        right={
          <HeadButton
            accessibilityLabel={t('Herladen', 'Reload')}
            onPress={() => {
              // Logistiek herlaadt waar je staat; de rest begint opnieuw bij de geopende pagina.
              if (logistics) web.current?.reload();
              else setNonce((n) => n + 1);
            }}
          >
            <RotateCw color={COLORS.ink} size={19} />
          </HeadButton>
        }
      />
      <WebView
        ref={web}
        // Vloeiend afremmen; een getal, want 'normal' laat Android omvallen.
        decelerationRate={WEBVIEW_DECELERATION}
        key={nonce}
        source={{ uri: target }}
        originWhitelist={['*']}
        setSupportMultipleWindows={false}
        injectedJavaScriptBeforeContentLoaded={
          (flag ? MARK_AS_APP : '') +
          (logistics ? logisticsBridge(IS_DARK ? 'dark' : 'light') : '') +
          essentialCookiesOnly(baseUrl())
        }
        // Android voert het script van hierboven niet altijd op tijd uit.
        injectedJavaScript={(flag ? MARK_AS_APP : '') + (logistics ? logisticsBridge(IS_DARK ? 'dark' : 'light') : 'true;')}
        onMessage={onMessage}
        // De camera voor "Flesserke scannen", in het beeld en niet schermvullend.
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
        allowsBackForwardNavigationGestures={logistics && Platform.OS === 'ios' && canGoBack}
        renderError={() => (
          <View style={styles.error}>
            <ErrorState
              message={t('De pagina kon niet geladen worden. Kijk je netwerk na.', 'The page could not be loaded. Check your network.')}
              onRetry={() => web.current?.reload()}
            />
          </View>
        )}
        onShouldStartLoadWithRequest={(request) => shouldStart(request.url)}
        onNavigationStateChange={(event: WebViewNavigation) => {
          setLoading(event.loading);
          if (logistics) setCanGoBack(event.canGoBack);
        }}
        onLoadEnd={() => setLoading(false)}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        style={styles.web}
      />
      {loading || downloading ? (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator color={COLORS.strong} />
        </View>
      ) : null}
    </View>
  );
}

/** Zet de vlag waarop de site haar eigen kop en zijbalk weglaat. `true;` is wat iOS verwacht. */
const MARK_AS_APP = `(function(){var mark=function(){if(document.documentElement)document.documentElement.setAttribute('data-vtk-app','');};mark();document.addEventListener('DOMContentLoaded',mark);})();true;`;

function host(value: string): string | null {
  try {
    return new URL(value).host.toLowerCase();
  } catch {
    return null;
  }
}

function sameOrigin(a: string, b: string): boolean {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

/**
 * De uitleendienst: logistiek.vtk.be (of logistiek.dev.vtk.be), en lokaal een
 * andere poort op dezelfde machine als de server.
 */
function isLogistics(value: string): boolean {
  if (!isAllowed(value)) return false;
  const h = host(value)!;
  if (h.startsWith('logistiek.')) return true;
  return hostname(value) === hostname(baseUrl()) && !sameOrigin(value, baseUrl());
}

/** De login loopt langs KU Leuven; die blijft in de app. */
function isLogin(value: string): boolean {
  return /(^|\.)kuleuven\.be$/.test(hostname(value) ?? '');
}

function downloadFailed() {
  Alert.alert(t('Downloaden mislukt', 'Download failed'), t('Probeer het opnieuw.', 'Try again.'));
}

function hostname(value: string): string | null {
  try {
    return new URL(value).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** vtk.be, zijn subdomeinen (cudi, logistiek) en de server waar de app mee praat. */
function isAllowed(value: string): boolean {
  if (!/^https?:\/\//i.test(value)) return false;
  const h = host(value);
  if (!h) return false;
  // Zelfde machine, andere poort: logistiek tijdens het ontwikkelen.
  return h === 'vtk.be' || h.endsWith('.vtk.be') || hostname(value) === hostname(baseUrl());
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  web: { flex: 1, backgroundColor: COLORS.paper },
  error: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: COLORS.paper },
  loading: { position: 'absolute', top: 140, left: 0, right: 0, alignItems: 'center' },
});
