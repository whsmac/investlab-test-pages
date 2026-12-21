// Declared selected cohort, not independently verified historical performance.
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';
import {reviewIndicatorDirections} from './phase2-indicator-direction-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const req=(v,m)=>{if(!v)throw Error(m);},day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
const ratio=(n,d)=>d?n/d:null,ms=86400000;
const alertMetrics=(tp,fp)=>({knownAlertCount:tp+fp,precision:ratio(tp,tp+fp),falseDiscoveryRate:ratio(fp,tp+fp)});
export const DIRECTION_COHORT_FORMAT='INVESTLAB_DIRECTION_COHORT_LOCAL_V1';
export function validateDirectionCohort(plan,p,{asOf}){
 if(plan===undefined)return;
 const keys=['format','ticker','horizon','thresholdPct','developmentThrough','evaluationFrom','evaluationTo','anchors','directionPlan'];
 req((exact(plan,keys)||exact(plan,[...keys,'compound']))&&plan.format===DIRECTION_COHORT_FORMAT&&plan.ticker===p.ticker&&plan.horizon===p.horizon&&plan.thresholdPct===p.thresholdPct,'선행징후 검증 대상 오류');
 req(day(plan.developmentThrough)&&day(plan.evaluationFrom)&&day(plan.evaluationTo)&&plan.developmentThrough<plan.evaluationFrom&&plan.evaluationFrom<=plan.evaluationTo&&plan.evaluationTo<p.comparisonDate,'개발/검증 기간 분리 오류');
 req(Array.isArray(plan.anchors)&&plan.anchors.length===p.anchors.length&&plan.anchors.every((a,i)=>exact(a,['id','date'])&&a.id===p.anchors[i].id&&a.date===p.anchors[i].date&&a.date>=plan.evaluationFrom&&a.date<=plan.evaluationTo),'고정 사례 불일치');
 const first=Math.min(...plan.anchors.map(a=>Date.parse(a.date+'T00:00:00Z')))-89*ms-1;
 const devEnd=Date.parse(plan.developmentThrough+'T00:00:00Z')+ms-1,recorded=instant(plan.directionPlan?.recordedAt);
 req(recorded!==null&&recorded<first&&recorded<=instant(asOf)&&devEnd<first&&recorded>=devEnd,'최초 선행 체크포인트 전 개발 종료 및 가설 선언 필요');
 if(Object.hasOwn(plan,'compound')){
  const c=plan.compound,rs=plan.directionPlan?.rules;
  req(exact(c,['baselineId','indicatorIds','mode','recordedAt'])&&c.mode==='all-active'&&instant(c.recordedAt)===recorded&&Array.isArray(rs)&&Array.isArray(c.indicatorIds)&&c.indicatorIds.length>=2&&c.indicatorIds.length<=8&&new Set(c.indicatorIds).size===c.indicatorIds.length&&c.indicatorIds.includes(c.baselineId),'복합 가설 사전 선언 오류');
  const selected=c.indicatorIds.map(id=>rs.find(r=>r.indicatorId===id)),domains=c.indicatorIds.map(id=>CORE_INDICATORS.find(r=>r.id===id)?.domainId);
  req(selected.every(Boolean)&&domains.every(Boolean)&&new Set(domains).size===domains.length&&new Set(selected.map(r=>r.sourceId)).size===selected.length,'복합 가설은 서로 다른 등록 분야 및 출처 필요');
 }

}
export function directionCohortCase(plan,snapshots,{ticker,asOf}){
 if(!plan)return null;
 return reviewIndicatorDirections(plan.directionPlan,{ticker,snapshots,now:asOf}).rules.map(r=>{
  const p=r.current,first=r.points.find(x=>x.state==='active');
  let runStart=null;for(let i=r.points.length-1;i>=0&&r.points[i].state==='active';i--)runStart=r.points[i].asOf;
  return {indicatorId:r.indicatorId,label:r.label,state:p.state==='active'?'present':p.state==='unknown'?'unknown':'absent',checkpointState:p.state,firstActiveAt:first?.asOf??null,activeRunStartAt:runStart,points:r.points};
 });
}

