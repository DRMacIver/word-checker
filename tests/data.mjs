// Usage with Node 22+: node tests/data.mjs [directory of previously downloaded .txt files]
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import '../lexicons.js';

const {lists,clean,locate,parse,verify} = globalThis.WordLists;
const file = name=>readFile(new URL('../data/' + name,import.meta.url));
const notes = JSON.parse(await verify(await file('notes.json'),WordLists.notesMeta));
const folder = process.argv[2];

assert.deepEqual(clean('  qI '),{word:'QI'});
for (const word of ['','A','A-B','Aß','A3','ÉTÉ','ABC\u200b','ABCDEFGHIJKLMNOP','co op','X?','ＡＡ'])
  assert.ok(clean(word).problem,word);
const sets = {};
const current = new Set();
for (const list of Object.values(lists)) {
  const bytes = folder ? await readFile(join(folder,list.file)) : await (await fetch(list.urls[0])).arrayBuffer();
  const rows = parse(await verify(bytes,list),list);
  sets[list.id] = rows;
  for (const [i,w] of rows.entries()) {
    assert.equal(locate(rows,w.toUpperCase()),i + 1,w);
    current.add(w.toUpperCase());
  }
  assert.equal(locate(rows,'JANUARY'),0);
  assert.equal(locate(rows,'ZZZZZZZZZZZZZZZ'),0);
  assert.equal(locate(rows,'A'),0);
  for (const spelling of ['QI','ZA','CAT','ZZZ']) assert.ok(locate(rows,spelling));
  const badBytes = new Uint8Array(bytes.slice(0));
  badBytes[0] ^= 1;
  await assert.rejects(verify(badBytes,list),/checksum/);
  console.log(list.id,'checked every line',rows.length);
}
assert.equal(current.size,284721);
assert.deepEqual(WordLists.blanksFor('PIZZAZZ'),['Z','Z','Z']);
assert.deepEqual(WordLists.blanksFor('qi'),[]);
assert.deepEqual(WordLists.blanksFor('PIZZA'),['Z']);
assert.deepEqual(WordLists.blanksFor('ZZZ'),['Z','Z']);
const shortages=[0,0,0,0];
for (const w of current) shortages[WordLists.blanksFor(w).length]++;
assert.deepEqual(shortages,[279605,4847,245,24]);
for (const w of sets.NSWL2023) assert.ok(locate(sets.NWL2023,w));
assert.equal(sets.NWL2023.length - sets.NSWL2023.length,854);
assert.equal(locate(sets.CSW24,'ZZZS'),280887);
assert.equal(locate(sets.NWL2023,'ZZZS'),0);
// A dictionary once treated JAMBO as a noun. Never generate the extra S.
assert.equal(locate(sets.CSW24,'JAMBO'),125625);
assert.equal(locate(sets.CSW24,'JAMBOS'),0);
for (const w of ['INDIA','JULIET','NOVEMBER']) {
  assert.ok(locate(sets.CSW24,w));
  assert.equal(locate(sets.NWL2023,w),0);
}
// An apparently misspelled word still needs exact, list-specific checks.
assert.equal(locate(sets.NWL2023,'LABOURATORY'),92437);
assert.equal(locate(sets.WOW24,'LABOURATORY'),0);
assert.equal(locate(sets.CSW24,'LABOURATORY'),0);
assert.equal(Object.keys(notes.added).length,1816);
assert.equal(notes.deleted.length,6);
assert.equal(Object.keys(notes.pos).length,54);
assert.equal(notes.nwlAdded.length,4682);
assert.equal(notes.nwlRestored.length,105);
assert.equal(Object.keys(notes.nwlRemoved).length,38);
for (const w in notes.added) {
  assert.ok(locate(sets.CSW24,w) && notes.added[w] > 0,w);
  assert.ok(notes.quick[w],w);
}
for (const w of [...notes.deleted,...Object.keys(notes.deleted21)]) assert.equal(locate(sets.CSW24,w),0);
for (const w of [...Object.keys(notes.nwlRemoved),...notes.nwlOld]) assert.equal(locate(sets.NWL2023,w),0);
for (const w of sets.CSW24) {
  if (w.length>4) continue;
  const upper=w.toUpperCase();
  const ranges=notes.short[w.length][upper[0]];
  assert.ok(ranges.filter(([first])=>first<=upper).pop()[1]>0,w);
}
let definitions=0, found=0;
function inspect(entries) {
  for (const [w,entry] of Object.entries(entries)) {
    assert.match(w,/^[A-Z]{2,15}$/);
    assert.ok(entry[0] && entry[1] && entry[2],w);
    assert.equal(Boolean(entry[4]),Boolean(entry[5]),w);
    for (const citation of [entry[2],entry[6]].filter(Boolean).join('|').split('|')) {
      const id=citation.split(':')[0];
      assert.ok(notes.urls[id]?.startsWith('https://') || notes.urls[id]?.startsWith('http://'),citation);
    }
    if (current.has(w)) found++;
    definitions++;
  }
}
inspect(notes.quick);
for (const w of current) if (w.length <= 4) assert.ok(notes.quick[w],w);
assert.match(notes.quick.BLANK[1], /zero points/);
assert.match(notes.quick.RACK[1], /tiles/);
assert.match(notes.quick.HOOK[1], /letter/);
assert.equal(notes.extra.AT.length,2);
assert.ok(notes.extra.PI[0][1].includes('3.14159'));
for (const [word,readings] of Object.entries(notes.extra)) {
  assert.ok(notes.quick[word]);
  for (const [pos,gloss,pointer] of readings) {
    assert.ok(pos && gloss && pointer,word);
    for (const ref of pointer.split('|')) assert.ok(notes.urls[ref.split(':')[0]],ref);
  }
}
const buf = await verify(await file('glossary.pack'),notes.glossary);
let pos=0;
for (const [initial,[start,size]] of Object.entries(notes.glossary.blocks)) {
  assert.equal(pos,start);
  const block=JSON.parse(gunzipSync(buf.subarray(start,start+size)));
  for (const w in block) assert.ok(w[0]===initial && !notes.quick[w],w);
  inspect(block);
  pos+=size;
}
assert.equal(pos,buf.byteLength);
assert.equal(definitions,notes.glossary.count);
assert.equal(found,current.size);
assert.equal(definitions,current.size);
console.log('Checked every definition and citation key.',definitions,'definitions across all editions,',found,'of',current.size,'current words.');
console.log('PASS');
