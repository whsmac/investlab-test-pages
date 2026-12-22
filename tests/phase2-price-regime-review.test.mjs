import test from 'node:test';import assert from 'node:assert/strict';
import {classifyFuturePriceRegime,reviewFuturePriceRegimes} from '../src/analysis/phase2-price-regime-review.mjs';
const h='a'.repeat(64),j='b'.repeat(64),baseDate='2024-01-02',targetDate='2024-01-12',issuedAt=baseDate+'T22:00:00Z',inputAvailableThrough=baseDate+'T21:00:00Z';
const f={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate,baseClose:100,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough,points:[{date:targetDate,value:90}]};
const pred=(modelId,seriesId,inputHash,regime)=>({modelId,seriesId,inputHash,issuedAt,recordedAt:issuedAt,regime});
const fixture=()=>[{format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[f,{...f,seriesId:'b',modelId:'B',inputHash:j}],observations:[{ticker:'NDX',date:baseDate,close:100,availableAt:inputAvailableThrough,sourceRef:'fixture'},{ticker:'NDX',date:targetDate,close:105,availableAt:targetDate+'T21:00:00Z',sourceRef:'fixture'}]},{format:'INVESTLAB_PRICE_REGIME_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',policyId:'endpoint-return-5pct-v1',horizonDays:10,models:['A','B'].map(id=>({id,version:'v1',parametersHash:h}))},windows:[{baseDate,targetDate,issuedAt,inputAvailableThrough,predictions:[pred('A','a',h,'UP'),pred('B','b',j,'DOWN')]}]}].map(x=>structuredClone(x));
const opts={consent:true,asOf:'2024-02-01T00:00:00Z'},run=(p=fixture())=>reviewFuturePriceRegimes(...p,opts);
test('fixed endpoint boundaries and explicit prediction independent of target estimate',()=>{assert.equal(classifyFuturePriceRegime(100,105),'UP');assert.equal(classifyFuturePriceRegime(100,95),'DOWN');assert.equal(classifyFuturePriceRegime(100,101),'SIDEWAYS');const r=run();assert.equal(r.models[0].accuracy,1);assert.equal(r.models[1].accuracy,0);assert.deepEqual(r.models[1].matrix,[[0,0,1],[0,0,0],[0,0,0]]);assert.equal(r.models[0].balancedAccuracy,null);assert.equal(r.models[0].perClass[1].recall,null);assert.equal(r.minimumSampleMet,false);assert.equal(r.actualEvaluatedWindows,0);});
test('missing all models and missing observation are audited not scored',()=>{let p=fixture();p[0].forecasts=[];let r=run(p);assert.equal(r.audit[0].status,'missing-model');assert.equal(r.models[0].accuracy,null);p=fixture();p[0].observations.pop();assert.equal(run(p).audit[0].status,'missing-observation');});
test('cutoff, link, late record and wrong configuration excluded as a cohort',()=>{let p=fixture();p[1].windows[0].predictions[0].inputHash=j;assert.equal(run(p).audit[0].status,'link-mismatch');p=fixture();p[0].forecasts[0].modelVersion='v2';assert.equal(run(p).audit[0].status,'configuration-mismatch');p=fixture();p[0].forecasts[0].recordedAt=p[1].windows[0].predictions[0].recordedAt='2024-01-03T00:00:00Z';assert.equal(run(p).audit[0].status,'late-recording');p=fixture();p[0].forecasts[0].inputAvailableThrough='2024-01-02T20:00:00Z';assert.equal(run(p).audit[0].status,'cutoff-mismatch');});
test('overlap reserved even when first planned window unavailable',()=>{const p=fixture();p[1].windows.unshift({baseDate:'2024-01-01',targetDate:'2024-01-11',issuedAt:'2024-01-01T22:00:00Z',inputAvailableThrough:'2024-01-01T21:00:00Z',predictions:[]});assert.deepEqual(run(p).audit.map(x=>x.status),['missing-observation','overlap']);});
test('invalid class or duplicate model rejected and simulation separated',()=>{let p=fixture();p[1].windows[0].predictions[0].regime='UNKNOWN';assert.throws(()=>run(p));p=fixture();p[1].plan.models.push(p[1].plan.models[0]);assert.throws(()=>run(p));p=fixture();p[1].plan.mode='historical-simulation';assert.equal(run(p).includedCount,0);p[0].forecasts.forEach(f=>f.mode='historical-simulation');assert.equal(run(p).includedCount,1);assert.equal(run(p).modelPromotionAllowed,false);});
test('first prediction preserved despite later revision and as-of maturity',()=>{const p=fixture();p[0].forecasts.push({...p[0].forecasts[0],version:2,revisionOf:1,issuedAt:'2024-01-04T22:00:00Z',recordedAt:'2024-01-04T22:00:00Z'});assert.equal(run(p).models[0].accuracy,1);p[0].observations.pop();assert.equal(reviewFuturePriceRegimes(...p,{consent:true,asOf:'2024-01-12T00:00:00Z'}).audit[0].status,'pending');});

