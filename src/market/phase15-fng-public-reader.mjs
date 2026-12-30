// Read-only public fallback; never writes to the account, receipts or collection ledger.
import {FNG_PUBLIC} from './phase15-fng-public-reference.mjs';
import {FNG_DEFAULT} from './phase15-fng-policy.mjs';
const day=ms=>new Date(ms).toISOString().slice(0,10);
export function parseFngCurrent(payload,now){
 if(payload?.name!=='Fear and Greed Index'||payload?.metadata?.error!==null||payload?.data?.length!==1)throw Error('공개 API 응답 정의 불일치');
 const r=payload.data[0];
 if(!/^(?:0|[1-9][0-9]?|100)$/.test(r?.value)||typeof r.value!=='string'||typeof r.timestamp!=='string'||!/^\d{10}$/.test(r.timestamp)||!['Extreme Fear','Fear','Neutral','Greed','Extreme Greed'].includes(r.value_classification))throw Error('공개 API 수치·분류 확인 실패');
 const ms=Number(r.timestamp)*1000;
 if(ms%86400000!==0||ms>now)throw Error('공개 API UTC 관측일 확인 실패');
 return {asOf:day(ms),observedAt:new Date(ms).toISOString(),checkedOn:day(now),value:Number(r.value),classification:r.value_classification,source:'Alternative.me',url:FNG_DEFAULT,kind:'보고'};
}
const CACHE_KEY='phase15-public-fng-session-v1',STALE_RETRY_MS=15*60*1000;
function sessionCache(){try{return globalThis.sessionStorage;}catch{return null;}}
export function createFngPublicReader({fetcher=(...args)=>fetch(...args),clock=Date.now,cache=sessionCache()}={}){
 let current=FNG_PUBLIC,loading=false,lastCheckedAt=null,staleChecks=0,error=null;
 try{
  const saved=JSON.parse(cache?.getItem(CACHE_KEY)||'null');
  if(saved&&Number.isSafeInteger(saved.checkedAt)&&saved.checkedAt<=clock()&&saved.checkedAt>=Date.parse(FNG_PUBLIC.observedAt)&&typeof saved.raw==='string'&&saved.raw.length<=4096){
   const candidate=parseFngCurrent(JSON.parse(saved.raw),saved.checkedAt);
   if(candidate.asOf>=current.asOf&&(candidate.asOf!==current.asOf||candidate.value===current.value&&candidate.classification===current.classification)){
    if(candidate.asOf>current.asOf)current=candidate;
    lastCheckedAt=saved.checkedAt;
    // Old cache envelopes represent one successful check. Keep the retry
    // budget when reloading the tab, but never infer a new observation.
    if(candidate.asOf<day(saved.checkedAt))staleChecks=saved.staleChecks===2?2:1;
   }
  }
 }catch{/* Unusable browser cache is not an account failure. */}
 const status=accountDay=>{
  const at=clock(),today=day(at),sameDay=lastCheckedAt!==null&&day(lastCheckedAt)===today;
  return {current,loading,error,canRefresh:!loading&&today>current.asOf&&today>(accountDay||'')&&
   (!sameDay||staleChecks===1&&at-lastCheckedAt>=STALE_RETRY_MS)};
 };
 async function refresh(accountDay){
  if(!status(accountDay).canRefresh)return status(accountDay);
  loading=true;error=null;
  try{
   const response=await fetcher(FNG_DEFAULT,{credentials:'omit',cache:'no-store',...(typeof globalThis.AbortSignal?.timeout==='function'?{signal:globalThis.AbortSignal.timeout(12000)}:{})});
   if(!response.ok)throw Error('HTTP '+response.status);
   const raw=await response.json(),checkedAt=clock(),candidate=parseFngCurrent(raw,checkedAt);
   if(candidate.asOf<current.asOf)throw Error('이전 관측일 응답');
   if(candidate.asOf===current.asOf&&(candidate.value!==current.value||candidate.classification!==current.classification))throw Error('동일 기준일 수치 불일치');
   if(candidate.asOf>current.asOf)current=candidate;
   const sameDay=lastCheckedAt!==null&&day(lastCheckedAt)===day(checkedAt);
   staleChecks=candidate.asOf<day(checkedAt)?(sameDay?staleChecks:0)+1:0;
   lastCheckedAt=checkedAt;
   try{const encoded=JSON.stringify(raw);if(encoded.length<=4096)cache?.setItem(CACHE_KEY,JSON.stringify({checkedAt,raw:encoded,staleChecks}));}catch{/* Optional session cache only. */}
  }catch(e){error=e instanceof Error?e.message:'공개 API 조회 실패';}
  finally{loading=false;}
  return status(accountDay);
 }
 return {status,refresh};
}
