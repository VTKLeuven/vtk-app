import { Directory, File, Paths } from 'expo-file-system';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { Share } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { GlassButton } from '../components/glass/GlassButton';
import { NavBar, useBottomInset } from '../components/head';
import { Empty } from '../components/ui';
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
 * pdf.js tekent de pagina's onder elkaar in een WebView, op iOS en Android. iOS
 * kan een pdf zelf tonen, maar die weergave klikte bij het scrollen vast op elke
 * pagina; een gewone pagina met de pagina's als afbeeldingen scrolt vloeiend.
 * Het script komt van jsDelivr; het bestand zelf gaat nergens heen, het wordt
 * als base64 in de pagina gezet. Een eigen native pdf-module zou niet in Expo Go
 * zitten (zie AGENTS.md), en dan kon niemand de app nog op een iPhone bekijken.
 *
 * Glas (eind november 2026): een vaste balk met terugknop, titel en delen. De
 * WebView scrolt zelf, en een balk die meeschuift kan daar niet in. Het document
 * eindigt boven de zwevende tabbalk, zodat ook de onderkant van de laatste
 * pagina leesbaar blijft.
 */
export default function PdfScreen() {
  const { url, title } = useLocalSearchParams<{ url?: string; title?: string }>();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState(false);
  const [rendered, setRendered] = useState(false);
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const bottom = useBottomInset(0);

  const invalid = typeof url !== 'string' || !/^https:\/\//i.test(url);

  useEffect(() => {
    if (typeof url !== 'string' || !/^https:\/\//i.test(url)) return;
    let cancelled = false;
    const dir = new Directory(Paths.cache, 'pdf');
    if (!dir.exists) dir.create({ intermediates: true });
    const name = `${(title ?? 'document').replace(/[^\w.-]+/g, '_').slice(0, 80) || 'document'}.pdf`;
    const target = new File(dir, name);
    if (target.exists) target.delete();
    File.downloadFileAsync(url, target)
      .then(() => {
        if (!cancelled) setFile(target);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [url, title]);

  /** De pdf als base64 aan pdf.js geven zodra de pagina klaar is. */
  const sendToPdfJs = async () => {
    if (!file) return;
    try {
      const data = await file.base64();
      web.current?.injectJavaScript(`window.showPdf(${JSON.stringify(data)}); true;`);
    } catch {
      setError(true);
    }
  };

  const bar = (
    <NavBar
      title={title ?? 'Document'}
      right={
        file ? (
          <GlassButton
            icon={Share}
            accessibilityLabel={t('Delen of bewaren', 'Share or save')}
            onPress={() => void Sharing.shareAsync(file.uri)}
          />
        ) : undefined
      }
    />
  );

  if (error || invalid) {
    return (
      <View style={styles.root}>
        {bar}
        <Empty
          title={t('Document niet geopend', 'Document not opened')}
          hint={t('Het bestand kon niet opgehaald worden. Ga terug en probeer het opnieuw.', 'The file could not be loaded. Go back and try again.')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingBottom: bottom }]}>
      {bar}
      <View style={styles.page}>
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
              else if (event.nativeEvent.data === 'error') setError(true);
            }}
            onError={() => setError(true)}
          />
        ) : null}
        {!rendered ? (
          <View style={styles.loading} pointerEvents="none">
            <ActivityIndicator color={COLORS.strong} size="large" />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * pdf.js 3 (de laatste met een gewoon script en geen modules), elke pagina op de
 * breedte van het scherm, onder elkaar. Knijpen zoomt de hele pagina. De grond
 * is die van de WebView zelf (`paper2`), ook in het donkere thema: anders licht
 * het vlak rond de pagina's op zodra pdf.js laadt. Witte pagina's zonder schaduw,
 * zoals de cellen van Glas op papier.
 */
const PDF_JS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build';
const PDF_JS_PAGE = `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes">
<style>
  html, body { margin: 0; background: ${COLORS.paper2}; -webkit-overflow-scrolling: touch; }
  #pages { display: flex; flex-direction: column; gap: 10px; padding: 10px 0 40px; align-items: center; }
  canvas { background: #fff; max-width: 100%; }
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
  page: { flex: 1 },
  web: { flex: 1, backgroundColor: COLORS.paper2 },
  // In het midden van de pagina, onder de balk.
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
