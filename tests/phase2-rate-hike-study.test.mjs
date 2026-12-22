import test from 'node:test';import assert from 'node:assert/strict';
import {reviewHikeCases,readHikePacket} from '../src/analysis/phase2-rate-hike-study.mjs';
const d=i=>new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10);
const e=(id,i)=>({id,publishedAt:d(i)+'T19:00:00Z',previousUpperPct:1,newUpperPct:1.25,sourceUrl:'https://example.org/fixture',preCloseDate:d(i-1),firstAffectedDate:d(i)});
const p=events=>({format:'INVESTLAB_POLICY_HIKE_LOCAL_V1',events});
const rows=Array.from({length:100},(_,i)=>({date:d(i),close:i<10?100:i<35?80:100}));
const opts={consent:true,ticker:'NDX',rows,asOf:'2021-01-01T00:00:00Z',thresholdPct:10,horizon:20};
test('includes every supplied hike, threshold and non-threshold controls, incomplete anchor',()=>{const r=reviewHikeCases(p([e('loss',10),e('control',50),e('incomplete',95),e('missing',120)]),opts);assert.equal(r.cases.length,4);assert.equal(r.counts['threshold-met'],1);assert.equal(r.counts['threshold-not-met'],1);assert.equal(r.counts.incomplete,1);assert.equal(r.counts['missing-anchor'],1);const x=r.cases[0];assert.ok(Math.abs(x.windows[0].returnPct+20)<1e-8);assert.ok(Math.abs(x.windows[0].maxDrawdownPct+20)<1e-8);assert.equal(x.hikeBasisPoints,25);assert.equal(r.completeOfficialList,false);assert.equal(r.modelEligible,false);});
test('overlapping supplied windows flagged; future event and missing segment not treated as controls',()=>{const r=reviewHikeCases(p([e('a',10),e('b',15)]),opts);assert.ok(r.cases.every(x=>x.overlap));const gap=rows.map((x,i)=>i===10?{...x,close:null}:x);assert.equal(reviewHikeCases(p([e('a',10)]),{...opts,rows:gap}).cases[0].status,'missing-anchor');assert.equal(reviewHikeCases(p([e('a',10)]),{...opts,asOf:'2020-01-05T00:00:00Z'}).cases[0].status,'future-publication');});
test('duplicate timestamps, non-hikes, invalid mapping and private fields fail closed',()=>{assert.throws(()=>readHikePacket(p([e('a',10),e('b',10)]),opts));assert.throws(()=>readHikePacket(p([{...e('a',10),newUpperPct:1}]),opts));assert.throws(()=>readHikePacket(p([{...e('a',10),firstAffectedDate:d(8)}]),opts));assert.throws(()=>readHikePacket(p([{...e('a',10),account:'private'}]),opts));assert.throws(()=>readHikePacket(p([e('a',10)])));});

import {compareHikePaths} from '../src/analysis/phase2-rate-hike-study.mjs';
test('same observed-session anchor, partial path, elapsed cut and same cohort median',()=>{const r=reviewHikeCases(p([e('a',10),e('b',50),e('c',95)]),opts);const a=r.cases[0];assert.equal(a.path.find(x=>x.offset===0).returnPct,0);assert.equal(a.path.find(x=>x.offset===1).date,d(10));assert.ok(Math.abs(a.path.find(x=>x.offset===1).returnPct+20)<1e-8);const c=compareHikePaths(r,{ids:['a','b','c'],elapsed:3});assert.ok(c.paths.every(x=>x.points.every(p=>p.offset<=3)));assert.equal(c.distribution.find(x=>x.offset===0).median,0);assert.equal(c.distribution.find(x=>x.offset===3).n,3);const longer=compareHikePaths(r,{ids:['a','b','c']});assert.equal(longer.distribution.find(x=>x.offset===20).n,2);assert.equal(longer.distribution.find(x=>x.offset===20).median,null);assert.equal(longer.independentSample,false);assert.throws(()=>compareHikePaths(r,{ids:['a','a']}));});

import {currentHikeComparisonPath} from '../src/analysis/phase2-rate-hike-study.mjs';
test('current declared anchor uses latest available prefix, normalized to zero and actual elapsed',()=>{
 const a=currentHikeComparisonPath(rows,{anchor:d(80),asOf:d(95)+'T20:00:00Z'});
 assert.equal(a.actualElapsed,14);assert.equal(a.elapsed,14);assert.equal(a.through,d(94));assert.equal(a.points.find(p=>p.offset===0).returnPct,0);assert.equal(a.points.at(-1).offset,14);
 assert.deepEqual(a,currentHikeComparisonPath(rows.slice(0,95),{anchor:d(80),asOf:d(95)+'T20:00:00Z'}));
 const r=reviewHikeCases(p([e('a',10),e('b',50)]),opts),c=compareHikePaths(r,{ids:['a','b'],elapsed:a.elapsed});assert.ok(c.paths.every(z=>z.points.every(x=>x.offset<=a.elapsed)));assert.equal(a.policyEventVerified,false);
});
test('current anchor must exist in latest uninterrupted observed segment and cap 60',()=>{
 const gap=rows.map((x,i)=>i===70?{...x,close:null}:x);assert.throws(()=>currentHikeComparisonPath(gap,{anchor:d(60),asOf:opts.asOf}));assert.throws(()=>currentHikeComparisonPath(rows,{anchor:d(105),asOf:opts.asOf}));
 const a=currentHikeComparisonPath(rows,{anchor:d(10),asOf:opts.asOf});assert.equal(a.elapsed,60);assert.equal(a.actualElapsed,89);assert.equal(a.through,d(70));assert.equal(a.latest,d(99));
 assert.throws(()=>currentHikeComparisonPath(rows.map((x,i)=>i===99?{...x,close:null}:x),{anchor:d(90),asOf:opts.asOf}));
});

