import {PLAN_VIEWS,CONDITION_IDS,validateQuarterPlan,reviewQuarterPlan} from './phase2-quarterly-plan.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';

function change(before,after){return {before,after,changed:before!==after};}
// Period boundaries use the same UTC convention as reviewQuarterPlan.
function declaration(plan){
 const t=instant(plan.recordedAt),start=Date.parse(plan.start+'T00:00:00Z');
 return t<start?'before':t===start?'at-start':'during';
}
function compare(a,b,review=null){
 const left=a.plan,right=b.plan;
 const field=k=>change(left[k],right[k]);
 const fields=Object.fromEntries(['regime','researchRef','environment','vulnerability','goalPct','lossLimitPct','budgetKrw'].map(k=>[k,field(k)]));
 const conditions=CONDITION_IDS.map(key=>({key,...change(left.conditions[key],right.conditions[key]),
  status:review?.review.conditions[key].status??null,evidence:review?.review.conditions[key].evidence??null}));
 const added=right.alternatives.filter(x=>!left.alternatives.includes(x));
 const removed=left.alternatives.filter(x=>!right.alternatives.includes(x));
 const instruments=new Set([...a.targets,...b.targets].map(x=>x.instrument));
 const targets=[...instruments].map(instrument=>{
  const planned=v=>v.targets.find(t=>t.instrument===instrument)?.additionalQuantity??0;
  const reported=review?.executionSummary.targets.find(t=>t.instrument===instrument);
  const budget=v=>v.plan.steps.filter(s=>s.instrument===instrument).reduce((n,s)=>n+s.budgetKrw,0);
  const allocation=change(budget(a),budget(b));
  const known=review?.steps.filter(s=>s.instrument===instrument&&s.reported);
  const knownSpent=known?.length?known.reduce((n,s)=>n+s.reported.spentKrw,0):null;
  const complete=reported?.unknownCount===0;
  return {instrument,allocation,knownSpent,knownQuantity:known?.length?reported.knownQuantity:null,
   spentGap:complete?knownSpent-allocation.before:null,
   quantityGap:complete?reported.totalQuantity-planned(a):null,
   exceeded:known?.length?knownSpent>allocation.before||reported.knownQuantity>planned(a):null,
   ...change(planned(a),planned(b)),previousTotal:reported?.totalQuantity??null,
   previousMissing:reported?.unknownCount??null};
 });
 // Steps have no durable identifiers. Compare the two sequences, never
 // assume an execution in one file belongs to the same ordinal in another.
 const stepKeys=['date','instrument','quantity','budgetKrw','condition','decline','openingQuantity'];
 const viewChanges=PLAN_VIEWS.filter(key=>{
  const x=left.views?.[key],y=right.views?.[key];
  return x?.strategy!==y?.strategy||x?.note!==y?.note;
 });
 const stepsChanged=left.steps.length!==right.steps.length||left.steps.some((s,i)=>stepKeys.some(k=>(s[k]??null)!==(right.steps[i][k]??null))||CONDITION_IDS.some(k=>!!s.links?.includes(k)!==!!right.steps[i].links?.includes(k)));
 return {timing:{left:declaration(left),right:declaration(right)},fields,conditions,added,removed,targets,stepsChanged,viewChanges,allocated:change(a.plannedBudgetKrw,b.plannedBudgetKrw),
  unallocated:change(a.unallocatedBudgetKrw,b.unallocatedBudgetKrw),privateOnly:true,actualOrders:false,recordedTimeVerified:false};
}

export function compareEarlierPlan(current,previous,options){
 const a=validateQuarterPlan(previous,options),b=validateQuarterPlan(current,options);
 if(previous.id!==current.id||previous.start!==current.start||previous.months!==current.months||previous.ticker!==current.ticker)
  throw Error('같은 계획 ID·지수·기간의 이전 버전을 선택하세요.');
 if(previous.version>=current.version||instant(previous.recordedAt)>=instant(current.recordedAt))
  throw Error('버전과 선언시각이 모두 앞선 계획이 필요합니다.');
 return {...compare(a,b),schedule:revisionSchedule(a.plan,b.plan),skippedVersions:current.version-previous.version-1,previous:a.plan};
}

// Re-score the same earlier declaration. Never substitute next-period outcomes.
function priorFit(review,previous,next){
 const {returnPct,maxDrawdownPct}=review;
 function fit(plan){
  const gainRoom=returnPct===null?null:returnPct-plan.goalPct;
  const lossRoom=maxDrawdownPct===null?null:plan.lossLimitPct+maxDrawdownPct;
  const goal=gainRoom===null?null:gainRoom>=0;
  const within=lossRoom===null?null:lossRoom>=0;
  return {gainRoom,lossRoom,goal,within,both:goal===null||within===null?null:goal&&within};
 }
 const before=fit(previous),after=fit(next);
 const changed=k=>before[k]===null||after[k]===null?null:before[k]!==after[k];
 return {returnPct,maxDrawdownPct,before,after,goalChanged:changed('goal'),
  lossChanged:changed('within'),bothChanged:changed('both')};
}

