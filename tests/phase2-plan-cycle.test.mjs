import test from 'node:test';import assert from 'node:assert/strict';
import {PLAN_FORMAT,REVIEW_FORMAT,planPeriod,validateQuarterPlan,reviewQuarterPlan,publicDiscussionTopics,regimeResearchQuestions} from '../src/analysis/phase2-quarterly-plan.mjs';
const p={format:PLAN_FORMAT,id:'synthetic-quarter',version:1,recordedAt:'2023-12-31T00:00:00Z',ticker:'NDX',start:'2024-01-01',months:3,regime:'unknown',researchRef:null,environment:'synthetic private environment',vulnerability:'private concentration',alternatives:['hold','dip-staged'],conditions:{earnings:'earnings test',liquidity:'liquidity test',credit:'credit test'},budgetKrw:1000,goalPct:5,lossLimitPct:30,steps:[{date:'2024-01-10',instrument:'DEMO',quantity:2,budgetKrw:300,condition:'prior evidence'},{date:'2024-02-10',instrument:'DEMO',quantity:3,budgetKrw:400,condition:'review again'}]};
import {planCycleReview} from '../src/ui/phase2-plan-cycle.mjs';
import {reviewRegimeHistory,REGIME_STRATEGY_TOPICS} from '../src/analysis/phase2-regime-review.mjs';
const v=validateQuarterPlan(p,{consent:true,asOf:'2024-05-01T00:00:00Z'});
const rec={id:'before',ticker:'NDX',asOf:p.recordedAt,methodVersion:'sample',candidate:'growth',riskScore:30,evidence:[]};
const after={...rec,id:'after',asOf:'2024-01-01T00:00:00Z',candidate:'recession'};
const review=reviewRegimeHistory([rec,after],{ticker:'NDX',asOf:after.asOf,methodVersion:'sample'});
test('seven independent research lenses keep the plan-time record and chosen alternatives',()=>{
 const before=JSON.stringify(v);
 const results=REGIME_STRATEGY_TOPICS.map(t=>planCycleReview(v,t.id,review,true));
 assert.equal(new Set(results.map(r=>r.question)).size,7);
 assert.ok(results.every(r=>r.assessment.label==='성장'&&r.assessment.date===p.recordedAt));
 assert.ok(results.every(r=>r.alternatives.join()===p.alternatives.join()));
 assert.match(results[0].context[0],/300원/);
 assert.match(results[4].context[0],/30%/);
 assert.match(results[6].context[0],/DEMO 추가 목표 2/);
 assert.equal(JSON.stringify(v),before);
});
test('missing, later, other index, no consent and unknown lens stay distinct',()=>{
 for(const x of [null,{...review,records:[after]},{...review,ticker:'SPX'}])
  assert.equal(planCycleReview(v,'overheated',x,true).assessment,null);
 assert.throws(()=>planCycleReview(v,'unknown',review,true));
 assert.throws(()=>planCycleReview(v,'growth',review,false));
});

import {periodEvidence} from '../src/ui/phase2-plan-cycle.mjs';
const report={format:REVIEW_FORMAT,planId:p.id,planVersion:1,reviewedAt:'2024-04-03T00:00:00Z',returnPct:null,maxDrawdownPct:null,executions:[null,null],conditions:Object.fromEntries(['earnings','liquidity','credit'].map(id=>[id,{status:'unknown',evidence:null}]))};
const checked=reviewQuarterPlan(p,report,{consent:true,asOf:report.reviewedAt});
const snapshot=(id,asOf,ground='earnings')=>({...rec,id,asOf,evidence:[{ground,direction:'improving',note:id,source:'fixture',publishedAt:asOf,availableAt:asOf}]});
test('plan-time inputs and UTC period evidence exclude future and intervening out-of-period records',()=>{
 const h={...review,records:[snapshot('base',p.recordedAt),snapshot('between','2023-12-31T23:59:59Z'),snapshot('jan','2024-01-01T00:00:00Z'),snapshot('late','2024-02-01T00:00:00+09:00','credit'),snapshot('mar','2024-03-31T23:59:59Z'),snapshot('future','2024-04-01T00:00:00Z')]};
 const before=JSON.stringify(h);
 const a=planCycleReview(v,'growth',h,true);
 assert.equal(a.grounds[0].input.note,'base');
 const r=periodEvidence(checked,h,true);
 assert.deepEqual(r.months.map(m=>m.count),[2,0,1]);
 assert.equal(r.months[0].grounds[0].input,null);
 assert.equal(r.months[0].grounds[2].input.note,'late');
 assert.equal(r.months[1].grounds[2].input,null);
 assert.equal(r.months[2].grounds[0].input.note,'mar');
 assert.equal(JSON.stringify(h),before);
});
test('period review respects plan version, consent, missing index and late creation',()=>{
 assert.throws(()=>periodEvidence(checked,review,false));
 assert.throws(()=>periodEvidence(v,review,true));
 assert.throws(()=>periodEvidence({...checked,review:{...report,planVersion:2}},review,true));
 assert.equal(periodEvidence(checked,{...review,ticker:'SPX'},true),null);
 const late=reviewQuarterPlan({...p,steps:p.steps.map((s,i)=>({...s,date:'2024-03-1'+i})),recordedAt:'2024-02-15T12:00:00Z'},report,{consent:true,asOf:report.reviewedAt});
 const x=periodEvidence(late,review,true);
 assert.equal(x.months[0].beforePlan,true);assert.equal(x.months[0].count,0);
 assert.equal(x.baselineAt,after.asOf);
});
test('one-month plan has no subsequent quarter records and does not infer the trigger',()=>{
 const plan={...p,months:1,steps:p.steps.slice(0,1)};
 const r=reviewQuarterPlan(plan,{...report,executions:[null]},{consent:true,asOf:report.reviewedAt});
 const data=periodEvidence(r,{...review,records:[snapshot('jan','2024-01-31T10:00:00Z'),snapshot('feb','2024-02-01T00:00:00Z')]},true);
 assert.equal(data.months.length,1);assert.equal(data.months[0].grounds[0].input.note,'jan');
 assert.equal(r.review.conditions.earnings.status,'unknown');
});