const recoveryCase=values=>reviewHikeCases(p([e('case',1)]),{...opts,horizon:5,rows:[100,...values].map((close,i)=>({date:d(i),close}))}).cases[0];
test('threshold, first tied trough and exact base recovery are separate dates',()=>{
 const c=recoveryCase([90,80,80,100,103]);
 const x=c.windows[0].pathReview;
 assert.equal(x.firstHit.session,1);assert.equal(x.lowest.session,2);assert.equal(x.recovery.session,4);
 assert.equal(x.recoverySessions,2);assert.equal(c.windows[1].pathReview,undefined);
});
test('a rebound before the window low is not a recovery from that low',()=>{
 const x=recoveryCase([89,110,85,90,75]).windows[0].pathReview;
 assert.equal(x.lowest.session,5);assert.equal(x.recovery,null);assert.equal(x.remainingSessions,0);
});
test('a control is not a recovery, and missing observations are not a control',()=>{
 const x=recoveryCase([110,115,100,101,102]).windows[0].pathReview;
 assert.equal(x.firstHit,null);assert.equal(x.recovery,null);assert.equal(x.lowest.session,3);
 assert.equal(recoveryCase([100,98,null,95,105]).windows[0].pathReview,undefined);
});
test('extension to a later horizon cannot rewrite the shorter recovery',()=>{
 const [short,long]=recoveryCase([89,80,100,100,101,70,77,89,95,99]).windows;
 assert.equal(short.pathReview.recovery.session,3);assert.equal(long.pathReview.recovery,null);
 assert.equal(long.pathReview.remainingSessions,4);
});

test('elapsed comparisons never use a later drop or a future overlap',()=>{
 const r=reviewHikeCases(p([e('early',5),e('late',8)]),opts);
 assert.equal(r.cases[0].status,'threshold-met');assert.equal(r.cases[0].overlap,true);
 const select=elapsed=>compareHikePaths(r,{ids:['early','late'],elapsed}).paths;
 assert.equal(select(0)[0].status,'incomplete');
 assert.equal(select(3)[0].status,'threshold-not-met');assert.equal(select(3)[0].overlap,false);
 assert.equal(select(4)[0].overlap,true);assert.equal(select(6)[0].status,'threshold-met');
 assert.equal(compareHikePaths(r,{ids:['early']}).paths[0].overlap,false);
});
test('current anchor excludes touching, later and incomplete historical windows',()=>{
 const r=reviewHikeCases(p([e('a',5),e('b',20),e('c',95)]),opts);
 const result=compareHikePaths(r,{ids:['a','b','c'],elapsed:10,before:d(29)});
 assert.deepEqual(result.excluded,['b','c']);assert.deepEqual(result.paths.map(x=>x.id),['a']);
 assert.equal(result.distribution.at(-1).n,1);assert.equal(result.distribution.at(-1).median,null);
 assert.throws(()=>compareHikePaths(r,{ids:['a'],before:'2024-02-31'}));
});
test('short completed paths can be compared when the full horizon is incomplete',()=>{
 const r=reviewHikeCases(p([e('partial',95)]),opts);
 assert.equal(r.cases[0].status,'incomplete');
 assert.equal(compareHikePaths(r,{ids:['partial'],elapsed:5}).paths[0].status,'threshold-not-met');
});
test('without a verified close time the announcement day cannot be the prior close',()=>{
 const same={...e('late',10),preCloseDate:d(10),firstAffectedDate:d(11)};
 assert.throws(()=>readHikePacket(p([same]),{consent:true}),/관측일 매핑/);
});
test('NY publication period survives UTC rollover and a later close, excluding future releases',()=>{
 const at=(id,publishedAt,preCloseDate,firstAffectedDate)=>({...e(id,1),publishedAt,preCloseDate,firstAffectedDate});
 const events=[at('q4','2019-01-01T01:00:00Z','2018-12-28','2019-01-02'),
  at('cycle','2022-02-01T19:00:00Z','2022-01-31','2022-02-01'),
  at('future','2022-06-01T18:00:00Z','2022-05-31','2022-06-01')];
 const r=reviewHikeCases(p(events),{...opts,asOf:'2022-03-01T12:00:00Z'});
 assert.deepEqual(r.periods.map(x=>x.missing),[1,1,0]);
 assert.equal(r.counts['future-publication'],1);
 assert.ok(r.periods.every(x=>!x.controls&&!x.met));
});
test('threshold, control, partial and overlapping observations stay distinct',()=>{
 const shift=x=>new Date(Date.parse(x)+731*86400000).toISOString().slice(0,x.length===10?10:24);
 const events=[10,15,50,95].map(i=>{const a=e(String(i),i);return {...a,publishedAt:shift(a.publishedAt),preCloseDate:shift(a.preCloseDate),firstAffectedDate:shift(a.firstAffectedDate)}});
 const r=reviewHikeCases(p(events),{...opts,rows:rows.map(x=>({...x,date:shift(x.date)})),asOf:'2023-01-01T00:00:00Z'});
 assert.deepEqual(r.periods[1],{label:'2022년',met:1,controls:2,missing:0,incomplete:1,overlapping:2});
 assert.equal(r.completeOfficialList,false);
});
