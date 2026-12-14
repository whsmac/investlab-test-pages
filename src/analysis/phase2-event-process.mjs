import {CORE_INDICATORS,RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const PROCESS_FORMAT='INVESTLAB_EVENT_PROCESS_LOCAL_V1';
export const PROCESS_STAGES=Object.freeze([['structure','구조적 위험 누적'],['early','초기 이상징후'],['compound','복합 위험 확대'],['trigger','촉발 사건'],['spread','위험 확산'],['recovery','안정 및 회복']].map(Object.freeze));
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,160}$/.test(s);
const note=s=>typeof s==='string'&&s.trim().length>0&&s.length<=500;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
const domainIds=new Set(RISK_DOMAINS.map(x=>x.id)),indicators=new Map(CORE_INDICATORS.map(x=>[x.id,x]));
const stageIds=new Set(PROCESS_STAGES.map(x=>x[0]));
function https(s){try{const u=new URL(s);return typeof s==='string'&&s.length<=1000&&u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
export function reviewEventProcess(p,{event,consent=false,asOf}={}){
 req(consent===true&&event&&token(event.id)&&['NDX','SPX'].includes(event.ticker)&&day(event.date)&&instant(asOf)!==null&&Date.parse(event.date+'T00:00:00Z')<=instant(asOf),'사건 및 이용조건 확인');
 req(exact(p,['format','eventId','ticker','eventDate','caseType','evidence','stages'])&&p.format===PROCESS_FORMAT&&p.eventId===event.id&&p.ticker===event.ticker&&p.eventDate===event.date&&['gradual-hypothesis','sudden-hypothesis','unknown'].includes(p.caseType),'사건 식별자·지수·날짜 불일치');
 req(Array.isArray(p.evidence)&&p.evidence.length<=200,'근거 목록 오류');
 const cutoff=Date.parse(event.date+'T00:00:00Z'),now=instant(asOf),ids=new Map();
 for(const e of p.evidence){
  req(exact(e,['id','domainId','indicatorId','observedDate','publishedAt','availableAt','sourceUrl','sourceVersion','claim','stance'])&&token(e.id)&&!ids.has(e.id)&&domainIds.has(e.domainId)&&(e.indicatorId===null||indicators.get(e.indicatorId)?.domainId===e.domainId)&&day(e.observedDate)&&https(e.sourceUrl)&&token(e.sourceVersion)&&note(e.claim)&&['supports','contradicts','context'].includes(e.stance),'근거 형식 오류');
  const published=instant(e.publishedAt),available=e.availableAt===null?null:instant(e.availableAt);
  req(published!==null&&published<=now&&Date.parse(e.observedDate+'T00:00:00Z')<=published&&(e.availableAt===null||available!==null&&available>=published&&available<=now),'근거 관측/공개/가용시각 오류');
  ids.set(e.id,{...e,declaredPrior:available!==null&&available<cutoff,availabilityVerified:false});
 }
 req(exact(p.stages,[...stageIds]),'6단계 연구 구분 필요');
 const stages=PROCESS_STAGES.map(([id,label])=>{
  const s=p.stages[id];req(exact(s,['status','note','evidenceIds'])&&['hypothesis','unknown','not-applicable'].includes(s.status)&&(s.note===null||note(s.note))&&Array.isArray(s.evidenceIds)&&new Set(s.evidenceIds).size===s.evidenceIds.length&&s.evidenceIds.every(k=>ids.has(k)),'단계별 연구 기록 오류');
  req(s.status==='hypothesis'?note(s.note)&&s.evidenceIds.length>0:s.status==='not-applicable'?note(s.note)&&s.evidenceIds.length===0:s.evidenceIds.length===0,'가설 근거 또는 미적용 사유 필요');
  return {id,label,status:s.status,note:s.note,evidence:s.evidenceIds.map(k=>ids.get(k))};
 });
 // Earliest supplied supporting candidate for pre-event stages only, never inferred from hindsight.
 const preStages=stages.filter(s=>['structure','early','compound'].includes(s.id));
 const preEvidence=[...new Map(preStages.flatMap(s=>s.evidence).map(e=>[e.id,e])).values()];
 const prior=preEvidence.filter(e=>e.stance==='supports'&&e.declaredPrior).sort((a,b)=>instant(a.availableAt)-instant(b.availableAt)||a.id.localeCompare(b.id));
 // Exact declared URL grouping is descriptive, not source identity or independence verification.
 const priorAll=preEvidence.filter(e=>e.declaredPrior),sources=new Map();
 for(const e of priorAll){
  if(!sources.has(e.sourceUrl))sources.set(e.sourceUrl,{versions:new Set(),stances:new Set()});
  const group=sources.get(e.sourceUrl);group.versions.add(e.sourceVersion);group.stances.add(e.stance);
 }
 const priorReview={
  cutoffAt:new Date(cutoff).toISOString(),
  distinctEvidenceCount:preEvidence.length,
  supports:prior.length,contradicts:priorAll.filter(e=>e.stance==='contradicts').length,context:priorAll.filter(e=>e.stance==='context').length,
  missingAvailability:preEvidence.filter(e=>e.availableAt===null).length,
  sameDayOrLater:preEvidence.filter(e=>e.availableAt!==null&&!e.declaredPrior).length,
  declaredUrlCount:sources.size,
  declaredUrlVersionCount:[...sources.values()].reduce((n,g)=>n+g.versions.size,0),
  mixedStanceUrlCount:[...sources.values()].filter(g=>g.stances.has('supports')&&g.stances.has('contradicts')).length,
  independentSourcesVerified:false
 };
 const earliest=prior[0]??null,leadCalendarDays=earliest?Math.round((cutoff-Date.parse(new Date(instant(earliest.availableAt)).toISOString().slice(0,10)+'T00:00:00Z'))/86400000):null;
 return {event:{...event},caseType:p.caseType,stages,earliest,leadCalendarDays,priorEvidenceCount:prior.length,priorReview,sourceVerified:false,causalityVerified:false,actualFirstSignalKnown:false,modelEligible:false};
}

 // Compare supplied evidence versions without treating a later discovery as a pre-event prediction.
export function compareEventProcessRevisions(previous,next,{event,consent=false,previousAsOf,asOf}={}){
 req(consent===true&&instant(previousAsOf)!==null&&instant(asOf)!==null&&instant(previousAsOf)<instant(asOf),'재검토 시점 순서 오류');
 const a=reviewEventProcess(previous,{event,consent,asOf:previousAsOf}),b=reviewEventProcess(next,{event,consent,asOf});
 const prior=new Map(previous.evidence.map(e=>[e.id,e])),current=new Map(next.evidence.map(e=>[e.id,e]));
 // Immutable originals: corrections must carry a new evidence ID; do not drop contrary evidence.
 for(const [id,e] of prior){const n=current.get(id);req(n&&Object.keys(e).every(k=>Object.is(e[k],n[k])),'기존 근거 원본 누락 또는 변경: '+id);}
 const added=next.evidence.filter(e=>!prior.has(e.id)).map(e=>({id:e.id,domainId:e.domainId,sourceVersion:e.sourceVersion,stance:e.stance,availableAt:e.availableAt,availability:'newly-supplied',previouslyKnown:false,declaredPreEvent:e.availableAt!==null&&instant(e.availableAt)<Date.parse(event.date+'T00:00:00Z')}));
 const changedStages=b.stages.filter((s,i)=>{const old=a.stages[i];return s.status!==old.status||s.note!==old.note||JSON.stringify(s.evidence.map(e=>e.id).sort())!==JSON.stringify(old.evidence.map(e=>e.id).sort());}).map(s=>s.id);
 return {event:{id:event.id,ticker:event.ticker,date:event.date},previousAsOf,asOf,added,changedStages,caseTypeChanged:a.caseType!==b.caseType,reviewRequired:added.length>0||changedStages.length>0||a.caseType!==b.caseType,previousReview:a.priorReview,currentReview:b.priorReview,sourceVerified:false,automaticReanalysis:false,modelEligible:false,alertEligible:false};
}

// Portable, user-controlled history. Imported timestamps are declarations,
// not authenticated past records. Recompute every review and diff on import.
export const PROCESS_HISTORY_FORMAT='INVESTLAB_EVENT_PROCESS_HISTORY_LOCAL_V1';
export const MAX_PROCESS_VERSIONS=10;
export function readEventProcessHistory(raw,{event,consent=false,asOf}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&exact(raw,['format','event','versions'])&&raw.format===PROCESS_HISTORY_FORMAT&&event&&exact(raw.event,['id','ticker','date'])&&['id','ticker','date'].every(k=>raw.event[k]===event[k])&&Array.isArray(raw.versions)&&raw.versions.length>=1&&raw.versions.length<=MAX_PROCESS_VERSIONS,'백업 사건·이용조건·버전 범위 확인');
 const history=[];
 for(const v of raw.versions){
  req(exact(v,['version','asOf','packet'])&&v.version===history.length+1&&instant(v.asOf)!==null&&instant(v.asOf)<=now,'백업 버전·시각 오류');
  const packet=JSON.parse(JSON.stringify(v.packet));
  const review=reviewEventProcess(packet,{event,consent:true,asOf:v.asOf});
  const prev=history.at(-1),diff=prev?compareEventProcessRevisions(prev.packet,packet,{event,consent:true,previousAsOf:prev.asOf,asOf:v.asOf}):null;
  req(!diff||diff.reviewRequired,'변경 없는 백업 버전');
  history.push({packet,asOf:v.asOf,review,diff,restored:true});
 }
 return {history,authenticatedHistory:false,sourceVerified:false,modelEligible:false,alertEligible:false};
}
export function exportEventProcessHistory(history,{event,consent=false,asOf}={}){
 req(Array.isArray(history),'백업 기록 오류');
 const raw={format:PROCESS_HISTORY_FORMAT,event:{id:event?.id,ticker:event?.ticker,date:event?.date},versions:history.map((v,i)=>({version:i+1,asOf:v.asOf,packet:v.packet}))};
 readEventProcessHistory(raw,{event,consent,asOf});
 return JSON.parse(JSON.stringify(raw));
}
