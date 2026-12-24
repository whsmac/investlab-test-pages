// Local, declared warning cohort. No actual alert, trusted calendar or model promotion.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const id=v=>typeof v==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const price=v=>typeof v==='number'&&Number.isFinite(v)&&v>0&&v<=1e12;
const prob=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1;
const ratio=(n,d)=>d?n/d:null;
const mean=a=>ratio(a.reduce((s,v)=>s+v,0),a.length);
export function reviewWarningCohort(p,options={}){return reviewCohort(p,options,'down');}
// V1 remains unchanged. V2 declares a separate upward/downward event, not an inferred complementary probability.
export function reviewDirectionalWarningCohort(p,options={}){
 req(exact(p,['format','plan','observations','issues'])&&p.format==='INVESTLAB_DIRECTIONAL_WARNING_LOCAL_V1'&&exact(p.plan,['ticker','mode','horizon','direction','movePct','decisionThreshold','models','windows'])&&['up','down'].includes(p.plan.direction),'방향별 연구 규격 오류');
 const {direction,movePct,...plan}=p.plan;
 const r=reviewCohort({format:'INVESTLAB_WARNING_LOCAL_V1',plan:{...plan,dropPct:movePct},observations:p.observations,issues:p.issues},options,direction);
 const {dropPct,...rest}=r;
 return {...rest,direction,movePct:dropPct};
}
function reviewCohort(p,{consent=false,asOf}={},direction){
 const now=instant(asOf);
 req(consent===true&&now!==null&&exact(p,['format','plan','observations','issues'])&&p.format==='INVESTLAB_WARNING_LOCAL_V1','자료 형식 또는 이용조건 확인');
 const q=p.plan;
 req(exact(q,['ticker','mode','horizon','dropPct','decisionThreshold','models','windows'])&&['NDX','SPX'].includes(q.ticker)&&['declared-issued','historical-simulation'].includes(q.mode)&&[5,10,20,60,63,120,240,252].includes(q.horizon)&&typeof q.dropPct==='number'&&q.dropPct>0&&q.dropPct<100&&prob(q.decisionThreshold)&&q.decisionThreshold>0&&q.decisionThreshold<1,'급락 평가 조건 오류');
 req(Array.isArray(q.models)&&q.models.length>=2&&q.models.length<=6&&q.models.every(m=>exact(m,['id','version','parametersHash'])&&id(m.id)&&id(m.version)&&hash(m.parametersHash))&&new Set(q.models.map(m=>m.id)).size===q.models.length,'모델 정의 오류');
 req(Array.isArray(q.windows)&&q.windows.length<=2000&&Array.isArray(p.observations)&&p.observations.length<=30000&&Array.isArray(p.issues)&&p.issues.length<=12000,'자료 범위 초과');
 const windows=new Map();let prev='';
 for(const w of q.windows){
  req(exact(w,['anchor','issuedAt','inputAvailableThrough','sessions'])&&day(w.anchor)&&w.anchor>prev&&Array.isArray(w.sessions)&&w.sessions.length===q.horizon,'계획 평가일 오류');
  const issue=instant(w.issuedAt),input=instant(w.inputAvailableThrough);
  req(issue!==null&&input!==null&&input<=issue&&w.issuedAt.slice(0,10)>=w.anchor&&issue<=now,'평가 시점 오류');
  let d=w.anchor;
  for(const s of w.sessions){req(day(s)&&s>d,'계획 관측일 순서 오류');d=s;}
  // Strict date-level guard: no same-day issuance as first outcome.
  req(new Date(issue).toISOString().slice(0,10)<w.sessions[0]&&w.issuedAt.slice(0,10)<w.sessions[0],'결과 관측 이전 발행 필요');
  windows.set(w.anchor,w);prev=w.anchor;
 }
 const observations=new Map();
 for(const o of p.observations){
  req(exact(o,['date','close','availableAt','sourceRef'])&&day(o.date)&&price(o.close)&&instant(o.availableAt)!==null&&new Date(instant(o.availableAt)).toISOString().slice(0,10)>=o.date&&instant(o.availableAt)<=now&&id(o.sourceRef)&&!observations.has(o.date),'종가 자료 또는 중복 오류');
  observations.set(o.date,o);
 }
 const issues=new Map(),models=new Map(q.models.map(m=>[m.id,m]));
 for(const i of p.issues){
  req(exact(i,['anchor','modelId','modelVersion','parametersHash','inputHash','issuedAt','recordedAt','inputAvailableThrough','referenceClose','probability'])&&windows.has(i.anchor)&&models.has(i.modelId)&&hash(i.inputHash)&&price(i.referenceClose)&&prob(i.probability),'예측 자료 오류');
  const m=models.get(i.modelId),w=windows.get(i.anchor),key=i.anchor+'|'+i.modelId;
  req(i.modelVersion===m.version&&i.parametersHash===m.parametersHash&&instant(i.issuedAt)!==null&&instant(i.inputAvailableThrough)!==null&&instant(i.issuedAt)===instant(w.issuedAt)&&instant(i.inputAvailableThrough)===instant(w.inputAvailableThrough)&&instant(i.recordedAt)!==null&&instant(i.recordedAt)>=instant(i.issuedAt)&&instant(i.recordedAt)<=now&&!issues.has(key),'예측 버전/발행시점/중복 오류');
  // For claimed issuance, late recording is not eligible even as a local issued candidate.
  req(q.mode!=='declared-issued'||new Date(instant(i.recordedAt)).toISOString().slice(0,10)<w.sessions[0],'발행 입력기록이 결과기간 이후임');
  issues.set(key,i);
 }
 const today=new Date(now).toISOString().slice(0,10);
 const audit=[],paired=[];let plannedEnd='';
 for(const w of q.windows){
  const end=w.sessions.at(-1),row={anchor:w.anchor,end,status:null,actual:null,firstHitDate:null,firstHitSession:null,models:[]};
  // Keep all independent gaps even when an earlier exclusion takes precedence.
  const base=observations.get(w.anchor);
  const group=q.models.map(m=>issues.get(w.anchor+'|'+m.id));
  const observed=w.sessions.map(d=>observations.get(d));
  const missing=[],waiting=[];
  w.sessions.forEach((date,i)=>{if(!observed[i])(date<today?missing:waiting).push(date);});
  const baseline=!base?'missing':instant(base.availableAt)>instant(w.inputAvailableThrough)?'late':'ready';
  row.coverage={start:w.sessions[0],cutoff:w.inputAvailableThrough,issued:w.issuedAt,baseline,
   baselineAvailableAt:base?.availableAt??null,received:w.sessions.length-missing.length-waiting.length,missing,waiting,
   missingModels:q.models.filter((m,i)=>!group[i]).map(m=>m.id),
   mismatchedModels:baseline==='ready'?group.filter(i=>i&&i.referenceClose!==base.close).map(i=>i.modelId):[]};
  // Knowledge of a crossing survives a missing close or an overlap exclusion.
  // Never infer a non-event or a first-hit day from a partial path.
  const crosses=o=>{const pct=100*(o.close/base.close-1);return direction==='up'?pct>=q.dropPct-1e-10:pct<=-q.dropPct+1e-10;};
  if(baseline==='ready'){
   // availableAt was checked above, including observations received today.
   const known=observed.filter(Boolean);
   if(known.some(crosses)||(end<today&&known.length===observed.length))
    row.outcomeExposureDates=known.map(o=>o.date);
  }
  if(w.anchor<plannedEnd){row.status='overlap';audit.push(row);continue;}
  // Reserve the planned interval even if the forecast/outcome is missing.
  plannedEnd=end;
  if(baseline!=='ready'){row.status='baseline-unavailable';audit.push(row);continue;}
  if(end>=today){row.status='pending';audit.push(row);continue;}
  if(observed.some(o=>!o)){row.status='missing-observation';audit.push(row);continue;}
  const first=observed.findIndex(crosses);
  row.actual=first>=0;row.firstHitDate=first<0?null:w.sessions[first];row.firstHitSession=first<0?null:first+1;
  if(group.some(i=>!i)){row.status='missing-issue';audit.push(row);continue;}
  if(group.some(i=>i.referenceClose!==base.close)){row.status='reference-mismatch';audit.push(row);continue;}
  row.status='paired';
  row.timing=q.mode==='historical-simulation'?'simulation':
   group.every(i=>instant(i.recordedAt)===instant(i.issuedAt))?'at-issue':'delayed';
  row.issuedAt=w.issuedAt;
  row.hitAvailableAt=first<0?null:observed[first].availableAt;
  if(first>=0){
   // The first crossing cannot be established until every preceding close is known.
   const prefix=observed.slice(0,first+1);
   const known=Math.max(...prefix.map(o=>instant(o.availableAt)));
   row.confirmedAt=new Date(known).toISOString();
   row.extraHours=(known-instant(row.hitAvailableAt))/3600000;
   row.calendarDays=(Date.parse(row.firstHitDate)-Date.parse(row.anchor))/86400000;
  }
  row.models=group.map(i=>({modelId:i.modelId,probability:i.probability,recordedAt:i.recordedAt,
   hoursToAvailability:first<0||row.timing==='simulation'?null:(instant(row.hitAvailableAt)-instant(i.recordedAt))/3600000,
   warning:i.probability>=q.decisionThreshold}));
  paired.push(row);audit.push(row);
 }
 const metrics=warningMetrics(q.models,paired);
 const n=paired.length,eventCount=paired.filter(r=>r.actual).length;
 // Subset only after the original overlap reservation and completeness checks.
 const strict=paired.filter(r=>r.timing==='at-issue');
 const excluded={};
 for(const row of audit)if(row.status!=='paired')excluded[row.status]=(excluded[row.status]??0)+1;
 const timing={atIssue:strict.length,delayed:paired.filter(r=>r.timing==='delayed').length,
  simulation:paired.filter(r=>r.timing==='simulation').length,metrics:warningMetrics(q.models,strict)};
 return {comparisons:compareWarnings(q.models,paired),timing,excluded,ticker:q.ticker,mode:q.mode,horizon:q.horizon,dropPct:q.dropPct,decisionThreshold:q.decisionThreshold,plannedCount:q.windows.length,pairedCount:n,eventCount,nonEventCount:n-eventCount,audit,metrics,minimumSampleMet:n>=50&&eventCount>=10&&n-eventCount>=10,calendarVerified:false,planPreregistrationVerified:false,independentlyVerified:false,actualEvaluatedWindows:0,actualAlertsEnabled:false,modelPromotionAllowed:false};
}

