// D6 21-1~10, 23-239, 27-24~30. Local metadata review; no network or operational notification.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const instant=parseResearchInstant;
const text=(v,max=300)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max;
const key=v=>text(v,100)&&/^[A-Za-z0-9._-]+$/.test(v);
const url=v=>{try{const u=new URL(v);return text(v,2048)&&u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
export const BLOOMBERG_SOURCES=Object.freeze([
 ['bloomberg-economics','Bloomberg Economics','https://www.bloomberg.com/'],['bloomberg-intelligence','Bloomberg Intelligence','https://www.bloomberg.com/'],['bloomberg-news','Bloomberg News','https://www.bloomberg.com/'],['bloomberg-consensus','Bloomberg 설문·컨센서스','https://www.bloomberg.com/']
].map(([id,name,sourceUrl])=>Object.freeze({id,groupId:'bloomberg',name,sourceUrl,cadence:'daily',rights:'unverified',route:'none',permissionRef:null,paid:false,paidApproved:false})));
const sourcesFields=['id','groupId','name','sourceUrl','cadence','rights','route','permissionRef','paid','paidApproved'];
export function validateSource(s){
 req(exact(s,sourcesFields)&&key(s.id)&&key(s.groupId)&&text(s.name)&&url(s.sourceUrl)&&['daily','weekly','monthly','quarterly','annual','on-release'].includes(s.cadence)&&['unverified','restricted','authorized'].includes(s.rights)&&['none','official-api','official-feed','licensed-provider'].includes(s.route)&&(s.permissionRef===null||text(s.permissionRef,500))&&typeof s.paid==='boolean'&&typeof s.paidApproved==='boolean','수집처 형식 오류');
 if(s.id.startsWith('bloomberg-'))req(s.groupId==='bloomberg','블룸버그 그룹 식별 오류');
 return {...s};
}
export function automaticGate(s){
 s=validateSource(s);
 if(s.rights!=='authorized'||!s.permissionRef||s.route==='none')return {allowed:false,reason:'rights-review'};
 if(s.paid&&!s.paidApproved)return {allowed:false,reason:'paid-approval'};
 return {allowed:true,reason:'declared-permission-only'};
}
// Declared permission is NOT independent verification, and this module has no transport.
const jobFields=['id','sourceId','documentKey','title','publishedAt','sourceUrl','needed','purpose','priority'];
function validateJob(j,sourceIds){
 req(exact(j,jobFields)&&key(j.id)&&sourceIds.has(j.sourceId)&&key(j.documentKey)&&text(j.title,500)&&(j.publishedAt===null||instant(j.publishedAt)!==null)&&url(j.sourceUrl)&&text(j.needed,500)&&text(j.purpose,500)&&['high','normal'].includes(j.priority),'자료 요청 정의 오류');
 return {...j};
}
const attemptFields=['id','jobId','at','kind','reason','versionRef'];
const kinds=['transient-failure','rights-blocked','no-new-release','explicit-nonpublication','auto-acquired','manual-submitted','verified','rejected'];
const currentStates=['not-checked','retry-pending','repeated-failure','rights-blocked','no-new-release','explicit-nonpublication','review-pending','verified','rejected'];
// A submission closes a transport failure only. Its review may still fail.
function failureHistory(events){
 const runs=[];
 let run=null;
 for(const e of events){
  if(e.kind==='transient-failure'){
   if(!run){
    run={start:e.at,failures:0,outcome:null,endedAt:null,versionRef:null};
    runs.push(run);
   }
   run.failures++;
   run.lastFailure=e.at;
  }else if(run){
   run.outcome=e.kind;
   run.endedAt=e.at;
   if(['manual-submitted','auto-acquired'].includes(e.kind))run.versionRef=e.versionRef;
   run=null;
  }
 }
 return runs;
}

// A declared hash is only metadata: do not infer identity from URL or an opaque
// version label, merge requests, or treat a match as source/rights verification.
function sameFileReferences(results){
 const byHash=new Map();
 let unidentifiedRequests=0;
 for(const r of results){
  r.duplicateReference=null;
  if(r.acquiredAt===null)continue;
  const sha=r.versionRef?.match(/^(?:sha256:)?([a-f0-9]{64})$/i)?.[1].toLowerCase();
  if(!sha){unidentifiedRequests++;continue;}
  if(!byHash.has(sha))byHash.set(sha,[]);
  byHash.get(sha).push(r);
 }
 let duplicateRequests=0,reviewedDeclaredHashes=0;
 for(const [sha256,rs] of byHash){
  // Prefer a completed local input review, then stable chronological request
  // order. This is a reference, not an authoritative or independent evaluation.
  rs.sort((a,b)=>Number(b.state==='verified')-Number(a.state==='verified')||
   instant(a.acquiredAt)-instant(b.acquiredAt)||a.id.localeCompare(b.id));
  const reference=rs[0];if(reference.state==='verified')reviewedDeclaredHashes++;
  for(const r of rs.slice(1)){r.duplicateReference={referenceJobId:reference.id,sha256};duplicateRequests++;}
 }
 return {declaredHashes:byHash.size,duplicateRequests,unidentifiedRequests,reviewedDeclaredHashes};
}

export function reviewCollectionPacket(packet,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(packet,['format','sources','jobs','events'])&&packet.format==='INVESTLAB_COLLECTION_LOCAL_V1'&&Array.isArray(packet.sources)&&packet.sources.length<=500&&Array.isArray(packet.jobs)&&packet.jobs.length<=2000&&Array.isArray(packet.events)&&packet.events.length<=10000,'로컬 자료 이용 확인 및 형식 필요');
 const custom=packet.sources.map(validateSource),ids=new Set(custom.map(s=>s.id));req(ids.size===custom.length,'수집처 ID 중복');
 const sources=[...custom,...BLOOMBERG_SOURCES.filter(s=>!ids.has(s.id))],bySource=new Map(sources.map(s=>[s.id,s]));
 const jobs=packet.jobs.map(j=>validateJob(j,bySource)),byJob=new Map(jobs.map(j=>[j.id,j]));
 req(byJob.size===jobs.length&&new Set(jobs.map(j=>bySource.get(j.sourceId).groupId+'|'+j.documentKey)).size===jobs.length,'동일 그룹 원자료 요청 중복');
 const eventIds=new Set(),byEvents=new Map();
 for(const e of packet.events){
  req(exact(e,e?.kind==='explicit-nonpublication'?[...attemptFields,'evidence']:attemptFields)&&key(e.id)&&!eventIds.has(e.id)&&byJob.has(e.jobId)&&instant(e.at)!==null&&kinds.includes(e.kind)&&text(e.reason,500)&&(e.versionRef===null||text(e.versionRef,500)),'수집 상태기록 오류');
  if(e.kind==='explicit-nonpublication'){const j=byJob.get(e.jobId);req(e.versionRef===null&&exact(e.evidence,['sourceUrl','quote'])&&e.evidence.sourceUrl===j.sourceUrl&&text(e.evidence.quote,1000)&&(j.publishedAt===null||instant(j.publishedAt)>instant(e.at)),'미발표 원문 근거 또는 시점 불일치');}
  eventIds.add(e.id);if(instant(e.at)>instant(asOf))continue;
  if(!byEvents.has(e.jobId))byEvents.set(e.jobId,[]);byEvents.get(e.jobId).push(e);
 }
 const results=jobs.map(j=>{
  const s=bySource.get(j.sourceId),gate=automaticGate(s),events=(byEvents.get(j.id)??[]).slice().sort((a,b)=>instant(a.at)-instant(b.at));
  req(new Set(events.map(e=>instant(e.at))).size===events.length,'동일 시각 상태 충돌');
  let state='not-checked',failures=0,version=null,origin=null,lastFailure=null,acquiredAt=null;
  for(const e of events){
   req(state!=='verified','검증 완료 후 변경은 새 버전 연구기록으로 등록');
   if(['transient-failure','no-new-release','auto-acquired'].includes(e.kind))req(gate.allowed,'자동 접근 허용 근거 없음');
   if(e.kind==='transient-failure'){req(!version,'등록 자료 검증 대기 중');failures++;lastFailure=e;state=failures>=2?'repeated-failure':'retry-pending';}
   else if(e.kind==='rights-blocked'){req(!version,'등록 자료 검증 대기 중');failures=0;lastFailure=e;state='rights-blocked';}
   else if(e.kind==='no-new-release'){req(!version,'등록 자료 검증 대기 중');failures=0;lastFailure=null;state='no-new-release';}
   else if(e.kind==='explicit-nonpublication'){req(!version,'등록 자료 검증 대기 중');failures=0;lastFailure=null;state='explicit-nonpublication';}
   else if(e.kind==='auto-acquired'||e.kind==='manual-submitted'){req(e.versionRef&&!version,'등록 버전 필요 또는 중복 등록');
    req(j.publishedAt===null||instant(j.publishedAt)<=instant(e.at),'발표 전 확보 기록 오류');
    // A received document ends the transport failure streak, even if review later rejects it.
    failures=0;lastFailure=null;version=e.versionRef;acquiredAt=e.at;origin=e.kind==='auto-acquired'?'automatic':'manual';state='review-pending';}
   else if(e.kind==='verified'||e.kind==='rejected'){req(state==='review-pending'&&version===e.versionRef,'등록 버전과 검토 결과 불일치');if(e.kind==='verified')state='verified';else {state='rejected';version=null;origin=null;acquiredAt=null;lastFailure=e;}}
  }
  const needsManual=j.priority==='high'&&['repeated-failure','rights-blocked','rejected'].includes(state);
  const last=events.at(-1);const nonpublicationEvidence=state==='explicit-nonpublication'?{...last.evidence,at:last.at}:null;
  const eventCounts=Object.fromEntries(kinds.map(k=>[k,events.filter(e=>e.kind===k).length]));
  const attemptsForVersion=version===null?[]:events.filter(e=>
   (e.kind==='manual-submitted'||e.kind==='auto-acquired')&&e.versionRef===version);
  const firstSubmittedAt=attemptsForVersion[0]?.at??null;
  return {...j,failureHistory:failureHistory(events),firstSubmittedAt,resubmissions:Math.max(0,attemptsForVersion.length-1),sourceName:s.name,groupId:s.groupId,state,nonpublicationEvidence,eventCount:events.length,eventCounts,attempts:failures,lastAttemptAt:events.at(-1)?.at??null,lastFailureReason:lastFailure?.reason??null,versionRef:version,origin,acquiredAt,manualRequest:needsManual?{requestId:'REQ-'+j.id,sourceUrl:j.sourceUrl,reason:lastFailure?.reason??null}:null,gate,independentlyVerified:false};
 });
 const fileIdentitySummary=sameFileReferences(results);
 // Residual 93: counts are current supplied records only, not independent acquisitions.
 const recentFrom=instant(asOf)-7*86400000;
 const counts=rs=>{
  const retained=rs.filter(r=>r.acquiredAt!==null),latest=retained.slice().sort((a,b)=>instant(b.acquiredAt)-instant(a.acquiredAt)||a.id.localeCompare(b.id))[0];
  const stateCounts=Object.fromEntries(currentStates.map(k=>[k,rs.filter(r=>r.state===k).length]));
  const eventCounts=Object.fromEntries(kinds.map(k=>[k,rs.reduce((n,r)=>n+r.eventCounts[k],0)]));
  const updated=rs.filter(r=>r.lastAttemptAt!==null);
  const newest=Math.max(...updated.map(r=>instant(r.lastAttemptAt)));
  const lastUpdates=updated.filter(r=>instant(r.lastAttemptAt)===newest)
   .sort((a,b)=>a.id.localeCompare(b.id))
   .map(r=>({id:r.id,title:r.title,state:r.state,at:r.lastAttemptAt}));
  return {lastUpdates,requestCount:rs.length,checkedRequestCount:rs.filter(r=>r.eventCount>0).length,retainedRequestCount:retained.length,stateCounts,eventCount:rs.reduce((n,r)=>n+r.eventCount,0),eventCounts,automaticCount:retained.filter(r=>r.origin==='automatic').length,manualCount:retained.filter(r=>r.origin==='manual').length,recentCount:retained.filter(r=>instant(r.firstSubmittedAt)>recentFrom).length,
   priorVersionResubmitted:retained.filter(r=>instant(r.firstSubmittedAt)<=recentFrom&&instant(r.acquiredAt)>recentFrom).length,
   recentSubmissions:retained.filter(r=>instant(r.acquiredAt)>recentFrom).length,
   reviewPendingCount:retained.filter(r=>r.state==='review-pending').length,reviewCompleteCount:retained.filter(r=>r.state==='verified').length,manualRequestCount:rs.filter(r=>r.manualRequest).length,latest:latest?{id:latest.id,title:latest.title,acquiredAt:latest.acquiredAt,publishedAt:latest.publishedAt,state:latest.state}:null};
 };
 const groups=[...new Set(sources.map(s=>s.groupId))].map(groupId=>({groupId,sourceCount:sources.filter(s=>s.groupId===groupId).length,...counts(results.filter(r=>r.groupId===groupId))}));
 const collectionSummary={asOf,recentFrom:new Date(recentFrom).toISOString(),...counts(results),groups,independentlyVerified:false};
 const missingReports=importantMissingReports(packet,results,asOf);
 return {missingReports,collectionSummary,fileIdentitySummary,sources,results,registeredSourceCount:sources.length,registeredGroupCount:new Set(sources.map(s=>s.groupId)).size,registryComplete:false,manualRequests:results.filter(r=>r.manualRequest),localReviewCompleteCount:results.filter(r=>r.state==='verified').length,independentVerifiedCount:0,automaticTransportEnabled:false,notificationEnabled:false,modelEligible:false};
}

// Fed local status exchange: a user-supplied observation summary, not a verified acquisition.
const FED_IDS=['fed-monetary','fed-speeches','fed-notes'];
const FED_STATUS=['not-checked','metadata-changes','no-metadata-change','empty-feed','access-blocked','rate-limited','http-failure','transport-failure','format-review'];
export function reviewFedStatus(packet,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(packet,['format','asOf','sources','independentlyVerified','modelEligible'])&&packet.format==='INVESTLAB_FED_STATUS_V1'&&instant(packet.asOf)!==null&&instant(packet.asOf)<=instant(asOf)&&packet.independentlyVerified===false&&packet.modelEligible===false&&Array.isArray(packet.sources)&&packet.sources.length===3,'연준 상태자료 형식 또는 이용 확인 오류');
 const seen=new Set();
 const sources=packet.sources.map(s=>{
  req(exact(s,['sourceId','lastAt','lastStatus','observedDocuments','requestState','nextEligibleAt'])&&FED_IDS.includes(s.sourceId)&&!seen.has(s.sourceId)&&FED_STATUS.includes(s.lastStatus)&&Number.isSafeInteger(s.observedDocuments)&&s.observedDocuments>=0&&s.observedDocuments<=100000&&['eligible','cooldown','manual-review-required'].includes(s.requestState),'연준 출처 상태 오류');
  seen.add(s.sourceId);
  req(s.lastStatus==='not-checked'?s.lastAt===null&&s.observedDocuments===0:instant(s.lastAt)!==null&&instant(s.lastAt)<=instant(packet.asOf),'연준 상태 시점 오류');
  req(s.requestState==='cooldown'?instant(s.nextEligibleAt)!==null&&instant(s.nextEligibleAt)>instant(packet.asOf):s.nextEligibleAt===null,'연준 재요청 시점 오류');
  req((s.requestState==='manual-review-required')===['access-blocked','rate-limited','format-review'].includes(s.lastStatus),'연준 수집 보류 상태 오류');
  return {...s};
 });
 return {asOf:packet.asOf,sources,independentlyVerified:false,modelEligible:false};
}

