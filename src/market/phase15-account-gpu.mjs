// Public listing summaries. Coverage dates refer to a month, never an executed sale.
import {isoDay} from './phase15-account-daily.mjs';
const monthNames='January February March April May June July August September October November December'.split(' ');
const check=x=>{if(!x)throw Error('invalid-gpu-report')};
const label=m=>monthNames[+m.slice(5)-1]+' '+m.slice(0,4);
export function gpuUrl(m){
 check(isoDay(m+'-01'));
 return 'https://gpupoet.com/gpu/learn/price/'+label(m).toLowerCase().replace(' ','-')+'/nvidia-h100-pcie';
}
const monthEnd=m=>new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).toISOString().slice(0,10);
const closed=p=>p.validThrough===monthEnd(p.month)+'T23:59:59.000Z';
const prices=p=>[p.minDayUsd,p.summaryUsd,p.maxDayUsd];
const validPrices=p=>prices(p).every(x=>Number.isSafeInteger(x)&&x>0)&&p.minDayUsd<=p.summaryUsd&&p.summaryUsd<=p.maxDayUsd;
const prefix=(m,final)=>'p15gpu_'+m.replace('-','')+(final?'_closed_':'_partial_');
export const gpuKey=(p,hash)=>prefix(p.month,closed(p))+hash.slice(0,24);
export const gpuIdentity=p=>JSON.stringify([p.month,closed(p),...prices(p)]);
export function dueMonths(through,seen){
 check(isoDay(through));
 const due=[];
 for(let d=new Date('2026-12-01');d.toISOString().slice(0,10)<=through;d.setUTCMonth(d.getUTCMonth()+1)){
  const m=d.toISOString().slice(0,7);
  if(![...seen].some(k=>k.startsWith(prefix(m,true))))due.push(m);
 }
 return due;
}
export function parseGpuMonth(month,html){
 check(typeof html==='string'&&html.length<=500000&&html.includes('href="'+gpuUrl(month)+'"'));
 const products=[...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map(m=>JSON.parse(m[1])).filter(p=>p?.['@type']==='Product');
 const p=products[0],o=p?.offers;
 check(products.length===1&&p.name==='NVIDIA H100 PCIe 80GB'&&o?.['@type']==='AggregateOffer'&&
  o.priceCurrency==='USD'&&o.validFrom===month+'-01'&&o.validThrough===p.dateModified&&o.validThrough.startsWith(month+'-'));
 const plain=html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]+>/g,'').replace(/\s+/g,' ');
 const parts=plain.split('Price Insights for '+label(month));
 check(parts.length===2&&parts[0].includes('based on eBay listings')&&parts[1].startsWith('In '+label(month)+', the NVIDIA H100 PCIe'));
 const match=/had a lowest average price of \$(\d{1,3}(?:,\d{3})*), ranging from \$(\d{1,3}(?:,\d{3})*) on the best day down to \$(\d{1,3}(?:,\d{3})*) on the most expensive day\. This price is the average of the three lowest-priced listings each day/.exec(parts[1].slice(0,430));
 check(match);
 const [summaryUsd,minDayUsd,maxDayUsd]=match.slice(1).map(v=>Number(v.replaceAll(',','')));
 const result={month,validThrough:o.validThrough,summaryUsd,minDayUsd,maxDayUsd};
 check(validPrices(result)&&Math.round(Number(o.lowPrice))===minDayUsd&&Math.round(Number(o.highPrice))===maxDayUsd);
 return result;
}
export function validGpu(key,p,digest){
 try{
  return p.format==='P15_GPU_1'&&p.scope==='private-descriptive-only'&&p.published===null&&p.month>='2026-12'&&
   p.url===gpuUrl(p.month)&&validPrices(p)&&p.validThrough.startsWith(p.month+'-')&&
   new Date(p.validThrough).toISOString()===p.validThrough&&new Date(p.retrievedAt).toISOString()===p.retrievedAt&&
   p.validThrough<=p.retrievedAt&&[p.receipt,digest].every(x=>/^[a-f0-9]{64}$/.test(x))&&key===gpuKey(p,digest);
 }catch{return false}
}
export async function decodeGpu(doc,now){
 const p=doc.payload;
 check(doc.revision===1&&Date.parse(p.retrievedAt)<=now);
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(gpuIdentity(p)));
 const digest=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
 check(validGpu(doc.document_key,p,digest));
 return {id:'gpu_price',series:'GPU Poet · H100 PCIe 80GB · eBay 최저 3건 기반 월 호가 ('+
  (closed(p)?'종료월':'부분월')+' · 일별 범위 '+p.minDayUsd+'~'+p.maxDayUsd+' USD)',kind:'추정',unit:'USD/카드',
  asOf:p.validThrough.slice(0,10),value:p.summaryUsd,published:null,url:p.url,retrievedAt:p.retrievedAt,gpu:p};
}
// Verified B182 completed months have explicit month-end coverage in the provider's AggregateOffer.
// Keep partial reports and any conflicting month off the line, with no implied daily observations.
export function gpuMonths(base,updates){
 const groups=new Map();
 for(const r of [...base.filter(r=>r.status==='ended-month'),...updates.filter(closed)]){
  const prior=groups.get(r.month);
  if(prior===null||prior&&prices(prior).some((x,i)=>x!==prices(r)[i]))groups.set(r.month,null);
  else groups.set(r.month,r);
 }
 return [...groups.values()].filter(Boolean).map(r=>({date:monthEnd(r.month),value:r.summaryUsd,
  source:'GPU Poet · eBay H100 PCIe 80GB · 월 호가 추정 · 기간 종료일 기준',sourceUrl:r.url,estimated:true})).sort((a,b)=>a.date.localeCompare(b.date));
}
