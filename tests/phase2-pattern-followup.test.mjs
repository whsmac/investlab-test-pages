import test from 'node:test';import assert from 'node:assert/strict';
import {summarizePatternFollowup} from '../src/analysis/phase2-pattern-followup.mjs';
const make=()=>({queryStart:'2025-01-01',horizon:5,matches:[
 {start:'2020-01-01',end:'2020-01-05',outcomeEnd:'2020-01-12',futurePathPct:[10,-10,0,5,20]},
 {start:'2021-01-01',end:'2021-01-05',outcomeEnd:'2021-01-12',futurePathPct:[-5,0,10,5,-5]},
 {start:'2022-01-01',end:'2022-01-05',outcomeEnd:'2022-01-12',futurePathPct:[0,0,0,0,0]}
]});
test('same cohort across supported horizons and no extrapolation',()=>{const r=summarizePatternFollowup(make());assert.deepEqual(r.map(x=>x.sessions),[1,3,5,10,20,60]);assert.deepEqual(r.map(x=>x.count),[3,3,3,0,0,0]);assert.equal(r[2].medianReturnPct,0);assert.equal(r[2].minReturnPct,-5);assert.equal(r[2].maxReturnPct,20);assert.deepEqual([r[2].upCount,r[2].flatCount,r[2].downCount],[1,1,1]);assert.ok(Math.abs(r[2].worstMddPct-100*(.9/1.1-1))<1e-9);assert.equal(r[3].medianReturnPct,null);assert.ok(r.every(x=>!x.modelEligible));});
test('missing/too few cases withhold statistics, malformed and overlapping windows rejected',()=>{const d=make();assert.equal(summarizePatternFollowup({...d,matches:d.matches.slice(0,2)})[0].status,'insufficient-cases');assert.equal(summarizePatternFollowup({...d,matches:[]})[0].medianMddPct,null);for(const changed of [{...d.matches[0],futurePathPct:[-100,1,2,3,4]},{...d.matches[0],outcomeEnd:d.queryStart},{...d.matches[0],futurePathPct:[1]}])assert.throws(()=>summarizePatternFollowup({...d,matches:[changed,...d.matches.slice(1)]}));assert.throws(()=>summarizePatternFollowup({...d,matches:[d.matches[0],d.matches[0]]}));});

test('871 same selected cohort strict formation low/high crossings and first observation distributions',()=>{
 const d=make();d.window=3;d.matches[0].historyPathPct=[-5,8,0];d.matches[1].historyPathPct=[-5,10,0];d.matches[2].historyPathPct=[0,0,0];
 const r=summarizePatternFollowup(d),one=r[0].boundaryEvents,three=r[1].boundaryEvents,five=r[2].boundaryEvents;
 assert.deepEqual([one.lowBreak.hitCount,one.highBreak.hitCount,one.sidewaysCount],[0,1,1]);assert.equal(one.highBreak.medianSession,1);
 assert.deepEqual(three.lowBreak,{hitCount:1,notReachedCount:2,medianSession:2,minSession:2,maxSession:2});assert.deepEqual(three.highBreak,{hitCount:1,notReachedCount:2,medianSession:1,minSession:1,maxSession:1});assert.equal(three.sidewaysCount,1);
 assert.equal(five.lowBreak.hitCount,1);assert.equal(five.highBreak.hitCount,1);assert.equal(five.details[1].lowAt,null);assert.equal(five.details[1].highAt,null);assert.equal(five.bandExit.hitCount,2);assert.equal(five.bandExit.medianSession,1);assert.equal(five.conditionalFrequencyPct,null);assert.equal(five.validatedSample,false);assert.equal(r[3].boundaryEvents,null);
 assert.equal(summarizePatternFollowup(d,{sidewaysBandPct:10})[1].boundaryEvents.sidewaysCount,3);assert.equal(summarizePatternFollowup(d,{sidewaysBandPct:10})[2].boundaryEvents.sidewaysCount,2);
 assert.equal(summarizePatternFollowup({...d,matches:d.matches.slice(0,2)})[0].boundaryEvents,null);
 const partial={...d,matches:[{...d.matches[0],historyPathPct:undefined},...d.matches.slice(1)]};assert.equal(summarizePatternFollowup(partial)[2].boundaryEvents,null);assert.equal(summarizePatternFollowup(partial)[2].medianReturnPct,0);
 assert.throws(()=>summarizePatternFollowup({...d,matches:[{...d.matches[0],historyPathPct:[0,1]},...d.matches.slice(1)]}));assert.throws(()=>summarizePatternFollowup(d,{sidewaysBandPct:0}));
});
