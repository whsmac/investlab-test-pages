import test from 'node:test';import assert from 'node:assert/strict';
import {PLAN_FORMAT,REVIEW_FORMAT,planPeriod,validateQuarterPlan,reviewQuarterPlan,publicDiscussionTopics,regimeResearchQuestions} from '../src/analysis/phase2-quarterly-plan.mjs';
const p={format:PLAN_FORMAT,id:'synthetic-quarter',version:1,recordedAt:'2023-12-31T00:00:00Z',ticker:'NDX',start:'2024-01-01',months:3,regime:'unknown',researchRef:null,environment:'synthetic private environment',vulnerability:'private concentration',alternatives:['hold','dip-staged'],conditions:{earnings:'earnings test',liquidity:'liquidity test',credit:'credit test'},budgetKrw:1000,goalPct:5,lossLimitPct:30,steps:[{date:'2024-01-10',instrument:'DEMO',quantity:2,budgetKrw:300,condition:'prior evidence'},{date:'2024-02-10',instrument:'DEMO',quantity:3,budgetKrw:400,condition:'review again'}]};
const r={format:REVIEW_FORMAT,planId:p.id,planVersion:1,reviewedAt:'2024-04-01T00:00:00Z',returnPct:6,maxDrawdownPct:-32,conditions:{earnings:{status:'met',evidence:'declared source'},liquidity:{status:'unknown',evidence:null},credit:{status:'not-met',evidence:'declared counterevidence'}},executions:[{quantity:1,spentKrw:150},null]};
import {compareEarlierPlan,compareNextPlan} from '../src/analysis/phase2-plan-comparison.mjs';
const opts={consent:true,asOf:'2025-02-01T00:00:00Z'};
const revision={...p,version:3,recordedAt:'2024-01-02T00:00:00Z',alternatives:['hold','risk-cash'],
 conditions:{...p.conditions,credit:'changed'},steps:p.steps.map(s=>({...s,condition:'updated'}))};
