import test from 'node:test';
import assert from 'node:assert/strict';
import {readForecastReview,reviewForecasts} from '../src/analysis/phase2-forecast-review.mjs';
const h='a'.repeat(64),t='2024-02-01T00:00:00Z';
const r={seriesId:'s1',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:'2024-01-12',issuedAt:'2024-01-02T22:00:00Z',recordedAt:'2024-01-02T22:00:00Z',inputAvailableThrough:'2024-01-02T21:00:00Z',points:[{date:'2024-01-12',value:110}]};
const rev={...r,version:2,revisionOf:1,modelVersion:'v2',issuedAt:'2024-01-05T22:00:00Z',recordedAt:'2024-01-05T22:00:00Z',points:[{date:'2024-01-12',value:106}]};
const obs=(date,close,availableAt)=>({ticker:'NDX',date,close,availableAt,sourceRef:'fixture'});
const p=()=>({format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[rev,r,{...r,seriesId:'sim',mode:'historical-simulation',recordedAt:'2024-01-20T00:00:00Z'}],observations:[obs('2024-01-02',100,'2024-01-02T21:00:00Z'),obs('2024-01-12',105,'2024-01-12T21:00:00Z')]});
const opt={consent:true,asOf:t,ticker:'NDX',mode:'declared-issued'};
test('first/revision and simulation stay separate; same target error and flat baseline',()=>{const a=reviewForecasts(p(),opt);assert.equal(a.rows.length,1);assert.equal(a.rows[0].version,1);assert.equal(a.rows[0].finalErrorPoints,5);assert.equal(a.rows[0].flatBaselineErrorPoints,-5);assert.equal(a.rows[0].directionMatch,true);const b=reviewForecasts(p(),{...opt,version:'latest'});assert.equal(b.rows[0].finalErrorPoints,1);assert.equal(reviewForecasts(p(),{...opt,mode:'historical-simulation'}).rows[0].seriesId,'sim');assert.equal(a.actualForecastCount,0);});
test('no fabricated intermediate path; missing and pending targets differ',()=>{let q=p();q.observations.pop();assert.equal(reviewForecasts(q,opt).rows[0].status,'missing-target-observation');assert.equal(reviewForecasts({...q,forecasts:[r]},{...opt,asOf:'2024-01-10T00:00:00Z'}).rows[0].status,'pending-target');assert.equal(reviewForecasts(q,opt).rows[0].points.length,1);});
test('reject future input and inconsistent or missing first version',()=>{for(const records of [[rev],[r,{...rev,baseClose:99}],[{...r,inputAvailableThrough:'2024-01-03T00:00:00Z'}],[r,r]])assert.throws(()=>readForecastReview({...p(),forecasts:records},opt));});
test('unconfirmed reference blocks final metrics; future actual rejected',()=>{let q=p();q.observations[0].close=99;const a=reviewForecasts(q,opt).rows[0];assert.equal(a.status,'baseline-unconfirmed');assert.equal(a.finalErrorPoints,null);q=p();q.observations[1].availableAt='2024-03-01T00:00:00Z';assert.throws(()=>readForecastReview(q,opt));});
test('consent, duplicate observations and post-target issues rejected',()=>{assert.throws(()=>readForecastReview(p(),{...opt,consent:false}));let q=p();q.observations.push(q.observations[0]);assert.throws(()=>readForecastReview(q,opt));assert.throws(()=>readForecastReview({...p(),forecasts:[{...r,issuedAt:'2024-01-12T00:00:00Z',recordedAt:'2024-01-12T00:00:00Z'}]},opt));});

