// Local exchange of declared discovery candidates; not a registry, signal, or verified source.
import {createEventCheckpoint} from './phase2-event-checkpoint.mjs';
import {isLocalResearchCandidateId} from './phase2-local-candidate-identity.mjs';
export const CANDIDATE_REFERENCES_FORMAT='INVESTLAB_EVENT_CANDIDATE_REFERENCES_LOCAL_V1';
export const MAX_CANDIDATE_REFERENCES_BYTES=5000000;
export const CANDIDATE_REFERENCE_KINDS=Object.freeze(['move','daily-ma','monthly-ma','ma-pair','ma-sequence','ma-failure','ma-slope','ma-order','ma-gap','first-decline','rebound-observed','near-peak-deceleration','rebound-failure-candidate','prior-low-broken','peak-recovered','rolling-breakout','observation-expired','compound']);
const kinds=new Set(CANDIDATE_REFERENCE_KINDS);
const req=(ok,m)=>{if(!ok)throw Error(m);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2000-01-01'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const ticker=t=>['NDX','SPX'].includes(t);
const hash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const bytes=s=>new TextEncoder().encode(s);
async function digest(v){const b=await globalThis.crypto.subtle.digest('SHA-256',bytes(JSON.stringify(v)));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');}
function candidate(e,t,through){
 req(e&&isLocalResearchCandidateId(e.id,{ticker:t,date:e.date,maxLength:240})&&day(e.date)&&e.date<=through&&kinds.has(e.kind)&&['up','down','flat'].includes(e.direction),'후보 참조 식별·유형·방향·사건일 오류');
 // Never accept an implanted alternate kind or direction for slash-delimited structure keys.
 if(e.id.includes('/'))req(e.id.startsWith('MAS-'+t+'-'+e.kind+'-')&&e.id.endsWith('-'+e.direction),'구조 후보 참조 불일치');
 return {id:e.id,date:e.date,kind:e.kind,direction:e.direction};
}
function sortedCandidates(list,t,through){
 req(Array.isArray(list)&&list.length<=60000,'후보 참조 범위 오류');
 const result=list.map(e=>candidate(e,t,through)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 req(new Set(result.map(e=>e.id)).size===result.length,'중복 후보 참조');return result;
}
const body=(r,events)=>({ticker:r.ticker,through:r.through,rowCount:r.rowCount,prefixDigest:r.prefixDigest,profileDigest:r.profileDigest,events});
const flags={sourceVerified:false,packetAuthenticated:false,permanentRegistry:false,modelEligible:false,operationalAlert:false};
function sizeCheck(packet){req(bytes(JSON.stringify(packet)).length<=MAX_CANDIDATE_REFERENCES_BYTES,'후보 참조 파일 5MB 초과: 범위를 축소하세요.');}
export async function createCandidateReferences(contexts){
 const checkpoint=await createEventCheckpoint(contexts),records=[];
 for(const r of checkpoint.records){
  const c=contexts.find(x=>x.ticker===r.ticker);req(c.candidates.every(e=>e.ticker===r.ticker),'후보 지수 불일치');
  const b=body({...r,profileDigest:await digest(c.profile)},sortedCandidates(c.candidates,r.ticker,r.through));
  records.push({...b,recordDigest:await digest(b)});
 }
 records.sort((a,b)=>a.ticker<b.ticker?-1:1);
 const packet={format:CANDIDATE_REFERENCES_FORMAT,records};sizeCheck(packet);return packet;
}
export async function readCandidateReferences(packet){
 req(exact(packet,['format','records'])&&packet.format===CANDIDATE_REFERENCES_FORMAT&&Array.isArray(packet.records)&&packet.records.length>=1&&packet.records.length<=2,'후보 참조 파일 형식 오류');
 sizeCheck(packet);const seen=new Set(),records=[];
 for(const r of packet.records){
  req(exact(r,['ticker','through','rowCount','prefixDigest','profileDigest','events','recordDigest'])&&ticker(r.ticker)&&!seen.has(r.ticker)&&day(r.through)&&Number.isInteger(r.rowCount)&&r.rowCount>=1&&r.rowCount<=12000&&hash(r.prefixDigest)&&hash(r.profileDigest)&&hash(r.recordDigest),'후보 참조 영역 형식 오류');
  req(Array.isArray(r.events)&&r.events.every(e=>exact(e,['id','date','kind','direction'])),'후보 참조 항목 형식 오류');
  const events=sortedCandidates(r.events,r.ticker,r.through),b=body(r,events);
  req(await digest(b)===r.recordDigest,'후보 참조 내용 지문 불일치');
  seen.add(r.ticker);records.push({...b,recordDigest:r.recordDigest});
 }
 return {records,...flags};
}
// A completed record may contain later-dependent membership (e.g. monthly confirmation,
// compound group). Never expose even earlier event dates from a record past the requested cutoff.
export async function candidateReferencesThrough(packet,cutoff){
 req(day(cutoff),'연구 관측 종료일 오류');const review=await readCandidateReferences(packet);
 return {records:review.records.filter(r=>r.through<=cutoff),withheld:review.records.filter(r=>r.through>cutoff).map(({ticker,through})=>({ticker,through})),...flags};
}
// Only equality against freshly derived local contexts; not authentication or source verification.
export async function compareCandidateReferences(packet,contexts){
 const imported=await readCandidateReferences(packet),current=await createCandidateReferences(contexts);
 const records=imported.records.map(r=>{const c=current.records.find(x=>x.ticker===r.ticker);
  const status=!c?'index-unavailable':r.through!==c.through?'cutoff-mismatch':r.profileDigest!==c.profileDigest?'profile-mismatch':r.rowCount!==c.rowCount||r.prefixDigest!==c.prefixDigest?'prefix-mismatch':r.recordDigest!==c.recordDigest?'candidate-mismatch':'exact-local-match';
  return {ticker:r.ticker,through:r.through,status};
 });
 return {records,...flags};
}

// Cross-chart display contract: verify only the identical observed input prefix and positive
// event-date observations. This cannot re-evaluate discovery conditions or authenticate claims.
export async function matchCandidateReferenceHistory(packet,{ticker:index,rows,cutoff}={}){
 req(ticker(index)&&day(cutoff)&&Array.isArray(rows),'지수·관측자료·연구 종료일 필요');
 const review=await readCandidateReferences(packet),r=review.records.find(x=>x.ticker===index);
 const base={ticker:index,cutoff,through:r?.through??null,events:[],profileRecomputed:false,...flags};
 if(!r)return {...base,status:'index-unavailable'};
 if(r.through>cutoff)return {...base,status:'record-after-cutoff'};
 // No observations later than the reference record can improve an earlier result.
 // Observations preceding the project boundary were not part of its export.
 const usable=rows.filter(x=>typeof x?.date==='string'&&x.date>='2000-01-01'&&x.date<=r.through);
 let check;try{check=await createEventCheckpoint([{ticker:index,through:r.through,profile:'cross-chart-prefix-only',rows:usable,candidates:r.events}]);}catch{return {...base,status:'prefix-unavailable'};}
 const actual=check.records[0];
 if(actual.rowCount!==r.rowCount||actual.prefixDigest!==r.prefixDigest)return {...base,status:'prefix-mismatch'};
 return {...base,status:'observed-prefix-match',recordDigest:r.recordDigest,profileDigest:r.profileDigest,events:r.events.map(e=>({...e,ticker:index,recordThrough:r.through,recordDigest:r.recordDigest,declaredCandidate:true}))};
}
