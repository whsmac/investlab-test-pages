import {httpIssueFields} from './phase15-source-gate.mjs';
// Serverless, credential-free. Published dates never stand for actual settlement dates.
import {createHash} from 'node:crypto';
import {isoDay} from '../src/market/phase15-account-daily.mjs';
import {HBM_INDEX,ltaSeries as series,ltaFile as basis,ltaIdentity,ltaKey,safeArticle as safe,validLtaRecord} from '../src/market/phase15-hbm-freshness.mjs';
export {HBM_INDEX};
export const CHIP_INDEX='https://www.trendforce.com/presscenter/news/Semiconductors';
const digest=x=>createHash('sha256').update(x).digest('hex');
const check=v=>{if(!v)throw Error('chip-source-or-definition')};
const plain=x=>x.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
const keyFor=p=>ltaKey(p,digest(ltaIdentity(p)));
export const validLta=(key,p)=>validLtaRecord(key,p,digest(ltaIdentity(p)));
export function parseLta(html,through){
 const tables=[...html.matchAll(/<h2 id="hbm3e">HBM3E — all verified prints<\/h2>\s*<table>([\s\S]*?)<\/table>/g)];
 check(tables.length===1&&isoDay(through));
 const rows=[...tables[0][1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m=>m[1]);
 check(rows.length>1&&[...rows.shift().matchAll(/<th\b[^>]*>(.*?)<\/th>/g)].map(m=>plain(m[1])).join('|')==='Configuration|Basis|Stage / period|$/stack|$/Gb|Reported|Label|Source');
 const points=new Map(),review=new Set();
 for(const row of rows){
  const cells=[...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map(m=>m[1]);
  check(cells.length===8);
  const [spec,type,stage,price,,published,label]=cells.map(plain);
  if(spec!=='36GB · 12-Hi'||type!=='Contract (LTA)'||label!=='Reported')continue;
  check(isoDay(published)&&published<=through);
  // A range, an offer or a renewal is not a single current level.
  if(!/^(?:Current (?:supply price|level)|Prevailing level), [A-Z][a-z]{2} \d{4}$/.test(stage)||!/^\$(?:[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d+)?$/.test(price)){
   review.add(published);continue;
  }
  const article=/<a href="([^"]+)"/.exec(cells[7])?.[1],value=Number(price.slice(1).replaceAll(',',''));
  check(safe(article)&&Number.isFinite(value)&&value>0);
  if(points.has(published)&&points.get(published).value!==value)review.add(published);
  else points.set(published,{published,value,article});
 }
 check(points.size>0);
 return {points:[...points.values()].filter(r=>!review.has(r.published)),review:[...review].sort()};
}
const stamp=s=>s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);
export function memoryArticles(html,through){
 const links=[...html.matchAll(/<a class="title-link" href="(\/presscenter\/news\/(\d{8})-\d+\.html)">\s*<strong>([^<]+)<\/strong>/g)];
 check(links.length>0&&links.every(m=>isoDay(stamp(m[2]))&&stamp(m[2])<=through));
 return [...new Set(links.filter(m=>/\b(?:DRAM|DDR[45]|NAND|SSD[s]?|memory|HBM\w*)\b/i.test(m[3])).map(m=>'https://www.trendforce.com'+m[1]))];
}
export function tableLinks(html,url){
 check(/^https:\/\/www\.trendforce\.com\/presscenter\/news\/\d{8}-\d+\.html$/.test(url)&&html.includes('href="'+url+'"'));
 const imgs=[...html.matchAll(/<img\b[^>]*?\bsrc="(https:\/\/img\.trendforce\.com\/(?:EDM|News)\/\d{4}\/\d{2}\/[\w.-]+\.(?:png|jpg|jpeg))"/g)].map(m=>m[1]);
 return [...new Set(imgs.filter(s=>s.includes('/EDM/')||s.split('/').at(-1).startsWith(url.split('/').at(-1).slice(0,8))))];
}
const archivedEditions=new Set(['20260202-12911.html','20260703-13134.html','20260709-13140.html','20260930-13258.html',
 '20261119-13314.html','20261127-13327.html','20261224-13372.html','20261229-13376.html','20260611-13092.html','20260901-13210.html','20261207-13341.html','20260825-13198.html']);
