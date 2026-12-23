// Local review history. Hashes bind content, not identity, authenticity or historical availability.
import {buildBriefing} from './knowledge-briefing.mjs';
import {relationship} from './briefing-source-lineage.mjs';
import {activeEntries,annotate,kstDay} from './briefing-evidence.mjs';
export const MAX_ARCHIVE_BYTES=2_000_000,MAX_BATCHES=100;
const exact=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===k.slice().sort().join('|');
const require=(ok,msg)=>{if(!ok)throw Error(msg);};
const key=r=>r.id+'|'+r.version;
const canon=x=>x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x)?JSON.stringify(x):Array.isArray(x)?'['+x.map(canon).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}':(()=>{throw Error('자료 형식 오류')})();
export async function fingerprint(x){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canon(x))))).map(n=>n.toString(16).padStart(2,'0')).join('');}
const scope=r=>({end:r.end,period:r.period,basis:r.basis,topic:r.topic,ticker:r.ticker});
const flagFields=['sourceVerified','modelEligible','firstAvailableVerified'];
const fields=['format','batches',...flagFields];
const batchFields=['scope','reviewedAt','items','batchHash'];
const itemFields=['key','entryHash','signal','claim','direction'];
const scopeFields=['end','period','basis','topic','ticker'];
const stamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export function emptyArchive(){return {format:'INVESTLAB_LOCAL_REVIEW_ARCHIVE_V1',batches:[],sourceVerified:false,modelEligible:false,firstAvailableVerified:false};}
export async function makeBatch(report,annotations,reviewedAt){
 require(stamp(reviewedAt),'검토 시각 오류');
 const items=[];for(const r of activeEntries(report)){const a=annotations[key(r)];if(!a)continue;
 const v=annotate(report,{},a)[key(r)];require(!v.outcome||v.outcome.observedDate<=kstDay(reviewedAt),'검토일 이후 사후 관측일은 허용하지 않습니다.');items.push({key:key(r),entryHash:await fingerprint(r),signal:v.signal,claim:v.claim,direction:v.direction,...(v.originUrl?{originUrl:v.originUrl}:{}),...(v.outcome?{outcome:v.outcome}:{})});}
 require(items.length>0&&items.length<=100&&items.length===Object.keys(annotations).length,'저장할 검토 분류 확인 필요');
 items.sort((a,b)=>a.key.localeCompare(b.key));
 const body={scope:scope(report),reviewedAt,items};return {...body,batchHash:await fingerprint(body)};
}
export async function validateArchive(packet,records){
 require(exact(packet,fields)&&packet.format==='INVESTLAB_LOCAL_REVIEW_ARCHIVE_V1'&&flagFields.every(k=>packet[k]===false)&&Array.isArray(packet.batches)&&packet.batches.length<=MAX_BATCHES,'검토기록 형식 또는 권한 오류');
 const seen=new Set(),verified=[];
 for(const b of packet.batches){
  require(exact(b,batchFields)&&exact(b.scope,scopeFields)&&stamp(b.reviewedAt)&&hex(b.batchHash)&&Array.isArray(b.items)&&b.items.length>0&&b.items.length<=100,'검토 묶음 오류');
  const body={scope:b.scope,reviewedAt:b.reviewedAt,items:b.items};
  require(await fingerprint(body)===b.batchHash&&!seen.has(b.batchHash),'검토 묶음 해시 또는 중복 오류');seen.add(b.batchHash);
  const report=buildBriefing(records,b.scope),entries=new Map(activeEntries(report).map(r=>[key(r),r])),keys=new Set(),rows=[];
  for(const item of b.items){
   const optional=[...(Object.hasOwn(item??{},'originUrl')?['originUrl']:[]),...(Object.hasOwn(item??{},'outcome')?['outcome']:[])];require(exact(item,[...itemFields,...optional])&&(!optional.includes('originUrl')||typeof item.originUrl==='string'&&!!item.originUrl)&&hex(item.entryHash)&&!keys.has(item.key),'검토 항목 오류');keys.add(item.key);
   const r=entries.get(item.key);require(r&&await fingerprint(r)===item.entryHash,'원본 자료 또는 버전 불일치');
   const a=annotate(report,{},item)[item.key];require((a.originUrl??'')===(item.originUrl??''),'원출처 정규화 불일치');require(!a.outcome||a.outcome.observedDate<=kstDay(b.reviewedAt)&&canon(a.outcome)===canon(item.outcome),'사후 관측일 또는 결과 정보 불일치');rows.push({entry:r,annotation:a});
  }
  verified.push({batch:b,report,rows});
 }
 return verified;
}
export async function appendBatch(packet,batch,records){
 const next={...packet,batches:[...packet.batches,batch]};
 require(new TextEncoder().encode(JSON.stringify(next)).length<=MAX_ARCHIVE_BYTES,'검토기록 용량 초과');
 await validateArchive(next,records);return next;
}
export async function importArchive(raw,records,{consent=false}={}){
 require(consent===true&&typeof raw==='string'&&new TextEncoder().encode(raw).length<=MAX_ARCHIVE_BYTES,'본인 검토기록 및 용량 확인 필요');
 let p;try{p=JSON.parse(raw);}catch{throw Error('검토기록 JSON 오류');}
 await validateArchive(p,records);return p;
}
export function exportArchive(packet,{consent=false}={}){
 require(consent===true,'개인 검토기록 저장 확인 필요');
 const pretty=JSON.stringify(packet,null,2);
 const raw=new TextEncoder().encode(pretty).length<=MAX_ARCHIVE_BYTES?pretty:JSON.stringify(packet);
 require(new TextEncoder().encode(raw).length<=MAX_ARCHIVE_BYTES,'검토기록 용량 초과');return raw;
}
export async function comparePrior(packet,records,report,annotations){
 const created=new Map(records.map(r=>[key(r),Date.parse(r.createdAt)]));
 const batches=await validateArchive(packet,records),current=activeEntries(report),currentIds=new Set(current.map(r=>r.id)),result=[];
 for(const r of current){
  const a=annotations[key(r)];if(!a)continue;const valid=annotate(report,{},a)[key(r)],prior=new Map();
  for(const b of batches){
   if(b.report.end>=report.start)continue; // no overlapping review periods
   for(const {entry:e,annotation:v} of b.rows){
    if(currentIds.has(e.id)||e.topic!==r.topic||v.signal!==valid.signal)continue;
    if(r.tickers.length&&e.tickers.length&&!r.tickers.some(t=>e.tickers.includes(t)))continue;
    const k=key(e);if(!prior.has(k))prior.set(k,{id:e.id,version:e.version,title:e.title,sourceUrl:e.sourceUrl,publishedDate:e.publishedDate,registeredDate:e.registeredDate,tickers:e.tickers,labels:new Map(),relationshipCandidates:new Set(),timing:new Map()});
    const p=prior.get(k),at=b.batch.reviewedAt,day=kstDay(at);
    const label={claim:v.claim,direction:v.direction,...(v.originUrl?{originUrl:v.originUrl}:{})};
    const id=JSON.stringify([v.claim,v.direction,v.originUrl??'']);
    const reasons=relationship({entry:r,annotation:valid},{entry:e,annotation:v});
    p.labels.set(id,label);
    for(const reason of reasons)p.relationshipCandidates.add(reason);
    // A report about an older period can have been classified much later.
    // Preserve retrospective labels but never backdate them to the report.
    const phase=!(created.get(k)<=Date.parse(at))||e.publishedDate&&day<e.publishedDate
     ?'inconsistent':day<report.start?'before':day<=report.end?'during':'after';
    if(!p.timing.has(phase))p.timing.set(phase,new Map());
    const bucket=p.timing.get(phase);
    if(!bucket.has(id))bucket.set(id,{...label,firstReviewedAt:at,lastReviewedAt:at,occurrences:0,relationshipCandidates:reasons});
    const row=bucket.get(id);row.occurrences++;
    if(at<row.firstReviewedAt)row.firstReviewedAt=at;
    if(at>row.lastReviewedAt)row.lastReviewedAt=at;
   }
  }
  result.push({key:key(r),title:r.title,signal:valid.signal,direction:valid.direction,prior:[...prior.values()].map(({timing,labels,relationshipCandidates,...p})=>({
   ...p,labels:[...labels.values()],relationshipCandidates:[...relationshipCandidates],
   reviewTiming:Object.fromEntries(['before','during','after','inconsistent'].map(phase=>[
    phase,[...(timing.get(phase)?.values()??[])].sort((a,b)=>a.firstReviewedAt.localeCompare(b.firstReviewedAt)||canon(a).localeCompare(canon(b)))
   ]))
  })),sourceVerified:false,independentSourcesVerified:false,firstAvailableVerified:false,modelEligible:false});
 }
 return result;
}