export function compareNextPlan(current,review,next,options){
 return compareValidatedNext(reviewQuarterPlan(current,review,options),next,options);
}
function compareValidatedNext(a,next,options){
 const {plan:current,review}=a,b=validateQuarterPlan(next,options);
 if(next.start!==a.period.next||next.months!==current.months||next.ticker!==current.ticker)
  throw Error('같은 지수와 주기의 바로 다음 기간만 비교할 수 있습니다.');
 if(current.id===next.id&&next.version<=current.version)
  throw Error('같은 ID를 다시 쓸 때는 버전을 올려 주세요.');
 if(instant(next.recordedAt)<=instant(current.recordedAt))throw Error('다음 계획 선언 순서를 확인하세요.');
 const distance=instant(next.recordedAt)-instant(review.reviewedAt);
 const reviewedEarlier=distance>0;
 return {...compare(a,b,reviewedEarlier?a:null),reviewedEarlier,next:b.plan,
  reviewOrder:reviewedEarlier?'before':distance===0?'simultaneous':'after',
  reviewedAt:reviewedEarlier?review.reviewedAt:null,
  priorFit:reviewedEarlier?priorFit(a.review,a.plan,b.plan):null,
  previousSpent:reviewedEarlier?a.executionSummary.totalSpentKrw:null,
  previousBudgetRemaining:reviewedEarlier?a.executionSummary.remainingPeriodBudgetKrw:null};
}

// Same-period revisions only. Without persistent step IDs, compare cumulative
// planned quantities and budgets at the union of dates, never execution rows.
function revisionSchedule(left,right){
 const dates=[...new Set([...left.steps,...right.steps].map(x=>x.date))].sort();
 const rows=[];
 for(const date of dates){
  const at=plan=>plan.steps.filter(x=>x.date<=date);
  const a=at(left),b=at(right);
  const total=(list,key)=>list.reduce((n,s)=>n+s[key],0);
  const instruments=new Set([...a,...b].map(s=>s.instrument));
  const changes=[];
  for(const instrument of instruments){
   const amount=(list,key)=>total(list.filter(s=>s.instrument===instrument),key);
   const quantity=change(amount(a,'quantity'),amount(b,'quantity'));
   const budget=change(amount(a,'budgetKrw'),amount(b,'budgetKrw'));
   if(quantity.changed||budget.changed)changes.push({instrument,quantity,budget});
  }
  const budget=change(total(a,'budgetKrw'),total(b,'budgetKrw'));
  rows.push({date,changes,budget,delta:budget.after-budget.before});
 }
 const peak=rows.reduce((best,row)=>Math.abs(row.delta)>Math.abs(best?.delta??0)?row:best,null);
 return {rows,peak:peak?{date:peak.date,delta:peak.delta}:null};
}


// Each period has its own independent step order. Only the instrument key
// joins periods. A missing instrument does not assert zero trades.
function reviewExecutionGroups(v){
 const groups=new Map();
 for(const [index,s] of v.steps.entries()){
  if(!groups.has(s.instrument))groups.set(s.instrument,[]);
  groups.get(s.instrument).push({index:index+1,date:s.date,condition:s.condition,
   links:(s.links??[]).map(key=>({key,status:v.review.conditions[key].status})),decline:s.decline,
   quantity:s.quantity,budget:s.budgetKrw,reported:s.reported?{...s.reported}:null});
 }
 const budgets=new Map(v.executionSummary.byInstrument.map(g=>[g.instrument,g]));
 return new Map(v.executionSummary.targets.map(t=>{
  const budget=budgets.get(t.instrument);
  const rows=groups.get(t.instrument);
  return [t.instrument,{
   rows,missing:t.unknownCount,planned:t.plannedQuantity,allocated:budget.allocatedKrw,
   knownQuantity:t.reportedCount?t.knownQuantity:null,knownSpent:t.reportedCount?budget.knownKrw:null,
   quantityGap:t.quantityDifference,spentGap:budget.differenceKrw,
   excessQuantity:Math.max(0,t.knownQuantity-t.plannedQuantity),
   excessSpent:budget.minimumExcessKrw
  }];
 }));
}

function periodExecutionComparison(left,right){
 const a=reviewExecutionGroups(left),b=reviewExecutionGroups(right);
 return [...new Set([...a.keys(),...b.keys()])].map(instrument=>{
  const before=a.get(instrument)??null,after=b.get(instrument)??null;
  const complete=before?.missing===0&&after?.missing===0;
  return {instrument,before,after,
   quantityChange:complete?after.knownQuantity-before.knownQuantity:null,
   spendingChange:complete?after.knownSpent-before.knownSpent:null,
   quantityGapChange:complete?after.quantityGap-before.quantityGap:null,
   spendingGapChange:complete?after.spentGap-before.spentGap:null};
 });
}

// Two separately validated end reports. Only unchanged wording can be
// compared directly. Neither report is an input to the simulated strategy.
export function comparePeriodReviews(current,review,next,nextReview,options){
 const earlier=reviewQuarterPlan(current,review,options);
 const pair=compareValidatedNext(earlier,next,options);
 if(!pair.reviewedEarlier)throw Error('이전 검토가 다음 계획 작성보다 앞서야 합니다.');
 const later=reviewQuarterPlan(next,nextReview,options);
 const conditions=pair.conditions.map(c=>{
  const after=later.review.conditions[c.key];
  const transition=c.changed?'reworded':
   c.status==='unknown'?(after.status==='unknown'?'unresolved':'resolved'):
   after.status==='unknown'?'unconfirmed':c.status===after.status?'same':'reversed';
  return {key:c.key,transition,before:c.status,after:after.status,
   priorEvidence:c.evidence,nextEvidence:after.evidence};
 });
 const difference=(a,b)=>a===null||b===null?null:b-a;
 return {executions:periodExecutionComparison(earlier,later),conditions,reviewedAt:later.review.reviewedAt,
  returnGap:difference(review.returnPct,nextReview.returnPct),
  drawdownRelief:difference(review.maxDrawdownPct,nextReview.maxDrawdownPct),
  laterGoal:later.goalMet,laterBreach:later.lossLimitExceeded};
}

