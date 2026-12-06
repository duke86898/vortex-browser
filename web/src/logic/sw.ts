export const PAGES_BASE = '/vortex-browser/';

/** Files the offline shell must cache. Paths include the GitHub Pages subpath. */
export function shellUrls(assetNames: readonly string[], base = PAGES_BASE): string[] {
  const root = base.endsWith('/') ? base : `${base}/`;
  const fixed = [
    'index.html',
    'manifest.webmanifest',
    'favicon.png',
    'apple-touch-icon.png',
    'icons/icon-192.png',
    'icons/icon-512.png',
  ];
  const names = [...fixed, ...assetNames.map((name) => name.replace(/^\//, ''))];
  return [...new Set(names.filter((name) => name && name !== 'sw.js').map((name) => root + name))];
}

export function renderServiceWorker(urls: readonly string[]): string {
  const shell = JSON.stringify(urls);
  return `const CACHE='vortex-shell-v1';
const SHELL=${shell};
self.addEventListener('install',(event)=>{event.waitUntil(caches.open(CACHE).then((cache)=>cache.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',(event)=>{event.waitUntil(caches.keys().then((keys)=>Promise.all(keys.filter((key)=>key!==CACHE).map((key)=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',(event)=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==self.location.origin)return;
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request).catch(()=>caches.match(SHELL.find((item)=>item.endsWith('/index.html')))));
    return;
  }
  event.respondWith(caches.match(event.request).then((hit)=>hit||fetch(event.request)));
});
`;
}
