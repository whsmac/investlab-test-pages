import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewSavedPatterns} from '../src/analysis/phase2-pattern-performance.mjs';
import {sampleArchive as sample,day} from './pattern-performance-fixture.mjs';
const opts={consent:true,through:day(60)};
test('19-18 separate absent matches, small cohorts, no outcomes and unfinished paths',()=>{
 const files=[sample({n:0}),sample({start:1,n:2}),sample({start:2,steps:0}),sample({start:3,steps:2,saved:2})];
 const x=reviewSavedPatterns(files,opts);
 assert.deepEqual(x.rows.map(r=>r.status),['none','few','missing','partial']);
 assert.equal(x.comparison,'unavailable');assert.equal(x.mae,null);
 assert.ok(x.rows.every(r=>r.score===null));
});
test('19-18 one score per baseline, no lookahead across save dates or overlapping outcome windows',()=>{
 const a=sample({saved:9});
 a.episodeHistory.unshift(sample({steps:2,saved:2}).episodeHistory[0]);
 const before=reviewSavedPatterns([a],{...opts,through:day(6)});
 assert.deepEqual(before.rows[0].trajectory.map(p=>p.date),[day(1),day(2)]);
 assert.deepEqual(reviewSavedPatterns([a],{...opts,through:day(1)}).rows[0].trajectory,[]);
 assert.equal(before.rows[0].observed,2);assert.equal(before.eligible,0);
 const x=reviewSavedPatterns([sample({start:5,actual:-1}),sample({start:1}),a],opts);
 assert.deepEqual(x.rows.map(r=>r.status),['included','overlap','included']);
 assert.equal(x.eligible,2);assert.equal(x.matched,1);assert.equal(x.comparison,'equal');
 assert.ok(Math.abs(x.mae-2)<1e-8);
 assert.equal(x.modelEligible||x.alertEnabled||x.firstAvailableVerified,false);
});
test('19-18 compare absolute endpoint error with zero change, never promote',()=>{
 for(const [actual,expected] of [[3,'lower'],[-3,'higher'],[1,'equal']]){
  const x=reviewSavedPatterns([sample({actual})],opts);
  assert.equal(x.comparison,expected);assert.equal(x.independentlyVerified,false);
 }
});
test('19-18 reject mismatched, duplicate, future and modified archives',()=>{
 const a=sample(),bad=sample();bad.episodeHistory[0].observations[4].actual=99;
 for(const xs of [[a,a],[a,sample({start:2,ticker:'SPX'})],[sample({start:62})],[bad],[]])assert.throws(()=>reviewSavedPatterns(xs,opts));
 assert.throws(()=>reviewSavedPatterns([a],{through:day(5)}));
});
test('19-18 reject internally inconsistent case paths even when saved observations agree with the summary',()=>{
 const x=sample();
 x.baseline.cases[0].futurePathPct[2]=7;
 assert.throws(()=>reviewSavedPatterns([x],opts),/3번째 관측/);
 const y=sample();
 y.baseline.cases[0].forwardReturnPct=4;
 assert.throws(()=>reviewSavedPatterns([y],opts),/종료 수익률/);
 const z=sample();
 z.baseline.cases[0].futurePathPct[0]=-101;
 assert.throws(()=>reviewSavedPatterns([z],opts),/후속 경로/);
});
test('19-18 restore unequal case paths with interpolated percentiles',()=>{
 const x=sample();
 x.baseline.cases[0].futurePathPct[0]=1;
 x.baseline.cases[2].futurePathPct[0]=4;
 for(const p of [x.baseline.summaryPath[1],x.episodeHistory[0].observations[0]]){
  p.p10=1.2;p.p90=3.6;
 }
 x.episodeHistory[0].observations[0].position='within';
 assert.equal(reviewSavedPatterns([x],opts).eligible,1);
});
test('19-18 different historical vintages block pooled conclusions but preserve both endpoint errors',()=>{
 const a=sample(),b=sample({start:10,median:4});
 const x=reviewSavedPatterns([b,a],opts);
 assert.equal(x.conflicts.length,3);
 assert.equal(x.conflicts[0].reason,'outcome-path-changed');
 assert.deepEqual(x.rows.map(r=>Math.round(r.score.error)),[1,1]);
 assert.equal(x.eligible,2);
 assert.deepEqual([x.mae,x.flatMae,x.matched,x.comparison],[null,null,null,'unavailable']);
 assert.deepEqual(reviewSavedPatterns([a,b],opts),x);
 const prior=reviewSavedPatterns([a,b],{...opts,through:day(12)});
 assert.deepEqual(prior.conflicts,[]);
 assert.equal(prior.eligible,1);
 assert.equal(prior.comparison,'lower');
});
test('19-18 detect non-adjacent source conflicts, ignoring overlapping, unscored or unchanged cases',()=>{
 const a=sample(),b=sample({start:6}),c=sample({start:12});
 b.baseline.cases[0].start=day(-42);
 c.baseline.cases[0].historyPathPct[1]=1;
 const x=reviewSavedPatterns([a,b,c],opts);
 assert.deepEqual(x.conflicts,[{previous:day(0),anchor:day(12),start:day(-40),end:day(-38),reason:'source-path-changed'}]);
 const y=reviewSavedPatterns([a,sample({start:1,median:4}),sample({start:8,steps:0,median:6}),sample({start:12})],opts);
 assert.equal(y.conflicts.length,0);
 assert.equal(y.eligible,2);
});
