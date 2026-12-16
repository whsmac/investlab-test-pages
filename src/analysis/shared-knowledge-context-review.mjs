// Synthetic review context only; declared validity and counterarguments are not evidence.
import {readSharedDemoPacket,eligibleSharedDemoRecords,lookupSharedDemo,SHARED_DEMO_FORMAT} from './shared-knowledge-lookup.mjs';
import {normalizeEvidence} from './shared-evidence-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const CONTEXT_REVIEW_FORMAT='INVESTLAB_SHARED_CONTEXT_REVIEW_LOCAL_V1';
export const CONTEXT_EVIDENCE_ARCHIVE_FORMAT='INVESTLAB_SHARED_CONTEXT_REVIEW_LOCAL_V2';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const text=(x,n)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=n;
export function readSharedContextReview(packet,{consent=false}={}){
 req(consent===true&&exact(packet,['format','researchPacket','reviews'])&&packet.format===CONTEXT_REVIEW_FORMAT&&Array.isArray(packet.reviews)&&packet.reviews.length<=1000,'검토 자료 형식 또는 동의 오류');
 req(new TextEncoder().encode(JSON.stringify(packet)).length<=2000000,'검토 파일 크기 초과');
 const records=readSharedDemoPacket(packet.researchPacket,{consent:true}),by=new Map(records.map(r=>[r.id,r])),seen=new Set();
 for(const r of packet.reviews){
  req(exact(r,['entryId','recordedAt','validThrough','counterIds','note'])&&by.has(r.entryId)&&instant(r.recordedAt)!==null&&(r.validThrough===null||day(r.validThrough))&&Array.isArray(r.counterIds)&&r.counterIds.length<=20&&new Set(r.counterIds).size===r.counterIds.length&&text(r.note,1000),'검토 이력 오류');
  const k=r.entryId+'|'+instant(r.recordedAt);
  req(!seen.has(k),'동시 검토 이력 충돌');seen.add(k);
  const available=eligibleSharedDemoRecords(records,{asOf:r.recordedAt}),ids=new Set(available.map(x=>x.id));
  req(ids.has(r.entryId)&&r.counterIds.every(id=>id!==r.entryId&&ids.has(id)&&['feedback','derived','ai_answer'].includes(by.get(id).entry_kind)),'검토시점에 원본 또는 반대 근거 미확보');
  // Related opposing candidate must actually descend from the reviewed entry.
  const descends=id=>{const todo=[id],visited=new Set();while(todo.length){const x=todo.pop();if(x===r.entryId)return true;if(visited.has(x))continue;visited.add(x);todo.push(...by.get(x).parent_ids);}return false;};
  req(r.counterIds.every(descends),'반대 근거 원본 연결 오류');
 }
 return {packet:structuredClone(packet),records,sourceVerified:false,modelEligible:false,synthetic:true};
}
export function lookupSharedContext(packet,{consent=false,asOf,topic='',ticker='',query='',limit=20,validity='all'}={}){
 req(['all','current','expired','unknown'].includes(validity)&&Number.isInteger(limit)&&limit>=1&&limit<=50&&instant(asOf)!==null,'유효성 조회 조건 오류');
 const {records}=readSharedContextReview(packet,{consent});
 const cutoff=instant(asOf),date=new Date(cutoff).toISOString().slice(0,10),eligible=eligibleSharedDemoRecords(records,{asOf}),by=new Map(eligible.map(x=>[x.id,x])),latest=new Map();
 for(const r of packet.reviews){if(instant(r.recordedAt)>cutoff||!by.has(r.entryId))continue;const p=latest.get(r.entryId);if(!p||instant(r.recordedAt)>instant(p.recordedAt))latest.set(r.entryId,r);}
 // Search all canonical eligible rows before applying display cap or validity filter.
 // Reuse lookup for each matching entry, with exact same index/topic/text rules.
 const q=query.trim().toLowerCase();
 // Validate input even if empty.
 lookupSharedDemo(records,{asOf,topic,ticker,query,limit:1});
 const rows=eligible.filter(r=>(!topic||r.topic===topic)&&(!ticker||r.ticker===ticker||r.ticker===null)&&(!q||(r.title+' '+r.body).toLowerCase().includes(q)));
 const assessed=rows.map(record=>{
  const r=latest.get(record.id),state=!r||r.validThrough===null?'unknown':r.validThrough<date?'expired':'current';
  const counterCandidates=r?r.counterIds.map(id=>by.get(id)).filter(Boolean):[];
  return {record,validity:state,validThrough:r?.validThrough??null,reviewRecordedAt:r?.recordedAt??null,reviewNote:r?.note??null,counterCandidates,conflictStatus:counterCandidates.length?'declared-counter-candidates':'not-reviewed-or-none-declared',sourceVerified:false,modelEligible:false};
 });
 const counts={current:0,expired:0,unknown:0};for(const h of assessed)counts[h.validity]++;
 const filtered=assessed.filter(h=>validity==='all'||h.validity===validity);
 const rank={current:0,unknown:1,expired:2};
 filtered.sort((a,b)=>rank[a.validity]-rank[b.validity]||Number(b.record.ticker===ticker&&!!ticker)-Number(a.record.ticker===ticker&&!!ticker)||instant(b.record.created_at)-instant(a.record.created_at)||a.record.id.localeCompare(b.record.id));
 const hits=filtered.slice(0,limit).map(h=>{
  // Existing lineage helper follows full eligible graph; not truncated by search filters.
  const record=h.record;
  const roots=new Set(),seen=new Set(),todo=[record.id];while(todo.length){const id=todo.pop();if(seen.has(id))continue;seen.add(id);const x=by.get(id);if(!x.parent_ids.length)roots.add(id);else todo.push(...x.parent_ids);}
  return {...h,reasons:[topic?'분야 일치':'전체 분야',ticker?(record.ticker===ticker?'지수 일치':'공통시장 자료'):'지수 제한 없음',...(q?['키워드 일치']:[])],parents:record.parent_ids.map(id=>by.get(id)),children:eligible.filter(x=>x.parent_ids.includes(record.id)),rootIds:[...roots].sort()};
 });
 return {hits,matched:filtered.length,totalMatched:rows.length,validityCounts:counts,excluded:records.length-eligible.length,futureReviewsExcluded:packet.reviews.filter(r=>instant(r.recordedAt)>cutoff).length,rootCount:new Set(hits.flatMap(h=>h.rootIds)).size,independentlyVerified:false,modelEligible:false,alertEligible:false,synthetic:true};
}