test('baseline must be available at the declared input cutoff, not merely issue time',()=>{
 const q=p();q.observations[0].availableAt='2024-01-02T21:30:00Z';
 const a=reviewForecasts(q,opt).rows[0];assert.equal(a.status,'baseline-unconfirmed');assert.equal(a.finalErrorReturnPctPoints,null);
 assert.equal(a.points[0].errorReturnPctPoints,null);
});
test('equivalent offset instants use the same UTC issue and review date',()=>{
 const q={...p(),forecasts:[{...r,issuedAt:'2024-01-03T07:00:00+09:00',recordedAt:'2024-01-03T07:00:00+09:00'}]};
 const a=reviewForecasts(q,opt).rows[0];assert.equal(a.recordingDelayed,false);assert.equal(a.finalErrorPoints,5);
 const b=reviewForecasts(q,{...opt,asOf:'2024-01-13T08:00:00+09:00'}).rows[0];
 assert.equal(b.status,'pending-target');assert.equal(b.finalErrorPoints,null);
 assert.equal(reviewForecasts(p(),{...opt,mode:'historical-simulation'}).rows[0].recordingDelayed,true);
});
test('point differences compare each revision to the original on the same target, not prior revision',()=>{
 const q=p();
 q.forecasts.push({...rev,version:3,revisionOf:2,issuedAt:'2024-01-08T12:00:00Z',recordedAt:'2024-01-08T12:00:01Z',points:[{date:r.targetDate,value:98}]});
 const a=reviewForecasts(q,{...opt,version:'all'}).rows;
 assert.deepEqual(a.map(x=>x.comparison.flatGain),[0,4,-2]);
 assert.deepEqual(a.map(x=>x.comparison.initialGain),[null,4,-2]);
 assert.equal(a[2].comparison.timing,'same-day');
 assert.deepEqual(reviewForecasts(q,{...opt,version:'latest'}).rows[0].comparison,a[2].comparison);
 assert.equal(reviewForecasts(q,{...opt,mode:'historical-simulation'}).rows[0].comparison.timing,'simulation');
});
test('missing first cutoff, recording order, pending and retrospective outcomes cannot gain credit',()=>{
 const q=structuredClone(p()),latest=()=>reviewForecasts(q,{...opt,version:'latest'}).rows[0].comparison;
 q.forecasts[1].inputAvailableThrough='2024-01-02T20:00:00Z';
 assert.equal(latest().initialStatus,'missing-baseline');
 q.forecasts[1].inputAvailableThrough=r.inputAvailableThrough;
 q.forecasts[1].recordedAt=q.forecasts[0].recordedAt='2024-01-06T11:00:00Z';
 assert.equal(latest().initialStatus,'unconfirmed-order');
 q.forecasts[0].recordedAt=q.observations.at(-1).availableAt;
 assert.equal(latest().timing,'after-outcome');
 assert.equal(latest().flatGain,null);
 assert.equal(latest().initialGain,null);
 q.observations.pop();assert.equal(latest().flatGain,null);
});
test('22-41 target release boundary blocks endpoint credit but retains a retrospective chart',()=>{
 const q=p(),target=q.observations.at(-1);
 const result=recordedAt=>reviewForecasts({...q,forecasts:[{...r,recordedAt}]},opt).rows[0];
 assert.equal(result('2024-01-12T20:59:59Z').finalErrorPoints,5);
 for(const stamp of [target.availableAt,'2024-01-13T06:00:00+09:00','2024-01-12T21:00:01Z']){
  const x=result(stamp);
  assert.equal(x.status,'retrospective-only');
  assert.equal(x.points.at(-1).errorPoints,5);
  for(const key of ['finalErrorPoints','finalErrorReturnPctPoints','directionMatch','flatBaselineErrorPoints'])assert.equal(x[key],null);
  assert.equal(x.comparison.flatGain,null);
 }
 const sim=reviewForecasts(q,{...opt,mode:'historical-simulation'});
 assert.equal(sim.rows[0].finalErrorPoints,5);assert.equal(sim.actualForecastCount,0);
});
test('22-41 a retrospective revision cannot overwrite a timely initial result',()=>{
 const q=structuredClone(p());q.forecasts[0].recordedAt=q.observations.at(-1).availableAt;
 const x=reviewForecasts(q,{...opt,version:'all'});
 assert.deepEqual(x.rows.map(s=>s.finalErrorPoints),[5,null]);
 assert.equal(x.rows[1].comparison.initialGain,null);
});
