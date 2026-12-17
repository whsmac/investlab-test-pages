// Declared local source identity audit. Canonical reference identity is not source truth or independent evidence.
import {normalizeEvidence} from './shared-evidence-review.mjs';
import {sharedLineageTimeline} from './shared-lineage-timeline.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
export function reviewRelatedSourceIdentities(records,entryId,evidenceByEntry,{asOf}={}){
 req(Array.isArray(records)&&records.length<=500&&new Set(records.map(x=>x.id)).size===records.length&&evidenceByEntry instanceof Map&&evidenceByEntry.size<=500,'현재 탭 자료 범위 확인');
 const scope=sharedLineageTimeline(records,entryId,{asOf,limit:500});
 if(!scope.selectedAvailable)return {selectedAvailable:false,scopeCount:0,rawSourceReferences:0,distinctReferenceIdentities:0,repeatedReferences:0,withheldReferences:0,aiExchangeCount:0,entriesWithSource:0,entriesWithoutSource:0,duplicates:[],conflicts:[],independentEvidenceCount:null,modelEligible:false};
 const groups=new Map(),seenIds=new Set();let rawSourceReferences=0,aiExchangeCount=0,entriesWithSource=0;
 for(const {record} of scope.rows){
  const items=evidenceByEntry.get(record.id)??[];
  req(Array.isArray(items)&&items.length<=10,'연결 근거 목록 확인');
  const raw=items.map(item=>{const {entryId,reviewStatus,modelEligible,uploadStatus,...rest}=item??{};
   req(entryId===record.id&&reviewStatus==='unverified'&&modelEligible===false&&uploadStatus==='not_uploaded'&&!seenIds.has(rest.id),'근거 연결 또는 중복 식별자 확인');seenIds.add(rest.id);return rest;});
  const validated=normalizeEvidence(raw,{entryId:record.id,consent:true});let hasSource=false;
  for(const x of validated){
   if(x.kind==='ai_exchange'){aiExchangeCount++;continue;}hasSource=true;rawSourceReferences++;
   const key=x.kind==='url'?'url:'+x.url:'file:'+x.sha256,prior=groups.get(key)??{kind:x.kind,identity:x.kind==='url'?x.url:x.sha256,refs:[],signatures:new Set()};
   prior.refs.push({entryId:record.id,observedDate:x.observedDate});
   if(x.kind==='file')prior.signatures.add(x.mime+'|'+x.size);
   groups.set(key,prior);
  }
  if(hasSource)entriesWithSource++;
 }
 let distinctReferenceIdentities=0,repeatedReferences=0,withheldReferences=0;const duplicates=[],conflicts=[];
 for(const g of groups.values()){
  const result={kind:g.kind,identity:g.identity,referenceCount:g.refs.length,entryIds:[...new Set(g.refs.map(x=>x.entryId))].sort(),observedDates:[...new Set(g.refs.map(x=>x.observedDate))].sort()};
  if(g.signatures.size>1){withheldReferences+=g.refs.length;conflicts.push(result);continue;}
  distinctReferenceIdentities++;repeatedReferences+=g.refs.length-1;if(g.refs.length>1)duplicates.push(result);
 }
 const sort=(a,b)=>b.referenceCount-a.referenceCount||a.kind.localeCompare(b.kind)||a.identity.localeCompare(b.identity);
 return {selectedAvailable:true,scopeCount:scope.total,rawSourceReferences,distinctReferenceIdentities,repeatedReferences,withheldReferences,aiExchangeCount,entriesWithSource,entriesWithoutSource:scope.total-entriesWithSource,duplicates:duplicates.sort(sort),conflicts:conflicts.sort(sort),independentEvidenceCount:null,modelEligible:false};
}