export async function collectChips({now=new Date(),load,seen=[],reuse=[]}){
 const audit=[],documents=[],through=now.toISOString().slice(0,10),keys=new Set(seen.map(d=>typeof d==='string'?d:d.document_key));
 async function get(url){
  const r=await load(url,900000);
  check(r.url===url&&r.body.byteLength>0&&r.body.byteLength<=900000&&new Date(r.retrievedAt).toISOString()===r.retrievedAt&&r.retrievedAt.slice(0,10)>=through);
  return {body:new TextDecoder('utf-8',{fatal:true}).decode(r.body),receipt:digest(r.body),retrievedAt:r.retrievedAt};
 }
 let ltaAt;
 if(reuse.includes('hbm'))audit.push({feed:'lta',status:'phase1-reuse'});
 else try{
  const {body,receipt,retrievedAt}=await get(HBM_INDEX);ltaAt=retrievedAt;
  const {points,review}=parseLta(body,through),pending=[],conflicts=[];
  for(const r of points){
   if(r.published==='2026-10-02')continue; // existing reported conversion, never copy it
   const payload={...r,format:'P15_RELEASE_1',scope:'private-descriptive-only',id:'hbm_price',file:basis,series,kind:'보고',
    asOf:r.published,priceDate:null,unit:'USD/stack',url:HBM_INDEX,receipt,retrievedAt};
   const document_key=keyFor(payload);check(validLta(document_key,payload));
   if(keys.has(document_key))continue;
   if([...keys].some(k=>k.startsWith(document_key.slice(0,-24)))){conflicts.push(r.published);continue}
   pending.push({document_key,payload});
  }
  documents.push(...pending);
  audit.push({feed:'lta',status:conflicts.length?'revision-review':'checked',candidates:pending.length,conflicts,excluded:review,sourceUrl:HBM_INDEX,retrievedAt,latestReport:points.map(r=>r.published).sort().at(-1)});
 }catch(e){audit.push({feed:'lta',status:'retry',sourceUrl:HBM_INDEX,...(ltaAt?{retrievedAt:ltaAt}:{}),...httpIssueFields(e)})}
 // A reused price series says nothing about a new inventory disclosure.
 const prices=!reuse.includes('contracts'),quantity=!reuse.includes('inventory')&&
  new Date(+now+8*3600000).toISOString().slice(0,10)>'2026-12-29';
 const route=prices?'contracts':'inventory-quantity';
 if(!prices)audit.push({feed:'contracts',status:'phase1-reuse'});
 let indexAt;
 if(prices||quantity)try{
  const localDay=new Date(+now+8*3600000).toISOString().slice(0,10);
  const index=await get(CHIP_INDEX);indexAt=index.retrievedAt;
  const urls=memoryArticles(index.body,localDay);
  const editions=[],pending=new Map(),stock=new Map();
  for(const url of urls){
   let articleAt;
   try{
    const articleDay=stamp(url.split('/').at(-1));
    if(!prices&&articleDay<='2026-12-29'||archivedEditions.has(url.split('/').at(-1))){editions.push({url,published:articleDay,status:'archive-reuse'});continue;}
    const page=await get(url);articleAt=page.retrievedAt;
    const images=tableLinks(page.body,url);
    // The archived editions through the B204 cut-off have already been processed.
    if(quantity&&articleDay>'2026-12-29'){
     try{
      const {facts,needsReview}=directStockFacts(page.body,url);
      if(needsReview)audit.push({feed:'inventory-quantity',url,status:'scope-review',retrievedAt:articleAt});
      for(const fact of facts){
       const payload={...fact,receipt:page.receipt,retrievedAt:page.retrievedAt};
       const hash=digest(quantityIdentity(payload)),document_key=quantityKey(payload,hash);
       if(!validQuantity(document_key,payload,hash)){audit.push({feed:'inventory-quantity',url,status:'scope-review',retrievedAt:articleAt});continue;}
       const prefix=document_key.slice(0,-24);
       if(keys.has(document_key))continue;
       if([...keys].some(k=>k.startsWith(prefix))||stock.has(prefix)&&stock.get(prefix)?.document_key!==document_key){
        stock.set(prefix,null);audit.push({feed:'inventory-quantity',url,status:'revision-review',retrievedAt:articleAt});continue;
       }
       stock.set(prefix,{document_key,payload});
      }
     }catch{audit.push({feed:'inventory-quantity',status:'scope-review',url,retrievedAt:articleAt});}
    }
    const found=prices&&articleDay>'2026-12-29'?contractDocuments(page,url):[];
    let conflicts=0;
    for(const doc of found){
     const k=doc.document_key,prefix=k.slice(0,-24);
     if(keys.has(k))continue;
     if([...keys].some(x=>x.startsWith(prefix))||pending.has(prefix)&&pending.get(prefix)?.document_key!==k){
      conflicts++;pending.set(prefix,null);continue;
     }
     pending.set(prefix,doc);
    }
    editions.push({url,published:articleDay,retrievedAt:page.retrievedAt,images,conflicts,status:conflicts?'revision-review':images.length?'table-review':'text-review'});
   }catch(e){editions.push({url,status:'retry',...(articleAt?{retrievedAt:articleAt}:{}),...httpIssueFields(e)})}
  }
  for(const d of stock.values())if(d){
   documents.push(d);
   const {product,quarter,kind,published,url,retrievedAt}=d.payload;
   audit.push({feed:'inventory-quantity',status:'candidate',product,quarter,kind,published,url,retrievedAt,candidates:1});
  }
  const additions=[...pending.values()].filter(Boolean);
  documents.push(...additions);
  for(const {payload:p} of additions)audit.push({feed:'contracts',status:'candidate',product:p.product,quarter:p.quarter,kind:p.kind,published:p.published,url:p.url,retrievedAt:p.retrievedAt,candidates:1});
  audit.push({feed:route,status:editions.some(e=>e.status==='retry')?'partial-retry':editions.some(e=>e.conflicts)?'revision-review':'checked',sourceUrl:CHIP_INDEX,retrievedAt:indexAt,editions,...(prices?{candidates:additions.length}:{scanOnly:true})});
 }catch(e){audit.push({feed:route,status:'retry',sourceUrl:CHIP_INDEX,...(indexAt?{retrievedAt:indexAt}:{}),...httpIssueFields(e)})}
 return {audit,documents};
}

