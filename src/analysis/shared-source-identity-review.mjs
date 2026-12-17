// Declared local source identity audit. Canonical reference identity is not source truth or independent evidence.
import {normalizeEvidence} from './shared-evidence-review.mjs';
import {eligibleSharedDemoRecords} from './shared-knowledge-lookup.mjs';
import {sharedLineageTimeline} from './shared-lineage-timeline.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
export function reviewRelatedSourceIdentities(records,entryId,evidenceByEntry,{asOf}={}){
 req(Array.isArray(records)&&records.length<=500&&new Set(records.map(x=>x.id)).size===records.length&&evidenceByEntry instanceof Map&&evidenceByEntry.size<=500,'현재 탭 자료 범위 확인');
 const scope=sharedLineageTimeline(records,entryId,{asOf,limit:500});
 if(!scope.selectedAvailable)return {selectedAvailable:false,scopeCount:0,rawSourceReferences:0,distinctReferenceIdentities:0,repeatedReferences:0,withheldReferences:0,aiExchangeCount:0,entriesWithSource:0,entriesWithoutSource:0,duplicates:[],conflicts:[],independentEvidenceCount:null,modelEligible:false};
 return reviewSourceScope(scope.rows.map(x=>x.record),evidenceByEntry);
}
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
export function reviewSelectedSourceIdentities(records,selectedIds,evidenceByEntry,{asOf}={}){
 req(Array.isArray(records)&&records.length<=500&&new Set(records.map(x=>x.id)).size===records.length&&evidenceByEntry instanceof Map&&evidenceByEntry.size<=500&&Array.isArray(selectedIds)&&selectedIds.length>=2&&selectedIds.length<=10&&selectedIds.every(uuid)&&new Set(selectedIds).size===selectedIds.length,'선택 원본 및 근거 범위 확인');
 const eligible=eligibleSharedDemoRecords(records,{asOf}),by=new Map(eligible.map(x=>[x.id,x]));req(selectedIds.every(id=>by.has(id)),'선택 원본 또는 기준시점 자료 미확보');
 // Selected records and their transitive ancestors only; unrelated siblings/descendants never enter the draft.
 const scope=new Set(),pending=[...selectedIds];
 for(let i=0;i<pending.length;i++){const id=pending[i];if(scope.has(id))continue;req(by.has(id),'상위 원본 미확보');scope.add(id);pending.push(...by.get(id).parent_ids);}
 const scoped=eligible.filter(r=>scope.has(r.id));
 return {...reviewSourceScope(scoped,evidenceByEntry),selectedIds:[...selectedIds].sort(),scopeIds:[...scope].sort()};
}
function reviewSourceScope(records,evidenceByEntry){
 const groups=new Map(),seenIds=new Set();let rawSourceReferences=0,aiExchangeCount=0,entriesWithSource=0;
 for(const record of records){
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
 return {selectedAvailable:true,scopeCount:records.length,rawSourceReferences,distinctReferenceIdentities,repeatedReferences,withheldReferences,aiExchangeCount,entriesWithSource,entriesWithoutSource:records.length-entriesWithSource,duplicates:duplicates.sort(sort),conflicts:conflicts.sort(sort),independentEvidenceCount:null,modelEligible:false};
}

export function formatSelectedSourceIdentitySummary(review,selectedIds){
 const r=review,integer=x=>Number.isSafeInteger(x)&&x>=0&&x<=5000;
 req(r?.selectedAvailable===true&&r.modelEligible===false&&r.independentEvidenceCount===null&&Array.isArray(r.selectedIds)&&Array.isArray(selectedIds)&&JSON.stringify(r.selectedIds)===JSON.stringify([...selectedIds].sort())&&Array.isArray(r.scopeIds)&&r.scopeIds.every(uuid)&&new Set(r.scopeIds).size===r.scopeIds.length&&r.scopeIds.length<=500&&selectedIds.every(id=>r.scopeIds.includes(id)),'선택 원본 출처 대조 불일치');
 req(['scopeCount','rawSourceReferences','distinctReferenceIdentities','repeatedReferences','withheldReferences','aiExchangeCount','entriesWithSource','entriesWithoutSource'].every(k=>integer(r[k]))&&r.scopeCount===r.scopeIds.length&&r.entriesWithSource+r.entriesWithoutSource===r.scopeCount&&r.distinctReferenceIdentities+r.repeatedReferences+r.withheldReferences===r.rawSourceReferences,'출처 대조 집계 오류');
 return '선택 원본 및 상위 원본 출처 대조 (현재 탭 선언 메타데이터): '+r.scopeCount+'건 · 출처 참조 '+r.rawSourceReferences+'건 · 고유 참조 식별 '+r.distinctReferenceIdentities+'개 · 반복 참조 '+r.repeatedReferences+'건 · 보류 '+r.withheldReferences+'건 · 참조 미확보 자료 '+r.entriesWithoutSource+'건 · AI 질문·답변 '+r.aiExchangeCount+'건 (별도). URL/파일 식별자 비교일 뿐 원문 변경·동일 내용·출처 독립성 미검증; 모델 자동 반영 금지.';
}
