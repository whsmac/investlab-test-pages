// D6 early local inspection contract: only supplied source statements; no synthetic forecast path.
// User attestation is not independent source, rights, or historical availability verification.
import {scheduledDay,boundedSessions} from './phase2-bounded-sessions.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const text=(v,max=160)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
const exact=(r,keys)=>r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===keys.length&&keys.every(k=>Object.hasOwn(r,k));
const fields=['id','groupId','institution','ticker','publishedAt','target','precision','scenario','unit','value','baseDate','baseValue','sourceUrl','sourceTitle'];
const displayOnly=Symbol('institution target display');
function validate(r,mode){
 const interval=mode===displayOnly&&r?.unit==='index_points'&&r.value===null;
 const hasBounds=r!=null&&(Object.hasOwn(r,'targetLow')||Object.hasOwn(r,'targetHigh'));
 const keys=hasBounds?[...fields,'targetLow','targetHigh']:fields;
 if(hasBounds)req(r.unit==='index_points'&&Number.isFinite(r.targetLow)&&Number.isFinite(r.targetHigh)&&r.targetLow>0&&r.targetLow<r.targetHigh&&(interval||(r.targetLow<=r.value&&r.value<=r.targetHigh)),'원발표 목표지수 범위 오류');
 req((exact(r,keys)||exact(r,[...keys,'scenarioCondition']))&&['id','groupId','institution','scenario','sourceTitle'].every(k=>text(r[k],k==='sourceTitle'?500:160))&&['NDX','SPX'].includes(r.ticker)&&parseResearchInstant(r.publishedAt)!==null,'발표자료 식별 오류');
 // Optional exact source wording; never infer a missing condition or rename a scenario.
 if(Object.hasOwn(r,'scenarioCondition'))req(r.scenarioCondition===null||(typeof r.scenarioCondition==='string'&&r.scenarioCondition.trim().length>0&&r.scenarioCondition.length<=2000&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(r.scenarioCondition)),'원발표 시나리오 조건 오류');
 req((r.precision==='day'&&day(r.target))||(r.precision==='month'&&typeof r.target==='string'&&/^\d{4}-\d{2}$/.test(r.target)&&day(r.target+'-01'))||(r.precision==='year'&&typeof r.target==='string'&&/^\d{4}$/.test(r.target)&&day(r.target+'-01-01')),'목표시점 형식 오류');
 req(['index_points','return_pct','qualitative'].includes(r.unit),'전망 단위 오류');
 req(interval?hasBounds:r.unit==='qualitative'?text(r.value,2000):Number.isFinite(r.value)&&(r.unit==='index_points'?r.value>0:r.value>=-100),'전망 수치 오류');
 req((r.baseDate===null&&r.baseValue===null)||(day(r.baseDate)&&r.baseDate<=new Date(parseResearchInstant(r.publishedAt)).toISOString().slice(0,10)&&Number.isFinite(r.baseValue)&&r.baseValue>0),'수익률 기준 오류');
 let u;try{u=new URL(r.sourceUrl);}catch{throw Error('원본 링크 오류');}
 req(text(r.sourceUrl,2048)&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash,'원본 링크 오류');
 return Object.freeze({...r});
}
export function readInstitutionPacket(raw,{consent=false}={},mode){
 req(consent===true&&exact(raw,['format','records'])&&raw.format==='INVESTLAB_INSTITUTION_LOCAL_V1'&&Array.isArray(raw.records)&&raw.records.length<=1000,'본인 연구자료 이용 확인 및 파일 형식 필요');
 const rows=raw.records.map(r=>validate(r,mode));req(new Set(rows.map(r=>r.id)).size===rows.length,'발표 ID 중복');
 return rows;
}
function targetEnd(r){if(r.precision==='day')return r.target;const d=new Date((r.precision==='year'?r.target+'-01':r.target)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+(r.precision==='year'?12:1));d.setUTCDate(0);return d.toISOString().slice(0,10);}
export const afterInstitutionTarget=r=>new Date(parseResearchInstant(r.publishedAt)).toISOString().slice(0,10)>targetEnd(r);
function signature(r){return JSON.stringify([r.groupId,r.institution,r.ticker,r.precision,r.target,r.scenario,r.unit,r.unit==='return_pct'?r.baseDate:null,r.unit==='return_pct'?r.baseValue:null]);}
// Display-only audit. Exact wording is not proof of economic equivalence.
export function premiseWording(records){
 const words=new Set(records.map(x=>x.scenarioCondition??null));
 if(words.has(null))return 'missing';
 return words.size===1?'same':'different';
}
// Only the display boundary accepts null index values. Never substitute midpoint or zero.
export function readTargetDisplayPacket(raw,{consent=false,asOf}={}){
 const cutoff=parseResearchInstant(asOf);
 req(cutoff!==null,'조회 기준시각 오류');
 const display=readInstitutionPacket(raw,{consent},displayOnly).filter(r=>parseResearchInstant(r.publishedAt)<=cutoff);
 // Do not silently restore an older point or bridge over a range-only revision in scoring.
 const family=r=>JSON.stringify([r.groupId,r.ticker,r.target,r.precision,r.scenario,r.unit]);
 const held=new Set(display.filter(r=>r.value===null&&!afterInstitutionTarget(r)).map(family));
 return {display,scorable:display.filter(r=>r.value!==null&&!held.has(family(r)))};
}
export function inspectTargetDisplay(rows,opts){
 return inspectInstitutionStatements(rows,opts,displayOnly);
}
export function inspectInstitutionStatements(rows,{asOf,ticker,target='',scenario='',unit='index_points'}={},mode){
 req(Array.isArray(rows)&&parseResearchInstant(asOf)!==null&&['NDX','SPX'].includes(ticker)&&['index_points','return_pct','qualitative'].includes(unit),'비교 조건 오류');
 const cutoff=parseResearchInstant(asOf);
 const eligible=rows.map(r=>validate(r,mode)).filter(r=>r.ticker===ticker&&parseResearchInstant(r.publishedAt)<=cutoff);
 const scoped=eligible.filter(r=>(!target||r.target===target)&&(!scenario||r.scenario===scenario)&&r.unit===unit);
 const afterTarget=scoped.filter(afterInstitutionTarget);
 const selected=scoped.filter(r=>!afterTarget.includes(r));
 const groups=new Map();
 for(const r of selected){const key=signature(r),a=groups.get(key)??[];a.push(r);groups.set(key,a);}
 const latest=[];
 for(const a of groups.values()){
  a.sort((x,y)=>parseResearchInstant(y.publishedAt)-parseResearchInstant(x.publishedAt)||x.id.localeCompare(y.id));
  const r=a[0],same=a.filter(x=>parseResearchInstant(x.publishedAt)===parseResearchInstant(r.publishedAt));
  const currentStatementIds=same.map(x=>x.id);
  if(same.length>1){latest.push({record:r,comparisonStatus:'same-time-review',change:null,currentStatementIds,revisionStatus:'current-conflict',previousStatementIds:[]});continue;}
  const prev=a[1],prior=prev?a.filter(x=>parseResearchInstant(x.publishedAt)===parseResearchInstant(prev.publishedAt)):[],previousStatementIds=prior.map(x=>x.id);
  let revisionStatus=unit==='qualitative'?'qualitative':!prev?'first-supplied':prior.length!==1?'previous-conflict':unit==='return_pct'&&(r.baseDate===null||r.baseDate>=new Date(parseResearchInstant(prev.publishedAt)).toISOString().slice(0,10))?'baseline-not-prior':'comparable-local';
  if(r.value===null||prev?.value===null)revisionStatus='range-only';
  let change=revisionStatus==='comparable-local'?r.value-prev.value:null;
  if(change!==null&&!Number.isFinite(change)){change=null;revisionStatus='nonfinite-change';}
  latest.push({record:r,comparisonStatus:'source-review-required',change,changeUnit:unit==='index_points'?'points':unit==='return_pct'?'percentage-points':null,currentStatementIds,previousStatementIds,revisionStatus});
 }
 latest.sort((a,b)=>parseResearchInstant(b.record.publishedAt)-parseResearchInstant(a.record.publishedAt));
 return {latest,afterTargetCount:afterTarget.length,targets:[...new Set(eligible.map(r=>r.target))].sort(),receivedGroupCount:new Set(eligible.map(r=>r.groupId)).size,verifiedGroupCount:0,modelEligible:false,sourceVerified:false,forecastPath:null};
}

 // 27-8: display-only conversions on exact supplied closes; never rewrite original statements.
