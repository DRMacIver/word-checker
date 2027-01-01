'use strict';
// Bump on every shell or notes change. Existing pages keep their matching version.
// Share the app's pins and verifier. No dictionary is downloaded by the worker.
importScripts('./lexicons.js');
const shell = 'word-checker-shell-5';
const oldNotes = [
  'faa284b99a12cff5fe58ed1fef1b6442d07b4e8f5f1d09366eda603ccd6606f7',
  'a73d97189a6941e1aebe12610c715e988784a173e0faed40ceba32083b14f827'
];
const oldPacks = [
  '304cce4616b502ececb7f8180ba8389269d65c0b417a2d27957d5baae69f7165',
  '4f149b9503edb2fa8920daa2260d89115eb2ff91fc04d8f71562a3f6a9be476f',
  'bd8fac7ad4c6cd6c0fdfea2d2b73ad5de88111a97e9c8c3c92050a9e52dec848'
];
const files = [
  './', './index.html', './style.css', './manifest.webmanifest', './app.js', './lexicons.js',
  './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png',
  './assets/maskable-512.png', './assets/phone.png',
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
async function migrateSavedData() {
  // During a rolling release the old app must keep working, even if the
  // transfer stops partway through. Only fetch the large pack for readers
  // who previously saved it. Rejecting installation preserves the old worker.
  const data = await caches.open(WordLists.cacheName);
  const saved = new Set((await data.keys()).map(r=>r.url));
  const has = sha => saved.has(new URL('./_saved/' + sha, base).href);
  const full = oldPacks.some(has);
  if (!full && !oldNotes.some(has)) return;
  const notes = await WordLists.readNotes();
  if (!WordLists.saved.has('notes')) throw Error('Could not save updated notes');
  if (full) {
    await WordLists.glossary(notes.glossary);
    if (!WordLists.saved.has('glossary')) throw Error('Could not save updated meanings');
  }
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache = await caches.open(shell);
    await cache.addAll(files.map(path=>new Request(new URL(path,base), {cache:'reload'})));
    if (self.registration.active) await migrateSavedData();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for (const name of await caches.keys()) {
      if (name.startsWith('word-checker-shell-') && name !== shell) await caches.delete(name);
    }
    // No older tab is using the previous edition once this worker activates.
    const data = await caches.open(WordLists.cacheName);
    for (const sha of [...oldNotes,...oldPacks]) {
      await data.delete(new URL('./_saved/' + sha, base));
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
