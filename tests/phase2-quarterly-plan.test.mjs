import "./phase2-plan-comparison.test.mjs";
import test from 'node:test';import assert from 'node:assert/strict';
import {PLAN_FORMAT,REVIEW_FORMAT,planPeriod,validateQuarterPlan,reviewQuarterPlan,publicDiscussionTopics,regimeResearchQuestions} from '../src/analysis/phase2-quarterly-plan.mjs';
const p={format:PLAN_FORMAT,id:'synthetic-quarter',version:1,recordedAt:'2023-12-31T00:00:00Z',ticker:'NDX',start:'2024-01-01',months:3,regime:'unknown',researchRef:null,environment:'synthetic private environment',vulnerability:'private concentration',alternatives:['hold','dip-staged'],conditions:{earnings:'earnings test',liquidity:'liquidity test',credit:'credit test'},budgetKrw:1000,goalPct:5,lossLimitPct:30,steps:[{date:'2024-01-10',instrument:'DEMO',quantity:2,budgetKrw:300,condition:'prior evidence'},{date:'2024-02-10',instrument:'DEMO',quantity:3,budgetKrw:400,condition:'review again'}]};
const r={format:REVIEW_FORMAT,planId:p.id,planVersion:1,reviewedAt:'2024-04-01T00:00:00Z',returnPct:6,maxDrawdownPct:-32,conditions:{earnings:{status:'met',evidence:'declared source'},liquidity:{status:'unknown',evidence:null},credit:{status:'not-met',evidence:'declared counterevidence'}},executions:[{quantity:1,spentKrw:150},null]};
const opt={consent:true,asOf:'2024-05-01T00:00:00Z'};
test('calendar periods, ordered private steps, budget and target quantities',()=>{assert.equal(planPeriod('2024-02-01',1).end,'2024-02-29');assert.equal(planPeriod('2024-10-01',3).end,'2024-12-31');assert.throws(()=>planPeriod('2024-02-01',3));const v=validateQuarterPlan(p,opt);assert.equal(v.plannedBudgetKrw,700);assert.equal(v.unallocatedBudgetKrw,300);assert.deepEqual(v.targets,[{instrument:'DEMO',additionalQuantity:5}]);assert.equal(v.privateOnly,true);assert.equal(v.actualRiskLinked,false);assert.equal(v.actualOrders,false);assert.notEqual(v.plan,p);
 assert.throws(()=>validateQuarterPlan({...p,budgetKrw:699},opt));assert.throws(()=>validateQuarterPlan({...p,steps:[...p.steps].reverse()},opt));assert.throws(()=>validateQuarterPlan({...p,recordedAt:'2024-02-01T00:00:00Z'},opt));assert.throws(()=>validateQuarterPlan({...p,account:'private'},opt));assert.throws(()=>validateQuarterPlan(p,{...opt,consent:false}));});
test('post-period review, declared identity, missing not zero',()=>{const v=reviewQuarterPlan(p,r,opt);assert.equal(v.goalMet,true);assert.equal(v.lossLimitExceeded,true);assert.equal(v.steps[0].quantityDifference,-1);assert.equal(v.steps[0].budgetDifferenceKrw,-150);assert.equal(v.steps[1].quantityDifference,null);assert.equal(v.actualPerformanceVerified,false);assert.equal(v.immutableArchive,false);assert.throws(()=>reviewQuarterPlan(p,{...r,planVersion:2},opt));assert.throws(()=>reviewQuarterPlan(p,{...r,reviewedAt:'2024-03-31T23:59:59Z'},opt));assert.throws(()=>reviewQuarterPlan(p,r,{...opt,asOf:'2024-03-31T00:00:00Z'}));assert.throws(()=>reviewQuarterPlan(p,{...r,conditions:{...r.conditions,credit:{status:'met',evidence:null}}},opt));const u=reviewQuarterPlan(p,{...r,returnPct:null,maxDrawdownPct:null},opt);assert.equal(u.goalMet,null);assert.equal(u.lossLimitExceeded,null);});
test('fixed general discussion questions never include private plan fields',()=>{const a=publicDiscussionTopics(),b=publicDiscussionTopics(p);assert.equal(a.length,7);assert.deepEqual(a,b);assert.ok(!JSON.stringify(a).includes('private'));assert.ok(!JSON.stringify(a).includes(p.id));});

