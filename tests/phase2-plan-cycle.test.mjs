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

const jan=(n,direction='improving',published=n,source='fixture')=>{
 const stamp=i=>'2024-01-'+String(i).padStart(2,'0')+'T12:00:00Z';
 const r=snapshot('day'+n,stamp(n));Object.assign(r.evidence[0],{direction,publishedAt:stamp(published),source});return r;
};
const paths=records=>periodEvidence(checked,{...review,records},true).months.map(m=>m.paths[0]);
test('monthly direction reversals survive identical first and last direction',()=>{
 const [a]=paths([jan(1),jan(3,'worsening'),jan(4,'improving',1)]);
 assert.equal(a.returned,true);assert.deepEqual(a.changes.map(c=>c.type),['publication','revisit']);
 assert.deepEqual([a.firstSeen,a.reused],[2,1]);
});
test('same release interpretation, different sources and older publications stay distinct',()=>{
 const [a]=paths([jan(2),jan(3,'worsening',2),jan(4,'improving',1),jan(5,'mixed',2,'second')]);
 assert.deepEqual(a.changes.map(c=>c.type),['reinterpretation','older','source']);
 assert.equal(a.returned,false);
});
test('missing assessments and month boundaries never create direction changes',()=>{
 const feb={...jan(3,'improving',1),id:'feb',asOf:'2024-02-01T00:00:00Z'};
 const [a,b]=paths([jan(1),{...jan(2),evidence:[]},jan(3,'worsening'),feb]);
 assert.equal(a.missing,1);assert.equal(a.returned,false);assert.deepEqual(a.changes,[]);
 assert.equal(b.reused,1);assert.deepEqual(b.changes,[]);
});
test('previous citations do not inflate monthly publication counts',()=>{
 const prior=snapshot('before',p.recordedAt),r=jan(1);r.evidence=prior.evidence;
 const [a]=paths([prior,r]);assert.deepEqual([a.firstSeen,a.reused],[0,1]);
});

test('shared publication across plan conditions counts once, with field counts intact',()=>{
 const r=jan(1);
 r.evidence.push({...r.evidence[0],ground:'credit',publishedAt:'2024-01-01T21:00:00+09:00'});
 const a=periodEvidence(checked,{...review,records:[r,jan(2,'worsening',1)]},true).months[0];
 assert.deepEqual(a.releases,{citations:3,distinct:1,shared:1,reused:0,firstSeen:1});
 assert.equal(a.paths[0].changes[0].type,'reinterpretation');
});
test('cross-condition reuse spans a missing month and prior planning inputs',()=>{
 const old=snapshot('before',p.recordedAt);
 const first=jan(3);first.evidence=[{...old.evidence[0],ground:'credit'}];
 const last=snapshot('last','2024-03-01T00:00:00Z');
 last.evidence=[{...first.evidence[0],ground:'liquidity'}];
 const months=periodEvidence(checked,{...review,records:[last,first,old]},true).months;
 assert.deepEqual(months.map(m=>m.releases.reused),[1,0,1]);
 assert.deepEqual(months.map(m=>m.releases.firstSeen),[0,0,0]);
});
test('different sources remain distinct and unrelated fields do not inflate plan evidence',()=>{
 const r=jan(4);
 r.evidence.push({...r.evidence[0],ground:'liquidity',source:'other'},{...r.evidence[0],ground:'flows'});
 const a=periodEvidence(checked,{...review,records:[r]},true).months[0];
 assert.deepEqual(a.releases,{citations:2,distinct:2,shared:0,reused:0,firstSeen:2});
});