// Concise local notice, narrower than the collection desk's manual queue.
// Use the existing consecutive retry rule, counting only known post-release
// failures when a publication instant is supplied. Never request a new fetch.
function importantMissingReports(packet,results,asOf){
 const recent=new Map();
 for(const e of packet.events){
  if(e.kind!=='transient-failure'||instant(e.at)>instant(asOf))continue;
  if(!recent.has(e.jobId))recent.set(e.jobId,[]);
  recent.get(e.jobId).push(instant(e.at));
 }
 const notices=[];
 for(const j of results){
  if(j.priority!=='high'||j.state!=='repeated-failure')continue;
  const start=instant(j.failureHistory.at(-1).start);
  const floor=j.publishedAt===null?start:Math.max(start,instant(j.publishedAt));
  const count=(recent.get(j.id)??[]).filter(t=>t>=floor).length;
  if(count<2)continue;
  notices.push({requestId:j.manualRequest.requestId,title:j.title,sourceName:j.sourceName,
   publishedAt:j.publishedAt,lastAttemptAt:j.lastAttemptAt,count,reason:j.lastFailureReason,purpose:j.purpose,needed:j.needed});
 }
 return notices.sort((a,b)=>instant(b.lastAttemptAt)-instant(a.lastAttemptAt)||a.requestId.localeCompare(b.requestId));
}