// Authoring uses the exact consumer packet. All previous review rows remain immutable.
export function contextCounterCandidates(records,entryId,{asOf,consent=false}={}){
 req(consent===true&&instant(asOf)!==null,'합성 자료 확인 및 검토 시점 필요');
 const clean=readSharedDemoPacket({format:SHARED_DEMO_FORMAT,records},{consent:true});
 const available=eligibleSharedDemoRecords(clean,{asOf}),by=new Map(available.map(r=>[r.id,r]));
 req(by.has(entryId),'검토시점에 연구자료 미확보');
 const descends=id=>{const todo=[id],visited=new Set();while(todo.length){const x=todo.pop();if(x===entryId)return true;if(visited.has(x))continue;visited.add(x);todo.push(...by.get(x).parent_ids);}return false;};
 return available.filter(r=>r.id!==entryId&&['feedback','derived','ai_answer'].includes(r.entry_kind)&&descends(r.id));
}
export function appendContextReview(records,reviews,draft,{consent=false,now}={}){
 req(consent===true&&instant(now)!==null&&exact(draft,['entryId','validThrough','counterIds','note']),'검토 기록 형식 또는 동의 오류');
 const make=rows=>({format:CONTEXT_REVIEW_FORMAT,researchPacket:{format:SHARED_DEMO_FORMAT,records},reviews:rows});
 const prior=readSharedContextReview(make(reviews),{consent:true}).packet;
 req(prior.reviews.every(r=>instant(r.recordedAt)<=instant(now)),'미래 검토 기록 존재');
 const last=prior.reviews.filter(r=>r.entryId===draft.entryId).sort((a,b)=>instant(b.recordedAt)-instant(a.recordedAt))[0];
 const candidate={...structuredClone(draft),counterIds:Array.isArray(draft.counterIds)?[...draft.counterIds].sort():draft.counterIds,recordedAt:now};
 const next=readSharedContextReview(make([...prior.reviews,candidate]),{consent:true});
 req(!last||instant(last.recordedAt)<instant(now),'검토 시점은 직전 기록 이후여야 합니다');
 return {...next,reviewCount:next.packet.reviews.length};
}
// V2 is an explicit local restoration backup. The cross-module V1 reader remains unchanged.
function readEvidenceArchive(packet,{consent=false}={}){
 req(consent===true&&exact(packet,['format','researchPacket','reviews','evidenceGroups'])&&packet.format===CONTEXT_EVIDENCE_ARCHIVE_FORMAT&&Array.isArray(packet.evidenceGroups)&&packet.evidenceGroups.length>0&&packet.evidenceGroups.length<=500,'근거 포함 복원 파일 규격 오류');
 req(new TextEncoder().encode(JSON.stringify(packet)).length<=2000000,'검토 파일 크기 초과');
 const base=readSharedContextReview({format:CONTEXT_REVIEW_FORMAT,researchPacket:packet.researchPacket,reviews:packet.reviews},{consent:true}),by=new Map(base.records.map(r=>[r.id,r])),entries=new Set(),ids=new Set();
 const evidenceGroups=packet.evidenceGroups.map(g=>{
  req(exact(g,['entryId','items'])&&by.has(g.entryId)&&!entries.has(g.entryId)&&Array.isArray(g.items)&&g.items.length>0,'근거의 연결 연구자료 오류');entries.add(g.entryId);
  const createdKst=new Date(instant(by.get(g.entryId).created_at)+9*3600000).toISOString().slice(0,10);
  const items=normalizeEvidence(g.items,{entryId:g.entryId,consent:true});
  for(const x of items){req(!ids.has(x.id)&&x.observedDate<=createdKst,'근거 중복 ID 또는 연구등록 이후 수집일');ids.add(x.id);}
  return {entryId:g.entryId,items};
 });
 return {...base,evidenceGroups};
}
function archiveGroups(evidenceByEntry){
 req(evidenceByEntry instanceof Map,'근거 목록 형식 오류');const groups=[];
 for(const [entryId,items] of evidenceByEntry){req(Array.isArray(items),'근거 목록 형식 오류');if(!items.length)continue;
  const clean=items.map(x=>{const {entryId:owner,reviewStatus,modelEligible,uploadStatus,...raw}=x;req(owner===entryId&&reviewStatus==='unverified'&&modelEligible===false&&uploadStatus==='not_uploaded','근거 검증/저장 상태 오류');return raw;});
  groups.push({entryId,items:clean});
 }
 return groups;
}
export function exportContextReview(records,reviews,{consent=false,asOf,evidenceByEntry=null}={}){
 req(consent===true&&instant(asOf)!==null&&Array.isArray(reviews),'검토 이력 및 내보내기 확인 필요');
 const base={format:CONTEXT_REVIEW_FORMAT,researchPacket:{format:SHARED_DEMO_FORMAT,records},reviews};
 if(evidenceByEntry===null){
  req(reviews.length>0,'검토 이력 및 내보내기 확인 필요');
  const p=readSharedContextReview(base,{consent:true});
  req(p.records.every(r=>instant(r.created_at)<=instant(asOf))&&p.packet.reviews.every(r=>instant(r.recordedAt)<=instant(asOf)),'미래 등록/검토 기록 내보내기 보류');
  return JSON.stringify(p.packet);
 }
 const archive={...base,format:CONTEXT_EVIDENCE_ARCHIVE_FORMAT,evidenceGroups:archiveGroups(evidenceByEntry)};
 const p=readEvidenceArchive(archive,{consent:true});
 req(p.records.every(r=>instant(r.created_at)<=instant(asOf))&&p.packet.reviews.every(r=>instant(r.recordedAt)<=instant(asOf)),'미래 등록/검토 기록 내보내기 보류');
 return JSON.stringify(archive);
}

// Restore only into an empty synthetic workspace; never merge/overwrite active records.
export function restoreContextReview(packet,{records,reviews,consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&Array.isArray(records)&&records.length===0&&Array.isArray(reviews)&&reviews.length===0,'빈 체험 작업공간 및 복원 확인 필요');
 const r=packet?.format===CONTEXT_EVIDENCE_ARCHIVE_FORMAT?readEvidenceArchive(packet,{consent:true}):readSharedContextReview(packet,{consent:true});
 req(r.records.length>0&&(r.packet.reviews.length>0||r.evidenceGroups?.length>0),'복원할 검토 이력 또는 근거 없음');
 req(r.records.every(x=>instant(x.created_at)<=instant(asOf))&&r.packet.reviews.every(x=>instant(x.recordedAt)<=instant(asOf)),'미래 등록/검토 기록 복원 보류');
 return {records:structuredClone(r.records),reviews:structuredClone(r.packet.reviews),evidenceGroups:structuredClone(r.evidenceGroups??[]),sourceVerified:false,modelEligible:false,synthetic:true};
}