const compareEnd=records=>periodEvidence(checked,{...review,records},true).comparisons[0];
test('quarter-end evidence does not backfill an empty month or an omitted final condition',()=>{
 const a=snapshot('a',p.recordedAt),b=snapshot('b','2024-03-03T10:00:00Z');
 assert.equal(compareEnd([a,jan(3)]).status,'emptyMonth');
 const x=compareEnd([a,b,snapshot('c','2024-03-31T23:59:59Z','credit')]);
 assert.deepEqual([x.status,x.to,x.reviewed],['missingEnd',null,'unknown']);
 assert.equal(compareEnd([b]).status,'missingStart');
});
test('reinterpretation, delayed availability and after-period release are separated',()=>{
 const a=snapshot('a',p.recordedAt),b=snapshot('b','2024-03-31T23:59:59Z');
 b.evidence=[{...a.evidence[0],direction:'worsening'}];
 const x=compareEnd([b,a,snapshot('future','2024-04-01T00:00:00Z')]);
 assert.deepEqual([x.status,x.timing,x.from,x.to,x.reviewed],['sameRelease','available','improving','worsening','unknown']);
 b.evidence[0].availableAt=b.asOf;
 assert.equal(compareEnd([a,b]).timing,'delayed');
 b.evidence[0].publishedAt=b.asOf;
 assert.equal(compareEnd([a,b]).status,'laterRelease');
 assert.equal(compareEnd([a,b]).timing,'published');
 b.evidence[0].source='other';
 assert.equal(compareEnd([a,b]).status,'differentSource');
});
import {cycleDebrief} from '../src/ui/phase2-plan-cycle.mjs';
test('every research lens keeps all conditions and asks a distinct challenge without a market file',()=>{
 const all=REGIME_STRATEGY_TOPICS.map(x=>cycleDebrief(checked,x.id,null,true));
 assert.equal(new Set(all.map(x=>x.challenge)).size,7);
 assert.ok(all.every(x=>x.challenge&&x.data===null&&x.conditions.length===3&&x.conditions.every(c=>!c.initial&&!c.final&&c.status==='unknown')));
 assert.throws(()=>cycleDebrief(checked,'growth',null,false));
 assert.throws(()=>cycleDebrief(checked,'bad',null,true));
 assert.throws(()=>cycleDebrief(v,'growth',null,true));
});
test('review evidence and unresolved notes never follow the direction of a market input',()=>{
 const conditions={earnings:{status:'not-met',evidence:'counter'},liquidity:{status:'met',evidence:'confirmed'},credit:{status:'unknown',evidence:'pending'}};
 const value=reviewQuarterPlan(p,{...report,conditions},{consent:true,asOf:report.reviewedAt});
 const history={...review,records:[snapshot('first',p.recordedAt),snapshot('last','2024-03-31T23:59:59Z'),snapshot('future','2024-04-01T00:00:00Z','credit')]};
 const x=cycleDebrief(value,'growth',history,true);
 assert.deepEqual(x.conditions.map(c=>[c.status,c.evidence]),[['not-met','counter'],['met','confirmed'],['unknown','pending']]);
 assert.equal(x.conditions[0].final.direction,'improving');
 assert.equal(x.conditions[2].final,null);
 assert.equal(cycleDebrief(value,'growth',{...history,ticker:'SPX'},true).conditions[0].initial,null);
});

import {planGroundReview} from '../src/ui/phase2-plan-cycle.mjs';
test('plan clock ages earlier assessments without importing later releases or non-plan grounds',()=>{
 const old=snapshot('past','2023-12-29T00:00:00Z');
 old.evidence.push({...old.evidence[0],ground:'valuation',direction:'worsening'});
 const h={...review,records:[old,snapshot('future',after.asOf,'liquidity')]};
 const x=planGroundReview(v,'slowing',h,true,1);
 assert.equal(x.gapDays,2);assert.equal(x.conflicting,null);
 assert.deepEqual(x.selected.map(r=>r.state),['expired','missing','missing']);
 assert.equal(x.selected[0].direction,null);
 const y=planGroundReview(v,'growth',h,true,2);
 assert.deepEqual([y.remaining,y.conflicting,y.publications,y.sources],[1,false,1,1]);
 assert.equal(y.bySource[0].effect,'empty');
});
test('shared release conflict, no assessment, wrong index and revoked consent',()=>{
 const old=snapshot('old',p.recordedAt);
 old.evidence.push({...old.evidence[0],ground:'credit',direction:'worsening'});
 const h={...review,records:[old,after]};
 const x=planGroundReview(v,'slowing',h,true,0);
 assert.deepEqual([x.remaining,x.conflicting,x.publications,x.gapDays],[2,true,1,0]);
 assert.equal(planGroundReview(v,'growth',{...h,ticker:'SPX'},true,3),null);
 assert.equal(planGroundReview(v,'growth',{...h,records:[after]},true,3),null);
 assert.throws(()=>planGroundReview(v,'growth',h,false,3));
 assert.throws(()=>planGroundReview(v,'growth',h,true,-1));
});

