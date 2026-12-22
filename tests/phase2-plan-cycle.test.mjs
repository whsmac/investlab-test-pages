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
