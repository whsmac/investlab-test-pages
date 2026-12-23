import {makeEventRef,validateEventRef} from './notebook-event-sources.mjs';
import {researchIndexLabel} from './phase2-research-labels.mjs';
// Local append-only research notebook. Not a durable or authenticated archive.
import {isLocalResearchCandidateId} from './phase2-local-candidate-identity.mjs';
import {readNotebookAttachment,NOTEBOOK_ATTACHMENT_TOTAL_MAX} from './phase2-event-attachment.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {reviewEventProcess,compareEventProcessRevisions} from './phase2-event-process.mjs';
import {splitEventRows,followEvent,manualEventPeriod,eventPeriodStart} from './phase2-event-discovery.mjs';
import {reviewIndexContribution} from './phase2-index-contribution.mjs';
export const NOTEBOOK_FORMAT='INVESTLAB_EVENT_NOTEBOOK_LOCAL_V1';
export const ACTIONS=Object.freeze(['create','append','complete','reopen','annotate']);
// Classification is the author's declared statement type, not authentication or adjudication.
// Direct author annotations are not source evidence or verified claims.
export const NOTEBOOK_NOTE_KINDS=Object.freeze(['comment','analysis-opinion','hypothesis','additional-info','question','counter-evidence-claim','reference','ai-analysis','research-conclusion','attachment']);
export const NOTEBOOK_REFERENCE_TYPES=Object.freeze(['news','institution-report','youtube','x','other']);
export const NOTEBOOK_CLAIM_TYPES=Object.freeze(['fact-claim','opinion','hypothesis','verification-result']);
// Optional declared provenance. Legacy entries remain unclassified; no authorship inference.
export const NOTEBOOK_DECLARED_ORIGINS=Object.freeze(['user-opinion','ai-analysis']);
export function summarizeNotebookClaimTypes(record){
 const counts=Object.fromEntries([...NOTEBOOK_CLAIM_TYPES,'unclassified'].map(k=>[k,0]));
 for(const e of record.evidence){const type=e.claimType??'unclassified';req(Object.hasOwn(counts,type),'주장 구분 오류');counts[type]++;}
 return {counts,verifiedFacts:0,verifiedResults:0,sourceVerified:false};
}
// Evidence dates are declared by the author. Never infer a market date or official timestamp
// from another date or imply that the source was verified.
function evidenceDateGaps(e,market){
 const utc=s=>s==null?null:new Date(instant(s)).toISOString().slice(0,10);
 const gap=(a,b)=>a&&b?(Date.parse(b)-Date.parse(a))/86400000:null;
 const official=e.officialRelease===true?utc(e.publishedAt):null,available=utc(e.availableAt);
 return {economicToMarket:gap(e.economicTurningDate,market),economicToOfficial:gap(e.economicTurningDate,official),
  marketToOfficial:gap(market,official),marketToAvailable:gap(market,available),officialToAvailable:gap(official,available)};
}
export function notebookEventDates(record){
 return {marketEventDate:record.event.date,items:record.evidence.filter(e=>Object.hasOwn(e,'economicTurningDate')||e.officialRelease===true).map(e=>({evidenceId:e.id,gaps:evidenceDateGaps(e,record.event.date),economicTurningDate:e.economicTurningDate??null,declaredPublishedAt:e.publishedAt,declaredOfficialReleaseAt:e.officialRelease===true?e.publishedAt:null,availableAt:e.availableAt,sourceUrl:e.sourceUrl,sourceVersion:e.sourceVersion})),economicTurningVerified:false,officialReleaseVerified:false,calendarVerified:false,modelEligible:false};
}
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const token=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,160}$/.test(s);
const note=s=>typeof s==='string'&&s.trim()===s&&s.length>=1&&s.length<=1000;
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&instant(s+'T00:00:00Z')!==null;
const researchEventDay=d=>day(d)&&d>='2000-01-01';
const domains=new Set(RISK_DOMAINS.map(d=>d.id));
const clone=v=>JSON.parse(JSON.stringify(v));
function https(s){try{const u=new URL(s);return typeof s==='string'&&s.length<=1000&&u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
// A reversible, collision-free local number from the complete candidate tuple.
 // Does not authenticate the source, represent a real-world permanent event registry, or change legacy IDs.
export function notebookEventResearchNumber(event){
 req(event&&isLocalResearchCandidateId(event.id,{ticker:event.ticker,date:event.date})&&['NDX','SPX'].includes(event.ticker)&&researchEventDay(event.date),'선택 사건 식별/연구기간 오류 (2000년 이후)');
 return 'EVR/'+event.ticker+'/'+event.date+'/'+encodeURIComponent(event.id);
}
export function notebookAuthorNotes(record){
 return record.versions.filter(v=>v.noteRef).map(v=>({version:v.version,recordedAt:v.recordedAt,...clone(v.noteRef),sourceVerified:false,modelEligible:false}));
}
// Exact event identity only. Same index/date is a review hint, not a duplicate decision.
export function notebookExistingEvent(records,event){
 if(!event)return {exact:[],nearby:[]};
 req(Array.isArray(records)&&isLocalResearchCandidateId(event.id,{ticker:event.ticker,date:event.date})&&['NDX','SPX'].includes(event.ticker)&&researchEventDay(event.date),'선택 사건 식별/연구기간 오류 (2000년 이후)');
 const same=records.filter(r=>r.event.ticker===event.ticker&&r.event.date===event.date);
 const summary=r=>({id:r.id,title:r.title,status:r.status,version:r.versions.length,eventId:r.event.id});
 return {exact:same.filter(r=>r.event.id===event.id).map(summary),nearby:same.filter(r=>r.event.id!==event.id).map(summary)};
}
function exactNotebookEventRecord(records,event){
 req(Array.isArray(records)&&isLocalResearchCandidateId(event.id,{ticker:event.ticker,date:event.date})&&['NDX','SPX'].includes(event.ticker)&&researchEventDay(event.date),'선택 사건 식별/연구기간 오류 (2000년 이후)');
 const found=records.filter(r=>['id','ticker','date'].every(k=>r.event[k]===event[k]));
 req(found.length<=1,'동일 사건 연구 중복');
 return found[0]??null;
}
// Declared domains from all saved local research inputs, without interpreting text or authenticating sources.
function notebookDeclaredDomains(record){
 return new Set([...record.evidence.map(e=>e.domainId),...notebookAuthorNotes(record).map(n=>n.domainId).filter(Boolean),...record.versions.flatMap(v=>v.processRef?.packet.evidence.map(e=>e.domainId)??[])]);
}
// Existing validated notebook declarations, indexed by exact ticker / event ID / observation date only.
// No date-only substitution or verification of actual event domain/importance.
export function notebookDeclaredDomainIndex(records,{consent=false}={}){
 const index=new Map();if(consent!==true)return index;
 req(Array.isArray(records),'연구노트 확인 필요');
 for(const r of records){const key=JSON.stringify([r.event.ticker,r.event.id,r.event.date]);req(!index.has(key),'동일 사건 연구 중복');index.set(key,notebookDeclaredDomains(r));}
 return index;
}
export function filterNotebookEventDomains(result,ticker,index,domain){
 req(index instanceof Map&&domains.has(domain),'위험분야 입력 확인');
 const events=result.events.filter(e=>index.get(JSON.stringify([ticker,e.id,e.date]))?.has(domain)),keys=new Set(events.map(e=>e.key));
 return {...result,events,errors:result.errors.map(e=>({...e,related:e.related.filter(x=>keys.has(x.key))})),domainCandidateCount:result.events.length,declaredDomain:domain};
}
// Retrospective research-only recall: no inference of semantic similarity, source truth or original availability.
export function notebookReferenceRecall(records,event,{consent=false,includeSelectedEvidence=true}={}){
 const blank={status:'unconnected',items:[],counts:{selected:0,direct:0,domain:0,authorNotes:0,sourceClaims:0},sourceVerified:false,firstAvailableVerified:false,modelEligible:false};
 if(consent!==true)return blank;
 if(!event)return {...blank,status:'event-not-selected'};
 const r=exactNotebookEventRecord(records,event);
 if(!r)return {...blank,status:'no-exact-record'};
 const domainSet=notebookDeclaredDomains;
 const anchor=domainSet(r),direct=new Set(notebookLinkedPriorEvents(records,event,{consent:true}).items.map(x=>x.researchId)),items=[];
 for(const other of records){
  const relation=other.id===r.id?'selected':other.event.date<event.date&&direct.has(other.id)?'direct':other.event.date<event.date&&other.event.ticker===event.ticker&&[...domainSet(other)].some(x=>anchor.has(x))?'domain':null;
  if(!relation)continue;
  const accepts=domain=>relation!=='domain'||anchor.has(domain);
  for(const v of other.versions){
   const n=v.noteRef;
   if(n&&['hypothesis','counter-evidence-claim'].includes(n.kind)&&accepts(n.domainId))items.push({relation,researchId:other.id,event:clone(other.event),title:other.title,version:v.version,recordedAt:v.recordedAt,kind:n.kind,domainId:n.domainId??null,text:n.text,relatedDate:n.relatedDate??null,category:'author-note'});
   if(relation==='selected'&&!includeSelectedEvidence)continue;
   for(const e of v.evidence)if((e.claimType==='hypothesis'||e.stance==='contradicts')&&accepts(e.domainId))items.push({relation,researchId:other.id,event:clone(other.event),title:other.title,version:v.version,recordedAt:v.recordedAt,kind:e.claimType==='hypothesis'&&e.stance==='contradicts'?'both':e.claimType==='hypothesis'?'hypothesis':'counter-evidence',domainId:e.domainId,text:e.claim,category:'source-claim',stance:e.stance,evidenceId:e.id,sourceUrl:e.sourceUrl,sourceVersion:e.sourceVersion,publishedAt:e.publishedAt,availableAt:e.availableAt});
  }
 }
 const order={selected:0,direct:1,domain:2};
 items.sort((a,b)=>order[a.relation]-order[b.relation]||b.event.date.localeCompare(a.event.date)||a.researchId.localeCompare(b.researchId)||a.version-b.version||(a.evidenceId??'').localeCompare(b.evidenceId??''));
 return {...blank,sourceSummary:referenceSourceSummary(items),status:items.length?'matched':'no-reference-items',researchId:r.id,items,counts:{selected:items.filter(x=>x.relation==='selected').length,direct:items.filter(x=>x.relation==='direct').length,domain:items.filter(x=>x.relation==='domain').length,authorNotes:items.filter(x=>x.category==='author-note').length,sourceClaims:items.filter(x=>x.category==='source-claim').length}};
}
export function notebookRecordProgress(record,{observationCount=0}={}){
 req(record&&Array.isArray(record.versions)&&Array.isArray(record.evidence)&&['active','completed'].includes(record.status)&&Number.isInteger(observationCount)&&observationCount>=0,'연구 진행 상태 형식 오류');
 const notes=notebookAuthorNotes(record),byKind=kind=>notes.filter(n=>n.kind===kind).length,domainsFromEvidence=new Set(record.evidence.map(e=>e.domainId)),domainsFromNotes=new Set(notes.filter(n=>n.domainId).map(n=>n.domainId));
 const latestProcess=record.versions.filter(v=>v.processRef).at(-1)?.processRef;const stages=latestProcess?Object.values(latestProcess.packet.stages):[];
 return {researchId:record.id,eventResearchNumber:record.eventResearchNumber,status:record.status,version:record.versions.length,observationCount,domainTotal:RISK_DOMAINS.length,declaredEvidenceDomains:domainsFromEvidence.size,declaredNoteDomains:domainsFromNotes.size,evidenceCount:record.evidence.length,authorNoteCount:notes.length,aiNoteCount:byKind('ai-analysis'),referenceCount:byKind('reference')+byKind('attachment'),hypothesisCount:byKind('hypothesis')+record.evidence.filter(e=>e.claimType==='hypothesis').length,counterClaimCount:byKind('counter-evidence-claim'),counterSourceCount:record.evidence.filter(e=>e.stance==='contradicts').length,conclusionCount:byKind('research-conclusion'),linkedProcess:latestProcess?.version??null,declaredStageCount:stages.filter(x=>x.status!=='unknown').length,completionVersions:record.versions.filter(v=>v.action==='complete').map(v=>v.version),reopenVersions:record.versions.filter(v=>v.action==='reopen').map(v=>v.version),canPrepareCompletion:record.status==='active'&&record.evidence.length>0,canPrepareReopen:record.status==='completed',sourceVerified:false,sharedPublished:false,verifiedHypotheses:0,modelEligible:false,operationalAccepted:false};
}
// Local monthly/quarterly meeting preparation uses declared research activity timestamps in Korea time,
 // not original source vintages. It never includes raw attachments, source URLs, author aliases, or market data.
export function notebookMeetingBrief(records,{period='month',month,anchor,consent=false,asOf}={}){
 const now=instant(asOf),shift=9*3600000;
 req(consent===true&&now!==null&&Array.isArray(records),'연구노트 이용 동의 및 조회 시각 확인 필요');
 let start,end,label;
 if(period==='day'||period==='week'){
  req(day(anchor)&&anchor>='2000-01-01','2000년 이후 기준일 입력 필요');
  const date=Date.parse(anchor+'T00:00:00Z'),weekday=(new Date(date).getUTCDay()+6)%7;
  req(date-shift<=now,'미래 기준일은 사용할 수 없습니다.');
  const first=date-shift-(period==='week'?weekday:0)*86400000;
  start=Math.max(first,Date.UTC(2000,0,1)-shift);
  end=first+(period==='week'?7:1)*86400000;
  label=period==='week'?'주간 브리핑':'일간 브리핑';
 }else{
  req(['month','quarter'].includes(period)&&typeof month==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(month),'월/분기 선택 필요');
  const [y,m]=month.split('-').map(Number),first=period==='quarter'?Math.floor((m-1)/3)*3+1:m,span=period==='quarter'?3:1;
  start=Date.UTC(y,first-1,1)-shift;end=Date.UTC(y,first-1+span,1)-shift;
  req(y>=2000&&start<=now,'연구기간은 2000년 이후 현재까지');
  label=period==='quarter'?y+'년 '+(Math.floor((m-1)/3)+1)+'분기':month;
 }
 const date=t=>new Date(t+shift).toISOString().slice(0,10),items=[];
 for(const r of records){
  const through=r.versions.filter(v=>instant(v.recordedAt)<=now&&instant(v.recordedAt)<end),activity=through.filter(v=>instant(v.recordedAt)>=start);
  if(!activity.length)continue;
  const latest=through.at(-1),notes=activity.filter(v=>v.noteRef),evidence=activity.flatMap(v=>v.evidence);
  const discussion=notes.filter(v=>['hypothesis','question','counter-evidence-claim','research-conclusion','analysis-opinion'].includes(v.noteRef.kind)).map(v=>({kind:v.noteRef.kind,text:v.noteRef.text,version:v.version,recordedAt:v.recordedAt}));
  items.push({researchId:r.id,eventResearchNumber:r.eventResearchNumber,event:clone(r.event),title:r.title,status:latest.status,version:latest.version,lastActivity:activity.at(-1).recordedAt,changes:activity.length,authorNotes:notes.length,referenceCount:notes.filter(v=>['reference','attachment'].includes(v.noteRef.kind)).length,aiNoteCount:notes.filter(v=>v.noteRef.kind==='ai-analysis').length,evidenceCount:evidence.length,sourceCounterCount:evidence.filter(e=>e.stance==='contradicts').length,completionCount:activity.filter(v=>v.action==='complete').length,reopenCount:activity.filter(v=>v.action==='reopen').length,discussion});
 }
 items.sort((x,y)=>instant(y.lastActivity)-instant(x.lastActivity)||x.researchId.localeCompare(y.researchId));
 return {format:'INVESTLAB_EVENT_DISCUSSION_LOCAL_V1',period,label,start:date(start),through:date(Math.min(end-1,now)),periodClosed:now>=end,timezone:'Asia/Seoul',asOf,items,counts:{records:items.length,active:items.filter(x=>x.status==='active').length,completed:items.filter(x=>x.status==='completed').length,changes:items.reduce((s,x)=>s+x.changes,0)},sourceVerified:false,sharedPublished:false,modelEligible:false};
}
export function notebookMeetingText(brief){
 const names={'hypothesis':'가설','question':'질문','counter-evidence-claim':'반대 증거 주장','research-conclusion':'연구 결론','analysis-opinion':'분석 의견'};
 const lines=[brief.label+(['day','week'].includes(brief.period)?' 사건 연구':' 사건 연구 토의자료')+' (개인 로컬 초안)',brief.start+' ~ '+brief.through+' · 한국시간 · '+(brief.periodClosed?'종료 기간':'진행 중 기간')+' · 기록시각 작성자 선언, 실제 당시 가용성·출처 독립 검증 없음','연구 '+brief.counts.records+'건 · 연구 중 '+brief.counts.active+'건 · 완료 선언 '+brief.counts.completed+'건 · 변경 '+brief.counts.changes+'건','공동 게시·이메일·모델 반영 없음. 별도 원문/파일 바이트/작성자 별칭 필드 미포함. 제목·의견 본문은 포함되며 개인 검토 필요.'];
 for(const r of brief.items){lines.push('',r.event.date+' · '+researchIndexLabel(r.event.ticker)+' · '+r.title+' · '+r.eventResearchNumber, '기간 말 상태: '+(r.status==='active'?'연구 중':'완료 선언')+' · v'+r.version+' · 변경 '+r.changes+'건 / 작성자 기록 '+r.authorNotes+'건 / 출처 선언 근거 '+r.evidenceCount+'건 / 반대 근거 '+r.sourceCounterCount+'건 / 참고자료 '+r.referenceCount+'건 / AI 등록 '+r.aiNoteCount+'건','기간 내 완료 선언 '+r.completionCount+'회 / 재개 '+r.reopenCount+'회');
  for(const n of r.discussion)lines.push('v'+n.version+' · '+names[n.kind]+' (작성자 선언·미검증) · '+n.text);
 }
 return lines.join('\n')+'\n';
}
// Exact event local timeline: user-declared related dates are not market observations,
 // source publication times are not substituted for event dates, and missing market prices stay null.
export function notebookEventTimeline(records,event,input,{consent=false,allObservations=false}={}){
 const empty={status:'consent-required',items:[],source:null,observationCount:0,authorNoteCount:0,evidenceCount:0,sourceVerified:false,calendarVerified:false,modelEligible:false};
 if(!consent)return empty;
 if(!event)return {...empty,status:'event-required'};
 const r=exactNotebookEventRecord(records,event);
 if(!r)return {...empty,status:'no-record'};
 const valid=input&&exact(input,['event','through','source','rows'])&&exact(input.event,['id','ticker','date'])&&['id','ticker','date'].every(k=>input.event[k]===event[k])&&researchEventDay(input.through)&&note(input.source)&&Array.isArray(input.rows)&&input.rows.length>0&&input.rows.length<=121&&input.rows.every((x,i,rows)=>exact(x,['date','close'])&&researchEventDay(x.date)&&x.date<=input.through&&Number.isFinite(x.close)&&x.close>0&&(!i||rows[i-1].date<x.date))&&input.rows.some(x=>x.date===event.date);
 const market=valid?input.rows:[],at=market.findIndex(x=>x.date===event.date),byDate=new Map(market.map((x,i)=>[x.date,{close:x.close,offset:i-at}]));
 const entries=new Map(),get=date=>{if(!entries.has(date)){const m=byDate.get(date);entries.set(date,{date,close:m?.close??null,observationOffset:m?.offset??null,eventDay:date===event.date,notes:[],evidence:[]});}return entries.get(date);};
 get(event.date);
 for(let i=0;i<market.length;i++){const offset=i-at;if(allObservations||[-60,-20,-5,-1,0,1,5,20,60].includes(offset)||i===0||i===market.length-1)get(market[i].date);}
 for(const n of notebookAuthorNotes(r))get(n.relatedDate??event.date).notes.push({...n,dateBasis:n.relatedDate?'declared-related-date':'event-date'});
 for(const v of r.versions)for(const e of v.evidence)get(event.date).evidence.push({version:v.version,recordedAt:v.recordedAt,id:e.id,domainId:e.domainId,claim:e.claim,stance:e.stance,sourceUrl:e.sourceUrl,sourceVersion:e.sourceVersion,publishedAt:e.publishedAt,availableAt:e.availableAt,sourceVerified:false});
 return {...empty,status:valid?'matched':'market-unconnected',researchId:r.id,eventResearchNumber:r.eventResearchNumber,source:valid?input.source:null,observationCount:market.length,authorNoteCount:notebookAuthorNotes(r).length,evidenceCount:r.evidence.length,progress:notebookRecordProgress(r,{observationCount:market.length}),items:[...entries.values()].sort((x,y)=>x.date.localeCompare(y.date))};
}
// Select direct notebook evidence only. A research completion declaration is not verification.
// Source availability and the researcher's recorded interpretation are separate facts.
function claimChronology(e,v,event){
 const cutoff=instant(event.date+'T00:00:00Z');
 const phase=t=>t===null||cutoff===null?'unknown':t<cutoff?'prior':'later';
 const source=phase(e.availableAt===null?null:instant(e.availableAt));
 const record=phase(instant(v.recordedAt));
 return {source,record,prior:source==='prior'&&record==='prior',causalityVerified:false};
}
// Compare only explicit hypotheses in the same notebook. Never infer semantic equivalence.
function hypothesisReview(record,event){
 const key=e=>JSON.stringify([e.domainId,e.claim]),groups=new Map();
 for(const e of record.evidence)if(e.claimType==='hypothesis'&&!groups.has(key(e))){
  groups.set(key(e),{domainId:e.domainId,claim:e.claim,entries:[],sourceUrls:new Set(),firstVersion:null});
 }
 for(const v of record.versions)for(const e of v.evidence){
  const g=groups.get(key(e));
  if(!g)continue;
  const sourceTiming=claimChronology(e,v,event).source;
  if(e.claimType==='hypothesis'&&g.firstVersion===null)g.firstVersion=v.version;
  g.sourceUrls.add(e.sourceUrl);
  g.entries.push({id:e.id,version:v.version,sourceVersion:e.sourceVersion,stance:e.stance,sourceTiming});
 }
 return Array.from(groups.values(),({sourceUrls,...g})=>{
  const count=(stance,initial)=>g.entries.filter(x=>x.stance===stance&&(!initial||x.version<=g.firstVersion)).length;
  return {...g,urlCount:sourceUrls.size,support:count('supports'),counter:count('contradicts'),
   initialSupport:count('supports',true),
   initialCounter:count('contradicts',true),causalityVerified:false};
 });
}
export function notebookEventReviewItems(records,event,{consent=false}={}){
 const empty={status:'unconnected',items:[],hypotheses:[],counts:{hypotheses:0,counterEvidence:0,both:0,unique:0},sourceVerified:false,modelEligible:false};
 if(consent!==true)return empty;
 if(!event)return {...empty,status:'event-not-selected'};
 const r=exactNotebookEventRecord(records,event);
 if(!r)return {...empty,status:'no-exact-record'};
 const cutoff=Date.parse(event.date+'T00:00:00Z'),items=[];
 for(const v of r.versions)for(const e of v.evidence){
  const hypothesis=e.claimType==='hypothesis',counterEvidence=e.stance==='contradicts';
  if(!hypothesis&&!counterEvidence)continue;
  const av=e.availableAt===null?null:instant(e.availableAt);
  items.push({researchId:r.id,recordStatus:r.status,notebookVersion:v.version,recordedAt:v.recordedAt,
   evidenceId:e.id,domainId:e.domainId,claimType:e.claimType??'unclassified',stance:e.stance,claim:e.claim,
   sourceUrl:e.sourceUrl,sourceVersion:e.sourceVersion,publishedAt:e.publishedAt,availableAt:e.availableAt,
   chronology:claimChronology(e,v,event),timing:av===null?'unknown':av<cutoff?'declared-before-event':'declared-event-or-later',hypothesis,counterEvidence});
 }
 const counts={hypotheses:items.filter(e=>e.hypothesis).length,counterEvidence:items.filter(e=>e.counterEvidence).length,both:items.filter(e=>e.hypothesis&&e.counterEvidence).length,unique:items.length};
 return {...empty,status:items.length?'matched':'no-review-items',items,counts,hypotheses:hypothesisReview(r,event),researchId:r.id,recordStatus:r.status};
}
// Retrospective exact-text comparison between independently identified local event records.
// It identifies declared opposed stances, not semantic equivalence, evidence independence or causality.
export function notebookOpposedPriorClaims(records,event,{consent=false}={}){
 const empty={status:'unconnected',items:[],matchedResearchCount:0,sourceVerified:false,independentSourcesVerified:false,modelEligible:false};
 if(consent!==true)return empty;
 if(!event)return {...empty,status:'event-not-selected'};
 const r=exactNotebookEventRecord(records,event);
 if(!r)return {...empty,status:'no-exact-record'};
 const key=(e,stance=e.stance)=>JSON.stringify([e.domainId,e.claim,stance]);
 const anchors=new Map();
 for(const v of r.versions)for(const e of v.evidence){
  if(e.stance==='context')continue;
  const k=key(e),g=anchors.get(k)??[];
  g.push({evidenceId:e.id,notebookVersion:v.version,stance:e.stance});anchors.set(k,g);
 }
 const items=[],researchIds=new Set();
 for(const other of records){
  if(other.id===r.id||other.event.ticker!==event.ticker||other.event.date>=event.date)continue;
  for(const v of other.versions)for(const e of v.evidence){
   if(e.stance==='context')continue;
   const match=anchors.get(key(e,e.stance==='supports'?'contradicts':'supports'));
   if(!match?.length)continue;
   researchIds.add(other.id);
   items.push({researchId:other.id,eventId:other.event.id,eventDate:other.event.date,ticker:other.event.ticker,title:other.title,recordStatus:other.status,notebookVersion:v.version,recordedAt:v.recordedAt,evidenceId:e.id,domainId:e.domainId,claim:e.claim,claimType:e.claimType??'unclassified',stance:e.stance,sourceUrl:e.sourceUrl,sourceVersion:e.sourceVersion,publishedAt:e.publishedAt,availableAt:e.availableAt,matchedSelectedEvidence:match,chronology:claimChronology(e,v,event)});
  }
 }
 items.sort((a,b)=>b.eventDate.localeCompare(a.eventDate)||a.researchId.localeCompare(b.researchId)||a.notebookVersion-b.notebookVersion||a.evidenceId.localeCompare(b.evidenceId));
 return {...empty,status:items.length?'matched':'no-opposed-claims',researchId:r.id,items,matchedResearchCount:researchIds.size};
}
// Retrospective comparison of exact latest process-version follow-ups, not a causal or predictive model.
export function notebookOppositePriorOutcomes(records,event,{consent=false}={}){
 const empty={status:'unconnected',items:[],priorRecords:0,comparableRecords:0,overlapOppositePairs:0,missingFollowup:0,sourceVerified:false,independentSourcesVerified:false,modelEligible:false};
 if(consent!==true)return empty;if(!event)return {...empty,status:'event-not-selected'};
 const current=exactNotebookEventRecord(records,event);if(!current)return {...empty,status:'no-exact-record'};
 const latest=r=>{const p=r.versions.filter(v=>v.processRef).at(-1),f=p?r.versions.filter(v=>v.followRef?.processNotebookVersion===p.version).at(-1):null;
  return f?{version:f.version,recordedAt:f.recordedAt,result:reviewNotebookFollowup(r,f.followRef,{consent:true,asOf:f.recordedAt})}:null;};
 const now=latest(current);if(!now||!now.result.outcomes.some(x=>x.status==='observed'))return {...empty,status:'no-current-outcome'};
 const prior=records.filter(r=>r.id!==current.id&&r.event.ticker===event.ticker&&r.event.date<event.date),items=[];let comparableRecords=0,overlapOppositePairs=0,missingFollowup=0;
 const sameHorizon=new Map(now.result.outcomes.filter(x=>x.status==='observed').map(x=>[x.sessions,x]));
 const detail=(f,x)=>({endDate:x.date,returnPct:x.returnPct,maxDrawdownPct:x.maxDrawdownPct,source:f.result.source,processNotebookVersion:f.result.processNotebookVersion,followNotebookVersion:f.version,recordedAt:f.recordedAt});
 for(const r of prior){const past=latest(r);if(!past){missingFollowup++;continue;}let comparable=false;
  for(const x of past.result.outcomes){const y=sameHorizon.get(x.sessions);if(x.status!=='observed'||!y)continue;comparable=true;
   if(Math.sign(x.returnPct)*Math.sign(y.returnPct)!==-1)continue;
   if(x.date>=event.date){overlapOppositePairs++;continue;}
   items.push({researchId:r.id,event:clone(r.event),title:r.title,sessions:x.sessions,prior:detail(past,x),current:detail(now,y),sameDeclaredSource:past.result.source===now.result.source});
  }if(comparable)comparableRecords++;else missingFollowup++;
 }
 items.sort((a,b)=>b.event.date.localeCompare(a.event.date)||a.researchId.localeCompare(b.researchId)||a.sessions-b.sessions);
 return {...empty,status:items.length?'matched':'no-opposite-outcomes',items,priorRecords:prior.length,comparableRecords,overlapOppositePairs,missingFollowup};
}
 // Exact recorded study bounds are author declarations, never inferred from a chart or follow-up.
export function notebookResearchPeriods(record){
 const manual=manualEventPeriod(record.event),history=record.versions.filter(v=>v.periodRef).map(v=>({from:v.periodRef.from,to:v.periodRef.to,version:v.version,recordedAt:v.recordedAt}));
 return {manual,history,latest:history.at(-1)??null,sourceVerified:false,calendarVerified:false};
}
function priorEventSummary(other,event){
  const manualPeriod=manualEventPeriod(other.event);
  const latestFollow=new Map();
  for(const v of other.versions)if(v.followRef)latestFollow.set(v.followRef.processNotebookVersion,v);
  const observations=other.versions.filter(v=>v.processRef).map(v=>{
   const follow=latestFollow.get(v.version);
   return {processNotebookVersion:v.version,processVersion:v.processRef.version,processAsOf:v.processRef.asOf,follow:follow?{notebookVersion:follow.version,recordedAt:follow.recordedAt,from:follow.followRef.rows[0].date,lastObservation:follow.followRef.rows.at(-1).date,through:follow.followRef.through,observedCount:follow.followRef.rows.length-1,source:follow.followRef.source}:null};
  });
  return {researchId:other.id,title:other.title,event:clone(other.event),recordStatus:other.status,version:other.versions.length,evidenceCount:other.evidence.length,sameTicker:other.event.ticker===event.ticker,manualPeriod,declaredPeriod:notebookResearchPeriods(other).latest,observations};
}
// Resolve only explicitly linked, earlier event records. Link creation and all source
// times are declarations; this is retrospective navigation, not a similarity model.
function notebookLinkedEvents(records,event,{consent=false}={},direction){
 const empty={status:'unconnected',items:[],sourceVerified:false,calendarVerified:false,modelEligible:false};
 if(consent!==true)return empty;
 if(!event)return {...empty,status:'event-not-selected'};
 const r=exactNotebookEventRecord(records,event);
 if(!r)return {...empty,status:'no-exact-record'};
 const items=[];
 for(const other of records){
  if(other.id===r.id||!r.relatedIds.includes(other.id)||!other.relatedIds.includes(r.id)||(direction==="prior"?other.event.date>=event.date:other.event.date<=event.date))continue;
  const link=[...r.versions.filter(v=>v.relatedId===other.id).map(v=>({researchId:r.id,version:v.version,recordedAt:v.recordedAt})),...other.versions.filter(v=>v.relatedId===r.id).map(v=>({researchId:other.id,version:v.version,recordedAt:v.recordedAt}))];
  if(link.length!==1)continue; // verified notebook has exactly one direct link declaration
  items.push({...priorEventSummary(other,event),link:link[0]});
 }
 items.sort((a,b)=>(direction==="prior"?b.event.date.localeCompare(a.event.date):a.event.date.localeCompare(b.event.date))||a.researchId.localeCompare(b.researchId));
 return {...empty,status:items.length?'matched':direction==="prior"?'no-linked-prior-events':'no-linked-later-events',researchId:r.id,items};
}
export function notebookLinkedPriorEvents(records,event,options={}){
 return notebookLinkedEvents(records,event,options,"prior");
}
// Strictly later direct records are retrospective backlinks, never prior evidence.
export function notebookLinkedLaterEvents(records,event,options={}){
 return notebookLinkedEvents(records,event,options,"later");
}
// Retrospective local discovery only: same index, earlier date and explicitly shared
// notebook evidence domain. This is a review hint, not a semantic match or source validation.
export function notebookRelatedPriorEvents(records,event,{consent=false}={}){
 const empty={status:'unconnected',items:[],sourceVerified:false,calendarVerified:false,modelEligible:false};
 if(consent!==true)return empty;
 if(!event)return {...empty,status:'event-not-selected'};
 const r=exactNotebookEventRecord(records,event);
 if(!r)return {...empty,status:'no-exact-record'};
 const anchor=notebookDeclaredDomains(r);
 if(!anchor.size)return {...empty,status:'no-evidence-domains',researchId:r.id};
 const items=[];
 for(const other of records){
  if(other.id===r.id||other.event.ticker!==event.ticker||other.event.date>=event.date||r.relatedIds.includes(other.id))continue;
  const sharedDomains=[...notebookDeclaredDomains(other)].filter(id=>anchor.has(id)).sort();
  if(sharedDomains.length)items.push({...priorEventSummary(other,event),sharedDomains});
 }
 items.sort((a,b)=>b.event.date.localeCompare(a.event.date)||a.researchId.localeCompare(b.researchId));
 return {...empty,status:items.length?'matched':'no-domain-matches',researchId:r.id,items};
}
// Search the entire validated connected local archive, even before the selected event has a notebook.
// Strict event-date order only; neither relevance nor historical information availability is inferred.
export function notebookSearchPriorArchive(records,event,{consent=false,query=''}={}){
 const empty={status:'unconnected',items:[],priorCount:0,sameTickerCount:0,otherTickerCount:0,sourceVerified:false,relevanceVerified:false,modelEligible:false};
 if(consent!==true)return empty;
 if(!event)return {...empty,status:'event-not-selected'};
 exactNotebookEventRecord(records,event); // validate selection; an existing exact record is not required
 req(typeof query==='string'&&query.length<=100,'검색어는 100자 이하');
 const term=query.trim().normalize('NFKC').toLowerCase(),prior=records.filter(r=>r.event.date<event.date);
 const matches=value=>typeof value==='string'&&value.normalize('NFKC').toLowerCase().includes(term);
 const evidenceMatch=e=>[e.domainId,e.claim,e.id].some(matches);
 const items=[];
 for(const r of prior){
  const identity=[r.id,r.title,r.event.id,r.event.date,r.event.ticker].some(matches);
  const matchedVersions=[];
  if(term)for(const v of r.versions){
   const packet=v.processRef?.packet;
   if(v.evidence.some(evidenceMatch)||[v.noteRef?.text,v.noteRef?.domainId].some(matches)||
      packet&&(packet.evidence.some(evidenceMatch)||Object.values(packet.stages).some(stage=>matches(stage.note)))){
    matchedVersions.push(v.version);
   }
  }
  if(identity||matchedVersions.length)items.push({...priorEventSummary(r,event),matchedVersions});
 }
 items.sort((a,b)=>Number(b.sameTicker)-Number(a.sameTicker)||b.event.date.localeCompare(a.event.date)||a.researchId.localeCompare(b.researchId));
 const sameTickerCount=items.filter(x=>x.sameTicker).length;
 return {...empty,status:items.length?'matched':prior.length?'no-query-matches':'no-prior-records',items,priorCount:prior.length,sameTickerCount,otherTickerCount:items.length-sameTickerCount};
}
// Descriptive comparison of declared notebook inputs only, never semantic/causal similarity.
export function notebookComparePriorRecord(records,event,priorId,{consent=false,kind='direct'}={}){
 const empty={status:'unconnected',commonDomains:[],currentOnlyDomains:[],priorOnlyDomains:[],exactClaims:[],counts:{sameDirection:0,oppositeDirection:0,mixedOrContext:0},sourceVerified:false,modelEligible:false};
 if(consent!==true)return empty;
 if(!event||!['direct','domain','archive'].includes(kind))return {...empty,status:'not-eligible'};
 const current=exactNotebookEventRecord(records,event),prior=records.find(r=>r.id===priorId);
 if(!current||!prior||prior.event.date>=event.date)return {...empty,status:'not-eligible'};
 if(kind!=='archive'){
  const choices=(kind==='domain'?notebookRelatedPriorEvents:notebookLinkedPriorEvents)(records,event,{consent:true});
  if(!choices.items.some(x=>x.researchId===priorId))return {...empty,status:'not-eligible'};
 }
 const domains=notebookDeclaredDomains;
 const cd=domains(current),pd=domains(prior);
 const group=r=>{const out=new Map();for(const e of r.evidence){const k=JSON.stringify([e.domainId,e.claim]);if(!out.has(k))out.set(k,new Set());out.get(k).add(e.stance);}return out;};
 const cc=group(current),pc=group(prior),exactClaims=[];
 for(const [k,c] of cc){const p=pc.get(k);if(!p)continue;const [domainId,claim]=JSON.parse(k),currentStances=[...c].sort(),priorStances=[...p].sort();
  const straightforward=currentStances.length===1&&priorStances.length===1&&[...currentStances,...priorStances].every(v=>['supports','contradicts'].includes(v));
  const classification=straightforward?(currentStances[0]===priorStances[0]?'sameDirection':'oppositeDirection'):'mixedOrContext';
  exactClaims.push({domainId,claim,currentStances,priorStances,classification});
 }
 exactClaims.sort((a,b)=>a.domainId.localeCompare(b.domainId)||a.claim.localeCompare(b.claim));
 const counts={sameDirection:0,oppositeDirection:0,mixedOrContext:0};for(const row of exactClaims)counts[row.classification]++;
 return {...empty,status:'matched',sameTicker:prior.event.ticker===event.ticker,currentVersion:current.versions.length,priorVersion:prior.versions.length,commonDomains:[...cd].filter(d=>pd.has(d)).sort(),currentOnlyDomains:[...cd].filter(d=>!pd.has(d)).sort(),priorOnlyDomains:[...pd].filter(d=>!cd.has(d)).sort(),exactClaims,counts};
}
// Autoload prior local notebook entries only after exact selection and consent.
 // All recalled items are retrospective; declared origin is not authentic authorship.
export function notebookPriorRecall(records,event,{consent=false}={}){
 const empty={status:'unconnected',records:[],items:[],counts:{userOpinion:0,aiAnalysis:0,undeclared:0},sourceVerified:false,originVerified:false,firstAvailableVerified:false,modelEligible:false};
 if(consent!==true)return empty;
 if(!event)return {...empty,status:'event-not-selected'};
 const direct=notebookLinkedPriorEvents(records,event,{consent:true}),related=notebookRelatedPriorEvents(records,event,{consent:true});
 if(direct.status==='no-exact-record')return {...empty,status:direct.status};
 const choices=[...direct.items.map(x=>({...x,relation:'direct'})),...related.items.map(x=>({...x,relation:'domain-candidate'}))];
 const selected=new Map(choices.map(x=>[x.researchId,x]));
 const summaries=choices.map(x=>({researchId:x.researchId,title:x.title,event:x.event,recordStatus:x.recordStatus,version:x.version,relation:x.relation,evidenceCount:x.evidenceCount})).sort((a,b)=>b.event.date.localeCompare(a.event.date)||a.researchId.localeCompare(b.researchId));
 const items=[],counts={...empty.counts};
 for(const record of records){const choice=selected.get(record.id);if(!choice)continue;
  for(const version of record.versions)for(const e of version.evidence){
   const category=e.declaredOrigin==='user-opinion'?'userOpinion':e.declaredOrigin==='ai-analysis'?'aiAnalysis':'undeclared';
   counts[category]++;
   items.push({researchId:record.id,title:record.title,event:clone(record.event),relation:choice.relation,notebookVersion:version.version,recordedAt:version.recordedAt,evidenceId:e.id,domainId:e.domainId,claimType:e.claimType??'unclassified',declaredOrigin:e.declaredOrigin??null,category,stance:e.stance,claim:e.claim,sourceUrl:e.sourceUrl,sourceVersion:e.sourceVersion,publishedAt:e.publishedAt,availableAt:e.availableAt});
  }
 }
 items.sort((a,b)=>b.event.date.localeCompare(a.event.date)||a.researchId.localeCompare(b.researchId)||a.notebookVersion-b.notebookVersion||a.evidenceId.localeCompare(b.evidenceId));
 return {...empty,status:summaries.length?'matched':'no-prior-records',records:summaries,items,counts};
}
// Latest explicitly attached process snapshot only: previous revisions remain in the notebook.
export function notebookLinkedProcessReview(records,event,{consent=false}={}){
 const empty={status:'unconnected',stageHypotheses:[],counterEvidence:[],sourceVerified:false,modelEligible:false};
 if(consent!==true)return empty;
 if(!event)return {...empty,status:'event-not-selected'};
 const r=exactNotebookEventRecord(records,event);
 if(!r)return {...empty,status:'no-exact-record'};
 const linked=r.versions.filter(v=>v.processRef).at(-1);
 if(!linked)return {...empty,status:'no-linked-process'};
 const p=linked.processRef,review=reviewEventProcess(p.packet,{event:r.event,consent:true,asOf:p.asOf});
 const stages=review.stages.map(s=>({id:s.id,label:s.label,evidenceIds:s.evidence.map(e=>e.id)}));
 const stageHypotheses=review.stages.filter(s=>s.status==='hypothesis').map(s=>({id:s.id,label:s.label,note:s.note,evidenceIds:s.evidence.map(e=>e.id)}));
 const counterEvidence=p.packet.evidence.filter(e=>e.stance==='contradicts').map(e=>({...clone(e),stageIds:stages.filter(s=>s.evidenceIds.includes(e.id)).map(s=>s.id)}));
 return {...empty,status:'matched',researchId:r.id,recordStatus:r.status,notebookVersion:linked.version,recordedAt:linked.recordedAt,processVersion:p.version,processAsOf:p.asOf,caseType:review.caseType,stageHypotheses,counterEvidence};
}
export function emptyNotebook(){return {format:NOTEBOOK_FORMAT,entries:[]};}
export function reviewNotebook(packet,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(packet,['format','entries'])&&packet.format===NOTEBOOK_FORMAT&&Array.isArray(packet.entries)&&packet.entries.length<=500,'연구기록 형식/이용조건 오류');
 const records=new Map(),evidenceKeys=new Set(),links=new Map();let prior=-Infinity,attachmentBytes=0;
 for(const e of packet.entries){
  const fields=['researchId','version','action','recordedAt','event','title','reason','evidence','relatedId'];
  if(Object.hasOwn(e??{},'editorLabel')){
   req(note(e.editorLabel)&&e.editorLabel.length<=80&&!/[\u0000-\u001f\u007f]/u.test(e.editorLabel),'변경 작성자 별칭 오류');
   fields.push('editorLabel');
  }
  req((exact(e,fields)||exact(e,[...fields,'eventRef'])||exact(e,[...fields,'processRef'])||exact(e,[...fields,'followRef'])||exact(e,[...fields,'periodRef'])||exact(e,[...fields,'noteRef']))&&token(e.researchId)&&Number.isInteger(e.version)&&ACTIONS.includes(e.action)&&note(e.reason)&&Array.isArray(e.evidence)&&e.evidence.length<=20,'연구 변경 형식 오류');
  const t=instant(e.recordedAt);req(t!==null&&t>=prior&&t<=now,'선언시각 순서 오류');prior=t;
  const old=records.get(e.researchId);
  req(e.version===(old?.versions.length??0)+1,'연속 버전 필요');
  if(e.action==='create'){
   req(!old&&exact(e.event,['id','ticker','date'])&&isLocalResearchCandidateId(e.event.id,{ticker:e.event.ticker,date:e.event.date})&&['NDX','SPX'].includes(e.event.ticker)&&researchEventDay(e.event.date)&&Date.parse(e.event.date+'T00:00:00Z')<=t&&note(e.title)&&e.relatedId===null,'새 연구 사건/제목 또는 연구기간 오류 (2000년 이후)');
   req(![...records.values()].some(x=>x.event.id===e.event.id&&x.event.ticker===e.event.ticker&&x.event.date===e.event.date),'동일 사건 연구 중복');
  }else{
   req(old&&e.event===null&&e.title===null,'기존 사건·제목 변경 불가');
   req(e.action==='annotate'||(e.action==='reopen'?old.status==='completed'&&e.evidence.length>0:old.status==='active'),'연구 상태 전환 오류');
   if(e.action==='append')req(e.evidence.length>0||e.relatedId!==null||Object.hasOwn(e,'processRef')||Object.hasOwn(e,'followRef')||Object.hasOwn(e,'periodRef')||Object.hasOwn(e,'eventRef'),'새 근거 또는 연결 필요');
  }
  if(e.action==='annotate'||Object.hasOwn(e,'noteRef')){
   const n=e.noteRef;
   req(['create','annotate'].includes(e.action)&&exact(n,['kind','text',...['domainId','relatedDate','referenceType','sourceUrl','authorLabel','attachment'].filter(k=>Object.hasOwn(n??{},k))])&&NOTEBOOK_NOTE_KINDS.includes(n.kind)&&note(n.text)&&(!Object.hasOwn(n,'domainId')||domains.has(n.domainId))&&(!Object.hasOwn(n,'relatedDate')||researchEventDay(n.relatedDate)&&instant(n.relatedDate+'T00:00:00Z')<=t)&&(!Object.hasOwn(n,'authorLabel')||note(n.authorLabel)&&n.authorLabel.length<=80)&&(n.kind==='reference'?NOTEBOOK_REFERENCE_TYPES.includes(n.referenceType)&&https(n.sourceUrl):!Object.hasOwn(n,'referenceType')&&!Object.hasOwn(n,'sourceUrl'))&&(n.kind!=='ai-analysis'||Object.hasOwn(n,'authorLabel'))&&(n.kind==='attachment'?Object.hasOwn(n,'attachment'):!Object.hasOwn(n,'attachment'))&&e.evidence.length===0&&e.relatedId===null,'작성자 의견 형식 오류 또는 출처 근거/연결과 혼합');
   if(n.kind==='attachment'){readNotebookAttachment(n.attachment);attachmentBytes+=n.attachment.size;req(attachmentBytes<=NOTEBOOK_ATTACHMENT_TOTAL_MAX,'로컬 연구노트 전체 첨부는 2MB 이하');}
   req(!old?.versions.some(v=>v.noteRef?.kind===n.kind&&v.noteRef.text===n.text&&v.noteRef.domainId===n.domainId&&v.noteRef.relatedDate===n.relatedDate&&v.noteRef.authorLabel===n.authorLabel&&v.noteRef.referenceType===n.referenceType&&v.noteRef.sourceUrl===n.sourceUrl&&v.noteRef.attachment?.base64===n.attachment?.base64),'동일 작성자 의견 중복');
  }
  if(Object.hasOwn(e,'eventRef'))validateEventRef(old,e);
  if(Object.hasOwn(e,'periodRef')){
   const q=e.periodRef,selected=old?.event??e.event;
   req(['create','append'].includes(e.action)&&!manualEventPeriod(selected)&&exact(q,['from','to'])&&researchEventDay(q.from)&&researchEventDay(q.to)&&q.from<=selected.date&&selected.date<=q.to&&instant(q.to+'T00:00:00Z')<=t,'연구기간은 사건일 포함 2000년 이후 과거 날짜 · 사용자 지정 사건 기간은 기존 식별자 유지');
   const previous=old?.versions.filter(v=>v.periodRef).at(-1)?.periodRef;
   req(!previous||q.from!==previous.from||q.to!==previous.to,'동일 연구기간 중복');
  }
  if(Object.hasOwn(e,'processRef')){
   const p=e.processRef;req(old&&e.action==='append'&&exact(p,['version','asOf','packet'])&&Number.isInteger(p.version)&&p.version>=1&&p.version<=10&&instant(p.asOf)!==null&&instant(p.asOf)<=t&&e.evidence.length===0&&e.relatedId===null,'심층연구 연결 형식/시각 오류');
   reviewEventProcess(p.packet,{event:old.event,consent:true,asOf:p.asOf});
   const previous=old.versions.filter(v=>v.processRef).at(-1)?.processRef;
   if(previous){const diff=compareEventProcessRevisions(previous.packet,p.packet,{event:old.event,consent:true,previousAsOf:previous.asOf,asOf:p.asOf});req(diff.reviewRequired,'동일 심층연구 기록 중복');}
  }
  if(Object.hasOwn(e,'followRef')){
   req(old&&e.action==='append'&&e.evidence.length===0&&e.relatedId===null,'후속 관측 연결 형식 오류');
   const f=e.followRef;reviewNotebookFollowup(old,f,{consent:true,asOf:e.recordedAt});
   const extension=describeFollowupExtension(old,f);req(['new','extension'].includes(extension.status),'동일 관측 중복 또는 기존 자료 변경 · 별도 원본 검토 필요');
  }
  if(e.relatedId!==null)req(['append','reopen'].includes(e.action)&&token(e.relatedId)&&e.relatedId!==e.researchId&&records.has(e.relatedId)&&!links.get(e.researchId)?.has(e.relatedId),'관련 연구 연결 오류 또는 중복');
  const own=old?new Set(old.evidence.map(x=>x.sourceUrl+'\u0000'+x.sourceVersion+'\u0000'+x.claim+'\u0000'+x.stance)):new Set();
  for(const v of e.evidence){
   const evidenceFields=['id','domainId','sourceUrl','sourceVersion','publishedAt','availableAt','claim','stance'];
   const optionalFields=['claimType','economicTurningDate','officialRelease','declaredOrigin'].filter(k=>Object.hasOwn(v??{},k));
   req(exact(v,[...evidenceFields,...optionalFields])&&(!Object.hasOwn(v,'claimType')||NOTEBOOK_CLAIM_TYPES.includes(v.claimType))&&(!Object.hasOwn(v,'officialRelease')||v.officialRelease===true)&&(!Object.hasOwn(v,'declaredOrigin')||NOTEBOOK_DECLARED_ORIGINS.includes(v.declaredOrigin)&& (v.declaredOrigin!=='user-opinion'||v.claimType==='opinion'))&&token(v.id)&&domains.has(v.domainId)&&https(v.sourceUrl)&&token(v.sourceVersion)&&note(v.claim)&&['supports','contradicts','context'].includes(v.stance),'근거 형식 오류');
   const pub=instant(v.publishedAt),av=v.availableAt===null?null:instant(v.availableAt);req(pub!==null&&pub<=t&&(v.availableAt===null||av!==null&&av>=pub&&av<=t),'근거 공개/가용시각 오류');
   if(Object.hasOwn(v,'economicTurningDate'))req(researchEventDay(v.economicTurningDate)&&instant(v.economicTurningDate+'T00:00:00Z')<=pub,'경기 변곡일 연구기간 또는 발표 전 관측일 오류');
   const id=e.researchId+'\u0000'+v.id,k=v.sourceUrl+'\u0000'+v.sourceVersion+'\u0000'+v.claim+'\u0000'+v.stance;
   req(!evidenceKeys.has(id)&&!own.has(k),'기존 근거 덮어쓰기 또는 중복');evidenceKeys.add(id);own.add(k);
  }
  const x=old??{id:e.researchId,event:clone(e.event),eventResearchNumber:notebookEventResearchNumber(e.event),title:e.title,status:'active',versions:[],evidence:[]};
  x.evidence.push(...clone(e.evidence));if(e.action==='complete'){req(x.evidence.length>0,'근거 없이 완료 불가');x.status='completed';}else if(e.action==='reopen')x.status='active';
  if(e.relatedId!==null){for(const [a,b] of [[e.researchId,e.relatedId],[e.relatedId,e.researchId]]){if(!links.has(a))links.set(a,new Set());links.get(a).add(b);}}
  x.versions.push({...clone(e),status:x.status,totalEvidence:x.evidence.length});records.set(e.researchId,x);
 }
 return {records:[...records.values()].map(x=>({...x,relatedIds:[...(links.get(x.id)??[])].sort()})),sourceVerified:false,recordedTimeVerified:false,immutableArchive:false,modelEligible:false,sharedPublished:false};
}
export const NOTEBOOK_HISTORICAL_ARCHIVE_FORMAT='INVESTLAB_EVENT_NOTEBOOK_HISTORICAL_LOCAL_V1';
// Preserve exact entries and every linked dependency; this is not a permanent/authenticated store.
export function buildNotebookHistoricalArchive(packet,anchors,{consent=false,asOf}={}){
 const {records}=reviewNotebook(packet,{consent,asOf});
 req(Array.isArray(anchors)&&anchors.length>=1&&anchors.length<=2&&new Set(anchors.map(a=>a.ticker)).size===anchors.length,'역사 연구 기준 지수 오류');
 const bounds=anchors.map(a=>{req(exact(a,['ticker','through'])&&['NDX','SPX'].includes(a.ticker)&&researchEventDay(a.through)&&instant(a.through+'T00:00:00Z')<=instant(asOf),'역사 연구 기준 관측일 오류');return {ticker:a.ticker,through:a.through,cutoff:eventPeriodStart(a.through,36)};}).sort((a,b)=>a.ticker.localeCompare(b.ticker));
 const map=new Map(records.map(r=>[r.id,r])),byTicker=new Map(bounds.map(a=>[a.ticker,a.cutoff]));
 const historical=records.filter(r=>byTicker.has(r.event.ticker)&&r.event.date<byTicker.get(r.event.ticker)).sort((a,b)=>b.event.date.localeCompare(a.event.date)||a.id.localeCompare(b.id));
 const historicalIds=historical.map(r=>r.id).sort(),included=new Set(historicalIds),todo=[...historicalIds];
 for(let i=0;i<todo.length;i++)for(const id of map.get(todo[i]).relatedIds)if(!included.has(id)){included.add(id);todo.push(id);}
 const dependencyIds=[...included].filter(id=>!historicalIds.includes(id)).sort();
 const saved={format:NOTEBOOK_FORMAT,entries:packet.entries.filter(e=>included.has(e.researchId)).map(clone)};
 reviewNotebook(saved,{consent,asOf});
 return {archive:{format:NOTEBOOK_HISTORICAL_ARCHIVE_FORMAT,anchors:bounds.map(({ticker,through})=>({ticker,through})),historicalIds,dependencyIds,packet:saved},historical:historical.map(r=>({id:r.id,event:clone(r.event),title:r.title,status:r.status,version:r.versions.length,evidenceCount:r.evidence.length})),bounds,sourceVerified:false,completenessVerified:false,permanentArchive:false};
}
export function reviewNotebookHistoricalArchive(archive,opts){
 req(exact(archive,['format','anchors','historicalIds','dependencyIds','packet'])&&archive.format===NOTEBOOK_HISTORICAL_ARCHIVE_FORMAT,'역사 기록 백업 형식 오류');
 const rebuilt=buildNotebookHistoricalArchive(archive.packet,archive.anchors,opts);
 req(rebuilt.archive.historicalIds.length>0&&['anchors','historicalIds','dependencyIds'].every(k=>JSON.stringify(rebuilt.archive[k])===JSON.stringify(archive[k]))&&JSON.stringify(rebuilt.archive.packet.entries)===JSON.stringify(archive.packet.entries),'역사 기록 식별자·연결 근거·보관 분류 불일치');
 return rebuilt;
}
export function appendNotebook(packet,entry,opts){reviewNotebook(packet,opts);const next={format:NOTEBOOK_FORMAT,entries:[...clone(packet.entries),clone(entry)]};reviewNotebook(next,opts);return next;}
// Per record, using only the selected prefix. Equal text is not independent
// confirmation, and a manually declared alias is not an authenticated identity.
function compareAnalysisNotes(record,from,to){
 const authors=new Map(),texts=new Map(),items=[];
 let before=0;
 for(const v of record.versions.slice(0,to)){
  const n=v.noteRef;
  if(n?.kind!=='ai-analysis')continue;
  let author=authors.get(n.authorLabel);
  if(!author){
   author={label:n.authorLabel,first:v.version,firstAt:v.recordedAt,last:null,lastAt:null,before:0,added:0};
   authors.set(n.authorLabel,author);
  }
  if(v.version<=from){author.before++;before++;}
  else{
   author.added++;
   items.push({version:v.version,recordedAt:v.recordedAt,label:n.authorLabel,
    previousByAlias:author.last,firstSameText:texts.get(n.text)??null});
  }
  if(!texts.has(n.text))texts.set(n.text,v.version);
  author.last=v.version;author.lastAt=v.recordedAt;
 }
 return {before,added:items.length,authors:[...authors.values()],items,distinctTexts:texts.size,identityVerified:false};
}
export function compareNotebookVersions(record,from,to){
 req(record&&Number.isInteger(from)&&Number.isInteger(to)&&from>=1&&to>=from&&to<=record.versions.length,'비교 버전 오류');
 const a=record.versions[from-1],b=record.versions[to-1],changes=record.versions.slice(from,to);
 const addedEvidence=changes.flatMap(e=>clone(e.evidence));
 return {from,to,analysisNotes:compareAnalysisNotes(record,from,to),fromStatus:a.status,toStatus:b.status,addedEvidence,addedAuthorNotes:notebookAuthorNotes({versions:changes}),addedClaimTypes:summarizeNotebookClaimTypes({evidence:addedEvidence}),addedRelatedIds:changes.map(e=>e.relatedId).filter(Boolean),eventLinks:changes.filter(e=>e.eventRef).map(e=>({...clone(e.eventRef),version:e.version})),addedResearchPeriods:changes.filter(e=>e.periodRef).map(e=>({...clone(e.periodRef),version:e.version,recordedAt:e.recordedAt})),changes:changes.map(e=>({version:e.version,action:e.action,reason:e.reason,recordedAt:e.recordedAt})),immutableArchive:false};
}

 // Attach a complete selected process snapshot, not a verified source or a new forecast.
export function attachNotebookProcess(packet,{researchId,event,processRef,recordedAt,editorLabel},{consent=false,asOf}={}){
 const view=reviewNotebook(packet,{consent,asOf}),r=view.records.find(x=>x.id===researchId);
 req(r&&r.status==='active'&&event&&['id','ticker','date'].every(k=>event[k]===r.event[k]),'동일 사건의 연구 중 기록을 먼저 선택하세요. 완료 연구는 직접 재개해야 합니다.');
 const next=appendNotebook(packet,{...(editorLabel===undefined?{}:{editorLabel}),researchId,version:r.versions.length+1,action:'append',recordedAt,event:null,title:null,reason:'심층연구 기록 v'+processRef?.version+' 연결 · 미검증',evidence:[],relatedId:null,processRef},{consent,asOf});
 req(new TextEncoder().encode(JSON.stringify(next,null,2)).length<=4000000,'연구기록 파일 용량 초과');return next;
}

 // Fixed descriptive research rule, not an empirically approved signal. Historical snapshots replay with V1.
export const FOLLOWUP_PATH_RULE_V1=Object.freeze({version:'event-follow-path-v1',thresholdPct:3});
export function classifyObservedPath(closes){return classifyPathWindow(closes,61);}
function classifyPathWindow(closes,maxLength){
 req(Array.isArray(closes)&&closes.length>=2&&closes.length<=maxLength&&closes.every(x=>Number.isFinite(x)&&x>0),'후속 경로 가격 오류');
 const base=closes[0],threshold=FOLLOWUP_PATH_RULE_V1.thresholdPct,eps=1e-9,pct=(x,y)=>100*(x/y-1);
 const returns=closes.map(x=>pct(x,base));req(returns.every(Number.isFinite),'후속 경로 수치 오류');
 let trough=base,declineIndex=null,reboundIndex=null,reboundLow=null,reboundHigh=null,lowerLowIndex=null,retreatIndex=null;
 for(let i=1;i<closes.length;i++){
  const x=closes[i];
  if(reboundIndex===null){
   trough=Math.min(trough,x);
   if(declineIndex===null&&returns[i]<=-threshold+eps)declineIndex=i;
   if(declineIndex!==null&&pct(x,trough)>=threshold-eps){reboundIndex=i;reboundLow=trough;reboundHigh=x;}
  }else{
   if(lowerLowIndex===null&&x<reboundLow)lowerLowIndex=i;
   reboundHigh=Math.max(reboundHigh,x);
   if(retreatIndex===null&&pct(x,reboundHigh)<=-threshold+eps)retreatIndex=i;
  }
 }
 const final=returns.at(-1),min=Math.min(...returns),max=Math.max(...returns);
 const direction=final>=threshold-eps?'up':final<=-threshold+eps?'down':'within-band';
 const pathType=lowerLowIndex!==null?'lower-low-after-rebound':retreatIndex!==null?'rebound-retreat':reboundIndex!==null?'rebound-observed':direction==='up'&&min>=-eps?'up-side-only':direction==='down'&&max<=eps?'down-side-only':min>-threshold+eps&&max<threshold-eps?'within-band':'mixed';
 // Separate exact event-day-close recovery from rebound and pre-event peak recovery.
 // Keep the existing V1 path classification unchanged; no claim of continuous holding.
 const firstRecoveryIndex=declineIndex===null?-1:closes.findIndex((x,i)=>i>declineIndex&&x>=base);
 const eventCloseRecovery={ruleVersion:'event-close-recovery-v1',status:declineIndex===null?'no-threshold-decline':firstRecoveryIndex<0?'not-recovered':closes.at(-1)>=base?'recovered-at-end':'recovered-then-below',firstRecoveryIndex:firstRecoveryIndex<0?null:firstRecoveryIndex};
 return {ruleVersion:FOLLOWUP_PATH_RULE_V1.version,thresholdPct:threshold,direction,pathType,declineIndex,reboundIndex,lowerLowIndex,retreatIndex,minReturnPct:min,maxReturnPct:max,eventCloseRecovery,empiricallyValidated:false,forecastEligible:false};
}
// Reuse the notebook rule in live event detail, only for an exactly matching daily follow-up window.
// Confirmed monthly follow-up classification uses actual contiguous daily input closes
// through the exact target month end, not the following-month confirmation price.
function classifyMonthlyEventFollowup(group,index,outcome){
 if(!Array.isArray(group)||!Number.isInteger(index)||index<0||!outcome||outcome.status!=='observed'||![1,3,6,12].includes(outcome.months)||Object.hasOwn(outcome,'sessions'))return null;
 try{
  const month=date=>Number(date.slice(0,4))*12+Number(date.slice(5,7))-1;
  const base=group[index],endIndex=group.findIndex(r=>r.date===outcome.date);
  if(!base||endIndex<=index||endIndex+1>=group.length||!group[index+1])return null;
  const closeMonth=month(base.date),endMonth=month(group[endIndex].date),confirm=group[endIndex+1];
  if(month(group[index+1].date)!==closeMonth+1||endMonth!==closeMonth+outcome.months||month(confirm.date)!==endMonth+1||confirm.date!==outcome.confirmationDate)return null;
  const withConfirm=group.slice(index,endIndex+2),paths=splitEventRows(withConfirm);
  if(paths.length!==1||paths[0].length!==withConfirm.length||new Set(withConfirm.map(r=>month(r.date))).size!==outcome.months+2)return null;
  const prices=withConfirm.slice(0,-1).map(r=>r.close),pct=(a,b)=>100*(a/b-1);
  let peak=prices[0],mdd=0;for(const x of prices.slice(1)){peak=Math.max(peak,x);mdd=Math.min(mdd,pct(x,peak));}
  if(pct(prices.at(-1),prices[0])!==outcome.returnPct||mdd!==outcome.maxDrawdownPct)return null;
  return classifyPathWindow(prices,370);
 }catch{return null;}
}
export function classifyEventFollowup(group,index,outcome){
 if(outcome&&Object.hasOwn(outcome,'months'))return classifyMonthlyEventFollowup(group,index,outcome);
 if(!Array.isArray(group)||!Number.isInteger(index)||index<0||!outcome||outcome.status!=='observed'||![1,3,5,10,20,60].includes(outcome.sessions)||index+outcome.sessions>=group.length)return null;
 const window=group.slice(index,index+outcome.sessions+1);
 try{if(splitEventRows(window).length!==1||splitEventRows(window)[0].length!==window.length)return null;const observed=followEvent(window,0).find(f=>f.sessions===outcome.sessions);if(observed.status!=='observed'||observed.date!==outcome.date||observed.returnPct!==outcome.returnPct||observed.maxDrawdownPct!==outcome.maxDrawdownPct)return null;return classifyObservedPath(window.map(r=>r.close));}catch{return null;}
}
// Descriptive observed closes only; not verified exchange sessions, forecast accuracy or actual source identity.
// Input must already pass reviewNotebookFollowup. Never overwrite an existing observation prefix.
export function describeFollowupExtension(record,ref){
 const version=record?.versions?.filter(v=>v.followRef&&v.followRef.processNotebookVersion===ref.processNotebookVersion).at(-1),prior=version?.followRef;
 if(!prior)return {status:'new',previousNotebookVersion:null,previousCount:0,currentCount:ref.rows.length-1,newObservations:ref.rows.length-1};
 const result={previousNotebookVersion:version.version,previousCount:prior.rows.length-1,currentCount:ref.rows.length-1,newObservations:0};
 if(ref.through<prior.through||ref.source!==prior.source||ref.rows.length<prior.rows.length||!prior.rows.every((row,i)=>row.date===ref.rows[i].date&&row.close===ref.rows[i].close))return {...result,status:'conflict'};
 if(ref.rows.length===prior.rows.length)return {...result,status:'unchanged'};
 return {...result,status:'extension',newObservations:ref.rows.length-prior.rows.length};
}
export function reviewNotebookFollowup(record,ref,{consent=false,asOf}={}){
 const t=instant(asOf),p=record?.versions?.find(v=>v.version===ref?.processNotebookVersion&&v.processRef);
 req(consent===true&&t!==null&&p&&instant(p.recordedAt)<=t&&exact(ref,['processNotebookVersion','through','source','rows'])&&day(ref.through)&&Date.parse(ref.through+'T00:00:00Z')<=t&&typeof ref.source==='string'&&ref.source.trim()===ref.source&&ref.source.length>0&&ref.source.length<=1000&&Array.isArray(ref.rows)&&ref.rows.length>=1&&ref.rows.length<=61,'후속 관측 및 심층연구 버전 확인');
 req(ref.rows.every(r=>exact(r,['date','close'])&&day(r.date)&&r.date<=ref.through&&Number.isFinite(r.close)&&r.close>0)&&ref.rows[0].date===record.event.date,'사건 기준 관측값 또는 기준일 오류');
 const groups=splitEventRows(ref.rows);req(groups.length===1&&groups[0].length===ref.rows.length,'관측 공백 연결 금지');
 const outcomes=followEvent(groups[0],0);req(outcomes.every(x=>x.status!=='observed'||Number.isFinite(x.returnPct)&&Number.isFinite(x.maxDrawdownPct)),'후속 수치 범위 오류');
 return {event:clone(record.event),processNotebookVersion:p.version,processVersion:p.processRef.version,processAsOf:p.processRef.asOf,through:ref.through,lastObservation:ref.rows.at(-1).date,source:ref.source,observedCount:ref.rows.length-1,outcomes:outcomes.map(x=>({...x,path:x.status==='observed'?classifyObservedPath(ref.rows.slice(0,x.sessions+1).map(r=>r.close)):null})),classificationRule:FOLLOWUP_PATH_RULE_V1,forecastEvaluationStatus:'not-a-frozen-forecast',calendarVerified:false,sourceVerified:false,forecastAccuracy:null,modelEligible:false,alertEligible:false};
}
export function attachNotebookFollowup(packet,{researchId,event,followRef,recordedAt,editorLabel},{consent=false,asOf}={}){
 const v=reviewNotebook(packet,{consent,asOf}),r=v.records.find(x=>x.id===researchId);
 req(r&&r.status==='active'&&event&&['id','ticker','date'].every(k=>event[k]===r.event[k]),'동일 사건의 연구 중 기록 필요');
 const next=appendNotebook(packet,{...(editorLabel===undefined?{}:{editorLabel}),researchId,version:r.versions.length+1,action:'append',recordedAt,event:null,title:null,reason:'심층연구 연결 노트 v'+followRef?.processNotebookVersion+' 후속 관측 기록 · 미검증',evidence:[],relatedId:null,followRef},{consent,asOf});
 req(new TextEncoder().encode(JSON.stringify(next,null,2)).length<=4000000,'연구기록 파일 용량 초과');return next;
}

 // Local linkage gate: never use retrospective observed path labels as model inputs.
 // Freeze/holdout times and original data identity are declarations, not authenticated proof.
 export function reviewNotebookContribution(notebook,bundle,{consent=false,asOf}={}){
  const view=reviewNotebook(notebook,{consent,asOf});
  const strict=bundle?.format==='INVESTLAB_EVENT_CONTRIBUTION_LOCAL_V2';
  req((strict&&exact(bundle,['format','forecast','ablation','holdout','links','provenance'])||bundle?.format==='INVESTLAB_EVENT_CONTRIBUTION_LOCAL_V1'&&exact(bundle,['format','forecast','ablation','holdout','links'])),'사건 기여도 연결 자료 형식 오류');
  const {forecast,ablation,holdout,links}=bundle;
  const result=reviewIndexContribution(forecast,ablation,{consent,asOf}),windows=ablation.windows;
  req(ablation.plan.mode==='declared-issued'&&ablation.plan.version==='first'&&windows.length>0,'사전 선언 최초 예측만 비교 가능 · 사후 모의 별도');
  req(exact(holdout,['planId','frozenAt','trainingEnd','start','end'])&&token(holdout.planId)&&instant(holdout.frozenAt)!==null&&day(holdout.trainingEnd)&&day(holdout.start)&&day(holdout.end)&&holdout.trainingEnd<holdout.start&&holdout.start<=holdout.end&&instant(holdout.frozenAt)<Date.parse(holdout.start+'T00:00:00Z')&&windows.every(w=>w.baseDate>=holdout.start&&w.targetDate<=holdout.end&&instant(holdout.frozenAt)<instant(w.inputAvailableThrough)),'사전 고정 선언 및 분리 평가기간 필요');
  req([ablation.baseline,ablation.augmented].every(m=>new Date(instant(m.trainingAvailableThrough)).toISOString().slice(0,10)<=holdout.trainingEnd),'학습기간과 평가기간 중첩 금지');
  req(Array.isArray(links)&&links.length<=windows.length,'연결 수 오류');
  const by=new Map(),planned=new Set(windows.map(w=>w.baseDate+'|'+w.targetDate));
  for(const l of links){
   req(exact(l,['baseDate','targetDate','researchId','eventId','processNotebookVersion','followNotebookVersion','evidenceId'])&&planned.has(l.baseDate+'|'+l.targetDate)&&token(l.researchId)&&isLocalResearchCandidateId(l.eventId,{ticker:ablation.plan.ticker,date:l.baseDate})&&token(l.evidenceId)&&Number.isSafeInteger(l.processNotebookVersion)&&l.processNotebookVersion>0&&Number.isSafeInteger(l.followNotebookVersion)&&l.followNotebookVersion>l.processNotebookVersion&&!by.has(l.baseDate+'|'+l.targetDate),'평가창 중복 또는 연결 형식 오류');
   by.set(l.baseDate+'|'+l.targetDate,l);
  }
  const originals=new Map();
  if(strict){
   req(Array.isArray(bundle.provenance)&&bundle.provenance.length<=windows.length,'원본 대조 자료 범위 오류');
   for(const p of bundle.provenance){
    req(exact(p,['baseDate','targetDate','evidence','sourceRef','evidenceHash','observationSourceRef'])&&planned.has(p.baseDate+'|'+p.targetDate)&&!originals.has(p.baseDate+'|'+p.targetDate)&&token(p.sourceRef)&&token(p.observationSourceRef)&&typeof p.evidenceHash==='string'&&/^[a-f0-9]{64}$/.test(p.evidenceHash),'원본 대조 식별 오류');
    originals.set(p.baseDate+'|'+p.targetDate,p);
   }
  }
  const observed=new Map(forecast.observations.filter(o=>o.ticker===ablation.plan.ticker).map(o=>[o.date,o]));
  const audit=windows.map((w,i)=>{
   const l=by.get(w.baseDate+'|'+w.targetDate),r=view.records.find(x=>x.id===l?.researchId);
   const out={baseDate:w.baseDate,targetDate:w.targetDate,researchId:l?.researchId??null,processNotebookVersion:l?.processNotebookVersion??null,followNotebookVersion:l?.followNotebookVersion??null,baseStatus:result.audit[i].status,status:null,
    versionCheck:null,firstGap:result.audit[i].firstGap??null,gaps:result.audit[i].gaps??null};
   const finish=status=>({...out,status});
   if(!l||!r)return finish('missing-link');
   if(r.event.id!==l.eventId||r.event.ticker!==ablation.plan.ticker||r.event.date!==w.baseDate)return finish('event-mismatch');
   const p=r.versions.find(v=>v.version===l.processNotebookVersion&&v.processRef),f=r.versions.find(v=>v.version===l.followNotebookVersion&&v.followRef);
   out.versionCheck={processFound:!!p,followFound:!!f,referencedProcess:f?.followRef.processNotebookVersion??null};
   if(!p||!f||f.followRef.processNotebookVersion!==p.version)return finish('version-mismatch');
   const cutoff=instant(w.inputAvailableThrough);
   if(instant(p.recordedAt)>cutoff||instant(p.processRef.asOf)>cutoff)return finish('retrospective-process');
   const evidence=p.processRef.packet.evidence.find(e=>e.id===l.evidenceId);
   if(!evidence||evidence.indicatorId!==ablation.signal.id||evidence.availableAt===null||!w.evidence||instant(evidence.availableAt)!==instant(w.evidence.availableAt)||instant(evidence.availableAt)>cutoff)return finish('evidence-mismatch');
   if(result.audit[i].status!=='included')return finish('base-review-blocked');
   if(strict){
    const origin=originals.get(w.baseDate+'|'+w.targetDate);
    if(!origin)return finish('provenance-missing');
    // Exact snapshot equality, not proof that the supplied digest or source is authentic.
    if(!exact(origin.evidence,Object.keys(evidence))||Object.keys(evidence).some(k=>origin.evidence[k]!==evidence[k])||origin.sourceRef!==w.evidence.sourceRef||origin.evidenceHash!==w.evidence.evidenceHash)return finish('provenance-mismatch');
    if(![w.baseDate,...w.pathDates].every(date=>observed.get(date)?.sourceRef===origin.observationSourceRef))return finish('observation-source-mismatch');
   }
   const closes=new Map(f.followRef.rows.map(x=>[x.date,x.close]));
   if(![w.baseDate,...w.pathDates].every(date=>closes.has(date)&&observed.has(date)&&closes.get(date)===observed.get(date).close&&instant(observed.get(date).availableAt)<=instant(f.recordedAt)))return finish('observation-mismatch');
   return finish('linked-local');
  });
  const linkedCount=audit.filter(x=>x.status==='linked-local').length,complete=linkedCount===windows.length;
  // One primary reason per blocked window. Base and notebook gates can fail together.
  const blockedReasons={};
  for(const row of audit){
   if(row.status==='linked-local')continue;
   const key=row.status==='base-review-blocked'?row.baseStatus:row.status;
   blockedReasons[key]=(blockedReasons[key]??0)+1;
  }
  // Do not publish a favorable selected subset when any preregistered window is missing.
  const fullPath=complete&&result.path.n===windows.length;
  const sign=value=>Math.abs(value)<1e-10?0:Math.sign(value);
  const intervals=complete?result.audit.map((row,i)=>{
   const link=audit[i],directionChange=Number(row.augmentedDirection)-Number(row.baselineDirection);
   const targetGain=Math.abs(row.baselineError)-Math.abs(row.augmentedError);
   const pathGain=fullPath?row.baselinePathMae-row.augmentedPathMae:null;
   req(Number.isFinite(targetGain)&&(!fullPath||Number.isFinite(pathGain)),'기간별 오차 수치 범위 초과');
   return {baseDate:row.baseDate,targetDate:row.targetDate,researchId:link.researchId,
    processVersion:link.processNotebookVersion,followVersion:link.followNotebookVersion,
    inputThrough:windows[i].inputAvailableThrough,signalActive:row.state,
    directionBefore:row.baselineDirection,directionAfter:row.augmentedDirection,directionChange,
    targetGain,pathGain,directionConflict:directionChange*sign(targetGain)<0,
    pathConflict:fullPath?sign(targetGain)*sign(pathGain)<0:null,
    pathStatus:row.pathStatus,comparedPoints:row.comparedPoints,plannedPoints:row.plannedPoints};
  }):[];
  const variant=m=>({id:m.id,version:m.version});
  return {formatVersion:strict?2:1,declaredOriginalsCompared:strict,plannedCount:windows.length,linkedCount,blockedReasons,audit,holdout:clone(holdout),comparison:complete?{
   target:result.target,path:result.path.n===windows.length?result.path:null,
   completePaths:result.path.n,minimumSampleMet:result.minimumSampleMet,
   intervals,baseline:variant(ablation.baseline),augmented:variant(ablation.augmented),indicatorId:ablation.signal.id,
   directionImproved:intervals.filter(x=>x.directionChange>0).length,
   directionWorsened:intervals.filter(x=>x.directionChange<0).length,
   directionConflicts:intervals.filter(x=>x.directionConflict).length,
   pathConflicts:fullPath?intervals.filter(x=>x.pathConflict).length:null
  }:null,localComparisonOnly:true,holdoutIndependentlyVerified:false,planPreregistrationVerified:false,sourceVerified:false,actualEvaluatedWindows:0,modelPromotionAllowed:false,alertEligible:false};
 }

// Derived lineage only: replay the notebook and keep each follow-up tied to
// the exact linked notebook version, never the latest process by default.
export function reviewNotebookLineage(packet,{researchId,consent=false,asOf}={}){
 const view=reviewNotebook(packet,{consent,asOf}),record=view.records.find(x=>x.id===researchId);
 req(record,'연구 이력 선택 필요');
 const processVersions=record.versions.filter(v=>v.processRef);
 const followVersions=record.versions.filter(v=>v.followRef);
 const rows=processVersions.map((v,i)=>{
  const prev=processVersions[i-1],p=v.processRef;
  const review=reviewEventProcess(p.packet,{event:record.event,consent:true,asOf:p.asOf});
  const diff=prev?compareEventProcessRevisions(prev.processRef.packet,p.packet,{event:record.event,consent:true,previousAsOf:prev.processRef.asOf,asOf:p.asOf}):null;
  const followups=followVersions.filter(f=>f.followRef.processNotebookVersion===v.version).map(f=>{
   const result=reviewNotebookFollowup(record,f.followRef,{consent:true,asOf:f.recordedAt});
   return {notebookVersion:f.version,recordedAt:f.recordedAt,through:result.through,lastObservation:result.lastObservation,source:result.source,observedCount:result.observedCount,outcomes:result.outcomes,forecastEvaluationStatus:result.forecastEvaluationStatus};
  });
  // Preserve the first appearance of each observed horizon in this version only.
  const first=new Map();
  for(const f of followups)for(const o of f.outcomes){
   if(o.status!=='observed'||first.has(o.sessions))continue;
   first.set(o.sessions,{sessions:o.sessions,date:o.date,returnPct:o.returnPct,maxDrawdownPct:o.maxDrawdownPct,
    notebookVersion:f.notebookVersion,recordedAt:f.recordedAt,
    recordedBeforeOutcomeDay:instant(v.recordedAt)<Date.parse(o.date+'T00:00:00Z')});
  }
  const evidenceReview={
   hypotheses:review.stages.filter(s=>s.status==='hypothesis').map(s=>({
    stage:s.label,claim:s.note,evidence:s.evidence.map(e=>({id:e.id,claim:e.claim,sourceUrl:e.sourceUrl,
     sourceVersion:e.sourceVersion,stance:e.stance,declaredPrior:e.declaredPrior}))
   })),
   firstOutcomes:[...first.values()],verified:false,modelEligible:false
  };
  return {evidenceReview,notebookVersion:v.version,processVersion:p.version,declaredAsOf:p.asOf,recordedAt:v.recordedAt,previousLinkedNotebookVersion:prev?.version??null,latestLinked:i===processVersions.length-1,evidenceCount:p.packet.evidence.length,distinctDeclaredEvidence:review.evidenceQuality.distinctDeclaredCount,duplicateEvidence:review.evidenceQuality.duplicateCount,reviewCandidate:diff?.reviewCandidate??null,followups,latestFollowup:followups.at(-1)??null,observedOutcomeAvailable:followups.some(f=>f.outcomes.some(o=>o.status==='observed')),forecastEvaluationStatus:'not-a-frozen-forecast'};
 });
 return {researchId:record.id,event:clone(record.event),status:record.status,notebookVersions:record.versions.length,processCount:rows.length,followupCount:followVersions.length,processWithObservedOutcome:rows.filter(r=>r.observedOutcomeAvailable).length,latestLinkedNotebookVersion:rows.at(-1)?.notebookVersion??null,rows,actualEvaluatedWindows:0,sourceVerified:false,recordedTimeVerified:false,modelEligible:false,alertEligible:false};
}

// Group declarations only within the recalled selection. Do not discard counterclaims.
function referenceSourceSummary(items){
 const groups=new Map(),urls=new Set();
 let claims=0,repeated=0;
 for(const item of items){
  if(item.category!=='source-claim')continue;
  claims++;
  urls.add(item.sourceUrl);
  const key=JSON.stringify([item.sourceUrl,item.sourceVersion]);
  if(!groups.has(key))groups.set(key,{number:groups.size+1,claims:new Set(),events:new Set(),n:0});
  const group=groups.get(key);
  group.n++;
  group.events.add(item.researchId);
  const claim=JSON.stringify([item.text,item.stance,item.kind]);
  if(group.claims.has(claim))repeated++;
  group.claims.add(claim);
 }
 const links=items.map(item=>{
  if(item.category!=='source-claim')return null;
  const g=groups.get(JSON.stringify([item.sourceUrl,item.sourceVersion]));
  return {number:g.number,uses:g.n,events:g.events.size};
 });
 return {claims,urls:urls.size,editions:groups.size,repeated,links};
}


// Same contiguous window and V1 decline rule as the notebook. Retrospective only.
export function reviewRecoveryEvidence(review,rows=[]){
 const start=review.event.date;
 req(Array.isArray(rows)&&rows.length<=61&&rows.every((r,i)=>day(r.date)&&(i?r.date>rows[i-1].date:r.date===start)&&Number.isFinite(r.close)&&r.close>0),'회복 비교 구간 오류');
 const path=rows.length>1?classifyObservedPath(rows.map(r=>r.close)):null;
 const decline=rows[path?.declineIndex]?.date??null;
 const recovery=rows[path?.eventCloseRecovery.firstRecoveryIndex]?.date??null;
 const canonical=new Map(review.evidenceQuality.rows.map(r=>[r.id,r.canonicalId]));
 const roles=new Map(review.factorRoles.reusedAcrossRoles.map(r=>[r.canonicalId,r.roleIds.filter(id=>id!=='recovery')]));
 const unique=new Map();
 for(const e of review.stages.find(s=>s.id==='recovery').evidence){
  const key=canonical.get(e.id);
  if(unique.has(key)){unique.get(key).ids.push(e.id);continue;}
  const date=e.availableAt===null?null:new Date(instant(e.availableAt)).toISOString().slice(0,10);
  const timing=!date?'unknown':!rows.length?'no-window':date>rows.at(-1).date?'outside':
   date<start?'prior':date===start?'event':!decline||date<decline?'before-drop':
   date===decline?'drop':!recovery?'pending':date<recovery?'between':date===recovery?'same':'after';
  unique.set(key,{ids:[e.id],date,stance:e.stance,otherRoles:roles.get(key)??[],timing});
 }
 const items=[...unique.values()];
 return {decline,recovery,through:rows.at(-1)?.date??null,observations:Math.max(0,rows.length-1),
  status:path?.eventCloseRecovery.status??'insufficient',items,exclusive:items.filter(x=>!x.otherRoles.length).length};
}

// Derive maturity only from a validated, contiguous local prefix. A later
// through date by itself does not complete a window.
export function followupProgress(record,ref,options){
 const review=reviewNotebookFollowup(record,ref,options);
 const extension=describeFollowupExtension(record,ref);
 if(extension.status==='conflict')return {extension,review:null,completed:[],next:null};
 const completed=review.outcomes.filter(x=>x.status==='observed'&&x.sessions>extension.previousCount)
  .map(x=>({sessions:x.sessions,date:x.date}));
 const pending=review.outcomes.find(x=>x.status!=='observed');
 const next=pending?{sessions:pending.sessions,remaining:pending.sessions-review.observedCount}:null;
 return {review,extension,completed,next};
}


// 24-19: include all direct source claims, independently of the related-event hypothesis filter.
export function eventSourceReview(records,event,{consent=false}={}){
 if(consent!==true||!event)return null;
 const r=exactNotebookEventRecord(records,event);
 if(!r)return null;
 const notes=notebookAuthorNotes(r).filter(n=>['hypothesis','analysis-opinion','counter-evidence-claim','research-conclusion','ai-analysis'].includes(n.kind));
 const claims=r.versions.flatMap(v=>v.evidence.map(e=>({
  id:e.id,version:v.version,recordedAt:v.recordedAt,claim:e.claim,kind:e.claimType??'unclassified',
  stance:e.stance,sourceUrl:e.sourceUrl,sourceVersion:e.sourceVersion,publishedAt:e.publishedAt,
  availableAt:e.availableAt,chronology:claimChronology(e,v,event)
 })));
 const references=notebookAuthorNotes(r).filter(n=>n.kind==='reference');
 return {researchId:r.id,title:r.title,notes,references,claims,sourceVerified:false,impactVerified:false};
}

// Read-only overview for reviewed notes. A price date never identifies a note.
export function notebookFollowupOverview(records,inputs,{consent=false,asOf}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&Array.isArray(records)&&Array.isArray(inputs),'연구노트 이용 동의 및 조회 시각 확인');
 const byTicker=new Map();
 for(const {ticker,through,source,segments} of inputs){
  req(['NDX','SPX'].includes(ticker)&&!byTicker.has(ticker)&&day(through)&&
   Date.parse(through+'T00:00:00Z')<=now&&Array.isArray(segments),'지수 기준일 확인');
  const dates=new Map();
  let previous='';
  for(const segment of segments){
   for(const group of splitEventRows(segment)){
    for(const [index,row] of group.entries()){
     req(row.date>previous&&row.date<=through,'지수 관측일 중복 또는 범위 오류');
     previous=row.date;
     dates.set(row.date,{group,index});
    }
   }
  }
  byTicker.set(ticker,{dates,source,through});
 }
 const items=records.map(record=>{
  const {id,event,versions}=record;
  const created=versions[0].recordedAt;
  req(versions.every(v=>instant(v.recordedAt)!==null&&instant(v.recordedAt)<=now),'연구 작성시각 확인');
  const item={id,event:{...event},created,status:record.status,windows:[],next:null};
  const series=byTicker.get(event.ticker),position=series?.dates.get(event.date);
  if(!position)return {...item,state:series?'missing-date':'missing-index'};
  const {group,index}=position;
  const rows=group.slice(index,index+61).map(({date,close})=>({date,close}));
  const process=versions.filter(v=>v.processRef).at(-1);
  const progress=process?followupProgress(record,{processNotebookVersion:process.version,
   through:series.through,source:series.source,rows},{consent,asOf}):null;
  if(progress&&!progress.review)return {...item,state:'conflict'};
  const outcomes=progress?progress.review.outcomes:followEvent(rows,0);
  const windows=outcomes.filter(o=>o.status==='observed').map(o=>{
   req(Number.isFinite(o.returnPct)&&Number.isFinite(o.maxDrawdownPct),'후속 수치 범위 오류');
   return {sessions:o.sessions,date:o.date,returnPct:o.returnPct,maxDrawdownPct:o.maxDrawdownPct,
    saved:!!progress&&o.sessions<=progress.extension.previousCount};
  });
  const pending=outcomes.find(o=>o.status!=='observed');
  const gap=!!pending&&rows.at(-1).date<series.through;
  return {...item,windows,through:series.through,source:series.source,
   state:gap?'gap':!pending?'complete':'waiting',processVersion:process?.version??null,
   next:pending&&!gap?{sessions:pending.sessions,remaining:pending.sessions-rows.length+1}:null};
 }).sort((a,b)=>b.event.date.localeCompare(a.event.date)||a.id.localeCompare(b.id));
 return {items,calendarVerified:false,modelEligible:false};
}

