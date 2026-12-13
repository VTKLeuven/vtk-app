import { Directory, File, Paths } from 'expo-file-system';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { Share } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { fetchBurgieclanFile } from '../api/endpoints';
import { messageFor } from '../api/useResource';
import { HeadButton, PageHead } from '../components/PageHead';
import { Empty } from '../components/ui';
import { useTabBarSpace } from '../components/TabBar';
import { COLORS } from '../theme/tokens';
import { t } from '../i18n';
import { WEBVIEW_DECELERATION } from '../webView';

/**
 * Een pdf in de app zelf, voor de documenten van Burgieclan (november 2026). Tot
 * dan opende een document in het browservenster van het systeem.
 *
 * Het bestand wordt eerst naar de cache van de app gehaald: de link van
 * Burgieclan is maar tien minuten geldig, en met het bestand lokaal kan je het
 * ook delen of bewaren (de knop rechtsboven).
 *
 * **Enkel de id van het document komt mee (`?id=`), en dit scherm haalt de link
 * zelf op** (december 2026). Tot dan kwam de ondertekende link als parameter mee,
 * maar `useLocalSearchParams` decodeert een waarde nog eens nadat expo-router dat
 * al deed. Van `response-content-disposition=inline%3B%20filename...` bleef dan
 * `inline; filename...` over, met spaties en aanhalingstekens in het adres. iOS
 * codeert die stil terug, Android (`URI.create` in expo-file-system) weigert ze:
 * daar opende geen enkel document. Zet geen adres in een routeparameter.
 *
 * pdf.js tekent de pagina's onder elkaar in een WebView, op iOS en Android. iOS
 * kan een pdf zelf tonen, maar die weergave klikte bij het scrollen vast op elke
 * pagina; een gewone pagina met de pagina's als afbeeldingen scrolt vloeiend.
 * Het script komt van jsDelivr; het bestand zelf gaat nergens heen, het wordt
 * als base64 in de pagina gezet. Een eigen native pdf-module zou niet in Expo Go
 * zitten (zie AGENTS.md), en dan kon niemand de app nog op een iPhone bekijken.
 *
 * De kop blijft hier staan: de WebView scrolt zelf, en een kop die meeschuift
 * kan daar niet in.
 */
