// 24-10. Inputs come from the fixed paired review and its original forecast packet.
// Never reserve new windows after intersecting with a warning file.
import {reviewWarningCohort,warningMetrics} from './phase2-warning-review.mjs';
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const sameTime=(a,b)=>Date.parse(a)===Date.parse(b);

export function selectedPerformance(review,base,target){
 const matches=x=>x.baseDate===base&&x.targetDate===target;
 const status=review.audit.find(matches)?.status??'outside';
 if(status!=='paired')return {status,rows:[]};
 const index=review.paired.findIndex(matches),p=review.paired[index];
 const actual=-p.errors[0].flatErrorPctPoints;
 const rows=p.errors.map(e=>{
  const stable=review.metrics.find(m=>m.modelId===e.modelId).stableConfiguration;
  const errors=review.paired.map(x=>Math.abs(x.errors.find(y=>y.modelId===e.modelId).errorPctPoints));
  return {...e,predicted:actual+e.errorPctPoints,stable,
   cumulative:stable?mean(errors.slice(0,index+1)):null,
   remaining:stable?mean(errors.filter((_,i)=>i!==index)):null};
 });
 return {status,position:index+1,actual,rows};
}

export function linkWarningPerformance(review,packet,warning,options){
 const cohort=reviewWarningCohort(warning,options);
 const models=review.metrics.map(m=>warning.plan.models.find(w=>w.id===m.modelId));
 if(cohort.ticker!==options.ticker||cohort.mode!==options.mode||models.some(m=>!m))
  throw Error('지수·발행 구분·선택 모델 일치 필요');
 const byAnchor=new Map(cohort.audit.map(w=>[w.anchor,w]));
 const issues=new Map(warning.issues.map(i=>[i.anchor+'|'+i.modelId,i]));
 const forecasts=new Map(packet.forecasts.map(f=>[f.seriesId+'|'+f.version,f]));
 const obs=new Map(packet.observations.filter(o=>o.ticker===options.ticker).map(o=>[o.date,o]));
 const prices=new Map(warning.observations.map(o=>[o.date,o]));
 const sessions=new Map(warning.plan.windows.map(w=>[w.anchor,w.sessions]));
 const included=[],excluded=[];
 for(const p of review.paired){
  const w=byAnchor.get(p.baseDate);
  const skip=reason=>excluded.push({base:p.baseDate,target:p.targetDate,reason});
  if(!w||w.end!==p.targetDate){skip('기간 불일치');continue;}
  if(w.status!=='paired'){skip('경보 평가 제외 · '+w.status);continue;}
  if([p.baseDate,...sessions.get(p.baseDate)].some(date=>{
   const o=obs.get(date),other=prices.get(date);
   return o&&(o.close!==other.close||!sameTime(o.availableAt,other.availableAt)||o.sourceRef!==other.sourceRef);
  })){skip('관측값·출처·가용시각 불일치');continue;}
  if(p.errors.some(e=>{
   const f=forecasts.get(e.seriesId+'|'+e.version),i=issues.get(p.baseDate+'|'+e.modelId);
   return !f||!i||f.modelVersion!==i.modelVersion||f.parametersHash!==i.parametersHash||
    f.inputHash!==i.inputHash||f.baseClose!==i.referenceClose||
    ['issuedAt','inputAvailableThrough','recordedAt'].some(k=>!sameTime(f[k],i[k]));
  })){skip('모델 버전·설정·입력 또는 시점 불일치');continue;}
  included.push({p,w});
 }
 const n=included.length,events=included.filter(x=>x.w.actual).length;
 const metrics=warningMetrics(models,included.map(x=>x.w)).map(m=>{
  const errors=included.map(x=>x.p.errors.find(e=>e.modelId===m.modelId));
  return {...m,mae:mean(errors.map(e=>Math.abs(e.errorPctPoints))),
   directionHits:errors.filter(e=>e.directionMatch).length,
   flatMae:mean(errors.map(e=>Math.abs(e.flatErrorPctPoints))),
   growthMae:mean(included.flatMap(x=>x.p.growthBenchmark?[Math.abs(x.p.growthBenchmark.errorPctPoints)]:[]))};
 });
 return {n,events,metrics,excluded,minimumMet:n>=50&&events>=10&&n-events>=10,
  horizon:cohort.horizon,drop:cohort.dropPct,threshold:cohort.decisionThreshold,
  windows:included.map(({w})=>({base:w.anchor,target:w.end,hit:w.firstHitDate})),
  actualAlertsEnabled:false,modelPromotionAllowed:false};
}
