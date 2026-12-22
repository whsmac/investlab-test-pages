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
 const audit=[],paired=[];let plannedEnd='';
 for(const w of q.windows){
  const end=w.sessions.at(-1),row={anchor:w.anchor,end,status:null,actual:null,firstHitDate:null,firstHitSession:null,models:[]};
  if(w.anchor<plannedEnd){row.status='overlap';audit.push(row);continue;}
  // Reserve the planned interval even if the forecast/outcome is missing.
  plannedEnd=end;
  const base=observations.get(w.anchor);
  const observed=w.sessions.map(d=>observations.get(d));
  if(!base||instant(base.availableAt)>instant(w.inputAvailableThrough)){row.status='baseline-unavailable';audit.push(row);continue;}
  if(end>=new Date(now).toISOString().slice(0,10)){row.status='pending';audit.push(row);continue;}
  if(observed.some(o=>!o)){row.status='missing-observation';audit.push(row);continue;}
  const first=observed.findIndex(o=>{const pct=100*(o.close/base.close-1);return direction==='up'?pct>=q.dropPct-1e-10:pct<=-q.dropPct+1e-10;});
  row.actual=first>=0;row.firstHitDate=first<0?null:w.sessions[first];row.firstHitSession=first<0?null:first+1;
  const group=q.models.map(m=>issues.get(w.anchor+'|'+m.id));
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