export default function PdfScreen() {
  // De WebView scrolt zelf en kan niet onder de zwevende tabbalk door.
  const tabSpace = useTabBarSpace();
  const { id, title } = useLocalSearchParams<{ id?: string; title?: string }>();
  const documentId = Number(id);
  const invalid = !Number.isInteger(documentId) || documentId <= 0;
  const [file, setFile] = useState<File | null>(null);
  /** Wat er onder "Document niet geopend" staat; `null` zolang alles goed gaat. */
  const [error, setError] = useState<string | null>(null);
  const [rendered, setRendered] = useState(false);
  const web = useRef<React.ComponentRef<typeof WebView>>(null);

  const failed = t('Het bestand kon niet opgehaald worden. Ga terug en probeer het opnieuw.', 'The file could not be loaded. Go back and try again.');

  useEffect(() => {
    if (!Number.isInteger(documentId) || documentId <= 0) return;
    let cancelled = false;
    const load = async () => {
      let url: string;
      try {
        url = (await fetchBurgieclanFile(documentId)).url;
      } catch (reason) {
        // Geen toegang, weg, of geen netwerk: dat zegt de server zelf het best.
        if (!cancelled) setError(messageFor(reason instanceof Error ? reason : null));
        return;
      }
      try {
        if (!/^https:\/\//i.test(url)) throw new Error('geen https');
        const dir = new Directory(Paths.cache, 'pdf');
        if (!dir.exists) dir.create({ intermediates: true });
        const name = `${(title ?? 'document').replace(/[^\w.-]+/g, '_').slice(0, 80) || 'document'}.pdf`;
        const target = new File(dir, name);
        if (target.exists) target.delete();
        await File.downloadFileAsync(url, target);
        if (!cancelled) setFile(target);
      } catch {
        if (!cancelled) setError(failed);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [documentId, title, failed]);

  /** De pdf als base64 aan pdf.js geven zodra de pagina klaar is. */
  const sendToPdfJs = async () => {
    if (!file) return;
    try {
      const data = await file.base64();
      web.current?.injectJavaScript(`window.showPdf(${JSON.stringify(data)}); true;`);
    } catch {
      setError(failed);
    }
  };

  const head = (
    <PageHead
      title={title ?? 'Document'}
      inline
      right={
        file ? (
          <HeadButton accessibilityLabel={t('Delen of bewaren', 'Share or save')} onPress={() => void Sharing.shareAsync(file.uri)}>
            <Share size={19} color={COLORS.ink} />
          </HeadButton>
        ) : undefined
      }
    />
  );

  if (error !== null || invalid) {
    return (
      <View style={styles.root}>
        {head}
        <Empty title={t('Document niet geopend', 'Document not opened')} hint={error ?? failed} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingBottom: tabSpace }]}>
      {head}
      {file ? (
        <WebView
          ref={web}
          source={{ html: PDF_JS_PAGE, baseUrl: 'https://cdn.jsdelivr.net' }}
          originWhitelist={['*']}
          style={styles.web}
          // Gewoon vloeiend scrollen, zonder af te remmen naar een pagina.
          decelerationRate={WEBVIEW_DECELERATION}
          onLoadEnd={() => void sendToPdfJs()}
          onMessage={(event) => {
            if (event.nativeEvent.data === 'ok') setRendered(true);
            else if (event.nativeEvent.data === 'error') setError(failed);
          }}
          onError={() => setError(failed)}
          // Een heel groot document kan de WebView zonder geheugen zetten; dan liever
          // de melding dan een draaiend wieltje boven een leeg vlak.
          onRenderProcessGone={() => setError(failed)}
          onContentProcessDidTerminate={() => setError(failed)}
        />
      ) : null}
      {!rendered ? (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator color={COLORS.strong} size="large" />
        </View>
      ) : null}
    </View>
  );
}

/**
 * pdf.js 3 (de laatste met een gewoon script en geen modules), elke pagina op de
 * breedte van het scherm, onder elkaar. Knijpen zoomt de hele pagina.
 */
const PDF_JS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build';
const PDF_JS_PAGE = `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes">
<style>
  html, body { margin: 0; background: #E6ECF5; -webkit-overflow-scrolling: touch; }
  #pages { display: flex; flex-direction: column; gap: 10px; padding: 10px 0 40px; align-items: center; }
  canvas { background: #fff; box-shadow: 0 2px 10px rgba(14,26,54,0.12); max-width: 100%; }
</style>
<script src="${PDF_JS}/pdf.min.js"></script>
</head>
<body>
<div id="pages"></div>
<script>
  pdfjsLib.GlobalWorkerOptions.workerSrc = '${PDF_JS}/pdf.worker.min.js';
  function bytes(base64) {
    var raw = atob(base64);
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  window.showPdf = async function (base64) {
    try {
      var pdf = await pdfjsLib.getDocument({ data: bytes(base64) }).promise;
      var holder = document.getElementById('pages');
      var width = window.innerWidth - 20;
      var ratio = window.devicePixelRatio || 1;
      for (var n = 1; n <= pdf.numPages; n++) {
        var page = await pdf.getPage(n);
        var base = page.getViewport({ scale: 1 });
        var viewport = page.getViewport({ scale: (width / base.width) * ratio });
        var canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        canvas.style.width = width + 'px';
        canvas.style.height = (viewport.height / ratio) + 'px';
        holder.appendChild(canvas);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: viewport }).promise;
        if (n === 1) window.ReactNativeWebView.postMessage('ok');
      }
    } catch (e) {
      window.ReactNativeWebView.postMessage('error');
    }
  };
</script>
</body>
</html>`;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.paper },
  web: { flex: 1, backgroundColor: COLORS.paper2 },
  loading: {
    ...StyleSheet.absoluteFill,
    top: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
