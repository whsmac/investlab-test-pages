// Discrete industry reports only. Coverage periods, money and shipment volumes are not stock counts.
import {isoDay} from './phase15-account-daily.mjs';
import {reportUrl} from './phase15-account-inventory.mjs';
const base={format:'P15_INVENTORY_QUANTITY_1',id:'inventory',scope:'private-descriptive-only',
 source:'VLSI Korea',provider:'TrendForce',population:'global-suppliers',window:'quarter-end',asOf:null};
const products={dram:'서버 DRAM',ssd:'기업용 SSD'};
const units=['개','만 개','백만 개','억 개','GB','TB','PB','EB','Gb','Tb','Pb','Eb'];
const fields=['quarter','product','kind','unit','low','high','published','publishedAt','retrievedAt','receipt','url'];
export const quantityIdentity=p=>JSON.stringify([p.population,p.window,p.product,p.quarter,p.kind,p.unit,p.low,p.high,p.publishedAt,p.url]);
export const quantityKey=(p,hash)=>'p15inventory_qty_'+p.product+'_'+p.quarter.replace('-','')+'_'+(p.kind==='보고'?'r':'e')+'_'+hash.slice(0,24);
export function validQuantity(key,p,hash){
 if(!p||Object.keys(p).length!==Object.keys(base).length+fields.length||!fields.every(k=>Object.hasOwn(p,k))||
    !Object.keys(base).every(k=>p[k]===base[k])||!['보고','추정'].includes(p.kind)||!Object.hasOwn(products,p.product)||
    typeof p.product!=='string'||!units.includes(p.unit)||typeof p.quarter!=='string'||!/^20\d{2}-Q[1-4]$/.test(p.quarter)||!isoDay(p.published))return false;
 const pub=Date.parse(p.publishedAt),at=Date.parse(p.retrievedAt);
 const end=new Date(Date.UTC(+p.quarter.slice(0,4),Number(p.quarter.at(-1))*3,0)).toISOString().slice(0,10);
 return end<=p.published&&p.url===reportUrl(p.published)&&Number.isFinite(pub)&&Number.isFinite(at)&&pub<=at&&
  new Date(pub).toISOString()===p.publishedAt&&new Date(at).toISOString()===p.retrievedAt&&
  new Date(pub+9*3600000).toISOString().slice(0,10)===p.published&&
  [p.low,p.high].every(v=>Number.isFinite(v)&&v>=0&&v<=Number.MAX_SAFE_INTEGER&&(p.unit!=='개'||Number.isInteger(v)))&&
  p.low<=p.high&&/^[a-f0-9]{64}$/.test(p.receipt)&&/^[a-f0-9]{64}$/.test(hash)&&key===quantityKey(p,hash);
}
export function quantityFacts(html,published){
 const matches=[...html.matchAll(/property="article:published_time" content="([^"]+)"/g)];
 if(matches.length!==1||!isoDay(published)||!html.includes('rel="canonical" href="'+reportUrl(published)+'"'))throw Error('inventory-source');
 if(!/(?:Z|[+-]\d\d:\d\d)$/.test(matches[0][1])||!isoDay(matches[0][1].slice(0,10)))throw Error('inventory-publication');
 const publishedAt=new Date(matches[0][1]).toISOString();
 const clean=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 const facts=[],pending=[];
 for(const [,raw] of clean.matchAll(/<(?:li|p)\b[^>]*>([\s\S]*?)<\/(?:li|p)>/gi)){
  const s=raw.replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
  if(!/(서버 (?:DRAM|D램)|기업용 SSD).*재고/.test(s))continue;
  // Require provider, period, scope, unit and reported/estimated status in the same statement.
  const m=/^트렌드포스 (집계|추정)(?:로|으로|에 따르면),? (\d{4})년 ([1-4])분기[ ]?말 (?:전 세계|글로벌) (서버 DRAM|서버 D램|기업용 SSD) 공급업체(?:의)? 재고(?:량)?(?:은|는) (\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:\s*[~∼–]\s*(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?))?\s*(개|만 개|백만 개|억 개|[GTPE][Bb])(?:이다|였다|이었다|로 집계됐다|로 추정됐다)\.$/.exec(s);
  if(!m||m[1]==='집계'&&s.endsWith('추정됐다.')||m[1]==='추정'&&s.endsWith('집계됐다.')){pending.push(1);continue;}
  facts.push({...base,quarter:m[2]+'-Q'+m[3],product:m[4]==='기업용 SSD'?'ssd':'dram',kind:m[1]==='집계'?'보고':'추정',
   low:Number(m[5].replaceAll(',','')),high:Number((m[6]??m[5]).replaceAll(',','')),unit:m[7],published,publishedAt,url:reportUrl(published)});
 }
 return {facts,needsReview:pending.length>0};
}
export function quantityReport(p){
 return {date:p.published,source:p.source+' · '+p.provider,url:p.url,title:products[p.product]+' 세계 공급업체 재고량',
  text:p.quarter+' 말 '+p.kind+' · '+p.low+(p.low===p.high?'':'~'+p.high)+' '+p.unit+' · 트래커 동일성 미확인'};
}

// Keep different populations and units in independent series. Do not infer a midpoint,
// carry a missing quarter forward, or draw two conflicting versions of one quarter.
export function quantitySeries(records){
 const groups=new Map();
 for(const p of records){
  if(p.format!==base.format)continue;
  const key=[p.population,p.provider,p.product,p.kind,p.unit,p.quarter.slice(0,4)].join('|');
  if(!groups.has(key))groups.set(key,new Map());
  const slots=groups.get(key),q=+p.quarter.at(-1);
  if(slots.has(q)&&quantityIdentity(slots.get(q)??{})!==quantityIdentity(p))slots.set(q,null);
  else slots.set(q,p);
 }
 return [...groups.values()].flatMap(slots=>{
  const present=[...slots.values()].filter(Boolean);
  if(present.length<2)return [];
  const {product,quarter,unit,kind}=present[0],year=quarter.slice(0,4);
  return [{name:products[product]+' · '+year+'년',unit,kind,rows:[1,2,3,4].map(i=>{
   const p=slots.get(i);
   return {quarter:year+'-Q'+i,...(p?{lo:p.low,hi:p.high,kind:p.kind}:{})};
  })}];
 });
}
