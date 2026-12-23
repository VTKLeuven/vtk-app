import type { File } from 'expo-file-system';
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
import { cachedDocument, downloadDocument } from '../documentFiles';
import { COLORS } from '../theme/tokens';
import { t } from '../i18n';
import { WEBVIEW_DECELERATION } from '../webView';

/**
 * Een pdf in de app zelf, voor de documenten van Burgieclan (november 2026). Tot
 * dan opende een document in het browservenster van het systeem.
 *
 * Het bestand wordt eerst naar de cache van de app gehaald: de link van
 * Burgieclan is maar tien minuten geldig, en met het bestand lokaal kan je het
 * ook delen of bewaren (de knop rechtsboven). Het blijft daar staan (`src/documentFiles.ts`),
 * dus een document dat je al opende, staat er de volgende keer meteen.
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
 * De base64-inhoud gaat in stukken van 512 kB naar de WebView (om de limiet op
 * één bridge-aanroep bij dikke samenvattingen te vermijden), en enkel pagina's in
 * de buurt van het zichtbare stuk worden getekend zodat lange samenvattingen het
 * geheugen van de WebView niet volzetten. Een eigen native pdf-module zou niet in
 * Expo Go zitten (zie AGENTS.md), en dan kon niemand de app nog op een iPhone
 * bekijken.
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
  const [attempt, setAttempt] = useState(0);
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const sentRef = useRef(false);

  const failed = t('Het bestand kon niet opgehaald worden. Ga terug en probeer het opnieuw.', 'The file could not be loaded. Go back and try again.');

  const retry = () => {
    sentRef.current = false;
    setFile(null);
    setError(null);
    setRendered(false);
    setAttempt((n) => n + 1);
  };

  useEffect(() => {
    if (!Number.isInteger(documentId) || documentId <= 0) return;
    let cancelled = false;
    sentRef.current = false;
    const load = async () => {
      // Al eens geopend: meteen van het toestel, ook als het netwerk traag is.
      const kept = cachedDocument(documentId);
      if (kept) {
        setFile(kept);
        return;
      }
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
        const target = await downloadDocument(documentId, title ?? 'document', url);
        if (!cancelled) setFile(target);
      } catch {
        if (!cancelled) setError(failed);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [documentId, title, failed, attempt]);

  /** De pdf als base64 in stukken aan pdf.js geven zodra de pagina klaar is. */
  const sendToPdfJs = async () => {
    if (!file || sentRef.current) return;
    sentRef.current = true;
    try {
      const data = await file.base64();
      web.current?.injectJavaScript('window.resetPdf && window.resetPdf(); true;');
      // 512 kB is deelbaar door 4 (geldige base64-blokken) en blijft ruim onder
      // de limiet voor één Android/iOS-bridge-aanroep bij dikke samenvattingen.
      const chunkSize = 512 * 1024;
      for (let offset = 0; offset < data.length; offset += chunkSize) {
        const slice = data.slice(offset, offset + chunkSize);
        web.current?.injectJavaScript(`window.addPdfChunk && window.addPdfChunk(${JSON.stringify(slice)}); true;`);
      }
      web.current?.injectJavaScript(
        'if (typeof window.showPdf === "function") { window.showPdf(); } else if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage("error"); } true;',
      );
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
        <Empty
          title={t('Document niet geopend', 'Document not opened')}
          hint={
            file
              ? t(
                  'Dit bestand kon niet als pdf getoond worden. Je kan het wel openen in een andere app.',
                  'This file could not be displayed as a PDF. You can still open it in another app.',
                )
              : (error ?? failed)
          }
          action={
            file
              ? { label: t('Openen in andere app', 'Open in another app'), onPress: () => void Sharing.shareAsync(file.uri) }
              : !invalid
                ? { label: t('Probeer opnieuw', 'Try again'), onPress: retry }
                : undefined
          }
        />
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
 *
 * Lange samenvattingen worden enkel rond het zichtbare stuk getekend via
 * IntersectionObserver, met hoogstens 2x schaal, zodat de WebView op iOS en
 * Android niet zonder geheugen valt bij een cursus van honderd pagina's.
 */
const PDF_JS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build';
const PDF_JS_PAGE = `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, user-scalable=yes">
<style>
  html, body { margin: 0; background: ${COLORS.paper2}; -webkit-overflow-scrolling: touch; }
  #pages { display: flex; flex-direction: column; gap: 10px; padding: 10px 0 40px; align-items: center; }
  .page { background: #fff; box-shadow: 0 2px 10px rgba(14,26,54,0.12); max-width: 100%; overflow: hidden; }
  canvas { display: block; max-width: 100%; }
</style>
<script>
  function reportError() {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage('error');
  }
</script>
<script src="${PDF_JS}/pdf.min.js" onerror="reportError()"></script>
</head>
<body>
<div id="pages"></div>
<script>
  var chunks = [];
  window.resetPdf = function () { chunks = []; };
  window.addPdfChunk = function (part) { chunks.push(part); };

  function decodeChunks(parts) {
    var total = 0;
    var decoded = [];
    for (var i = 0; i < parts.length; i++) {
      var raw = atob(parts[i]);
      decoded.push(raw);
      total += raw.length;
    }
    var out = new Uint8Array(total);
    var pos = 0;
    for (var j = 0; j < decoded.length; j++) {
      var str = decoded[j];
      for (var k = 0; k < str.length; k++) out[pos++] = str.charCodeAt(k);
    }
    return out;
  }

  window.showPdf = async function () {
    try {
      if (typeof pdfjsLib === 'undefined') {
        reportError();
        return;
      }
      pdfjsLib.GlobalWorkerOptions.workerSrc = '${PDF_JS}/pdf.worker.min.js';
      var data = decodeChunks(chunks);
      chunks = [];

      var pdf = await pdfjsLib.getDocument({ data: data }).promise;
      if (!pdf.numPages) {
        reportError();
        return;
      }

      var holder = document.getElementById('pages');
      holder.innerHTML = '';
      var width = Math.max(240, (window.innerWidth || document.documentElement.clientWidth || 360) - 20);
      var ratio = Math.min(window.devicePixelRatio || 1, 2);

      var firstPage = await pdf.getPage(1);
      var firstBase = firstPage.getViewport({ scale: 1 });
      var defaultHeight = Math.round((width / firstBase.width) * firstBase.height);

      var slots = [];
      var states = {};
      for (var n = 1; n <= pdf.numPages; n++) {
        var slot = document.createElement('div');
        slot.className = 'page';
        slot.dataset.page = String(n);
        slot.style.width = width + 'px';
        slot.style.height = defaultHeight + 'px';
        holder.appendChild(slot);
        slots.push(slot);
        states[n] = 'idle';
      }

      var renderedOrder = [];
      var queue = [];
      var working = false;
      var reportedOk = false;

      function evictIfNeeded(keepSet) {
        if (pdf.numPages <= 20) return;
        while (renderedOrder.length > 14) {
          var idx = -1;
          for (var i = 0; i < renderedOrder.length; i++) {
            if (!keepSet[renderedOrder[i]]) {
              idx = i;
              break;
            }
          }
          if (idx === -1) break;
          var oldest = renderedOrder.splice(idx, 1)[0];
          var oldSlot = slots[oldest - 1];
          if (oldSlot && oldSlot.firstChild) {
            var oldCanvas = oldSlot.firstChild;
            oldCanvas.width = 0;
            oldCanvas.height = 0;
            oldSlot.removeChild(oldCanvas);
          }
          states[oldest] = 'idle';
        }
      }

      var visible = {};

      async function renderPage(num) {
        if (states[num] !== 'queued') return;
        if (pdf.numPages > 20 && !visible[num] && reportedOk) {
          states[num] = 'idle';
          return;
        }
        states[num] = 'rendering';
        var page = num === 1 ? firstPage : await pdf.getPage(num);
        var base = page.getViewport({ scale: 1 });
        var displayHeight = (width / base.width) * base.height;
        var viewport = page.getViewport({ scale: (width / base.width) * ratio });
        var slot = slots[num - 1];
        slot.style.height = Math.round(displayHeight) + 'px';

        var canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        canvas.style.width = width + 'px';
        canvas.style.height = Math.round(displayHeight) + 'px';

        var ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no 2d context');
        await page.render({ canvasContext: ctx, viewport: viewport }).promise;

        slot.innerHTML = '';
        slot.appendChild(canvas);
        states[num] = 'done';
        renderedOrder.push(num);
        evictIfNeeded(visible);
        if (!reportedOk) {
          reportedOk = true;
          if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage('ok');
        }
      }

      async function drain() {
        if (working) return;
        working = true;
        try {
          while (queue.length > 0) {
            var next = queue.shift();
            if (states[next] !== 'queued') continue;
            await renderPage(next);
          }
        } catch (e) {
          if (!reportedOk) reportError();
        } finally {
          working = false;
        }
      }

      function enqueue(num) {
        if (states[num] !== 'idle') return;
        states[num] = 'queued';
        queue.push(num);
        void drain();
      }

      visible[1] = true;
      enqueue(1);

      if (typeof IntersectionObserver !== 'undefined') {
        var observer = new IntersectionObserver(
          function (entries) {
            for (var i = 0; i < entries.length; i++) {
              var entry = entries[i];
              var pageNum = Number(entry.target.dataset.page);
              if (entry.isIntersecting) {
                visible[pageNum] = true;
                enqueue(pageNum);
              } else {
                delete visible[pageNum];
              }
            }
          },
          { rootMargin: '1200px 0px' },
        );
        for (var s = 0; s < slots.length; s++) observer.observe(slots[s]);
      } else {
        for (var p = 2; p <= pdf.numPages; p++) enqueue(p);
      }
    } catch (e) {
      reportError();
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
