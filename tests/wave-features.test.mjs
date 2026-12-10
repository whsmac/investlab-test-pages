import test from 'node:test';
import assert from 'node:assert/strict';
import {researchWaveFeatures} from '../src/analysis/wave-features.mjs';
const calendar=Array.from({length:120},(_,i)=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10));
const input=(v)=>({ticker:'NDX',calendarSessions:calendar,asOf:calendar[v.length-1],rows:v.map((close,i)=>({date:calendar[i],close}))});
const daily=(v,t=5)=>researchWaveFeatures(input(v)).frames[0].scales.find(s=>s.thresholdPct===t).features;
test('retracement uses confirmed leg, ratios can exceed one, no target or probability',()=>{
 const a=daily([100,120,110]);assert.equal(a.retracement.ratio,.5);assert.equal(a.retracement.availableDate,calendar[2]);
 assert.ok(Math.abs(a.retracement.referenceLevels[0].close-112.36)<1e-9);
 const b=daily([100,120,90]);assert.equal(b.retracement.ratio,1.5);
 assert.equal(researchWaveFeatures(input([100,120,90])).probability,null);
});
test('rising converging pivot lines distinct from ordinary rising channel',()=>{
 const a=daily([100,130,110,140,125,145,135]);
 assert.ok(a.risingWedgeCandidate.risingConvergence);
 const b=daily([100,130,110,150,115,170,150]);
 assert.equal(b.risingWedgeCandidate.risingConvergence,false);
});
test('RSI/MACD warmup is null rather than no divergence; available at pivot confirmation',()=>{
 const a=daily([100,120,110,130,119]);assert.equal(a.highDivergence.rsi,null);assert.equal(a.highDivergence.macd,null);assert.equal(a.highDivergence.availableDate,calendar[4]);
 const v=[...Array.from({length:30},(_,i)=>100+i),120,140,125];
 const b=daily(v);assert.ok(b.highDivergence.rsi);assert.ok(b.highDivergence.macd);
});
test('moving averages use current contiguous segment and no missing interpolation',()=>{
 const v=Array.from({length:60},(_,i)=>100+i),a=daily(v);
 assert.equal(a.movingAverages[0].level,149.5);assert.equal(a.movingAverages[1].level,129.5);
 v[50]=null;const b=daily(v);assert.equal(b.movingAverages[0].level,null);assert.equal(b.highDivergence,null);
 assert.equal(daily([...v,null]),null);
});
test('strict cutoff blocks future rows and research flags stay false',()=>{
 const x=input([100,110,100,115]);assert.throws(()=>researchWaveFeatures({...x,asOf:calendar[2]}));
 const r=researchWaveFeatures(x);assert.equal(r.modelEligible,false);assert.equal(r.alertsEnabled,false);
 assert.equal(r.frames[1].durationUnit,'completed expected bars');
});
