import {validateResearchDataset} from '../analysis/pattern-research-view.mjs';
import {RESEARCH_START} from '../analysis/phase2-event-discovery.mjs';
export const MAX_INFLECTION_BYTES=10_000_000;
// Long-horizon research only. Existing pattern model limit remains 6000.
export function validateInflectionHistory(data){
 const d=validateResearchDataset(data,{maxRows:12000});
 // Preserve complete input validation but expose only requested research indices.
 return {...d,series:Object.fromEntries(Object.entries(d.series).filter(([k])=>['NDX','SPX'].includes(k)).map(([k,s])=>{
  if(s.status!=='ok')return [k,s];
  const rows=s.rows.filter(r=>r.date>=RESEARCH_START);
  if(!rows.length)return [k,{status:'unavailable',reason:'outside-research-period'}];
  return [k,{...s,rows,count:rows.length,first:rows[0].date,last:rows.at(-1).date}];
 }))};
}
export async function loadInflectionHistory(fetcher=fetch){
 const r=await fetcher('./research/public-price-history.json',{credentials:'omit',cache:'no-store',redirect:'error'});
 if(!r.ok)throw Error('공개 시세 미게시');
 const n=Number(r.headers.get('content-length'));if(n>MAX_INFLECTION_BYTES)throw Error('size');
 const reader=r.body?.getReader();if(!reader)throw Error('stream unavailable');
 const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,raw='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_INFLECTION_BYTES)throw Error('size');raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}catch(e){await reader.cancel().catch(()=>{});throw e;}finally{reader.releaseLock();}
 return validateInflectionHistory(JSON.parse(raw));
}
