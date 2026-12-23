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
 return {n,events,metrics,excluded,models,rows:included.map(x=>x.w),minimumMet:n>=50&&events>=10&&n-events>=10,
  horizon:cohort.horizon,drop:cohort.dropPct,threshold:cohort.decisionThreshold,
  windows:included.map(({w})=>({base:w.anchor,target:w.end,hit:w.firstHitDate})),
  actualAlertsEnabled:false,modelPromotionAllowed:false};
}

// Intersect already reviewed windows. A narrower date range never changes which
// overlapping observations were reserved by an independent plan.
export function commonPerformance(review,{cycle=null,regime=null,institution=null,warning=null}={}){
 const key=x=>x.baseDate+'|'+x.targetDate;
 const regimes=new Map(regime?.audit.filter(x=>x.status==='included').map(x=>[key(x),x]));
 const statements=new Map(institution?.paired.map(x=>[key(x),x]));
 const warnings=new Map(warning?.rows.map(w=>[w.anchor+'|'+w.end,w]));
 const included=[],excluded=[];
 for(const p of review.paired){
  const reasons=[],g=regimes.get(key(p)),i=statements.get(key(p)),w=warnings.get(key(p));
  const economic=cycle?.review===review?cycle.rows.get(p.baseDate):null;
  if(cycle&&!economic)reasons.push('경제 국면 공통 기간 제외');
  if(regime){
   if(regime.ticker!==review.ticker||regime.mode!==review.mode||!g)reasons.push('국면 평가 기간 또는 지수·구분 불일치');
   else if(p.errors.some(e=>e.version!==1||!Object.hasOwn(g.predictions,e.modelId)))reasons.push('최초 국면 예측과 선택 버전·모델 불일치');
  }
  if(institution){
   if(!i||review.mode!=='declared-issued'||institution.version!==review.version||
      p.errors.some(e=>!i.rows.some(x=>x.modelId===e.modelId&&x.seriesId===e.seriesId&&x.version===e.version)))
    reasons.push('기관 공통 기간 또는 예측 버전 불일치');
   else if(i.rows.some(x=>x.timing!=='included'))reasons.push('자료 기준 이후 기관 발표 또는 모델 기록 지연');
  }
  if(warning&&!w)reasons.push('경보 공통 기간 제외');
  if(reasons.length)excluded.push({base:p.baseDate,target:p.targetDate,reasons});
  else included.push({p,g,i,w,economic});
 }
 const n=included.length;
 const alarms=warning?warningMetrics(warning.models,included.map(x=>x.w)):[];
 const metrics=review.metrics.map(({modelId})=>{
  const errors=included.map(x=>x.p.errors.find(e=>e.modelId===modelId));
  const mixed=new Set(errors.map(e=>JSON.stringify([e.modelVersion,e.parametersHash]))).size>1;
  if(!n||mixed)return {modelId,n,mixed};
  // Compare each error with the reference for that exact period.
  const compare=reference=>{
   const gains=included.map((x,j)=>Math.abs(reference(x))-Math.abs(errors[j].errorPctPoints));
   if(!gains.every(Number.isFinite))return null;
   const better=gains.filter(g=>g>1e-9).length,worse=gains.filter(g=>g< -1e-9).length;
   return {n,improvement:mean(gains),better,worse,equal:n-better-worse};
  };
  const comparisons={
   flat:compare(x=>x.p.errors[0].flatErrorPctPoints),
   growth:review.growthBenchmark?compare(x=>x.p.growthBenchmark?.errorPctPoints):null,
   institution:institution?compare(x=>x.i.rows[0].institutionErrorPctPoints):null
  };
  return {modelId,n,mixed,comparisons,version:errors[0].modelVersion,
   mae:mean(errors.map(e=>Math.abs(e.errorPctPoints))),hits:errors.filter(e=>e.directionMatch).length,
   cycleHits:cycle?included.filter(x=>x.economic.predictions.get(modelId)===x.economic.actual).length:null,
   regimeHits:regime?included.filter(x=>x.g.predictions[modelId]===x.g.actual).length:null,
   alarm:alarms.find(x=>x.modelId===modelId)??null};
 });
 const events=warning?included.filter(x=>x.w.actual).length:null;
 const enough=n>=50&&(!cycle||cycleLabels.every(k=>included.filter(x=>x.economic.actual===k).length>=10))&&(!warning||events>=10&&n-events>=10)&&
  (!regime||['UP','SIDEWAYS','DOWN'].every(k=>included.filter(x=>x.g.actual===k).length>=10));
 return {n,metrics,excluded,enough,events,
  flat:mean(included.map(x=>Math.abs(x.p.errors[0].flatErrorPctPoints))),
  growth:mean(included.flatMap(x=>x.p.growthBenchmark?[Math.abs(x.p.growthBenchmark.errorPctPoints)]:[])),
  institutionMae:institution?mean(included.map(x=>Math.abs(x.i.rows[0].institutionErrorPctPoints))):null,
  periods:included.map(x=>({base:x.p.baseDate,target:x.p.targetDate,economic:x.economic,record:x.i?.recordId,regime:x.g?.actual,hit:x.w?.firstHitDate}))};
}