test('monthly position compares only adjacent monthly endpoints and observes the end cutoff',()=>{
 const h={...review,records:[rec,{...after,riskScore:40},{...rec,id:'endJan',asOf:'2024-01-31T00:00:00Z',riskScore:61,candidate:'slowing'},
 {...rec,id:'march',asOf:'2024-03-12T00:00:00Z',riskScore:20},
 {...after,id:'late',asOf:'2024-04-01T00:00:00Z'}]};
 const [jan,feb,mar]=periodEvidence(checked,h,true).months.map(m=>m.position);
 assert.deepEqual([jan.origin,jan.fromCandidate,jan.toCandidate,jan.rate],['plan','growth','slowing',1]);
 assert.equal(feb,null);assert.deepEqual([mar.origin,mar.from,mar.to,mar.rate],[null,null,20,null]);
});
test('missing candidate does not erase a known score and no missing score is neutral',()=>{
 const h={...review,records:[rec,{...after,riskScore:null},{...rec,id:'feb',asOf:'2024-02-10T00:00:00Z',candidate:null,riskScore:20},
 {...rec,id:'mar',asOf:'2024-03-10T00:00:00Z',riskScore:0}]};
 const [jan,feb,mar]=periodEvidence(checked,h,true).months.map(m=>m.position);
 assert.equal(jan.delta,null);assert.equal(feb.rate,null);
 assert.deepEqual([mar.origin,mar.fromCandidate,mar.days,mar.delta],['previous',null,29,-20]);
});

test('late plan starts at its own baseline, excluding all prior months from comparisons',()=>{
 const late=reviewQuarterPlan({...p,steps:p.steps.map((s,i)=>({...s,date:'2024-03-1'+i})),recordedAt:'2024-02-15T12:00:00Z'},report,{consent:true,asOf:report.reviewedAt});
 const h={...review,records:[after,{...rec,id:'new',asOf:'2024-02-16T12:00:00Z',riskScore:50}]};
 const [a,b]=periodEvidence(late,h,true).months;
 assert.equal(a.position,null);
 assert.deepEqual([b.position.origin,b.position.fromAt,b.position.delta],['plan',after.asOf,20]);
});

test('scheduled UTC midnight cuts off the entire day, preserving explicit zero and unknown executions',()=>{
 const check=reviewQuarterPlan(p,{...report,executions:[{quantity:0,spentKrw:0},null]},{consent:true,asOf:report.reviewedAt});
 const h={...review,records:[rec,snapshot('prior','2024-01-10T08:59:59+09:00'),snapshot('midnight','2024-01-10T09:00:00+09:00','credit'),snapshot('later','2024-02-10T00:00:00Z')]};
 const [a,b]=periodEvidence(check,h,true).steps;
 assert.equal(a.grounds[0].input.note,'prior');assert.equal(a.count,1);
 assert.equal(a.reported.quantity,0);assert.equal(b.reported,null);
 assert.equal(b.grounds[2].input.note,'midnight');assert.equal(b.grounds[0].input,null);
});
test('plan baseline is not recycled and same-day creation cannot prove pre-day evidence',()=>{
 const h={...review,records:[rec,snapshot('between','2023-12-31T15:00:00Z')]};
 assert.deepEqual(periodEvidence(checked,h,true).steps.map(s=>s.status),['empty','empty']);
 const later=reviewQuarterPlan({...p,recordedAt:'2024-01-10T01:00:00Z'},report,{consent:true,asOf:report.reviewedAt});
 assert.equal(periodEvidence(later,h,true).steps[0].status,'sameDay');
});