// For a validated archive, scope history to one exact source version. A review on
// the observation day cannot establish that the claim was recorded first.
export function outcomeHistory(packet,entry){
 const reviews=[],outcomes=new Map();
 for(const batch of packet.batches){
  for(const item of batch.items){
   if(item.key!==key(entry))continue;
   const at=batch.reviewedAt;
   reviews.push({at,day:kstDay(at),signal:item.signal,claim:item.claim,direction:item.direction,originUrl:item.originUrl??null});
   if(!item.outcome)continue;
   const o=item.outcome,id=canon(o);
   if(!outcomes.has(id))outcomes.set(id,{...o,times:[]});
   outcomes.get(id).times.push(at);
  }
 }
 reviews.sort((a,b)=>a.at.localeCompare(b.at));
 // Same URL and observation date can have several recorded wordings. Do
 // not silently treat the newest wording as a correction or a second source.
 const groupKey=o=>canon([o.observedDate,o.sourceUrl]);
 const versions=new Map();
 for(const o of outcomes.values()){
  const id=groupKey(o);
  versions.set(id,(versions.get(id)??0)+1);
 }
 return [...outcomes.values()].map(o=>{
  const prior=reviews.filter(r=>r.day<o.observedDate&&Date.parse(entry.createdAt)<=Date.parse(r.at)&&(!entry.publishedDate||entry.publishedDate<=r.day));
  const firstDay=prior[0]?.at;
  const initial=prior.filter(r=>r.at===firstDay);
  const labels=new Set(initial.map(r=>canon([r.claim,r.direction,r.signal,r.originUrl])));
  return {...o,wordingCount:versions.get(groupKey(o)),times:o.times.sort(),initial:labels.size===1?initial[0]:null,
   conflict:labels.size>1,priorCount:prior.length,
   sameDay:reviews.filter(r=>r.day===o.observedDate).length};
 }).sort((a,b)=>a.observedDate.localeCompare(b.observedDate)||a.times[0].localeCompare(b.times[0])||canon([a.sourceUrl,a.summary]).localeCompare(canon([b.sourceUrl,b.summary])));
}
