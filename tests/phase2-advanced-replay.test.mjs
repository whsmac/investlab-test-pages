import test from 'node:test';
import assert from 'node:assert/strict';
import {freezeAdvancedReplay,revealAdvancedReplay} from '../src/analysis/phase2-advanced-replay.mjs';
const date=i=>new Date(Date.UTC(2023,0,i)).toISOString().slice(0,10);
const make=()=>({queryStart:date(20),queryEnd:date(23),horizon:3,status:'RESEARCH_ONLY',statistics:{},
 matches:[1,7,13].map((i,j)=>({start:date(i),end:date(i+2),outcomeEnd:date(i+5),futurePathPct:[j-1,j,1+j]}))});
const rows=[100,99,103,106].map((close,i)=>({date:date(23+i),close}));
const lock=r=>freezeAdvancedReplay(r,rows[0]);
test('freeze before actual reveal, exact boundary and upper departure',()=>{
 const r=make(),s=lock(r);r.matches[0].futurePathPct[2]=900;
 const a=revealAdvancedReplay(s,rows);
 assert.deepEqual(a.steps.map(x=>x.position),['inside','above']);
 assert.ok(Math.abs(a.steps[1].difference-4)<1e-9);
 assert.equal(a.steps[1].same,3);assert.equal(a.modelEligible,false);
 assert.throws(()=>s.matches[1].futurePathPct.push(9));
});
test('no shortened horizon, no crossing missing prices or calendar breaks',()=>{
 const s=lock(make());
 assert.equal(revealAdvancedReplay(s,rows.slice(0,-1)),null);
 assert.equal(revealAdvancedReplay(s,[...rows.slice(0,-1),{date:date(35),close:109}]),null);
 assert.equal(revealAdvancedReplay(s,rows.map((r,i)=>i===2?{...r,close:null}:r)),null);
 assert.throws(()=>revealAdvancedReplay(s,[{...rows[0],close:101},...rows.slice(1)]));
});
test('selection overlap, query leakage and insufficient samples blocked',()=>{
 const r=make();r.matches[2].outcomeEnd=r.queryStart;assert.throws(()=>lock(r));
 const x=make();x.matches[1].start=x.matches[0].outcomeEnd;assert.throws(()=>lock(x));
 const y=make();y.matches.pop();assert.throws(()=>lock(y));
});
test('later changes isolated to revealed actuals and only through chosen horizon',()=>{
 const s=lock(make());
 const x=revealAdvancedReplay(s,rows);
 assert.deepEqual(x,revealAdvancedReplay(s,[...rows,{date:date(27),close:1}]));
 const z=revealAdvancedReplay(s,[...rows.slice(0,3),{...rows[3],close:85}]).steps.at(-1);
 assert.equal(z.position,'below');assert.equal(z.medianPct,x.steps.at(-1).medianPct);assert.equal(z.same,0);
});
import {compareFrozenSelections,pairedReplaySteps} from '../src/analysis/phase2-advanced-replay.mjs';
test('selection identity includes the outcome end, and conflicting history blocks comparison',()=>{
 const a=lock(make()),r=make();
 r.matches[2].outcomeEnd=date(19);
 assert.deepEqual(compareFrozenSelections(a,lock(r)),{common:2,selectedOnly:1,priceOnly:1});
 r.matches[1].futurePathPct[0]=123;
 assert.throws(()=>compareFrozenSelections(a,lock(r)),/불일치/);
 assert.throws(()=>compareFrozenSelections(a,{...a,horizon:5}),/기준/);
});
test('absolute error difference reverses on exchange, rejects mismatched actuals',()=>{
 const a=revealAdvancedReplay(lock(make()),rows),r=make();
 for(const m of r.matches)m.futurePathPct[2]+=2;
 const b=revealAdvancedReplay(lock(r),rows);
 assert.equal(pairedReplaySteps(a,b).at(-1).delta,2);
 assert.equal(pairedReplaySteps(b,a).at(-1).delta,-2);
 b.steps[0].value=0;
 assert.throws(()=>pairedReplaySteps(a,b));
});