import {directStockFacts,quantityFacts,quantityIdentity,quantityKey,validQuantity} from '../src/market/phase15-inventory-quantity.mjs';
import {INVENTORY_INDEX,inventoryDays,inventoryIdentity,inventoryKey,validInventory,reportUrl,parseInventory} from '../src/market/phase15-account-inventory.mjs';
export async function collectInventory({now=new Date(),load,seen=[],reuse=[],backfill=[]}){
 const audit=[],documents=[],feed='inventory';
 if(reuse.includes(feed))return {audit:[{feed,status:'phase1-reuse'}],documents};
 const known=new Set(seen.map(d=>typeof d==='string'?d:d.document_key));
 const day=new Date(+now+9*3600000).toISOString().slice(0,10);
 async function get(url){
  const r=await load(url,1500000);
  check(r.url===url&&r.body.byteLength>0&&r.body.byteLength<=1500000&&new Date(r.retrievedAt).toISOString()===r.retrievedAt);
  return {html:new TextDecoder('utf-8',{fatal:true}).decode(r.body),receipt:digest(r.body),retrievedAt:r.retrievedAt};
 }
 const days=new Set(backfill),quantities=new Map();
 let indexAt,indexCheck;
 try{
  const index=await get(INVENTORY_INDEX);indexAt=index.retrievedAt;
  for(const d of inventoryDays(index.html,day))days.add(d);
  indexCheck={feed,status:'index-checked',url:INVENTORY_INDEX,retrievedAt:indexAt};
 }catch(e){audit.push({feed,status:'retry',reason:'index',url:INVENTORY_INDEX,...(indexAt?{retrievedAt:indexAt}:{}),...httpIssueFields(e)})}
 for(const published of [...days].sort().reverse()){
  let reportSource,reportAt;
  try{
   check(isoDay(published)&&published<=day);
   const url=reportSource=reportUrl(published),{html,receipt,retrievedAt}=await get(url);reportAt=retrievedAt;
   try{
    const result=quantityFacts(html,published);
    if(result.needsReview)audit.push({feed:'inventory-quantity',published,status:'scope-review',url,retrievedAt});
    for(const fact of result.facts){
     const payload={...fact,receipt,retrievedAt};
     const hash=digest(quantityIdentity(payload)),document_key=quantityKey(payload,hash);
     if(!validQuantity(document_key,payload,hash)){audit.push({feed:'inventory-quantity',published,status:'scope-review',url,retrievedAt});continue;}
     const prefix=document_key.slice(0,-24);
     if(known.has(document_key)){audit.push({feed:'inventory-quantity',published,status:'existing',url,retrievedAt});continue;}
     if([...known].some(k=>k.startsWith(prefix))||quantities.has(prefix)&&quantities.get(prefix)?.document_key!==document_key){
      quantities.set(prefix,null);audit.push({feed:'inventory-quantity',published,status:'revision-review',url,retrievedAt});continue;
     }
     quantities.set(prefix,{document_key,payload});
    }
   }catch{audit.push({feed:'inventory-quantity',published,status:'scope-review',url,retrievedAt})}
   const {status,fact}=parseInventory(html,published);
   if(!fact){audit.push({feed,published,status,url,retrievedAt});continue;}
   const payload={...fact,receipt,retrievedAt};
   const document_key=inventoryKey(payload,digest(inventoryIdentity(payload)));
   check(validInventory(document_key,payload,digest(inventoryIdentity(payload))));
   if(known.has(document_key)){audit.push({feed,published,status:'existing',url,retrievedAt});continue;}
   if([...known].some(k=>k.startsWith(document_key.slice(0,-24)))){
    audit.push({feed,published,status:'revision-review',url,retrievedAt});continue;
   }
   documents.push({document_key,payload});known.add(document_key);
   audit.push({feed,published,status,month:fact.month,url,retrievedAt,candidates:1});
  }catch(e){audit.push({feed,published,status:'retry',reason:'report',...(reportSource?{url:reportSource}:{}),...(reportAt?{retrievedAt:reportAt}:{}),...httpIssueFields(e)})}
 }
 for(const doc of quantities.values())if(doc){
  documents.push(doc);
  const {product,quarter,kind,published,url,retrievedAt}=doc.payload;
  audit.push({feed:'inventory-quantity',status:'candidate',product,quarter,kind,published,url,retrievedAt,candidates:1});
 }
 if(indexCheck)audit.push(indexCheck);
 return {audit,documents};
}

