import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * Wat het beheer van Logistiek in een WebView niet uit zichzelf kan, en hier wel:
 *
 * - **Downloaden** (materiaallijsten als PDF of zip, de ritten als CSV). Een
 *   WebView heeft geen downloadmap: de pagina haalt het bestand zelf op, met
 *   haar eigen sessie, geeft het door, en de app opent het deelvenster.
 * - **Afdrukken.** `window.print()` doet in een WebView niets; de app zegt dat
 *   en biedt de browser aan.
 * - **Terug en de titel.** De site wisselt van pagina zonder te herladen, dus de
 *   app hoort anders niet dat er iets is om naar terug te keren.
 * - **Het thema** van de app: logistiek.vtk.be heeft zelf een donkere modus.
 *
 * Het script loopt enkel op de site van Logistiek, en de app luistert enkel naar
 * berichten van daar (zie `screens/web.tsx`).
 */
export function logisticsBridge(theme: 'light' | 'dark'): string {
  return `(function(){
if(window.__vtkBridge)return;window.__vtkBridge=true;
var post=function(m){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(m));};
try{localStorage.setItem('vtk-logistiek-theme',${JSON.stringify(theme)});}catch(e){}
// Heel vroeg bestaat <html> soms nog niet (Android).
var paint=function(){if(document.documentElement)document.documentElement.setAttribute('data-theme',${JSON.stringify(theme)});};
paint();addEventListener('DOMContentLoaded',paint);

var timer=null;
var nav=function(){clearTimeout(timer);timer=setTimeout(function(){post({type:'nav',title:document.title});},120);};
['pushState','replaceState'].forEach(function(n){var o=history[n];history[n]=function(){var r=o.apply(this,arguments);nav();return r;};});
addEventListener('popstate',nav);
addEventListener('DOMContentLoaded',function(){nav();try{new MutationObserver(nav).observe(document.head,{childList:true,subtree:true,characterData:true});}catch(e){}});

window.print=function(){post({type:'print',url:location.href});};

var blobs={};
var create=URL.createObjectURL;
URL.createObjectURL=function(o){var u=create.call(URL,o);if(o instanceof Blob)blobs[u]=o;return u;};
var isDownload=function(a){return !!(a&&a.href&&(a.hasAttribute('download')||a.href.indexOf('/api/beheer/materiaallijsten')!==-1));};
var save=function(a){
var href=a.href,name=a.getAttribute('download')||'';
post({type:'download-start'});
var source=blobs[href]?Promise.resolve({blob:blobs[href],name:name}):fetch(href,{credentials:'include'}).then(function(res){
if(!res.ok)throw new Error(String(res.status));
var found=/filename="?([^";]+)"?/.exec(res.headers.get('content-disposition')||'');
return res.blob().then(function(b){return {blob:b,name:name||(found&&found[1])||''};});
});
source.then(function(f){
var reader=new FileReader();
reader.onload=function(){post({type:'download',name:f.name,mime:f.blob.type,data:String(reader.result).split(',')[1]||''});};
reader.onerror=function(){post({type:'download-failed'});};
reader.readAsDataURL(f.blob);
}).catch(function(){post({type:'download-failed'});});
};
var click=HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click=function(){if(isDownload(this))return save(this);return click.call(this);};
addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(isDownload(a)){e.preventDefault();e.stopPropagation();save(a);}},true);
})();true;`;
}

export type BridgeMessage =
  | { type: 'nav'; title?: string }
  | { type: 'print'; url: string }
  | { type: 'download-start' }
  | { type: 'download'; name?: string; mime?: string; data: string }
  | { type: 'download-failed' };

export function parseBridgeMessage(raw: string): BridgeMessage | null {
  try {
    const value = JSON.parse(raw) as BridgeMessage;
    return value && typeof value.type === 'string' ? value : null;
  } catch {
    return null;
  }
}

/** Zet het bestand in de cache en opent het deelvenster, om te openen, bewaren of door te sturen. */
export async function shareDownload(message: Extract<BridgeMessage, { type: 'download' }>): Promise<void> {
  const dir = new Directory(Paths.cache, 'downloads');
  if (!dir.exists) dir.create({ intermediates: true });
  // De naam komt van de pagina: een schuine streep erin zou een pad worden.
  const name = (message.name ?? '').replace(/[^\w. -]+/g, '_').replace(/^\.+/, '').slice(-120) || 'bestand';
  const file = new File(dir, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(message.data, { encoding: 'base64' });
  await Sharing.shareAsync(file.uri, message.mime ? { mimeType: message.mime.split(';')[0] } : undefined);
}
