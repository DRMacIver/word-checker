'use strict';
// Bump on every shell or notes change. Existing pages keep their matching version.
const shell = 'word-checker-shell-1';
const files = [
  './', './index.html', './style.css', './manifest.webmanifest', './app.js', './lexicons.js',
  './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png',
  './assets/apple-touch-icon.png', './assets/dm-sans.woff2', './assets/fraunces.woff2',
  './assets/WordNet-3.1.txt', './assets/OFL-dm-sans.txt', './assets/OFL-fraunces.txt',
  './data/notes.json'
];
const base = self.registration.scope;
const paths = new Set(files.map(path=>new URL(path, base).pathname));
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
