import {internalRetryCurrent} from './phase15-lane-retry.mjs';
// Private, optional handoff of the original free public responses already
// fetched by another collector during this run. Never a substitute feed.
import {createHash} from 'node:crypto';
import {trackerRoute} from './phase15-tracker-routes.mjs';
const channels=['operating','phase1','tracker','public'];
const day=t=>new Date(t+32400000).toISOString().slice(0,10);
const canonical=t=>typeof t==='string'&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString()===t;
// Public review routes share the runner's KST day. A handoff captured
// before UTC midnight is still valid when it belongs to the current KST day.
export const reviewRetrievalInRun=(retrievedAt,now)=>canonical(retrievedAt)&&Number.isFinite(+now)&&day(Date.parse(retrievedAt))===day(+now);
export function sharedResponseLoader(input,fetchPublic,now=new Date(),{internalRetry=false,clock=()=>new Date()}={}){
 const cache=new Map(),blocked=new Set(),counts={};
 let ignored=0;
 if(input!==undefined){
  if(input?.schemaVersion!==1||!canonical(input.windowStart)||Date.parse(input.windowStart)>+now||
    day(Date.parse(input.windowStart))!==day(+now)||!Array.isArray(input.responses))
   throw Error('invalid-shared-window');
  for(const row of input.responses){
   const url=row?.url;
   let registered=false;
   try{registered=typeof url==='string'&&new URL(url).href===url&&trackerRoute(new URL(url));}catch{}
   if(!registered||!channels.includes(row.via)||row.status!==200||row.free!==true||
     !canonical(row.retrievedAt)||row.retrievedAt<input.windowStart||Date.parse(row.retrievedAt)>+now){
    ignored++;continue;
   }
   if(typeof row.bodyBase64!=='string'||!row.bodyBase64.length||row.bodyBase64.length>16000000){
    blocked.add(url);continue;
   }
   const body=Buffer.from(row.bodyBase64,'base64');
   if(body.toString('base64')!==row.bodyBase64||createHash('sha256').update(body).digest('hex')!==row.sha256||
     cache.has(url)&&cache.get(url).sha256!==row.sha256){
    blocked.add(url);continue;
   }
   const old=cache.get(url);
   if(!old||old.retrievedAt>row.retrievedAt)
    cache.set(url,{body,url,retrievedAt:row.retrievedAt,sha256:row.sha256,via:row.via});
  }
 }
 // Inspection must not increment reuse counts or consume a response.
 function hasUsable(url,max){
   const r=cache.get(url);
   return !blocked.has(url)&&!!r&&r.body.length<=max&&
    (!internalRetry||internalRetryCurrent(r.retrievedAt,clock(),url));
 }
 function cached(url,max){
   if(blocked.has(url))throw Error('shared-response-review');
   const r=cache.get(url);
   if(!r)return null;
   if(internalRetry&&!internalRetryCurrent(r.retrievedAt,clock(),url)){cache.delete(url);return null;}
   if(r.body.length>max)throw Error('shared-response-size');
   counts[r.via]=(counts[r.via]||0)+1;
   return {url,body:Buffer.from(r.body),retrievedAt:r.retrievedAt};
  }
 return {
  cached,hasUsable,
  async load(url,max){return cached(url,max)??fetchPublic(url,max);},
  report:()=>({reused:{...counts},ignored,conflictingOrInvalid:blocked.size})
 };
}
