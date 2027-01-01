/* A dictionary version is pinned to its complete bytes, including line endings. */
(function (root) {
  'use strict';
  const revision = '05610f809dd234e7002e49a9a8ebe4f45a969ba5';
  const archive = 'kamilmielnik/scrabble-dictionaries';
  const hosts = [
    'https://raw.githubusercontent.com/' + archive + '/' + revision + '/english/',
    'https://cdn.jsdelivr.net/gh/' + archive + '@' + revision + '/english/'
  ];
  const lists = {
    CSW24: {
      label:'International English', title:'Collins Scrabble Words 2024', short:'Collins',
      note:'The successor to SOWPODS. A good choice for international play.',
      count:280887, file:'csw24.txt', bytes:2838539,
      sha:'9404d94766b8df97662899c67a245c69d0c96e4742592125ac269cbb16ddb544',
      authority:'https://collins.co.uk/products/9780008660727'
    },
    NWL2023: {
      label:'North America', title:'NASPA Word List 2023', short:'NASPA',
      note:'The full NASPA list for the US and Canada.',
      count:196601, file:'nwl2023.txt', bytes:1960690,
      sha:'d2225debdec597fa6c136aabd2fb13a4ef6ae4569d21e8641ad0766de1d72f25',
      authority:'https://www.scrabbleplayers.org/w/NWL2023'
    },
    NSWL2023: {
      label:'School English', title:'NASPA School Word List 2023', short:'NASPA School',
      note:'North American school play. Leaves out 854 entries from the full NASPA list.',
      count:195747, file:'nswl2023.txt', bytes:1952777,
      sha:'4922f36c12145f3fab3f3413ac9ea53ba5dfef33f3afc46b622f85f7e7b21ffa',
      authority:'https://www.scrabbleplayers.org/w/NSWL2023'
    },
    WOW24: {
      label:'WGPO English', title:'WGPO Official Words 2024', short:'WGPO',
      note:'An alternative North American list from the Word Game Players’ Organization.',
      count:195383, file:'wow24.txt', bytes:1943923,
      sha:'0020e0e3edd11be605ae2e86930f920abc0d42f01333ebaf713a94452bb82c0f',
      authority:'https://wordgameplayers.org/wgpo-official-words/'
    }
  };
  for (const [id, list] of Object.entries(lists)) {
    list.id = id;
    list.urls = hosts.map(host => host + list.file);
  }
  const cacheName = 'word-checker-data-v1';
  const notesMeta = {id:'notes', bytes:1310825, sha:'1ac82187a23d7ec7fd3fa910909020f29113451f43e2dbfa7e82d18d79154d68'};
  notesMeta.urls = ['./data/notes.json?v=' + notesMeta.sha];
  const loaded = new Map();
  const saved = new Set();
  const inFlight = new Map();

  function clean(input) {
    const word = input.trim();
    if (!word) return {problem:'Enter a word to check.'};
    if (!/^[a-zA-Z]+$/.test(word)) {
      return {problem:'Use A–Z only, with no spaces, accents or punctuation. Type the letter a blank stands for.'};
    }
    if (word.length < 2) return {problem:'A word needs at least 2 letters.'};
    if (word.length > 15) return {problem:'The board fits at most 15 letters in a word.'};
    return {word:word.toUpperCase()};
  }

  function lowerBound(words, word) {
    let lo = 0, hi = words.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (words[mid] < word) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  // The position is the physical one-based line in the pinned text. Zero means absent.
  function locate(words, spelling) {
    const word = spelling.toLowerCase();
    const position = lowerBound(words,word);
    return words[position] === word ? position + 1 : 0;
  }

  // Hasbro English tile table, section 13. This only explains a spelling.
  // Never use a physical tile constraint to change a dictionary result.
  const tileSource = 'https://www.hasbro.com/common/instruct/Scrabble.pdf#page=2';
  const supply = [9,2,2,4,12,2,3,2,9,1,1,4,2,6,8,2,1,6,4,6,4,2,2,1,2,1];
  function blanksFor(word) {
    const remaining = supply.slice();
    const shortage = [];
    for (const letter of word.toUpperCase()) {
      if (--remaining[letter.charCodeAt(0)-65] < 0) shortage.push(letter);
    }
    return shortage;
  }

  // Walk the sorted differences backwards from CSW24. At each step, rank is
  // the count of entries alphabetically before this word, even if it is absent.
  function history(words, spelling, changes) {
    const word = spelling.toLowerCase(), key = spelling.toUpperCase();
    let rank = lowerBound(words, word);
    let found = words[rank] === word;
    const rows = [['C24',found ? rank + 1 : 0]];
    for (const [code, added, removed] of changes) {
      const a = lowerBound(added,rank + 1);
      const r = lowerBound(removed,key);
      found = removed[r] === key || (found && added[a] !== rank + 1);
      rank = rank - a + r;
      rows.push([code,found ? rank + 1 : 0]);
    }
    return rows.reverse();
  }

  async function verify(bytes, meta) {
    if (meta.bytes !== bytes.byteLength) throw new Error('File length mismatch');
    const hash = new Uint8Array(await root.crypto.subtle.digest('SHA-256', bytes));
    const digest = Array.from(hash, byte=>byte.toString(16).padStart(2, '0')).join('');
    if (digest !== meta.sha) throw new Error('File checksum mismatch');
    return bytes;
  }
  function parse(bytes, meta) {
    const words = new TextDecoder('utf-8', {fatal:true}).decode(bytes).split('\n');
    if (words.length !== meta.count) throw new Error('Word count mismatch');
    for (let i=0; i<words.length; i++) {
      if (!/^[a-z]{2,15}$/.test(words[i]) || (i && words[i] <= words[i-1])) throw new Error('Damaged word list');
    }
    return words;
  }
  async function unpack(source) {
    const stream = new Blob([source]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).arrayBuffer();
  }
  async function embedded(key) {
    const value = root.EMBEDDED[key];
    if (!value) throw new Error('Missing embedded data');
    const binary = atob(value), data = new Uint8Array(binary.length);
    for (let i=0; i<data.length; i++) data[i] = binary.charCodeAt(i);
    return key === 'glossary' ? data.buffer : unpack(data);
  }
  async function download(url, timeout) {
    const abort = new AbortController();
    const timer = setTimeout(()=>abort.abort(), timeout);
    try {
      const res = await fetch(url, {credentials:'omit', referrerPolicy:'no-referrer', signal:abort.signal});
      if (!res.ok) throw new Error('Download failed');
      return await res.arrayBuffer();
    } finally {
      clearTimeout(timer);
    }
  }

  const cacheKey = meta=>new URL('./_saved/' + meta.sha, root.location.href).href;
  const glossaryMeta = meta=>({id:'glossary', bytes:meta.bytes, sha:meta.sha, urls:['./data/glossary.pack?v=' + meta.sha]});
  async function save(storage,meta,bytes) {
    await storage.put(cacheKey(meta),new Response(bytes));
    saved.add(meta.id);
  }
  async function readSaved(storage, meta) {
    const cached = await storage.match(cacheKey(meta));
    if (!cached) return;
    const bytes = await verify(await cached.arrayBuffer(),meta);
    saved.add(meta.id);
    return bytes;
  }
  async function inspectSaved(info) {
    // Inspect presence and hashes again when reopening the offline panel.
    // Keep memory use bounded on phones by reading one cached file at a time.
    const storage = await caches.open(cacheName);
    const metas = [...Object.values(lists), notesMeta];
    if (info) metas.push(glossaryMeta(info.glossary));
    for (const meta of metas) {
      if (inFlight.has(meta.id)) {
        try { await inFlight.get(meta.id); } catch {}
      }
      try {
        if (await readSaved(storage,meta)) continue;
      } catch {}
      if (!inFlight.has(meta.id)) saved.delete(meta.id);
    }
  }
  async function saveAll(info) {
    const storage = await caches.open(cacheName);
    for (const meta of [...Object.values(lists),notesMeta,glossaryMeta(info.glossary)]) {
      const contents = await get(meta);
      if (saved.has(meta.id)) continue;
      // Restore a cache evicted while this tab still holds verified words.
      const bytes = meta.count ? new TextEncoder().encode(contents.join('\n')) : contents;
      await save(storage,meta,await verify(bytes,meta));
    }
  }
  async function obtain(meta) {
    if (root.EMBEDDED) {
      const bytes = await verify(await embedded(meta.id), meta);
      saved.add(meta.id);
      return bytes;
    }
    let storage;
    try {
      storage = await caches.open(cacheName);
      const bytes = await readSaved(storage,meta);
      if (bytes) return bytes;
    } catch {
      // Private browsing, an evicted entry, or corrupted data. Revalidate online.
    }
    let failure;
    for (const url of meta.urls) {
      try {
        const bytes = await verify(await download(url, meta.id === 'glossary' ? 60000 : 13000), meta);
        if (storage) {
          try {
            await save(storage,meta,bytes);
          } catch {
            // A full cache must never prevent a correct in-memory lookup.
          }
        }
        return bytes;
      } catch (e) { failure = e; }
    }
    throw failure;
  }
  function get(meta) {
    if (loaded.has(meta.id)) return Promise.resolve(loaded.get(meta.id));
    if (!inFlight.has(meta.id)) {
      const request = obtain(meta).then(bytes=>{
        const contents = meta.count ? parse(bytes, meta) : bytes;
        loaded.set(meta.id, contents);
        return contents;
      }).finally(()=>inFlight.delete(meta.id));
      inFlight.set(meta.id, request);
    }
    return inFlight.get(meta.id);
  }
  function glossary(meta) {
    return get(glossaryMeta(meta));
  }
  let lastBlock;
  async function sense(word, notes) {
    if (notes.quick[word]) return notes.quick[word];
    const code = word[0];
    const block = notes.glossary.blocks[code];
    if (!block) return null;
    if (lastBlock && lastBlock.code === code) return lastBlock.records[word];
    const bytes = await glossary(notes.glossary);
    const [offset, length] = block;
    const content = await unpack(new Uint8Array(bytes, offset, length));
    const records = JSON.parse(new TextDecoder().decode(content));
    lastBlock = {code, records};
    return records[word];
  }
  function readNotes() {
    return get(notesMeta).then(data=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data)));
  }

  root.WordLists = {lists, clean, locate, history, verify, parse, get, loaded, saved, inspectSaved, saveAll, glossary, sense, readNotes, revision, cacheName, notesMeta, tileSource, blanksFor};
})(globalThis);
