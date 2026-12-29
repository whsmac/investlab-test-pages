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

test('v21 prior disagreement stays neutral and duplicate inputs are rejected',async()=>{
 const {localProjection}=await import('../src/phase25/macro-sensitivity.mjs');
 const signal={id:'m2',sign:-1,previousSign:1,retrieved:'2026-12-09'};
 const run=(signals,used=[])=>localProjection({cross:{},events:{other:[]},used},Array(10).fill({close:120}),{date:'2026-12-28',close:100},signals);
 assert.equal(run([signal]).all[0],115);
 assert.equal(run([signal]).adjusted[0],120);
 assert.equal(run([{...signal,previousSign:-1}]).adjusted[0],115);
 assert.throws(()=>run([signal,signal]));
 assert.throws(()=>run([signal],[{id:'m2'}]));
});
test('13 research day rolls over at midnight in Korea',async()=>{
 const {researchDay}=await import('../src/phase25/library.mjs');
 assert.equal(researchDay(new Date('2026-12-29T14:59:59Z')),'2026-12-29');
 assert.equal(researchDay(new Date('2026-12-29T15:00:00Z')),'2026-12-30');
});