const next={...p,id:'next',start:'2024-04-01',recordedAt:'2024-04-02T00:00:00Z',steps:[]};
test('earlier comparison exposes gaps, condition-only step changes and stable quantities',()=>{
 const x=compareEarlierPlan(revision,p,opts);
 assert.equal(x.skippedVersions,1);assert.deepEqual(x.added,['risk-cash']);assert.deepEqual(x.removed,['dip-staged']);
 assert.equal(x.stepsChanged,true);assert.equal(x.targets[0].changed,false);
 assert.deepEqual(x.conditions.map(z=>z.changed),[false,false,true]);
});
test('earlier revision requires consent, same identity, earlier version and timestamp',()=>{
 for(const q of [{id:'other'},{ticker:'SPX'},{version:3},{recordedAt:revision.recordedAt},{months:1,steps:[]}]){
  assert.throws(()=>compareEarlierPlan(revision,{...p,...q},opts));
 }
 assert.throws(()=>compareEarlierPlan(revision,p,{...opts,consent:false}));
});
test('only strictly earlier review can supply outcomes, even when offsets differ',()=>{
 for(const reviewedAt of ['2024-04-02T09:00:00+09:00','2024-04-03T00:00:00Z']){
  const x=compareNextPlan(p,{...r,reviewedAt},next,opts);
  assert.equal(x.reviewedEarlier,false);assert.ok(x.conditions.every(c=>c.status===null));
  assert.equal(x.targets[0].previousMissing,null);assert.equal(x.previousSpent,null);
 }
});
test('partial executions cannot supply a total, explicit zero survives',()=>{
 const x=compareNextPlan(p,r,next,opts);
 assert.equal(x.previousSpent,null);assert.equal(x.targets[0].previousTotal,null);
 assert.equal(x.targets[0].previousMissing,1);assert.equal(x.targets[0].after,0);
 assert.deepEqual(x.conditions.map(c=>c.status),['met','unknown','not-met']);
 const z=compareNextPlan(p,{...r,executions:p.steps.map(()=>({quantity:0,spentKrw:0}))},next,opts);
 assert.equal(z.previousSpent,0);assert.equal(z.targets[0].previousTotal,0);
 assert.equal(z.previousBudgetRemaining,1000);assert.equal(z.next.budgetKrw,1000);
});
test('reject skipped period, changed scope, duplicate identity and mismatched review',()=>{
 for(const q of [{start:'2024-07-01'},{ticker:'SPX'},{months:1},{id:p.id},{recordedAt:p.recordedAt}]){
  assert.throws(()=>compareNextPlan(p,r,{...next,...q},opts));
 }
 assert.throws(()=>compareNextPlan(p,{...r,planVersion:2},next,opts));
});
test('monthly and quarterly year boundary',()=>{
 for(const months of [1,3]){
  const q={...p,months,start:months===1?'2024-12-01':'2024-10-01',steps:[]};
  const y=compareNextPlan(q,{...r,executions:[],reviewedAt:'2025-01-01T00:00:00Z'},{...next,months,start:'2025-01-01',recordedAt:'2025-01-02T00:00:00Z'},opts);
  assert.equal(y.reviewedEarlier,true);
 }
});
test('instrument funding and target gaps compare to previous plan only, even after removal',()=>{
 const full={...r,executions:[r.executions[0],{quantity:0,spentKrw:0}]};
 const x=compareNextPlan(p,full,next,opts).targets[0];
 assert.deepEqual(x.allocation,{before:700,after:0,changed:true});
 assert.equal(x.spentGap,-550);assert.equal(x.quantityGap,-4);
 const partial=compareNextPlan(p,{...r,executions:[{quantity:6,spentKrw:702},null]},next,opts).targets[0];
 assert.equal(partial.knownSpent,702);assert.equal(partial.exceeded,true);
 assert.equal(partial.spentGap,null);assert.equal(partial.quantityGap,null);
});
test('only affected instrument is incomplete and no late review leaks into next plan',()=>{
 const q={...p,steps:[p.steps[0],{...p.steps[1],instrument:'B'}]};
 const [a,b]=compareNextPlan(q,r,next,opts).targets;
 assert.equal(a.spentGap,-150);assert.equal(b.spentGap,null);
 assert.equal(b.knownSpent,null);assert.equal(b.knownQuantity,null);
 const late=compareNextPlan(q,r,{...next,recordedAt:r.reviewedAt},opts);
 assert.ok(late.targets.every(t=>t.knownSpent===null&&t.exceeded===null&&t.knownQuantity===null));
 const revisionOnly=compareEarlierPlan(revision,p,opts);
 assert.equal(revisionOnly.targets[0].allocation.changed,false);
});
test('a simultaneous miss can mask both individual reversals',()=>{
 const f=compareNextPlan(p,r,{...next,goalPct:7,lossLimitPct:32},opts).priorFit;
 assert.deepEqual([f.before.gainRoom,f.before.lossRoom,f.after.gainRoom,f.after.lossRoom],[1,-2,-1,0]);
 assert.deepEqual([f.goalChanged,f.lossChanged,f.bothChanged],[true,true,false]);
});
test('equality qualifies, missing performance remains unknown, zero is reported',()=>{
 const q={...next,goalPct:6,lossLimitPct:32};
 assert.equal(compareNextPlan(p,r,q,opts).priorFit.after.both,true);
 const f=compareNextPlan(p,{...r,returnPct:null},q,opts).priorFit;
 assert.deepEqual([f.goalChanged,f.lossChanged,f.bothChanged,f.after.both],[null,true,null,null]);
 const z=compareNextPlan(p,{...r,returnPct:0,maxDrawdownPct:0},{...next,goalPct:0,lossLimitPct:0},opts).priorFit;
 assert.equal(z.after.both,true);
});
test('review at same absolute time or later cannot expose performance margins',()=>{
 for(const reviewedAt of ['2024-04-02T09:00:00+09:00','2024-04-02T00:00:01Z']){
  assert.equal(compareNextPlan(p,{...r,reviewedAt},next,opts).priorFit,null);
 }
});

test('plan dates distinguish exact UTC opening, earlier and intraperiod declarations',()=>{
 const open={...revision,recordedAt:'2024-01-01T09:00:00+09:00'};
 assert.deepEqual(compareEarlierPlan(open,p,opts).timing,{left:'before',right:'at-start'});
 assert.equal(compareEarlierPlan({...open,recordedAt:'2024-01-01T09:00:00.001+09:00'},p,opts).timing.right,'during');
});
test('review evidence follows only the old condition and stays hidden on ties and later reviews',()=>{
 const changed={...next,conditions:{...next.conditions,earnings:'new criterion'}};
 const x=compareNextPlan(p,r,changed,opts);
 assert.equal(x.conditions[0].evidence,'declared source');
 assert.equal(x.conditions[0].changed,true);
 assert.equal(x.reviewOrder,'before');assert.equal(x.reviewedAt,r.reviewedAt);
 for(const [reviewedAt,order] of [['2024-04-02T09:00:00+09:00','simultaneous'],['2024-04-02T00:00:00.001Z','after']]){
  const y=compareNextPlan(p,{...r,reviewedAt},changed,opts);
  assert.equal(y.reviewOrder,order);assert.equal(y.reviewedAt,null);
  assert.ok(y.conditions.every(c=>c.status===null&&c.evidence===null));
  assert.ok(!JSON.stringify(y).includes('declared source'));
 }
});