test('declared hypotheses have distinct seven-topic prompts, unknown stays generic',()=>{assert.deepEqual(regimeResearchQuestions('unknown'),publicDiscussionTopics());for(const k of ['tightening','easing','mixed']){const a=regimeResearchQuestions(k);assert.equal(a.length,7);assert.notDeepEqual(a,publicDiscussionTopics());assert.deepEqual(a.map(x=>x.id),publicDiscussionTopics().map(x=>x.id));}assert.notDeepEqual(regimeResearchQuestions('easing'),regimeResearchQuestions('tightening'));assert.throws(()=>regimeResearchQuestions('actual-risk'));});

test('886 period summary distinguishes missing from explicit zero and does not mix instruments',()=>{
 const a=reviewQuarterPlan(p,r,opt).executionSummary;assert.equal(a.reportedCount,1);assert.equal(a.unknownCount,1);assert.equal(a.spentKnownKrw,150);assert.equal(a.totalSpentKrw,null);assert.equal(a.remainingPeriodBudgetKrw,null);assert.deepEqual(a.targets,[{instrument:'DEMO',plannedQuantity:5,reportedCount:1,unknownCount:1,knownQuantity:1,totalQuantity:null,quantityDifference:null}]);
 const b=reviewQuarterPlan(p,{...r,executions:[{quantity:1,spentKrw:150},{quantity:0,spentKrw:0}]},opt).executionSummary;assert.equal(b.complete,true);assert.equal(b.totalSpentKrw,150);assert.equal(b.planBudgetDifferenceKrw,-550);assert.equal(b.remainingPeriodBudgetKrw,850);assert.equal(b.targets[0].quantityDifference,-4);
 const mixed={...p,steps:[p.steps[0],{...p.steps[1],instrument:'OTHER'}]},c=reviewQuarterPlan(mixed,{...r,executions:[{quantity:1,spentKrw:1100},null]},opt).executionSummary;assert.equal(c.knownAlreadyExceedsPeriodBudget,true);assert.equal(c.remainingPeriodBudgetKrw,null);assert.equal(c.targets[0].quantityDifference,-1);assert.equal(c.targets[1].quantityDifference,null);
 const z=reviewQuarterPlan({...p,steps:[]},{...r,executions:[]},opt).executionSummary;assert.equal(z.complete,true);assert.equal(z.totalSpentKrw,0);assert.equal(z.remainingPeriodBudgetKrw,1000);
});

test('offsetting allocations stay visible across instruments on the same planned day',()=>{
 const plan={...p,steps:[p.steps[0],{...p.steps[1],instrument:'OTHER',date:p.steps[0].date}]};
 const x=reviewQuarterPlan(plan,{...r,executions:[{quantity:1,spentKrw:420},{quantity:1,spentKrw:280}]},opt).executionSummary;
 assert.equal(x.planBudgetDifferenceKrw,0);
 assert.deepEqual(x.byInstrument.map(g=>g.differenceKrw),[120,-120]);
 assert.deepEqual(x.byPlannedDate,[{date:'2024-01-10',allocatedKrw:700,knownKrw:700,unknownCount:0,differenceKrw:0,minimumExcessKrw:0}]);
});
test('partial instrument overrun is a lower bound and a missing date is not zero',()=>{
 const x=reviewQuarterPlan(p,{...r,executions:[{quantity:1,spentKrw:701},null]},opt).executionSummary;
 assert.equal(x.byInstrument[0].minimumExcessKrw,1);
 assert.equal(x.byInstrument[0].differenceKrw,null);
 assert.deepEqual(x.byPlannedDate.map(g=>g.differenceKrw),[401,null]);
 assert.equal(x.knownAlreadyExceedsPeriodBudget,false);
});
test('zero spending and no schedule remain distinct',()=>{
 const zero={quantity:0,spentKrw:0};
 const x=reviewQuarterPlan(p,{...r,executions:[zero,zero]},opt).executionSummary;
 assert.equal(x.byInstrument[0].differenceKrw,-700);
 assert.deepEqual(reviewQuarterPlan({...p,steps:[]},{...r,executions:[]},opt).executionSummary.byInstrument,[]);
});
