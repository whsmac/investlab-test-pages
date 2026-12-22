import test from 'node:test';import assert from 'node:assert/strict';
import {reviewSignalHoldoutContribution as review} from '../src/analysis/phase2-signal-holdout-contribution.mjs';
import {packet} from './holdout-synthetic-fixture.mjs';const day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),j='b'.repeat(64);
const run=(p=packet())=>review(p,{consent:true,asOf:'2024-02-01T00:00:00Z'});
test('same forecast and warning cohort, separate holdout, exact core registry',()=>{const x=run();assert.equal(x.registryCount,40);assert.equal(x.domainCount,16);for(const s of x.summaries){assert.equal(s.n,2);assert.equal(s.eventCount,1);assert.equal(s.maeImprovement,5.5);assert.equal(s.directionRateImprovement,.5);assert.ok(Math.abs(s.brierImprovement-.235)<1e-9);assert.equal(s.declaredMinimumMet,true)}assert.equal(x.modelPromotionAllowed,false)});
test('missing and late feature evidence excludes both metrics',()=>{const p=packet();p.ablation.evidence[2].availableAt=day(16)+'T00:00:00Z';p.forecast.forecasts.pop();const x=run(p);assert.equal(x.summaries[1].n,0);assert.equal(x.summaries[1].maeImprovement,null);assert.equal(x.summaries[1].declaredMinimumMet,false);assert.equal(x.audit[2].status,'evidence-after-cutoff');assert.equal(x.audit[3].status,'missing-or-duplicate-forecast')});
test('mismatched input or outcome excludes same sample',()=>{const p=packet();p.forecast.forecasts[0].inputHash=j;p.forecast.observations.find(o=>o.date===day(13)).close=99;const x=run(p);assert.equal(x.audit[0].status,'forecast-link-mismatch');assert.equal(x.audit[1].status,'observation-link-mismatch');assert.equal(x.summaries[0].n,0)});
test('split boundary cannot mix and training/registry/lock guarded',()=>{const p=packet();p.design.developmentTo=day(12);assert.equal(run(p).audit[1].status,'outside-or-crosses-split');for(const m of [p=>p.design.registryIds.pop(),p=>p.design.lockedAt=day(15)+'T00:00:00Z',p=>{p.ablation.baseline.trainingAvailableThrough=p.ablation.augmented.trainingAvailableThrough=day(2)+'T00:00:00Z'}]){const q=packet();m(q);assert.throws(()=>run(q))}});
test('no consent and altered feature set rejected',()=>{const p=packet();p.ablation.augmented.features.push('other');assert.throws(()=>run(p));assert.throws(()=>review(packet(),{asOf:'2024-02-01T00:00:00Z'}))});

test('warning changes use only the forecast-linked subset for each split',()=>{
 const p=packet();p.forecast.forecasts[4].inputHash=j;
 const [a,b]=run(p).summaries;
 assert.equal(a.changes.simulation.event.added,1);
 assert.equal(b.changes.all.n,1);assert.equal(b.changes.all.recallChange,null);
 assert.equal(b.changes.all.quiet.neither,1);assert.equal(b.changes.atIssue.n,0);
});
test('a delayed forecast or warning separates the entire pair from strict records',()=>{
 const p=packet();p.warning.plan.mode='declared-issued';
 for(const f of p.forecast.forecasts)f.mode='declared-issued';
 p.forecast.forecasts[4].recordedAt=day(15)+'T22:00:01Z';
 p.warning.issues[7].recordedAt=day(22)+'T22:00:01Z';
 const [a,b]=run(p).summaries;
 assert.equal(a.changes.atIssue.n,2);assert.equal(b.changes.atIssue.n,0);
 assert.equal(b.changes.delayed.n,2);assert.equal(b.changes.simulation.n,0);
});

test('intermediate close arriving one millisecond after lock removes only lock-time comparison',()=>{
 const p=packet(),o=p.warning.observations[2];o.availableAt=p.design.lockedAt;
 assert.equal(run(p).atLock.n,2);
 o.availableAt=day(14)+'T00:00:00.001Z';
 const r=run(p);assert.equal(r.audit[0].lockStatus,'close-late');
 assert.equal(r.atLock.n,1);assert.equal(r.atLock.declaredMinimumMet,false);
 assert.equal(r.comparisons.find(x=>x.key==='recallChange').reversal,null);
 assert.deepEqual(r.summaries.map(s=>s.n),[2,2]);
});
test('simulation created after lock and unfinished UTC date cannot count as prior evidence',()=>{
 const p=packet();p.forecast.forecasts[0].recordedAt=day(16)+'T00:00:00Z';
 p.design.lockedAt=day(13)+'T23:59:59Z';
 const r=run(p);assert.deepEqual(r.audit.slice(0,2).map(x=>x.lockStatus),['record-late','not-mature']);
 assert.equal(r.atLock.n,0);assert.ok(r.comparisons.every(c=>c.reversal===null));
});
test('lower false positive rate is an improvement and ties never count as reversals',()=>{
 const p=packet();p.warning.issues[2].probability=.9;p.warning.issues[7].probability=.9;
 const c=run(p).comparisons.find(x=>x.key==='falsePositiveRateChange');
 assert.deepEqual([c.before,c.after,c.reversal],[1,-1,true]);
 assert.equal(run().comparisons.find(x=>x.key===c.key).reversal,false);
});

test('an overlapping planned holdout remains in the denominator but cannot enter any metric',()=>{
 const p=packet(),anchor=day(16);
 p.warning.plan.windows.splice(3,0,{anchor,issuedAt:anchor+'T22:00:00Z',inputAvailableThrough:anchor+'T21:00:00Z',sessions:[17,18,19,20,21].map(day)});
 const x=run(p),s=x.summaries[1];
 assert.equal(x.audit[3].status,'overlap');
 assert.deepEqual([s.planned,s.n,s.excluded,s.declaredMinimumMet],[3,2,1,false]);
 assert.deepEqual(s.sensitivity,run().summaries[1].sensitivity);
});
test('single influential period and a tie are distinct, without mixing locked and retrospective windows',()=>{
 const p=packet();
 p.forecast.forecasts[7].points[0].value=105;
 p.warning.observations[2].availableAt=day(14)+'T00:00:00.001Z';
 const x=run(p),[a,b]=x.summaries;
 assert.equal(a.sensitivity.mae.ties.length,1);
 assert.equal(x.atLock.sensitivity.mae.min,null);
 const y=b.sensitivity;
 assert.equal(y.mae.full,b.maeImprovement);
 assert.equal(y.mae.reversals[0].anchor,day(15));assert.equal(y.mae.ties.length,0);
 assert.equal(y.discordant[0].anchor,day(22));assert.equal(y.brier.reversals.length,0);
 assert.ok(Math.abs(y.brier.full-b.brierImprovement)<1e-12);
});
test('equal and opposite gains have no reversal, excluded inputs cannot create a new direction',()=>{
 const p=packet();p.forecast.forecasts[7].points[0].value=111;
 const y=run(p).summaries[1].sensitivity.mae;
 assert.equal(y.reversals.length,0);assert.equal(y.departures.length,2);
 p.ablation.evidence.splice(2,2);
 const empty=run(p).summaries[1].sensitivity;
 assert.equal(empty.n,0);assert.equal(empty.mae.full,null);assert.equal(empty.brier.max,null);
});