import {industryIndex,researchLinks,parseResearch,researchKey,researchIdentity,validResearch} from '../src/market/phase15-account-inventory.mjs';
export async function collectResearch({load,seen=[],reuse=[],articles=[]}){
 const feed='inventory-research',audit=[],documents=[],known=new Set(seen.map(d=>typeof d==='string'?d:d.document_key));
 if(reuse.includes('inventory')||reuse.includes(feed))return {audit:[{feed,status:'phase1-reuse'}],documents};
 async function get(url){
  const r=await load(url,600000);
  check(r.url===url&&r.body.byteLength>0&&r.body.byteLength<=600000&&new Date(r.retrievedAt).toISOString()===r.retrievedAt);
  return {text:new TextDecoder('utf-8',{fatal:true}).decode(r.body),receipt:digest(r.body),retrievedAt:r.retrievedAt};
 }
 const urls=new Set(articles);let indexAt;
 try{
  const index=await get(industryIndex);indexAt=index.retrievedAt;
  const links=researchLinks(index.text);
  for(const url of links)urls.add(url);
  audit.push({feed,status:'index-checked',url:industryIndex,retrievedAt:indexAt,links:links.length});
 }catch(e){audit.push({feed,status:'retry',reason:'index',url:industryIndex,...(indexAt?{retrievedAt:indexAt}:{}),...httpIssueFields(e)})}
 for(const url of urls){
  check(/^https:\/\/news\.einfomax\.co\.kr\/news\/articleView\.html\?idxno=\d{7,9}$/.test(url));
  let source;
  try{source=await get(url)}catch(e){audit.push({feed,url,status:'retry',...httpIssueFields(e)});continue;}
  try{
   const {text,receipt,retrievedAt}=source;
   const payload={...parseResearch(text,url),receipt,retrievedAt};
   const hash=digest(researchIdentity(payload)),document_key=researchKey(payload,hash);
   check(validResearch(document_key,payload,hash));
   if(known.has(document_key)){audit.push({feed,url,status:'existing',retrievedAt,published:payload.published,reportDay:payload.reportDay});continue;}
   if([...known].some(k=>k.startsWith(document_key.slice(0,-24)))){audit.push({feed,url,status:'revision-review',retrievedAt,published:payload.published,reportDay:payload.reportDay});continue;}
   documents.push({document_key,payload});known.add(document_key);
   audit.push({feed,url,status:'estimate',reportDay:payload.reportDay,published:payload.published,retrievedAt,candidates:1});
  }catch{audit.push({feed,url,status:'scope-review',retrievedAt:source.retrievedAt})}
 }
 return {audit,documents};
}