export function compoundDirectionCase(plan,snapshots,signals){
 if(!plan?.compound)return null;
 const c=plan.compound,selected=c.indicatorIds.map(id=>signals.find(s=>s.indicatorId===id));
 const points=snapshots.map((s,j)=>{
  const ps=selected.map(x=>x.points[j]),ind=c.indicatorIds.map(id=>s.indicators.find(i=>i.id===id));
  const refs=ind.map(i=>i.latest?.evidenceRef),sources=ind.map(i=>i.sourceId);
  const known=ps.every(p=>p.state!=='unknown')&&ind.every(i=>i.status==='available-for-review');
  const distinct=refs.every(Boolean)&&sources.every(Boolean)&&new Set(refs).size===refs.length&&new Set(sources).size===sources.length;
  const state=!known||!distinct?'unknown':ps.every(p=>p.state==='active')?'present':'absent';
  return {asOf:s.asOf,state,reason:!known?'unavailable':!distinct?'common-or-missing-lineage':null};
 });
 let runStart=null;for(let i=points.length-1;i>=0&&points[i].state==='present';i--)runStart=points[i].asOf;
 return {state:points.at(-1).state,activeRunStartAt:runStart,points};
}
function compoundMetrics(rows,key){
 const count=(o,s)=>rows.filter(r=>r.outcome===o&&r[key]===s).length;
 const tp=count('event','present'),fn=count('event','absent'),fp=count('control','present'),tn=count('control','absent');
 return {tp,fn,fp,tn,...alertMetrics(tp,fp),recall:ratio(tp,tp+fn),missRate:ratio(fn,tp+fn),falsePositiveRate:ratio(fp,fp+tn)};
}
function summarizeCompound(plan,audit,cases){
 if(!plan.compound)return null;
 const c=plan.compound;
 const rows=audit.map((a,i)=>{
  const b=a.signals.find(s=>s.indicatorId===c.baselineId),v=cases[i].compoundSignal;
  const lead=v.state==='present'&&a.status==='eligible'&&a.outcome==='event'&&a.firstBreachDate&&v.activeRunStartAt?Math.round((Date.parse(a.firstBreachDate+'T00:00:00Z')-Date.parse(new Date(instant(v.activeRunStartAt)).toISOString().slice(0,10)+'T00:00:00Z'))/ms):null;
  return {id:a.id,outcome:a.outcome,status:a.status,baseline:b.state,compound:v.state,baselineLeadDays:b.leadCalendarDays,compoundLeadDays:lead,reason:v.points.at(-1).reason};
 });
 const eligible=rows.filter(r=>r.status==='eligible'),paired=eligible.filter(r=>r.baseline!=='unknown'&&r.compound!=='unknown');
 const baseline=compoundMetrics(paired,'baseline'),compound=compoundMetrics(paired,'compound'),delta=(a,b)=>a===null||b===null?null:a-b;
 return {status:'paired-selected-cohort',baselineId:c.baselineId,indicatorIds:[...c.indicatorIds],eligibleCount:eligible.length,pairedCount:paired.length,unknownEvent:eligible.filter(r=>r.outcome==='event'&&!paired.includes(r)).length,unknownControl:eligible.filter(r=>r.outcome==='control'&&!paired.includes(r)).length,baseline,compound,recallDelta:delta(compound.recall,baseline.recall),falsePositiveRateDelta:delta(compound.falsePositiveRate,baseline.falsePositiveRate),rows,sourceIndependenceVerified:false,actualPerformanceVerified:false,modelEligible:false,probability:null};
}


