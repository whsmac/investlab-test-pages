import test from 'node:test';import assert from 'node:assert/strict';
import {reviewResearchAdoptionLedger as review} from '../src/analysis/phase2-research-adoption-ledger.mjs';
import {ledger} from './holdout-synthetic-fixture.mjs';const j='b'.repeat(64);
const run=(p=ledger())=>review(p,{consent:true,asOf:'2024-03-01T00:00:00Z'});
const event=(sequence,action,extra={})=>({sequence,action,recordedAt:'2024-02-0'+(sequence+1)+'T00:00:00Z',attemptId:'attempt',reason:'fixture',proposedEffectiveDate:null,reference:null,...extra});
test('recomputes candidate evidence, small sample retained, registry unchanged',()=>{const p=ledger(),x=run(p);assert.equal(x.attempts[0].outcome,'insufficient');assert.deepEqual(x.retainedRegistry,p.registry);assert.equal(x.attempts[0].holdout.maeImprovement,5.5);assert.equal(x.approvalGranted,false);assert.equal(x.actualEffectiveDate,null);assert.equal(x.modelPromotionAllowed,false)});
test('failed and unverified research retained with append history',()=>{const p=ledger();p.history.push(event(2,'retain-research'));const x=run(p);assert.equal(x.state,'retained-research');assert.equal(x.attempts.length,1);assert.equal(x.history.length,2);assert.equal(x.decision,'retain-original')});
test('synthetic and insufficient results cannot request or claim actual approval or apply',()=>{for(const a of ['request-approval','apply','approve','record-external-reference']){const p=ledger();p.history.push(event(2,a,{proposedEffectiveDate:'2024-03-02'}));assert.throws(()=>run(p))}});
test('reject existing model replacement, missing core, changed candidate definition and incompatible version',()=>{for(const m of [p=>p.registry.models.pop(),p=>p.registry.coreIds.pop(),p=>p.candidate.candidateModelId='C',p=>p.candidate.definitionHash=j,p=>p.registry.models[0].version='v2']){const p=ledger();m(p);assert.throws(()=>run(p))}});
test('reject lost review, out-of-order or duplicate history and extra operational fields',()=>{for(const m of [p=>p.history=[],p=>p.history.push(event(2,'review')),p=>p.history.push(event(3,'retain-research')),p=>p.history[0].applied=true,p=>p.attempts[0].reviewedAt='2024-02-03T00:00:00Z']){const p=ledger();m(p);assert.throws(()=>run(p))}assert.throws(()=>review(ledger(),{asOf:'2024-03-01T00:00:00Z'}))});

function secondReview(){
 const p=ledger(),b=structuredClone(p.attempts[0]);b.id='second';b.reviewedAt='2024-02-03T00:00:00Z';
 b.evidence.design.designHash=j;p.attempts.push(b);p.history.push(event(2,'review',{attemptId:'second',recordedAt:'2024-02-04T00:00:00Z'}));
 return p;
}
test('new design hash cannot disguise repeated holdout observations',()=>{
 const p=secondReview(),x=run(p);
 assert.equal(x.attempts[0].timingChecksPassed,true);
 assert.deepEqual(x.attempts[1].timing.holdoutReused,['2024-01-16','2024-01-23']);
 assert.equal(x.attempts[1].timingChecksPassed,false);assert.equal(x.attempts[1].holdout.n,2);
});
test('same dates on another index are not the same observations',()=>{
 const p=secondReview(),e=p.attempts[1].evidence;e.warning.plan.ticker='SPX';
 for(const x of [...e.forecast.forecasts,...e.forecast.observations])x.ticker='SPX';
 assert.deepEqual(run(p).attempts[1].timing.holdoutReused,[]);
});
test('registration after lock and late outcomes preserve the review but flag missing evidence',()=>{
 const p=ledger();p.candidate.registeredAt='2024-01-15T00:00:00.001Z';
 p.attempts[0].evidence.warning.observations[2].availableAt=p.candidate.registeredAt;
 const a=run(p).attempts[0];assert.equal(a.timing.registeredByLock,false);assert.equal(a.timing.developmentKnown,1);
 assert.equal(a.timingChecksPassed,false);assert.equal(a.development.n,2);
});