// The economic cycle is supplied independently of the price direction.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const cycleLabels=Object.freeze(['성장','과열','침체','회복']);
export function reviewEconomicCycles(review,packet,raw,asOf){
 const require=(ok,msg)=>{if(!ok)throw Error(msg);};
 const exact=(x,fields)=>x&&typeof x==='object'&&Object.keys(x).length===fields.length&&fields.every(k=>Object.hasOwn(x,k));
 const cutoff=instant(asOf);
 require(cutoff!==null&&review.mode==='declared-issued'&&review.version==='first','발행 선언 최초 버전 필요');
 require(exact(raw,['ticker','policy','windows'])&&raw.ticker===review.ticker&&
  typeof raw.policy==='string'&&raw.policy.trim()&&raw.policy.length<=200&&
  Array.isArray(raw.windows)&&raw.windows.length&&raw.windows.length<=review.n,'지수·판정 기준·기간 확인');
 const windows=new Map(review.paired.map(p=>[p.baseDate,p]));
 const originals=new Map(packet.forecasts.filter(x=>x.version===1).map(x=>[x.seriesId,x]));
 const rows=new Map();
 for(const w of raw.windows){
  require(exact(w,['baseDate','targetDate','actual','availableAt','source','predictions']),'경제 국면 항목 확인');
  const p=windows.get(w.baseDate),available=instant(w.availableAt);
  require(p&&p.targetDate===w.targetDate&&!rows.has(w.baseDate)&&p.timing==='at-issue','동일 기간·발행 즉시 기록 및 중복 확인');
  require(cycleLabels.includes(w.actual)&&typeof w.source==='string'&&w.source.trim()&&w.source.length<=200&&
   available!==null&&available>=Date.parse(w.targetDate+'T00:00:00Z')+86400000&&available<=cutoff,'목표일 종료 후 공개된 사후 판정과 출처 필요');
  require(Array.isArray(w.predictions)&&w.predictions.length===p.errors.length,'선택한 전체 모델 필요');
  const predictions=new Map();
  for(const x of w.predictions){
   require(exact(x,['modelId','seriesId','recordedAt','cycle'])&&cycleLabels.includes(x.cycle)&&!predictions.has(x.modelId),'모델별 국면 하나씩 필요');
   const f=originals.get(x.seriesId);
   require(f&&f.modelId===x.modelId&&f.ticker===raw.ticker&&f.mode===review.mode&&f.baseDate===w.baseDate&&f.targetDate===w.targetDate&&
    p.errors.some(e=>e.version===1&&e.seriesId===x.seriesId&&e.modelId===x.modelId&&e.modelVersion===f.modelVersion&&e.parametersHash===f.parametersHash)&&
    instant(x.recordedAt)!==null&&instant(x.recordedAt)===instant(f.issuedAt)&&instant(f.recordedAt)===instant(f.issuedAt)&&instant(f.issuedAt)<Date.parse(w.targetDate+'T00:00:00Z'),'최초 예측 식별자와 사전 기록시각 확인');
   predictions.set(x.modelId,x.cycle);
  }
  rows.set(w.baseDate,{actual:w.actual,availableAt:w.availableAt,source:w.source,predictions});
 }
 return {review,policy:raw.policy,rows};
}
