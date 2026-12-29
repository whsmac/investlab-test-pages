// Discrete industry reports only. Coverage periods, money and shipment volumes are not stock counts.
import {isoDay} from './phase15-account-daily.mjs';
import {reportUrl} from './phase15-account-inventory.mjs';
const base={format:'P15_INVENTORY_QUANTITY_1',id:'inventory',scope:'private-descriptive-only',
 source:'VLSI Korea',provider:'TrendForce',population:'global-suppliers',window:'quarter-end',asOf:null};
const direct={...base,source:'TrendForce'};
const products={dram:'서버 DRAM',ssd:'기업용 SSD'};
const units=['개','만 개','백만 개','억 개','GB','TB','PB','EB','Gb','Tb','Pb','Eb'];
const fields=['quarter','product','kind','unit','low','high','published','publishedAt','retrievedAt','receipt','url'];
export const quantityIdentity=p=>JSON.stringify([p.population,p.window,p.product,p.quarter,p.kind,p.unit,p.low,p.high,p.publishedAt,p.url]);
export const quantityKey=(p,hash)=>'p15inventory_qty_'+p.product+'_'+p.quarter.replace('-','')+'_'+(p.kind==='보고'?'r':'e')+(p.source==='TrendForce'?'_tf'+units.indexOf(p.unit):'')+'_'+hash.slice(0,24);
export function validQuantity(key,p,hash){
 const firstParty=p?.source==='TrendForce';
 const expected=firstParty?direct:base;
 if(!p||Object.keys(p).length!==Object.keys(base).length+fields.length||!fields.every(k=>Object.hasOwn(p,k))||
    !Object.keys(expected).every(k=>p[k]===expected[k])||!['보고','추정'].includes(p.kind)||!Object.hasOwn(products,p.product)||
    typeof p.product!=='string'||!units.includes(p.unit)||typeof p.quarter!=='string'||!/^20\d{2}-Q[1-4]$/.test(p.quarter)||!isoDay(p.published))return false;
 const pub=Date.parse(p.publishedAt),at=Date.parse(p.retrievedAt);
 const end=new Date(Date.UTC(+p.quarter.slice(0,4),Number(p.quarter.at(-1))*3,0)).toISOString().slice(0,10);
 const correctUrl=firstParty?typeof p.url==='string'&&/^https:\/\/www\.trendforce\.com\/presscenter\/news\/\d{8}-\d+\.html$/.test(p.url)&&
  p.url.split('/').at(-1).startsWith(p.published.replaceAll('-','')):p.url===reportUrl(p.published);
 return end<=p.published&&correctUrl&&Number.isFinite(pub)&&Number.isFinite(at)&&pub<=at&&
  new Date(pub).toISOString()===p.publishedAt&&new Date(at).toISOString()===p.retrievedAt&&
  new Date(pub+(firstParty?8:9)*3600000).toISOString().slice(0,10)===p.published&&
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
 return {date:p.published,source:p.source===p.provider?p.source:p.source+' · '+p.provider,url:p.url,title:products[p.product]+' 세계 공급업체 재고량',
  text:p.quarter+' 말 '+p.kind+' · '+p.low+(p.low===p.high?'':'~'+p.high)+' '+p.unit+' · 트래커 동일성 미확인'};
}