test('weak holdout signals retain directional evidence and sample holds together',()=>{
 const p=ledger(),e=p.attempts[0].evidence;
 e.warning.issues[2].probability=.9;e.warning.issues[7].probability=.9;
 const a=run(p).attempts[0],rate=a.effects.find(x=>x.key==='falsePositiveRateChange');
 assert.equal(rate.direction,'worse');assert.equal(rate.reversal,true);
 assert.deepEqual(a.reasons,['development-small','holdout-small']);
 assert.equal(a.outcome,'insufficient');
 e.ablation.evidence.pop();
 const b=run(p).attempts[0];assert.ok(b.reasons.includes('holdout-missing'));
 assert.ok(b.reasons.includes('undefined-metric'));
 assert.equal(b.effects.find(x=>x.key===rate.key).direction,'unknown');
});
test('reused windows retain the earliest attempt and all overlapping observation dates',()=>{
 const p=secondReview(),third=structuredClone(p.attempts[1]);
 third.id='third';third.reviewedAt='2024-02-05T00:00:00Z';p.attempts.push(third);
 p.history.push(event(3,'review',{attemptId:'third',recordedAt:'2024-02-06T00:00:00Z'}));
 const x=run(p);const last=x.attempts[2];
 assert.equal(last.timing.reuse.length,2);assert.ok(last.reasons.includes('reuse'));
 assert.equal(last.timing.reuse[0].matches.length,5);
 assert.deepEqual(last.timing.reuse[0].matches[0],{date:'2024-01-17',attemptId:'attempt',anchor:'2024-01-16',split:'holdout'});
 assert.equal(x.modelEligible,false);
});
test('first exposure MAE is absent for all repeats and cannot unlock adoption',()=>{
 const [a,b]=run(secondReview()).attempts;
 assert.deepEqual(a.timing.untouched,{n:2,events:a.holdout.eventCount,maeImprovement:5.5});
 assert.deepEqual(b.timing.untouched,{n:0,events:0,maeImprovement:null});
 assert.equal(b.outcome,'insufficient');
});
test('only previously included windows count as exposed',()=>{
 const p=secondReview();p.attempts[0].evidence.ablation.evidence.pop();
 const [a,b]=run(p).attempts;
 assert.equal(a.holdout.n,1);
 assert.equal(b.timing.untouched.n,1);
 assert.equal(b.timing.untouched.maeImprovement,11-a.holdout.maeImprovement);
 assert.ok(b.reasons.includes('reuse'));
});
test('first-use effects reproduce the full fresh cohort and omit repeated or missing classes',()=>{
 const p=secondReview(),[a,b]=run(p).attempts;
 const f=a.timing.firstUseEffects;
 for(const key of ['directionRateImprovement','brierImprovement','recallChange']){
  assert.ok(Math.abs(f[key]-a.holdout[key])<1e-12);
 }
 assert.equal(f.falsePositiveRateReduction,-a.holdout.falsePositiveRateChange||0);
 assert.ok(Object.values(b.timing.firstUseEffects).every(x=>x===null));
 p.attempts[0].evidence.ablation.evidence.pop();
 const partial=run(p).attempts[1];
 assert.equal(partial.timing.untouched.n,1);
 const {recallChange,falsePositiveRateReduction}=partial.timing.firstUseEffects;
 assert.equal(recallChange===null,partial.timing.untouched.events===0);
 assert.equal(falsePositiveRateReduction===null,partial.timing.untouched.events===1);
 assert.equal(partial.outcome,'insufficient');
});
test('an omitted signal cannot turn a known non-event into a new outcome',()=>{
 const p=secondReview();p.attempts[0].evidence.ablation.evidence=[];
 const [a,b]=run(p).attempts;
 assert.equal(a.holdout.n,0);
 assert.equal(b.timing.reuse.length,0);
 assert.equal(b.timing.untouched.n,2);
 assert.deepEqual(b.timing.noPriorOutcome,{n:0,events:0});
 assert.deepEqual(b.timing.priorOutcomes.map(x=>x.anchor),['2024-01-16','2024-01-23']);
 assert.equal(b.timing.priorOutcomes[1].matches.length,5);
 assert.equal(b.timingChecksPassed,false);
 assert.ok(b.reasons.includes('previously-known-outcome'));
 assert.equal(b.outcome,'insufficient');
});
test('missing outcome does not create exposure, and different indices stay separate',()=>{
 const p=secondReview();p.attempts[0].evidence.warning.observations.pop();
 const b=run(p).attempts[1];
 assert.deepEqual(b.timing.noPriorOutcome,{n:1,events:0});
 assert.deepEqual(b.timing.priorOutcomes,[]);
 const q=secondReview();q.attempts[0].evidence.ablation.evidence.pop();
 const e=q.attempts[1].evidence;e.warning.plan.ticker='SPX';
 for(const r of [...e.forecast.forecasts,...e.forecast.observations])r.ticker='SPX';
 assert.deepEqual(run(q).attempts[1].timing.noPriorOutcome,{n:2,events:1});
});
test('known excluded and scored exposures are not subtracted twice',()=>{
 const p=secondReview(),third=structuredClone(p.attempts[1]);
 p.attempts[0].evidence.ablation.evidence.pop();
 third.id='third';third.reviewedAt='2024-02-05T00:00:00Z';p.attempts.push(third);
 p.history.push(event(3,'review',{attemptId:'third',recordedAt:'2024-02-06T00:00:00Z'}));
 const b=run(p).attempts[2];
 assert.equal(b.timing.reuse.length,2);assert.equal(b.timing.priorOutcomes.length,1);
 assert.equal(b.timing.noPriorOutcome.n,0);
 assert.equal(b.timing.priorOutcomes[0].matches[0].attemptId,'attempt');
});

