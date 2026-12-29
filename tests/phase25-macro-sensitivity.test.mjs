import test from 'node:test';
import assert from 'node:assert/strict';
import {macroDirections,macroStudy,recentRun,archiveMode} from '../src/phase25/macro-sensitivity.mjs';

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
 await assert.rejects(macroStudy({...risk,version:'v118',total:32},[{},{}],files,new Date('2026-12-29T21:00Z')));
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

test('v23 ignores overlapping changes, counts ties by half and holds sparse ranks',async()=>{
 const {relativeMove,scaleByStrength}=await import('../src/phase25/macro-sensitivity.mjs');
 const rows=Array.from({length:23},(_,i)=>[i,i%2?100:i]);
 const change=(a,b)=>b[1]-a[1];
 assert.deepEqual(relativeMove(rows,2,change),{from:0,through:20,count:10,rank:.5});
 assert.equal(relativeMove(rows.slice(2),2,change).rank,null);
 const signals=[{sign:-1,strength:{rank:.5}},{sign:-1,previousSign:1,strength:{rank:null}}];
 assert.deepEqual(scaleByStrength(100,[116,100,84],signals),[115,100,84]);
 await assert.rejects(macroDirections([new Blob([new Uint8Array(349087)])],true));
});

test('v30 counts reversals across flat observations and cannot amplify v23',async()=>{
 const {moveContinuity,scaleByStrength}=await import('../src/phase25/macro-sensitivity.mjs');
 const continuity=moveContinuity([['a',10],['b',14],['c',14],['d',12]]);
 assert.deepEqual(continuity,{intervals:3,reversals:1,ratio:1/3});
 const signals=[{strength:{rank:.75},sign:-1,continuity}];
 assert.deepEqual(scaleByStrength(100,[116,84],signals,true),[115,84]);
 assert.deepEqual(scaleByStrength(100,[116,84],signals),[113,84]);
 assert.throws(()=>moveContinuity([['a',10],['a',12]]));
 assert.equal(moveContinuity([['a',10],['b',10]]).ratio,0);
});

test('v35 only attenuates the two-year signal on exact Treasury pairs',async()=>{
 const {curveCheck,curveProjection}=await import('../src/phase25/macro-sensitivity.mjs');
 const rows=bp=>Array.from({length:21},(_,i)=>['2026-11-'+String(i+1).padStart(2,'0'),4+bp*i/2000]);
 const curve=curveCheck(rows(32),rows(15));
 assert.deepEqual(curve,{shortBp:32,longBp:15,spreadBp:-17,ratio:15/32});
 assert.equal(curveCheck(rows(20),rows(-10)).ratio,0);
 assert.equal(curveCheck(rows(20),rows(30)).ratio,1);
 assert.equal(curveCheck(rows(20),rows(15).slice(1)),null);
 const shifted=rows(20);shifted[3][0]='2026-11-05';
 assert.equal(curveCheck(rows(20),shifted),null);
 const signal={id:'us2y',curve,sign:-1,change:32,strength:{rank:1},continuity:{ratio:1}};
 assert.deepEqual(curveProjection(100,[132,80],[signal]),[128.25,80]);
 assert.equal(curveProjection(100,[132],[]),null);
});

test('v125 uses only the uninterrupted final run of three non-overlapping changes',()=>{
 const months=values=>values.map((v,i)=>['2026-'+String(i+7).padStart(2,'0')+'-01',v]);
 assert.deepEqual(recentRun('m2',months([5,4,5,6])),{from:'2026-07-01',signs:[-1,1,1],count:2});
 assert.equal(recentRun('m2',months([5,4,3,3])).count,0);
 assert.equal(recentRun('m2',months([1,2,3])),null);
 assert.equal(recentRun('m2',[['2026-06-01',1],...months([2,3,4])]),null);
 const weeks=Array.from({length:13},(_,i)=>[new Date(Date.UTC(2026,8,9+7*i)).toISOString().slice(0,10),i+1]);
 assert.equal(recentRun('fed_assets',weeks).count,3);
 weeks[5][0]=weeks[6][0];
 assert.equal(recentRun('fed_assets',weeks),null);
});

test('v126 the selected archive weight carries into the joint vote exactly once',()=>{
 const s={id:'us2y',sign:-1,change:32,curve:{shortBp:32,ratio:0.5},strength:{rank:0.8},continuity:{ratio:0.5},run:{count:1}};
 for(const [mode,w] of Object.entries({adjusted:1,scaled:0.8,continuous:0.4,curve:0.2,run:1/3}))
  assert.equal(archiveMode([s],mode)[0].archiveWeight,w);
 assert.throws(()=>archiveMode([{...s,run:null}],'run'));
 assert.equal(s.continuity.ratio,0.5);
});