// Keep different populations and units in independent series. Do not infer a midpoint,
// carry a missing quarter forward, or draw two conflicting versions of one quarter.
export function quantitySeries(records){
 const groups=new Map();
 for(const p of records){
  if(p.format!==base.format)continue;
  const key=[p.population,p.source,p.provider,p.product,p.kind,p.unit].join('|');
  if(!groups.has(key))groups.set(key,new Map());
  const slots=groups.get(key),q=+p.quarter.slice(0,4)*4+Number(p.quarter.at(-1))-1;
  if(slots.has(q)&&quantityIdentity(slots.get(q)??{})!==quantityIdentity(p))slots.set(q,null);
  else slots.set(q,p);
 }
 return [...groups.values()].flatMap(slots=>{
  const keys=[...slots.keys()].filter(q=>slots.get(q)).sort((a,b)=>a-b);
  if(keys.length<2)return [];
  const {product,unit,kind,source}=slots.get(keys[0]);
  const years=[...new Set(keys.map(q=>Math.floor(q/4)))];
  // Keep four bars per panel. Compare across December when the next year
  // has only one release. Empty quarters stay empty, even after a conflict.
  const panels=[];
  function panel(start,cross){
   const rows=Array.from({length:4},(_,i)=>{
    const index=start+i,p=slots.get(index),year=Math.floor(index/4),quarter=year+'-Q'+(index%4+1);
    return {quarter,...(cross?{window:String(year).slice(-2)+'.'+(index%4+1)+'Q'}:{}),
     ...(p?{lo:p.low,hi:p.high,kind:p.kind}:{})};
   });
   const dates=cross?rows[0].quarter+' ~ '+rows[3].quarter:rows[0].quarter.slice(0,4)+'년';
   panels.push({name:products[product]+' · '+dates+' · '+source,unit,kind,rows});
  }
  for(const year of years){
   const current=keys.filter(q=>Math.floor(q/4)===year);
   const previous=keys.filter(q=>Math.floor(q/4)===year-1);
   if(current.length>=2)panel(year*4,false);
   if(previous.length&&(current.length===1||previous.length===1)&&current[0]-previous.at(-1)<=3){
    panel((current.length===1?current[0]:Math.min(current.at(-1),previous.at(-1)+3))-3,true);
   }
  }
  return panels.reverse();
 });
}