test('892 fixed-direction and numeric-endpoint benchmarks use identical included sample without replacing explicit predictions',()=>{
 const r=run(),a=r.models[0],b=r.models[1];assert.equal(a.accuracy,1);assert.equal(a.endpointImpliedCorrect,0);assert.equal(a.endpointImpliedAccuracy,0);assert.equal(a.explicitImpliedAgreementCount,0);assert.equal(b.explicitImpliedAgreementCount,1);assert.deepEqual(a.fixedBenchmarks,[{label:'UP',accuracy:1},{label:'SIDEWAYS',accuracy:0},{label:'DOWN',accuracy:0}]);assert.equal(r.audit[0].predictions.A,'UP');assert.equal(r.audit[0].endpointImplied.A,'DOWN');
 const p=fixture();p[1].windows[0].predictions.pop();const z=run(p);assert.equal(z.models[0].endpointImpliedAccuracy,null);assert.equal(z.models[0].explicitImpliedAgreementRate,null);assert.ok(z.models[0].fixedBenchmarks.every(x=>x.accuracy===null));assert.deepEqual(Object.keys(z.audit[0].endpointImplied),[]);assert.equal(z.actualEvaluatedWindows,0);
});

test('same day late entry is separated for every model without altering the older common cohort',()=>{
 const p=fixture();
 assert.equal(run(p).timing.atIssue,1);
 p[0].forecasts[1].recordedAt=p[1].windows[0].predictions[1].recordedAt='2024-01-02T22:00:01Z';
 const r=run(p);
 assert.equal(r.includedCount,1);
 assert.equal(r.timing.laterSameDay,1);
 assert.equal(r.timing.atIssue,0);
 assert.ok(r.timing.models.every(m=>m.n===0&&m.accuracy===null));
 assert.equal(r.audit[0].recordedAt,'2024-01-02T22:00:01Z');
 p[1].plan.mode='historical-simulation';
 for(const f of p[0].forecasts)f.mode=p[1].plan.mode;
 assert.equal(run(p).timing.simulated,1);
 assert.equal(run(p).timing.atIssue,0);
});
test('path uses sorted declared index closes only up to the exact endpoint, without synthetic data',()=>{
 const p=fixture();
 assert.equal(run(p).audit[0].path,null);
 for(const [date,close,ticker] of [['2024-01-09',96,'NDX'],['2024-01-13',2,'NDX'],['2024-01-04',120,'NDX'],['2024-01-05',3,'SPX']]){
  p[0].observations.push({date,close,ticker,availableAt:date+'T22:00:00Z',sourceRef:'fixture'});
 }
 const r=run(p),x=r.audit[0].path;
 assert.equal(r.audit[0].actual,'UP');
 assert.equal(x.count,4);
 assert.equal(x.peakDate,'2024-01-04');
 assert.equal(x.troughDate,'2024-01-09');
 assert.ok(Math.abs(x.drawdown+20)<1e-8);
 p[1].windows[0].predictions.pop();
 assert.equal(run(p).audit[0].path,null);
});