test('same final budget can mask earlier or later deployment, and ties use the first date',()=>{
 const later=structuredClone(revision);later.steps[0].date='2024-01-20';
 const x=compareEarlierPlan(later,p,opts).schedule;
 assert.deepEqual(x.peak,{date:'2024-01-10',delta:-300});
 assert.deepEqual(x.rows.map(a=>a.delta),[-300,0,0]);
 assert.deepEqual(x.rows.at(-1).changes,[]);
 const earlier={...p,steps:later.steps};
 assert.equal(compareEarlierPlan(revision,earlier,opts).schedule.peak.delta,300);
 const tied={...revision,steps:[{...p.steps[0],budgetKrw:600},{...p.steps[1],budgetKrw:400}]};
 assert.equal(compareEarlierPlan(tied,p,opts).schedule.peak.date,'2024-01-10');
});
test('group same-day splits by instrument and preserve offsetting replacements',()=>{
 const a=p.steps[0];
 const split={...revision,steps:[{...a,quantity:1,budgetKrw:150},{...a,quantity:1,budgetKrw:150},p.steps[1]]};
 const same=compareEarlierPlan(split,p,opts).schedule;
 assert.equal(same.peak,null);assert.deepEqual(same.rows[0].changes,[]);
 split.steps[1].instrument='OTHER';
 const mixed=compareEarlierPlan(split,p,opts).schedule;
 assert.equal(mixed.peak,null);
 assert.deepEqual(mixed.rows[0].changes.map(x=>[x.instrument,x.quantity.before,x.quantity.after]),[['DEMO',2,1],['OTHER',0,1]]);
 assert.equal(compareNextPlan(p,r,next,opts).schedule,undefined);
});
import {comparePeriodReviews} from '../src/analysis/phase2-plan-comparison.mjs';
const later={...r,planId:next.id,reviewedAt:'2024-07-01T00:00:00Z',executions:[],returnPct:0,maxDrawdownPct:-30,
 conditions:{earnings:r.conditions.credit,liquidity:r.conditions.earnings,credit:{status:'unknown',evidence:'pending'}}};
test('compare separate reviewed periods with the next plan thresholds and no inherited decisions',()=>{
 const x=comparePeriodReviews(p,r,next,later,opts);
 assert.deepEqual(x.conditions.map(c=>c.transition),['reversed','resolved','unconfirmed']);
 assert.equal(x.conditions[2].nextEvidence,'pending');
 assert.deepEqual([x.returnGap,x.drawdownRelief,x.laterGoal,x.laterBreach],[-6,2,false,false]);
});
test('a changed condition cannot reverse, missing performance never becomes zero',()=>{
 const n={...next,conditions:{...next.conditions,earnings:'new test'}};
 const x=comparePeriodReviews(p,r,n,{...later,conditions:r.conditions,returnPct:null,maxDrawdownPct:null},opts);
 assert.deepEqual(x.conditions.map(c=>c.transition),['reworded','unresolved','same']);
 assert.deepEqual([x.returnGap,x.drawdownRelief,x.laterGoal,x.laterBreach],[null,null,null,null]);
});
test('both identities and publication boundaries are mandatory',()=>{
 for(const changes of [{planId:p.id},{planVersion:2},{reviewedAt:'2024-06-30T23:59:59Z'},{reviewedAt:'2026-01-01T00:00:00Z'}])
  assert.throws(()=>comparePeriodReviews(p,r,next,{...later,...changes},opts));
 assert.throws(()=>comparePeriodReviews(p,r,{...next,recordedAt:r.reviewedAt},later,opts));
 assert.throws(()=>comparePeriodReviews(p,r,next,later,{...opts,consent:false}));
});