// Only a self-contained supplier quantity table can add observations.
// Reject merged cells, mixed population, targets, prices and unreadable notes.
function stockTables(article){
 const lines=[];
 let review=false;
 const clean=s=>s.replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
 for(const [,table] of article.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)){
  if(!/\b(?:inventory|inventories|stocks?)\b/i.test(table))continue;
  if(/\b(?:rowspan|colspan|hidden)\b/i.test(table)){review=true;continue;}
  const flat=table.replace(/<\/?(?:thead|tbody|strong|b|span)\b[^>]*>/gi,'');
  const caption=/^\s*<caption\b[^>]*>([^<>]+)<\/caption>/i.exec(flat);
  if(!caption||!/^TrendForce\s*[:–-]\s*global supplier(?:s['’])? quarter[- ]end inventor(?:y|ies)$/i.test(clean(caption[1]))){
   review=true;continue;
  }
  const body=flat.slice(caption[0].length);
  const tr=/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  const rows=[...body.matchAll(tr)];
  if(rows.length<2||body.replace(tr,'').trim()){review=true;continue;}
  const fields=(s,re)=>s.replace(re,'').trim()?[]:[...s.matchAll(re)].map(m=>clean(m[1]));
  const header=fields(rows.shift()[1],/<th\b[^>]*>([^<>]*)<\/th>/gi);
  // A quarter-per-column table carries the same facts. Each quarter
  // must be explicit, unique and chronological. Never infer missing data.
  if(header.slice(0,3).map(v=>v.toLowerCase()).join('|')==='product|unit|basis'){
   const quarters=header.slice(3);
   const coords=quarters.map(q=>{
    const m=/^([1-4])Q(?:20)?(\d{2})$/.exec(q)||/^Q([1-4]) 20(\d{2})$/.exec(q);
    return m?Number(m[2])*4+Number(m[1]):NaN;
   });
   if(!quarters.length||!coords.every((v,i)=>Number.isFinite(v)&&(!i||coords[i-1]<v))){
    review=true;continue;
   }
   for(const [,row] of rows){
    const c=fields(row,/<td\b[^>]*>([^<>]*)<\/td>/gi);
    const [name,unit,basis,...amounts]=c;
    const product=name?.replace(/^[SE]/,s=>s.toLowerCase());
    if(c.length!==header.length||!['server DRAM','enterprise SSD'].includes(product)||
       !['Reported','Estimated'].includes(basis)||!['units','million units',...units.slice(4)].includes(unit)){
     review=true;continue;
    }
    for(const [i,amount] of amounts.entries()){
     if(!amount||['—','–','-','N/A'].includes(amount)){review=true;continue;}
     lines.push([basis==='Reported'?'보고':'추정',product,amount+' '+unit,quarters[i]]);
    }
   }
   continue;
  }
  const names=['product','quarter','inventory','unit','basis'];
  const order=names.map(name=>header.findIndex(h=>h.toLowerCase()===name));
  if(header.length!==5||order.includes(-1)){review=true;continue;}
  for(const [,row] of rows){
   const c=fields(row,/<td\b[^>]*>([^<>]*)<\/td>/gi);
   const [name,quarter,amount,unit,basis]=order.map(i=>c[i]);
   const product=name?.replace(/^[SE]/,v=>v.toLowerCase());
   if(c.length!==5||!['server DRAM','enterprise SSD'].includes(product)||
      !['Reported','Estimated'].includes(basis)||!['units','million units',...units.slice(4)].includes(unit)||
      !/^(?:[1-4]Q(?:20)?\d{2}|Q[1-4] 20\d{2})$/.test(quarter)||!/^[0-9][0-9., –~-]*(?: to [0-9.,]+)?$/.test(amount)){
    review=true;continue;
   }
   lines.push([basis==='Estimated'?'추정':'보고',product,amount+' '+unit,quarter]);
  }
 }
 return {lines,review};
}

// Read only the already fetched TrendForce press article. No inference from sales,
// bit shipments, customer stocks, target inventories, duration or chart images.
export function directStockFacts(html,url){
 const facts=[];
 const clean=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 const articles=[...clean.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)];
 const stamps=[...html.matchAll(/"datePublished"\s*:\s*"([^"]+)"/g)];
 if(articles.length!==1||stamps.length!==1||!clean.includes('rel="canonical" href="'+url+'"'))throw Error('inventory-source');
 const time=stamps[0][1],published=time.slice(0,10);
 if(!isoDay(published)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+08:00$/.test(time))throw Error('inventory-publication');
 const publishedAt=new Date(time).toISOString();
 const unitMap=new Map([['units','개'],['million units','백만 개']]);
 const table=stockTables(articles[0][1]);
 let needsReview=table.review;
 const values=table.lines;
 const prose=articles[0][1].replace(/<table\b[^>]*>[\s\S]*?<\/table>/gi,' ');
 for(const [,raw] of prose.matchAll(/<(?:p|li)\b[^>]*>([\s\S]*?)<\/(?:p|li)>/gi)){
  const lines=raw.replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim().split(/(?<=[.!?])\s+/);
  for(const line of lines){
   if(!/\b(server DRAM|enterprise SSDs?)\b/i.test(line)||!/\b(inventory|inventories|stocks?)\b/i.test(line))continue;
   if(line.length>480){needsReview=true;continue;}
   const m=/^TrendForce (estimates|reports) that global (server DRAM|enterprise SSD) suppliers (?:held|had) (.+?) (?:in inventory|in stock) at the end of (.+)\.$/.exec(line)||
    /^TrendForce (estimates|reports) that global (server DRAM|enterprise SSD) suppliers['’] inventories (?:stood at|totaled) (.+?) (?:at the end of|as of the end of) (.+)\.$/.exec(line);
   if(!m){needsReview=true;continue;}
   values.push([m[1]==='reports'?'보고':'추정',m[2],m[3],m[4]]);
  }
 }
 for(const [kind,product,amount,period] of values){
   const size=/^(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?)(?:\s*(?:[-–~]| to )\s*(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?))? (units|million units|[GTPE][Bb])$/.exec(amount);
   const q=/^([1-4])Q(?:20)?(\d{2})$/.exec(period)||/^Q([1-4]) 20(\d{2})$/.exec(period);
   if(!size||!q){needsReview=true;continue;}
   const num=v=>Number(v.replaceAll(',',''));
   facts.push({...direct,kind,product:product==='enterprise SSD'?'ssd':'dram',
    low:num(size[1]),high:num(size[2]??size[1]),unit:unitMap.get(size[3])??size[3],quarter:'20'+q[2]+'-Q'+q[1],published,publishedAt,url});
 }
 return {facts,needsReview};
}