import {compareAdoptionLedgers} from '../src/analysis/phase2-research-adoption-ledger.mjs';
const continuity=(a,b)=>compareAdoptionLedgers(a,b,{consent:true,asOf:'2024-03-01T00:00:00Z'});
test('23-218 only appended attempts and history can extend a local ledger',()=>{
 const a=ledger(),b=secondReview(),snapshot=JSON.stringify(b);
 const x=continuity(a,b);
 assert.equal(x.status,'extended');
 assert.equal(x.attempts.extra,1);assert.equal(x.history.extra,1);
 assert.equal(x.modelPromotionAllowed,false);assert.equal(x.historyImmutableVerified,false);
 assert.equal(x.approvalGranted,false);assert.equal(x.actualEffectiveDate,null);
 assert.equal(JSON.stringify(b),snapshot);
 assert.equal(continuity(b,a).attempts.missing,1);
 assert.equal(continuity(b,a).status,'modified');
 const c=ledger();c.history.push(event(2,'retain-research'));
 assert.equal(continuity(a,c).status,'extended');
});
test('23-218 changed evidence or reason matters even when metrics are identical',()=>{
 const a=ledger(),b=ledger();
 b.candidate=Object.fromEntries(Object.entries(b.candidate).reverse());
 assert.equal(continuity(a,b).status,'same');
 b.attempts[0].evidence.design.designHash=j;
 b.history[0].reason='replaced';
 const x=continuity(a,b);assert.equal(x.status,'modified');
 assert.deepEqual(x.attempts.changed,[{position:1,fields:['evidence']}]);
 assert.deepEqual(x.history.changed,[{position:1,fields:['reason']}]);
});
test('23-84 changed baseline or hypothesis and backdated extension cannot claim continuity',()=>{
 const a=ledger(),b=secondReview();
 b.attempts[1].reviewedAt=a.history[0].recordedAt;
 assert.equal(continuity(a,b).status,'backdated');
 b.registry.weightsHash=j;b.candidate.hypothesis='changed';
 const x=continuity(a,b);
 assert.equal(x.status,'different-context');assert.deepEqual(x.changes.registry,['weightsHash']);
 assert.deepEqual(x.changes.candidate,['hypothesis']);assert.equal(x.history,undefined);
 assert.throws(()=>compareAdoptionLedgers(a,b,{consent:false,asOf:'2024-03-01T00:00:00Z'}));
 for(const target of [a,b]){
  target.approvalGranted=true;assert.throws(()=>continuity(a,b));delete target.approvalGranted;
 }
});