// Shared metric calculation for validated common-cohort rows and their subsets.
export function warningMetrics(models,paired){
 return models.map(m=>{
  let tp=0,fp=0,tn=0,fn=0;const leads=[],brier=[],hours=[];
  for(const r of paired){
   const i=r.models.find(x=>x.modelId===m.id);
   brier.push((i.probability-Number(r.actual))**2);
   if(i.warning&&r.actual){tp++;leads.push(r.firstHitSession);if(Number.isFinite(i.hoursToAvailability))hours.push(i.hoursToAvailability);}
   else if(i.warning)fp++;else if(r.actual)fn++;else tn++;
  }
  return {meanHoursToAvailability:mean(hours),availabilityCount:hours.length,modelId:m.id,version:m.version,n:paired.length,tp,fp,tn,fn,recall:ratio(tp,tp+fn),missRate:ratio(fn,tp+fn),precision:ratio(tp,tp+fp),falsePositiveRate:ratio(fp,fp+tn),falseDiscoveryRate:ratio(fp,tp+fp),brier:mean(brier),meanLeadSessions:mean(leads),leadCount:leads.length,leadMin:leads.length?Math.min(...leads):null,leadMax:leads.length?Math.max(...leads):null};
 });
}

// Only compare models on the same reserved windows. Each window has one shared issue time.
function compareWarnings(models,paired){
 const result=[];
 const counts=()=>({both:0,leftOnly:0,rightOnly:0,neither:0});
 for(let a=0;a<models.length;a++)for(let b=a+1;b<models.length;b++){
  const events=counts(),quiet=counts(),common=[],recordGap=[];
  for(const row of paired){
   const left=row.models[a],right=row.models[b];
   const key=left.warning?(right.warning?'both':'leftOnly'):(right.warning?'rightOnly':'neither');
   (row.actual?events:quiet)[key]++;
   if(!row.actual||key!=='both')continue;
   common.push(row);
   if(row.timing!=='simulation')recordGap.push((instant(right.recordedAt)-instant(left.recordedAt))/3600000);
  }
  result.push({left:models[a].id,right:models[b].id,events,quiet,
   sessions:mean(common.map(r=>r.firstHitSession)),days:mean(common.map(r=>r.calendarDays)),
   gaps:common.filter(r=>r.calendarDays>r.firstHitSession).length,
   late:common.filter(r=>r.extraHours>0).length,earlierByHours:mean(recordGap)});
 }
 return result;
}

