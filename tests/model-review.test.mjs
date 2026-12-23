import test from 'node:test';import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validateModelReview,validateForwardReview} from '../src/analysis/model-review.mjs';
import {buildForwardReview} from '../scripts/forward-model-review.mjs';
import {COMPOSITE_V2,LOGISTIC_V3} from '../src/analysis/composite-patterns.mjs';
const historical=JSON.parse(await readFile('research/model-review.json','utf8'));
test('fixed pair reports preserve sample counts and event consistency',()=>{validateModelReview(historical);assert.equal(historical.comparisons.V1_V2.series.TSLA.n,53);assert.equal(historical.comparisons.V2_V3.series.TSLA.n,82);assert.throws(()=>validateModelReview({...historical,notificationsEnabled:true}));const bad=structuredClone(historical);bad.comparisons.V3_V5.series.TSLA.metrics.v5.tp++;assert.throws(()=>validateModelReview(bad));});
const record=d=>({format:'INVESTLAB_SHADOW_OBSERVATION_V1',session:d,modelCommit:'369541adce03f296eb1da67b7852c72c22f78c2c',parameters:COMPOSITE_V2,logisticParameters:LOGISTIC_V3,recordedAt:new Date(Date.parse(d)+36*3600000).toISOString(),nextSession:new Date(Date.parse(d)+86400000).toISOString().slice(0,10),observationMode:'DAILY_RESEARCH_ONLY',notificationsEnabled:false,series:{NDX:{status:'FROZEN',observedThrough:d,v2Frequency:20,v3Score:40}}});
const outcome=(d,end)=>({NDX:{status:'MATURED',observedThrough:d,outcomeEnd:end,scoredAt:end+'T23:00:00Z',v2Frequency:20,v3Score:40,actual:1,lead:10,worstFromStartPct:-12,forwardReturnPct:-8}});
test('prospective selection is chronological, unresolved first observation blocks later selection, no overlaps',()=>{
 const dates=['2027-01-04','2027-01-05','2027-02-03'],r=Object.fromEntries(dates.map(d=>[d,record(d)])),a=outcome(dates[0],dates[2]),b=outcome(dates[1],'2027-02-04'),c=outcome(dates[2],'2027-03-04');
 let x=buildForwardReview(r,{[dates[1]]:b});assert.equal(x.series.NDX.n,0);assert.equal(x.series.NDX.pending,true);
 x=buildForwardReview(r,{[dates[0]]:a,[dates[1]]:b,[dates[2]]:c});validateForwardReview(x);assert.equal(x.series.NDX.n,2);assert.equal(x.series.NDX.v3.tp,2);assert.equal(x.series.NDX.v2.fn,2);assert.equal(x.series.BITU.n,0);
 const late=structuredClone(r);late[dates[0]].recordedAt=late[dates[0]].nextSession+'T20:00:00Z';assert.throws(()=>buildForwardReview(late,{}));const bad=structuredClone(a);bad.NDX.v3Score=90;assert.throws(()=>buildForwardReview(r,{[dates[0]]:bad}));
});
import {historicalMetricChanges} from '../src/analysis/model-review.mjs';
test('fixed NDX and SPX comparisons keep baseline, restricted and original controls separate',()=>{
 const [a,b,c]=historicalMetricChanges(historical,'V3_V4','NDX');
 assert.deepEqual([a.control,b.control,c.control],['v3','restricted','baseline']);
 assert.deepEqual([a.n,a.events,a.missed,a.falseAlarms,a.recallChange],[87,8,0,-2,0]);
 assert.equal(a.errorReduction.toFixed(6),'0.002576');
 assert.ok(c.errorReduction<0);
 const [sp]=historicalMetricChanges(historical,'V3_V4','SPX');
 assert.deepEqual([sp.events,sp.missed,sp.falseAlarms],[2,0,0]);
 assert.equal(sp.errorReduction.toFixed(6),'0.002299');
 assert.deepEqual(historicalMetricChanges(historical,'V3_V5','NDX'),[]);
 assert.throws(()=>historicalMetricChanges(historical,'constructor','SPX'));
});
test('no events and no evaluated cases do not yield a fabricated improvement',()=>{
 const r=structuredClone(historical),s=r.comparisons.V1_V2.series.NDX;
 for(const m of Object.values(s.metrics))Object.assign(m,{tp:0,fn:0,tn:s.n,fp:0,recall:null,precision:null,falsePositiveRate:0});
 assert.equal(historicalMetricChanges(r,'V1_V2','NDX')[0].recallChange,null);
 s.n=0;
 for(const m of Object.values(s.metrics))Object.assign(m,{tn:0,falsePositiveRate:null,brier:null});
 assert.deepEqual(historicalMetricChanges(r,'V1_V2','NDX'),[]);
});