const repeated={...next,steps:[{...p.steps[0],date:'2024-04-05',quantity:4,budgetKrw:600}]};
const done={...later,executions:[{quantity:3,spentKrw:550}]};
test('different step counts compare own targets separately from execution changes',()=>{
 const prior={...r,executions:[r.executions[0],{quantity:3,spentKrw:450}]};
 const [x]=comparePeriodReviews(p,prior,repeated,done,opts).executions;
 assert.deepEqual([x.quantityChange,x.spendingChange,x.quantityGapChange,x.spendingGapChange],[-1,-50,0,50]);
 assert.equal(x.before.rows[1].condition,'review again');
 assert.equal(x.after.rows.length,1);
});
test('partial amounts can prove minimum excess but not a final gap or change',()=>{
 const prior={...r,executions:[{quantity:6,spentKrw:750},null]};
 const [x]=comparePeriodReviews(p,prior,repeated,done,opts).executions;
 assert.deepEqual([x.before.excessQuantity,x.before.excessSpent,x.before.quantityGap,x.spendingChange],[1,50,null,null]);
 assert.equal(x.after.spentGap,-50);
});
test('absent, entirely unknown and explicit zero are separate states',()=>{
 const previous={...r,executions:[null,null]};
 const n={...repeated,steps:[{...repeated.steps[0],instrument:'OTHER'}]};
 const [a,b]=comparePeriodReviews(p,previous,n,{...later,executions:[{quantity:0,spentKrw:0}]},opts).executions;
 assert.equal(a.before.knownSpent,null);assert.equal(a.after,null);
 assert.equal(b.before,null);assert.equal(b.after.knownQuantity,0);
 assert.equal(b.after.spentGap,-600);assert.equal(b.quantityChange,null);
});
test('a missing result in one instrument does not suppress another instrument',()=>{
 const initial={...p,steps:[p.steps[0],{...p.steps[1],instrument:'OTHER'}]};
 const [a,b]=comparePeriodReviews(initial,r,repeated,done,opts).executions;
 assert.equal(a.quantityChange,2);assert.equal(a.spendingChange,400);
 assert.equal(b.before.knownQuantity,null);assert.equal(b.quantityChange,null);
});

import {LINKED_PLAN_FORMAT,linkedStepReview} from '../src/analysis/phase2-quarterly-plan.mjs';
const linked={...p,format:LINKED_PLAN_FORMAT,
 views:{personal:{strategy:'hold',note:'private'},discussion:null,ai:{strategy:'dip-staged',note:'external'}},
 steps:p.steps.map((s,i)=>({...s,links:i?['liquidity']:['earnings','credit'],decline:i?null:'reconsider',openingQuantity:i?null:10}))};
test('linked plan keeps per-period decisions, cumulative targets and unknown execution distinct',()=>{
 const validated=validateQuarterPlan(JSON.parse(JSON.stringify(linked)),opts);
 assert.deepEqual(validated.plan,linked);
 const rows=linkedStepReview(reviewQuarterPlan(linked,r,opts));
 assert.deepEqual(rows.map(x=>x.target),[12,15]);
 assert.deepEqual(rows[0].links.map(x=>x.status),['met','not-met']);
 assert.equal(rows[1].links[0].status,'unknown');
 assert.equal(rows[1].execution,null);
 assert.equal(linkedStepReview(validated)[0].links[0].status,null);
 assert.deepEqual(linkedStepReview(validateQuarterPlan(p,opts)),[]);
 assert.deepEqual(publicDiscussionTopics(linked),publicDiscussionTopics());
});
test('no assumed starting position, explicit zero and separate holdings',()=>{
 const q=structuredClone(linked);
 q.steps[0].openingQuantity=0;q.steps[1].instrument='SECOND';
 assert.deepEqual(linkedStepReview(validateQuarterPlan(q,opts)).map(x=>x.target),[2,null]);
});
test('reject unselected strategies, malformed links, conflicting balances and V1 extensions',()=>{
 for(const edit of [x=>x.views.ai.strategy='risk-cash',x=>x.views.personal.note='',x=>x.views.userId='bad',
  x=>x.steps[1].openingQuantity=0,x=>x.steps[0].links=['credit','credit'],x=>x.steps[1].links=['other'],
  x=>x.steps[1].openingQuantity=-1,x=>x.format=PLAN_FORMAT]){
  const q=structuredClone(linked);edit(q);assert.throws(()=>validateQuarterPlan(q,opts));
 }
});
test('same-period revisions distinguish a link or rationale edit from a reorder',()=>{
 const q=structuredClone(linked);q.version=2;q.recordedAt='2024-01-01T00:00:00Z';
 q.steps[0].links.reverse();
 assert.equal(compareEarlierPlan(q,linked,opts).stepsChanged,false);
 q.steps[0].links.pop();q.views.ai.note='changed';
 const result=compareEarlierPlan(q,linked,opts);
 assert.equal(result.stepsChanged,true);assert.deepEqual(result.viewChanges,['ai']);
});