// Residual 84: post-outcome diagnostics, descriptive reasons only (not causal model explanations).
function diagnosticReview(plan,audit,cases){
 const classify=(outcome,state)=>state==='unknown'?'unavailable':outcome==='event'?(state==='present'?'hit':'miss'):(state==='present'?'false-alarm':'correct-control');
 const explain=(signal,rule)=>{
  const p=signal.points.at(-1),state=p.state;
  const condition=state==='unknown'?p.reason??'unknown':state==='candidate'?'persistence-not-met':state==='released'?'exit-condition-met':state==='not-met'?'entry-condition-not-met':state==='active'?'active-at-cutoff':'unknown';
  return {indicatorId:rule.indicatorId,domainId:CORE_INDICATORS.find(i=>i.id===rule.indicatorId).domainId,condition,checkpointState:state,asOf:p.asOf,observationDate:p.observationDate,availableAt:p.availableAt,orientedPercentile:p.orientedPercentile,enterPercentile:rule.enterPercentile,exitPercentile:rule.exitPercentile,minObservations:rule.minObservations,distinctObservationCount:p.distinctObservationCount,earlierActiveChecks:signal.points.slice(0,-1).filter(x=>x.state==='active').length,unknownChecks:signal.points.filter(x=>x.state==='unknown').length};
 };
 const rows=audit.map((a,k)=>{
  const c=cases[k],eligible=a.status==='eligible';
  const indicators=a.signals.map(s=>({...explain(s,plan.directionPlan.rules.find(r=>r.indicatorId===s.indicatorId)),classification:eligible?classify(a.outcome,s.state):'excluded'}));
  const v=c.compoundSignal,b=plan.compound?a.signals.find(s=>s.indicatorId===plan.compound.baselineId):null;
  let paired=null;
  if(b&&v){
   const complete=eligible&&b.state!=='unknown'&&v.state!=='unknown';
   const baseline=eligible?classify(a.outcome,b.state):'excluded',compound=eligible?classify(a.outcome,v.state):'excluded';
   const change=!eligible?'excluded':!complete?'unavailable':baseline===compound?'unchanged':baseline==='false-alarm'&&compound==='correct-control'?'false-alarm-filtered':baseline==='hit'&&compound==='miss'?'hit-lost':'unexpected-transition';
   paired={complete,baseline,compound,change,reason:v.points.at(-1).reason,blockingIndicators:indicators.filter(i=>plan.compound.indicatorIds.includes(i.indicatorId)&&i.checkpointState!=='active').map(i=>i.indicatorId),earlierActiveChecks:v.points.slice(0,-1).filter(p=>p.state==='present').length,unknownChecks:v.points.filter(p=>p.state==='unknown').length};
  }
  return {id:a.id,date:a.date,outcome:a.outcome,status:a.status,firstBreachDate:a.firstBreachDate,endDate:a.endDate,minReturnPct:c.minReturnPct,indicators,paired};
 });
 const counts={hit:0,miss:0,'false-alarm':0,'correct-control':0,unavailable:0,excluded:0};
 for(const r of rows)for(const i of r.indicators)counts[i.classification]++;
 const pairCounts=plan.compound?Object.fromEntries(['unchanged','false-alarm-filtered','hit-lost','unavailable','excluded','unexpected-transition'].map(k=>[k,rows.filter(r=>r.paired?.change===k).length])):null;
 return {status:'post-outcome-research',rows,indicatorEvaluationCounts:counts,pairCounts,causalAttribution:null,actualPerformanceVerified:false,modelEligible:false,automaticModelUpdate:false};
}

export function summarizeDirectionCohort(plan,cases){
 if(!plan)return null;
 const audit=cases.map(c=>{
  const status=c.outcome==='unknown'?'outcome-unknown':c.endDate>plan.evaluationTo?'outside-evaluation':c.overlap?'overlap-excluded':c.overlapUnresolved?'overlap-unresolved':'eligible';
  return {id:c.id,date:c.date,endDate:c.endDate,outcome:c.outcome,firstBreachDate:c.firstBreachDate,status,signals:c.directionSignals.map(s=>({...s,leadCalendarDays:status==='eligible'&&c.outcome==='event'&&c.firstBreachDate&&s.activeRunStartAt?Math.round((Date.parse(c.firstBreachDate+'T00:00:00Z')-Date.parse(new Date(instant(s.activeRunStartAt)).toISOString().slice(0,10)+'T00:00:00Z'))/ms):null}))};
 });
 const eligible=audit.filter(a=>a.status==='eligible');
 const metrics=plan.directionPlan.rules.map(r=>{
  const rows=eligible.map(a=>({outcome:a.outcome,state:a.signals.find(s=>s.indicatorId===r.indicatorId).state}));
  const count=(o,s)=>rows.filter(x=>x.outcome===o&&x.state===s).length;
  const tp=count('event','present'),fn=count('event','absent'),fp=count('control','present'),tn=count('control','absent'),unknownEvent=count('event','unknown'),unknownControl=count('control','unknown');
  const e=tp+fn+unknownEvent,c=fp+tn+unknownControl;
  return {indicatorId:r.indicatorId,label:cases[0].directionSignals.find(s=>s.indicatorId===r.indicatorId).label,tp,fn,fp,tn,unknownEvent,unknownControl,eventCount:e,controlCount:c,...alertMetrics(tp,fp),coverage:ratio(tp+fn+fp+tn,e+c),recall:ratio(tp,tp+fn),missRate:ratio(fn,tp+fn),falsePositiveRate:ratio(fp,fp+tn),recallBounds:e?[tp/e,(tp+unknownEvent)/e]:null,falsePositiveBounds:c?[fp/c,(fp+unknownControl)/c]:null};
 });
 return {status:'selected-cohort-research',plannedCount:audit.length,eligibleCount:eligible.length,statusCounts:Object.fromEntries(['eligible','outcome-unknown','outside-evaluation','overlap-excluded','overlap-unresolved'].map(k=>[k,audit.filter(a=>a.status===k).length])),audit,metrics,compound:summarizeCompound(plan,audit,cases),diagnostics:diagnosticReview(plan,audit,cases),developmentThrough:plan.developmentThrough,evaluationFrom:plan.evaluationFrom,evaluationTo:plan.evaluationTo,actualPerformanceVerified:false,preregistrationVerified:false,calendarVerified:false,independentSample:false,sourceVerified:false,modelEligible:false,actualAlertsEnabled:false};
}