// 25-68. Independently declared probabilities. Both thresholds can be crossed
// in a single window, so neither direction is the complement of the other.
export function compareWarningDirections(first,second,options){
 const a=reviewDirectionalWarningCohort(first,options),b=reviewDirectionalWarningCohort(second,options);
 req(a.direction!==b.direction,'급등과 급락 파일을 각각 선택하세요');
 req(a.ticker===b.ticker&&a.mode===b.mode&&a.horizon===b.horizon,'지수·발행 구분·관측기간 불일치');
 const [up,down]=a.direction==='up'?[first,second]:[second,first];
 const models=up.plan.models;
 req(models.length===down.plan.models.length&&models.every(m=>down.plan.models.some(n=>
  n.id===m.id&&n.version===m.version&&n.parametersHash===m.parametersHash)),'모델·버전·설정 불일치');
 function index(p,r){
  return {
   audit:new Map(r.audit.map(w=>[w.anchor,w])),
   windows:new Map(p.plan.windows.map(w=>[w.anchor,w])),
   prices:new Map(p.observations.map(o=>[o.date,o])),
   issues:new Map(p.issues.map(i=>[i.anchor+'|'+i.modelId,i]))
  };
 }
 const u=index(up,a.direction==='up'?a:b),d=index(down,a.direction==='up'?b:a);
 const anchors=[...new Set([...u.audit.keys(),...d.audit.keys()])].sort();
 const included=[],excluded=[];
 for(const anchor of anchors){
  const x=u.audit.get(anchor),y=d.audit.get(anchor);
  const evidence=row=>row?{end:row.end,status:row.status,coverage:row.coverage}:null;
  const omit=(reason,conflicts=[])=>excluded.push({anchor,reason,up:x?.status??null,down:y?.status??null,
   plans:{up:evidence(x),down:evidence(y)},conflicts});
  if(x?.status!=='paired'||y?.status!=='paired'){omit('평가 가능 기간 불일치');continue;}
  const left=u.windows.get(anchor),right=d.windows.get(anchor);
  const differentDates=left.sessions.flatMap((date,i)=>date===right.sessions[i]?[]:[{session:i+1,up:date,down:right.sessions[i]}]);
  if(differentDates.length){omit('계획 관측일 불일치',differentDates);continue;}
  const forecasts=[];
  for(const {id} of models){
   const k=anchor+'|'+id,l=u.issues.get(k),r=d.issues.get(k);
   const fields=['inputAvailableThrough','issuedAt','recordedAt'].filter(f=>instant(l[f])!==instant(r[f]));
   if(l.inputHash!==r.inputHash)fields.push('inputHash');
   if(fields.length)forecasts.push({modelId:id,fields});
  }
  const prices=[];
  for(const date of [anchor,...left.sessions]){
   const l=u.prices.get(date),r=d.prices.get(date);
   const fields=['close','sourceRef'].filter(f=>l[f]!==r[f]);
   if(instant(l.availableAt)!==instant(r.availableAt))fields.push('availableAt');
   if(fields.length)prices.push({date,fields});
  }
  if(forecasts.length||prices.length){
   omit(forecasts.length?'입력 또는 발행·기록 시점 불일치':'종가·출처·가용시각 불일치',[...forecasts,...prices]);
   continue;
  }
  included.push({up:x,down:y});
 }
 const category=(u,d)=>u?(d?'both':'up'):(d?'down':'neither');
 function joint(rows,model){
  const cells=new Map();
  for(const {up:x,down:y} of rows){
   const a=x.models.find(m=>m.modelId===model.id),b=y.models.find(m=>m.modelId===model.id);
   const signal=category(a.warning,b.warning),outcome=category(x.actual,y.actual);
   const key=signal+'|'+outcome;
   if(!cells.has(key))cells.set(key,{signal,outcome,periods:[]});
   const dates=u.windows.get(x.anchor).sessions;
   cells.get(key).periods.push({anchor:x.anchor,end:x.end,up:x.firstHitDate,down:y.firstHitDate,
    gap:outcome==='both'?Math.abs(dates.indexOf(x.firstHitDate)-dates.indexOf(y.firstHitDate)):null,
    upProbability:a.probability,downProbability:b.probability,timing:x.timing});
  }
  return {modelId:model.id,version:model.version,cells:[...cells.values()]};
 }
 function summary(rows){
  const side=(key,p)=>{
   const sample=rows.map(x=>x[key]),events=sample.filter(w=>w.actual).length;
   return {movePct:p.plan.movePct,threshold:p.plan.decisionThreshold,events,
    minimumSampleMet:sample.length>=50&&events>=10&&sample.length-events>=10,metrics:warningMetrics(models,sample)};
  };
  const both=rows.filter(x=>x.up.actual&&x.down.actual);
  return {n:rows.length,joint:models.map(m=>joint(rows,m)),up:side('up',up),down:side('down',down),both:both.length,
   upFirst:both.filter(x=>x.up.firstHitDate<x.down.firstHitDate).length,
   neither:rows.filter(x=>!x.up.actual&&!x.down.actual).length};
 }
 return {ticker:a.ticker,mode:a.mode,horizon:a.horizon,planned:anchors.length,excluded,
  all:summary(included),atIssue:summary(included.filter(x=>x.up.timing==='at-issue'&&x.down.timing==='at-issue')),
  periods:included.map(x=>({anchor:x.up.anchor,end:x.up.end,up:x.up.firstHitDate,down:x.down.firstHitDate,timing:x.up.timing})),
  calendarVerified:false,independentlyVerified:false,actualAlertsEnabled:false,modelPromotionAllowed:false};
}

// Read a single anchor only from the selected comparison cohort.
export function directionalAnchorReview(report,scope,anchor){
 if(!['all','atIssue'].includes(scope)||!anchor)throw Error('비교 대상과 기준일 확인 필요');
 const excluded=report.excluded.find(x=>x.anchor===anchor);
 if(excluded)return {state:'excluded',excluded};
 const period=report.periods.find(x=>x.anchor===anchor);
 if(!period)return {state:'absent'};
 if(scope==='atIssue'&&period.timing!=='at-issue')return {state:'outside'};
 const models=report[scope].joint.map(m=>{
  for(const cell of m.cells){
   const x=cell.periods.find(row=>row.anchor===anchor);
   if(x)return {id:m.modelId,version:m.version,signal:cell.signal,outcome:cell.outcome,
    upProbability:x.upProbability,downProbability:x.downProbability,gap:x.gap};
  }
  throw Error('공통 기간과 모델별 비교 기록 불일치');
 });
 return {state:'included',period,models};
}
