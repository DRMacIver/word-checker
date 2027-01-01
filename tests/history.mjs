// Cross-check every computed position, including absent and reinstated words.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import '../lexicons.js';

const {lists,parse,verify,history} = globalThis.WordLists;
const notes = JSON.parse(await readFile(new URL('../data/notes.json',import.meta.url)));
const folder = process.argv[2];
const editions = [
  ['NOR',267751,2707013,'82220e3c2bda80784cc2d9e59552e1339d8e9dad8a61189e03c100eea066550d'],
  ['C12',270163,2729209,'060631b1049952ec49610196e2c93696e14899bc8fd5a9201f760924287bd99d'],
  ['C15',276663,2793639,'40f01a3b2c6ee7bc603286f52acf2e0a35637258e9852f9da37d2fbeed83fa8a'],
  ['C19',279496,2824256,'ec72f9883edcf6a351b381a901ab3b63788d825306c2c861315ef763cb4b36b8'],
  ['C21',279077,2820774,'11200892081e171c49e050bb980fb0032ee545d475e46ec7ad2ce02dcb9970f3'],
  ['C24',lists.CSW24.count,lists.CSW24.bytes,lists.CSW24.sha],
];
const files = {};
const all = new Set(['qq','zzzzzzzzzzzzzzz','zzzzy','january','phocomelies','bubba','bubbas','yeet']);
for (const [id,count,bytes,sha] of editions) {
  const url = notes.urls[id];
  const data = folder ? await readFile(join(folder,url.split('/').pop())) : await (await fetch(url)).arrayBuffer();
  await verify(data,{bytes,sha});
  const words = id === 'C24' ? parse(data,lists.CSW24) : new TextDecoder().decode(data).toLowerCase().split('\n');
  assert.equal(words.length,count,id);
  for (const [i,w] of words.entries()) {
    assert.match(w,/^[a-z]{2,15}$/);
    assert.ok(!i || w > words[i-1]);
    all.add(w);
  }
  files[id]=words;
}
// An independent, forward-only merge checks every result of the reverse rank algorithm.
const next = Object.fromEntries(editions.map(([id])=>[id,0]));
for (const w of Array.from(all).sort()) {
  const result = history(files.C24,w,notes.changes);
  assert.equal(result.length,editions.length);
  for (const [i,[id,line]] of result.entries()) {
    assert.equal(id,editions[i][0]);
    const expected = files[id][next[id]] === w ? ++next[id] : 0;
    if (line !== expected) assert.fail(id+' '+w+' expected '+expected+' got '+line);
  }
}
for (const [id,count] of editions) assert.equal(next[id],count);
assert.deepEqual(history(files.C24,'JAMBOS',notes.changes).map(([,line])=>line),[120038,0,0,0,0,0]);
assert.ok(history(files.C24,'JAMBO',notes.changes).every(([,line])=>line>0));
const oldAdditions = Object.keys(notes.added).filter(w=>history(files.C24,w,notes.changes)[0][1]);
assert.deepEqual(oldAdditions.sort(),['BONSAIS','BUBBA','BUBBAS','GNOCCHIS','TELOSES']);
for (const w of oldAdditions) {
  const path = history(files.C24,w,notes.changes).map(([,line])=>Number(!!line));
  assert.deepEqual(path,notes.returns.includes(w) ? [1,1,1,1,0,1] : [1,0,0,0,0,1],w);
}
console.log('PASS',all.size,'spellings in six editions',next);
