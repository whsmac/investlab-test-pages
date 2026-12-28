// B149 GPUDojo published offers: personal file only; no network, DB, or current-price/contract conclusion.
import {calendarStart,validDay} from './phase15-model.mjs';
export const GPU_OFFER_URL='https://gpudojo.com/h100-pcie';
export const GPU_OFFER_RECEIPT=Object.freeze({htmlSha:'17a2c87255e2b6bef6fb07c2338d1d8e1200aa8f6f566177d3bf33098473ba0e',htmlBytes:28926,jsonSha:'a493b4b8c8cbd974f3bf4e5ecb9a05e9153f691a4ff06b9bb15cb62144f2beed',jsonBytes:1832,retrievedAt:'2026-12-28T14:40:08.018Z',updatedAt:'2026-12-28T03:46:20Z',first:'2026-08-21',last:'2026-12-28',dates:17,ebay:14,newegg:8});
const MAX=2_000_000,check=ok=>{if(!ok)throw Error('GPUDojo H100 PCIe 호가 원자료 형식 오류');};
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const price=s=>{if(s==='–'||s==='&ndash;')return null;check(/^\$\d{1,3}(?:,\d{3})*\.\d{2}$|^\$\d+\.\d{2}$/.test(s));const v=Number(s.replace(/[$,]/g,''));check(Number.isFinite(v)&&v>0);return v;};
const stamp=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().replace('.000','')===x;
function validateRows(rows,updatedAt,day){
 check(Array.isArray(rows)&&rows.length>=2&&rows.length<=1000&&stamp(updatedAt)&&updatedAt.slice(0,10)<=day);
 let previous=null;
 for(const r of rows){check(r&&validDay(r.date)&&r.date<=day&&(!previous||r.date>previous)&&['ebay','newegg'].every(k=>r[k]===null||(typeof r[k]==='number'&&Number.isFinite(r[k])&&r[k]>0))&&(r.ebay!==null||r.newegg!==null));previous=r.date;}
 check(rows.at(-1).date===updatedAt.slice(0,10));return rows;
}
export function parseGpuDojoHtml(text,day){
 check(typeof text==='string'&&text.length<=MAX&&validDay(day)&&text.includes('<h1>NVIDIA H100 PCIe - 80GB usable</h1>')&&text.includes('lowest offer we tracked from that retailer at weekly snapshots')&&text.includes('condition can vary between snapshots'));
 const update=/<p class="buy-updated">Prices last updated:(?:<!-- -->)?\s*<time dateTime="([^"]+)">/.exec(text)?.[1];check(stamp(update));
 const tables=[...text.matchAll(/<table class="market-table">\s*<caption>Lowest tracked offer per retailer · US · USD<\/caption>\s*<thead><tr><th>Date<\/th><th>eBay<\/th><th>Newegg<\/th><\/tr><\/thead>\s*<tbody>([\s\S]*?)<\/tbody>\s*<\/table>/g)];check(tables.length===1);
 const body=tables[0][1],re=/<tr>\s*<td>((?:Today, )?([A-Z][a-z]{2}) (\d{1,2}), (\d{4}))<\/td>\s*<td>([^<]+)<\/td>\s*<td>([^<]+)<\/td>\s*<\/tr>/g,matches=[...body.matchAll(re)];
 check(matches.length>1&&body.replace(re,'').trim()===''&&matches[0][1].startsWith('Today, ')&&matches.slice(1).every(m=>!m[1].startsWith('Today,')));
 const rows=matches.map(m=>{const month=MONTHS.indexOf(m[2])+1;check(month>0);return {date:m[4]+'-'+String(month).padStart(2,'0')+'-'+m[3].padStart(2,'0'),ebay:price(m[5]),newegg:price(m[6])};}).reverse();
 return {rows:validateRows(rows,update,day),updatedAt:update};
}
export function parseGpuOfferFacts(text,day){
 check(typeof text==='string'&&text.length<=MAX&&validDay(day));const j=JSON.parse(text);
 check(j?.format==='INVESTLAB_GPU_OFFER_FACTS_V1'&&j.source===GPU_OFFER_URL&&j.sku==='NVIDIA H100 PCIe 80GB'&&j.region==='US'&&j.unit==='USD'&&j.measure==='lowest_tracked_retail_offer');
 return {rows:validateRows(j.rows,j.updatedAt,day),updatedAt:j.updatedAt};
}
export function gpuOfferWindow(rows,retailer,p,verified){
 check(['ebay','newegg'].includes(retailer));
 const end=rows.at(-1).date,start=calendarStart(end,p),name=retailer==='ebay'?'eBay':'Newegg';
 const observed=rows.filter(r=>r[retailer]!==null).map(r=>({date:r.date,value:r[retailer],source:verified?'GPUDojo · '+name+' 최저 매물 호가':'선택 파일 · 원천 미대조',sourceUrl:verified?GPU_OFFER_URL:null,estimated:true}));
 const latest=observed.at(-1)||null,points=p==='1d'?[]:observed.filter(r=>r.date>=start);
 return {latest,points,change:null,flow:null,start,end,retailer:name,missing:rows.filter(r=>r.date>=start&&r[retailer]===null).length,partial:rows[0].date>start,stale:latest?.date!==end,status:p==='1d'?'주간/비정기 호가 · 1일 비교 미지원':rows[0].date>start?'자료 시작 이전 기간 미확보 · 해당 기간 관측점만':'관측 호가만 표시 · 매물 조건 달라 기간 수익률 미산출'};
}
export function createGpuOfferLocalReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 호가 파일 미선택',readAt:null,data:null};
 const publish=s=>{state=s;onChange();},clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 호가 파일 해제',readAt:null,data:null});};
 async function open(file){
  const g=++gen;publish({status:'loading',message:'원천 호가 파일 확인 중…',readAt:null,data:null});
  try{const day=new Date(now().getTime()+9*3600000).toISOString().slice(0,10);
   check(file&&typeof file.arrayBuffer==='function'&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=MAX);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const text=new TextDecoder('utf-8',{fatal:true}).decode(b),json=text.trimStart().startsWith('{'),d=json?parseGpuOfferFacts(text,day):parseGpuDojoHtml(text,day);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');if(g!==gen)return;
   const r=GPU_OFFER_RECEIPT,verified=json?sha===r.jsonSha&&file.size===r.jsonBytes:sha===r.htmlSha&&file.size===r.htmlBytes;
   publish({status:'ready',message:verified?'B149 확인 원판/보강 사실 파일 일치':'형식 확인 · 원천/판본 미대조',readAt:now().toISOString(),data:{...d,verified}});
  }catch{if(g===gen)publish({status:'error',message:'GPU SKU/판매처/단위/날짜 또는 호가 파일 오류',readAt:null,data:null});}
 }
 return {open,clear,view(p){if(state.status!=='ready')return {status:state.status,message:state.message,readAt:null,summary:null,views:null};
  const d=state.data,r=d.rows;return {status:state.status,message:state.message,readAt:state.readAt,summary:{dates:r.length,first:r[0].date,last:r.at(-1).date,ebay:r.filter(x=>x.ebay!==null).length,newegg:r.filter(x=>x.newegg!==null).length,updatedAt:d.updatedAt,verified:d.verified},views:['ebay','newegg'].map(k=>gpuOfferWindow(r,k,p,d.verified))};
 },summary(){return state.status==='ready'?'개인 GPU 호가 '+state.data.rows.length+'관측일 · '+state.data.rows.at(-1).date+' · '+state.message+' · 계약가격 아님':null;}};
}