function pathReview(closes,end=105){
 const p=fixture();
 p[0].observations[1].close=end;
 closes.forEach((close,i)=>{
  const date='2024-01-0'+(i+3);
  p[0].observations.unshift({date,close,ticker:'NDX',availableAt:date+'T22:00:00Z',sourceRef:'fixture'});
 });
 return run(p);
}
test('target-only threshold hit and missing intermediate closes are different',()=>{
 const a=pathReview([]),b=pathReview([99]);
 assert.equal(a.pathGroups[0].missing,1);assert.equal(a.pathGroups[0].neither,0);
 assert.equal(b.pathGroups[0].neither,1);assert.equal(b.audit[0].path.first.UP,null);
 assert.deepEqual(a.models,b.models);
});
test('intermediate boundaries count once per window, regardless of endpoint accuracy',()=>{
 for(const [closes,key] of [[[95,95],'downOnly'],[[105,106],'upOnly'],[[95,105,94],'both'],[[95.1,104.9],'neither']]){
  const x=pathReview(closes,100),g=x.pathGroups[1];
  assert.equal(g.actual,'SIDEWAYS');assert.equal(g[key],1);
  assert.equal(g.upOnly+g.downOnly+g.both+g.neither,g.observed);
 }
 const x=pathReview([95,105,94],95);
 assert.deepEqual(x.audit[0].path.first,{UP:'2024-01-04',DOWN:'2024-01-03'});
 assert.equal(x.pathGroups[2].both,1);
});
test('pending or excluded forecasts never contribute to path counts',()=>{
 const p=fixture();p[1].windows[0].predictions.pop();
 assert.ok(run(p).pathGroups.every(g=>g.total===0));
 const q=fixture();q[0].observations.pop();
 assert.ok(reviewFuturePriceRegimes(...q,{...opts,asOf:'2024-01-10T00:00:00Z'}).pathGroups.every(g=>g.total===0));
});

test('explicit hits distinguish adverse moves from missing observations and misses',()=>{
 const [a,b]=pathReview([95,94,105]).hitPaths;
 assert.deepEqual(a.groups[0],{label:'UP',hits:1,observed:1,excursions:1,share:1,missing:0});
 assert.ok(b.groups.every(g=>g.share===null&&g.hits===0));
 const unavailable=pathReview([]).hitPaths[0].groups[0];
 assert.equal(unavailable.share,null);assert.equal(unavailable.missing,1);
 assert.equal(pathReview([100]).hitPaths[0].groups[0].share,0);
});
test('down hit uses upside threshold and never the numeric direction in place of the explicit one',()=>{
 const [a,b]=pathReview([105,106],95).hitPaths;
 assert.equal(b.groups[2].share,1);assert.equal(a.groups[2].hits,0);
 assert.equal(pathReview([95],95).hitPaths[1].groups[2].share,0);
});
test('sideways hit counts a two-sided excursion once, model order is irrelevant',()=>{
 const p=fixture();
 p[1].windows[0].predictions[0].regime='SIDEWAYS';
 p[0].observations[1].close=100;
 for(const [date,close] of [['2024-01-04',105],['2024-01-06',95]]){
  p[0].observations.push({date,close,ticker:'NDX',availableAt:date+'T21:00:00Z',sourceRef:'fixture'});
 }
 const a=run(p).hitPaths;
 assert.equal(a[0].groups[1].excursions,1);
 p[1].plan.models.reverse();assert.deepEqual(run(p).hitPaths.reverse(),a);
});

test('common directional comparison swaps the sign, preserving the common cohort',()=>{
 const p=fixture(),a=run(p).pairs[0];
 assert.deepEqual(a.all,{n:1,both:0,leftOnly:1,rightOnly:0,neither:0,gapPctPoints:100});
 assert.deepEqual(a.atIssue,a.all);
 assert.equal(a.byActual[0].n,1);assert.equal(a.byActual[1].gapPctPoints,null);
 p[1].plan.models.reverse();
 const b=run(p).pairs[0];
 assert.equal(b.all.gapPctPoints,-a.all.gapPctPoints);
 assert.equal(b.all.rightOnly,a.all.leftOnly);
 p[1].windows[0].predictions.pop();
 assert.equal(run(p).pairs[0].all.gapPctPoints,null);
});
test('paired misses and paired hits both have zero gap but different counts',()=>{
 const p=fixture();p[1].windows[0].predictions[1].regime='UP';
 const a=run(p).pairs[0].all;assert.equal(a.both,1);assert.equal(a.gapPctPoints,0);
 p[0].observations[1].close=100;
 const b=run(p).pairs[0].all;assert.equal(b.neither,1);assert.equal(b.gapPctPoints,0);
});
test('three models make three pairs on the same timing cohort',()=>{
 const p=fixture();
 p[1].plan.models.push({...p[1].plan.models[0],id:'C'});
 p[0].forecasts.push({...f,modelId:'C',seriesId:'c',recordedAt:'2024-01-02T22:01:00Z'});
 p[1].windows[0].predictions.push({...pred('C','c',h,'UP'),recordedAt:'2024-01-02T22:01:00Z'});
 const a=run(p).pairs;
 assert.deepEqual(a.map(x=>x.left+x.right),['AB','AC','BC']);
 assert.ok(a.every(x=>x.all.n===1&&x.atIssue.n===0&&x.atIssue.gapPctPoints===null));
});
