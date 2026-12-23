import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewStoredInstitutionRevisions as review} from '../src/analysis/phase2-stored-institution-revisions.mjs';
const load=n=>JSON.parse(readFileSync(new URL('../docs/phase2/'+n+'-20261215.json',import.meta.url),'utf8'));
const p=load('institution-evidence-samples'), expected=load('stored-institution-revision-review');
test('recorded publisher summaries give a descriptive revision only',()=>{const before=JSON.stringify(p),r=review(p);assert.deepEqual(r,expected.result);assert.equal(r.pairs[0].changePoints,400);assert.equal(r.pairs[0].publicationGapDays,29);assert.equal(r.pairs[0].quotedReferenceGapDays,32);assert.equal(r.actualForecastSkill,null);assert.equal(r.modelEligible,false);assert.equal(JSON.stringify(p),before);});
test('date cutoff excludes same day and later records and never invents outcome',()=>{assert.equal(review(p,{asOf:'2026-04-29'}).observedRecords,0);assert.equal(review(p,{asOf:'2026-05-28'}).comparableRevisionPairs,0);assert.equal(review(p,{asOf:'2026-05-29'}).comparableRevisionPairs,1);const r=review(p,{asOf:'2027-01-01'});assert.equal(r.pairs[0].targetStatus,'outcome-unverified');assert.equal(r.pairs[0].actualOutcome,null);});
test('duplicate, mismatched series, scenario, dates and elevated gates rejected',()=>{for(const mutate of [x=>x.forecasts[1].id=x.forecasts[0].id,x=>x.forecasts[1].ticker='NDX',x=>x.forecasts[1].scenario='risk',x=>x.forecasts[1].quotedReferenceDate='2026-05-30',x=>x.forecasts[1].publicArticleDate=x.forecasts[0].publicArticleDate,x=>x.forecasts[1].value=NaN,x=>x.rightsVerified=true,x=>x.forecasts[1].sourceUrl=x.forecasts[0].sourceUrl]){const x=structuredClone(p);mutate(x);assert.throws(()=>review(x));}assert.throws(()=>review(p,{asOf:'2026-02-30'}));});

import {compareStoredRevisionCloses as compare} from '../src/analysis/phase2-stored-institution-revisions.mjs';
const opts={consent:true,asOf:'2026-06-01'};
const publication=()=>({series:{SPX:{ticker:'SPX',status:'ok',priceBasis:'index_close',
 rows:['2026-04-24','2026-04-29','2026-05-26','2026-05-28'].map((date,i)=>({date,close:[7000,7000,7300,7500][i]}))}}});
test('target minus index reconciles on each date basis and exposes opposite changes',()=>{
 const q=publication(),x=compare(p,q,opts);
 for(const c of x.comparisons)assert.equal(c.change.targetPoints-c.change.indexPoints,c.change.gapPoints);
 assert.deepEqual(x.comparisons.map(c=>c.change.gapPoints),[100,-100]);
 assert.equal(x.gapDirectionConflict,true);assert.equal(x.percentageDirectionConflict,true);
 assert.equal(x.marketReaction,null);assert.equal(x.actualForecastSkill,null);
 q.series.SPX.rows[2].close=7400;
 const y=compare(p,q,opts);assert.equal(y.gapDirectionConflict,false);
 assert.ok(y.comparisons[0].change.gapPp<0);
});
test('unavailable exact closes never borrow the other date basis or a nearby close',()=>{
 for(const change of [r=>r.pop(),r=>r.push({...r.at(-1)}),r=>r.at(-1).close=null]){
  const q=publication();change(q.series.SPX.rows);
  const x=compare(p,q,opts);assert.ok(x.comparisons[0].change);
  assert.equal(x.comparisons[1].change,null);assert.equal(x.gapDirectionConflict,null);
 }
});
test('publication day not yet usable, date ordering by record ID and no later outcome',()=>{
 const before=compare(p,null,{...opts,asOf:'2026-05-28'});
 assert.equal(before.observedRecords,1);assert.deepEqual(before.comparisons,[]);
 const q=publication(),x=compare(p,q,opts);
 q.series.SPX.rows.push({date:'2026-12-31',close:9876});
 assert.deepEqual(compare({...p,forecasts:[...p.forecasts].reverse()},q,opts),x);
 assert.throws(()=>compare(p,q));q.series.SPX.ticker='NDX';
 assert.throws(()=>compare(p,q,opts));
});

import {storedRevisionDetails} from '../src/analysis/phase2-stored-institution-revisions.mjs';
test('27-10 date-only article revisions retain source precision and cannot claim publication time, reason or model use',async()=>{
 const load=asOf=>storedRevisionDetails({...p,forecasts:[...p.forecasts].reverse()},{asOf,consent:true});
 assert.equal((await load('2026-04-29')).length,0);
 assert.equal((await load('2026-05-28')).length,1);
 const rows=await load('2026-05-29');
 assert.deepEqual(rows.map(x=>[x.quotedReferenceDate,x.publicArticleDate,x.value,x.change]),[['2026-04-24','2026-04-29',7600,null],['2026-05-26','2026-05-28',8000,400]]);
 assert.ok(rows.every(x=>x.issuedAt===null&&x.reason===null&&x.exactTargetDate===null&&!x.sourceVerified&&!x.modelEligible));
 const opts={asOf:'2026-05-29',consent:true};
 await assert.rejects(storedRevisionDetails(p,{...opts,consent:false}));
 for(const edit of [x=>x.value++,x=>x.sourceUrl+='-other',x=>x.quotedReferenceDate='2026-04-25',x=>x.reason='added']){
  const copy=structuredClone(p);edit(copy.forecasts[0]);await assert.rejects(storedRevisionDetails(copy,opts));
 }
});
