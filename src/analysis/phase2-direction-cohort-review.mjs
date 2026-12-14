// Declared selected cohort, not independently verified historical performance.
import {reviewIndicatorDirections} from './phase2-indicator-direction-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const req=(v,m)=>{if(!v)throw Error(m);},day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
const ratio=(n,d)=>d?n/d:null,ms=86400000;
export const DIRECTION_COHORT_FORMAT='INVESTLAB_DIRECTION_COHORT_LOCAL_V1';
export function validateDirectionCohort(plan,p,{asOf}){
 if(plan===undefined)return;
 req(exact(plan,['format','ticker','horizon','thresholdPct','developmentThrough','evaluationFrom','evaluationTo','anchors','directionPlan'])&&plan.format===DIRECTION_COHORT_FORMAT&&plan.ticker===p.ticker&&plan.horizon===p.horizon&&plan.thresholdPct===p.thresholdPct,'선행징후 검증 대상 오류');
 req(day(plan.developmentThrough)&&day(plan.evaluationFrom)&&day(plan.evaluationTo)&&plan.developmentThrough<plan.evaluationFrom&&plan.evaluationFrom<=plan.evaluationTo&&plan.evaluationTo<p.comparisonDate,'개발/검증 기간 분리 오류');
 req(Array.isArray(plan.anchors)&&plan.anchors.length===p.anchors.length&&plan.anchors.every((a,i)=>exact(a,['id','date'])&&a.id===p.anchors[i].id&&a.date===p.anchors[i].date&&a.date>=plan.evaluationFrom&&a.date<=plan.evaluationTo),'고정 사례 불일치');
 const first=Math.min(...plan.anchors.map(a=>Date.parse(a.date+'T00:00:00Z')))-89*ms-1;
 const devEnd=Date.parse(plan.developmentThrough+'T00:00:00Z')+ms-1,recorded=instant(plan.directionPlan?.recordedAt);
 req(recorded!==null&&recorded<first&&recorded<=instant(asOf)&&devEnd<first&&recorded>=devEnd,'최초 선행 체크포인트 전 개발 종료 및 가설 선언 필요');
}
export function directionCohortCase(plan,snapshots,{ticker,asOf}){
 if(!plan)return null;
 return reviewIndicatorDirections(plan.directionPlan,{ticker,snapshots,now:asOf}).rules.map(r=>{
  const p=r.current,first=r.points.find(x=>x.state==='active');
  let runStart=null;for(let i=r.points.length-1;i>=0&&r.points[i].state==='active';i--)runStart=r.points[i].asOf;
  return {indicatorId:r.indicatorId,label:r.label,state:p.state==='active'?'present':p.state==='unknown'?'unknown':'absent',checkpointState:p.state,firstActiveAt:first?.asOf??null,activeRunStartAt:runStart,points:r.points};
 });
}
export function summarizeDirectionCohort(plan,cases){
 if(!plan)return null;
 const audit=cases.map(c=>{
  const status=c.outcome==='unknown'?'outcome-unknown':c.endDate>plan.evaluationTo?'outside-evaluation':c.overlap?'overlap-excluded':'eligible';
  return {id:c.id,date:c.date,endDate:c.endDate,outcome:c.outcome,firstBreachDate:c.firstBreachDate,status,signals:c.directionSignals.map(s=>({...s,leadCalendarDays:status==='eligible'&&c.outcome==='event'&&c.firstBreachDate&&s.activeRunStartAt?Math.round((Date.parse(c.firstBreachDate+'T00:00:00Z')-Date.parse(new Date(instant(s.activeRunStartAt)).toISOString().slice(0,10)+'T00:00:00Z'))/ms):null}))};
 });
 const eligible=audit.filter(a=>a.status==='eligible');
 const metrics=plan.directionPlan.rules.map(r=>{
  const rows=eligible.map(a=>({outcome:a.outcome,state:a.signals.find(s=>s.indicatorId===r.indicatorId).state}));
  const count=(o,s)=>rows.filter(x=>x.outcome===o&&x.state===s).length;
  const tp=count('event','present'),fn=count('event','absent'),fp=count('control','present'),tn=count('control','absent'),unknownEvent=count('event','unknown'),unknownControl=count('control','unknown');
  const e=tp+fn+unknownEvent,c=fp+tn+unknownControl;
  return {indicatorId:r.indicatorId,label:cases[0].directionSignals.find(s=>s.indicatorId===r.indicatorId).label,tp,fn,fp,tn,unknownEvent,unknownControl,eventCount:e,controlCount:c,coverage:ratio(tp+fn+fp+tn,e+c),recall:ratio(tp,tp+fn),missRate:ratio(fn,tp+fn),falsePositiveRate:ratio(fp,fp+tn),recallBounds:e?[tp/e,(tp+unknownEvent)/e]:null,falsePositiveBounds:c?[fp/c,(fp+unknownControl)/c]:null};
 });
 return {status:'selected-cohort-research',plannedCount:audit.length,eligibleCount:eligible.length,audit,metrics,developmentThrough:plan.developmentThrough,evaluationFrom:plan.evaluationFrom,evaluationTo:plan.evaluationTo,actualPerformanceVerified:false,preregistrationVerified:false,calendarVerified:false,independentSample:false,sourceVerified:false,modelEligible:false,actualAlertsEnabled:false};
}