test('23-84 a delayed issue on either side keeps descriptive metrics but blocks timing readiness',()=>{
 const p=ledger(),e=p.attempts[0].evidence;
 e.warning.plan.mode='declared-issued';
 for(const f of e.forecast.forecasts)f.mode='declared-issued';
 const before=run(p).attempts[0];
 assert.equal(before.timingChecksPassed,true);
 assert.equal(before.atIssue[1].maeImprovement,before.holdout.maeImprovement);
 e.forecast.forecasts[4].recordedAt='2024-01-16T22:00:00.001Z';
 const a=run(p).attempts[0];
 assert.equal(a.holdout.n,2);assert.equal(a.atIssue[1].n,1);
 assert.equal(a.atIssue[1].recallChange,null);assert.equal(a.atIssue[1].maeImprovement,0);
 assert.equal(a.timingChecksPassed,false);assert.ok(a.reasons.includes('delayed-record'));
 e.warning.issues[7].recordedAt='2024-01-23T22:00:01Z';
 const b=run(p).attempts[0];
 assert.equal(b.atIssue[1].n,0);assert.equal(b.atIssue[1].maeImprovement,null);
 assert.equal(b.atIssue[1].brierImprovement,null);assert.equal(b.atIssue[0].n,2);
 assert.deepEqual(b.timing.delayed.map(x=>x.anchor),['2024-01-16','2024-01-23']);
 assert.equal(b.outcome,'insufficient');
});
test('23-218 historical simulations do not populate the issued subset',()=>{
 const a=run().attempts[0];assert.deepEqual(a.timing.delayed,[]);
 assert.ok(a.atIssue.every(s=>s.n===0&&s.directionRateImprovement===null));
});

test('23-84 an observed crossing in a partial path is not a fresh outcome, even with a missing earlier close',()=>{
 for(const missing of ['2024-01-17','2024-01-21']){
  const p=secondReview(),w=p.attempts[0].evidence.warning;
  w.observations=w.observations.filter(o=>o.date!==missing);
  const [a,b]=run(p).attempts;
  assert.equal(a.holdout.n,1);
  assert.deepEqual(b.timing.noPriorOutcome,{n:0,events:0});
  const [{matches}]=b.timing.priorOutcomes;
  assert.equal(matches.length,4);
  assert.ok(matches.every(m=>m.partial&&m.date!==missing));
  assert.ok(b.reasons.includes('previously-known-outcome'));
  assert.equal(b.timingChecksPassed,false);
 }
});
test('23-84 incomplete path with no recorded crossing does not establish a negative outcome',()=>{
 const p=secondReview(),w=p.attempts[0].evidence.warning;
 w.observations=w.observations.filter(o=>o.date<'2024-01-18'||o.date>'2024-01-21');
 const b=run(p).attempts[1];
 assert.deepEqual(b.timing.priorOutcomes,[]);
 assert.deepEqual(b.timing.noPriorOutcome,{n:1,events:1});
});
