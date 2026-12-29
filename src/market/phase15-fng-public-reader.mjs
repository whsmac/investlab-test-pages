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
export function createFngPublicReader({fetcher=(...args)=>fetch(...args),clock=Date.now}={}){
 let current=FNG_PUBLIC,loading=false,lastChecked=null,error=null;
 const status=accountDay=>({current,loading,error,canRefresh:!loading&&day(clock())>current.asOf&&day(clock())>(accountDay||'')&&lastChecked!==day(clock())});
 async function refresh(accountDay){
  if(!status(accountDay).canRefresh)return status(accountDay);
  loading=true;error=null;
  try{
   const now=clock(),response=await fetcher(FNG_DEFAULT,{credentials:'omit',cache:'no-store'});
   if(!response.ok)throw Error('HTTP '+response.status);
   const candidate=parseFngCurrent(await response.json(),clock());
   if(candidate.asOf<current.asOf)throw Error('이전 관측일 응답');
   if(candidate.asOf===current.asOf&&candidate.value!==current.value)throw Error('동일 기준일 수치 불일치');
   if(candidate.asOf>current.asOf)current=candidate;
   lastChecked=day(now);
  }catch(e){error=e instanceof Error?e.message:'공개 API 조회 실패';}
  finally{loading=false;}
  return status(accountDay);
 }
 return {status,refresh};
}