import {contractBase,contractIdentity,contractKey,validContract} from '../src/market/phase15-contract-release.mjs';
// A narrower input than general NAND, DRAM or bit shipment growth. No deduction from charts.
export function contractDocuments({body,receipt,retrievedAt},url){
 const article=/<article\b[^>]*>([\s\S]*?)<\/article>/.exec(body)?.[1];
 if(!article)return [];
 const dates=[...body.matchAll(/"datePublished"\s*:\s*"([^"]+)"/g)];
 check(dates.length===1&&body.includes('rel="canonical" href="'+url+'"'));
 const publishedAt=dates[0][1],published=publishedAt.slice(0,10);
 const out=new Map();
 const pattern=/(?:^|[.!?]\s+|TrendForce predicts that |, )(enterprise SSD|server DRAM) (?:contract )?prices (are expected to (?:rise|fall|decline|decrease)|will (?:rise|fall|decline|decrease)|rose|increased|fell|declined|decreased) by (\d+(?:\.\d+)?)\s*[-–~]\s*(\d+(?:\.\d+)?)% (?:QoQ|quarter-over-quarter) in ([1-4])Q(\d{2})(?=[., ]|$)/gi;
 const text=article.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 for(const para of text.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)){
  const s=plain(para[1].replace(/&(?:ndash|#8211|#x2013);/gi,'–').replace(/&nbsp;/gi,' '));
  for(const [,name,verb,lo,hi,q,y] of s.matchAll(pattern)){
   // A falling price range is expressed as positive magnitudes in the report.
   // Preserve its sign and numeric order; never derive a range from 'stable'.
   check(+lo<=+hi);
   const declining=/(?:fall|decline|decrease|fell|declined|decreased)$/i.test(verb);
   const payload={...contractBase,product:/SSD/i.test(name)?'SSD':'DRAM',quarter:'20'+y+'-Q'+q,
    kind:/^(?:are expected to|will) /i.test(verb)?'전망':'보고',lo:declining?-Number(hi):+lo,hi:declining?-Number(lo):+hi,published,publishedAt,url,receipt,retrievedAt};
   const hash=digest(contractIdentity(payload)),document_key=contractKey(payload,hash);
   check(validContract(document_key,payload,hash));
   const k=payload.product+payload.quarter;
   check(!out.has(k)||out.get(k).document_key===document_key);
   out.set(k,{document_key,payload});
  }
 }
 return [...out.values()];
}