// A later hypothesis must not turn an old note into a hypothesis retroactively.
export function compareNotebookAlternatives(records,event,{consent=false,through,left=0,right=1}={}){
 const record=consent===true&&event?exactNotebookEventRecord(records,event):null;
 if(!record)return null;
 const n=through??record.versions.length;
 req(Number.isInteger(n)&&n>=1&&n<=record.versions.length,'연구노트 기준 버전 오류');
 const versions=record.versions.slice(0,n),evidence=versions.flatMap(v=>v.evidence);
 const groups=hypothesisReview({versions,evidence},event);
 const options=groups.map(g=>({domain:g.domainId,claim:g.claim}));
 const version=versions.at(-1);
 const base={through:n,recordedAt:version.recordedAt,options,independenceVerified:false,causalityVerified:false,modelEligible:false};
 if(groups.length<2)return {...base,pair:null};
 req(Number.isInteger(left)&&Number.isInteger(right)&&left!==right&&groups[left]&&groups[right],'서로 다른 원인 가설을 선택하세요.');
 const lookup=new Map(evidence.map(e=>[e.id,e]));
 function describe(g){
  const urls=new Set(),verification=[];
  for(const item of g.entries){
   const e=lookup.get(item.id);
   urls.add(e.sourceUrl);
   if(e.claimType==='verification-result')verification.push({version:item.version,id:e.id,stance:e.stance});
  }
  const status=g.support&&g.counter?'mixed':g.counter?'counter':g.support?'support':'context';
  return {domain:g.domainId,claim:g.claim,status,urls,verification,firstVersion:g.firstVersion,
   support:g.support,counter:g.counter,other:g.entries.length-g.support-g.counter,
   prior:g.entries.filter(x=>x.sourceTiming==='prior').length,
   later:g.entries.filter(x=>x.sourceTiming==='later').length,
   unknown:g.entries.filter(x=>x.sourceTiming==='unknown').length};
 }
 const a=describe(groups[left]),b=describe(groups[right]);
 const shared=[...a.urls].filter(u=>b.urls.has(u)).length;
 const summary=({urls,...item})=>({...item,sourceCount:urls.size});
 return {...base,pair:{left:summary(a),right:summary(b),shared,unique:new Set([...a.urls,...b.urls]).size}};
}


export function changeNotebookEventSource(packet,{researchId,event,version,sourceId,operation,recordedAt,editorLabel},opts){
 const r=reviewNotebook(packet,opts).records.find(x=>x.id===researchId);
 if(!r||r.versions.length!==version||!['ticker','date','id'].every(k=>r.event[k]===event?.[k]))
  throw Error('사건 또는 연구 버전이 변경되었습니다.');
 const eventRef=makeEventRef(r,sourceId,operation);
 return appendNotebook(packet,{researchId,version:version+1,action:'append',recordedAt,
  ...(editorLabel===undefined?{}:{editorLabel}),event:null,title:null,evidence:[],relatedId:null,eventRef,
  reason:(operation==='link'?'사건 원문 연결 · ':'사건 원문 연결 해제 · ')+sourceId},opts);
}
