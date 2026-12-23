import {isLocalResearchCandidateId} from './phase2-local-candidate-identity.mjs';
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
const signature=e=>JSON.stringify([e.domainId,e.indicatorId,e.observedDate,instant(e.publishedAt),e.availableAt===null?null:instant(e.availableAt),e.sourceUrl,e.sourceVersion,e.claim,e.stance]);
// Preserve all original links in stages. Select one linked ID per exact
// declaration for counts, independent of the order of the uploaded rows.
function uniqueLinked(rows){
 const bySignature=new Map();
 for(const e of rows){
  const key=signature(e),old=bySignature.get(key);
  if(!old||e.id<old.id)bySignature.set(key,e);
 }
 return [...bySignature.values()];
}
export function reviewEventProcess(p,{event,consent=false,asOf}={}){
 req(consent===true&&event&&isLocalResearchCandidateId(event.id,{ticker:event.ticker,date:event.date})&&['NDX','SPX'].includes(event.ticker)&&day(event.date)&&event.date>='2000-01-01'&&instant(asOf)!==null&&Date.parse(event.date+'T00:00:00Z')<=instant(asOf),'사건 및 이용조건 확인 (2000년 이후)');
 req(exact(p,['format','eventId','ticker','eventDate','caseType','evidence','stages'])&&p.format===PROCESS_FORMAT&&p.eventId===event.id&&p.ticker===event.ticker&&p.eventDate===event.date&&['gradual-hypothesis','sudden-hypothesis','unknown'].includes(p.caseType),'사건 식별자·지수·날짜 불일치');
 req(Array.isArray(p.evidence)&&p.evidence.length<=200,'근거 목록 오류');
 const cutoff=Date.parse(event.date+'T00:00:00Z'),now=instant(asOf),ids=new Map();
 for(const e of p.evidence){
  req(exact(e,['id','domainId','indicatorId','observedDate','publishedAt','availableAt','sourceUrl','sourceVersion','claim','stance'])&&token(e.id)&&!ids.has(e.id)&&domainIds.has(e.domainId)&&(e.indicatorId===null||indicators.get(e.indicatorId)?.domainId===e.domainId)&&day(e.observedDate)&&e.observedDate>='2000-01-01'&&https(e.sourceUrl)&&token(e.sourceVersion)&&note(e.claim)&&['supports','contradicts','context'].includes(e.stance),'근거 형식/관측 연구기간 오류 (2000년 이후)');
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
 const preEvidence=uniqueLinked(preStages.flatMap(s=>s.evidence));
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
 // Distinguish observed dates from declared information availability; do not backdate a signal.
 const dayLead=d=>Math.round((cutoff-Date.parse(d+'T00:00:00Z'))/86400000);
 const summarizeTiming=evidence=>{
  const supporters=evidence.filter(e=>e.stance==='supports'&&e.declaredPrior);
  const byAvailability=(a,b)=>instant(a.availableAt)-instant(b.availableAt)||a.id.localeCompare(b.id);
  const firstAvailable=supporters.slice().sort(byAvailability)[0]??null;
  const firstObserved=supporters.slice().sort((a,b)=>a.observedDate.localeCompare(b.observedDate)||byAvailability(a,b))[0]??null;
  const contrary=evidence.filter(e=>e.stance==='contradicts'&&e.declaredPrior).sort(byAvailability);
  const summarize=e=>e?{id:e.id,observedDate:e.observedDate,availableAt:e.availableAt,observedLeadDays:dayLead(e.observedDate),availableLeadDays:dayLead(new Date(instant(e.availableAt)).toISOString().slice(0,10))}:null;
  return {firstObserved:summarize(firstObserved),firstAvailable:summarize(firstAvailable),firstContrary:summarize(contrary[0]),supportCount:supporters.length,contraryCount:contrary.length,missingAvailability:evidence.filter(e=>e.availableAt===null).length,sameDayOrLater:evidence.filter(e=>e.availableAt!==null&&!e.declaredPrior).length};
 };
 const priorTiming={overall:summarizeTiming(preEvidence),stages:preStages.map(s=>({id:s.id,status:s.status,...summarizeTiming(uniqueLinked(s.evidence))})),actualFirstSignalKnown:false,sourceVerified:false};
 // Compare the three pre-event stages by domain. Variants are evaluated only
 // against evidence already available before the event, never later revisions.
 priorTiming.domains=RISK_DOMAINS.map(({id,label})=>{
  const linked=preEvidence.filter(e=>e.domainId===id);
  const key=e=>JSON.stringify([e.indicatorId,e.observedDate,e.sourceUrl,e.sourceVersion]);
  const counts=new Map();
  for(const e of linked)if(e.declaredPrior)counts.set(key(e),(counts.get(key(e))??0)+1);
  const safe=linked.filter(e=>!e.declaredPrior||counts.get(key(e))===1);
  const timing=summarizeTiming(safe);
  const first=timing.firstAvailable;
  const tied=first?safe.filter(e=>e.declaredPrior&&e.stance==='supports'&&instant(e.availableAt)===instant(first.availableAt)).map(e=>e.id).sort():[];
  return {id,label,...timing,withheld:linked.length-safe.length,firstIds:tied,
   publicationLagDays:first?first.observedLeadDays-first.availableLeadDays:null};
 }).sort((a,b)=>{
  const t=x=>x.firstAvailable?instant(x.firstAvailable.availableAt):Infinity;
  return t(a)-t(b)||a.id.localeCompare(b.id);
 });
 const earliest=prior[0]??null,leadCalendarDays=earliest?Math.round((cutoff-Date.parse(new Date(instant(earliest.availableAt)).toISOString().slice(0,10)+'T00:00:00Z'))/86400000):null;
 const evidenceQuality=describeProcessEvidence(p);
 const factorRoles=describeFactorRoles(stages,ids,evidenceQuality,event.date);
 return {event:{...event},caseType:p.caseType,stages,earliest,leadCalendarDays,priorEvidenceCount:prior.length,priorReview,priorTiming,priorSequence:priorSequence(preStages,evidenceQuality),evidenceQuality,factorRoles,sourceVerified:false,causalityVerified:false,actualFirstSignalKnown:false,modelEligible:false};
}

 // User-declared research roles, not a causal classification or assumed sequence.
// Group identical declarations using existing evidence-quality identifiers, preserving all originals.
function describeFactorRoles(stages,ids,quality,eventDate){
 const definitions=[['antecedent',['structure','early','compound']],['trigger',['trigger']],['spread',['spread']],['recovery',['recovery']]];
 const stageMap=new Map(stages.map(s=>[s.id,s]));
 const groups=new Map();
 for(const row of quality.rows){
  if(!row.stageIds.length)continue;
  if(!groups.has(row.canonicalId))groups.set(row.canonicalId,{canonicalId:row.canonicalId,linkedIds:[],stageIds:new Set()});
  const g=groups.get(row.canonicalId);g.linkedIds.push(row.id);for(const st of row.stageIds)g.stageIds.add(st);
 }
 const roles=definitions.map(([id,stageIds])=>{
  const selected=[...groups.values()].filter(g=>stageIds.some(st=>g.stageIds.has(st)));
  const evidence=selected.map(g=>ids.get(g.canonicalId));
  const dateCounts={before:0,sameDay:0,after:0},availabilityCounts={prior:0,sameDayOrLater:0,unknown:0},stances={supports:0,contradicts:0,context:0};
  for(const e of evidence){dateCounts[e.observedDate<eventDate?'before':e.observedDate===eventDate?'sameDay':'after']++;availabilityCounts[e.availableAt===null?'unknown':e.declaredPrior?'prior':'sameDayOrLater']++;stances[e.stance]++;}
  return {id,stages:stageIds.map(k=>({id:k,status:stageMap.get(k).status})),evidenceCount:evidence.length,stances,dateCounts,availabilityCounts,domainIds:[...new Set(evidence.map(e=>e.domainId))].sort()};
 });
 const reused=[...groups.values()].map(g=>({canonicalId:g.canonicalId,linkedIds:g.linkedIds.slice().sort(),roleIds:definitions.filter(([,ss])=>ss.some(x=>g.stageIds.has(x))).map(([id])=>id)})).filter(g=>g.roleIds.length>1).sort((a,b)=>a.canonicalId.localeCompare(b.canonicalId));
 return {roles,distinctLinkedDeclarations:groups.size,reusedAcrossRoles:reused,causalityVerified:false,independenceVerified:false,chronologicalSequenceAssumed:false};
}
 // Compare supplied evidence versions without treating a later discovery as a pre-event prediction.
export function compareEventProcessRevisions(previous,next,{event,consent=false,previousAsOf,asOf}={}){
 req(consent===true&&instant(previousAsOf)!==null&&instant(asOf)!==null&&instant(previousAsOf)<instant(asOf),'재검토 시점 순서 오류');
 const a=reviewEventProcess(previous,{event,consent,asOf:previousAsOf}),b=reviewEventProcess(next,{event,consent,asOf});
 const prior=new Map(previous.evidence.map(e=>[e.id,e])),current=new Map(next.evidence.map(e=>[e.id,e]));
 // Immutable originals: corrections must carry a new evidence ID; do not drop contrary evidence.
 for(const [id,e] of prior){const n=current.get(id);req(n&&Object.keys(e).every(k=>Object.is(e[k],n[k])),'기존 근거 원본 누락 또는 변경: '+id);}
 const added=next.evidence.filter(e=>!prior.has(e.id)).map(e=>({id:e.id,domainId:e.domainId,sourceVersion:e.sourceVersion,stance:e.stance,availableAt:e.availableAt,availability:'newly-supplied',previouslyKnown:false,declaredPreEvent:e.availableAt!==null&&instant(e.availableAt)<Date.parse(event.date+'T00:00:00Z')}));
 const evidenceQuality=describeProcessEvidence(next,previous.evidence.map(e=>e.id));
 const changedStages=b.stages.filter((s,i)=>{const old=a.stages[i];return s.status!==old.status||s.note!==old.note||JSON.stringify(s.evidence.map(e=>e.id).sort())!==JSON.stringify(old.evidence.map(e=>e.id).sort());}).map(s=>s.id);
 return {event:{id:event.id,ticker:event.ticker,date:event.date},previousAsOf,asOf,added,changedStages,caseTypeChanged:a.caseType!==b.caseType,reviewRequired:added.length>0||changedStages.length>0||a.caseType!==b.caseType,previousReview:a.priorReview,currentReview:b.priorReview,evidenceQuality,reviewCandidate:classifyProcessReview(previous,next,added,changedStages,evidenceQuality),sourceVerified:false,automaticReanalysis:false,modelEligible:false,alertEligible:false};
}

// Revise only one declared stage of the latest local packet. All original evidence,
// other stages and event identity remain unchanged; the existing revision validator
// enforces consent, timestamps, complete stage schema and immutable evidence.
export function prepareProcessStageRevision(previous,stageId,change,{event,consent=false,previousAsOf,asOf}={}){
 req(stageIds.has(stageId)&&exact(change,['status','note','evidenceIds']),'단계 및 수정 항목 확인');
 reviewEventProcess(previous,{event,consent,asOf:previousAsOf});
 const packet=JSON.parse(JSON.stringify(previous));
 packet.stages[stageId]=JSON.parse(JSON.stringify(change));
 const diff=compareEventProcessRevisions(previous,packet,{event,consent,previousAsOf,asOf});
 const review=reviewEventProcess(packet,{event,consent,asOf});
 return {packet,asOf,review,diff};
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

// Exact supplied metadata comparison, not authenticated document identity.
// A differing version label is a candidate, not proof of a later edition.
function describeProcessEvidence(packet,previousIds=[]){
 const previous=new Set(previousIds),refs=new Map(),firstBySignature=new Map(),byObservation=new Map();
 for(const [stage,s] of Object.entries(packet.stages))for(const id of s.evidenceIds){if(!refs.has(id))refs.set(id,[]);refs.get(id).push(stage);}
 const observation=e=>JSON.stringify([e.sourceUrl,e.domainId,e.indicatorId,e.observedDate]);
 const ordered=[...packet.evidence].sort((a,b)=>Number(previous.has(b.id))-Number(previous.has(a.id))||a.id.localeCompare(b.id));
 for(const e of ordered){
  const sig=signature(e),k=observation(e);
  if(!firstBySignature.has(sig))firstBySignature.set(sig,e.id);
  if(!byObservation.has(k))byObservation.set(k,[]);
  byObservation.get(k).push(e);
 }
 const rows=packet.evidence.map(e=>{
  const canonicalId=firstBySignature.get(signature(e)),others=byObservation.get(observation(e)).filter(x=>x.id!==e.id);
  const sameVersion=others.filter(x=>x.sourceVersion===e.sourceVersion&&signature(x)!==signature(e)).map(x=>x.id).sort();
  const otherVersion=others.filter(x=>x.sourceVersion!==e.sourceVersion).map(x=>x.id).sort();
  const duplicate=canonicalId!==e.id;
  return {id:e.id,canonicalId,duplicate,sameVersionVariantIds:sameVersion,otherVersionCandidateIds:otherVersion,stageIds:refs.get(e.id)??[],newlySupplied:previous.size>0&&!previous.has(e.id),status:duplicate?'exact-declared-duplicate':sameVersion.length?'same-version-variant':otherVersion.length?'edition-candidate':'distinct-declaration'};
 });
 return {declaredCount:rows.length,distinctDeclaredCount:firstBySignature.size,duplicateCount:rows.filter(x=>x.duplicate).length,sameVersionVariantCount:rows.filter(x=>x.sameVersionVariantIds.length).length,editionCandidateCount:rows.filter(x=>x.otherVersionCandidateIds.length).length,unreferencedCount:rows.filter(x=>!x.stageIds.length).length,newDuplicateCount:rows.filter(x=>x.newlySupplied&&x.duplicate).length,rows,documentIdentityVerified:false,independenceVerified:false,editionOrderVerified:false,modelEligible:false};
}

// Local triage of supplied changes, never a market risk score or an
// authenticated reanalysis. Preserve all input evidence and history.
function classifyProcessReview(previous,next,added,changedStages,quality){
 const newRows=new Map(quality.rows.map(x=>[x.id,x]));
 const beforeById=new Map(previous.evidence.map(e=>[e.id,e])),afterById=new Map(next.evidence.map(e=>[e.id,e]));
 const equivalentRefs=(s,byId)=>[...new Set(s.evidenceIds.map(id=>signature(byId.get(id))))].sort();
 const stageChanges=changedStages.map(id=>{
  const a=previous.stages[id],b=next.stages[id];
  const semanticChange=a.status!==b.status||a.note!==b.note||JSON.stringify(equivalentRefs(a,beforeById))!==JSON.stringify(equivalentRefs(b,afterById));
  return {id,semanticChange,previousStatus:a.status,currentStatus:b.status,removedReferenceIds:a.evidenceIds.filter(x=>!b.evidenceIds.includes(x)),addedReferenceIds:b.evidenceIds.filter(x=>!a.evidenceIds.includes(x))};
 });
 const addedRows=added.map(e=>{
  const q=newRows.get(e.id),linked=q.stageIds.length>0;
  const classification=q.duplicate?'duplicate-declaration':!linked?'unlinked-evidence':q.sameVersionVariantIds.length?'same-version-variant':q.otherVersionCandidateIds.length?'edition-candidate':'new-linked-declaration';
  return {id:e.id,classification,linked,stance:e.stance,declaredPreEvent:e.declaredPreEvent,stageIds:q.stageIds,independentEvidenceVerified:false};
 });
 // Compare linked counterevidence by content within each stage. An
 // equivalent ID swap is audit history, not a removal or a new argument.
 const counterRefs=(stage,byId)=>new Map(uniqueLinked(stage.evidenceIds.map(id=>byId.get(id))
  .filter(e=>e.stance==='contradicts')).map(e=>[signature(e),e.id]));
 const removedCounterRefs=[],addedCounterRefs=[],linked=new Map();
 for(const {id:stageId} of stageChanges){
  const old=counterRefs(previous.stages[stageId],beforeById);
  const current=counterRefs(next.stages[stageId],afterById);
  for(const [key,evidenceId] of old)if(!current.has(key))removedCounterRefs.push({stageId,evidenceId});
  for(const [key,evidenceId] of current)if(!old.has(key)){
   addedCounterRefs.push({stageId,evidenceId});
   if(!linked.has(key)||evidenceId<linked.get(key))linked.set(key,evidenceId);
  }
 }
 const newlyLinkedContrary=[...linked.values()].sort();
 const reasons=[];
 if(previous.caseType!==next.caseType)reasons.push('case-hypothesis-change');
 if(newlyLinkedContrary.length)reasons.push('new-linked-counterevidence');
 if(removedCounterRefs.length)reasons.push('counterevidence-reference-removed');
 if(stageChanges.some(s=>s.semanticChange))reasons.push('stage-hypothesis-or-evidence-change');
 if(addedRows.some(x=>x.linked&&['same-version-variant','edition-candidate'].includes(x.classification)))reasons.push('linked-version-review');
 if(addedRows.some(x=>x.classification==='new-linked-declaration'))reasons.push('new-linked-evidence');
 const material=reasons.length>0;
 if(addedRows.some(x=>x.classification==='duplicate-declaration'))reasons.push('duplicate-declaration');
 if(addedRows.some(x=>x.classification==='unlinked-evidence'))reasons.push('unlinked-evidence');
 if(stageChanges.some(s=>!s.semanticChange))reasons.push('equivalent-reference-change');
 const status=material?'research-review-candidate':reasons.length?'record-quality-review':'no-change';
 return {status,reasons,stageChanges,addedRows,newlyLinkedContrary,addedCounterRefs,removedCounterRefs,automaticCandidateClassification:true,automaticReanalysis:false,sourceVerified:false,modelEligible:false,alertEligible:false};
}

// Group by exact declared availability before inspecting the order of support
// and contrary evidence. Simultaneous declarations never imply precedence.
function priorSequence(stages,quality){
 const canonical=new Map(quality.rows.map(x=>[x.id,x.canonicalId]));
 const records=new Map();
 for(const stage of stages)for(const e of stage.evidence){
  if(!e.declaredPrior)continue;
  const key=canonical.get(e.id);
  if(!records.has(key))records.set(key,{at:instant(e.availableAt),stance:e.stance,roles:new Set()});
  records.get(key).roles.add(stage.id);
 }
 const instants=new Map();
 for(const r of records.values()){
  if(!instants.has(r.at))instants.set(r.at,[]);
  instants.get(r.at).push(r);
 }
 const covered=new Set(),opposed=new Set(),timeline=[];
 for(const at of [...instants.keys()].sort((a,b)=>a-b)){
  const counts={supports:0,contradicts:0,context:0};
  const batch=instants.get(at);
  for(const r of batch){
   counts[r.stance]++;
   for(const id of r.roles){
    if(r.stance==='supports')covered.add(id);
    if(r.stance==='contradicts')opposed.add(id);
   }
  }
  const ids=stages.map(s=>s.id);
  timeline.push({at:new Date(at).toISOString(),counts,shared:batch.filter(x=>x.roles.size>1).length,
   supported:ids.filter(id=>covered.has(id)),opposed:ids.filter(id=>opposed.has(id)),
   conflict:ids.filter(id=>covered.has(id)&&opposed.has(id))});
 }
 return {timeline,unique:records.size,independenceVerified:false};
}


// Input is the already validated, append-only tab history. Replay cached
// adjacent differences to preserve changes that cancel between endpoints.
export function processHistoryRange(history,from,to){
 req(Array.isArray(history)&&history.length<=MAX_PROCESS_VERSIONS&&Number.isInteger(from)&&Number.isInteger(to)&&
  from>=1&&from<to&&to<=history.length,'연구 기록 범위 오류');
 const selected=history.slice(from-1,to),initial=selected[0],last=selected.at(-1);
 const steps=selected.slice(1).map((v,i)=>{
  const previous=selected[i],diff=v.diff;
  req(diff&&diff.previousAsOf===previous.asOf&&diff.asOf===v.asOf&&v.packet.eventId===initial.packet.eventId&&
   v.packet.ticker===initial.packet.ticker&&v.packet.eventDate===initial.packet.eventDate,'사건 또는 연구 이력 불일치');
  return {version:from+i+1,asOf:v.asOf,caseTypeChanged:diff.caseTypeChanged,added:diff.added.length,
   changes:diff.reviewCandidate.stageChanges.map(s=>({
    id:s.id,semanticChange:s.semanticChange,oldNote:previous.packet.stages[s.id].note,
    newNote:v.packet.stages[s.id].note,oldStatus:s.previousStatus,newStatus:s.currentStatus,
    addedIds:[...s.addedReferenceIds],removedIds:[...s.removedReferenceIds]
   }))};
 });
 const stageKey=(packet,id)=>{
  const stage=packet.stages[id],lookup=new Map(packet.evidence.map(e=>[e.id,signature(e)]));
  return JSON.stringify([stage.status,stage.note,[...new Set(stage.evidenceIds.map(k=>lookup.get(k)))].sort()]);
 };
 const stages=PROCESS_STAGES.map(([id])=>{
  const changes=steps.flatMap(s=>s.changes.filter(x=>x.id===id));
  const edits=changes.filter(c=>c.semanticChange).length;
  return {id,edits,linkOnly:changes.length-edits,restored:edits>0&&stageKey(initial.packet,id)===stageKey(last.packet,id)};
 }).filter(s=>s.edits||s.linkOnly);
 const typeChanges=steps.filter(x=>x.caseTypeChanged).length;
 return {from,to,steps,stages,typeChanges,typeRestored:typeChanges>0&&initial.packet.caseType===last.packet.caseType};
}

