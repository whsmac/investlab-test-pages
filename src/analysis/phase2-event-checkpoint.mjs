// Local, declared checkpoint of candidate identities; no raw observations persisted.
import {isLocalResearchCandidateId} from './phase2-local-candidate-identity.mjs';
export const EVENT_CHECKPOINT_FORMAT='INVESTLAB_EVENT_CHECKPOINT_LOCAL_V1';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2000-01-01'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const ticker=t=>['NDX','SPX'].includes(t);
const profile=s=>typeof s==='string'&&s.length>0&&s.length<=8000;
const exact=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
function events(items,through,ticker){
 req(Array.isArray(items)&&items.length<=60000,'후보 목록 범위 오류');const seen=new Set();
 return items.map(e=>{req(isLocalResearchCandidateId(e?.id,{ticker,date:e?.date,maxLength:240})&&date(e.date)&&e.date<=through&&!seen.has(e.id),'후보 식별자/날짜 오류');seen.add(e.id);return {id:e.id,date:e.date};}).sort((a,b)=>a.id.localeCompare(b.id));
}
function rowsThrough(rows,through){
 req(Array.isArray(rows)&&rows.length<=12000,'관측자료 범위 오류');let previous='';
 const prefix=[];for(const r of rows){req(date(r.date)&&r.date>previous&&(r.close===null||Number.isFinite(r.close)&&r.close>0),'관측자료 형식 오류');previous=r.date;if(r.date<=through)prefix.push([r.date,r.close]);}
 req(prefix.length&&prefix.at(-1)[0]===through&&prefix.at(-1)[1]!==null,'정확한 마지막 유효 관측일 없음');
 return prefix;
}
function unobservedCandidates(items,prefix){const valid=new Set(prefix.filter(([,close])=>close!==null).map(([d])=>d));return items.filter(e=>!valid.has(e.date));}
async function digest(rows){const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows)));return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');}
function validateContexts(contexts){req(Array.isArray(contexts)&&contexts.length>=1&&contexts.length<=2&&new Set(contexts.map(x=>x.ticker)).size===contexts.length,'지수 목록 오류');for(const c of contexts)req(ticker(c.ticker)&&date(c.through)&&profile(c.profile),'현재 체크포인트 조건 오류');}
function validatePacket(packet){
 req(exact(packet,['format','records'])&&packet.format===EVENT_CHECKPOINT_FORMAT&&Array.isArray(packet.records)&&packet.records.length>=1&&packet.records.length<=2,'체크포인트 형식 오류');
 const seen=new Set();for(const r of packet.records){req(exact(r,['ticker','through','profile','rowCount','prefixDigest','events'])&&ticker(r.ticker)&&!seen.has(r.ticker)&&date(r.through)&&profile(r.profile)&&Number.isInteger(r.rowCount)&&r.rowCount>=1&&r.rowCount<=12000&&typeof r.prefixDigest==='string'&&/^[a-f0-9]{64}$/.test(r.prefixDigest),'체크포인트 항목 오류');
  req(Array.isArray(r.events)&&r.events.every(e=>exact(e,['id','date'])),'저장 후보 형식 오류');events(r.events,r.through,r.ticker);seen.add(r.ticker);
 }
}
export async function createEventCheckpoint(contexts){
 validateContexts(contexts);const records=[];
 for(const c of contexts){const prefix=rowsThrough(c.rows,c.through),candidates=events(c.candidates,c.through,c.ticker);req(!unobservedCandidates(candidates,prefix).length,'후보 사건일의 실제 입력 관측값 미확보');records.push({ticker:c.ticker,through:c.through,profile:c.profile,rowCount:prefix.length,prefixDigest:await digest(prefix),events:candidates});}
 return {format:EVENT_CHECKPOINT_FORMAT,records};
}
export async function compareEventCheckpoint(packet,contexts){
 validatePacket(packet);validateContexts(contexts);const records=[];
 for(const c of contexts){
  const result={ticker:c.ticker,status:'no-checkpoint',newIds:[],earlierUnrecordedCount:0,dateConflictCount:0,dateConflictExamples:[],unobservedStoredCount:0,previousThrough:null,currentThrough:c.through};
  const old=packet.records.find(x=>x.ticker===c.ticker);if(!old){records.push(result);continue;}
  result.previousThrough=old.through;
  if(c.profile!==old.profile){result.status='profile-mismatch';records.push(result);continue;}
  if(c.through<old.through){result.status='earlier-current';records.push(result);continue;}
  let prefix;try{prefix=rowsThrough(c.rows,old.through);}catch{result.status='prefix-mismatch';records.push(result);continue;}
  if(prefix.length!==old.rowCount||await digest(prefix)!==old.prefixDigest){result.status='prefix-mismatch';records.push(result);continue;}
  const priorCandidates=events(old.events,old.through,old.ticker),currentPrefix=rowsThrough(c.rows,c.through),current=events(c.candidates,c.through,c.ticker);
  req(!unobservedCandidates(current,currentPrefix).length,'현재 후보 사건일의 실제 입력 관측값 미확보');
  const bad=unobservedCandidates(priorCandidates,prefix);if(bad.length){result.status='checkpoint-date-unobserved';result.unobservedStoredCount=bad.length;records.push(result);continue;}
  const priorById=new Map(priorCandidates.map(e=>[e.id,e.date])),conflicts=current.filter(e=>priorById.has(e.id)&&priorById.get(e.id)!==e.date);
  if(conflicts.length){result.status='candidate-date-conflict';result.dateConflictCount=conflicts.length;result.dateConflictExamples=conflicts.slice(0,3).map(e=>({id:e.id,previousDate:priorById.get(e.id),currentDate:e.date}));records.push(result);continue;}
  const unrecorded=current.filter(e=>!priorById.has(e.id));
  result.status=c.through===old.through?'same-through':'compared';
  result.newIds=unrecorded.filter(e=>e.date>old.through).map(e=>e.id);
  result.earlierUnrecordedCount=unrecorded.length-result.newIds.length;records.push(result);
 }
 return {records,sourceVerified:false,checkpointAuthenticated:false,modelEligible:false};
}
