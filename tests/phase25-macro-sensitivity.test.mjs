import test from 'node:test';
import assert from 'node:assert/strict';
import {macroDirections,macroStudy} from '../src/phase25/macro-sensitivity.mjs';

test('missing, duplicate and same-size impostor snapshots fail before any projection',async()=>{
 const files=[18655,31566,10057].map(n=>new Blob([new Uint8Array(n)]));
 for(const batch of [[],[files[0],files[0],files[2]],files])
  await assert.rejects(macroDirections(batch),/연구 판본/);
});
test('other editions and expired comparisons cannot read local snapshot contents',async()=>{
 const risk={version:'v11',total:27,signals:Array(7),results:Array(2)};
 let opened=false;
 const files=[18655,31566,10057].map(size=>({size,arrayBuffer(){opened=true;}}));
 for(const [version,stamp] of [['v10','2026-12-29T14:00Z'],['v11','2026-12-29T12:50Z'],['v11','2026-12-30T00:00Z']])
  await assert.rejects(macroStudy({...risk,version},[{},{}],files,new Date(stamp)));
 assert.equal(opened,false);
});
