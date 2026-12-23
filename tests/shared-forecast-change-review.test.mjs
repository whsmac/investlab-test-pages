import test from 'node:test';import assert from 'node:assert/strict';import {reviewForecastChanges} from '../src/analysis/shared-forecast-change-review.mjs';
const h='a'.repeat(64),base={seriesId:'s1',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-01',baseClose:100,targetDate:'2024-02-01',issuedAt:'2024-01-01T22:00:00Z',recordedAt:'2024-01-01T22:00:00Z',inputAvailableThrough:'2024-01-01T21:00:00Z',points:[{date:'2024-02-01',value:110}]};
const fixture=()=>({format:'INVESTLAB_FORECAST_LOCAL_V1',observations:[],forecasts:[structuredClone(base),{...structuredClone(base),version:2,revisionOf:1,issuedAt:'2024-01-10T22:00:00Z',recordedAt:'2024-01-10T22:00:00Z',inputAvailableThrough:'2024-01-10T21:00:00Z',inputHash:'b'.repeat(64),points:[{date:'2024-02-01',value:105}]}]});
const opt={asOf:'2024-01-12T00:00:00Z',consent:true};
test('same target and baseline changes, no inferred explanation or alerts',()=>{const p=fixture(),r=reviewForecastChanges(p,opt),x=r.rows[0];assert.equal(x.previousTarget,110);assert.equal(x.currentTarget,105);assert.equal(x.changeReturnPctPoints,-5);assert.equal(x.previousVersion,1);assert.equal(x.version,2);assert.equal(x.inputHashChanged,true);assert.equal(x.changeReason,null);assert.equal(x.importance,null);assert.deepEqual(r.notices,[]);assert.equal(r.popupEligible,false);});
test('simulation, late recording, stale revision and different target',()=>{const p=fixture();p.forecasts.forEach(x=>x.mode='historical-simulation');assert.equal(reviewForecastChanges(p,opt).excluded[0].reason,'simulation');const q=fixture();q.forecasts[1].recordedAt='2024-02-01T00:00:00Z';assert.equal(reviewForecastChanges(q,{...opt,asOf:'2024-02-02T00:00:00Z'}).excluded[0].reason,'late-record');assert.equal(reviewForecastChanges(fixture(),{...opt,asOf:'2024-02-01T00:00:00Z'}).total,0);const b=fixture();b.forecasts[1].targetDate='2024-02-02';b.forecasts[1].points[0].date='2024-02-02';assert.throws(()=>reviewForecastChanges(b,opt));assert.throws(()=>reviewForecastChanges(fixture(),{...opt,consent:false}));});
test('25-56 fixed terminal value can hide opposite revisions on exact future dates',()=>{
 const p=fixture(),[a,b]=p.forecasts;
 b.recordedAt='2024-01-11T12:00:00Z';
 const point=(n,value)=>({date:'2024-01-'+n,value});
 a.points=[point(11,200),point(12,110),point(13,95),point(14,111),point(16,100),...a.points];
 b.points=[point(11,50),point(12,90),point(13,115),point(15,88),point(16,105),...a.points.slice(-1)];
 assert.equal(reviewForecastChanges(p,opt).excluded[0].reason,"late-record");b.points.shift();
 const x=reviewForecastChanges(p,opt).rows[0];
 assert.equal(x.changePoints,0);
 assert.deepEqual([x.path.common,x.path.changed,x.path.flips,x.path.previousOnly,x.path.currentOnly],[4,3,2,1,1]);
 assert.equal(x.path.largest.date,'2024-01-12');assert.equal(x.path.largest.deltaPctPoints,-20);
 assert.equal(x.importance,null);assert.equal(x.changeReason,null);assert.equal(x.actualNoticeEligible,false);
});
test('25-56 unchanged path has no maximum and revisions remain ordered by version',()=>{
 const p=fixture();p.forecasts[1].points=structuredClone(base.points);p.forecasts.reverse();
 const x=reviewForecastChanges(p,opt).rows[0];
 assert.equal(x.path.largest,null);assert.equal(x.path.common,1);assert.equal(x.path.changed,0);
});

test('25-56 only an exact available revision note may label a change, before limiting the list',()=>{
 const forecast=fixture(),b=forecast.forecasts[1];
 forecast.forecasts.push(...forecast.forecasts.map(x=>({...x,seriesId:'other',recordedAt:x.version===2?'2024-01-11T01:00:00Z':x.recordedAt})));
 const note={seriesId:'s1',version:2,inputHash:b.inputHash,recordedAt:b.recordedAt,notedAt:opt.asOf,importance:'important',reason:'new assumption'};
 const run=notes=>reviewForecastChanges({format:'INVESTLAB_CHANGE_REVIEW_LOCAL_V1',forecast,notes},{...opt,limit:1});
 const r=run([note]);assert.equal(r.rows[0].changeReason,note.reason);assert.equal(r.importantCount,1);assert.equal(r.omittedCount,1);
 assert.equal(r.rows[0].actualNoticeEligible,false);assert.equal(r.modelEligible,false);
 const later={...note,notedAt:'2024-01-12T00:00:01Z'};
 assert.deepEqual(run([later]),run([]));assert.equal(run([later,note]).importantCount,1);
 for(const patch of [{version:1},{inputHash:h},{recordedAt:opt.asOf},{notedAt:base.recordedAt},{importance:'verified'},{reason:' '},{extra:true}])
  assert.throws(()=>run([{...note,...patch}]));
 assert.throws(()=>run([note,note]));
});