export function reviewInstitutionUnitConversion(records,{asOf,ticker,target='',since=null,observations=[],referenceDate,calendar=boundedSessions,consent=false}={}){
 const cutoff=parseResearchInstant(asOf),lower=since===null?null:parseResearchInstant(since);
 req(consent===true&&cutoff!==null&&['NDX','SPX'].includes(ticker)&&typeof target==='string'&&day(referenceDate)&&referenceDate<new Date(cutoff).toISOString().slice(0,10)&&(since===null||lower!==null&&lower<=cutoff),'지수·기준일·이용조건 확인 필요');
 req(Array.isArray(observations)&&observations.length<=100000,'관측 자료 범위 오류');
 const observed=new Map();for(const o of observations){req(o&&day(o.date)&&!observed.has(o.date)&&(o.close===null||Number.isFinite(o.close)&&o.close>0),'종가 자료 오류');observed.set(o.date,o.close);}
 // A declared price cannot make a known closure an eligible trading date.
 const closed=date=>['closed','weekend'].includes(scheduledDay(date,calendar));
 const referenceClosed=closed(referenceDate);
 const referenceValue=referenceClosed?null:observed.get(referenceDate)??null;
 const rows=readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true}).filter(r=>r.ticker===ticker&&r.unit!=='qualitative'&&(!target||r.target===target)&&parseResearchInstant(r.publishedAt)<=cutoff);
 const result=rows.map(r=>{
  const publishedDay=new Date(parseResearchInstant(r.publishedAt)).toISOString().slice(0,10);
  let impliedTarget=null,commonReturn=null,targetStatus='original-index',returnStatus='reference-missing';
  if(publishedDay>targetEnd(r))targetStatus='post-target';
  else if(r.unit==='index_points')impliedTarget=r.value;
  else if(r.baseDate===null)targetStatus='original-base-missing';
  else if(r.baseDate>=publishedDay)targetStatus='original-base-not-prior';
  else if(closed(r.baseDate))targetStatus='original-base-closed';
  else if(!Number.isFinite(observed.get(r.baseDate))||Math.abs(observed.get(r.baseDate)-r.baseValue)>1e-8*Math.max(1,r.baseValue))targetStatus='original-base-unmatched';
  else {const v=r.baseValue*(1+r.value/100);if(Number.isFinite(v)){impliedTarget=v;targetStatus='derived-local';}else targetStatus='nonfinite';}
  if(impliedTarget===null)returnStatus=targetStatus;
  else if(referenceDate>=publishedDay)returnStatus='reference-not-prior';
  else if(referenceClosed)returnStatus='reference-closed';
  else if(referenceValue!==null){const v=100*(impliedTarget/referenceValue-1);if(Number.isFinite(v)){commonReturn=v;returnStatus='derived-local';}else returnStatus='nonfinite';}
  return {record:r,impliedTarget,commonReturn,targetStatus,returnStatus};
 }).sort((a,b)=>parseResearchInstant(b.record.publishedAt)-parseResearchInstant(a.record.publishedAt)||a.record.id.localeCompare(b.record.id));
 // Revisions compare exact original series (including declared return base). Keep the
 // immediate prior slot even if it precedes the display window. No fallback across ambiguity.
 const groups=new Map();for(const x of result){const k=signature(x.record);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x);}
 for(const group of groups.values()){
  group.sort((a,b)=>parseResearchInstant(a.record.publishedAt)-parseResearchInstant(b.record.publishedAt)||a.record.id.localeCompare(b.record.id));
  const slots=[];for(const x of group){const time=parseResearchInstant(x.record.publishedAt);if(slots.at(-1)?.time===time)slots.at(-1).rows.push(x);else slots.push({time,rows:[x]});}
  for(const [i,slot] of slots.entries())for(const x of slot.rows){
   const prior=slots[i-1],p=prior?.rows[0];x.previousRecordId=null;x.targetChange=null;x.commonReturnChange=null;
   if(slot.rows.length!==1||prior?.rows.length!==1||!p||!Number.isFinite(x.impliedTarget)||!Number.isFinite(p.impliedTarget))continue;
   const points=x.impliedTarget-p.impliedTarget;if(!Number.isFinite(points))continue;x.previousRecordId=p.record.id;x.targetChange=points;
   if(Number.isFinite(x.commonReturn)&&Number.isFinite(p.commonReturn)){const delta=100*(points/referenceValue);if(Number.isFinite(delta))x.commonReturnChange=delta;}
  }
 }
 return {ticker,referenceDate,referenceClosed,referenceValue,rows:result.filter(x=>lower===null||parseResearchInstant(x.record.publishedAt)>=lower),sourceVerified:false,modelEligible:false,forecastAdjustment:null};
}
