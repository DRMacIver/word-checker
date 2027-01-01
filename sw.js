'use strict';
// Bump on every shell or notes change. Existing pages keep their matching version.
// The app independently verifies and saves the lists, notes and glossary.
const shell = 'word-checker-shell-2';
const files = [
  './', './index.html', './style.css', './manifest.webmanifest', './app.js', './lexicons.js',
  './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png',
  './assets/apple-touch-icon.png', './assets/dm-sans.woff2', './assets/fraunces.woff2',
  './assets/WordNet-3.1.txt', './assets/OFL-dm-sans.txt', './assets/OFL-fraunces.txt'
];
const base = self.registration.scope;
const paths = new Set(files.map(path=>new URL(path, base).pathname));
// Installation alone does not guarantee that a browser still has the files.
self.addEventListener('message',event=>{
  if (event.data !== 'check-shell' || !event.ports.length) return;
  event.waitUntil((async()=>{
    try {
      const cache = await caches.open(shell);
      const keys = new Set((await cache.keys()).map(r=>new URL(r.url).pathname));
      const missing = files.filter(path=>!keys.has(new URL(path,base).pathname));
      if (missing.length) await cache.addAll(missing.map(path=>new Request(new URL(path,base), {cache:'reload'})));
      event.ports[0].postMessage(true);
    } catch { event.ports[0].postMessage(false); }
  })());
});
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(shell).then(cache=>
    cache.addAll(files.map(path=>new Request(new URL(path,base), {cache:'reload'})))));
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for (const name of await caches.keys()) {
      if (name.startsWith('word-checker-shell-') && name !== shell) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !paths.has(url.pathname)) return;
  event.respondWith(caches.open(shell).then(async cache=>
    (await cache.match(request, {ignoreSearch:true})) || fetch(request)));
});
